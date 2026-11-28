import { Observable, of, Subscription } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from '../auth/auth.service';

/** Nombre de subprotocolo que espera el backend: ['access_token', <jwt>]. */
const SUBPROTOCOL = 'access_token';
const MAX_DELAY_MS = 30000;

export interface AuthWebSocketHandlers {
  message: (data: string) => void;
  status?: (connected: boolean) => void;
}

/**
 * WebSocket autenticado con reconexión. El token se lee en cada intento, así que
 * una reconexión usa el token renovado; si el access venció, primero lo renueva.
 * Sin sesión, se detiene.
 */
export class AuthWebSocket {
  private ws: WebSocket | null = null;
  private tokenSub: Subscription | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private stopped = false;

  constructor(
    private url: string,
    private auth: AuthService,
    private handlers: AuthWebSocketHandlers,
  ) {
    this.open();
  }

  get active(): boolean {
    return !this.stopped;
  }

  stop(): void {
    this.stopped = true;
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.tokenSub?.unsubscribe();
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  private open(): void {
    if (!this.auth.getToken()) {
      this.stop();
      return;
    }
    this.tokenSub = this.validToken().subscribe(token => {
      if (this.stopped) {
        return;
      }
      if (!token) {
        this.retry();
        return;
      }
      const ws = new WebSocket(this.url, [SUBPROTOCOL, token]);
      this.ws = ws;
      ws.onopen = () => {
        this.attempts = 0;
        this.handlers.status?.(true);
      };
      ws.onmessage = (event: MessageEvent) => {
        if (!this.auth.getToken()) {
          this.stop(); // se cerró la sesión con el socket abierto
          return;
        }
        this.handlers.message(event.data);
      };
      ws.onclose = () => {
        if (this.ws !== ws) {
          return; // cierre pedido con stop()
        }
        this.ws = null;
        this.handlers.status?.(false);
        this.retry();
      };
    });
  }

  /** Usa refreshToken() y no ensureSession(): un fallo de red no debe cerrar la sesión. */
  private validToken(): Observable<string | null> {
    if (this.auth.isAuthenticated()) {
      return of(this.auth.getToken());
    }
    return this.auth.refreshToken().pipe(
      map((response: any) => (response?.access as string) || null),
      catchError(() => of(null)),
    );
  }

  private retry(): void {
    if (this.stopped || this.retryTimer !== null) {
      return;
    }
    const delay = Math.min(1000 * 2 ** this.attempts, MAX_DELAY_MS);
    this.attempts++;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.open();
    }, delay);
  }
}
