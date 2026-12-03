import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonModal, IonTextarea, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { ApiService } from '../../../core/api.service';
import { UiService } from '../../../core/ui.service';
import { Actividad, EnlacesCalendario } from '../../../core/models';

@Component({
  selector: 'app-cronograma',
  standalone: true,
  imports: [
    ReactiveFormsModule, DatePipe, IonButton, IonButtons, IonIcon, IonModal, IonHeader, IonToolbar, IonTitle, IonContent,
    IonInput, IonTextarea,
  ],
  template: `
    <div class="barra-acciones">
      <h2 class="titulo">Cronograma · {{ fecha | date: 'd MMM y' }}</h2>
      <ion-button (click)="abrir()"><ion-icon slot="start" name="add-outline"></ion-icon>Actividad</ion-button>
    </div>

    @if (enlaces(); as en) {
      <div class="calendario-acciones">
        <ion-button size="small" fill="outline" [href]="en.evento" target="_blank" rel="noopener">
          <ion-icon slot="start" name="calendar-outline"></ion-icon>Evento a Google Calendar
        </ion-button>
        @if (lista().length) {
          <ion-button size="small" fill="outline" (click)="descargarIcs()">
            <ion-icon slot="start" name="download-outline"></ion-icon>Cronograma (.ics)
          </ion-button>
        }
      </div>
    }

    @if (totalConflictos() > 0) {
      <div class="tarjeta aviso-conflicto">
        <ion-icon name="warning-outline"></ion-icon>
        <span>Hay {{ totalConflictos() }} actividades con horarios empalmados. Revisa las marcadas en rojo.</span>
      </div>
    }

    @if (cargando()) {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    } @else if (lista().length === 0) {
      <div class="vacio">
        <ion-icon name="time-outline"></ion-icon>
        <p>Arma el programa del día: recepción, ceremonia, comida, baile...</p>
      </div>
    } @else {
      <div class="linea-tiempo">
        @for (a of lista(); track a.id) {
          <div class="tarjeta hito" [class.conflicto]="a.conflictos.length">
            <span class="hora">{{ a.hora_inicio.substring(0, 5) }}@if (a.hora_fin) { – {{ a.hora_fin.substring(0, 5) }} }</span>
            <h3>{{ a.actividad }}</h3>
            @if (a.conflictos.length) {
              <span class="etiqueta-conflicto"><ion-icon name="warning-outline"></ion-icon>Se empalma con {{ nombres(a.conflictos) }}</span>
            }
            @if (a.descripcion) { <p class="texto-tenue">{{ a.descripcion }}</p> }
            @if (a.responsable) { <p class="texto-tenue">Responsable: {{ a.responsable }}</p> }
            <div class="acciones">
              @if (urlActividad(a.id); as url) {
                <ion-button size="small" fill="clear" [href]="url" target="_blank" rel="noopener"><ion-icon slot="start" name="calendar-outline"></ion-icon>Calendario</ion-button>
              }
              <ion-button size="small" fill="clear" (click)="abrir(a)"><ion-icon slot="start" name="create-outline"></ion-icon>Editar</ion-button>
              <ion-button size="small" fill="clear" color="danger" (click)="eliminar(a)"><ion-icon slot="start" name="trash-outline"></ion-icon>Eliminar</ion-button>
            </div>
          </div>
        }
      </div>
    }

    <ion-modal [isOpen]="modalAbierto()" (didDismiss)="modalAbierto.set(false)" class="modal-form">
      <ng-template>
        <ion-header>
          <ion-toolbar>
            <ion-buttons slot="start"><ion-button (click)="modalAbierto.set(false)"><ion-icon slot="icon-only" name="close-outline"></ion-icon></ion-button></ion-buttons>
            <ion-title>{{ editando() ? 'Editar actividad' : 'Nueva actividad' }}</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="guardar()" [disabled]="guardando()">Guardar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <form class="campos" [formGroup]="form" (ngSubmit)="guardar()">
            <ion-input label="Actividad" labelPlacement="floating" fill="outline" formControlName="actividad" errorText="Obligatorio"
              [class.ion-touched]="form.controls.actividad.touched" [class.ion-invalid]="form.controls.actividad.invalid"></ion-input>
            <div class="fila">
              <ion-input label="Inicio" labelPlacement="stacked" fill="outline" type="time" formControlName="hora_inicio" errorText="Obligatoria"
                [class.ion-touched]="form.controls.hora_inicio.touched" [class.ion-invalid]="form.controls.hora_inicio.invalid"></ion-input>
              <ion-input label="Fin" labelPlacement="stacked" fill="outline" type="time" formControlName="hora_fin"></ion-input>
            </div>
            <ion-input label="Responsable" labelPlacement="floating" fill="outline" formControlName="responsable"></ion-input>
            <ion-textarea label="Descripción" labelPlacement="floating" fill="outline" [autoGrow]="true" formControlName="descripcion"></ion-textarea>
            <button type="submit" hidden></button>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styleUrls: ['./secciones.scss'],
  styles: [`
    .calendario-acciones { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
    .calendario-acciones ion-button { margin: 0; --border-radius: 10px; }
    .aviso-conflicto { display: flex; gap: 10px; align-items: center; color: var(--ion-color-danger); font-weight: 600; font-size: .9rem; }
    .aviso-conflicto ion-icon { font-size: 22px; flex: 0 0 auto; }
  `],
})
export class CronogramaComponent implements OnInit {
  @Input({ required: true }) eventoId!: number;
  @Input() fecha = '';

  private api = inject(ApiService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);

  lista = signal<Actividad[]>([]);
  enlaces = signal<EnlacesCalendario | null>(null);
  cargando = signal(true);
  modalAbierto = signal(false);
  editando = signal<Actividad | null>(null);
  guardando = signal(false);

  form = this.fb.nonNullable.group({
    actividad: ['', [Validators.required, Validators.maxLength(150)]],
    hora_inicio: ['', Validators.required],
    hora_fin: [''],
    responsable: [''],
    descripcion: [''],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.api.listar<Actividad>('cronograma', this.eventoId).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.cargando.set(false); this.ui.error(e); },
    });
    this.api.calendario(this.eventoId).subscribe({ next: (c) => this.enlaces.set(c), error: () => {} });
  }

  totalConflictos(): number {
    return this.lista().filter((a) => a.conflictos?.length).length;
  }

  nombres(ids: number[]): string {
    return this.lista().filter((a) => ids.includes(a.id)).map((a) => `"${a.actividad}"`).join(', ');
  }

  urlActividad(id: number): string | null {
    return this.enlaces()?.actividades.find((x) => x.id === id)?.url ?? null;
  }

  /** Descarga el cronograma como .ics para importarlo en Google Calendar (Configuración > Importar) */
  descargarIcs(): void {
    this.api.descargarIcs(this.eventoId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cronograma-evento-${this.eventoId}.ics`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (e) => this.ui.error(e),
    });
  }

  abrir(a?: Actividad): void {
    this.editando.set(a ?? null);
    this.form.reset({
      actividad: a?.actividad ?? '',
      hora_inicio: a?.hora_inicio?.substring(0, 5) ?? '',
      hora_fin: a?.hora_fin?.substring(0, 5) ?? '',
      responsable: a?.responsable ?? '',
      descripcion: a?.descripcion ?? '',
    });
    this.modalAbierto.set(true);
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const datos: Partial<Actividad> = { ...v, hora_fin: v.hora_fin || null };
    const ed = this.editando();
    this.guardando.set(true);
    const req = ed ? this.api.actualizar<Actividad>('cronograma', ed.id, datos) : this.api.crear<Actividad>('cronograma', this.eventoId, datos);
    req.subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.modalAbierto.set(false);
        if (r.conflictos?.length) {
          this.ui.toast('Guardada, pero se empalma con otra actividad', 'warning');
        } else {
          this.ui.toast(ed ? 'Actividad actualizada' : 'Actividad agregada');
        }
        this.cargar();
      },
      error: (e) => { this.guardando.set(false); this.ui.error(e); },
    });
  }

  async eliminar(a: Actividad): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar actividad', `¿Eliminar "${a.actividad}"?`))) return;
    this.api.eliminar('cronograma', a.id).subscribe({
      next: () => { this.ui.toast('Actividad eliminada'); this.cargar(); },
      error: (e) => this.ui.error(e),
    });
  }
}
