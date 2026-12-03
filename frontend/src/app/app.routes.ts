import { Routes } from '@angular/router';
import { authGuard, inicioGuard, invitadoGuard, rolGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [inicioGuard], children: [] },
  {
    path: 'login',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./pages/registro/registro.page').then((m) => m.RegistroPage),
  },

  // ---------- Organizador ----------
  {
    path: 'eventos',
    canActivate: [rolGuard('organizador')],
    loadComponent: () => import('./pages/eventos/eventos.page').then((m) => m.EventosPage),
  },
  {
    path: 'eventos/:id',
    canActivate: [rolGuard('organizador')],
    loadComponent: () => import('./pages/evento-detalle/evento-detalle.page').then((m) => m.EventoDetallePage),
  },
  {
    path: 'directorio',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/directorio/directorio.page').then((m) => m.DirectorioPage),
  },
  {
    path: 'directorio/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/directorio/perfil-proveedor.page').then((m) => m.PerfilProveedorPage),
  },
  {
    path: 'solicitudes',
    canActivate: [rolGuard('organizador')],
    loadComponent: () => import('./pages/solicitudes/solicitudes.page').then((m) => m.SolicitudesPage),
  },

  // ---------- Proveedor ----------
  {
    path: 'proveedor',
    canActivate: [rolGuard('proveedor')],
    loadComponent: () => import('./pages/proveedor/proveedor.page').then((m) => m.ProveedorPage),
  },

  // ---------- Ambos ----------
  {
    path: 'notificaciones',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/notificaciones/notificaciones.page').then((m) => m.NotificacionesPage),
  },
  {
    path: 'perfil',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/perfil/perfil.page').then((m) => m.PerfilPage),
  },
  {
    // Invitación digital pública (no requiere sesión)
    path: 'invitacion/:token',
    loadComponent: () => import('./pages/invitacion/invitacion.page').then((m) => m.InvitacionPage),
  },
  { path: '**', redirectTo: '' },
];
