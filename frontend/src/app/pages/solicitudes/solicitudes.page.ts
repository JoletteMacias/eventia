import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  AlertController, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRefresher,
  IonRefresherContent, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { DirectorioService } from '../../core/directorio.service';
import { UiService } from '../../core/ui.service';
import { ETIQUETAS_DIRECTORIO, EstadoSolicitud, Solicitud } from '../../core/models';
import { telefonoWhatsapp } from '../../core/utilidades';

/** Cotizaciones que pidió el organizador: ver respuestas, aceptar o rechazar */
@Component({
  selector: 'app-solicitudes',
  standalone: true,
  imports: [
    CurrencyPipe, DatePipe, RouterLink, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonButton,
    IonIcon, IonRefresher, IonRefresherContent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/directorio" text=""></ion-back-button></ion-buttons>
        <ion-title>Mis cotizaciones</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" (ionRefresh)="cargar($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <div class="contenedor">
        <div class="filtros">
          @for (f of filtros; track f.valor) {
            <button class="chip" [class.activo]="filtro() === f.valor" (click)="filtro.set(f.valor)">{{ f.texto }}</button>
          }
        </div>

        @if (cargando()) {
          <p class="texto-tenue ion-text-center">Cargando...</p>
        } @else if (filtradas().length === 0) {
          <div class="vacio">
            <ion-icon name="chatbubbles-outline"></ion-icon>
            <h3>Sin cotizaciones</h3>
            <p>Busca un proveedor en el directorio y pídele una cotización desde su perfil.</p>
            <ion-button routerLink="/directorio"><ion-icon slot="start" name="storefront-outline"></ion-icon>Ir al directorio</ion-button>
          </div>
        } @else {
          @for (s of filtradas(); track s.id) {
            <article class="tarjeta solicitud">
              <header>
                <a [routerLink]="['/directorio', s.perfil_id]"><strong>{{ s.proveedor }}</strong></a>
                <span class="estado" [class.ok]="s.estado === 'aceptada'" [class.info]="s.estado === 'respondida'"
                  [class.alerta]="s.estado === 'enviada'" [class.peligro]="s.estado === 'rechazada'">{{ etiquetas.estadoSolicitud[s.estado] }}</span>
              </header>
              <small class="texto-tenue">{{ s.categoria_nombre }} · {{ s.creado_en.replace(' ', 'T') | date: 'd MMM y' }}@if (s.evento) { · {{ s.evento }} }</small>
              <p class="mensaje">“{{ s.mensaje }}”</p>

              @if (s.respuesta) {
                <div class="respuesta">
                  <small>Respuesta del proveedor</small>
                  <p>{{ s.respuesta }}</p>
                  @if (s.monto_cotizado !== null) { <strong class="monto">{{ s.monto_cotizado | currency: 'MXN':'symbol-narrow':'1.0-2' }}</strong> }
                </div>
              }

              <div class="acciones">
                @if (s.estado === 'respondida') {
                  <ion-button size="small" color="success" (click)="aceptar(s)"><ion-icon slot="start" name="checkmark-circle-outline"></ion-icon>Aceptar</ion-button>
                  <ion-button size="small" fill="outline" color="medium" (click)="cambiar(s, 'rechazada')">No aceptar</ion-button>
                }
                @if (s.estado === 'enviada') {
                  <ion-button size="small" fill="clear" color="medium" (click)="cambiar(s, 'cancelada')">Cancelar solicitud</ion-button>
                }
                @if (s.proveedor_whatsapp && s.estado !== 'cancelada') {
                  <ion-button size="small" fill="clear" color="success" [href]="whatsapp(s)" target="_blank" rel="noopener"><ion-icon slot="icon-only" name="logo-whatsapp"></ion-icon></ion-button>
                }
                @if (s.estado === 'aceptada' && s.evento_id) {
                  <ion-button size="small" fill="clear" [routerLink]="['/eventos', s.evento_id]">Ver evento</ion-button>
                }
                @if (s.estado !== 'enviada' && s.estado !== 'cancelada') {
                  <ion-button size="small" fill="clear" [routerLink]="['/directorio', s.perfil_id]"><ion-icon slot="start" name="star-outline"></ion-icon>Calificar</ion-button>
                }
              </div>
            </article>
          }
        }
      </div>
    </ion-content>
  `,
  styles: [`
    .filtros { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; scrollbar-width: none; }
    .chip { flex: 0 0 auto; border: 1px solid var(--ev-borde); background: var(--ev-superficie); color: var(--ev-texto);
      font: inherit; font-size: .82rem; font-weight: 600; padding: 6px 12px; border-radius: 999px; cursor: pointer; }
    .chip.activo { background: var(--ion-color-primary); border-color: var(--ion-color-primary); color: var(--ion-color-primary-contrast); }
    .solicitud header { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .solicitud header a { color: inherit; text-decoration: none; }
    .mensaje { font-style: italic; color: var(--ev-texto-tenue); margin: 8px 0; }
    .respuesta { background: rgba(var(--ion-color-primary-rgb), .07); border-radius: 12px; padding: 10px 12px; }
    .respuesta small { color: var(--ion-color-primary); font-weight: 700; }
    .respuesta p { margin: 4px 0; white-space: pre-line; }
    .respuesta .monto { font-size: 1.15rem; color: var(--ion-color-primary); }
    .acciones { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
    .acciones ion-button { margin: 0; }
  `],
})
export class SolicitudesPage {
  private directorio = inject(DirectorioService);
  private ui = inject(UiService);
  private alertCtrl = inject(AlertController);

  etiquetas = ETIQUETAS_DIRECTORIO;
  lista = signal<Solicitud[]>([]);
  cargando = signal(true);
  filtro = signal<'todas' | EstadoSolicitud>('todas');
  filtros: { valor: 'todas' | EstadoSolicitud; texto: string }[] = [
    { valor: 'todas', texto: 'Todas' },
    { valor: 'respondida', texto: 'Por decidir' },
    { valor: 'enviada', texto: 'Esperando' },
    { valor: 'aceptada', texto: 'Aceptadas' },
  ];
  filtradas = computed(() => this.lista().filter((s) => this.filtro() === 'todas' || s.estado === this.filtro()));

  ionViewWillEnter(): void {
    this.cargar();
  }

  cargar(ev?: CustomEvent): void {
    this.directorio.misSolicitudes().subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); (ev?.target as HTMLIonRefresherElement | undefined)?.complete(); },
      error: (e) => { this.cargando.set(false); (ev?.target as HTMLIonRefresherElement | undefined)?.complete(); this.ui.error(e); },
    });
  }

  whatsapp(s: Solicitud): string {
    return `https://wa.me/${telefonoWhatsapp(s.proveedor_whatsapp ?? '')}?text=${encodeURIComponent('Hola, te escribo por la cotización de Eventia.')}`;
  }

  async aceptar(s: Solicitud): Promise<void> {
    const alerta = await this.alertCtrl.create({
      header: 'Aceptar cotización',
      message: s.evento
        ? `Se agregará ${s.proveedor} a los proveedores de "${s.evento}" como contratado${s.monto_cotizado ? ' con el monto cotizado' : ''}.`
        : `Le avisaremos a ${s.proveedor} que aceptaste su cotización.`,
      inputs: s.evento_id ? [{ type: 'checkbox', label: 'Agregarlo a mi evento', value: 'agregar', checked: true }] : [],
      buttons: [{ text: 'Cancelar', role: 'cancel' }, { text: 'Aceptar', role: 'confirm' }],
    });
    await alerta.present();
    const { role, data } = await alerta.onDidDismiss<{ values: string[] }>();
    if (role !== 'confirm') return;
    const agregar = !!s.evento_id && (data?.values ?? []).includes('agregar');
    this.directorio.actualizarSolicitud(s.id, 'aceptada', agregar).subscribe({
      next: (r) => {
        this.lista.update((l) => l.map((x) => (x.id === r.id ? r : x)));
        this.ui.toast(agregar ? 'Aceptada y agregada a tu evento' : 'Cotización aceptada');
      },
      error: (e) => this.ui.error(e),
    });
  }

  async cambiar(s: Solicitud, estado: 'rechazada' | 'cancelada'): Promise<void> {
    const ok = await this.ui.confirmar(estado === 'cancelada' ? 'Cancelar solicitud' : 'No aceptar cotización',
      estado === 'cancelada' ? `¿Cancelar tu solicitud a ${s.proveedor}?` : `Le avisaremos a ${s.proveedor} que no aceptaste su cotización.`,
      estado === 'cancelada' ? 'Cancelar solicitud' : 'No aceptar');
    if (!ok) return;
    this.directorio.actualizarSolicitud(s.id, estado).subscribe({
      next: (r) => this.lista.update((l) => l.map((x) => (x.id === r.id ? r : x))),
      error: (e) => this.ui.error(e),
    });
  }
}
