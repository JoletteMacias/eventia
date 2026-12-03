import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonBackButton, IonBadge, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonInput, IonModal,
  IonSelect, IonSelectOption, IonSkeletonText, IonTextarea, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { DirectorioService } from '../../core/directorio.service';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { UiService } from '../../core/ui.service';
import { ETIQUETAS_DIRECTORIO, Evento, PerfilProveedor } from '../../core/models';
import { telefonoWhatsapp } from '../../core/utilidades';
import { EstrellasComponent } from '../../components/estrellas/estrellas.component';
import { MapaComponent } from '../../components/mapa/mapa.component';

/** Perfil público del proveedor: servicios, fotos, precios y reseñas (historia 4) y pedir cotización (historia 5) */
@Component({
  selector: 'app-perfil-proveedor',
  standalone: true,
  imports: [
    CurrencyPipe, DatePipe, FormsModule, ReactiveFormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton,
    IonTitle, IonContent, IonButton, IonIcon, IonSkeletonText, IonModal, IonInput, IonTextarea, IonSelect, IonSelectOption,
    IonFooter, IonBadge, EstrellasComponent, MapaComponent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/directorio" text=""></ion-back-button></ion-buttons>
        <ion-title>{{ perfil()?.nombre_negocio ?? 'Proveedor' }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (!perfil()) {
        <div class="contenedor ion-padding">
          <div class="tarjeta"><ion-skeleton-text [animated]="true" style="width: 60%; height: 22px"></ion-skeleton-text>
            <ion-skeleton-text [animated]="true" style="width: 40%"></ion-skeleton-text></div>
        </div>
      } @else {
        @let p = perfil()!;
        @if (p.fotos?.length) {
          <div class="galeria">
            @for (f of p.fotos; track f.id) { <img [src]="f.url" alt="Trabajo de {{ p.nombre_negocio }}" loading="lazy" /> }
          </div>
        }
        <div class="contenedor ion-padding">
          <section class="cabecera">
            <div class="chips">
              <span class="estado info">{{ p.categoria_nombre }}</span>
              @if (p.destacado) { <ion-badge class="badge-destacado"><ion-icon name="ribbon-outline"></ion-icon>Destacado</ion-badge> }
            </div>
            <div class="titulo-logo">
              @if (p.logo_url) { <img class="logo" [src]="p.logo_url" alt="Logo de {{ p.nombre_negocio }}" /> }
              <h1>{{ p.nombre_negocio }}</h1>
            </div>
            @if (p.num_resenas > 0) {
              <app-estrellas [valor]="p.promedio" [total]="p.num_resenas" [mostrarNumero]="true"></app-estrellas>
            } @else { <small class="texto-tenue">Sin reseñas aún</small> }
            @if (p.precio_desde !== null) {
              <p class="rango">
                {{ p.precio_desde | currency: 'MXN':'symbol-narrow':'1.0-0' }}@if (p.precio_hasta && p.precio_hasta !== p.precio_desde) { – {{ p.precio_hasta | currency: 'MXN':'symbol-narrow':'1.0-0' }} }
              </p>
            }
            @if (p.descripcion) { <p class="desc">{{ p.descripcion }}</p> }

            <div class="contacto">
              @if (p.telefono) { <ion-button size="small" fill="outline" [href]="'tel:' + p.telefono"><ion-icon slot="start" name="call-outline"></ion-icon>Llamar</ion-button> }
              @if (p.whatsapp) { <ion-button size="small" fill="outline" color="success" [href]="whatsapp(p.whatsapp)" target="_blank" rel="noopener"><ion-icon slot="start" name="logo-whatsapp"></ion-icon>WhatsApp</ion-button> }
              @if (p.sitio_web) { <ion-button size="small" fill="outline" [href]="p.sitio_web" target="_blank" rel="noopener"><ion-icon slot="start" name="globe-outline"></ion-icon>Sitio web</ion-button> }
            </div>
          </section>

          <p class="etiqueta-seccion">Servicios y precios</p>
          <div class="tarjeta servicios">
            @for (s of p.servicios; track s.id) {
              <div class="servicio">
                <div>
                  <strong>{{ s.nombre }}</strong>
                  @if (s.descripcion) { <p class="texto-tenue">{{ s.descripcion }}</p> }
                </div>
                <div class="precio-serv">
                  <strong>{{ s.precio | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong>
                  <small class="texto-tenue">{{ etiquetas.unidad[s.unidad] }}</small>
                </div>
              </div>
            }
          </div>

          @if (p.direccion || p.lat !== null) {
            <p class="etiqueta-seccion">Ubicación</p>
            <div class="tarjeta">
              @if (p.direccion) { <p class="dir">{{ p.direccion }}</p> }
              <app-mapa [lat]="p.lat" [lng]="p.lng" [lugar]="p.direccion" [placeId]="p.place_id ?? null" [alto]="170"></app-mapa>
            </div>
          }

          <p class="etiqueta-seccion">Reseñas ({{ p.num_resenas }})</p>
          @if (p.puede_resenar && esOrganizador) {
            <div class="tarjeta resenar">
              <strong>{{ p.mi_resena ? 'Tu calificación' : '¿Cómo te fue con este proveedor?' }}</strong>
              <app-estrellas [valor]="miCalificacion" [editable]="true" (cambio)="miCalificacion = $event"></app-estrellas>
              <ion-textarea fill="outline" placeholder="Cuenta tu experiencia (opcional)" [autoGrow]="true" [maxlength]="500" [(ngModel)]="miComentario"></ion-textarea>
              <ion-button size="small" (click)="enviarResena()" [disabled]="!miCalificacion">Publicar reseña</ion-button>
            </div>
          }
          @for (r of p.resenas; track r.id) {
            <div class="tarjeta resena">
              <div class="resena-cab"><strong>{{ r.autor }}</strong><app-estrellas [valor]="r.calificacion"></app-estrellas></div>
              @if (r.comentario) { <p>{{ r.comentario }}</p> }
              <small class="texto-tenue">{{ r.creado_en.replace(' ', 'T') | date: 'd MMM y' }}</small>
            </div>
          } @empty {
            <p class="texto-tenue">Todavía nadie califica a este proveedor. Las reseñas solo las pueden dejar organizadores que le pidieron cotización.</p>
          }
        </div>
      }
    </ion-content>

    @if (perfil() && esOrganizador) {
      <ion-footer>
        <ion-toolbar>
          <div class="pie">
            <div>
              <small class="texto-tenue">Desde</small>
              <strong>{{ (perfil()!.precio_desde ?? 0) | currency: 'MXN':'symbol-narrow':'1.0-0' }}@if (perfil()!.unidad_desde && perfil()!.unidad_desde !== 'evento') { <small class="texto-tenue"> {{ etiquetas.unidad[perfil()!.unidad_desde!] }}</small> }</strong>
            </div>
            <ion-button (click)="abrirCotizacion()"><ion-icon slot="start" name="chatbubbles-outline"></ion-icon>Pedir cotización</ion-button>
          </div>
        </ion-toolbar>
      </ion-footer>
    }

    <ion-modal [isOpen]="modal()" (didDismiss)="modal.set(false)" class="modal-form">
      <ng-template>
        <ion-header>
          <ion-toolbar>
            <ion-buttons slot="start"><ion-button (click)="modal.set(false)" aria-label="Cerrar"><ion-icon slot="icon-only" name="close-outline"></ion-icon></ion-button></ion-buttons>
            <ion-title>Pedir cotización</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="enviarCotizacion()" [disabled]="enviando()">Enviar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <form class="campos" [formGroup]="form" (ngSubmit)="enviarCotizacion()">
            <p class="texto-tenue">{{ perfil()?.nombre_negocio }} recibirá tu solicitud y te responderá aquí mismo, sin perder mensajes en otros chats.</p>
            <ion-select label="¿Para qué evento?" labelPlacement="floating" fill="outline" interface="popover" formControlName="evento_id">
              <ion-select-option [value]="null">Sin evento por ahora</ion-select-option>
              @for (e of eventos(); track e.id) { <ion-select-option [value]="e.id">{{ e.nombre }} ({{ e.fecha | date: 'd MMM' }})</ion-select-option> }
            </ion-select>
            @if (!form.controls.evento_id.value) {
              <ion-input label="Fecha del evento" labelPlacement="stacked" fill="outline" type="date" formControlName="fecha_evento"></ion-input>
            }
            <div class="fila">
              <ion-input label="Invitados aprox." labelPlacement="floating" fill="outline" type="number" min="0" formControlName="invitados_aprox"></ion-input>
              <ion-input label="Presupuesto (MXN)" labelPlacement="floating" fill="outline" type="number" min="0" formControlName="presupuesto_aprox"></ion-input>
            </div>
            <ion-textarea label="¿Qué necesitas?" labelPlacement="floating" fill="outline" [autoGrow]="true" rows="4" [maxlength]="1000"
              formControlName="mensaje" errorText="Cuéntale al proveedor qué necesitas"
              [class.ion-touched]="form.controls.mensaje.touched" [class.ion-invalid]="form.controls.mensaje.invalid"></ion-textarea>
            <button type="submit" hidden></button>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styles: [`
    .galeria { display: flex; gap: 6px; overflow-x: auto; scroll-snap-type: x mandatory; background: #000; }
    .galeria img { height: 230px; width: auto; max-width: 92vw; object-fit: cover; scroll-snap-align: start; flex: 0 0 auto; }
    .cabecera h1 { margin: 8px 0 4px; font-size: 1.6rem; font-weight: 800; letter-spacing: -0.02em; }
    .titulo-logo { display: flex; align-items: center; gap: 12px; }
    .titulo-logo .logo { width: 56px; height: 56px; border-radius: 14px; object-fit: cover; border: 1px solid var(--ev-borde); flex: 0 0 auto; }
    .chips { display: flex; gap: 6px; align-items: center; }
    .badge-destacado { --background: #f5a524; --color: #fff; display: inline-flex; gap: 4px; align-items: center; padding: 4px 8px; border-radius: 999px; }
    .rango { margin: 8px 0 0; font-size: 1.15rem; font-weight: 800; color: var(--ion-color-primary); }
    .desc { color: var(--ev-texto-tenue); white-space: pre-line; }
    .contacto { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 4px; }
    .contacto ion-button { margin: 0; --border-radius: 10px; }
    .servicios { padding: 4px 14px; }
    .servicio { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--ev-borde); }
    .servicio:last-child { border-bottom: 0; }
    .servicio p { margin: 2px 0 0; font-size: .85rem; }
    .precio-serv { text-align: right; display: flex; flex-direction: column; flex: 0 0 auto; }
    .dir { margin: 0 0 8px; }
    .resenar { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
    .resenar ion-textarea { width: 100%; }
    .resena p { margin: 6px 0; }
    .resena-cab { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .pie { display: flex; align-items: center; justify-content: space-between; padding: 6px 14px; max-width: 900px; margin: 0 auto; }
    .pie div { display: flex; flex-direction: column; }
    .pie strong { font-size: 1.1rem; }
    .campos { display: flex; flex-direction: column; gap: 14px; max-width: 560px; margin: 0 auto; }
    .campos p { margin: 0; }
    .fila { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  `],
})
export class PerfilProveedorPage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private directorio = inject(DirectorioService);
  private api = inject(ApiService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);

  etiquetas = ETIQUETAS_DIRECTORIO;
  id = Number(this.route.snapshot.paramMap.get('id'));
  eventoInicial = Number(this.route.snapshot.queryParamMap.get('evento')) || null;
  esOrganizador = this.auth.usuario()?.rol !== 'proveedor';

  perfil = signal<PerfilProveedor | null>(null);
  eventos = signal<Evento[]>([]);
  modal = signal(false);
  enviando = signal(false);
  miCalificacion: number | null = null;
  miComentario = '';

  form = this.fb.group({
    evento_id: [null as number | null],
    fecha_evento: [''],
    invitados_aprox: [null as number | string | null],
    presupuesto_aprox: [null as number | string | null],
    mensaje: ['', [Validators.required, Validators.maxLength(1000)]],
  });

  ionViewWillEnter(): void {
    this.directorio.perfil(this.id).subscribe({
      next: (p) => {
        this.perfil.set(p);
        this.miCalificacion = p.mi_resena?.calificacion ?? null;
        this.miComentario = p.mi_resena?.comentario ?? '';
      },
      error: (e) => { this.ui.error(e); this.router.navigateByUrl('/directorio', { replaceUrl: true }); },
    });
    if (this.esOrganizador) {
      this.api.eventos().subscribe({
        next: (l) => this.eventos.set(l.filter((e) => e.estado !== 'cancelado' && e.estado !== 'realizado')),
        error: () => {},
      });
    }
  }

  whatsapp(tel: string): string {
    const texto = encodeURIComponent(`Hola, vi su perfil en Eventia y me gustaría una cotización.`);
    return `https://wa.me/${telefonoWhatsapp(tel)}?text=${texto}`;
  }

  abrirCotizacion(): void {
    this.form.reset({ evento_id: this.eventoInicial, fecha_evento: '', invitados_aprox: null, presupuesto_aprox: null, mensaje: '' });
    this.modal.set(true);
  }

  enviarCotizacion(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    this.enviando.set(true);
    this.directorio.pedirCotizacion(this.id, {
      mensaje: v.mensaje ?? '',
      evento_id: v.evento_id || null,
      fecha_evento: v.evento_id ? null : (v.fecha_evento || null),
      invitados_aprox: v.invitados_aprox !== null && v.invitados_aprox !== '' ? Number(v.invitados_aprox) : null,
      presupuesto_aprox: v.presupuesto_aprox !== null && v.presupuesto_aprox !== '' ? Number(v.presupuesto_aprox) : null,
    }).subscribe({
      next: () => {
        this.enviando.set(false);
        this.modal.set(false);
        this.ui.toast('Solicitud enviada. Te avisaremos cuando responda.');
      },
      error: (e) => { this.enviando.set(false); this.ui.error(e); },
    });
  }

  enviarResena(): void {
    if (!this.miCalificacion) return;
    this.directorio.resenar(this.id, this.miCalificacion, this.miComentario.trim()).subscribe({
      next: (p) => { this.perfil.set(p); this.ui.toast('Gracias por tu reseña'); },
      error: (e) => this.ui.error(e),
    });
  }
}
