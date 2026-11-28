import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ExpensesService, CategoriaGasto } from '../expenses.service';
import { GastoDialogComponent } from '../gasto-dialog/gasto-dialog.component';
import { HistorialGastosDialogComponent } from '../historial-gastos-dialog/historial-gastos-dialog.component';
import { MensajesService } from '../../core/services/mensajes.service';

interface CatRow {
  categoria: CategoriaGasto;
  total: number;
  count: number;
}

@Component({
  selector: 'app-gastos',
  templateUrl: './gastos.component.html',
  styleUrls: ['./gastos.component.scss'],
})
export class GastosComponent implements OnInit {
  catRows: CatRow[] = [];
  loading = false;
  activePeriodo = 'todo';
  activeFecha = '';
  showDatePicker = false;
  displayedColumns = ['categoria', 'total', 'acciones'];

  constructor(
    private svc: ExpensesService,
    private dialog: MatDialog,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    const periodoMap: Record<string,string> = {
      '7d': 'week', '30d': 'month', 'año': 'year', 'hoy': 'today',
    };

    this.svc.getCategorias().subscribe({
      next: cats => {
        const filters: any = { page_size: 200 };
        if (this.activePeriodo !== 'todo' && this.activePeriodo !== 'dia') {
          filters.periodo = periodoMap[this.activePeriodo];
        }
        if (this.activePeriodo === 'dia' && this.activeFecha) {
          filters.fecha = this.activeFecha;
        }

        this.svc.getGastos(filters).subscribe({
          next: res => {
            const totals = new Map<number | null, { total: number; count: number }>();
            for (const g of res.results) {
              const key = g.categoria ?? null;
              if (!totals.has(key)) totals.set(key, { total: 0, count: 0 });
              const entry = totals.get(key)!;
              entry.total += parseFloat(g.monto);
              entry.count++;
            }

            const sinCat: CategoriaGasto = { id: 0, nombre: 'Sin categoría' };
            const allCats = [...cats];
            if (totals.has(null)) allCats.unshift(sinCat);

            this.catRows = allCats.map(cat => ({
              categoria: cat,
              total: totals.get(cat.id === 0 ? null : cat.id)?.total ?? 0,
              count: totals.get(cat.id === 0 ? null : cat.id)?.count ?? 0,
            })).filter(r => r.total > 0 || cats.includes(r.categoria));

            this.loading = false;
          },
          error: () => { this.loading = false; },
        });
      },
      error: () => { this.loading = false; },
    });
  }

  setPeriodo(p: string): void {
    this.activePeriodo = p;
    this.showDatePicker = p === 'dia';
    if (p !== 'dia') this.load();
  }

  limpiarFiltro(): void {
    this.activePeriodo = 'todo';
    this.activeFecha = '';
    this.showDatePicker = false;
    this.load();
  }

  nuevoGasto(): void {
    const ref = this.dialog.open(GastoDialogComponent, {
      width: '460px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'dialog-md',
      disableClose: true
    });
    ref.afterClosed().subscribe(r => { if (r) { this.mensajes.exito('Gasto registrado.'); this.load(); } });
  }

  verGastos(row: CatRow): void {
    this.dialog.open(HistorialGastosDialogComponent, {
      width: '760px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: ['dialog-lg', 'responsive-dialog'],
      data: { categoria: row.categoria, periodo: this.activePeriodo, fecha: this.activeFecha },
    });
  }

  async eliminarCategoria(row: CatRow): Promise<void> {
    if (row.categoria.id === 0) return;
    if (!(await this.mensajes.confirmar('Eliminar categoría', `¿Eliminar categoría "${row.categoria.nombre}"?`, 'Eliminar', true))) return;
    this.svc.deleteCategoria(row.categoria.id).subscribe({
      next: () => { this.mensajes.exito('Categoría eliminada.'); this.load(); },
      error: err => this.mensajes.errorHttp('No se pudo eliminar la categoría', err, 'No se puede eliminar porque tiene gastos registrados.'),
    });
  }
}
