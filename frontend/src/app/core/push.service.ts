import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { UiService } from './ui.service';

/**
 * Notificaciones push con Firebase Cloud Messaging (servicio único / Singleton).
 * Solo funciona en Android/iOS: requiere google-services.json en android/app.
 * Cada notificación que crea la API (crearNotificacion) también llega como push:
 *  - con la app cerrada la muestra Android en la barra de notificaciones;
 *  - con la app abierta se muestra un aviso arriba y se actualiza la campana.
 * Al tocarla se marca como leída y se abre el evento relacionado.
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private ui = inject(UiService);
  private escuchando = false;

  get disponible(): boolean {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PushNotifications');
  }

  /** Pide permiso, registra el dispositivo y manda el token a la API */
  async activar(): Promise<boolean> {
    if (!this.disponible || !this.auth.autenticado()) return false;
    try {
      let permiso = await PushNotifications.checkPermissions();
      if (permiso.receive === 'prompt' || permiso.receive === 'prompt-with-rationale') {
        permiso = await PushNotifications.requestPermissions();
      }
      if (permiso.receive !== 'granted') return false;

      if (!this.escuchando) {
        this.escuchando = true;
        if (Capacitor.getPlatform() === 'android') {
          await PushNotifications.createChannel({ id: 'eventia', name: 'Eventia', description: 'Alertas de tus eventos', importance: 4 });
        }
        await PushNotifications.addListener('registration', (t) => {
          this.auth.tokenPush = t.value;
          this.api.registrarDispositivo(t.value, Capacitor.getPlatform()).subscribe({ error: () => {} });
        });
        await PushNotifications.addListener('registrationError', (e) => console.warn('FCM registro', e.error));
        await PushNotifications.addListener('pushNotificationReceived', (n) => {
          this.api.refrescarContador();
          void this.ui.aviso(n.title ?? 'Eventia', n.body ?? '', () => this.abrir(n.data));
        });
        await PushNotifications.addListener('pushNotificationActionPerformed', (accion) => this.abrir(accion.notification.data));
      }
      await PushNotifications.register();
      return true;
    } catch {
      return false;
    }
  }

  /** Marca la notificación como leída y navega al evento (o a la lista de notificaciones) */
  private abrir(datos: Record<string, string> | undefined): void {
    const id = Number(datos?.['notificacion_id']);
    if (id) {
      this.api.marcarLeida(id).subscribe({ next: () => this.api.refrescarContador(), error: () => {} });
    }
    const eventoId = datos?.['evento_id'];
    void this.router.navigateByUrl(eventoId ? `/eventos/${eventoId}` : '/notificaciones');
  }
}
