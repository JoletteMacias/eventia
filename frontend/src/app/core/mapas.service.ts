import { Injectable } from '@angular/core';
import * as L from 'leaflet';
import { environment } from '../../environments/environment';

/** Sugerencia de lugar (Geoapify Address Autocomplete) */
export interface SugerenciaLugar {
  placeId: string;
  principal: string;
  secundario: string;
  lat: number;
  lng: number;
}

/** Lugar ya resuelto: nombre, dirección, coordenadas e id */
export interface LugarElegido {
  placeId: string | null;
  nombre: string;
  direccion: string;
  lat: number;
  lng: number;
}

interface PropiedadesGeoapify {
  place_id?: string;
  name?: string;
  formatted?: string;
  address_line1?: string;
  address_line2?: string;
  lat?: number;
  lon?: number;
}

/**
 * Mapas y lugares sin Google ni tarjeta de crédito:
 *  - Mapa: Leaflet + OpenStreetMap (con clave de Geoapify usa sus mosaicos "osm-bright").
 *  - Lugares: Geoapify (autocompletado, búsqueda y dirección de un punto). Plan gratis: 3,000 consultas al día.
 *  - Sin clave de Geoapify el mapa funciona igual y la búsqueda usa Nominatim (OpenStreetMap) al presionar Enter.
 */
@Injectable({ providedIn: 'root' })
export class MapasService {
  private readonly geoapify = 'https://api.geoapify.com/v1/geocode';

  /** Centro por defecto: Aguascalientes */
  readonly centroDefecto = { lat: 21.8818, lng: -102.2916 };

  /** El mapa siempre está disponible (OpenStreetMap no necesita clave) */
  get disponible(): boolean {
    return true;
  }

  /** El autocompletado necesita la clave de Geoapify */
  get autocompletado(): boolean {
    return !!environment.geoapifyApiKey;
  }

  // ---------- Mapa (Leaflet) ----------

