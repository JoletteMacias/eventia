import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonSelect, IonSelectOption, IonSpinner,
  IonTextarea, IonTitle, IonToolbar, ModalController,
} from '@ionic/angular/standalone';
import { UbicacionPickerComponent } from '../ubicacion/ubicacion-picker.component';
import { MapaComponent } from '../mapa/mapa.component';
import { MapasService } from '../../core/mapas.service';
import { ApiService } from '../../core/api.service';
import { UiService } from '../../core/ui.service';
import { ETIQUETAS, EstadoEvento, Evento, TipoEvento, Ubicacion } from '../../core/models';

@Component({
  selector: 'app-evento-form',
  standalone: true,
  imports: [
    ReactiveFormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent,
    IonInput, IonTextarea, IonSelect, IonSelectOption, IonSpinner, MapaComponent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="cerrar()"><ion-icon slot="icon-only" name="close-outline"></ion-icon></ion-button>
        </ion-buttons>
        <ion-title>{{ evento ? 'Editar evento' : 'Nuevo evento' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button strong (click)="guardar()" [disabled]="guardando()">
            @if (guardando()) { <ion-spinner name="crescent"></ion-spinner> } @else { Guardar }
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <form class="campos" [formGroup]="form" (ngSubmit)="guardar()">
        <ion-input label="Nombre del evento" labelPlacement="floating" fill="outline" formControlName="nombre"
          errorText="El nombre es obligatorio"
          [class.ion-touched]="form.controls.nombre.touched" [class.ion-invalid]="form.controls.nombre.invalid">
        </ion-input>

        <div class="fila">
          <ion-select label="Tipo" labelPlacement="floating" fill="outline" formControlName="tipo" interface="popover">
            @for (t of tipos; track t[0]) { <ion-select-option [value]="t[0]">{{ t[1] }}</ion-select-option> }
          </ion-select>
          <ion-select label="Estado" labelPlacement="floating" fill="outline" formControlName="estado" interface="popover">
            @for (e of estados; track e[0]) { <ion-select-option [value]="e[0]">{{ e[1] }}</ion-select-option> }
          </ion-select>
        </div>

        <div class="fila">
          <ion-input label="Fecha" labelPlacement="stacked" fill="outline" type="date" formControlName="fecha"
            errorText="La fecha es obligatoria"
            [class.ion-touched]="form.controls.fecha.touched" [class.ion-invalid]="form.controls.fecha.invalid">
          </ion-input>
          <ion-input label="Hora" labelPlacement="stacked" fill="outline" type="time" formControlName="hora"></ion-input>
        </div>

        <div class="fila-mapa">
          <ion-input label="Lugar" labelPlacement="floating" fill="outline" formControlName="lugar"></ion-input>
          <ion-button fill="outline" (click)="elegirUbicacion()" aria-label="Elegir en el mapa">
            <ion-icon slot="icon-only" name="map-outline"></ion-icon>
          </ion-button>
        </div>
        @if (form.controls.lat.value !== null) {
          <app-mapa [lat]="form.controls.lat.value" [lng]="form.controls.lng.value" [lugar]="form.controls.lugar.value"
            [placeId]="form.controls.place_id.value" [alto]="150"></app-mapa>
          <ion-button size="small" fill="clear" color="medium" (click)="quitarUbicacion()">Quitar punto del mapa</ion-button>
        } @else if (mapas.disponible) {
          <small class="texto-tenue">Toca el ícono de mapa para buscar el salón o jardín: tus invitados lo verán en su invitación con el clima del día.</small>
        }

        <ion-input label="Presupuesto (MXN)" labelPlacement="floating" fill="outline" type="number" min="0" inputmode="decimal"
          formControlName="presupuesto" errorText="Escribe un monto válido"
          [class.ion-touched]="form.controls.presupuesto.touched" [class.ion-invalid]="form.controls.presupuesto.invalid">
        </ion-input>

        <ion-textarea label="Descripción" labelPlacement="floating" fill="outline" [autoGrow]="true" rows="3"
          formControlName="descripcion"></ion-textarea>

        <button type="submit" hidden></button>
      </form>
    </ion-content>
  `,
  styles: [`
    .campos { display: flex; flex-direction: column; gap: 14px; max-width: 560px; margin: 0 auto; }
    .fila { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .fila-mapa { display: flex; gap: 8px; align-items: center; }
    .fila-mapa ion-input { flex: 1; }
    .fila-mapa ion-button { margin: 0; height: 52px; }
  `],
})
export class EventoFormComponent implements OnInit {
  @Input() evento?: Evento;

  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private ui = inject(UiService);
  private modalCtrl = inject(ModalController);
  mapas = inject(MapasService);

  guardando = signal(false);
  tipos = Object.entries(ETIQUETAS.tipoEvento) as [TipoEvento, string][];
  estados = Object.entries(ETIQUETAS.estadoEvento) as [EstadoEvento, string][];

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    tipo: ['social' as TipoEvento],
    estado: ['planeacion' as EstadoEvento],
    fecha: ['', Validators.required],
    hora: [''],
    lugar: ['', [Validators.maxLength(200)]],
    lat: [null as number | null],
    lng: [null as number | null],
    place_id: [null as string | null],
    presupuesto: [0 as number | string, [Validators.min(0)]],
    descripcion: [''],
  });

  ngOnInit(): void {
    if (this.evento) {
      const e = this.evento;
      this.form.patchValue({
        nombre: e.nombre,
        tipo: e.tipo,
        estado: e.estado,
        fecha: e.fecha,
        hora: e.hora ? e.hora.substring(0, 5) : '',
        lugar: e.lugar ?? '',
        lat: e.lat ?? null,
        lng: e.lng ?? null,
        place_id: e.place_id ?? null,
        presupuesto: e.presupuesto,
        descripcion: e.descripcion ?? '',
      });
    }
  }

  /** OpenStreetMap + Geoapify: buscar el salón/jardín o tocar el mapa para marcar el lugar del evento */
  async elegirUbicacion(): Promise<void> {
    if (!this.mapas.disponible) {
      this.ui.toast('No se pudo abrir el mapa', 'medium');
      return;
    }
    const v = this.form.getRawValue();
    const m = await this.modalCtrl.create({
      component: UbicacionPickerComponent,
      componentProps: { inicial: { lugar: v.lugar, lat: v.lat, lng: v.lng, place_id: v.place_id }, titulo: 'Lugar del evento' },
    });
    await m.present();
    const { data, role } = await m.onDidDismiss<Ubicacion>();
    if (role === 'elegida' && data) {
      this.form.patchValue({ lugar: data.lugar.substring(0, 200), lat: data.lat, lng: data.lng, place_id: data.place_id ?? null });
    }
  }

  quitarUbicacion(): void {
    this.form.patchValue({ lat: null, lng: null, place_id: null });
  }

  cerrar(): void {
    this.modalCtrl.dismiss(null, 'cancel');
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos: Partial<Evento> = {
      ...v,
      presupuesto: Number(v.presupuesto) || 0,
      hora: v.hora || null,
      lugar: v.lugar || null,
      descripcion: v.descripcion || null,
    };
    this.guardando.set(true);
    const peticion = this.evento
      ? this.api.actualizarEvento(this.evento.id, datos)
      : this.api.crearEvento(datos);

    peticion.subscribe({
      next: (ev) => {
        this.guardando.set(false);
        if (ev.conflictos?.length) {
          this.ui.toast(`Guardado. Ojo: ese día también tienes "${ev.conflictos[0].nombre}"`, 'warning');
        } else {
          this.ui.toast(this.evento ? 'Evento actualizado' : 'Evento creado');
        }
        this.modalCtrl.dismiss(ev, 'guardado');
      },
      error: (e) => {
        this.guardando.set(false);
        this.ui.error(e);
      },
    });
  }
}
