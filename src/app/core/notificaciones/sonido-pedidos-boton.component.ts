import { Component } from '@angular/core';

import { SonidoPedidosService } from './sonido-pedidos.service';

/** Botón de la barra superior: activar o silenciar el sonido de pedidos. */
@Component({
  selector: 'app-sonido-pedidos-boton',
  template: `
    <ng-container [ngSwitch]="sonido.estado$ | async">
      <button mat-stroked-button type="button" class="activar" *ngSwitchCase="'sin-activar'"
              (click)="sonido.activar()">
        <mat-icon>notifications_active</mat-icon>
        <span class="texto">Activar sonido de pedidos</span>
      </button>
      <button mat-icon-button type="button" *ngSwitchCase="'activo'" (click)="sonido.silenciar()"
              matTooltip="Silenciar pedidos" aria-label="Silenciar el sonido de pedidos">
        <mat-icon>volume_up</mat-icon>
      </button>
      <button mat-icon-button type="button" *ngSwitchCase="'silenciado'" (click)="sonido.activar()"
              matTooltip="Activar sonido de pedidos" aria-label="Activar sonido de pedidos">
        <mat-icon>volume_off</mat-icon>
      </button>
    </ng-container>
  `,
  styles: [`
    .activar mat-icon { margin-right: 4px; }
    @media (max-width: 700px) {
      .activar { min-width: 0; padding: 0 8px; }
      .activar .texto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
      .activar mat-icon { margin: 0; }
    }
  `],
})
export class SonidoPedidosBotonComponent {
  constructor(public sonido: SonidoPedidosService) {}
}
