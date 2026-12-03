import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  EstadisticasProveedor, EstadoSolicitud, PerfilProveedor, PlanProveedor, ServicioProveedor, Solicitud,
} from './models';

export interface FiltrosDirectorio {
  categoria?: string;
  q?: string;
  precio_max?: number | null;
  evento_id?: number | null;
  orden?: 'relevancia' | 'precio' | 'calificacion' | 'distancia';
}

/** Repositorio del directorio de proveedores (lado organizador y panel del proveedor) */
@Injectable({ providedIn: 'root' })
export class DirectorioService {
  private http = inject(HttpClient);
  private url = environment.apiUrl;

  // ---------- Organizador ----------
  buscar(f: FiltrosDirectorio): Observable<PerfilProveedor[]> {
    let params = new HttpParams();
    Object.entries(f).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<PerfilProveedor[]>(`${this.url}/directorio`, { params });
  }
  perfil(id: number): Observable<PerfilProveedor> {
    return this.http.get<PerfilProveedor>(`${this.url}/directorio/${id}`);
  }
  pedirCotizacion(id: number, datos: { mensaje: string; evento_id?: number | null; fecha_evento?: string | null; invitados_aprox?: number | null; presupuesto_aprox?: number | null }): Observable<Solicitud> {
    return this.http.post<Solicitud>(`${this.url}/directorio/${id}/solicitudes`, datos);
  }
  resenar(id: number, calificacion: number, comentario: string): Observable<PerfilProveedor> {
    return this.http.post<PerfilProveedor>(`${this.url}/directorio/${id}/resenas`, { calificacion, comentario });
  }
  misSolicitudes(): Observable<Solicitud[]> {
    return this.http.get<Solicitud[]>(`${this.url}/solicitudes`);
  }
  actualizarSolicitud(id: number, estado: EstadoSolicitud, agregarAEvento = false): Observable<Solicitud> {
    return this.http.put<Solicitud>(`${this.url}/solicitudes/${id}`, { estado, agregar_a_evento: agregarAEvento });
  }

  // ---------- Proveedor ----------
  miPerfil(): Observable<PerfilProveedor | null> {
    return this.http.get<PerfilProveedor | null>(`${this.url}/proveedor/perfil`);
  }
  guardarPerfil(datos: Partial<PerfilProveedor>): Observable<PerfilProveedor> {
    return this.http.put<PerfilProveedor>(`${this.url}/proveedor/perfil`, datos);
  }
  publicar(publicado: boolean): Observable<PerfilProveedor> {
    return this.http.put<PerfilProveedor>(`${this.url}/proveedor/publicar`, { publicado });
  }
  crearServicio(s: Partial<ServicioProveedor>): Observable<PerfilProveedor> {
    return this.http.post<PerfilProveedor>(`${this.url}/proveedor/servicios`, s);
  }
  actualizarServicio(id: number, s: Partial<ServicioProveedor>): Observable<PerfilProveedor> {
    return this.http.put<PerfilProveedor>(`${this.url}/proveedor/servicios/${id}`, s);
  }
  eliminarServicio(id: number): Observable<PerfilProveedor> {
    return this.http.delete<PerfilProveedor>(`${this.url}/proveedor/servicios/${id}`);
  }
  subirFoto(archivo: File): Observable<PerfilProveedor> {
    const f = new FormData();
    f.append('archivo', archivo, archivo.name);
    return this.http.post<PerfilProveedor>(`${this.url}/proveedor/fotos`, f);
  }
  /** Logo del negocio (se guarda en Cloudinary) */
  subirLogo(archivo: File): Observable<PerfilProveedor> {
    const f = new FormData();
    f.append('archivo', archivo, archivo.name);
    return this.http.post<PerfilProveedor>(`${this.url}/proveedor/logo`, f);
  }
  eliminarLogo(): Observable<PerfilProveedor> {
    return this.http.delete<PerfilProveedor>(`${this.url}/proveedor/logo`);
  }
  eliminarFoto(id: number): Observable<PerfilProveedor> {
    return this.http.delete<PerfilProveedor>(`${this.url}/proveedor/fotos/${id}`);
  }
  solicitudesRecibidas(): Observable<Solicitud[]> {
    return this.http.get<Solicitud[]>(`${this.url}/proveedor/solicitudes`);
  }
  responder(id: number, respuesta: string, monto: number | null): Observable<Solicitud[]> {
    return this.http.put<Solicitud[]>(`${this.url}/proveedor/solicitudes/${id}`, { respuesta, monto_cotizado: monto });
  }
  estadisticas(): Observable<EstadisticasProveedor> {
    return this.http.get<EstadisticasProveedor>(`${this.url}/proveedor/estadisticas`);
  }
  plan(): Observable<PlanProveedor> {
    return this.http.get<PlanProveedor>(`${this.url}/proveedor/plan`);
  }
  pagarPlan(): Observable<{ metodo: 'stripe' | 'simulado'; url: string | null }> {
    return this.http.post<{ metodo: 'stripe' | 'simulado'; url: string | null }>(`${this.url}/proveedor/plan/pagar`, {});
  }
}
