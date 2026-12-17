import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { PaginatedResponse } from '../products/products.service';
import { unwrapList } from '../shared/api-utils';

export interface Proveedor {
  id?: number;
  nombre: string;
  contacto?: string;
  telefono?: string;
  email?: string;
  notas?: string;
  activo?: boolean;
}

export interface VarianteDetalle {
  id: number;
  talla: string;
  color: string;
  color_hex: string;
  sku: string;
}

export interface OrdenCompraItemDistribucion {
  id?: number;
  variante: number;
  variante_detalle?: VarianteDetalle | null;
  cantidad: number;
}

export interface OrdenCompraItem {
  id?: number;
  producto: number;
  producto_nombre?: string;
  variante?: number | null;
  variante_detalle?: VarianteDetalle | null;
  distribuciones?: OrdenCompraItemDistribucion[];
  almacen?: number | null;
  descripcion?: string;
  cantidad: number;
  costo_mercaderia: number;
  flete_unitario: number;
  costo_unitario_total?: number;
  porcentaje_ganancia: number;
  precio_venta_sugerido?: number;
  precio_venta_es_manual?: boolean;
  precio_unitario: number;
  subtotal?: number;
}

export interface OrdenCompra {
  id?: number;
  numero?: string;
  proveedor?: number | null;
  proveedor_data?: Proveedor | null;
  factura_compra?: string;
  sucursal?: number | null;
  almacen?: number | null;
  fecha: string;
  fecha_entrega?: string | null;
  estado?: 'borrador' | 'pendiente' | 'recibida' | 'cancelada';
  notas?: string;
  subtotal?: number;
  descuento?: number;
  total?: number;
  cantidad_total?: number;
  items: OrdenCompraItem[];
  created_at?: string;
}

export interface ActualizarPreciosItemPayload {
  id: number;
  precio_venta_sugerido: number;
}

export interface ActualizarPreciosActualizado {
  item_id: number;
  producto: string;
  precio_anterior: number;
  precio_nuevo: number;
  inventory_id: number;
  stock_restante: number;
}

export interface ActualizarPreciosError {
  item_id: number | null;
  error: string;
}

export interface ActualizarPreciosResponse {
  actualizados: ActualizarPreciosActualizado[];
  errores: ActualizarPreciosError[];
  mensaje: string;
}

export interface ProductoLookup {
  id: number;
  name: string;
  barcode?: string | null;
  internal_code?: string;
  sku: string;
  variantes?: VarianteDetalle[];
}

export type DevolucionProveedorItem =
  | { producto: number; almacen: number; cantidad: number; variante?: number | null }
  | { orden_item_id: number; cantidad: number }
  | { orden_distribucion_id: number; cantidad: number };

@Injectable({ providedIn: 'root' })
export class ComprasService {
  private proveedoresUrl = `${environment.apiUrl}/compras/proveedores/`;
  private ordenesUrl = `${environment.apiUrl}/compras/ordenes/`;
  private devolucionesProvUrl = `${environment.apiUrl}/compras/devoluciones-proveedor/`;
  private productosUrl = `${environment.apiUrl}/products/`;
  private almacenesUrl = `${environment.apiUrl}/branches/almacenes/`;

  constructor(private http: HttpClient) {}

  getProveedores(): Observable<Proveedor[]> {
    const params = new HttpParams().set('page_size', '500');
    return this.http.get<Proveedor[] | { results: Proveedor[] }>(this.proveedoresUrl, { params }).pipe(
      map(res => (Array.isArray(res) ? res : res.results ?? [])),
    );
  }

