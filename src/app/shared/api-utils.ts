/** Normaliza respuestas DRF: lista directa o paginada { results: [] }. */
export function unwrapList<T>(data: T[] | { results?: T[] } | null | undefined): T[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && Array.isArray((data as { results?: T[] }).results)) {
    return (data as { results: T[] }).results;
  }
  return [];
}

// ── Traducción de errores del backend (único lugar) ─────────────────────────

const SIN_CONEXION =
  'No hay conexión con el sistema. Revise su internet e intente nuevamente.';
const FALLA_SERVIDOR =
  'El sistema tuvo un problema y no pudo completar la acción. ' +
  'Espere un momento e intente nuevamente. Si sigue igual, avise a soporte.';
const SIN_PERMISO =
  'Su usuario no tiene permiso para hacer esto. Pídalo al dueño de la tienda.';
const NO_ENCONTRADO =
  'No se encontró lo que buscaba. Puede que ya se haya eliminado. Actualice la página.';
const SESION_VENCIDA = 'Su sesión venció. Ingrese nuevamente.';

/** Nombres de campo que ve el usuario. Los que no están aquí no se muestran. */
const CAMPOS: Record<string, string> = {
  name: 'Nombre', nombre: 'Nombre', price: 'Precio', category: 'Categoría',
  internal_code: 'Código interno', barcode: 'Código de barras', sku: 'Código',
  stock: 'Stock', quantity: 'Cantidad', cantidad: 'Cantidad', email: 'Correo',
  password: 'Contraseña', telefono: 'Teléfono', phone: 'Teléfono',
  cliente_nombre: 'Nombre del cliente', cliente_telefono: 'Teléfono del cliente',
  metodo_pago_id: 'Método de pago', sucursal_id: 'Sucursal', caja_id: 'Caja',
  almacen: 'Almacén', proveedor: 'Proveedor', fecha: 'Fecha', monto: 'Monto',
  valor: 'Valor', codigo: 'Código', fecha_inicio: 'Fecha de inicio',
  fecha_fin: 'Fecha de fin', variants: 'Variantes', images: 'Imágenes',
  inventory_distribution: 'Distribución por almacén', title: 'Título',
};

/** Mensajes en inglés que genera el framework del backend. */
const TRADUCCIONES: Array<[RegExp, string]> = [
  [/this field is required/i, 'Este dato es obligatorio.'],
  [/this field may not be (blank|null)/i, 'Este dato no puede quedar vacío.'],
  [/a valid (number|integer) is required/i, 'Escriba un número válido.'],
  [/enter a valid email/i, 'Escriba un correo válido.'],
  [/greater than or equal to (\d+(?:\.\d+)?)/i, 'El valor debe ser $1 o mayor.'],
  [/less than or equal to (\d+(?:\.\d+)?)/i, 'El valor debe ser $1 o menor.'],
  [/no more than (\d+) characters/i, 'El texto no puede tener más de $1 caracteres.'],
  [/no more than (\d+) digits/i, 'El número es demasiado grande.'],
  [/(already exists|must be unique|must make a unique set)/i, 'Ya existe un registro con esos datos.'],
  [/is not a valid choice/i, 'La opción elegida no es válida.'],
  [/invalid pk|object does not exist/i, 'Lo que eligió ya no existe. Actualice la página.'],
  [/not found|no .+ matches the given query/i, NO_ENCONTRADO],
  [/do not have permission/i, SIN_PERMISO],
  [/credentials were not provided|token .*(invalid|expired)/i, SESION_VENCIDA],
];

