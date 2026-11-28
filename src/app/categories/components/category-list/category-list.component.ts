import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { Category, CategoryService } from '../../services/category.service';
import { CategoryFormDialogComponent } from '../category-form-dialog/category-form-dialog.component';
import { MensajesService } from '../../../core/services/mensajes.service';

@Component({
  selector: 'app-category-list',
  templateUrl: './category-list.component.html',
  styleUrls: ['./category-list.component.css']
})
export class CategoryListComponent implements OnInit {
  categories: Category[] = [];
  displayedColumns = ['name', 'description', 'actions'];
  searchControl = new FormControl('');
  pageIndex = 0;
  pageSize = 50;
  totalCount = 0;
  loading = false;

  constructor(
    private categoryService: CategoryService,
    private dialog: MatDialog,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.loadCategories();
    this.searchControl.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(() => {
      this.pageIndex = 0;
      this.loadCategories();
    });
  }

  loadCategories(): void {
    this.loading = true;
    const search = this.searchControl.value?.trim() || undefined;
    this.categoryService.getCategories(this.pageIndex + 1, this.pageSize, search).subscribe({
      next: (data) => {
        this.categories = data.results;
        this.totalCount = data.count;
        this.loading = false;
      },
      error: err => {
        this.loading = false;
        this.mensajes.errorHttp('No se pudieron cargar las categorías', err, 'Actualice la página.');
      }
    });
  }

  onPage(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.pageSize = e.pageSize;
    this.loadCategories();
  }

  openForm(category?: Category): void {
    const dialogRef = this.dialog.open(CategoryFormDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'dialog-md',
      data: { category }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) this.loadCategories();
    });
  }

  async delete(category: Category): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar categoría', `¿Eliminar la categoría "${category.name}"? Esta acción no se puede deshacer.`, 'Eliminar', true))) return;
    this.categoryService.deleteCategory(category.id).subscribe({
      next: () => {
        this.mensajes.exito('Categoría eliminada');
        this.loadCategories();
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo eliminar la categoría', err, 'No se puede eliminar la categoría.');
      }
    });
  }
}
