import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Category, CategoryService } from '../../services/category.service';
import { MensajesService } from '../../../core/services/mensajes.service';

@Component({
  selector: 'app-category-form-dialog',
  templateUrl: './category-form-dialog.component.html'
})
export class CategoryFormDialogComponent implements OnInit {
  form!: FormGroup;
  saving = false;
  isEdit: boolean;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<CategoryFormDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { category?: Category },
    private categoryService: CategoryService,
    private mensajes: MensajesService,
  ) {
    this.isEdit = !!data.category;
  }

  ngOnInit(): void {
    this.form = this.fb.group({
      name:        [this.data.category?.name        ?? '', Validators.required],
      description: [this.data.category?.description ?? '']
    });
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving = true;
    const op = this.isEdit
      ? this.categoryService.updateCategory(this.data.category!.id, this.form.value)
      : this.categoryService.createCategory(this.form.value);

    op.subscribe({
      next: () => {
        this.mensajes.exito(this.isEdit ? 'Categoría actualizada' : 'Categoría creada');
        this.dialogRef.close(true);
      },
      error: err => {
        this.mensajes.errorHttp('No se pudo guardar la categoría', err, 'Revise los datos e intente nuevamente.');
        this.saving = false;
      }
    });
  }

  cancel(): void {
    this.dialogRef.close(false);
  }
}
