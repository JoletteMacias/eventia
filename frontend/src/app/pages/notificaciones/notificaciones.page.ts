import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonItemOption, IonItemOptions,
  IonItemSliding, IonLabel, IonList, IonRefresher, IonRefresherContent, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { ApiService } from '../../core/api.service';
import { UiService } from '../../core/ui.service';
import { AuthService } from '../../core/auth.service';
import { inicioPorRol } from '../../core/auth.guard';
import { Notificacion } from '../../core/models';

@Component({
  selector: 'app-notificaciones',
  standalone: true,
  imports: [
    DatePipe, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent, IonList,
    IonItem, IonItemSliding, IonItemOptions, IonItemOption, IonLabel, IonRefresher, IonRefresherContent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button [defaultHref]="inicio" text=""></ion-back-button></ion-buttons>
        <ion-title>Notificaciones</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="leerTodas()" [disabled]="api.noLeidas() === 0">
            <ion-icon slot="start" name="checkmark-done-outline"></ion-icon>Leer todas
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" (ionRefresh)="cargar($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <div class="contenedor">
        @if (cargando()) {
          <p class="texto-tenue ion-text-center">Cargando...</p>
        } @else if (lista().length === 0) {
          <div class="vacio">
            <ion-icon name="notifications-outline"></ion-icon>
            <p>No tienes notificaciones por ahora.</p>
          </div>
        } @else {
          <ion-list class="lista-limpia">
            @for (n of lista(); track n.id) {
              <ion-item-sliding>
                <ion-item class="item-tarjeta" lines="none" [button]="true" (click)="abrir(n)" [class.no-leida]="!n.leida">
                  <div slot="start" class="icono" [class]="'icono ' + n.tipo"><ion-icon [name]="icono(n.tipo)"></ion-icon></div>
                  <ion-label class="ion-text-wrap">
                    <h3>{{ n.titulo }}</h3>
                    <p>{{ n.mensaje }}</p>
                    <p class="fecha">{{ n.creado_en.replace(' ', 'T') | date: 'd MMM, HH:mm' }}@if (n.evento) { · {{ n.evento }} }</p>
                  </ion-label>
                  @if (!n.leida) { <span slot="end" class="punto"></span> }
                </ion-item>
                <ion-item-options side="end">
                  <ion-item-option color="danger" (click)="eliminar(n)"><ion-icon slot="icon-only" name="trash-outline"></ion-icon></ion-item-option>
                </ion-item-options>
              </ion-item-sliding>
            }
          </ion-list>
        }
      </div>
    </ion-content>
  `,
  styles: [`
    ion-label h3 { font-weight: 700; font-family: var(--ev-fuente-titulo); font-size: 1.02rem; }
    .fecha { font-size: .75rem !important; }
    .no-leida { --background: rgba(var(--ion-color-primary-rgb), .07); border-color: rgba(var(--ion-color-primary-rgb), .55); border-left: 3px solid var(--ion-color-primary); }
    .punto { width: 10px; height: 10px; border-radius: 50%; background: var(--ion-color-primary); }
    .icono { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-size: 19px;
      background: var(--ev-chip-fondo); color: var(--ev-texto-tenue); }
    .icono.rsvp { background: var(--ev-degradado-oro); color: var(--ev-negro); }
    .icono.tarea { background: rgba(var(--ion-color-warning-rgb), .18); color: var(--ion-color-warning-shade); }
    .icono.presupuesto { background: rgba(var(--ion-color-danger-rgb), .14); color: var(--ion-color-danger); }
    .icono.pago { background: rgba(var(--ion-color-success-rgb), .14); color: var(--ion-color-success); }
    .icono.conflicto { background: rgba(var(--ion-color-danger-rgb), .14); color: var(--ion-color-danger); }
    .icono.solicitud { background: var(--ev-negro); color: var(--ev-oro-claro); }
    .icono.plan { background: var(--ev-degradado-oro); color: var(--ev-negro); }
    .icono.evento { background: var(--ev-negro); color: var(--ev-oro-claro); }
  `],
})
export class NotificacionesPage {
  api = inject(ApiService);
  private ui = inject(UiService);
  private router = inject(Router);
  private auth = inject(AuthService);
  inicio = inicioPorRol(this.auth.usuario()?.rol);

  lista = signal<Notificacion[]>([]);
  cargando = signal(true);

  ionViewWillEnter(): void {
    this.cargar();
  }

  cargar(ev?: CustomEvent): void {
    this.api.notificaciones().subscribe({
      next: (l) => {
        this.lista.set(l);
        this.cargando.set(false);
        (ev?.target as HTMLIonRefresherElement | undefined)?.complete();
      },
      error: (e) => {
        this.cargando.set(false);
        (ev?.target as HTMLIonRefresherElement | undefined)?.complete();
        this.ui.error(e);
      },
    });
  }

  icono(tipo: Notificacion['tipo']): string {
    return {
      rsvp: 'people-outline',
      tarea: 'checkmark-done-outline',
      presupuesto: 'wallet-outline',
      pago: 'cash-outline',
      conflicto: 'warning-outline',
      solicitud: 'chatbubbles-outline',
      plan: 'ribbon-outline',
      evento: 'calendar-outline',
      sistema: 'sparkles-outline',
    }[tipo];
  }

  abrir(n: Notificacion): void {
    if (!n.leida) {
      this.api.marcarLeida(n.id).subscribe({ error: () => {} });
      this.lista.update((l) => l.map((x) => (x.id === n.id ? { ...x, leida: true } : x)));
      this.api.noLeidas.update((c) => Math.max(0, c - 1));
    }
    const proveedor = this.auth.usuario()?.rol === 'proveedor';
    if (n.tipo === 'solicitud') {
      this.router.navigateByUrl(proveedor ? '/proveedor?tab=solicitudes' : '/solicitudes');
    } else if (n.tipo === 'plan') {
      this.router.navigateByUrl('/proveedor?tab=plan');
    } else if (n.evento_id && !proveedor) {
      this.router.navigate(['/eventos', n.evento_id]);
    }
  }

  leerTodas(): void {
    this.api.leerTodas().subscribe({
      next: () => {
        this.lista.update((l) => l.map((x) => ({ ...x, leida: true })));
        this.api.noLeidas.set(0);
      },
      error: (e) => this.ui.error(e),
    });
  }

  eliminar(n: Notificacion): void {
    this.api.eliminarNotificacion(n.id).subscribe({
      next: () => {
        this.lista.update((l) => l.filter((x) => x.id !== n.id));
        if (!n.leida) this.api.noLeidas.update((c) => Math.max(0, c - 1));
      },
      error: (e) => this.ui.error(e),
    });
  }
}
