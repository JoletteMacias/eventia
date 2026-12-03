import { Component, ElementRef, EventEmitter, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonModal, IonSelect, IonSelectOption, IonSpinner,
  IonTextarea, IonTitle, IonToggle, IonToolbar, ModalController,
} from '@ionic/angular/standalone';
import { DirectorioService } from '../../core/directorio.service';
import { MapasService } from '../../core/mapas.service';
import { UiService } from '../../core/ui.service';
import { CATEGORIAS, ETIQUETAS_DIRECTORIO, PerfilProveedor, ServicioProveedor, UnidadServicio, Ubicacion } from '../../core/models';
import { UbicacionPickerComponent } from '../../components/ubicacion/ubicacion-picker.component';

/** Perfil del negocio: datos, servicios con precios, fotos y publicación (historia 1) */
@Component({
  selector: 'app-perfil-negocio',
  standalone: true,
  imports: [
    CurrencyPipe, RouterLink, ReactiveFormsModule, IonInput, IonSelect, IonSelectOption, IonTextarea, IonButton, IonIcon,
    IonToggle, IonModal, IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonSpinner,
  ],
  template: `
    @if (cargando()) {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    } @else {
      @if (perfil(); as p) {
        <div class="tarjeta estado-perfil" [class.publicado]="p.publicado">
          <div>
            <strong>{{ p.publicado ? 'Tu perfil está publicado' : 'Tu perfil está oculto' }}</strong>
            <p class="texto-tenue">{{ p.publicado ? 'Los organizadores te encuentran en el directorio.' : 'Agrega al menos un servicio y publícalo para aparecer.' }}</p>
            @if (p.destacado) { <span class="estado ok">Destacado</span> }
            @else if (p.publicado) { <a class="enlace" (click)="irA.emit('plan')">Aparece primero con el plan de $250 al mes →</a> }
          </div>
          <ion-toggle [checked]="p.publicado" (ionChange)="publicar($event)" aria-label="Publicar perfil"></ion-toggle>
        </div>
        @if (p.publicado) {
          <ion-button fill="clear" size="small" [routerLink]="['/directorio', p.id]"><ion-icon slot="start" name="eye-outline"></ion-icon>Ver cómo me ven los organizadores</ion-button>
        }
      } @else {
        <div class="tarjeta bienvenida">
          <ion-icon name="storefront-outline"></ion-icon>
          <div><strong>Crea tu perfil de proveedor</strong><p class="texto-tenue">Con tus servicios, fotos y precios los organizadores de Aguascalientes podrán encontrarte y pedirte cotizaciones.</p></div>
        </div>
      }

      <p class="etiqueta-seccion">Datos del negocio</p>
      <form class="tarjeta campos" [formGroup]="form" (ngSubmit)="guardar()">
        <ion-input label="Nombre del negocio" labelPlacement="floating" fill="outline" formControlName="nombre_negocio" errorText="Obligatorio"
          [class.ion-touched]="form.controls.nombre_negocio.touched" [class.ion-invalid]="form.controls.nombre_negocio.invalid"></ion-input>
        <ion-select label="¿Qué servicio ofreces?" labelPlacement="floating" fill="outline" interface="popover" formControlName="categoria"
          [class.ion-touched]="form.controls.categoria.touched" [class.ion-invalid]="form.controls.categoria.invalid">
          @for (c of categorias; track c.valor) { <ion-select-option [value]="c.valor">{{ c.nombre }}</ion-select-option> }
        </ion-select>
        <ion-textarea label="Descripción" labelPlacement="floating" fill="outline" [autoGrow]="true" rows="3" [maxlength]="2000"
          formControlName="descripcion" helperText="Cuéntales qué te hace diferente, experiencia, zona de trabajo..."></ion-textarea>
        <div class="fila">
          <ion-input label="Teléfono" labelPlacement="floating" fill="outline" type="tel" formControlName="telefono"></ion-input>
          <ion-input label="WhatsApp" labelPlacement="floating" fill="outline" type="tel" formControlName="whatsapp"></ion-input>
        </div>
        <ion-input label="Correo de contacto" labelPlacement="floating" fill="outline" type="email" formControlName="email" errorText="Correo inválido"
          [class.ion-touched]="form.controls.email.touched" [class.ion-invalid]="form.controls.email.invalid"></ion-input>
        <ion-input label="Sitio web o Instagram (https://...)" labelPlacement="floating" fill="outline" type="url" formControlName="sitio_web"></ion-input>
        <div class="fila-mapa">
          <ion-input label="Dirección" labelPlacement="floating" fill="outline" formControlName="direccion"></ion-input>
          <ion-button fill="outline" (click)="elegirUbicacion()" aria-label="Elegir en el mapa"><ion-icon slot="icon-only" name="map-outline"></ion-icon></ion-button>
        </div>
        @if (form.controls.lat.value !== null) { <small class="texto-tenue">Ubicación marcada en el mapa ✓</small> }
        <ion-button type="submit" expand="block" [disabled]="guardando()">
          @if (guardando()) { <ion-spinner name="crescent"></ion-spinner> } @else { <ion-icon slot="start" name="save-outline"></ion-icon>{{ perfil() ? 'Guardar cambios' : 'Crear perfil' }} }
        </ion-button>
      </form>

      @if (perfil(); as p) {
        <p class="etiqueta-seccion">Logo del negocio</p>
        <div class="tarjeta logo-negocio">
          <div class="logo">
            @if (p.logo_url) { <img [src]="p.logo_url" alt="Logo de {{ p.nombre_negocio }}" /> }
            @else { <ion-icon name="storefront-outline"></ion-icon> }
          </div>
          <div class="logo-acciones">
            <p class="texto-tenue">Aparece en el directorio y en tu perfil. Se recorta cuadrado automáticamente (Cloudinary).</p>
            <div>
              <ion-button size="small" (click)="archivoLogo.click()" [disabled]="subiendoLogo()">
                @if (subiendoLogo()) { <ion-spinner name="crescent"></ion-spinner> } @else { <ion-icon slot="start" name="image-outline"></ion-icon>{{ p.logo_url ? 'Cambiar logo' : 'Subir logo' }} }
              </ion-button>
              @if (p.logo_url) { <ion-button size="small" fill="clear" color="danger" (click)="quitarLogo()">Quitar</ion-button> }
            </div>
          </div>
          <input #archivoLogo type="file" accept="image/jpeg,image/png,image/webp" hidden (change)="subirLogo($event)" />
        </div>

        <div class="barra-titulo">
          <p class="etiqueta-seccion">Servicios y precios</p>
          <ion-button size="small" (click)="abrirServicio()"><ion-icon slot="start" name="add-outline"></ion-icon>Servicio</ion-button>
        </div>
        <div class="tarjeta servicios">
          @for (s of p.servicios; track s.id) {
            <div class="servicio" (click)="abrirServicio(s)">
              <div><strong>{{ s.nombre }}</strong>@if (s.descripcion) { <p class="texto-tenue">{{ s.descripcion }}</p> }</div>
              <div class="precio"><strong>{{ s.precio | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong><small class="texto-tenue">{{ etiquetas.unidad[s.unidad] }}</small></div>
            </div>
          } @empty {
            <p class="texto-tenue">Agrega tus paquetes o servicios con su precio. Los organizadores filtran por precio.</p>
          }
        </div>

        <div class="barra-titulo">
          <p class="etiqueta-seccion">Fotos de tu trabajo ({{ p.fotos?.length ?? 0 }}/8)</p>
          <ion-button size="small" fill="outline" (click)="archivo.click()" [disabled]="subiendo() || (p.fotos?.length ?? 0) >= 8">
            <ion-icon slot="start" name="images-outline"></ion-icon>Subir
          </ion-button>
        </div>
        <div class="fotos">
          @for (f of p.fotos; track f.id; let i = $index) {
            <div class="foto">
              <img [src]="f.url" alt="Foto {{ i + 1 }}" />
              @if (i === 0) { <span class="portada">Portada</span> }
              <button class="quitar" (click)="eliminarFoto(f.id)" aria-label="Eliminar foto"><ion-icon name="close-outline"></ion-icon></button>
            </div>
          } @empty {
            <p class="texto-tenue">Sube fotos de eventos que hayas hecho. La primera será la portada en el directorio.</p>
          }
        </div>
        <input #archivo type="file" accept="image/jpeg,image/png,image/webp" hidden (change)="subirFoto($event)" />
      }
    }

    <ion-modal [isOpen]="modalServicio()" (didDismiss)="modalServicio.set(false)" class="modal-form">
      <ng-template>
        <ion-header>
          <ion-toolbar>
            <ion-buttons slot="start"><ion-button (click)="modalServicio.set(false)" aria-label="Cerrar"><ion-icon slot="icon-only" name="close-outline"></ion-icon></ion-button></ion-buttons>
            <ion-title>{{ servicioEditando() ? 'Editar servicio' : 'Nuevo servicio' }}</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="guardarServicio()">Guardar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <form class="campos-modal" [formGroup]="formServicio" (ngSubmit)="guardarServicio()">
            <ion-input label="Nombre (ej. Paquete boda completa)" labelPlacement="floating" fill="outline" formControlName="nombre" errorText="Obligatorio"
              [class.ion-touched]="formServicio.controls.nombre.touched" [class.ion-invalid]="formServicio.controls.nombre.invalid"></ion-input>
            <div class="fila">
              <ion-input label="Precio (MXN)" labelPlacement="floating" fill="outline" type="number" min="0" inputmode="decimal" formControlName="precio" errorText="Precio inválido"
                [class.ion-touched]="formServicio.controls.precio.touched" [class.ion-invalid]="formServicio.controls.precio.invalid"></ion-input>
              <ion-select label="Cobro" labelPlacement="floating" fill="outline" interface="popover" formControlName="unidad">
                @for (u of unidades; track u[0]) { <ion-select-option [value]="u[0]">{{ u[1] }}</ion-select-option> }
              </ion-select>
            </div>
            <ion-textarea label="Qué incluye" labelPlacement="floating" fill="outline" [autoGrow]="true" [maxlength]="500" formControlName="descripcion"></ion-textarea>
            @if (servicioEditando(); as s) {
              <ion-button fill="outline" color="danger" (click)="eliminarServicio(s)"><ion-icon slot="start" name="trash-outline"></ion-icon>Eliminar servicio</ion-button>
            }
            <button type="submit" hidden></button>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styles: [`
    .estado-perfil { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-left: 4px solid var(--ion-color-medium); }
    .estado-perfil.publicado { border-left-color: var(--ion-color-success); }
    .estado-perfil p { margin: 2px 0 6px; font-size: .85rem; }
    .enlace { color: var(--ion-color-primary); font-weight: 700; font-size: .85rem; cursor: pointer; }
    .bienvenida { display: flex; gap: 12px; align-items: flex-start; }
    .bienvenida > ion-icon { font-size: 34px; color: var(--ion-color-primary); flex: 0 0 auto; }
    .bienvenida p { margin: 4px 0 0; }
    .campos, .campos-modal { display: flex; flex-direction: column; gap: 14px; }
    .campos-modal { max-width: 560px; margin: 0 auto; }
    .fila { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .fila-mapa { display: flex; gap: 8px; align-items: center; }
    .fila-mapa ion-input { flex: 1; }
    .fila-mapa ion-button { margin: 0; height: 52px; }
    .logo-negocio { display: flex; gap: 14px; align-items: center; }
    .logo { width: 84px; height: 84px; flex: 0 0 auto; border-radius: 16px; overflow: hidden; border: 1px solid var(--ev-borde);
      display: grid; place-items: center; background: var(--ev-fondo); }
    .logo img { width: 100%; height: 100%; object-fit: cover; }
    .logo ion-icon { font-size: 34px; color: var(--ev-texto-tenue); }
    .logo-acciones p { margin: 0 0 6px; font-size: .85rem; }
    .logo-acciones ion-button { margin: 0 6px 0 0; }
    .barra-titulo { display: flex; justify-content: space-between; align-items: center; }
    .barra-titulo ion-button { margin: 0; }
    .servicios { padding: 4px 14px; }
    .servicio { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--ev-borde); cursor: pointer; }
    .servicio:last-child { border-bottom: 0; }
    .servicio p { margin: 2px 0 0; font-size: .85rem; }
    .precio { text-align: right; display: flex; flex-direction: column; flex: 0 0 auto; }
    .fotos { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 8px; margin-bottom: 30px; }
    .foto { position: relative; aspect-ratio: 1; border-radius: 12px; overflow: hidden; }
    .foto img { width: 100%; height: 100%; object-fit: cover; }
    .portada { position: absolute; left: 6px; bottom: 6px; background: rgba(0,0,0,.6); color: #fff; font-size: .65rem; padding: 2px 6px; border-radius: 6px; }
    .quitar { position: absolute; top: 4px; right: 4px; width: 26px; height: 26px; border-radius: 50%; border: 0;
      background: rgba(0,0,0,.6); color: #fff; display: grid; place-items: center; cursor: pointer; }
  `],
})
export class PerfilNegocioComponent implements OnInit {
  @Output() irA = new EventEmitter<'plan' | 'solicitudes'>();
  @ViewChild('archivo') archivoRef?: ElementRef<HTMLInputElement>;

  private directorio = inject(DirectorioService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);
  private modal = inject(ModalController);
  private mapas = inject(MapasService);

  categorias = CATEGORIAS;
  etiquetas = ETIQUETAS_DIRECTORIO;
  unidades = Object.entries(ETIQUETAS_DIRECTORIO.unidad) as [UnidadServicio, string][];

  perfil = signal<PerfilProveedor | null>(null);
  cargando = signal(true);
  guardando = signal(false);
  subiendo = signal(false);
  subiendoLogo = signal(false);
  modalServicio = signal(false);
  servicioEditando = signal<ServicioProveedor | null>(null);

  form = this.fb.group({
    nombre_negocio: ['', [Validators.required, Validators.maxLength(150)]],
    categoria: ['' as string, Validators.required],
    descripcion: [''],
    telefono: [''],
    whatsapp: [''],
    email: ['', Validators.email],
    sitio_web: [''],
    direccion: [''],
    lat: [null as number | null],
    lng: [null as number | null],
    place_id: [null as string | null],
  });

  formServicio = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    precio: [null as number | string | null, [Validators.required, Validators.min(0)]],
    unidad: ['evento' as UnidadServicio],
    descripcion: [''],
  });

  ngOnInit(): void {
    this.directorio.miPerfil().subscribe({
      next: (p) => { this.aplicar(p); this.cargando.set(false); },
      error: (e) => { this.cargando.set(false); this.ui.error(e); },
    });
  }

  private aplicar(p: PerfilProveedor | null): void {
    this.perfil.set(p);
    if (p) {
      this.form.patchValue({
        nombre_negocio: p.nombre_negocio, categoria: p.categoria, descripcion: p.descripcion ?? '', telefono: p.telefono ?? '',
        whatsapp: p.whatsapp ?? '', email: p.email ?? '', sitio_web: p.sitio_web ?? '', direccion: p.direccion ?? '', lat: p.lat, lng: p.lng,
        place_id: p.place_id ?? null,
      });
    }
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const datos = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : x])) as Partial<PerfilProveedor>;
    this.guardando.set(true);
    const nuevo = !this.perfil();
    this.directorio.guardarPerfil(datos).subscribe({
      next: (p) => {
        this.guardando.set(false);
        this.aplicar(p);
        this.ui.toast(nuevo ? 'Perfil creado. Ahora agrega tus servicios y fotos' : 'Perfil actualizado');
      },
      error: (e) => { this.guardando.set(false); this.ui.error(e); },
    });
  }

  publicar(ev: CustomEvent<{ checked: boolean }>): void {
    const valor = ev.detail.checked;
    if (this.perfil()?.publicado === valor) return;
    this.directorio.publicar(valor).subscribe({
      next: (p) => { this.aplicar(p); this.ui.toast(valor ? '¡Tu perfil ya aparece en el directorio!' : 'Tu perfil quedó oculto'); },
      error: (e) => {
        this.ui.error(e);
        (ev.target as HTMLIonToggleElement).checked = !valor; // regresa el switch a como estaba
      },
    });
  }

  async elegirUbicacion(): Promise<void> {
    if (!this.mapas.disponible) {
      this.ui.toast('No se pudo abrir el mapa', 'medium');
      return;
    }
    const v = this.form.getRawValue();
    const m = await this.modal.create({
      component: UbicacionPickerComponent,
      componentProps: { inicial: { lugar: v.direccion ?? '', lat: v.lat, lng: v.lng, place_id: v.place_id }, titulo: 'Ubicación del negocio' },
    });
    await m.present();
    const { data, role } = await m.onDidDismiss<Ubicacion>();
    if (role === 'elegida' && data) {
      this.form.patchValue({ direccion: data.lugar.substring(0, 200), lat: data.lat, lng: data.lng, place_id: data.place_id ?? null });
    }
  }

  // ---------- Servicios ----------
  abrirServicio(s?: ServicioProveedor): void {
    this.servicioEditando.set(s ?? null);
    this.formServicio.reset({ nombre: s?.nombre ?? '', precio: s?.precio ?? null, unidad: s?.unidad ?? 'evento', descripcion: s?.descripcion ?? '' });
    this.modalServicio.set(true);
  }

  guardarServicio(): void {
    if (this.formServicio.invalid) { this.formServicio.markAllAsTouched(); return; }
    const v = this.formServicio.getRawValue();
    const datos: Partial<ServicioProveedor> = {
      nombre: v.nombre ?? '', precio: Number(v.precio) || 0, unidad: v.unidad ?? 'evento', descripcion: v.descripcion || null,
    };
    const ed = this.servicioEditando();
    (ed ? this.directorio.actualizarServicio(ed.id, datos) : this.directorio.crearServicio(datos)).subscribe({
      next: (p) => { this.aplicar(p); this.modalServicio.set(false); this.ui.toast(ed ? 'Servicio actualizado' : 'Servicio agregado'); },
      error: (e) => this.ui.error(e),
    });
  }

  async eliminarServicio(s: ServicioProveedor): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar servicio', `¿Eliminar "${s.nombre}"?`))) return;
    this.directorio.eliminarServicio(s.id).subscribe({
      next: (p) => { this.aplicar(p); this.modalServicio.set(false); },
      error: (e) => this.ui.error(e),
    });
  }

  // ---------- Fotos ----------
  subirFoto(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    if (archivo.size > 5 * 1024 * 1024) { this.ui.toast('La foto supera 5 MB', 'warning'); return; }
    this.subiendo.set(true);
    this.directorio.subirFoto(archivo).subscribe({
      next: (p) => { this.subiendo.set(false); this.aplicar(p); this.ui.toast('Foto agregada'); },
      error: (e) => { this.subiendo.set(false); this.ui.error(e); },
    });
  }

  async eliminarFoto(id: number): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar foto', '¿Quitar esta foto de tu perfil?'))) return;
    this.directorio.eliminarFoto(id).subscribe({ next: (p) => this.aplicar(p), error: (e) => this.ui.error(e) });
  }

  // ---------- Logo (Cloudinary) ----------
  subirLogo(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    if (archivo.size > 5 * 1024 * 1024) { this.ui.toast('El logo supera 5 MB', 'warning'); return; }
    this.subiendoLogo.set(true);
    this.directorio.subirLogo(archivo).subscribe({
      next: (p) => { this.subiendoLogo.set(false); this.aplicar(p); this.ui.toast('Logo actualizado'); },
      error: (e) => { this.subiendoLogo.set(false); this.ui.error(e); },
    });
  }

  async quitarLogo(): Promise<void> {
    if (!(await this.ui.confirmar('Quitar logo', '¿Quitar el logo de tu negocio?', 'Quitar'))) return;
    this.directorio.eliminarLogo().subscribe({ next: (p) => this.aplicar(p), error: (e) => this.ui.error(e) });
  }
}
