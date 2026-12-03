import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput, IonSpinner, IonTextarea } from '@ionic/angular/standalone';
import { ApiService } from '../../core/api.service';
import { UiService } from '../../core/ui.service';
import { ETIQUETAS, InvitacionPublica } from '../../core/models';
import { MapaComponent } from '../../components/mapa/mapa.component';
import { ClimaComponent } from '../../components/clima/clima.component';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-invitacion',
  standalone: true,
  imports: [DatePipe, FormsModule, IonContent, IonButton, IonIcon, IonInput, IonTextarea, IonSpinner, MapaComponent, ClimaComponent],
  template: `
    <ion-content>
      <div class="fondo">
        @if (cargando()) {
          <div class="centro"><ion-spinner name="crescent"></ion-spinner></div>
        } @else if (noEncontrada()) {
          <div class="tarjeta-inv centro">
            <ion-icon name="alert-circle-outline" class="grande"></ion-icon>
            @if (vencida()) {
              <h2>Esta invitación ya venció</h2>
              <p class="texto-tenue">El enlace tenía vigencia hasta después del evento. Pide uno nuevo al organizador.</p>
            } @else {
              <h2>Invitación no encontrada</h2>
              <p class="texto-tenue">El enlace no es válido, fue reemplazado o el evento se eliminó.</p>
            }
          </div>
        } @else if (datos()) {
          @let d = datos()!;
          <article class="tarjeta-inv">
            @if (d.evento.imagen_url) {
              <img class="portada" [src]="d.evento.imagen_url" alt="" />
            }
            <header class="encabezado">
              <span class="tipo">{{ etiquetas.tipoEvento[d.evento.tipo] }}</span>
              <p class="saludo">{{ d.invitado.nombre }}, estás invitado a</p>
              <h1>{{ d.evento.nombre }}</h1>
              <p class="organiza">Organiza {{ d.evento.organizador }}</p>
            </header>

            <section class="detalles">
              <div class="dato">
                <ion-icon name="calendar-outline"></ion-icon>
                <div><strong>{{ d.evento.fecha | date: 'EEEE d \\'de\\' MMMM \\'de\\' y' }}</strong>
                  @if (d.evento.hora) { <span>{{ d.evento.hora.substring(0, 5) }} h</span> }</div>
              </div>
              <div class="dato">
                <ion-icon name="location-outline"></ion-icon>
                <div><strong>{{ d.evento.lugar || 'Lugar por confirmar' }}</strong></div>
              </div>
              @if (d.evento.lugar || d.evento.lat !== null) {
                <app-mapa [lat]="d.evento.lat" [lng]="d.evento.lng" [lugar]="d.evento.lugar" [placeId]="d.evento.place_id ?? null" [alto]="190"></app-mapa>
              }
              @if (d.clima?.disponible) {
                <h3 class="subtitulo">Clima esperado</h3>
                <app-clima [clima]="d.clima" [compacto]="true"></app-clima>
              }
              @if (d.evento.descripcion) { <p class="desc">{{ d.evento.descripcion }}</p> }
            </section>

            @if (d.evento.cronograma.length) {
              <section class="programa">
                <h3>Programa</h3>
                @for (a of d.evento.cronograma; track $index) {
                  <div class="item"><span>{{ a.hora_inicio.substring(0, 5) }}</span>{{ a.actividad }}</div>
                }
              </section>
            }

            <section class="respuesta">
              @if (d.evento.estado === 'cancelado') {
                <p class="aviso peligro">Este evento fue cancelado.</p>
              } @else if (d.invitado.estado !== 'pendiente' && !cambiando()) {
                <div class="confirmado" [class.no]="d.invitado.estado === 'rechazado'">
                  <ion-icon [name]="d.invitado.estado === 'confirmado' ? 'checkmark-circle' : 'close-circle-outline'"></ion-icon>
                  <h3>{{ d.invitado.estado === 'confirmado' ? '¡Asistencia confirmada!' : 'Respuesta registrada' }}</h3>
                  <p>
                    @if (d.invitado.estado === 'confirmado') {
                      Te esperamos{{ d.invitado.acompanantes > 0 ? ' con ' + d.invitado.acompanantes + ' acompañante' + (d.invitado.acompanantes > 1 ? 's' : '') : '' }}.
                    } @else { Lamentamos que no puedas acompañarnos. }
                  </p>
                  @if (d.evento.estado !== 'realizado') {
                    <ion-button fill="clear" size="small" (click)="cambiando.set(true)">Cambiar mi respuesta</ion-button>
                  }
                </div>
              } @else {
                <h3>¿Nos acompañas?</h3>
                <ion-input label="¿Cuántos acompañantes llevas?" labelPlacement="stacked" fill="outline" type="number" min="0" max="20"
                  [(ngModel)]="acompanantes"></ion-input>
                <ion-textarea label="Mensaje para el organizador (opcional)" labelPlacement="floating" fill="outline"
                  [autoGrow]="true" [(ngModel)]="mensaje" [maxlength]="500"></ion-textarea>
                <div class="botones">
                  <ion-button expand="block" (click)="responder(true)" [disabled]="enviando()">
                    <ion-icon slot="start" name="checkmark-circle-outline"></ion-icon>Sí asistiré
                  </ion-button>
                  <ion-button expand="block" fill="outline" color="medium" (click)="responder(false)" [disabled]="enviando()">
                    No podré ir
                  </ion-button>
                </div>
              }
            </section>
          </article>
          <p class="pie">Invitación creada con Eventia</p>
        }
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: radial-gradient(120% 50% at 50% 0%, rgba(201,165,78,.25) 0%, transparent 60%), linear-gradient(180deg, #0f0e0c 0%, #1c1a16 46%, var(--ev-fondo) 46.1%); }
    .fondo { min-height: 100%; padding: 32px 16px; }
    .centro { display: grid; place-items: center; text-align: center; min-height: 50vh; }
    .tarjeta-inv { max-width: 520px; margin: 0 auto; background: var(--ev-superficie); border-radius: 24px;
      overflow: hidden; box-shadow: 0 24px 50px rgba(15, 14, 12, .3); border: 1px solid rgba(201,165,78,.55); }
    .portada { display: block; width: 100%; max-height: 260px; object-fit: cover; }
    app-mapa { margin: 4px 0 14px; }
    app-clima { margin: 0 0 14px; }
    .subtitulo { margin: 4px 0 8px; font-family: var(--ev-fuente-titulo); font-size: 1.15rem; font-weight: 600; }
    .grande { font-size: 56px; color: var(--ion-color-danger); }
    .encabezado { padding: 32px 24px 24px; text-align: center; border-bottom: 1px solid rgba(201,165,78,.45); position: relative;
      background: linear-gradient(180deg, rgba(201,165,78,.08), transparent); }
    .encabezado::before { content: '✦'; display: block; color: var(--ion-color-primary); font-size: 1rem; margin-bottom: 10px; }
    .tipo { display: inline-block; font-size: .7rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
      color: var(--ev-oro-claro); background: var(--ev-negro); padding: 5px 12px; border-radius: 999px; letter-spacing: .16em; }
    .saludo { margin: 16px 0 6px; color: var(--ev-texto-tenue); font-style: italic; }
    h1 { margin: 0; font-size: 2.1rem; font-weight: 600; line-height: 1.15; }
    .organiza { margin: 10px 0 0; font-size: .72rem; letter-spacing: .16em; text-transform: uppercase; color: var(--ion-color-primary); font-weight: 600; }
    .detalles { padding: 20px 24px; }
    .dato { display: flex; gap: 12px; margin-bottom: 14px; }
    .dato ion-icon { font-size: 22px; color: var(--ion-color-primary); flex: 0 0 auto; margin-top: 2px; }
    .dato strong { display: block; }
    .dato span, .dato a { font-size: .85rem; color: var(--ev-texto-tenue); }
    .dato a { color: var(--ion-color-primary); font-weight: 600; }
    .desc { margin: 4px 0 0; color: var(--ev-texto-tenue); }
    .programa { padding: 0 24px 16px; }
    .programa h3, .respuesta h3 { margin: 0 0 10px; font-family: var(--ev-fuente-titulo); font-size: 1.2rem; font-weight: 600; }
    .programa .item { display: flex; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--ev-borde); font-size: .9rem; }
    .programa .item span { font-weight: 700; color: var(--ion-color-primary); min-width: 44px; }
    .respuesta { padding: 22px 24px 26px; background: var(--ev-fondo); border-top: 1px solid var(--ev-borde); display: flex; flex-direction: column; gap: 12px; }
    .botones { display: grid; gap: 4px; }
    .confirmado { text-align: center; }
    .confirmado ion-icon { font-size: 56px; color: var(--ion-color-primary); }
    .confirmado.no ion-icon { color: var(--ev-texto-tenue); }
    .confirmado h3 { margin: 6px 0 4px; }
    .confirmado p { margin: 0 0 8px; color: var(--ev-texto-tenue); }
    .aviso.peligro { color: var(--ion-color-danger); font-weight: 700; text-align: center; margin: 0; }
    .pie { text-align: center; font-size: .7rem; letter-spacing: .18em; text-transform: uppercase; color: var(--ev-texto-tenue); margin-top: 18px; }
  `],
})
export class InvitacionPage {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private ui = inject(UiService);

