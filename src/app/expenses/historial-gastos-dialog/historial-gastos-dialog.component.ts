import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ExpensesService, GastoOperativo, CategoriaGasto } from '../expenses.service';
import { MensajesService } from '../../core/services/mensajes.service';

export interface HistorialDialogData {
  categoria: CategoriaGasto;
  periodo: string;
  fecha?: string;
}

@Component({
  selector: 'app-historial-gastos-dialog',
  templateUrl: './historial-gastos-dialog.component.html',
  styles: [`
    .historial-dialog-content { min-width: 0; }
    .historial-table { width: 100%; min-width: 680px; }
    .loading-center { display: flex; justify-content: center; padding: 32px; }
    .no-data { text-align: center; padding: 24px; color: var(--texto-ayuda); }
    .status-chip {
      padding: 2px 8px; border-radius: 10px; font-size: 11px;
      &.status-aprobado { background: var(--exito-fondo); color: var(--exito); }
      &.status-pendiente { background: var(--aviso-fondo); color: var(--aviso); }
      &.status-anulado { background: var(--superficie-3); color: var(--texto-ayuda); }
    }
  `],
})
export class HistorialGastosDialogComponent implements OnInit {
  gastos: GastoOperativo[] = [];
  loading = false;
  displayedColumns = ['id', 'fecha', 'concepto', 'monto', 'usuario', 'notas', 'status', 'acciones'];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: HistorialDialogData,
    private svc: ExpensesService,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    const periodoMap: Record<string,string> = {
      'todo': '', '7d': 'week', '30d': 'month', 'año': 'year', 'hoy': 'today',
    };
    this.svc.getGastos({
      categoria_id: this.data.categoria.id,
      periodo: periodoMap[this.data.periodo] || undefined,
      fecha: this.data.fecha,
      page_size: 100,
    }).subscribe({
      next: res => { this.gastos = res.results; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  async anular(gasto: GastoOperativo): Promise<void> {
    if (!(await this.mensajes.confirmar('Anular gasto', `¿Anular el gasto "${gasto.concepto}"?`, 'Anular gasto', true))) return;
    this.svc.anularGasto(gasto.id).subscribe({
      next: () => {
        this.mensajes.exito('Gasto anulado.');
        this.load();
      },
      error: err => this.mensajes.errorHttp('No se pudo anular el gasto', err, 'Intente nuevamente.'),
    });
  }
}
