import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Inventory, InventoryService } from '../../services/inventory.service';
import { MensajesService } from '../../../core/services/mensajes.service';

@Component({
  selector: 'app-edit-stock-dialog',
  templateUrl: './edit-stock-dialog.component.html'
})
export class EditStockDialogComponent implements OnInit {
  form!: FormGroup;
  saving = false;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<EditStockDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { inventory: Inventory },
    private inventoryService: InventoryService,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      quantity: [
        this.data.inventory.quantity,
        [Validators.required, Validators.min(this.data.inventory.reserved_quantity)]
      ]
    });
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving = true;
    const { quantity } = this.form.value;
    this.inventoryService.updateStock(this.data.inventory.id, quantity).subscribe({
      next: () => {
        this.mensajes.exito('Stock actualizado');
        this.dialogRef.close(true);
      },
      error: err => {
        this.mensajes.errorHttp('No se pudo actualizar el stock', err, 'Intente nuevamente.');
        this.saving = false;
      }
    });
  }

  cancel(): void {
    this.dialogRef.close(false);
  }
}
