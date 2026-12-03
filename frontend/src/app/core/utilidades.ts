// Funciones puras de la app (sin Angular) para poder probarlas con Jasmine.

export interface RangoHora { hora_inicio: string; hora_fin: string | null }

/** "18:30" -> 1110 minutos */
export function minutos(hora: string): number {
  const [h, m] = hora.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
}

/** Intervalo [inicio, fin) en minutos. Si el fin es menor, termina al día siguiente. Sin fin = instante. */
export function intervalo(a: RangoHora): [number, number] {
  const s = minutos(a.hora_inicio);
  if (!a.hora_fin) return [s, s + 1];
  let e = minutos(a.hora_fin);
  if (e <= s) e += 1440;
  return [s, e];
}

/** ¿Dos actividades del cronograma se empalman? */
export function seEmpalman(a: RangoHora, b: RangoHora): boolean {
  const [s1, e1] = intervalo(a);
  const [s2, e2] = intervalo(b);
  return s1 < e2 && s2 < e1;
}

/** Total gastado y total pagado de una lista de gastos */
export function totales(gastos: { monto: number; pagado: boolean }[]): { gastado: number; pagado: number; porPagar: number } {
  const gastado = redondear(gastos.reduce((t, g) => t + (Number(g.monto) || 0), 0));
  const pagado = redondear(gastos.filter((g) => g.pagado).reduce((t, g) => t + (Number(g.monto) || 0), 0));
  return { gastado, pagado, porPagar: redondear(gastado - pagado) };
}

/** Porcentaje usado del presupuesto (0 si no hay presupuesto) */
export function porcentajePresupuesto(gastado: number, presupuesto: number): number {
  return presupuesto > 0 ? Math.round((gastado / presupuesto) * 1000) / 10 : 0;
}

/** Nivel de alerta del presupuesto: igual que en la API (90% y 100%) */
export function alertaPresupuesto(porcentaje: number): 'ok' | 'alerta' | 'excedido' {
  return porcentaje >= 100 ? 'excedido' : porcentaje >= 90 ? 'alerta' : 'ok';
}

/** Días entre hoy y una fecha AAAA-MM-DD (negativo si ya pasó) */
export function diasHasta(fecha: string, hoy: Date = new Date()): number {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  const [y, m, d] = fecha.split('-').map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - base) / 86400000);
}

/** Enlace "Cómo llegar": abre la navegación (Google Maps / app de mapas del celular) con coordenadas o dirección */
export function urlComoLlegar(lugar: string | null, lat: number | null, lng: number | null): string {
  const destino = lat != null && lng != null ? `${lat},${lng}` : (lugar ?? '');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`;
}

/** Mapa grande en OpenStreetMap con el punto marcado */
export function urlMapaGrande(lat: number | null, lng: number | null): string | null {
  if (lat == null || lng == null) return null;
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}

/** Teléfono para WhatsApp: agrega 52 a números mexicanos de 10 dígitos */
export function telefonoWhatsapp(tel: string | null): string {
  const n = (tel ?? '').replace(/\D/g, '');
  return n.length === 10 ? '52' + n : n;
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}
