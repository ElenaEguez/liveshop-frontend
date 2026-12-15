import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Product, Category, PaginatedResponse, ProductService } from '../products.service';
import { ProductFormComponent } from '../product-form/product-form.component';

@Component({
  selector: 'app-product-list',
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.css']
})
export class ProductListComponent implements OnInit {
  products: Product[] = [];
  categories: Category[] = [];
  availableTallas: string[] = [];
  availableColors: string[] = [];

  currentPage = 1;
  totalItems = 0;
  pageSize = 10;

  searchControl    = new FormControl('');
  categoryControl  = new FormControl('');
  tallaControl     = new FormControl('');
  colorControl     = new FormControl('');

  displayedColumns: string[] = ['name', 'internal_code', 'price', 'stock', 'category', 'status', 'actions'];

  constructor(
    private productService: ProductService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
  ) {}

  displayStock(product: Product): number {
    const real = (product as Product & { stock_real?: number }).stock_real;
    if (real != null) {
      return real;
    }
    return product.stock_disponible ?? product.stock ?? 0;
  }

  /** La tienda web oculta los productos con precio 0 aunque tengan el canal Web activo. */
  faltaPrecioParaWeb(product: Product): boolean {
    return product.is_active && !!product.is_active_web && !(Number(product.price) > 0);
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadVariantOptions();
    this.loadProducts();

    this.searchControl.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(() => { this.currentPage = 1; this.loadProducts(); });

    this.categoryControl.valueChanges.subscribe(() => { this.currentPage = 1; this.loadProducts(); });
    this.tallaControl.valueChanges.subscribe(() => { this.currentPage = 1; this.loadProducts(); });
    this.colorControl.valueChanges.subscribe(() => { this.currentPage = 1; this.loadProducts(); });
  }

  loadProducts(): void {
    const search   = this.searchControl.value   || undefined;
    const category = this.categoryControl.value  ? Number(this.categoryControl.value) : undefined;
    const talla    = this.tallaControl.value     || undefined;
    const color    = this.colorControl.value     || undefined;

    this.productService.getProducts(this.currentPage, search, category, talla, color).subscribe(
      (response: any) => {
        if (Array.isArray(response)) {
          this.products   = response;
          this.totalItems = response.length;
        } else {
          this.products   = response.results || [];
          this.totalItems = response.count   || 0;
        }
      },
      error => console.error('Error loading products:', error)
    );
  }

  get totalPages(): number {
    return Math.ceil(this.totalItems / this.pageSize);
  }

  loadCategories(): void {
    this.productService.getCategories().subscribe({
      next: categories => { this.categories = categories; },
      error: err => console.error('Error loading categories:', err),
    });
  }

  loadVariantOptions(): void {
    this.productService.getAllVariantOptions().subscribe({
      next: opts => {
        this.availableTallas = opts.tallas;
        this.availableColors = opts.colors;
      },
      error: () => {}
    });
  }

  clearFilters(): void {
    this.searchControl.setValue('');
    this.categoryControl.setValue('');
    this.tallaControl.setValue('');
    this.colorControl.setValue('');
  }

  get hasActiveFilters(): boolean {
    return !!(this.searchControl.value || this.categoryControl.value ||
              this.tallaControl.value  || this.colorControl.value);
  }

  openProductForm(product?: Product): void {
    const dialogRef = this.dialog.open(ProductFormComponent, {
      width: '700px',
      data: { product },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result === true) {
        this.loadProducts();
        return;
      }
      const openId = result?.openProductId;
      if (openId) {
        this.productService.getProduct(openId).subscribe({
          next: product => this.viewProduct(product),
          error: () => {
            this.snackBar.open(
              `No se pudo abrir el producto #${openId}.`,
              'Cerrar',
              { duration: 5000, panelClass: ['snack-error'] },
            );
          },
        });
      }
    });
  }

  viewProduct(product: Product): void {
    this.dialog.open(ProductFormComponent, {
      width: '700px',
      data: { product, viewOnly: true },
      disableClose: false,
    });
  }

  deleteProduct(product: Product): void {
    if (!confirm(`¿Eliminar el producto "${product.name}"?`)) return;
    this.productService.deleteProduct(product.id!).subscribe({
      next: () => {
        this.snackBar.open('Producto eliminado.', 'Cerrar', { duration: 3000 });
        this.loadProducts();
      },
      error: (err) => {
        const msg = err.error?.detail
          || err.error?.error
          || (typeof err.error === 'string' ? err.error : null)
          || 'No se puede eliminar el producto.';
        this.snackBar.open(msg, 'Cerrar', { duration: 5000, panelClass: 'snack-error' });
      },
    });
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadProducts();
  }

  getCategoryName(categoryId: number): string {
    const category = this.categories.find(c => c.id === categoryId);
    return category ? category.name : 'Sin categoría';
  }

}