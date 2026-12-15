import { Component } from '@angular/core';

import { AvisosPedidosService } from './avisos-pedidos.service';

/** Tarjetas de aviso: no bloquean la pantalla. */
@Component({
  selector: 'app-avisos-pedidos',
  templateUrl: './avisos-pedidos.component.html',
  styleUrls: ['./avisos-pedidos.component.scss'],
})
export class AvisosPedidosComponent {
  constructor(public avisos: AvisosPedidosService) {}
}
