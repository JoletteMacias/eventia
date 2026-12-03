import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AlertController, ToastController } from '@ionic/angular/standalone';

@Injectable({ providedIn: 'root' })
export class UiService {
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);

  async toast(mensaje: string, color: 'success' | 'danger' | 'medium' | 'warning' = 'success'): Promise<void> {
    const t = await this.toastCtrl.create({ message: mensaje, color, duration: 2200, position: 'bottom' });
    await t.present();
  }

  /** Aviso arriba de la pantalla (push recibido con la app abierta) con botón "Ver" opcional */
  async aviso(titulo: string, mensaje: string, ver?: () => void): Promise<void> {
    const t = await this.toastCtrl.create({
      header: titulo, message: mensaje, duration: 5000, position: 'top', color: 'dark', icon: 'notifications-outline',
      buttons: ver ? [{ text: 'Ver', role: 'info', handler: ver }] : [{ icon: 'close-outline', role: 'cancel' }],
    });
    await t.present();
  }

  async confirmar(titulo: string, mensaje: string, textoOk = 'Eliminar'): Promise<boolean> {
    const alerta = await this.alertCtrl.create({
      header: titulo,
      message: mensaje,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: textoOk, role: 'confirm', cssClass: 'alerta-peligro' },
      ],
    });
    await alerta.present();
    const { role } = await alerta.onDidDismiss();
    return role === 'confirm';
  }

  /** Extrae un mensaje legible de un error de la API */
  mensajeError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'No se pudo conectar con el servidor. Revisa que XAMPP esté encendido.';
      }
      const cuerpo = err.error as { error?: string; campos?: Record<string, string> } | null;
      if (cuerpo?.campos) {
        const primero = Object.entries(cuerpo.campos)[0];
        if (primero) {
          return `${cuerpo.error ?? 'Error'}: ${primero[0]} - ${primero[1]}`;
        }
      }
      if (cuerpo?.error) {
        return cuerpo.error;
      }
    }
    return 'Ocurrió un error inesperado';
  }

  async error(err: unknown): Promise<void> {
    await this.toast(this.mensajeError(err), 'danger');
  }
}
