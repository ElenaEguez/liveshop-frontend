import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { debounceTime } from 'rxjs/operators';
import {
  SettingsService, MetodoPago, Sucursal, Cupon, Comprobante, TicketConfig, Caja,
} from '../settings.service';
import { MetodoPagoDialogComponent } from '../metodo-pago-dialog/metodo-pago-dialog.component';
import { CuponDialogComponent } from '../cupon-dialog/cupon-dialog.component';
import { SucursalDialogComponent } from '../sucursal-dialog/sucursal-dialog.component';
import { ExpensesService, CategoriaGasto } from '../../expenses/expenses.service';
import { VendorProfileService } from '../../my-store/services/vendor-profile.service';
import { MensajesService } from '../../core/services/mensajes.service';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss'],
})
export class SettingsComponent implements OnInit {

  // ── Tab 1: Métodos de Pago ────────────────────────────────────────────────
  metodosPago: MetodoPago[] = [];
  mpCols = ['icono', 'nombre', 'tipo', 'orden', 'acciones'];

  // ── Tab 2: Ticket config ──────────────────────────────────────────────────
  ticketForm!: FormGroup;
  ticketPreview: TicketConfig = {
    mostrar_logo: true, nombre_empresa: 'Mi Tienda', ruc_nit: '',
    direccion: '', telefono: '', texto_pie: '¡Gracias por su compra!',
    mostrar_qr: false, moneda: 'Bs.', ancho_ticket: 80,
  };
  ticketSaving = false;

  // ── Tab 3: Sucursales & Cajas ─────────────────────────────────────────────
  sucursales: Sucursal[] = [];
  cajasBySucursal: Record<number, Caja[]> = {};
  newCajaNombre: Record<number, string> = {};
  newAlmacenNombre: Record<number, string> = {};

  // ── Tab 4: Comprobantes ───────────────────────────────────────────────────
  comprobantes: Comprobante[] = [];
  editingComp: number | null = null;
  editCorrelativo: Record<number, number> = {};
  compCols = ['tipo', 'serie', 'correlativo', 'acciones'];

  // ── Tab 5: Cupones ────────────────────────────────────────────────────────
  cupones: Cupon[] = [];
  cuponCols = ['codigo', 'tipo', 'valor', 'usos', 'vencimiento', 'status', 'acciones'];

  // ── Tab 6: Categorías de Gasto ───────────────────────────────────────────
  categoriasGasto: CategoriaGasto[] = [];
  newCategoriaNombre = '';
  now = new Date();

  // ── Vendor logo (para preview ticket) ────────────────────────────────────
  vendorLogo: string | null = null;

  // ── Método de inventario ──────────────────────────────────────────────────
  inventoryMethod: 'peps' | 'ueps' | 'promedio' = 'peps';
  inventoryMethodSaving = false;
  readonly inventoryMethodOptions = [
    { value: 'peps',     label: 'PEPS — Primeros en entrar, primeros en salir' },
    { value: 'ueps',     label: 'UEPS — Últimos en entrar, primeros en salir' },
    { value: 'promedio', label: 'Costo Promedio' },
  ];

  constructor(
    private fb: FormBuilder,
    private svc: SettingsService,
    private expensesSvc: ExpensesService,
    private vendorProfileSvc: VendorProfileService,
    private dialog: MatDialog,
    private mensajes: MensajesService,
  ) {}

  ngOnInit(): void {
    this.initTicketForm();
    this.loadAll();
  }

