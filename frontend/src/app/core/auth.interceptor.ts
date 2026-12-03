import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const esApi = req.url.startsWith(environment.apiUrl);
  const token = auth.token;

  const peticion = esApi && token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(peticion).pipe(
    catchError((err: HttpErrorResponse) => {
      const esAuth = req.url.includes('/auth/login') || req.url.includes('/auth/registro') || req.url.includes('/invitacion/');
      if (esApi && err.status === 401 && !esAuth) {
        auth.limpiarSesion();
      }
      return throwError(() => err);
    })
  );
};
