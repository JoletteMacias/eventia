import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';

/**
 * Guarda la sesión de forma segura:
 *  - En Android/iOS usa el Keystore / Keychain del sistema (plugin de almacenamiento seguro de Capacitor).
 *  - En el navegador usa sessionStorage (se borra al cerrar la pestaña).
 */
@Injectable({ providedIn: 'root' })
export class AlmacenamientoSeguroService {
  private readonly nativo = Capacitor.isNativePlatform();
  private listo: Promise<void> | null = null;

  private preparar(): Promise<void> {
    if (!this.listo) {
      this.listo = this.nativo ? SecureStorage.setKeyPrefix('eventia_') : Promise.resolve();
    }
    return this.listo;
  }

  async leer(clave: string): Promise<string | null> {
    try {
      await this.preparar();
      if (this.nativo) {
        const v = await SecureStorage.get(clave);
        return typeof v === 'string' ? v : null;
      }
      return sessionStorage.getItem(clave);
    } catch {
      return null;
    }
  }

  async escribir(clave: string, valor: string): Promise<void> {
    try {
      await this.preparar();
      if (this.nativo) {
        await SecureStorage.set(clave, valor);
      } else {
        sessionStorage.setItem(clave, valor);
      }
    } catch {
      /* almacenamiento no disponible */
    }
  }

  async borrar(clave: string): Promise<void> {
    try {
      await this.preparar();
      if (this.nativo) {
        await SecureStorage.remove(clave);
      } else {
        sessionStorage.removeItem(clave);
      }
    } catch {
      /* almacenamiento no disponible */
    }
  }
}
