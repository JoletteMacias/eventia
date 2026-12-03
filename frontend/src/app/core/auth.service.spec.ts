import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { AlmacenamientoSeguroService } from './almacenamiento-seguro.service';
import { environment } from '../../environments/environment';

/** Almacenamiento falso en memoria (en el teléfono es el Keystore/Keychain) */
class AlmacenFalso {
  datos = new Map<string, string>();
  async leer(k: string) { return this.datos.get(k) ?? null; }
  async escribir(k: string, v: string) { this.datos.set(k, v); }
  async borrar(k: string) { this.datos.delete(k); }
}

describe('AuthService (sesión con JWT)', () => {
  let auth: AuthService;
  let backend: HttpTestingController;
  let almacen: AlmacenFalso;
  const router = { navigateByUrl: jasmine.createSpy('navigateByUrl') };
  const usuario = { id: 1, nombre: 'Demo', email: 'demo@eventia.com', telefono: null, tipo_cuenta: 'personal' as const };
  const enHoras = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

  beforeEach(() => {
    almacen = new AlmacenFalso();
    router.navigateByUrl.calls.reset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
        { provide: AlmacenamientoSeguroService, useValue: almacen },
      ],
    });
    auth = TestBed.inject(AuthService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('inicia sin sesión', () => {
    expect(auth.autenticado()).toBeFalse();
    expect(auth.token).toBeNull();
  });

  it('guarda la sesión al iniciar sesión', async () => {
    auth.login('demo@eventia.com', 'x').subscribe();
    backend.expectOne(`${environment.apiUrl}/auth/login`).flush({ token: 'a.b.c', expira_en: enHoras(8), usuario });
    expect(auth.autenticado()).toBeTrue();
    expect(auth.token).toBe('a.b.c');
    expect(auth.usuario()?.nombre).toBe('Demo');
    await Promise.resolve();
    expect(JSON.parse(almacen.datos.get('sesion')!).token).toBe('a.b.c');
  });

  it('recupera una sesión vigente al abrir la app', async () => {
    almacen.datos.set('sesion', JSON.stringify({ token: 'x.y.z', expira_en: enHoras(2), usuario }));
    await auth.inicializar();
    expect(auth.autenticado()).toBeTrue();
  });

  it('descarta una sesión vencida (más de 8 horas)', async () => {
    almacen.datos.set('sesion', JSON.stringify({ token: 'x.y.z', expira_en: enHoras(-1), usuario }));
    await auth.inicializar();
    expect(auth.autenticado()).toBeFalse();
    expect(almacen.datos.has('sesion')).toBeFalse();
  });

  it('ignora datos corruptos en el almacenamiento', async () => {
    almacen.datos.set('sesion', '{no es json');
    await auth.inicializar();
    expect(auth.autenticado()).toBeFalse();
  });

  it('cierra sesión, avisa a la API y regresa al login', async () => {
    almacen.datos.set('sesion', JSON.stringify({ token: 'x.y.z', expira_en: enHoras(2), usuario }));
    await auth.inicializar();
    auth.logout();
    backend.expectOne(`${environment.apiUrl}/auth/logout`).flush({ ok: true });
    expect(auth.autenticado()).toBeFalse();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });

  it('actualiza el usuario guardado al editar el perfil', async () => {
    almacen.datos.set('sesion', JSON.stringify({ token: 'x.y.z', expira_en: enHoras(2), usuario }));
    await auth.inicializar();
    auth.actualizarPerfil({ nombre: 'Nuevo' }).subscribe();
    backend.expectOne(`${environment.apiUrl}/auth/perfil`).flush({ ...usuario, nombre: 'Nuevo' });
    expect(auth.usuario()?.nombre).toBe('Nuevo');
  });

  it('registra una cuenta nueva', () => {
    auth.registro({
      nombre: 'Ana', email: 'ana@x.com', password: 'Segura#2026abc', confirmar_password: 'Segura#2026abc',
      acepta_privacidad: true, version_aviso: '2026-10-25',
    }).subscribe();
    backend.expectOne(`${environment.apiUrl}/auth/registro`).flush({ token: 'r.r.r', expira_en: enHoras(8), usuario });
    expect(auth.token).toBe('r.r.r');
  });
});
