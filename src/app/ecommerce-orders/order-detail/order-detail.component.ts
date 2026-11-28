import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { EcomOrder, EcommerceOrdersService, EcomOrderStatus } from '../ecommerce-orders.service';
import { MensajesService } from '../../core/services/mensajes.service';

export interface OrderDetailData {
  order: EcomOrder;
}

@Component({
  selector: 'app-order-detail',
  templateUrl: './order-detail.component.html',
  styleUrls: ['./order-detail.component.scss']
})
export class OrderDetailComponent implements OnInit {
  order: EcomOrder;
  loading = false;
  error = '';
  internalNote = '';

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

  readonly paymentLabels: Record<string, string> = {
    tigo_money: 'Tigo Money',
    banco_union: 'Banco Unión',
    efectivo: 'Efectivo'
  };

  constructor(
    public dialogRef: MatDialogRef<OrderDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: OrderDetailData,
    private service: EcommerceOrdersService,
    private mensajes: MensajesService,
  ) {
    this.order = data.order;
  }

  ngOnInit(): void {
    if (this.order?.status) {
      this.order.status = this.normalizeStatus(this.order.status) as EcomOrderStatus;
    }
    if (this.order?.delivery_method) {
      this.order.delivery_method = this.normalizeStatus(this.order.delivery_method) as 'pickup' | 'delivery' | 'envio_nacional' | 'envio_scz';
    }
    if (this.order?.payment_method) {
      this.order.payment_method = this.normalizeStatus(this.order.payment_method) as 'tigo_money' | 'banco_union' | 'efectivo';
    }
  }

  normalizeStatus(value: string): string {
    return (value || '').toString().trim().toLowerCase();
  }

  confirm(): void {
    this.loading = true;
    this.error = '';
    this.service.confirmOrder(this.order.id).subscribe({
      next: (updated) => {
        this.order = updated;
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo confirmar el pedido', err, 'Intente nuevamente.');
        this.loading = false;
      }
    });
  }

  markDelivered(): void {
    this.loading = true;
    this.error = '';
    this.service.markDelivered(this.order.id).subscribe({
      next: (updated) => {
        this.order = updated;
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo marcar como entregado', err, 'Intente nuevamente.');
        this.loading = false;
      }
    });
  }

  async cancel(): Promise<void> {
    if (!(await this.mensajes.confirmar('Cancelar pedido', `¿Cancelar el pedido #${this.order.id}?`, 'Cancelar pedido', true))) return;
    this.loading = true;
    this.error = '';
    this.service.cancelOrder(this.order.id).subscribe({
      next: (updated) => {
        this.order = updated;
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo cancelar el pedido', err, 'Intente nuevamente.');
        this.loading = false;
      }
    });
  }

  openReceipt(): void {
    if (this.order.payment_receipt_url) {
      window.open(this.order.payment_receipt_url, '_blank');
    }
  }

  close(): void {
    this.dialogRef.close(false);
  }

  printOrder(): void {
    window.print();
  }

  getOrderSubtotal(): number {
    const items = this.order?.items || [];
    return items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
  }

  getOrderDiscount(): number {
    const subtotal = this.getOrderSubtotal();
    const total = Number(this.order?.total_amount || 0);
    return Math.max(subtotal - total, 0);
  }
}
