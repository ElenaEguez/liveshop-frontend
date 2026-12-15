/** Aviso de pedido o comprobante, y su traducción desde un evento del WebSocket. */
export type TipoAviso = 'pedido_live' | 'comprobante_live' | 'pedido_web' | 'comprobante_web';

export type RutaAviso = '/orders' | '/payments' | '/ecommerce-orders';

export interface AvisoPedido {
  /** Identifica el hecho: el mismo no se avisa dos veces. */
  clave: string;
  tipo: TipoAviso;
  titulo: string;
  ruta: RutaAviso;
  id: number;
  cliente?: string;
  monto?: number;
}

const DATOS: Record<TipoAviso, { titulo: string; ruta: RutaAviso }> = {
  pedido_live: { titulo: 'Nuevo pedido del Live', ruta: '/orders' },
  comprobante_live: { titulo: 'Comprobante de pago recibido', ruta: '/payments' },
  pedido_web: { titulo: 'Nuevo pedido de la tienda web', ruta: '/ecommerce-orders' },
  comprobante_web: { titulo: 'Comprobante de un pedido web', ruta: '/ecommerce-orders' },
};

function aviso(tipo: TipoAviso, id: unknown): AvisoPedido | null {
  const numero = Number(id);
  if (!Number.isFinite(numero) || numero <= 0) {
    return null;
  }
  return { clave: `${tipo}:${numero}`, tipo, id: numero, ...DATOS[tipo] };
}

/**
 * Solo avisa lo que hace un comprador. Las confirmaciones, rechazos, ventas del
 * POS y cambios de estado hechos por el equipo no generan aviso.
 */
export function avisoDesdeEvento(tipo: string, datos: Record<string, unknown>): AvisoPedido | null {
  switch (tipo) {
    case 'new_order': {
      const a = aviso('pedido_live', datos['reservation_id']);
      return a && {
        ...a,
        cliente: datos['customer_name'] ? String(datos['customer_name']) : undefined,
        monto: datos['total_price'] != null ? Number(datos['total_price']) : undefined,
      };
    }
    case 'payment_submitted':
      return aviso('comprobante_live', datos['payment_id']);
    case 'web_order_created': {
      const a = aviso('pedido_web', datos['order_id']);
      return a && {
        ...a,
        monto: datos['total_amount'] != null ? Number(datos['total_amount']) : undefined,
      };
    }
    case 'web_order_status_changed':
      // 'pending_confirmation' solo lo pone el comprador al subir el comprobante.
      return datos['status'] === 'pending_confirmation'
        ? aviso('comprobante_web', datos['order_id'])
        : null;
    default:
      return null;
  }
}
