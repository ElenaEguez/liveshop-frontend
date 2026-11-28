import { Component, OnInit } from '@angular/core';

import { ConfigPromociones, PromocionesService } from '../../promociones/promociones.service';
import { MensajesService } from '../../core/services/mensajes.service';

/** Interruptor "Mostrar promociones en mi tienda web". Solo se muestra a quien puede cambiarlo. */
@Component({
  selector: 'app-promos-web-card',
  templateUrl: './promos-web-card.component.html',
  styleUrls: ['./promos-web-card.component.scss'],
})
export class PromosWebCardComponent implements OnInit {
  config: ConfigPromociones | null = null;
  guardando = false;

  constructor(private promociones: PromocionesService, private mensajes: MensajesService) {}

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
        this.mensajes.exito(activar ? 'Promociones activadas en su tienda web.' : 'Promociones desactivadas en su tienda web.');
      },
      error: err => {
        this.config = anterior;
        this.guardando = false;
        this.mensajes.errorHttp('No se pudo guardar el cambio', err, 'Intente nuevamente.');
      },
    });
  }
}