/** Texto que no debe llegar al usuario. */
const TECNICO =
  /<!doctype|<html|traceback|exception|integrityerror|constraint failed|\bnull\b|undefined|http failure|\[object|\w+Error\b/i;

function limpiar(texto: string): string | null {
  const t = texto.trim();
  if (!t) {
    return null;
  }
  for (const [patron, traduccion] of TRADUCCIONES) {
    const m = t.match(patron);
    if (m) {
      return traduccion.replace('$1', m[1] || '');
    }
  }
  if (TECNICO.test(t)) {
    return null;
  }
  return t.replace(/\s*\(?product_id=\d+\)?/gi, '').replace(/\bProducto #\d+\s*/g, 'producto ');
}

function textos(valor: unknown): string[] {
  if (typeof valor === 'string') {
    const t = limpiar(valor);
    return t ? [t] : [];
  }
  if (Array.isArray(valor)) {
    return valor.reduce((acc: string[], v) => acc.concat(textos(v)), []);
  }
  if (valor && typeof valor === 'object') {
    return Object.keys(valor as object).reduce(
      (acc: string[], k) => acc.concat(textos((valor as Record<string, unknown>)[k])), [],
    );
  }
  return [];
}

function primero(valor: unknown): string {
  return String(Array.isArray(valor) ? valor[0] : valor ?? '');
}

/** Código interno repetido: dice qué producto lo usa y qué hacer. */
function mensajeCodigoDuplicado(body: Record<string, unknown>): string | null {
  if (body['existing_product_id'] == null) {
    return null;
  }
  const detalle = primero(body['detail'] ?? body['internal_code']);
  const codigo = detalle.match(/El código (\S+) ya existe/)?.[1];
  const nombre = primero(body['existing_product_name']);
  if (!codigo || !nombre) {
    return null;
  }
  return `El código ${codigo} ya existe en «${nombre}». ` +
    'Si está reponiendo mercadería, elija ese producto.';
}

/**
 * Mensaje en lenguaje simple para un error de una petición: sin códigos HTTP
 * ni textos técnicos. `fallback` se usa cuando el servidor no explica nada útil.
 */
export function httpErrorMessage(error: unknown, fallback = 'Intente nuevamente.'): string {
  const err = (error || {}) as { status?: number; error?: unknown };
  if (err.status === 0) {
    return SIN_CONEXION;
  }
  if (err.status && err.status >= 500) {
    return FALLA_SERVIDOR;
  }
  if (err.status === 401) {
    return SESION_VENCIDA;
  }

  const body = err.error;
  if (typeof body === 'string') {
    return limpiar(body) || porEstado(err.status, fallback);
  }
  if (!body || typeof body !== 'object') {
    return porEstado(err.status, fallback);
  }

  const obj = body as Record<string, unknown>;
  const duplicado = mensajeCodigoDuplicado(obj);
  if (duplicado) {
    return duplicado;
  }

  // Primero las explicaciones generales que envía el backend.
  for (const clave of ['error', 'detail', 'non_field_errors', 'errors', 'items', 'cupon_codigo', 'pagos']) {
    const encontrados = textos(obj[clave]);
    if (encontrados.length) {
      return Array.from(new Set(encontrados)).join('\n');
    }
  }

  // Después, errores por campo, con el nombre que ve el usuario.
  const lineas = Object.keys(obj)
    .filter(k => !k.startsWith('existing_'))
    .reduce((acc: string[], campo) => {
      const etiqueta = CAMPOS[campo];
      return acc.concat(textos(obj[campo]).map(t => (etiqueta ? `${etiqueta}: ${t}` : t)));
    }, []);
  return lineas.length ? lineas.join('\n') : porEstado(err.status, fallback);
}

function porEstado(status: number | undefined, fallback: string): string {
  if (status === 403) {
    return SIN_PERMISO;
  }
  if (status === 404) {
    return NO_ENCONTRADO;
  }
  return fallback;
}

/** Errores del servidor que pertenecen a campos del formulario: { campo: mensaje }. */
export function erroresDeCampo(error: unknown, campos: string[]): Record<string, string> {
  const err = (error || {}) as { status?: number; error?: Record<string, unknown> };
  const salida: Record<string, string> = {};
  const body = err.error;
  if (err.status !== 400 || !body || typeof body !== 'object' || body['existing_product_id'] != null) {
    return salida;
  }
  for (const campo of campos) {
    const mensajes = textos(body[campo]);
    if (mensajes.length) {
      salida[campo] = mensajes.join(' ');
    }
  }
  return salida;
}
