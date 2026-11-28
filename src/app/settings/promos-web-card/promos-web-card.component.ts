import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

import { ConfigPromociones, PromocionesService } from '../../promociones/promociones.service';

/** Interruptor "Mostrar promociones en mi tienda web". Solo se muestra a quien puede cambiarlo. */
@Component({
  selector: 'app-promos-web-card',
  templateUrl: './promos-web-card.component.html',
  styleUrls: ['./promos-web-card.component.scss'],
})
export class PromosWebCardComponent implements OnInit {
  config: ConfigPromociones | null = null;
  guardando = false;

  constructor(private promociones: PromocionesService, private snack: MatSnackBar) {}

  ngOnInit(): void {
    this.promociones.getConfig().subscribe({
      next: config => (this.config = config),
      error: () => (this.config = null),
    });
  }

  cambiar(activar: boolean): void {
    const anterior = this.config!;
    this.config = { ...anterior, tienda_habilitada: activar };
    this.guardando = true;
    this.promociones.setPromocionesWebTienda(activar).subscribe({
      next: config => {
        this.config = config;
        this.guardando = false;
        this.snack.open(
          activar ? 'Promociones activadas en su tienda web.' : 'Promociones desactivadas en su tienda web.',
          'OK', { duration: 3000 },
        );
      },
      error: () => {
        this.config = anterior;
        this.guardando = false;
        this.snack.open('No se pudo guardar el cambio. Intente de nuevo.', 'Cerrar', { duration: 4000 });
      },
    });
  }
}
