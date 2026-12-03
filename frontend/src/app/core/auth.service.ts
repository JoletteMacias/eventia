import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { SesionRespuesta, Usuario } from './models';
import { AlmacenamientoSeguroService } from './almacenamiento-seguro.service';

const CLAVE_SESION = 'sesion';

interface SesionGuardada {
  token: string;
  expira_en: string;
  usuario: Usuario;
}

/** Servicio único (Singleton) de autenticación con JWT */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private almacen = inject(AlmacenamientoSeguroService);

  private _sesion = signal<SesionGuardada | null>(null);
  private temporizador?: ReturnType<typeof setTimeout>;

  readonly usuario = computed(() => this._sesion()?.usuario ?? null);
  readonly autenticado = computed(() => {
    const s = this._sesion();
    return !!s && new Date(s.expira_en).getTime() > Date.now();
  });

  /** Token push del dispositivo (lo llena PushService) para darlo de baja al cerrar sesión */
  tokenPush: string | null = null;

  get token(): string | null {
    return this.autenticado() ? this._sesion()!.token : null;
  }

  /** Se ejecuta al arrancar la app (antes del router) para recuperar la sesión guardada */
  async inicializar(): Promise<void> {
    const raw = await this.almacen.leer(CLAVE_SESION);
    if (!raw) return;
    try {
      const s = JSON.parse(raw) as SesionGuardada;
      if (s?.token && new Date(s.expira_en).getTime() > Date.now()) {
        this._sesion.set(s);
        this.programarExpiracion(s.expira_en);
      } else {
        await this.almacen.borrar(CLAVE_SESION);
      }
    } catch {
      await this.almacen.borrar(CLAVE_SESION);
    }
  }

  login(email: string, password: string): Observable<SesionRespuesta> {
    return this.http
      .post<SesionRespuesta>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(tap((r) => this.guardarSesion(r)));
  }

  registro(datos: {
    nombre: string; email: string; password: string; telefono?: string; tipo_cuenta?: string; rol?: string;
    confirmar_password: string; acepta_privacidad: boolean; version_aviso: string;
  }): Observable<SesionRespuesta> {
    return this.http
      .post<SesionRespuesta>(`${environment.apiUrl}/auth/registro`, datos)
      .pipe(tap((r) => this.guardarSesion(r)));
  }

  actualizarPerfil(datos: Partial<Usuario>): Observable<Usuario> {
    return this.http.put<Usuario>(`${environment.apiUrl}/auth/perfil`, datos).pipe(
      tap((u) => {
        const s = this._sesion();
        if (s) this.persistir({ ...s, usuario: u });
      })
    );
  }

  cambiarPassword(datos: { actual: string; nueva: string; confirmar: string }): Observable<unknown> {
    return this.http.put(`${environment.apiUrl}/auth/password`, datos);
  }

  logout(): void {
    if (this.token) {
      this.http.post(`${environment.apiUrl}/auth/logout`, { token_push: this.tokenPush }).subscribe({ error: () => {} });
    }
    this.limpiarSesion();
  }

  /** Cierra la sesión localmente (por ejemplo, cuando la API responde 401 o vence el JWT) */
  limpiarSesion(): void {
    clearTimeout(this.temporizador);
    this._sesion.set(null);
    void this.almacen.borrar(CLAVE_SESION);
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private guardarSesion(r: SesionRespuesta): void {
    this.persistir({ token: r.token, expira_en: r.expira_en, usuario: r.usuario });
    this.programarExpiracion(r.expira_en);
  }

  private persistir(s: SesionGuardada): void {
    this._sesion.set(s);
    void this.almacen.escribir(CLAVE_SESION, JSON.stringify(s));
  }

  /** Al cumplirse las 8 horas del JWT se regresa al login */
  private programarExpiracion(expira: string): void {
    clearTimeout(this.temporizador);
    const ms = new Date(expira).getTime() - Date.now();
    if (ms > 0 && ms < 2 ** 31) {
      this.temporizador = setTimeout(() => this.limpiarSesion(), ms);
    }
  }
}
