import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LiveSession, Reservation, LiveSessionService } from '../services/live-session.service';
import { Product, ProductService } from '../../products/products.service';
import { VendorProfileService } from '../../my-store/services/vendor-profile.service';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../auth/auth.service';
import { AuthWebSocket } from '../../core/auth-web-socket';
import { MensajesService } from '../../core/services/mensajes.service';

interface WsReservationData {
  reservation_id: number;
  customer_name: string;
  product_id: number;
  product_name: string;
  quantity: number;
  total_price: number;
  status: string;
  created_at: string;
}

interface WsStatusUpdateData {
  reservation_id: number;
  status: string;
}

@Component({
  selector: 'app-live-session-detail',
  templateUrl: './live-session-detail.component.html',
  styleUrls: ['./live-session-detail.component.css']
})
export class LiveSessionDetailComponent implements OnInit, OnDestroy {
  session: LiveSession | null = null;
  products: Product[] = [];
  reservations: Reservation[] = [];
  productAvailableStock = new Map<number, number>();
  sessionId!: number;
  loading = true;
  copied = false;
  copiedPermanent = false;
  vendorSlug = '';

  get publicUrl(): string {
    return `${window.location.origin}/public/live/${this.session?.slug}`;
  }

  get permanentUrl(): string {
    const slot = this.session?.slot ?? 1;
    return `${window.location.origin}/tienda/${this.vendorSlug}/live-ahora/${slot}`;
  }

  copyUrl(): void {
    navigator.clipboard.writeText(this.publicUrl).then(() => {
      this.copied = true;
      setTimeout(() => this.copied = false, 2000);
    });
  }

  copyPermanentUrl(): void {
    navigator.clipboard.writeText(this.permanentUrl).then(() => {
      this.copiedPermanent = true;
      setTimeout(() => this.copiedPermanent = false, 2000);
    });
  }

  productColumns = ['name', 'price', 'stock'];
  reservationColumns = ['customer_name', 'product_name', 'quantity', 'total_price', 'status', 'created_at'];

