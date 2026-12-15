import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Order, OrderStatus, OrderService } from '../services/order.service';
import { PermissionsService } from '../../shared/permissions.service';
import { MensajesService } from '../../core/services/mensajes.service';

interface StatusAction {
  label: string;
  next: OrderStatus;
  color: 'primary' | 'accent' | 'warn' | '';
}

@Component({
  selector: 'app-order-detail',
  templateUrl: './order-detail.component.html',
  styleUrls: ['./order-detail.component.css']
})
export class OrderDetailComponent {
  order: Order;
  saving = false;

  // Status flow: pending → confirmed → paid → recibido → delivered
  // pending   = order placed, no payment proof yet
  // confirmed = client sent payment proof
  // paid      = vendor verified the payment
  // recibido  = client confirmed receipt
  // delivered = vendor marked as delivered
  private transitions: Partial<Record<OrderStatus, StatusAction[]>> = {
    pending: [
      { label: 'Confirmar pedido', next: 'confirmed', color: 'primary' },
      { label: 'Cancelar',         next: 'cancelled', color: 'warn'    }
    ],
    confirmed: [
      { label: 'Marcar entregado', next: 'delivered', color: 'primary' },
      { label: 'Cancelar',         next: 'cancelled', color: 'warn'    }
    ],
    paid: [
      { label: 'Marcar entregado', next: 'delivered', color: 'primary' },
      { label: 'Cancelar',         next: 'cancelled', color: 'warn'    }
    ],
    recibido: [
      { label: 'Marcar entregado', next: 'delivered', color: '' }
    ]
  };

  constructor(
    private orderService:       OrderService,
    private dialogRef:          MatDialogRef<OrderDetailComponent>,
    private permissionsService: PermissionsService,
    @Inject(MAT_DIALOG_DATA) public data: { order: Order },
    private mensajes: MensajesService,
  ) {
    this.order = { ...data.order };
  }

  get actions(): StatusAction[] {
    const all = this.transitions[this.order.status] ?? [];
    // Payment confirm/reject requires the payments permission
    if (this.order.status === 'paid' && !this.permissionsService.canConfirmPayments()) {
      return [];
    }
    return all;
  }

  async changeStatus(next: OrderStatus): Promise<void> {
    if (next === 'cancelled'
        && !(await this.mensajes.confirmar('Cancelar pedido', `Se cancelará el pedido de ${this.order.customer_name}.`, 'Cancelar pedido', true))) {
      return;
    }
    this.saving = true;
    this.orderService.updateStatus(this.order.id, next).subscribe({
      next: updated => {
        this.order  = updated;
        this.saving = false;
      },
      error: err => {
        this.saving = false;
        this.mensajes.errorHttp('No se pudo cambiar el estado del pedido', err, 'Intente nuevamente.');
      }
    });
  }

  close(): void {
    this.dialogRef.close(true);
  }

  /** Evita mixed-content si la API armó el comprobante con http://. */
  get receiptUrl(): string | null {
    const raw = this.order.payment_receipt_image;
    if (!raw) {
      return null;
    }
    if (raw.startsWith('http://') && typeof window !== 'undefined' && window.location?.protocol === 'https:') {
      return 'https://' + raw.slice('http://'.length);
    }
    return raw;
  }

  // ── WhatsApp ──────────────────────────────────────────────────────
  openWhatsApp(): void {
    const phone = this.cleanPhone(this.order.customer_phone);
    const text  = encodeURIComponent(
      `Hola ${this.order.customer_name}, tu pedido está listo`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  }

  cleanPhone(phone: string): string {
    let cleaned = phone.replace(/[\s\-\(\)\+]/g, '');
    if (cleaned.startsWith('0')) {
      cleaned = '591' + cleaned.slice(1);
    }
    return cleaned;
  }

  // ── Status helpers ────────────────────────────────────────────────
  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      pending:   'Sin comprobante',
      confirmed: 'Comprobante enviado',
      paid:      'Pago verificado',
      recibido:  'Recibido por cliente',
      delivered: 'Entregado',
      cancelled: 'Cancelado'
    };
    return map[status] ?? status;
  }

  // Status pipeline for visual progress
  readonly statusPipeline = ['pending', 'confirmed', 'paid', 'delivered'];

  getStepIndex(status: string): number {
    if (status === 'recibido') return 3;
    return this.statusPipeline.indexOf(status);
  }

  getStepLabel(s: string): string {
    const m: Record<string, string> = {
      pending:   'Sin comprobante',
      confirmed: 'Comprobante enviado',
      paid:      'Pago verificado',
      delivered: 'Entregado'
    };
    return m[s] ?? s;
  }

  getStatusBg(status: string): string {
    const map: Record<string, string> = {
      pending:   'var(--aviso-fondo)',
      confirmed: 'var(--info-fondo)',
      paid:      'var(--turquesa-fondo)',
      recibido:  'var(--exito-fondo)',
      delivered: 'var(--exito-fondo)',
      cancelled: 'var(--error-fondo)'
    };
    return map[status] ?? 'var(--superficie-3)';
  }

  getStatusColor(status: string): string {
    const map: Record<string, string> = {
      pending:   'var(--aviso)',
      confirmed: 'var(--info)',
      paid:      'var(--turquesa)',
      recibido:  'var(--exito)',
      delivered: 'var(--exito)',
      cancelled: 'var(--error)'
    };
    return map[status] ?? 'var(--texto-ayuda)';
  }
}