  private loadAll(): void {
    this.expensesSvc.getCategorias().subscribe(c => this.categoriasGasto = c);
    this.vendorProfileSvc.getProfile().subscribe({
      next: p => {
        const logo = p.logo ?? null;
        if (logo && !logo.startsWith('http')) {
          const base = this.vendorProfileSvc.mediaBase;
          this.vendorLogo = `${base}${logo}`;
        } else {
          this.vendorLogo = logo;
        }
        this.inventoryMethod = p.inventory_method ?? 'peps';
      },
      error: () => {},
    });
    this.svc.getMetodosPago().subscribe(m => this.metodosPago = m);
    this.svc.getSucursales().subscribe(s => {
      this.sucursales = s;
      s.forEach(suc => this.loadCajas(suc.id));
    });
    this.svc.getComprobantes().subscribe(c => this.comprobantes = c);
    this.svc.getCupones().subscribe(c => this.cupones = c);
    this.svc.getTicketConfig().subscribe(cfg => {
      this.ticketPreview = cfg;
      this.ticketForm.patchValue(cfg, { emitEvent: false });
    });
  }

  // ── Ticket form ───────────────────────────────────────────────────────────

  private initTicketForm(): void {
    this.ticketForm = this.fb.group({
      mostrar_logo:    [true],
      nombre_empresa:  ['', Validators.required],
      ruc_nit:         [''],
      direccion:       [''],
      telefono:        [''],
      texto_pie:       ['¡Gracias por su compra!'],
      moneda:          ['Bs.'],
      ancho_ticket:    [80],
    });

    this.ticketForm.valueChanges.pipe(debounceTime(200)).subscribe(v => {
      this.ticketPreview = { ...this.ticketPreview, ...v };
    });
  }

  saveInventoryMethod(): void {
    this.inventoryMethodSaving = true;
    const fd = new FormData();
    fd.append('inventory_method', this.inventoryMethod);
    this.vendorProfileSvc.updateProfile(fd).subscribe({
      next: () => {
        this.inventoryMethodSaving = false;
        this.mensajes.exito('Método de inventario guardado.');
      },
      error: err => {
        this.inventoryMethodSaving = false;
        this.mensajes.errorHttp('No se pudo guardar el método de inventario', err, 'Intente nuevamente.');
      },
    });
  }

  saveTicket(): void {
    if (this.ticketForm.invalid) return;
    this.ticketSaving = true;
    const payload = { ...this.ticketForm.value, mostrar_logo: true, mostrar_qr: false };
    this.svc.saveTicketConfig(payload).subscribe({
      next: () => { this.ticketSaving = false; this.mensajes.exito('Configuración guardada.'); },
      error: err => { this.ticketSaving = false; this.mensajes.errorHttp('No se pudo guardar la configuración', err, 'Intente nuevamente.'); },
    });
  }

  // ── Métodos de pago ───────────────────────────────────────────────────────

  abrirMetodoDialog(m?: MetodoPago): void {
    const ref = this.dialog.open(MetodoPagoDialogComponent, {
      width: '420px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'dialog-md',
      data: { metodo: m },
      disableClose: true
    });
    ref.afterClosed().subscribe(r => { if (r) { this.mensajes.exito('Guardado.'); this.svc.getMetodosPago().subscribe(l => this.metodosPago = l); } });
  }

