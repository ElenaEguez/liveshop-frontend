import { Component, Inject, Optional } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TeamService, CustomRole } from '../services/team.service';
import { MensajesService } from '../../core/services/mensajes.service';

export interface InviteDialogData {
  roles: CustomRole[];
}

@Component({
  selector: 'app-team-invite-dialog',
  templateUrl: './team-invite-dialog.component.html'
})
export class TeamInviteDialogComponent {
  form: FormGroup;
  saving = false;
  roles: CustomRole[];

  constructor(
    private fb: FormBuilder,
    private teamService: TeamService,
    private dialogRef: MatDialogRef<TeamInviteDialogComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: InviteDialogData,
    private mensajes: MensajesService,
  ) {
    this.roles = data?.roles ?? [];
    this.form = this.fb.group({
      email:       ['', [Validators.required, Validators.email]],
      nombre:      [''],
      apellido:    [''],
      custom_role: [null, Validators.required],
      password:    ['']
    });
  }

  onSubmit(): void {
    if (this.form.invalid || this.saving) return;
    this.saving = true;

    const value = this.form.value;
    const payload: any = {
      email:       value.email,
      custom_role: value.custom_role
    };
    if (value.nombre)   payload['nombre']   = value.nombre;
    if (value.apellido) payload['apellido'] = value.apellido;
    if (value.password) payload['password'] = value.password;

    this.teamService.invite(payload).subscribe({
      next: () => this.dialogRef.close(true),
      error: (err) => {
        this.saving = false;
        this.mensajes.errorHttp('No se pudo agregar al miembro', err, 'Revise el correo e intente nuevamente.');
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}
