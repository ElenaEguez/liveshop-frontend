import { HttpClient } from '@angular/common/http';
import { Injectable, NgZone } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { BehaviorSubject, Observable, of, Subject, Subscription } from 'rxjs';
import { catchError, filter, map, mergeMap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../auth/auth.service';
import { EcommerceOrdersService } from '../../ecommerce-orders/ecommerce-orders.service';
import { PermissionsService } from '../../shared/permissions.service';
import { VendorSocketService } from '../vendor-socket.service';
import { AvisoPedido, avisoDesdeEvento, RutaAviso } from './aviso-pedido';
import { SonidoPedidosService } from './sonido-pedidos.service';

const MAX_TARJETAS = 3;

/**
 * Avisa los pedidos y comprobantes nuevos en cualquier pantalla: sonido,
 * tarjeta, contador del menú y título de la pestaña.
 */
@Injectable({ providedIn: 'root' })
export class AvisosPedidosService {
  /** Tarjetas visibles, la más reciente primero. */
  readonly tarjetas$ = new BehaviorSubject<AvisoPedido[]>([]);
  /** Avisos que el usuario todavía no vio. */
  readonly sinVer$ = new BehaviorSubject<AvisoPedido[]>([]);

  /** Cada aviso nuevo, una sola vez. */
  readonly llegada$ = new Subject<AvisoPedido>();

  private avisados = new Set<string>();
  private subs: Subscription | null = null;
  private tituloOriginal = '';
  private alVolverALaPestana = () => this.marcarRutaActual();

  constructor(
    private socket: VendorSocketService,
    private auth: AuthService,
    private permisos: PermissionsService,
    private sonido: SonidoPedidosService,
    private pedidosWeb: EcommerceOrdersService,
    private http: HttpClient,
    private router: Router,
    private titulo: Title,
    private zona: NgZone,
  ) {}

  /** Solo usuarios con permiso de pedidos o de pagos. */
  get habilitado(): boolean {
    return this.permisos.canViewOrders() || this.permisos.canConfirmPayments();
  }

  puedeAbrir(ruta: RutaAviso): boolean {
    if (ruta === '/orders') {
      return this.permisos.canViewOrders();
    }
    return ruta === '/payments'
      ? this.permisos.canConfirmPayments()
      : this.permisos.canViewEcommerceOrders();
  }

  iniciar(): void {
    const sesion = this.auth.getTokenPayload();
    if (this.subs || !this.habilitado || !sesion?.vendor_id) {
      return;
    }
    this.tituloOriginal = this.titulo.getTitle();
    this.sonido.iniciar(String(sesion.user_id));
    this.subs = new Subscription();
    this.subs.add(this.socket.events.pipe(
      map(e => avisoDesdeEvento(e.type, e.data)),
      filter((a): a is AvisoPedido => !!a && !this.avisados.has(a.clave)),
      // Se marca antes de pedir el detalle: una repetición no se avisa dos veces.
      map(a => (this.avisados.add(a.clave), a)),
      mergeMap(a => this.completar(a)),
    ).subscribe(a => this.mostrar(a)));
    this.subs.add(this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
    ).subscribe(() => this.marcarRutaActual()));
    document.addEventListener('visibilitychange', this.alVolverALaPestana);
    this.socket.connect(Number(sesion.vendor_id));
  }

  detener(): void {
    if (!this.subs) {
      return;
    }
    this.subs.unsubscribe();
    this.subs = null;
    document.removeEventListener('visibilitychange', this.alVolverALaPestana);
    this.socket.disconnect();
    this.sonido.detener();
    this.avisados.clear();
    this.tarjetas$.next([]);
    this.actualizarSinVer([]);
  }

  cerrar(aviso: AvisoPedido): void {
    this.tarjetas$.next(this.tarjetas$.value.filter(a => a.clave !== aviso.clave));
  }

  ver(aviso: AvisoPedido): void {
    this.router.navigate([aviso.ruta]);
    this.marcarVistos(aviso.ruta);
  }

  contador(ruta: string): number {
    return this.sinVer$.value.filter(a => a.ruta === ruta).length;
  }

  /** El nombre y el monto que no trae el evento se piden aparte; si falla, se avisa igual. */
  private completar(aviso: AvisoPedido): Observable<AvisoPedido> {
    if (aviso.cliente) {
      return of(aviso);
    }
    const detalle: Observable<{ customer_name?: string; amount?: unknown; total_amount?: unknown }> =
      aviso.tipo === 'comprobante_live'
        ? this.http.get<any>(`${environment.apiUrl}/payments/payments/${aviso.id}/`)
        : this.pedidosWeb.getOrder(aviso.id) as Observable<any>;
    return detalle.pipe(
      map(d => {
        const monto = d.amount ?? d.total_amount ?? aviso.monto;
        return {
          ...aviso,
          cliente: d.customer_name,
          monto: monto != null ? Number(monto) : undefined,
        };
      }),
      catchError(() => of(aviso)),
    );
  }

  private mostrar(aviso: AvisoPedido): void {
    this.zona.run(() => {
      this.tarjetas$.next([aviso, ...this.tarjetas$.value].slice(0, MAX_TARJETAS));
      if (!this.estaViendo(aviso.ruta)) {
        this.actualizarSinVer([...this.sinVer$.value, aviso]);
      }
      this.sonido.sonar();
      this.llegada$.next(aviso);
    });
  }

  private estaViendo(ruta: string): boolean {
    return !document.hidden && this.router.url.split('?')[0].startsWith(ruta);
  }

  private marcarRutaActual(): void {
    const pendiente = this.sinVer$.value.find(a => this.estaViendo(a.ruta));
    if (pendiente) {
      this.marcarVistos(pendiente.ruta);
    }
  }

  private marcarVistos(ruta: string): void {
    this.actualizarSinVer(this.sinVer$.value.filter(a => a.ruta !== ruta));
    this.tarjetas$.next(this.tarjetas$.value.filter(a => a.ruta !== ruta));
  }

  private actualizarSinVer(avisos: AvisoPedido[]): void {
    this.sinVer$.next(avisos);
    if (this.tituloOriginal) {
      this.titulo.setTitle(
        avisos.length ? `(${avisos.length}) Nuevo pedido — LiveShop` : this.tituloOriginal,
      );
    }
  }
}
