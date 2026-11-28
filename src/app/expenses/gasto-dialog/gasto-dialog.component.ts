import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { ExpensesService, CategoriaGasto } from '../expenses.service';
import { MensajesService } from '../../core/services/mensajes.service';

@Component({
  selector: 'app-gasto-dialog',
  templateUrl: './gasto-dialog.component.html',
})
export class GastoDialogComponent implements OnInit {
  form!: FormGroup;
  categorias: CategoriaGasto[] = [];
  loading = false;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<GastoDialogComponent>,
    private svc: ExpensesService,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      fecha:      [new Date().toISOString().substring(0, 10), Validators.required],
      monto:      [null, [Validators.required, Validators.min(0.01)]],
      concepto:   ['', Validators.required],
      categoria:  [null],
      notas:      [''],
    });
    this.loadCategorias();
  }

  loadCategorias(): void {
    this.svc.getCategorias().subscribe(c => this.categorias = c);
  }

  guardar(): void {
    if (this.form.invalid) return;
    this.loading = true;
    this.svc.createGasto(this.form.value).subscribe({
      next: g => this.dialogRef.close(g),
      error: err => {
        this.mensajes.errorHttp('No se pudo registrar el gasto', err, 'Revise los datos e intente nuevamente.');
        this.loading = false;
      },
    });
  }
}