  /** Crea un mapa de Leaflet en el elemento indicado */
  crearMapa(el: HTMLElement, centro: { lat: number; lng: number }, zoom: number, interactivo = true): L.Map {
    const mapa = L.map(el, {
      center: [centro.lat, centro.lng],
      zoom,
      zoomControl: interactivo,
      dragging: interactivo,
      scrollWheelZoom: interactivo,
      doubleClickZoom: interactivo,
      touchZoom: interactivo,
      boxZoom: interactivo,
      keyboard: interactivo,
      attributionControl: true,
    });
    const clave = environment.geoapifyApiKey;
    if (clave) {
      L.tileLayer(`https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(clave)}`, {
        maxZoom: 20,
        attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank">Geoapify</a> | © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
      }).addTo(mapa);
    } else {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
      }).addTo(mapa);
    }
    // Dentro de modales de Ionic el contenedor cambia de tamaño después de crearse
    const ajustar = () => mapa.invalidateSize();
    setTimeout(ajustar, 150);
    setTimeout(ajustar, 400);
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(ajustar);
      obs.observe(el);
      mapa.on('unload', () => obs.disconnect());
    }
    return mapa;
  }

  /** Marcador con el color de Eventia (sin imágenes externas) */
  marcador(pos: { lat: number; lng: number }, arrastrable = false): L.Marker {
    return L.marker([pos.lat, pos.lng], {
      draggable: arrastrable,
      icon: L.divIcon({ className: 'ev-pin', html: '<span></span>', iconSize: [30, 42], iconAnchor: [15, 42] }),
      keyboard: false,
    });
  }

  // ---------- Lugares (Geoapify) ----------

  private async geo(ruta: string, params: Record<string, string>): Promise<PropiedadesGeoapify[]> {
    const q = new URLSearchParams({ ...params, lang: 'es', apiKey: environment.geoapifyApiKey });
    const r = await fetch(`${this.geoapify}/${ruta}?${q.toString()}`);
    if (!r.ok) throw new Error(`Geoapify respondió ${r.status}`);
    const json = await r.json();
    // Formato GeoJSON (features[].properties) o format=json (results[])
    const lista: PropiedadesGeoapify[] = json.results ?? (json.features ?? []).map((f: { properties: PropiedadesGeoapify; geometry?: { coordinates?: number[] } }) => ({
      ...f.properties,
      lat: f.properties.lat ?? f.geometry?.coordinates?.[1],
      lon: f.properties.lon ?? f.geometry?.coordinates?.[0],
    }));
    return lista.filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number');
  }

  private static aLugar(p: PropiedadesGeoapify): LugarElegido {
    const nombre = p.name ?? '';
    return {
      placeId: p.place_id ?? null,
      nombre,
      direccion: p.formatted ?? [p.address_line1, p.address_line2].filter(Boolean).join(', '),
      lat: p.lat!,
      lng: p.lon!,
    };
  }

  /** Sugerencias mientras el usuario escribe (solo México, cerca de Aguascalientes o del mapa) */
  async sugerencias(texto: string, cerca?: { lat: number; lng: number }): Promise<SugerenciaLugar[]> {
    if (!this.autocompletado || texto.trim().length < 3) return [];
    const c = cerca ?? this.centroDefecto;
    const lista = await this.geo('autocomplete', {
      text: texto.trim(),
      filter: 'countrycode:mx',
      bias: `proximity:${c.lng},${c.lat}`,
      limit: '6',
    });
    return lista.map((p) => ({
      placeId: p.place_id ?? `${p.lat},${p.lon}`,
      principal: p.name || p.address_line1 || p.formatted || '',
      secundario: p.name ? (p.formatted ?? '') : (p.address_line2 ?? ''),
      lat: p.lat!,
      lng: p.lon!,
    }));
  }

  /** Lugar a partir de una sugerencia (Geoapify ya trae coordenadas: no hace otra consulta) */
  elegir(s: SugerenciaLugar): LugarElegido {
    return {
      placeId: s.placeId.includes(',') ? null : s.placeId,
      nombre: s.secundario ? s.principal : '',
      direccion: s.secundario || s.principal,
      lat: s.lat,
      lng: s.lng,
    };
  }

  /** Busca una dirección y devuelve su posición (Geoapify o, sin clave, Nominatim) */
  async buscar(texto: string): Promise<{ lugar: string; lat: number; lng: number } | null> {
    if (this.autocompletado) {
      const [p] = await this.geo('search', { text: texto, filter: 'countrycode:mx', bias: `proximity:${this.centroDefecto.lng},${this.centroDefecto.lat}`, limit: '1' });
      if (!p) return null;
      const l = MapasService.aLugar(p);
      return { lugar: MapasService.textoLugar(l), lat: l.lat, lng: l.lng };
    }
    const q = new URLSearchParams({ q: texto, format: 'jsonv2', countrycodes: 'mx', limit: '1', 'accept-language': 'es' });
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${q.toString()}`);
    const [n] = (await r.json()) as { display_name: string; lat: string; lon: string }[];
    return n ? { lugar: n.display_name, lat: Number(n.lat), lng: Number(n.lon) } : null;
  }

  /** Dirección de un punto tocado en el mapa (geocodificación inversa) */
  async direccion(lat: number, lng: number): Promise<string | null> {
    try {
      if (this.autocompletado) {
        const [p] = await this.geo('reverse', { lat: String(lat), lon: String(lng) });
        return p ? MapasService.textoLugar(MapasService.aLugar(p)) : null;
      }
      const q = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'jsonv2', 'accept-language': 'es' });
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?${q.toString()}`);
      return ((await r.json()) as { display_name?: string }).display_name ?? null;
    } catch {
      return null;
    }
  }

  /** Texto para el campo "Lugar": "Salón Las Palmas, Av. Siglo XXI 123, Aguascalientes" */
  static textoLugar(l: Pick<LugarElegido, 'nombre' | 'direccion'>): string {
    if (!l.nombre || l.direccion.toLowerCase().startsWith(l.nombre.toLowerCase())) return l.direccion || l.nombre;
    return `${l.nombre}, ${l.direccion}`;
  }
}
