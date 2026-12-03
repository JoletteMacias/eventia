import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Rol } from './models';

/** Pantalla de inicio según el tipo de cuenta */
export function inicioPorRol(rol: Rol | undefined | null): string {
  return rol === 'proveedor' ? '/proveedor' : '/eventos';
}

/** Solo usuarios con sesión */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() ? true : inject(Router).parseUrl('/login');
};

/** Solo usuarios sin sesión (login / registro) */
export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() ? inject(Router).parseUrl(inicioPorRol(auth.usuario()?.rol)) : true;
};

/** Solo un tipo de cuenta (organizador o proveedor); si no, lo manda a su inicio */
export const rolGuard = (rol: Rol): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.autenticado()) return router.parseUrl('/login');
  const actual = auth.usuario()?.rol ?? 'organizador';
  return actual === rol ? true : router.parseUrl(inicioPorRol(actual));
};

/** Ruta vacía: decide la pantalla de inicio */
export const inicioGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return inject(Router).parseUrl(auth.autenticado() ? inicioPorRol(auth.usuario()?.rol) : '/login');
};
