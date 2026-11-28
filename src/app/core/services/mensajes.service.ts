import { Injectable } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';

import { httpErrorMessage } from '../../shared/api-utils';
import { DatosVentana, VentanaMensajeComponent } from '../mensajes/ventana-mensaje.component';

export interface AccionMensaje {
  texto: string;
  ejecutar: () => void;
}

const DURACION_AVISO_MS = 3000;

/**
 * Único punto para hablar con el usuario:
 * - error(): ventana centrada, para lo que impide completar algo.
 * - exito() / info(): aviso pequeño abajo, que no bloquea.
 * - confirmar(): ventana con "Cancelar" y la acción, antes de borrar o anular.
 * Los errores de un campo se muestran bajo el campo, no aquí.
 */
@Injectable({ providedIn: 'root' })
export class MensajesService {
  private ventanaError: MatDialogRef<VentanaMensajeComponent> | null = null;
  private accionError: AccionMensaje | undefined;
  private confirmando = false;

  constructor(
    private dialog: MatDialog,
    private snack: MatSnackBar,
    private router: Router,
  ) {}

  error(titulo: string, mensaje: string, accion?: AccionMensaje): void {
    const datos: DatosVentana = { tipo: 'error', titulo, mensaje, accion: accion?.texto };
    this.accionError = accion;
    if (this.ventanaError) {
      this.ventanaError.componentInstance.mostrar(datos);
      return;
    }
    const ventana = this.abrir(datos, 'alertdialog');
    this.ventanaError = ventana;
    ventana.afterClosed().subscribe(eligioAccion => {
      this.ventanaError = null;
      if (eligioAccion === true) {
        this.accionError?.ejecutar();
      }
    });
  }

  /**
   * Error de una petición, traducido a lenguaje simple. Un 401 que el
   * interceptor resuelve renovando el token nunca llega aquí; si llega, la
   * sesión ya no se pudo renovar.
   */
  errorHttp(titulo: string, err: unknown, porDefecto?: string, accion?: AccionMensaje): void {
    if ((err as { status?: number })?.status === 401) {
      this.error('Su sesión venció', 'Ingrese nuevamente para continuar.', {
        texto: 'Ingresar',
        ejecutar: () => this.router.navigate(['/auth/login']),
      });
      return;
    }
    this.error(titulo, httpErrorMessage(err, porDefecto || 'Intente nuevamente.'), accion);
  }

  exito(mensaje: string): void {
    this.aviso(mensaje, 'snack-exito');
  }

  info(mensaje: string): void {
    this.aviso(mensaje, 'snack-info');
  }

  /** true solo si el usuario elige la acción. Cancelar o Esc devuelven false. */
  confirmar(titulo: string, mensaje: string, accion = 'Confirmar', destructiva = false): Promise<boolean> {
    if (this.confirmando) {
      return Promise.resolve(false);
    }
    this.confirmando = true;
    return new Promise(resolve => {
      this.abrir({ tipo: 'confirmar', titulo, mensaje, accion, destructiva }, 'dialog')
        .afterClosed()
        .subscribe(resultado => {
          this.confirmando = false;
          resolve(resultado === true);
        });
    });
  }

  private abrir(datos: DatosVentana, role: 'dialog' | 'alertdialog'): MatDialogRef<VentanaMensajeComponent> {
    return this.dialog.open(VentanaMensajeComponent, {
      data: datos,
      role,
      width: '440px',
      maxWidth: '94vw',
      // El foco queda en la ventana, no en un botón: así el Enter de un lector
      // de códigos de barras no la cierra ni confirma nada por accidente.
      autoFocus: false,
      restoreFocus: true,
    });
  }

  private aviso(mensaje: string, clase: string): void {
    this.snack.open(mensaje, '', {
      duration: DURACION_AVISO_MS,
      verticalPosition: 'bottom',
      panelClass: clase,
    });
  }
}