  getProveedoresPaginated(
    page = 1,
    pageSize = 10,
    search?: string,
  ): Observable<PaginatedResponse<Proveedor>> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('page_size', String(pageSize));
    if (search) {
      params = params.set('search', search);
    }
    return this.http.get<PaginatedResponse<Proveedor>>(this.proveedoresUrl, { params });
  }

  eliminarProveedor(id: number): Observable<void> {
    return this.http.delete<void>(`${this.proveedoresUrl}${id}/`);
  }

  crearProveedor(payload: Partial<Proveedor>): Observable<Proveedor> {
    return this.http.post<Proveedor>(this.proveedoresUrl, payload);
  }

  actualizarProveedor(id: number, payload: Partial<Proveedor>): Observable<Proveedor> {
    return this.http.patch<Proveedor>(`${this.proveedoresUrl}${id}/`, payload);
  }

  getAlmacenes(): Observable<any> {
    return this.http.get<any>(this.almacenesUrl);
  }

  getOrdenes(params?: {
    page?: number;
    page_size?: number;
    proveedor_id?: number;
    estado?: string;
    numero?: string;
    producto?: string;
    fecha_desde?: string;
    fecha_hasta?: string;
  }): Observable<any> {
    let httpParams = new HttpParams();
    const paginatedRequest = params?.page != null;

    if (params?.page != null) {
      httpParams = httpParams.set('page', String(params.page));
    }
    if (params?.page_size != null) {
      httpParams = httpParams.set('page_size', String(params.page_size));
    } else if (!paginatedRequest) {
      httpParams = httpParams.set('page_size', '500');
    }
    if (params?.proveedor_id != null) {
      httpParams = httpParams.set('proveedor_id', String(params.proveedor_id));
    }
    if (params?.estado) {
      httpParams = httpParams.set('estado', params.estado);
    }
    if (params?.numero) {
      httpParams = httpParams.set('numero', params.numero);
    }
    if (params?.producto) {
      httpParams = httpParams.set('producto', params.producto);
    }
    if (params?.fecha_desde) {
      httpParams = httpParams.set('fecha_desde', params.fecha_desde);
    }
    if (params?.fecha_hasta) {
      httpParams = httpParams.set('fecha_hasta', params.fecha_hasta);
    }

    return this.http.get<any>(this.ordenesUrl, { params: httpParams }).pipe(
      map((res) => {
        if (paginatedRequest) {
          return res;
        }
        if (Array.isArray(res)) {
          return res as OrdenCompra[];
        }
        if (res && Array.isArray(res.results)) {
          return res.results as OrdenCompra[];
        }
        return [];
      }),
    );
  }

  eliminarOrden(id: number): Observable<void> {
    return this.http.delete<void>(`${this.ordenesUrl}${id}/`);
  }

  getOrden(id: number): Observable<OrdenCompra> {
    return this.http.get<OrdenCompra>(`${this.ordenesUrl}${id}/`);
  }

  crearOrden(payload: Partial<OrdenCompra>): Observable<OrdenCompra> {
    return this.http.post<OrdenCompra>(this.ordenesUrl, payload);
  }

  actualizarOrden(id: number, payload: Partial<OrdenCompra>): Observable<OrdenCompra> {
    return this.http.put<OrdenCompra>(`${this.ordenesUrl}${id}/`, payload);
  }

  confirmarOrden(id: number): Observable<OrdenCompra> {
    return this.http.post<OrdenCompra>(`${this.ordenesUrl}${id}/confirmar/`, {});
  }

  cancelarOrden(id: number): Observable<OrdenCompra> {
    return this.http.post<OrdenCompra>(`${this.ordenesUrl}${id}/cancelar/`, {});
  }

  actualizarPrecios(
    ordenId: number,
    items: ActualizarPreciosItemPayload[],
  ): Observable<ActualizarPreciosResponse> {
    return this.http.patch<ActualizarPreciosResponse>(
      `${this.ordenesUrl}${ordenId}/actualizar-precios/`,
      { items },
    );
  }

  buscarDevolucion(params?: {
    proveedor_id?: number;
    producto_id?: number;
    orden_id?: number;
    q?: string;
  }): Observable<any[]> {
    let httpParams = new HttpParams();
    if (params?.proveedor_id != null) {
      httpParams = httpParams.set('proveedor_id', String(params.proveedor_id));
    }
    if (params?.producto_id != null) {
      httpParams = httpParams.set('producto_id', String(params.producto_id));
    }
    if (params?.orden_id != null) {
      httpParams = httpParams.set('orden_id', String(params.orden_id));
    }
    if (params?.q) {
      httpParams = httpParams.set('q', params.q);
    }
    return this.http.get<any[]>(`${environment.apiUrl}/compras/buscar-devolucion/`, {
      params: httpParams,
    });
  }

  registrarDevolucionProveedor(payload: {
    documento_ref?: string;
    notas?: string;
    orden_compra?: number;
    items: DevolucionProveedorItem[];
  }): Observable<any> {
    return this.http.post(this.devolucionesProvUrl, payload);
  }

  buscarProductos(query: string): Observable<ProductoLookup[]> {
    return this.http.get<any[] | PaginatedResponse<any>>(this.productosUrl, {
      params: { search: query },
    }).pipe(
      map((resp) => unwrapList(resp).map((p: any) => this.aProductoLookup(p))),
    );
  }

  getProducto(id: number): Observable<ProductoLookup> {
    return this.http.get<any>(`${this.productosUrl}${id}/`).pipe(
      map((p) => this.aProductoLookup(p)),
    );
  }

  private aProductoLookup(p: any): ProductoLookup {
    const rawList = Array.isArray(p.variantes)
      ? p.variantes
      : Array.isArray(p.variants)
        ? p.variants
        : [];
    const variantes = rawList.map((v: any) => ({
      id: Number(v.id),
      talla: String(v.talla ?? v.size ?? ''),
      color: String(v.color ?? ''),
      color_hex: String(v.color_hex ?? ''),
      sku: String(v.sku ?? ''),
    })).filter((v: VarianteDetalle) => Number.isFinite(v.id) && v.id > 0);
    return {
      id: p.id,
      name: p.name,
      barcode: p.barcode || null,
      internal_code: p.internal_code || '',
      sku: p.sku || '',
      variantes,
    };
  }
}
