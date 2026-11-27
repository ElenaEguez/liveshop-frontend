import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

// ── Legacy vendor summary (still used by WebSocket reconnect) ───────────────
export interface VentaMetodoPago {
  monto?: number;
  total?: number;
  cantidad: number;
}

export interface DashboardData {
  total_active_products: number;
  monthly_sales: number;
  pending_orders: number;
  next_live: string | null;
  ventas_por_metodo_pago?: { [nombre: string]: VentaMetodoPago };
}

// ── New sales-analytics dashboard ───────────────────────────────────────────
export interface VarianteVenta {
  variante: string;
  units_sold: number;
  revenue?: string;
}

export interface SalesByProduct {
  product_id: number;
  product_name: string;
  category: string;
  units_sold: number;
  revenue: string;
  cost: string | null;
  margin: string | null;
  variantes: VarianteVenta[];
}

export interface GastoCategoria {
  categoria: string;
  total: string;
}

export interface SalesByPeriod {
  label: string;
  revenue: string;
  orders: number;
}

export interface SalesDashboardData {
  canal?: 'todos' | 'live' | 'tienda' | 'web';
  period_label: string;
  total_orders: number;
  total_revenue: string;
  pos_total_orders: number;
  pos_total_revenue: string;
  web_total_orders: number;
  web_total_revenue: string;
  total_cost: string | null;
  gross_margin: string | null;
  missing_cost_data: boolean;
  total_gastos_operativos_base: string;
  total_gastos_operativos_final: string;
  total_gastos_operativos: string | null;
  utilidad_neta: string | null;
  gastos_por_categoria: GastoCategoria[];
  pending_payment_confirmation: number;
  sales_by_product: SalesByProduct[];
  sales_by_period: SalesByPeriod[];
  total_ingresos_caja: string;
  total_retiros_caja: string;
  ingresos_contado_arqueo: string;
  efectivo_esperado_arqueo: string;
  ventas_por_metodo_pago?: { [nombre: string]: VentaMetodoPago };
  /** 'actual' = sin filtro de período (pendientes globales) */
  pending_payment_scope?: string;
}

export interface MovimientoCaja {
  fecha: string;
  caja: string;
  tipo: string;
  usuario: string;
  detalle: string;
  monto: string;
}

export interface MovimientosCajaResponse {
  count: number;
  page: number;
  pages: number;
  results: MovimientoCaja[];
}

export interface SalesDashboardParams {
  period?: 'week' | 'month' | 'year' | 'day';
  date?: string;   // YYYY-MM-DD, only when period='day'
  month?: number;
  year?: number;
  category_id?: number | null;
  canal?: 'todos' | 'live' | 'tienda' | 'web';
}

// ── Fuente única de ventas (Fase 2, objetivo 2B/2C/2D) ──────────────────────
export interface PorVerificar {
  monto: string;
  cantidad: number;
}

export interface VentaPorPeriodo {
  periodo: string;
  ingreso: string;
  documentos: number;
}

export interface VentaPorProducto {
  producto_id: number;
  producto: string;
  cantidad: number;
  ingreso: string;
}

export interface VentaPorVariante {
  producto_id: number;
  producto: string;
  variante: string;
  cantidad: number;
  ingreso: string;
}

export interface VentaPorMetodoPago {
  metodo_pago: string;
  cantidad_documentos: number;
  ingreso: string;
}

export interface ReportingDashboardData {
  ingreso_ventas: string;
  por_verificar: PorVerificar;
  devoluciones: string;
  ingreso_neto: string;
  costo: string;
  utilidad_bruta: string | null;
  pct_ventas_con_costo: string;
  productos_vendidos_sin_costo: number;
  envio: string;
  cantidad_documentos: number;
  ticket_promedio: string;
  ventas_por_periodo: VentaPorPeriodo[];
  ventas_por_producto: VentaPorProducto[];
  ventas_por_variante: VentaPorVariante[];
  ventas_por_metodo_pago: VentaPorMetodoPago[];
}

export interface ReportingDashboardParams {
  desde: string; // YYYY-MM-DD
  hasta: string; // YYYY-MM-DD
  canal?: 'todos' | 'live' | 'tienda' | 'web';
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private vendorDashboardUrl = `${environment.apiUrl}/vendors/dashboard/`;
  private salesDashboardUrl  = `${environment.apiUrl}/orders/dashboard/`;
  private reportingDashboardUrl = `${environment.apiUrl}/reporting/dashboard/`;

  constructor(private http: HttpClient) {}

  getDashboardData(params: {
    periodo?: string;
    year?: number;
    month?: number;
    date?: string;
  } = {}): Observable<DashboardData> {
    let httpParams = new HttpParams();
    const periodo = params.periodo ?? 'month';
    httpParams = httpParams.set('periodo', periodo);
    if (params.year != null) {
      httpParams = httpParams.set('year', String(params.year));
    }
    if (params.month != null) {
      httpParams = httpParams.set('month', String(params.month));
    }
    if (params.date) {
      httpParams = httpParams.set('date', params.date);
    }
    return this.http.get<DashboardData>(this.vendorDashboardUrl, { params: httpParams });
  }

  getMovimientosCaja(
    params: {
      period?: string;
      date?: string;
      year?: number;
      month?: number;
      page?: number;
      pageSize?: number;
    } = {},
  ): Observable<MovimientosCajaResponse> {
    const period = params.period ?? 'today';
    let httpParams = new HttpParams()
      .set('period', period)
      .set('page', String(params.page ?? 1))
      .set('page_size', String(params.pageSize ?? 10));
    if (params.date) {
      httpParams = httpParams.set('date', params.date);
    }
    if (params.year != null) {
      httpParams = httpParams.set('year', String(params.year));
    }
    if (params.month != null) {
      httpParams = httpParams.set('month', String(params.month));
    }
    return this.http.get<MovimientosCajaResponse>(`${environment.apiUrl}/pos/movimientos/`, { params: httpParams });
  }

  getSalesDashboard(params: SalesDashboardParams = {}): Observable<SalesDashboardData> {
    let httpParams = new HttpParams();
    if (params.period) httpParams = httpParams.set('period', params.period);
    if (params.period === 'day') {
      if (params.date) httpParams = httpParams.set('date', params.date);
    } else {
      if (params.year != null) httpParams = httpParams.set('year', String(params.year));
      if (params.period !== 'year' && params.month != null) {
        httpParams = httpParams.set('month', String(params.month));
      }
    }
    if (params.category_id != null) {
      httpParams = httpParams.set('category_id', String(params.category_id));
    }
    if (params.canal) {
      httpParams = httpParams.set('canal', params.canal);
    }
    return this.http.get<SalesDashboardData>(this.salesDashboardUrl, { params: httpParams });
  }

  getReportingDashboard(params: ReportingDashboardParams): Observable<ReportingDashboardData> {
    let httpParams = new HttpParams()
      .set('desde', params.desde)
      .set('hasta', params.hasta);
    if (params.canal) {
      httpParams = httpParams.set('canal', params.canal);
    }
    return this.http.get<ReportingDashboardData>(this.reportingDashboardUrl, { params: httpParams });
  }
}
