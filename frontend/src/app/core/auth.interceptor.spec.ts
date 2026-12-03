import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

describe('authInterceptor (patrón Interceptor)', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const auth = { token: 'aaa.bbb.ccc' as string | null, limpiarSesion: jasmine.createSpy('limpiarSesion') };

  beforeEach(() => {
    auth.limpiarSesion.calls.reset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('agrega el JWT a las peticiones de la API', () => {
    http.get(`${environment.apiUrl}/eventos`).subscribe();
    const req = backend.expectOne(`${environment.apiUrl}/eventos`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer aaa.bbb.ccc');
    req.flush([]);
  });

  it('no envía el token a otros dominios (ej. Google)', () => {
    http.get('https://maps.googleapis.com/algo').subscribe();
    const req = backend.expectOne('https://maps.googleapis.com/algo');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('cierra la sesión cuando la API responde 401', () => {
    http.get(`${environment.apiUrl}/eventos`).subscribe({ error: () => {} });
    backend.expectOne(`${environment.apiUrl}/eventos`).flush({ error: 'Sesión expirada' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.limpiarSesion).toHaveBeenCalled();
  });

  it('no cierra la sesión si falla el login (contraseña incorrecta)', () => {
    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe({ error: () => {} });
    backend.expectOne(`${environment.apiUrl}/auth/login`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.limpiarSesion).not.toHaveBeenCalled();
  });
});
