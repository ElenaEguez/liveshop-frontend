import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

export interface DatosVentana {
  tipo: 'error' | 'confirmar';
  titulo: string;
  mensaje: string;
  /** Botón principal además de cerrar (confirmar, o una salida del error). */
  accion?: string;
  /** Confirmaciones que borran o anulan: botón en rojo. */
  destructiva?: boolean;
}

/** Ventana centrada de error o confirmación. Cierra con true si se elige la acción. */
@Component({
  selector: 'app-ventana-mensaje',
  templateUrl: './ventana-mensaje.component.html',
  styleUrls: ['./ventana-mensaje.component.scss'],
})
export class VentanaMensajeComponent {
  constructor(@Inject(MAT_DIALOG_DATA) public datos: DatosVentana) {}

  /** Un error nuevo reemplaza el contenido: las ventanas no se apilan. */
  mostrar(datos: DatosVentana): void {
    this.datos = datos;
  }
}
