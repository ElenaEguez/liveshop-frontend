import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { ComprasService, OrdenCompra, Proveedor } from '../compras.service';
import { MensajesService } from '../../core/services/mensajes.service';

@Component({
  selector: 'app-orden-list',
  templateUrl: './orden-list.component.html',
  styleUrls: ['./orden-list.component.scss']
})
export class OrdenListComponent implements OnInit, OnDestroy {
  ordenes: OrdenCompra[] = [];
  proveedores: Proveedor[] = [];
  filtroProveedor: number | null = null;
  filtroEstado = '';
  filtroNumeroInput = '';
  /** Valor enviado al API tras debounce (AND con otros filtros). */
  filtroNumero = '';
  filtroProductoInput = '';
  filtroProducto = '';
  fechaDesde = '';
  fechaHasta = '';
  currentPage = 1;
  totalItems = 0;
  pageSize = 10;
  cargando = false;

  private readonly destroy$ = new Subject<void>();
  private readonly numeroSearch$ = new Subject<string>();
  private readonly productoSearch$ = new Subject<string>();
  private cargaSub?: Subscription;

  readonly estadosFiltro = [
    { value: '', label: 'Todos' },
    { value: 'borrador', label: 'Borrador' },
    { value: 'pendiente', label: 'Pendiente' },
    { value: 'recibida', label: 'Recibida' },
    { value: 'cancelada', label: 'Cancelada' },
  ];

  constructor(
    private comprasService: ComprasService,
    private router: Router,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.numeroSearch$.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntil(this.destroy$),
    ).subscribe((valor) => {
      this.filtroNumero = this.normalizarNumeroBusqueda(valor);
      this.currentPage = 1;
      this.cargarOrdenes();
    });

    this.productoSearch$.pipe(
      debounceTime(400),
      takeUntil(this.destroy$),
    ).subscribe((valor) => {
      const producto = valor.trim();
      if (producto === this.filtroProducto) {
        return;
      }
      this.filtroProducto = producto;
      this.onFiltroChange();
    });

    this.comprasService.getProveedores().subscribe({
      next: (rows) => { this.proveedores = rows || []; },
      error: () => {},
    });
    this.cargarOrdenes();
  }

  ngOnDestroy(): void {
    this.cargaSub?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  onNumeroBusquedaChange(valor: string): void {
    this.numeroSearch$.next(valor);
  }

  onProductoBusquedaChange(valor: string): void {
    this.productoSearch$.next(valor);
  }

  limpiarProducto(): void {
    this.filtroProductoInput = '';
    this.filtroProducto = '';
    this.productoSearch$.next('');
    this.onFiltroChange();
  }

  limpiarFechas(): void {
    this.fechaDesde = '';
    this.fechaHasta = '';
    this.onFiltroChange();
  }

  limpiarBusquedaNumero(): void {
    this.filtroNumeroInput = '';
    this.filtroNumero = '';
    this.currentPage = 1;
    this.cargarOrdenes();
  }

  get hayFiltroNumero(): boolean {
    return !!this.filtroNumero;
  }

  get etiquetaNumeroBusqueda(): string {
    const v = this.filtroNumeroInput.trim();
    if (!v) {
      return '';
    }
    return /^OC-/i.test(v) ? v : `OC-${v}`;
  }

  get mensajeSinResultados(): string {
    if (this.hayFiltroNumero) {
      return `Sin resultados para ${this.etiquetaNumeroBusqueda}`;
    }
    if (this.filtroProducto || this.fechaDesde || this.fechaHasta
      || this.filtroEstado || this.filtroProveedor != null) {
      return 'No hay órdenes con esos filtros.';
    }
    return 'Sin órdenes registradas.';
  }

  private normalizarNumeroBusqueda(valor: string): string {
    const raw = (valor || '').trim();
    if (!raw) {
      return '';
    }
    return raw.replace(/^OC-/i, '');
  }

  cargarOrdenes(): void {
    this.cargando = true;
    const params: {
      page: number;
      page_size: number;
      proveedor_id?: number;
      estado?: string;
      numero?: string;
      producto?: string;
      fecha_desde?: string;
      fecha_hasta?: string;
    } = {
      page: this.currentPage,
      page_size: this.pageSize,
    };
    if (this.filtroProveedor != null) {
      params.proveedor_id = this.filtroProveedor;
    }
    if (this.filtroEstado) {
      params.estado = this.filtroEstado;
    }
    if (this.filtroNumero) {
      params.numero = this.filtroNumero;
    }
    if (this.filtroProducto) {
      params.producto = this.filtroProducto;
    }
    if (this.fechaDesde) {
      params.fecha_desde = this.fechaDesde;
    }
    if (this.fechaHasta) {
      params.fecha_hasta = this.fechaHasta;
    }

    // Descarta la respuesta anterior si el filtro cambió antes de que llegara.
    this.cargaSub?.unsubscribe();
    this.cargaSub = this.comprasService.getOrdenes(params).subscribe({
      next: (res) => {
        this.ordenes = res?.results ?? [];
        this.totalItems = res?.count ?? 0;
        this.cargando = false;
      },
      error: err => {
        this.cargando = false;
        this.mensajes.errorHttp('No se pudieron cargar las órdenes', err, 'Actualice la página.');
      },
    });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.cargarOrdenes();
  }

  onFiltroChange(): void {
    this.currentPage = 1;
    this.cargarOrdenes();
  }

  async eliminarOrden(orden: OrdenCompra): Promise<void> {
    if (!orden.id) return;
    const msg = `¿Eliminar la orden ${orden.numero || orden.id}? Esta acción no se puede deshacer.`;
    if (!(await this.mensajes.confirmar('Eliminar orden', msg, 'Eliminar', true))) return;

    this.comprasService.eliminarOrden(orden.id).subscribe({
      next: () => {
        this.mensajes.exito('Orden eliminada correctamente');
        this.cargarOrdenes();
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo eliminar la orden', err, 'No se pudo eliminar la orden.');
      },
    });
  }

  irNueva(): void {
    this.router.navigate(['/compras/new']);
  }

  puedeEditar(o: OrdenCompra): boolean {
    const e = o.estado;
    return e === 'borrador' || e === 'pendiente';
  }

  puedeEliminar(o: OrdenCompra): boolean {
    return o.estado === 'borrador' || o.estado === 'pendiente';
  }

  estadoLabel(o: OrdenCompra): string {
    const labels: Record<string, string> = {
      borrador: 'Borrador',
      pendiente: 'Pendiente',
      recibida: 'Recibida',
      cancelada: 'Cancelada'
    };
    return labels[o.estado || ''] || o.estado || '—';
  }

  estadoClass(o: OrdenCompra): string {
    return o.estado ? `estado-${o.estado}` : '';
  }
}
