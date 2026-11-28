import { Component } from '@angular/core';

import { PreferenciaTema, TemaService } from './tema.service';

/** Barra superior: botón sol / luna y menú con Día, Noche y Automático. */
@Component({
  selector: 'app-tema-boton',
  template: `
    <button mat-icon-button type="button" class="alternar" (click)="temas.alternar()"
            [attr.aria-label]="etiqueta" [matTooltip]="etiqueta">
      <mat-icon>{{ temas.tema === 'noche' ? 'light_mode' : 'dark_mode' }}</mat-icon>
    </button>
    <button mat-icon-button type="button" class="opciones" [matMenuTriggerFor]="menu"
            aria-label="Opciones de tema">
      <mat-icon>arrow_drop_down</mat-icon>
    </button>

    <mat-menu #menu="matMenu" xPosition="before">
      <button mat-menu-item type="button" role="menuitemradio" *ngFor="let o of opciones"
              [class.activo]="temas.preferencia === o.valor"
              [attr.aria-checked]="temas.preferencia === o.valor"
              (click)="temas.elegir(o.valor)">
        <mat-icon>{{ o.icono }}</mat-icon>
        <span>{{ o.texto }}</span>
        <mat-icon class="marca" *ngIf="temas.preferencia === o.valor">check</mat-icon>
      </button>
    </mat-menu>
  `,
  styles: [`
    :host { display: inline-flex; align-items: center; flex: none; margin: 0 8px; }
    .opciones { width: 24px; }
    .marca { margin: 0 0 0 12px; }
    @media (max-width: 600px) {
      :host { margin: 0 2px; }
      .alternar { width: 36px; }
    }
  `],
})
export class TemaBotonComponent {
  readonly opciones: { valor: PreferenciaTema; texto: string; icono: string }[] = [
    { valor: 'dia', texto: 'Día', icono: 'light_mode' },
    { valor: 'noche', texto: 'Noche', icono: 'dark_mode' },
    { valor: 'auto', texto: 'Automático (según el equipo)', icono: 'brightness_auto' },
  ];

  constructor(public temas: TemaService) {}

  get etiqueta(): string {
    return this.temas.tema === 'noche' ? 'Cambiar a modo día' : 'Cambiar a modo noche';
  }
}
