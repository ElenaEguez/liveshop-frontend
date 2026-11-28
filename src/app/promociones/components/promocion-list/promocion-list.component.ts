import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';

import { Promocion, PromocionesService } from '../../promociones.service';
import { PromocionFormDialogComponent } from '../promocion-form-dialog/promocion-form-dialog.component';
import { MensajesService } from '../../../core/services/mensajes.service';

@Component({
  selector: 'app-promocion-list',
  templateUrl: './promocion-list.component.html',
  styleUrls: ['./promocion-list.component.scss'],
})
export class PromocionListComponent implements OnInit {
  promociones: Promocion[] = [];
  loading = false;
  displayedColumns = ['nombre', 'tipo_valor', 'alcance', 'canales', 'vigencia', 'estado', 'acciones'];

  constructor(
    private svc: PromocionesService,
    private dialog: MatDialog,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading = true;
    this.svc.getPromociones().subscribe({
      next: data => { this.promociones = data; this.loading = false; },
      error: err => {
        this.loading = false;
        this.mensajes.errorHttp('No se pudieron cargar las promociones', err, 'Actualice la página.');
      },
    });
  }

  abrirFormulario(promocion?: Promocion): void {
    const ref = this.dialog.open(PromocionFormDialogComponent, {
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      data: { promocion: promocion || null },
    });
    ref.afterClosed().subscribe(saved => {
      if (saved) {
        this.mensajes.exito('Promoción guardada.');
        this.cargar();
      }
    });
  }

  async eliminar(promocion: Promocion): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar promoción', `¿Eliminar la promoción "${promocion.nombre}"?`, 'Eliminar', true))) return;
    this.svc.deletePromocion(promocion.id).subscribe({
      next: () => {
        this.mensajes.exito('Promoción eliminada.');
        this.promociones = this.promociones.filter(p => p.id !== promocion.id);
      },
      error: err => this.mensajes.errorHttp('No se pudo eliminar la promoción', err, 'Intente nuevamente.'),
    });
  }

  toggleActiva(promocion: Promocion): void {
    const nuevoValor = !promocion.activa;
    this.svc.updatePromocion(promocion.id, { activa: nuevoValor }).subscribe({
      next: actualizado => { promocion.activa = actualizado.activa; promocion.estado = actualizado.estado; },
      error: err => this.mensajes.errorHttp('No se pudo cambiar la promoción', err, 'Intente nuevamente.'),
    });
  }

  alcanceLabel(promocion: Promocion): string {
    const partes: string[] = [];
    if (promocion.productos_detalle?.length) {
      partes.push(`${promocion.productos_detalle.length} producto${promocion.productos_detalle.length !== 1 ? 's' : ''}`);
    }
    if (promocion.categorias_detalle?.length) {
      partes.push(`${promocion.categorias_detalle.length} categoría${promocion.categorias_detalle.length !== 1 ? 's' : ''}`);
    }
    return partes.join(' + ') || 'Sin alcance';
  }

  estadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      activa: 'Activa', programada: 'Programada', vencida: 'Vencida', inactiva: 'Inactiva',
    };
    return labels[estado] || estado;
  }

  estadoColor(estado: string): string {
    const colores: Record<string, string> = {
      activa: 'var(--exito)', programada: 'var(--info)', vencida: 'var(--texto-ayuda)', inactiva: 'var(--error)',
    };
    return colores[estado] || 'var(--texto-ayuda)';
  }
}
