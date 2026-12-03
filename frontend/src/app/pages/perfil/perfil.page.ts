import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonInputPasswordToggle, IonSelect,
  IonSelectOption, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { AuthService } from '../../core/auth.service';
import { UiService } from '../../core/ui.service';
import { ETIQUETAS, TipoCuenta } from '../../core/models';
import { PushService } from '../../core/push.service';
import { ApiService } from '../../core/api.service';
import { EstadoIntegracion } from '../../core/models';
import { inicioPorRol } from '../../core/auth.guard';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [
    ReactiveFormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonInput,
    IonSelect, IonSelectOption, IonButton, IonIcon, IonInputPasswordToggle,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button [defaultHref]="inicio" text=""></ion-back-button></ion-buttons>
        <ion-title>Mi perfil</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="contenedor perfil">
        <div class="cabecera">
          <div class="avatar">{{ iniciales() }}</div>
          <h2>{{ auth.usuario()?.nombre }}</h2>
          <p class="texto-tenue">{{ auth.usuario()?.email }} · {{ esProveedor ? 'Cuenta de proveedor' : 'Cuenta de organizador' }}</p>
        </div>

        <form class="tarjeta campos" [formGroup]="form" (ngSubmit)="guardar()">
          <ion-input label="Nombre" labelPlacement="floating" fill="outline" formControlName="nombre" errorText="Obligatorio"
            [class.ion-touched]="form.controls.nombre.touched" [class.ion-invalid]="form.controls.nombre.invalid"></ion-input>
          <ion-input label="Teléfono" labelPlacement="floating" fill="outline" type="tel" formControlName="telefono"></ion-input>
          @if (!esProveedor) {
            <ion-select label="Tipo de cuenta" labelPlacement="floating" fill="outline" formControlName="tipo_cuenta" interface="popover">
              @for (t of tipos; track t[0]) { <ion-select-option [value]="t[0]">{{ t[1] }}</ion-select-option> }
            </ion-select>
          }
          <ion-button type="submit" expand="block" [disabled]="guardando()"><ion-icon slot="start" name="save-outline"></ion-icon>Guardar cambios</ion-button>
        </form>

        <p class="etiqueta-seccion">Seguridad</p>
        <form class="tarjeta campos" [formGroup]="formPass" (ngSubmit)="cambiarPassword()">
          <ion-input label="Contraseña actual" labelPlacement="floating" fill="outline" type="password" formControlName="actual" autocomplete="current-password">
            <ion-input-password-toggle slot="end"></ion-input-password-toggle>
          </ion-input>
          <ion-input label="Nueva contraseña" labelPlacement="floating" fill="outline" type="password" formControlName="nueva" autocomplete="new-password"
            errorText="12 a 72 caracteres con mayúscula, minúscula, número y símbolo"
            [class.ion-touched]="formPass.controls.nueva.touched" [class.ion-invalid]="formPass.controls.nueva.invalid">
            <ion-input-password-toggle slot="end"></ion-input-password-toggle>
          </ion-input>
          <ion-input label="Confirmar nueva contraseña" labelPlacement="floating" fill="outline" type="password" formControlName="confirmar" autocomplete="new-password"></ion-input>
          <ion-button type="submit" expand="block" fill="outline" [disabled]="cambiando()"><ion-icon slot="start" name="key-outline"></ion-icon>Cambiar contraseña</ion-button>
          <small class="texto-tenue">Al cambiarla se cierran tus sesiones en otros dispositivos.</small>
        </form>

        <p class="etiqueta-seccion">Notificaciones push</p>
        <div class="tarjeta campos">
          <small class="texto-tenue">Cada aviso de Eventia (confirmaciones, pagos, tareas, cotizaciones, clima…) también llega a tu celular con Firebase Cloud Messaging.</small>
          @if (push.disponible) {
            <ion-button expand="block" fill="outline" (click)="activarPush()">
              <ion-icon slot="start" name="notifications-outline"></ion-icon>Activar notificaciones push
            </ion-button>
          }
          <ion-button expand="block" fill="clear" (click)="probarPush()" [disabled]="probando()">
            <ion-icon slot="start" name="send-outline"></ion-icon>Enviar notificación de prueba
          </ion-button>
        </div>

        <p class="etiqueta-seccion">Servicios conectados</p>
        <div class="tarjeta servicios">
          @for (s of integraciones(); track s.servicio) {
            <div class="servicio">
              <ion-icon [name]="s.activo === false ? 'cloud-offline-outline' : 'cloud-done-outline'" [class.inactivo]="s.activo === false"></ion-icon>
              <div><strong>{{ s.servicio }}</strong><small class="texto-tenue">{{ s.detalle }}</small></div>
              <span class="estado" [class.ok]="s.activo === true" [class.alerta]="s.activo === false">{{ s.activo === null ? 'App' : s.activo ? 'Activo' : 'Simulación' }}</span>
            </div>
          } @empty {
            <small class="texto-tenue">Cargando…</small>
          }
        </div>

        <ion-button expand="block" fill="outline" color="danger" (click)="salir()">
          <ion-icon slot="start" name="log-out-outline"></ion-icon>Cerrar sesión
        </ion-button>
      </div>
    </ion-content>
  `,
  styles: [`
    .perfil { max-width: 480px; }
    .cabecera { text-align: center; margin: 12px 0 20px; }
    .cabecera h2 { margin: 14px 0 2px; font-weight: 600; font-size: 1.6rem; }
    .cabecera p { margin: 0; }
    .avatar { width: 80px; height: 80px; margin: 0 auto; border-radius: 50%; display: grid; place-items: center;
      font-family: var(--ev-fuente-titulo); font-size: 1.9rem; font-weight: 600; background: var(--ev-degradado-negro); color: var(--ev-oro-claro);
      border: 2px solid var(--ev-oro); box-shadow: 0 0 0 6px rgba(201,165,78,.14); }
    .campos { display: flex; flex-direction: column; gap: 14px; margin-bottom: 16px; }
    .servicios { display: flex; flex-direction: column; margin-bottom: 16px; padding: 4px 14px; }
    .servicio { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--ev-borde); }
    .servicio:last-child { border-bottom: 0; }
    .servicio > ion-icon { font-size: 22px; color: var(--ion-color-success); flex: 0 0 auto; }
    .servicio > ion-icon.inactivo { color: var(--ev-texto-tenue); }
    .servicio div { flex: 1; display: flex; flex-direction: column; }
  `],
})
export class PerfilPage {
  auth = inject(AuthService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);

  guardando = signal(false);
  cambiando = signal(false);
  push = inject(PushService);
  private api = inject(ApiService);
  probando = signal(false);
  integraciones = signal<EstadoIntegracion[]>([]);

  constructor() {
    this.api.integraciones().subscribe({ next: (l) => this.integraciones.set(l), error: () => {} });
  }

  probarPush(): void {
    this.probando.set(true);
    this.api.probarPush().subscribe({
      next: (r) => {
        this.probando.set(false);
        this.ui.toast(r.simulado
          ? 'Prueba registrada (simulado: falta configurar Firebase en la API)'
          : `Push enviado a ${r.dispositivos} ${r.dispositivos === 1 ? 'dispositivo' : 'dispositivos'}`, r.simulado ? 'medium' : 'success');
        this.api.refrescarContador();
      },
      error: (e) => { this.probando.set(false); this.ui.error(e); },
    });
  }
  inicio = inicioPorRol(this.auth.usuario()?.rol);
  esProveedor = this.auth.usuario()?.rol === 'proveedor';
  tipos = Object.entries(ETIQUETAS.tipoCuenta) as [TipoCuenta, string][];

  form = this.fb.nonNullable.group({
    nombre: [this.auth.usuario()?.nombre ?? '', [Validators.required, Validators.maxLength(100)]],
    telefono: [this.auth.usuario()?.telefono ?? ''],
    tipo_cuenta: [(this.auth.usuario()?.tipo_cuenta ?? 'personal') as TipoCuenta],
  });

  formPass = this.fb.nonNullable.group({
    actual: ['', Validators.required],
    nueva: ['', [Validators.required, Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,72}$/)]],
    confirmar: ['', Validators.required],
  });

  cambiarPassword(): void {
    if (this.formPass.invalid) { this.formPass.markAllAsTouched(); return; }
    const v = this.formPass.getRawValue();
    if (v.nueva !== v.confirmar) { this.ui.toast('Las contraseñas no coinciden', 'warning'); return; }
    this.cambiando.set(true);
    this.auth.cambiarPassword(v).subscribe({
      next: () => { this.cambiando.set(false); this.formPass.reset(); this.ui.toast('Contraseña actualizada'); },
      error: (e) => { this.cambiando.set(false); this.ui.error(e); },
    });
  }

  async activarPush(): Promise<void> {
    const ok = await this.push.activar();
    this.ui.toast(ok ? 'Notificaciones activadas' : 'Permiso de notificaciones denegado', ok ? 'success' : 'warning');
  }

  iniciales(): string {
    return (this.auth.usuario()?.nombre ?? '?').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.guardando.set(true);
    this.auth.actualizarPerfil(this.form.getRawValue()).subscribe({
      next: () => { this.guardando.set(false); this.ui.toast('Perfil actualizado'); },
      error: (e) => { this.guardando.set(false); this.ui.error(e); },
    });
  }

  async salir(): Promise<void> {
    if (await this.ui.confirmar('Cerrar sesión', '¿Quieres salir de tu cuenta?', 'Salir')) {
      this.auth.logout();
    }
  }
}
