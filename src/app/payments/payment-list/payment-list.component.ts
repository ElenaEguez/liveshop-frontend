import { Component, OnInit, OnDestroy } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Subscription } from 'rxjs';
import { debounceTime, filter } from 'rxjs/operators';
import { Payment, PaymentService } from '../services/payment.service';
import { PaymentVerifyComponent } from '../payment-verify/payment-verify.component';
import { PaymentReceiptDialogComponent } from '../payment-receipt-dialog/payment-receipt-dialog.component';
import { VendorProfileService } from '../../my-store/services/vendor-profile.service';
import { VendorSocketService } from '../../core/vendor-socket.service';
import { MensajesService } from '../../core/services/mensajes.service';

@Component({
  selector: 'app-payment-list',
  templateUrl: './payment-list.component.html',
  styleUrls: ['./payment-list.component.css']
})
export class PaymentListComponent implements OnInit, OnDestroy {
  payments:    Payment[] = [];
  allPayments: Payment[] = [];
  activeFilter = '';
  loading    = false;
  loadError  = false;
  totalCount = 0;
  pageSize   = 20;
  currentPage = 0;

  displayedColumns = ['id', 'customer', 'product', 'amount', 'method', 'reference', 'status', 'date', 'actions'];

  statusOptions = [
    { value: '',          label: 'Todos'       },
    { value: 'submitted', label: 'Enviados'    },
    { value: 'confirmed', label: 'Confirmados' },
    { value: 'rejected',  label: 'Rechazados'  }
  ];

  private socketSub?: Subscription;

  constructor(
    private paymentService: PaymentService,
    private vendorProfileService: VendorProfileService,
    private vendorSocket: VendorSocketService,
    private dialog:   MatDialog,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.loadPayments(this.activeFilter);

    // Connect WS and auto-refresh on payment events
    this.vendorProfileService.getProfile().subscribe(profile => {
      this.vendorSocket.connect(profile.id);
      this.socketSub = this.vendorSocket.events.pipe(
        filter(e => ['payment_submitted', 'payment_confirmed', 'payment_rejected'].includes(e.type)),
        debounceTime(400)
      ).subscribe(() => this.loadPayments(this.activeFilter, this.currentPage));
    });
  }

  loadPayments(filter: string = this.activeFilter, page: number = this.currentPage): void {
    this.activeFilter = filter;
    this.currentPage  = page;
    this.loading   = true;
    this.loadError = false;

    this.paymentService.getPayments(filter as any, page + 1, this.pageSize).subscribe({
      next: (response) => {
        this.payments    = response.results;
        this.allPayments = response.results;
        this.totalCount  = response.count;
        this.loading = false;
      },
      error: (err: any) => {
        console.error('[PaymentList] Error:', err);
        this.loadError = true;
        this.loading   = false;
      }
    });
  }

  filterByStatus(filter: string): void {
    this.loadPayments(filter, 0);
  }

  onPageChange(event: { pageIndex: number; pageSize: number }): void {
    this.pageSize = event.pageSize;
    this.loadPayments(this.activeFilter, event.pageIndex);
  }

  /** Confirma el pago directamente desde la tabla (sin dialog). */
  confirmInline(payment: Payment, event: MouseEvent): void {
    event.stopPropagation();
    this.paymentService.confirmPayment(payment.id).subscribe({
      next: () => {
        this.mensajes.exito('Pago confirmado');
        this.loadPayments(this.activeFilter);
      },
      error: err => this.mensajes.errorHttp('No se pudo confirmar el pago', err, 'Actualice la lista y revise el estado del pago.')
    });
  }

  /** Rechaza el pago directamente desde la tabla (sin dialog). */
  async rejectInline(payment: Payment, event: MouseEvent): Promise<void> {
    event.stopPropagation();
    if (!(await this.mensajes.confirmar('Rechazar pago', `Se rechazará el comprobante de ${payment.customer_name}.`, 'Rechazar pago', true))) return;
    this.paymentService.rejectPayment(payment.id).subscribe({
      next: () => {
        this.mensajes.exito('Pago rechazado');
        this.loadPayments(this.activeFilter);
      },
      error: err => this.mensajes.errorHttp('No se pudo rechazar el pago', err, 'Actualice la lista y revise el estado del pago.')
    });
  }

  /** Abre el comprobante en pantalla completa (solo imagen). */
  viewReceipt(payment: Payment, event: MouseEvent): void {
    event.stopPropagation();
    const url = this.getReceiptUrl(payment.receipt_image);
    if (!url) return;
    this.dialog.open(PaymentReceiptDialogComponent, {
      data: { url },
      width: '640px',
      maxWidth: '92vw',
      maxHeight: '90vh',
      autoFocus: false,
      disableClose: false,
      panelClass: 'dialog-lg'
    });
  }

  /** Abre el dialog completo de verificación (detalle + confirmar/rechazar). */
  openVerify(payment: Payment): void {
    const dialogRef = this.dialog.open(PaymentVerifyComponent, {
      width: '640px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      disableClose: false,
      panelClass: 'dialog-lg',
      data: { payment }
    });
    dialogRef.afterClosed().subscribe((updated: boolean) => {
      if (updated) this.loadPayments(this.activeFilter);
    });
  }

  getReceiptUrl(path: string | null): string | null {
    return this.paymentService.getReceiptUrl(path);
  }

  getMethodLabel(method: string): string {
    return this.paymentService.getMethodLabel(method);
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      pending:   'Sin comprobante',
      submitted: 'Enviado',
      confirmed: 'Confirmado',
      rejected:  'Rechazado'
    };
    return map[status] ?? status;
  }

  getStatusBg(status: string): string {
    const map: Record<string, string> = {
      pending:   'var(--superficie-3)',
      submitted: 'var(--aviso-fondo)',
      confirmed: 'var(--exito-fondo)',
      rejected:  'var(--error-fondo)'
    };
    return map[status] ?? 'var(--superficie-3)';
  }

  getStatusColor(status: string): string {
    const map: Record<string, string> = {
      pending:   'var(--texto-ayuda)',
      submitted: 'var(--aviso)',
      confirmed: 'var(--exito)',
      rejected:  'var(--error)'
    };
    return map[status] ?? 'var(--texto-ayuda)';
  }

  ngOnDestroy(): void {
    this.socketSub?.unsubscribe();
  }
}
