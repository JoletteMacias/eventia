import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonModal, IonTextarea, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { DirectorioService } from '../../core/directorio.service';
import { UiService } from '../../core/ui.service';
import { ApiService } from '../../core/api.service';
import { ETIQUETAS_DIRECTORIO, Solicitud } from '../../core/models';

/** Solicitudes de cotización que recibe el proveedor y su respuesta (historia 5) */
@Component({
  selector: 'app-solicitudes-recibidas',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FormsModule, IonButton, IonIcon, IonModal, IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonTextarea, IonInput],
  template: `
    <div class="filtros">
      <button class="chip" [class.activo]="soloPendientes()" (click)="soloPendientes.set(true)">Por responder <span>{{ pendientes() }}</span></button>
      <button class="chip" [class.activo]="!soloPendientes()" (click)="soloPendientes.set(false)">Todas <span>{{ lista().length }}</span></button>
    </div>
    @if (cargando()) {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    } @else if (visibles().length === 0) {
      <div class="vacio">
        <ion-icon name="chatbubbles-outline"></ion-icon>
        <p>{{ soloPendientes() ? 'No tienes solicitudes por responder.' : 'Aún no recibes solicitudes. Publica tu perfil y completa tus servicios y fotos.' }}</p>
      </div>
    } @else {
      @for (s of visibles(); track s.id) {
        <article class="tarjeta solicitud" [class.nueva]="s.estado === 'enviada'">
          <header>
            <strong>{{ s.organizador }}</strong>
            <span class="estado" [class.ok]="s.estado === 'aceptada'" [class.alerta]="s.estado === 'enviada'" [class.info]="s.estado === 'respondida'"
              [class.peligro]="s.estado === 'rechazada'">{{ s.estado === 'enviada' ? 'Nueva' : etiquetas.estadoSolicitud[s.estado] }}</span>
          </header>
          <small class="texto-tenue">Recibida {{ s.creado_en.replace(' ', 'T') | date: 'd MMM, HH:mm' }}</small>
          <div class="datos">
            @if (s.fecha_evento) { <span><ion-icon name="calendar-outline"></ion-icon>{{ s.fecha_evento | date: 'd MMM y' }}</span> }
            @if (s.invitados_aprox) { <span><ion-icon name="people-outline"></ion-icon>{{ s.invitados_aprox }} invitados</span> }
            @if (s.presupuesto_aprox) { <span><ion-icon name="wallet-outline"></ion-icon>{{ s.presupuesto_aprox | currency: 'MXN':'symbol-narrow':'1.0-0' }}</span> }
            @if (s.evento_lugar) { <span><ion-icon name="location-outline"></ion-icon>{{ s.evento_lugar }}</span> }
          </div>
          <p class="mensaje">“{{ s.mensaje }}”</p>
          @if (s.respuesta) {
            <div class="respuesta"><small>Tu respuesta</small><p>{{ s.respuesta }}</p>
              @if (s.monto_cotizado !== null) { <strong>{{ s.monto_cotizado | currency: 'MXN':'symbol-narrow':'1.0-2' }}</strong> }</div>
          }
          @if (s.estado === 'aceptada' && (s.organizador_email || s.organizador_telefono)) {
            <p class="contacto">Contacto del organizador: {{ s.organizador_email }} {{ s.organizador_telefono }}</p>
          }
          @if (s.estado === 'enviada' || s.estado === 'respondida') {
            <ion-button size="small" [fill]="s.estado === 'enviada' ? 'solid' : 'outline'" (click)="abrir(s)">
              <ion-icon slot="start" name="send-outline"></ion-icon>{{ s.estado === 'enviada' ? 'Responder' : 'Editar respuesta' }}
            </ion-button>
          }
        </article>
      }
    }

    <ion-modal [isOpen]="!!respondiendo()" (didDismiss)="respondiendo.set(null)" class="modal-form">
      <ng-template>
        <ion-header>
          <ion-toolbar>
            <ion-buttons slot="start"><ion-button (click)="respondiendo.set(null)" aria-label="Cerrar"><ion-icon slot="icon-only" name="close-outline"></ion-icon></ion-button></ion-buttons>
            <ion-title>Enviar cotización</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="enviar()" [disabled]="!respuesta.trim() || enviando()">Enviar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <div class="campos">
            <p class="texto-tenue">“{{ respondiendo()?.mensaje }}”</p>
            <ion-input label="Monto total (MXN)" labelPlacement="floating" fill="outline" type="number" min="0" inputmode="decimal" [(ngModel)]="monto"></ion-input>
            <ion-textarea label="Tu respuesta" labelPlacement="floating" fill="outline" [autoGrow]="true" rows="5" [maxlength]="1000"
              [(ngModel)]="respuesta" helperText="Qué incluye, disponibilidad de la fecha, forma de pago..."></ion-textarea>
          </div>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styles: [`
    .filtros { display: flex; gap: 8px; margin-bottom: 10px; }
    .chip { border: 1px solid var(--ev-borde); background: var(--ev-superficie); color: var(--ev-texto); font: inherit; font-size: .82rem;
      font-weight: 600; padding: 6px 12px; border-radius: 999px; cursor: pointer; }
    .chip span { color: var(--ev-texto-tenue); margin-left: 4px; }
    .chip.activo { background: var(--ion-color-primary); border-color: var(--ion-color-primary); color: var(--ion-color-primary-contrast); }
    .chip.activo span { color: inherit; }
    .solicitud.nueva { border-left: 4px solid var(--ion-color-warning); }
    .solicitud header { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .datos { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 8px 0 0; font-size: .82rem; color: var(--ev-texto-tenue); }
    .datos span { display: inline-flex; align-items: center; gap: 4px; }
    .mensaje { font-style: italic; margin: 8px 0; }
    .respuesta { background: rgba(var(--ion-color-primary-rgb), .07); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; }
    .respuesta small { color: var(--ion-color-primary); font-weight: 700; }
    .respuesta p { margin: 4px 0; white-space: pre-line; }
    .contacto { font-size: .85rem; font-weight: 600; color: var(--ion-color-success); }
    .campos { display: flex; flex-direction: column; gap: 14px; max-width: 560px; margin: 0 auto; }
  `],
})
export class SolicitudesRecibidasComponent implements OnInit {
  private directorio = inject(DirectorioService);
  private ui = inject(UiService);
  private api = inject(ApiService);

  etiquetas = ETIQUETAS_DIRECTORIO;
  lista = signal<Solicitud[]>([]);
  cargando = signal(true);
  enviando = signal(false);
  soloPendientes = signal(true);
  respondiendo = signal<Solicitud | null>(null);
  respuesta = '';
  monto: number | string | null = null;

  pendientes = computed(() => this.lista().filter((s) => s.estado === 'enviada').length);
  visibles = computed(() => this.lista().filter((s) => !this.soloPendientes() || s.estado === 'enviada'));

  ngOnInit(): void {
    this.directorio.solicitudesRecibidas().subscribe({
      next: (l) => {
        this.lista.set(l);
        this.cargando.set(false);
        if (this.pendientes() === 0) this.soloPendientes.set(false);
      },
      error: (e) => { this.cargando.set(false); this.ui.error(e); },
    });
  }

  abrir(s: Solicitud): void {
    this.respuesta = s.respuesta ?? '';
    this.monto = s.monto_cotizado;
    this.respondiendo.set(s);
  }

  enviar(): void {
    const s = this.respondiendo();
    if (!s || !this.respuesta.trim()) return;
    this.enviando.set(true);
    const monto = this.monto !== null && this.monto !== '' ? Number(this.monto) : null;
    this.directorio.responder(s.id, this.respuesta.trim(), monto).subscribe({
      next: (l) => {
        this.enviando.set(false);
        this.lista.set(l);
        this.respondiendo.set(null);
        this.ui.toast('Cotización enviada al organizador');
        this.api.refrescarContador();
      },
      error: (e) => { this.enviando.set(false); this.ui.error(e); },
    });
  }
}
