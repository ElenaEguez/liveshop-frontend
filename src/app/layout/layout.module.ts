import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatBadgeModule } from '@angular/material/badge';
import { MatMenuModule } from '@angular/material/menu';
import { TemaBotonComponent } from '../core/tema/tema-boton.component';
import { LayoutComponent } from './layout.component';
import { AvisosPedidosComponent } from '../core/notificaciones/avisos-pedidos.component';
import { SonidoPedidosBotonComponent } from '../core/notificaciones/sonido-pedidos-boton.component';

@NgModule({
  declarations: [LayoutComponent, AvisosPedidosComponent, SonidoPedidosBotonComponent, TemaBotonComponent],
  imports: [
    CommonModule,
    RouterModule,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatBadgeModule,
    MatMenuModule,
  ],
  exports: [LayoutComponent]
})
export class LayoutModule {}
