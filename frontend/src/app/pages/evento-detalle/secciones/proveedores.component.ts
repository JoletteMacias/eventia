import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonItemOption, IonItemOptions,
  IonItemSliding, IonLabel, IonList, IonModal, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';
import { UbicacionPickerComponent } from '../../../components/ubicacion/ubicacion-picker.component';
import { MapasService } from '../../../core/mapas.service';
import { urlComoLlegar } from '../../../core/utilidades';
import { ApiService } from '../../../core/api.service';
import { UiService } from '../../../core/ui.service';
import { ETIQUETAS, EstadoProveedor, Proveedor, Ubicacion } from '../../../core/models';

@Component({
  selector: 'app-proveedores',
  standalone: true,
  imports: [
    ReactiveFormsModule, CurrencyPipe, RouterLink, IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption, IonLabel,
    IonIcon, IonButton, IonButtons, IonModal, IonHeader, IonToolbar, IonTitle, IonContent, IonInput, IonSelect,
    IonSelectOption, IonTextarea,
  ],
  template: `
    <div class="barra-acciones">
      <h2 class="titulo">Proveedores</h2>
      <ion-button fill="outline" [routerLink]="['/directorio']" [queryParams]="{ evento: eventoId }">
        <ion-icon slot="start" name="storefront-outline"></ion-icon>Buscar
      </ion-button>
      <ion-button (click)="abrir()"><ion-icon slot="start" name="add-outline"></ion-icon>Manual</ion-button>
    </div>

    @if (lista().length) {
      <div class="tarjeta">
        <div class="fila">
          <div><small class="texto-tenue">Comprometido</small><br><strong class="monto">{{ totalContratado() | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong></div>
          <div><small class="texto-tenue">En cotización</small><br><strong class="monto">{{ totalCotizando() | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong></div>
        </div>
      </div>
    }

    @if (cargando()) {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    } @else if (lista().length === 0) {
      <div class="vacio">
        <ion-icon name="briefcase-outline"></ion-icon>
        <p>Busca proveedores en el directorio de Eventia y pide cotizaciones, o registra a los que ya conoces.</p>
      </div>
    } @else {
      <ion-list class="lista-limpia">
        @for (p of lista(); track p.id) {
          <ion-item-sliding>
            <ion-item class="item-tarjeta" lines="none" [button]="true" (click)="abrir(p)">
              <ion-label>
                <h3>{{ p.nombre }}@if (p.perfil_id) { <ion-icon name="storefront-outline" class="de-directorio" title="Contratado desde el directorio"></ion-icon> }</h3>
                <p>{{ p.servicio }}@if (p.contacto) { · {{ p.contacto }} }</p>
                @if (p.telefono || p.email) { <p>{{ p.telefono }} {{ p.email }}</p> }
                @if (p.direccion || p.lat !== null) {
                  <a class="comprobante" [href]="comoLlegar(p)" target="_blank" rel="noopener" (click)="$event.stopPropagation()">
                    <ion-icon name="navigate-outline"></ion-icon>{{ p.direccion || 'Cómo llegar' }}
                  </a>
                }
              </ion-label>
              <div slot="end" class="ion-text-end">
                <div class="monto">{{ p.costo | currency: 'MXN':'symbol-narrow':'1.0-0' }}</div>
                <span class="estado" [class.ok]="p.estado === 'contratado' || p.estado === 'pagado'" [class.alerta]="p.estado === 'cotizando'" [class.peligro]="p.estado === 'cancelado'">
                  {{ etiquetas.estadoProveedor[p.estado] }}
                </span>
              </div>
            </ion-item>
            <ion-item-options side="end">
              @if (p.telefono) {
                <ion-item-option color="success" (click)="llamar(p)"><ion-icon slot="icon-only" name="call-outline"></ion-icon></ion-item-option>
              }
              <ion-item-option color="danger" (click)="eliminar(p)"><ion-icon slot="icon-only" name="trash-outline"></ion-icon></ion-item-option>
            </ion-item-options>
          </ion-item-sliding>
        }
      </ion-list>
    }

    <ion-modal [isOpen]="modalAbierto()" (didDismiss)="modalAbierto.set(false)" class="modal-form">
      <ng-template>
        <ion-header>
          <ion-toolbar>
            <ion-buttons slot="start"><ion-button (click)="modalAbierto.set(false)"><ion-icon slot="icon-only" name="close-outline"></ion-icon></ion-button></ion-buttons>
            <ion-title>{{ editando() ? 'Editar proveedor' : 'Nuevo proveedor' }}</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="guardar()" [disabled]="guardando()">Guardar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <form class="campos" [formGroup]="form" (ngSubmit)="guardar()">
            <ion-input label="Nombre o empresa" labelPlacement="floating" fill="outline" formControlName="nombre" errorText="Obligatorio"
              [class.ion-touched]="form.controls.nombre.touched" [class.ion-invalid]="form.controls.nombre.invalid"></ion-input>
            <ion-input label="Servicio (Comida, Música, Decoración...)" labelPlacement="floating" fill="outline" formControlName="servicio" errorText="Obligatorio"
              [class.ion-touched]="form.controls.servicio.touched" [class.ion-invalid]="form.controls.servicio.invalid"></ion-input>
            <ion-input label="Persona de contacto" labelPlacement="floating" fill="outline" formControlName="contacto"></ion-input>
            <div class="fila">
              <ion-input label="Teléfono" labelPlacement="floating" fill="outline" type="tel" formControlName="telefono"></ion-input>
              <ion-input label="Correo" labelPlacement="floating" fill="outline" type="email" formControlName="email" errorText="Correo inválido"
                [class.ion-touched]="form.controls.email.touched" [class.ion-invalid]="form.controls.email.invalid"></ion-input>
            </div>
 
            <div class="fila-mapa">
              <ion-input label="Dirección" labelPlacement="floating" fill="outline" formControlName="direccion"></ion-input>
              <ion-button fill="outline" (click)="elegirUbicacion()" aria-label="Elegir en el mapa"><ion-icon slot="icon-only" name="map-outline"></ion-icon></ion-button>
            </div>
            @if (form.controls.lat.value !== null) {
              <small class="texto-tenue">Ubicación marcada en el mapa ✓</small>
            }
            <div class="fila">
              <ion-input label="Costo (MXN)" labelPlacement="floating" fill="outline" type="number" min="0" inputmode="decimal" formControlName="costo"></ion-input>
              <ion-select label="Estado" labelPlacement="floating" fill="outline" formControlName="estado" interface="popover">
                @for (e of estados; track e[0]) { <ion-select-option [value]="e[0]">{{ e[1] }}</ion-select-option> }
              </ion-select>
            </div>
            <ion-textarea label="Notas" labelPlacement="floating" fill="outline" [autoGrow]="true" formControlName="notas"></ion-textarea>
            @if (editando()) {
              <ion-button fill="outline" color="danger" (click)="eliminar(editando()!)"><ion-icon slot="start" name="trash-outline"></ion-icon>Eliminar proveedor</ion-button>
            }
            <button type="submit" hidden></button>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styleUrls: ['./secciones.scss'],
  styles: [`
    .de-directorio { font-size: 14px; color: var(--ion-color-primary); vertical-align: -2px; margin-left: 4px; }
    .fila-mapa { display: flex; gap: 8px; align-items: center; }
    .fila-mapa ion-input { flex: 1; }
    .fila-mapa ion-button { margin: 0; height: 52px; }
  `],
})
export class ProveedoresComponent implements OnInit {
  @Input({ required: true }) eventoId!: number;
  @Output() cambio = new EventEmitter<void>();

  private api = inject(ApiService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);
  private modal = inject(ModalController);
  mapas = inject(MapasService);

  etiquetas = ETIQUETAS;
  estados = Object.entries(ETIQUETAS.estadoProveedor) as [EstadoProveedor, string][];

  lista = signal<Proveedor[]>([]);
  cargando = signal(true);
  modalAbierto = signal(false);
  editando = signal<Proveedor | null>(null);
  guardando = signal(false);

  totalContratado = computed(() => this.lista().filter((p) => p.estado === 'contratado' || p.estado === 'pagado').reduce((s, p) => s + p.costo, 0));
  totalCotizando = computed(() => this.lista().filter((p) => p.estado === 'cotizando').reduce((s, p) => s + p.costo, 0));

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    servicio: ['', [Validators.required, Validators.maxLength(100)]],
    contacto: [''],
    telefono: [''],
    email: ['', [Validators.email]],
    direccion: ['', [Validators.maxLength(200)]],
    lat: [null as number | null],
    lng: [null as number | null],
    costo: [0 as number | string, [Validators.min(0)]],
    estado: ['cotizando' as EstadoProveedor],
    notas: [''],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.api.listar<Proveedor>('proveedores', this.eventoId).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.cargando.set(false); this.ui.error(e); },
    });
  }

  abrir(p?: Proveedor): void {
    this.editando.set(p ?? null);
    this.form.reset({
      nombre: p?.nombre ?? '',
      servicio: p?.servicio ?? '',
      contacto: p?.contacto ?? '',
      telefono: p?.telefono ?? '',
      email: p?.email ?? '',
      direccion: p?.direccion ?? '',
      lat: p?.lat ?? null,
      lng: p?.lng ?? null,
      costo: p?.costo ?? 0,
      estado: p?.estado ?? 'cotizando',
      notas: p?.notas ?? '',
    });
    this.modalAbierto.set(true);
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const datos: Partial<Proveedor> = { ...v, costo: Number(v.costo) || 0 };
    const ed = this.editando();
    this.guardando.set(true);
    const req = ed ? this.api.actualizar<Proveedor>('proveedores', ed.id, datos) : this.api.crear<Proveedor>('proveedores', this.eventoId, datos);
    req.subscribe({
      next: () => {
        this.guardando.set(false);
        this.modalAbierto.set(false);
        this.ui.toast(ed ? 'Proveedor actualizado' : 'Proveedor agregado');
        this.cargar();
        this.cambio.emit();
      },
      error: (e) => { this.guardando.set(false); this.ui.error(e); },
    });
  }

  comoLlegar(p: Proveedor): string {
    return urlComoLlegar(p.direccion, p.lat, p.lng);
  }

  /** Abre el mapa (OpenStreetMap) para marcar la ubicación del proveedor */
  async elegirUbicacion(): Promise<void> {
    if (!this.mapas.disponible) {
      this.ui.toast('No se pudo abrir el mapa', 'medium');
      return;
    }
    const v = this.form.getRawValue();
    const m = await this.modal.create({
      component: UbicacionPickerComponent,
      componentProps: { inicial: { lugar: v.direccion, lat: v.lat, lng: v.lng }, titulo: 'Ubicación del proveedor' },
    });
    await m.present();
    const { data, role } = await m.onDidDismiss<Ubicacion>();
    if (role === 'elegida' && data) {
      this.form.patchValue({ direccion: data.lugar.substring(0, 200), lat: data.lat, lng: data.lng });
    }
  }

  llamar(p: Proveedor): void {
    window.location.href = `tel:${p.telefono}`;
  }

  async eliminar(p: Proveedor): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar proveedor', `¿Eliminar a ${p.nombre}? Sus gastos quedarán sin proveedor asignado.`))) return;
    this.api.eliminar('proveedores', p.id).subscribe({
      next: () => { this.modalAbierto.set(false); this.ui.toast('Proveedor eliminado'); this.cargar(); this.cambio.emit(); },
      error: (e) => this.ui.error(e),
    });
  }
}
