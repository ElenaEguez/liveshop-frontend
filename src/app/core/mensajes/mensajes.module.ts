import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule } from '@angular/material/snack-bar';

import { VentanaMensajeComponent } from './ventana-mensaje.component';

/** Se importa una vez en AppModule: MensajesService vive en la raíz. */
@NgModule({
  declarations: [VentanaMensajeComponent],
  imports: [CommonModule, MatButtonModule, MatDialogModule, MatIconModule, MatSnackBarModule],
})
export class MensajesModule {}
