import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Clima, EnlacesCalendario, EstadoIntegracion, Evento, Gasto, InvitacionPublica, Invitado, ModuloEvento, Notificacion,
  ResultadoEnvio,
} from './models';

/** Repositorio de la app (patrón Repository): todas las llamadas a la API pasan por aquí */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private url = environment.apiUrl;

  /** Contador de notificaciones sin leer (para la campana) */
  readonly noLeidas = signal(0);

  // ---------- Eventos ----------
  eventos(): Observable<Evento[]> {
    return this.http.get<Evento[]>(`${this.url}/eventos`);
  }
  evento(id: number): Observable<Evento> {
    return this.http.get<Evento>(`${this.url}/eventos/${id}`);
  }
  crearEvento(datos: Partial<Evento>): Observable<Evento> {
    return this.http.post<Evento>(`${this.url}/eventos`, datos);
  }
  actualizarEvento(id: number, datos: Partial<Evento>): Observable<Evento> {
    return this.http.put<Evento>(`${this.url}/eventos/${id}`, datos);
  }
  eliminarEvento(id: number): Observable<unknown> {
    return this.http.delete(`${this.url}/eventos/${id}`);
  }

  // ---------- Módulos de un evento (invitados, proveedores, gastos, tareas, cronograma) ----------
  listar<T>(modulo: ModuloEvento, eventoId: number): Observable<T[]> {
    return this.http.get<T[]>(`${this.url}/eventos/${eventoId}/${modulo}`);
  }
  crear<T>(modulo: ModuloEvento, eventoId: number, datos: Partial<T>): Observable<T> {
    return this.http.post<T>(`${this.url}/eventos/${eventoId}/${modulo}`, datos);
  }
  actualizar<T>(modulo: ModuloEvento, id: number, datos: Partial<T>): Observable<T> {
    return this.http.put<T>(`${this.url}/${modulo}/${id}`, datos);
  }
  eliminar(modulo: ModuloEvento, id: number): Observable<unknown> {
    return this.http.delete(`${this.url}/${modulo}/${id}`);
  }

  conflictos(id: number): Observable<{ eventos: { id: number; nombre: string }[]; cronograma: { id: number; con: number[] }[] }> {
    return this.http.get<{ eventos: { id: number; nombre: string }[]; cronograma: { id: number; con: number[] }[] }>(`${this.url}/eventos/${id}/conflictos`);
  }
  calendario(id: number): Observable<EnlacesCalendario> {
    return this.http.get<EnlacesCalendario>(`${this.url}/eventos/${id}/calendario`);
  }
  descargarIcs(id: number): Observable<Blob> {
    return this.http.get(`${this.url}/eventos/${id}/calendario.ics`, { responseType: 'blob' });
  }
  subirImagenEvento(id: number, archivo: File): Observable<Evento> {
    return this.http.post<Evento>(`${this.url}/eventos/${id}/imagen`, this.formulario(archivo));
  }
  eliminarImagenEvento(id: number): Observable<Evento> {
    return this.http.delete<Evento>(`${this.url}/eventos/${id}/imagen`);
  }
  /** Pronóstico de OpenWeather para el día del evento (la clave vive en la API) */
  clima(id: number): Observable<Clima> {
    return this.http.get<Clima>(`${this.url}/eventos/${id}/clima`);
  }

  // ---------- Invitaciones: envío por correo / SMS (Twilio) ----------
  enviarInvitacion(invitadoId: number, canal: 'correo' | 'sms'): Observable<{ ok: boolean; simulado: boolean }> {
    return this.http.post<{ ok: boolean; simulado: boolean }>(`${this.url}/invitados/${invitadoId}/enviar`, { canal });
  }
  enviarInvitaciones(eventoId: number, canal: 'correo' | 'sms', soloPendientes = true): Observable<ResultadoEnvio> {
    return this.http.post<ResultadoEnvio>(`${this.url}/eventos/${eventoId}/invitaciones/enviar`, { canal, solo_pendientes: soloPendientes });
  }
  /** Recordatorio por correo (Brevo) a todos los confirmados, con el clima si ya hay pronóstico */
  enviarRecordatorios(eventoId: number): Observable<ResultadoEnvio & { con_clima: boolean }> {
    return this.http.post<ResultadoEnvio & { con_clima: boolean }>(`${this.url}/eventos/${eventoId}/recordatorios/enviar`, {});
  }
  regenerarEnlace(invitadoId: number): Observable<Invitado> {
    return this.http.post<Invitado>(`${this.url}/invitados/${invitadoId}/token`, {});
  }

  // ---------- Comprobantes (Amazon S3) ----------
  subirComprobante(gastoId: number, archivo: File): Observable<Gasto> {
    return this.http.post<Gasto>(`${this.url}/gastos/${gastoId}/comprobante`, this.formulario(archivo));
  }
  eliminarComprobante(gastoId: number): Observable<Gasto> {
    return this.http.delete<Gasto>(`${this.url}/gastos/${gastoId}/comprobante`);
  }

  // ---------- Dispositivos (push) ----------
  registrarDispositivo(token: string, plataforma: string): Observable<{ ok: boolean; push_configurado: boolean }> {
    return this.http.post<{ ok: boolean; push_configurado: boolean }>(`${this.url}/dispositivos`, { token, plataforma });
  }

  /** Manda un push de prueba (Firebase) a los teléfonos de la cuenta */
  probarPush(): Observable<{ ok: boolean; dispositivos: number; simulado: boolean }> {
    return this.http.post<{ ok: boolean; dispositivos: number; simulado: boolean }>(`${this.url}/dispositivos/prueba`, {});
  }
  /** Qué APIs de terceros están configuradas (real) y cuáles en modo simulación */
  integraciones(): Observable<EstadoIntegracion[]> {
    return this.http.get<EstadoIntegracion[]>(`${this.url}/integraciones`);
  }

  private formulario(archivo: File): FormData {
    const f = new FormData();
    f.append('archivo', archivo, archivo.name);
    return f;
  }

  // ---------- Notificaciones ----------
  notificaciones(): Observable<Notificacion[]> {
    return this.http.get<Notificacion[]>(`${this.url}/notificaciones`).pipe(
      tap((lista) => this.noLeidas.set(lista.filter((n) => !n.leida).length))
    );
  }
  refrescarContador(): void {
    this.http.get<{ no_leidas: number }>(`${this.url}/notificaciones/contador`).subscribe({
      next: (r) => this.noLeidas.set(r.no_leidas),
      error: () => {},
    });
  }
  marcarLeida(id: number): Observable<unknown> {
    return this.http.put(`${this.url}/notificaciones/${id}/leida`, {});
  }
  leerTodas(): Observable<unknown> {
    return this.http.put(`${this.url}/notificaciones/leer-todas`, {});
  }
  eliminarNotificacion(id: number): Observable<unknown> {
    return this.http.delete(`${this.url}/notificaciones/${id}`);
  }

  // ---------- Invitación pública ----------
  invitacion(token: string): Observable<InvitacionPublica> {
    return this.http.get<InvitacionPublica>(`${this.url}/invitacion/${token}`);
  }
  responderInvitacion(token: string, datos: { asistira: boolean; acompanantes: number; mensaje: string }): Observable<InvitacionPublica> {
    return this.http.post<InvitacionPublica>(`${this.url}/invitacion/${token}`, datos);
  }

  /** Enlace público de la invitación (lo arma la API con URL_INVITACION del .env) */
  enlaceInvitacion(i: Pick<Invitado, 'enlace' | 'token'>): string {
    return i.enlace || `${window.location.href.split('#')[0]}#/invitacion/${i.token}`;
  }
}