  etiquetas = ETIQUETAS;
  token = this.route.snapshot.paramMap.get('token') ?? '';

  datos = signal<InvitacionPublica | null>(null);
  cargando = signal(true);
  noEncontrada = signal(false);
  vencida = signal(false);
  enviando = signal(false);
  cambiando = signal(false);

  acompanantes: number | string = 0;
  mensaje = '';

  constructor() {
    this.api.invitacion(this.token).subscribe({
      next: (d) => {
        this.datos.set(d);
        this.acompanantes = d.invitado.acompanantes;
        this.mensaje = d.invitado.mensaje ?? '';
        this.cargando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.vencida.set(e.status === 410);
        this.noEncontrada.set(true);
        this.cargando.set(false);
      },
    });
  }

  responder(asistira: boolean): void {
    const acomp = Math.max(0, Math.min(20, Math.floor(Number(this.acompanantes) || 0)));
    this.enviando.set(true);
    this.api.responderInvitacion(this.token, { asistira, acompanantes: acomp, mensaje: this.mensaje.trim() }).subscribe({
      next: (d) => {
        this.datos.set(d);
        this.enviando.set(false);
        this.cambiando.set(false);
        this.ui.toast(asistira ? 'Gracias por confirmar' : 'Respuesta enviada');
      },
      error: (e) => {
        this.enviando.set(false);
        this.ui.error(e);
      },
    });
  }
}