  private socket: AuthWebSocket | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private liveSessionService: LiveSessionService,
    private productService: ProductService,
    private vendorProfileService: VendorProfileService,
    private auth: AuthService,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.sessionId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadSession();
    this.loadProducts();
    this.loadReservations();
    this.vendorProfileService.getProfile().subscribe(
      profile => this.vendorSlug = profile.slug,
      () => {}
    );
  }

  loadSession(): void {
    this.liveSessionService.getSession(this.sessionId).subscribe(
      session => {
        this.session = session;
        this.loading = false;
        if (session.status === 'live') {
          this.connectWebSocket();
        }
      },
      (error: any) => {
        console.error('Error loading session:', error);
        this.loading = false;
      }
    );
  }

  loadProducts(): void {
    this.productService.getProducts(1).subscribe(
      (response: any) => {
        this.products = Array.isArray(response) ? response : (response.results ?? []);
        this.recalculateAvailableStock();
      },
      (error: any) => console.error('Error loading products:', error)
    );
  }

  loadReservations(): void {
    this.liveSessionService.getSessionReservations(this.sessionId).subscribe(
      (res: any) => {
        // El endpoint puede devolver array directo o {count, results:[]}
        this.reservations = Array.isArray(res) ? res : (res?.results ?? []);
        this.recalculateAvailableStock();
      },
      (error: any) => console.error('Error loading reservations:', error)
    );
  }

  private readonly ACTIVE_RESERVATION_STATUSES = new Set(['pending', 'confirmed', 'shipped', 'paid']);

  recalculateAvailableStock(): void {
    this.productAvailableStock.clear();
    const reservations = Array.isArray(this.reservations) ? this.reservations : [];
    for (const product of this.products) {
      const reserved = reservations
        .filter(r => r.product === product.id && this.ACTIVE_RESERVATION_STATUSES.has(r.status))
        .reduce((sum, r) => sum + r.quantity, 0);
      this.productAvailableStock.set(product.id!, Math.max(0, (product.stock ?? 0) - reserved));
    }
  }

  getAvailableStock(product: Product): number {
    return this.productAvailableStock.get(product.id!) ?? product.stock ?? 0;
  }

  connectWebSocket(): void {
    this.disconnectWebSocket();
    this.socket = new AuthWebSocket(`${environment.wsUrl}/session/${this.sessionId}/`, this.auth, {
      message: data => {
        const msg = JSON.parse(data);
        if (msg.type === 'new_reservation') {
          const d: WsReservationData = msg.data;
          const reservation: Reservation = {
            id: d.reservation_id,
            session: this.sessionId,
            product: d.product_id,
            product_name: d.product_name,
            customer_name: d.customer_name,
            customer_phone: '',
            quantity: d.quantity,
            status: d.status as any,
            total_price: d.total_price,
            created_at: d.created_at
          };
          this.reservations = [reservation, ...this.reservations];
          this.recalculateAvailableStock();
        } else if (msg.type === 'reservation_update') {
          const d: WsStatusUpdateData = msg.data;
          const existing = this.reservations.find(r => r.id === d.reservation_id);
          if (existing) {
            existing.status = d.status as any;
            this.reservations = [...this.reservations];
            this.recalculateAvailableStock();
          }
        }
      },
    });
  }

  startSession(): void {
    this.liveSessionService.startSession(this.sessionId).subscribe(
      updated => {
        this.session = updated;
        this.connectWebSocket();
      },
      (error: any) => this.mensajes.errorHttp('No se pudo iniciar el live', error, 'Intente nuevamente.')
    );
  }

  async endSession(): Promise<void> {
    if ((await this.mensajes.confirmar('Finalizar el live', 'No podrá reactivarlo.', 'Finalizar live', false))) {
      this.liveSessionService.endSession(this.sessionId).subscribe(
        updated => {
          this.session = updated;
          this.disconnectWebSocket();
        },
        (error: any) => this.mensajes.errorHttp('No se pudo finalizar el live', error, 'Intente nuevamente.')
      );
    }
  }

  goBack(): void {
    this.router.navigate(['/live-sessions']);
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      scheduled: 'Programada',
      live: '🔴 En vivo',
      ended: 'Finalizada'
    };
    return labels[status] ?? status;
  }

  getStatusBg(status: string): string {
    const map: Record<string, string> = {
      scheduled: 'var(--aviso-fondo)',
      live: 'var(--exito-fondo)',
      ended: 'var(--superficie-3)'
    };
    return map[status] ?? 'var(--superficie-3)';
  }

  getStatusColor(status: string): string {
    const map: Record<string, string> = {
      scheduled: 'var(--aviso)',
      live: 'var(--exito)',
      ended: 'var(--texto-ayuda)'
    };
    return map[status] ?? 'var(--texto-ayuda)';
  }

  getReservationStatusLabel(status: string): string {
    const map: Record<string, string> = {
      pending:   'Pendiente',
      confirmed: 'Confirmada',
      shipped:   'Enviada',
      recibido:  'Recibido',
      delivered: 'Entregado',
      cancelled: 'Cancelada',
      paid:      'Pagada',
    };
    return map[status] ?? status;
  }

  getReservationStatusColor(status: string): string {
    const map: Record<string, string> = {
      pending:   'var(--aviso-fondo)',
      confirmed: 'var(--exito-fondo)',
      shipped:   'var(--info-fondo)',
      recibido:  'var(--violeta-fondo)',
      delivered: 'var(--exito-fondo)',
      cancelled: 'var(--error-fondo)',
      paid:      'var(--exito-fondo)',
    };
    return map[status] ?? 'var(--superficie-3)';
  }

  getReservationStatusText(status: string): string {
    const map: Record<string, string> = {
      pending:   'var(--aviso)',
      confirmed: 'var(--exito)',
      shipped:   'var(--info)',
      recibido:  'var(--violeta)',
      delivered: 'var(--exito)',
      cancelled: 'var(--error)',
      paid:      'var(--exito)',
    };
    return map[status] ?? 'var(--texto-2)';
  }

  private disconnectWebSocket(): void {
    this.socket?.stop();
    this.socket = null;
  }

  ngOnDestroy(): void {
    this.disconnectWebSocket();
  }
}
