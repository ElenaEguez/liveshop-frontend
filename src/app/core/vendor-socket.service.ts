import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { AuthWebSocket } from './auth-web-socket';

export interface VendorEvent {
  type: string;
  data: Record<string, unknown>;
}

@Injectable({ providedIn: 'root' })
export class VendorSocketService implements OnDestroy {
  private socket: AuthWebSocket | null = null;
  private events$    = new Subject<VendorEvent>();
  private connected$ = new BehaviorSubject<boolean>(false);
  private currentVendorId: number | null = null;

  constructor(private auth: AuthService) {}

  /** Observable of all vendor-level WebSocket events. */
  get events(): Observable<VendorEvent> {
    return this.events$.asObservable();
  }

  /** Observable that emits true when the WS connection is open. */
  get isConnected(): Observable<boolean> {
    return this.connected$.asObservable();
  }

  /** Connect to the vendor WS channel. Safe to call multiple times — reconnects only if vendor changes. */
  connect(vendorId: number): void {
    if (this.socket?.active && this.currentVendorId === vendorId) return;
    this.disconnect();
    this.currentVendorId = vendorId;
    this.socket = new AuthWebSocket(`${environment.wsUrl}/vendor/${vendorId}/`, this.auth, {
      status: connected => this.connected$.next(connected),
      message: data => {
        try {
          this.events$.next(JSON.parse(data) as VendorEvent);
        } catch { /* ignore parse errors */ }
      },
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.stop();
      this.socket = null;
      this.currentVendorId = null;
      this.connected$.next(false);
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.events$.complete();
    this.connected$.complete();
  }
}