  async eliminarMetodo(m: MetodoPago): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar método de pago', `¿Eliminar "${m.nombre}"?`, 'Eliminar', true))) return;
    this.svc.deleteMetodoPago(m.id).subscribe({
      next: () => { this.metodosPago = this.metodosPago.filter(x => x.id !== m.id); this.mensajes.exito('Eliminado.'); },
      error: err => this.mensajes.errorHttp('No se pudo eliminar', err, 'Intente nuevamente.'),
    });
  }

  // ── Sucursales & Cajas ────────────────────────────────────────────────────

  loadCajas(sucId: number): void {
    this.svc.getCajas(sucId).subscribe(c => this.cajasBySucursal[sucId] = c);
  }

  toggleSucursal(suc: Sucursal): void {
    this.svc.updateSucursal(suc.id, { activa: !suc.activa }).subscribe({
      next: updated => {
        const idx = this.sucursales.findIndex(x => x.id === suc.id);
        if (idx >= 0) this.sucursales[idx] = updated;
        this.mensajes.exito(`Sucursal ${updated.activa ? 'activada' : 'desactivada'}.`);
      },
      error: err => this.mensajes.errorHttp('No se pudo actualizar la sucursal', err, 'Intente nuevamente.'),
    });
  }

  async eliminarSucursal(suc: Sucursal): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar sucursal', `¿Eliminar sucursal "${suc.nombre}"? Esta acción no se puede deshacer.`, 'Eliminar', true))) return;
    this.svc.deleteSucursal(suc.id).subscribe({
      next: () => {
        this.sucursales = this.sucursales.filter(x => x.id !== suc.id);
        delete this.cajasBySucursal[suc.id];
        this.mensajes.exito('Sucursal eliminada.');
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo eliminar la sucursal', err, 'No se puede eliminar porque tiene ventas registradas.');
      },
    });
  }

  abrirSucursalDialog(suc?: Sucursal): void {
    const ref = this.dialog.open(SucursalDialogComponent, {
      width: '440px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'dialog-md',
      data: { sucursal: suc },
      disableClose: true,
    });
    ref.afterClosed().subscribe(result => {
      if (!result) return;
      if (suc) {
        const idx = this.sucursales.findIndex(x => x.id === suc.id);
        if (idx >= 0) this.sucursales[idx] = result;
      } else {
        this.sucursales.push(result);
        this.loadCajas(result.id);
      }
      this.mensajes.exito(suc ? 'Sucursal actualizada.' : 'Sucursal creada.');
    });
  }

  agregarCaja(sucId: number): void {
    const nombre = (this.newCajaNombre[sucId] || '').trim();
    if (!nombre) return;
    this.svc.createCaja(sucId, nombre).subscribe({
      next: () => { this.newCajaNombre[sucId] = ''; this.loadCajas(sucId); this.mensajes.exito('Caja agregada.'); },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo agregar la caja', err, 'Intente nuevamente.');
      },
    });
  }

  async eliminarCaja(sucId: number, caja: Caja): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar caja', `¿Eliminar caja "${caja.nombre}"?`, 'Eliminar', true))) return;
    this.svc.deleteCaja(sucId, caja.id).subscribe({
      next: () => {
        this.cajasBySucursal[sucId] = this.cajasBySucursal[sucId].filter(c => c.id !== caja.id);
        this.mensajes.exito('Caja eliminada.');
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo eliminar la caja', err, 'Intente nuevamente.');
      },
    });
  }

  agregarAlmacen(sucId: number): void {
    const nombre = (this.newAlmacenNombre[sucId] || '').trim();
    if (!nombre) return;
    this.svc.createAlmacen(sucId, nombre).subscribe({
      next: () => { this.newAlmacenNombre[sucId] = ''; this.svc.getSucursales().subscribe(s => this.sucursales = s); this.mensajes.exito('Almacén agregado.'); },
      error: err => this.mensajes.errorHttp('No se pudo crear el almacén', err, 'Intente nuevamente.'),
    });
  }

  async eliminarAlmacen(sucId: number, almacen: { id: number; nombre: string }): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar almacén', `¿Eliminar el almacén "${almacen.nombre}"? Su historial de movimientos quedará sin almacén.`, 'Eliminar', true))) return;
    this.svc.deleteAlmacen(almacen.id).subscribe({
      next: () => {
        const suc = this.sucursales.find(s => s.id === sucId);
        if (suc) suc.almacenes = suc.almacenes.filter(a => a.id !== almacen.id);
        this.mensajes.exito('Almacén eliminado.');
      },
      error: (err) => {
        this.mensajes.errorHttp('No se pudo eliminar el almacén', err, 'Intente nuevamente.');
      },
    });
  }

  toggleAlmacenLiveWeb(almacen: { id: number; disponible_live_web: boolean }): void {
    const nuevoValor = !almacen.disponible_live_web;
    this.svc.updateAlmacenDisponibleLiveWeb(almacen.id, nuevoValor).subscribe({
      next: () => { almacen.disponible_live_web = nuevoValor; },
      error: err => this.mensajes.errorHttp('No se pudo actualizar el almacén', err, 'Intente nuevamente.'),
    });
  }

  // ── Comprobantes ──────────────────────────────────────────────────────────

  editarCorrelativo(c: Comprobante): void {
    this.editingComp = c.id;
    this.editCorrelativo[c.id] = c.correlativo;
  }

  guardarCorrelativo(c: Comprobante): void {
    this.svc.updateComprobante(c.id, { correlativo: this.editCorrelativo[c.id], serie: c.serie }).subscribe({
      next: updated => {
        const idx = this.comprobantes.findIndex(x => x.id === c.id);
        if (idx >= 0) this.comprobantes[idx] = updated;
        this.editingComp = null;
        this.mensajes.exito('Correlativo actualizado.');
      },
      error: err => this.mensajes.errorHttp('No se pudo actualizar el correlativo', err, 'Intente nuevamente.'),
    });
  }

  // ── Cupones ───────────────────────────────────────────────────────────────

  abrirCuponDialog(c?: Cupon): void {
    const ref = this.dialog.open(CuponDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'dialog-md',
      data: c || null,
      disableClose: true
    });
    ref.afterClosed().subscribe(r => { if (r) { this.mensajes.exito('Guardado.'); this.svc.getCupones().subscribe(l => this.cupones = l); } });
  }

  toggleCupon(c: Cupon): void {
    this.svc.updateCupon(c.id, { activo: !c.activo }).subscribe({
      next: updated => { const idx = this.cupones.findIndex(x => x.id === c.id); if (idx >= 0) this.cupones[idx] = updated; },
      error: err => this.mensajes.errorHttp('No se pudo cambiar el cupón', err, 'Intente nuevamente.'),
    });
  }

  async eliminarCupon(c: Cupon): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar cupón', `¿Eliminar cupón "${c.codigo}"?`, 'Eliminar', true))) return;
    this.svc.deleteCupon(c.id).subscribe({
      next: () => { this.cupones = this.cupones.filter(x => x.id !== c.id); this.mensajes.exito('Cupón eliminado.'); },
      error: err => this.mensajes.errorHttp('No se pudo eliminar el cupón', err, 'Intente nuevamente.'),
    });
  }

  // ── Categorías de Gasto ───────────────────────────────────────────────────

  agregarCategoria(): void {
    const nombre = this.newCategoriaNombre.trim();
    if (!nombre) return;
    this.expensesSvc.createCategoria(nombre).subscribe({
      next: cat => {
        this.categoriasGasto = [...this.categoriasGasto, cat];
        this.newCategoriaNombre = '';
        this.mensajes.exito('Categoría agregada.');
      },
      error: err => {
        this.mensajes.errorHttp('No se pudo crear la categoría', err, 'Intente nuevamente.');
      },
    });
  }

  async eliminarCategoria(c: CategoriaGasto): Promise<void> {
    if (!(await this.mensajes.confirmar('Eliminar categoría', `¿Eliminar categoría "${c.nombre}"?`, 'Eliminar', true))) return;
    this.expensesSvc.deleteCategoria(c.id).subscribe({
      next: () => {
        this.categoriasGasto = this.categoriasGasto.filter(x => x.id !== c.id);
        this.mensajes.exito('Categoría eliminada.');
      },
      error: err => this.mensajes.errorHttp('No se pudo eliminar la categoría', err, 'Intente nuevamente.'),
    });
  }

  get ticketWidthPx(): number {
    return this.ticketPreview.ancho_ticket === 58 ? 220 : 300;
  }

  sampleItems = [
    { nombre: 'Producto ejemplo', cant: 2, precio: 25.00 },
    { nombre: 'Otro producto', cant: 1, precio: 15.50 },
  ];

  get sampleTotal(): number {
    return this.sampleItems.reduce((s, i) => s + i.cant * i.precio, 0);
  }
}
