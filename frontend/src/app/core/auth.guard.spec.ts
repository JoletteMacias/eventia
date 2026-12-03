import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { AuthService } from './auth.service';
import { inicioGuard, inicioPorRol, rolGuard } from './auth.guard';
import { Usuario } from './models';

describe('Guards por tipo de cuenta', () => {
  const autenticado = signal(true);
  const usuario = signal<Partial<Usuario> | null>({ rol: 'organizador' });
  const ejecutar = (g: ReturnType<typeof rolGuard>) =>
    TestBed.runInInjectionContext(() => g({} as never, {} as never)) as true | UrlTree;
  const ruta = (r: true | UrlTree) => (r === true ? true : TestBed.inject(Router).serializeUrl(r));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { autenticado, usuario } }],
    });
  });

  it('cada rol tiene su pantalla de inicio', () => {
    expect(inicioPorRol('proveedor')).toBe('/proveedor');
    expect(inicioPorRol('organizador')).toBe('/eventos');
    expect(inicioPorRol(undefined)).toBe('/eventos');
  });

  it('el organizador entra a sus pantallas', () => {
    autenticado.set(true); usuario.set({ rol: 'organizador' });
    expect(ruta(ejecutar(rolGuard('organizador')))).toBeTrue();
  });

  it('el proveedor que intenta abrir eventos va a su panel', () => {
    autenticado.set(true); usuario.set({ rol: 'proveedor' });
    expect(ruta(ejecutar(rolGuard('organizador')))).toBe('/proveedor');
  });

  it('sin sesión manda al login', () => {
    autenticado.set(false);
    expect(ruta(ejecutar(rolGuard('proveedor')))).toBe('/login');
    expect(ruta(ejecutar(inicioGuard))).toBe('/login');
  });
});
