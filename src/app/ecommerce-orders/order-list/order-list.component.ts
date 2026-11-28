import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  EcommerceOrdersService,
  EcomOrder,
  EcomOrderStatus,
  EcomOrderFilters
} from '../ecommerce-orders.service';
import { OrderDetailComponent } from '../order-detail/order-detail.component';
import { MensajesService } from '../../core/services/mensajes.service';

interface StatusTab {
  label: string;
  value: EcomOrderStatus | '';
}

@Component({
  selector: 'app-order-list',
  templateUrl: './order-list.component.html',
  styleUrls: ['./order-list.component.scss']
})
export class OrderListComponent implements OnInit {

  readonly tabs: StatusTab[] = [
    { label: 'Todos',       value: '' },
    { label: 'Pendientes',  value: 'pending' },
    { label: 'Confirmados', value: 'confirmed' },
    { label: 'Entregados',  value: 'delivered' },
    { label: 'Cancelados',  value: 'cancelled' },
  ];

  readonly displayedColumns = ['id', 'customer', 'products', 'total', 'payment', 'delivery', 'status', 'actions'];

  orders: EcomOrder[] = [];
  totalCount = 0;
  pageSize = 15;
  currentPage = 1;
  loading = false;
  error = '';
  search = '';
  activeTab: EcomOrderStatus | '' = '';

  readonly paymentLabels: Record<string, string> = {
    tigo_money: 'Tigo Money',
    banco_union: 'Banco Unión',
    efectivo: 'Efectivo'
  };

  readonly deliveryLabels: Record<string, string> = {
    pickup: 'Envio en Tienda',
    delivery: 'Envio a Domicilio',
    envio_scz: 'Envio Santa Cruz',
    envio_nacional: 'Envio a Domicilio'
  };

  readonly statusLabels: Record<string, string> = {
    pending: 'Pendiente',
    pending_confirmation: 'Comprobante enviado',
    confirmed: 'Confirmado',
    delivered: 'Entregado',
    cancelled: 'Cancelado',
  };

  constructor(
    private service: EcommerceOrdersService,
    private dialog: MatDialog,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  normalizeStatus(value: string): string {
    return (value || '').toString().trim().toLowerCase();
  }

  getStatusLabel(status: string): string {
    const normalized = this.normalizeStatus(status);
    return this.statusLabels[normalized] || normalized;
  }

  isPendingState(status: string): boolean {
    const normalized = this.normalizeStatus(status);
    return normalized === 'pending' || normalized === 'pending_confirmation';
  }

  isCancelableState(status: string): boolean {
    const normalized = this.normalizeStatus(status);
    return normalized === 'pending' || normalized === 'pending_confirmation' || normalized === 'confirmed';
  }

  isDeletableCancelledState(status: string): boolean {
    return this.normalizeStatus(status) === 'cancelled';
  }

  load(): void {
    this.loading = true;
    this.error = '';

    const filters: EcomOrderFilters = {
      page: this.currentPage,
      page_size: this.pageSize,
    };
    if (this.activeTab) filters.status = this.activeTab;
    if (this.search.trim()) filters.search = this.search.trim();

    this.service.getOrders(filters).subscribe({
      next: (res) => {
        this.orders = res.results;
        this.totalCount = res.count;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar los pedidos.';
        this.loading = false;
      }
    });
  }

  onTabChange(value: EcomOrderStatus | ''): void {
    this.activeTab = value;
    this.currentPage = 1;
    this.load();
  }

  onSearch(): void {
    this.currentPage = 1;
    this.load();
  }

  clearSearch(): void {
    this.search = '';
    this.currentPage = 1;
    this.load();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.load();
  }

  get totalPages(): number {
    return Math.ceil(this.totalCount / this.pageSize);
  }

  getProductCodes(order: EcomOrder): string {
    const codes = (order.items || [])
      .map(item => item.product_code?.trim())
      .filter((code): code is string => !!code);
    return [...new Set(codes)].join(', ');
  }

  openDetail(order: EcomOrder): void {
    this.service.getOrder(order.id).subscribe({
      next: (freshOrder) => {
        const ref = this.dialog.open(OrderDetailComponent, {
          width: '860px',
          maxWidth: '95vw',
          maxHeight: '90vh',
          autoFocus: false,
          disableClose: false,
          data: { order: freshOrder },
          panelClass: ['detail-panel', 'dialog-lg']
        });

        ref.afterClosed().subscribe(changed => {
          if (changed) this.load();
        });
      },
      error: err => {
        this.mensajes.errorHttp('No se pudo abrir el pedido', err, 'Actualice la página.');
      }
    });
  }

  quickConfirm(event: Event, order: EcomOrder): void {
    event.stopPropagation();
    this.service.confirmOrder(order.id).subscribe({
      next: () => this.load(),
      error: err => this.mensajes.errorHttp('No se pudo confirmar el pedido', err, 'Intente nuevamente.')
    });
  }

  async quickCancel(event: Event, order: EcomOrder): Promise<void> {
    event.stopPropagation();
    if (!(await this.mensajes.confirmar('Cancelar pedido', `¿Cancelar el pedido #${order.id}?`, 'Cancelar pedido', true))) return;
    this.service.cancelOrder(order.id).subscribe({
      next: () => this.load(),
      error: err => this.mensajes.errorHttp('No se pudo cancelar el pedido', err, 'Intente nuevamente.')
    });
  }

  async deleteCancelledOrder(event: Event, order: EcomOrder): Promise<void> {
    event.stopPropagation();
    if (!(await this.mensajes.confirmar('Eliminar pedido', `¿Eliminar definitivamente el pedido #${order.id}?`, 'Eliminar', true))) return;
    this.service.deleteCancelledOrder(order.id).subscribe({
      next: () => this.load(),
      error: err => this.mensajes.errorHttp('No se pudo eliminar el pedido', err, 'Intente nuevamente.')
    });
  }
}
