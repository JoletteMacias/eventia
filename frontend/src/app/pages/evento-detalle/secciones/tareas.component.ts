import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton, IonButtons, IonCheckbox, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonItemOption,
  IonItemOptions, IonItemSliding, IonLabel, IonList, IonModal, IonSelect, IonSelectOption, IonTextarea, IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ApiService } from '../../../core/api.service';
import { UiService } from '../../../core/ui.service';
import { ETIQUETAS, Prioridad, Tarea } from '../../../core/models';

type FiltroTarea = 'pendientes' | 'completadas' | 'todas';

@Component({
  selector: 'app-tareas',
  standalone: true,
  imports: [
    ReactiveFormsModule, DatePipe, IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption, IonLabel, IonIcon,
    IonButton, IonButtons, IonModal, IonHeader, IonToolbar, IonTitle, IonContent, IonInput, IonSelect, IonSelectOption,
    IonTextarea, IonCheckbox,
  ],
  template: `
    <div class="barra-acciones">
      <h2 class="titulo">Tareas</h2>
      <ion-button (click)="abrir()"><ion-icon slot="start" name="add-outline"></ion-icon>Tarea</ion-button>
    </div>

    <div class="filtros">
      <button class="chip" [class.activo]="filtro() === 'pendientes'" (click)="filtro.set('pendientes')">Pendientes <span>{{ pendientes() }}</span></button>
      <button class="chip" [class.activo]="filtro() === 'completadas'" (click)="filtro.set('completadas')">Completadas <span>{{ lista().length - pendientes() }}</span></button>
      <button class="chip" [class.activo]="filtro() === 'todas'" (click)="filtro.set('todas')">Todas <span>{{ lista().length }}</span></button>
    </div>

    @if (cargando()) {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    } @else if (filtradas().length === 0) {
      <div class="vacio">
        <ion-icon name="checkmark-done-outline"></ion-icon>
        <p>{{ lista().length ? 'Nada por aquí.' : 'Crea la lista de pendientes para tu evento y asigna responsables.' }}</p>
      </div>
    } @else {
      <ion-list class="lista-limpia">
        @for (t of filtradas(); track t.id) {
          <ion-item-sliding>
            <ion-item class="item-tarjeta" lines="none" [class.tachado]="t.completada">
              <div class="prioridad" [class]="'prioridad ' + t.prioridad" slot="start"></div>
              <ion-checkbox slot="start" [checked]="t.completada" (ionChange)="alternar(t, $event.detail.checked)" aria-label="Completada"></ion-checkbox>
              <ion-label (click)="abrir(t)">
                <h3>{{ t.titulo }}</h3>
                @if (t.descripcion) { <p>{{ t.descripcion }}</p> }
                <p>
                  @if (t.fecha_limite) {
                    <span [class.vencida]="vencida(t)">{{ vencida(t) ? 'Venció' : 'Vence' }} {{ t.fecha_limite | date: 'd MMM' }}</span>
                  } @else { Sin fecha límite }
                  @if (t.responsable) { · {{ t.responsable }} }
                </p>
              </ion-label>
            </ion-item>
            <ion-item-options side="end">
              <ion-item-option color="medium" (click)="abrir(t)"><ion-icon slot="icon-only" name="create-outline"></ion-icon></ion-item-option>
              <ion-item-option color="danger" (click)="eliminar(t)"><ion-icon slot="icon-only" name="trash-outline"></ion-icon></ion-item-option>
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
            <ion-title>{{ editando() ? 'Editar tarea' : 'Nueva tarea' }}</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="guardar()" [disabled]="guardando()">Guardar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <form class="campos" [formGroup]="form" (ngSubmit)="guardar()">
            <ion-input label="Tarea" labelPlacement="floating" fill="outline" formControlName="titulo" errorText="Obligatorio"
              [class.ion-touched]="form.controls.titulo.touched" [class.ion-invalid]="form.controls.titulo.invalid"></ion-input>
            <ion-textarea label="Descripción" labelPlacement="floating" fill="outline" [autoGrow]="true" formControlName="descripcion"></ion-textarea>
            <ion-input label="Responsable" labelPlacement="floating" fill="outline" formControlName="responsable"></ion-input>
            <div class="fila">
              <ion-input label="Fecha límite" labelPlacement="stacked" fill="outline" type="date" formControlName="fecha_limite"></ion-input>
              <ion-select label="Prioridad" labelPlacement="floating" fill="outline" formControlName="prioridad" interface="popover">
                @for (p of prioridades; track p[0]) { <ion-select-option [value]="p[0]">{{ p[1] }}</ion-select-option> }
              </ion-select>
            </div>
            <button type="submit" hidden></button>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styleUrls: ['./secciones.scss'],
})
export class TareasComponent implements OnInit {
  @Input({ required: true }) eventoId!: number;
  @Output() cambio = new EventEmitter<void>();

  private api = inject(ApiService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);

  prioridades = Object.entries(ETIQUETAS.prioridad) as [Prioridad, string][];
  private hoy = new Date().toISOString().substring(0, 10);

  lista = signal<Tarea[]>([]);
  cargando = signal(true);
  filtro = signal<FiltroTarea>('pendientes');
  modalAbierto = signal(false);
  editando = signal<Tarea | null>(null);
  guardando = signal(false);

  pendientes = computed(() => this.lista().filter((t) => !t.completada).length);
  filtradas = computed(() => this.lista().filter((t) =>
    this.filtro() === 'todas' || (this.filtro() === 'pendientes' ? !t.completada : t.completada)
  ));

  form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.maxLength(150)]],
    descripcion: [''],
    responsable: [''],
    fecha_limite: [''],
    prioridad: ['media' as Prioridad],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.api.listar<Tarea>('tareas', this.eventoId).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.cargando.set(false); this.ui.error(e); },
    });
  }

  vencida(t: Tarea): boolean {
    return !t.completada && !!t.fecha_limite && t.fecha_limite < this.hoy;
  }

  abrir(t?: Tarea): void {
    this.editando.set(t ?? null);
    this.form.reset({
      titulo: t?.titulo ?? '',
      descripcion: t?.descripcion ?? '',
      responsable: t?.responsable ?? '',
      fecha_limite: t?.fecha_limite ?? '',
      prioridad: t?.prioridad ?? 'media',
    });
    this.modalAbierto.set(true);
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const datos: Partial<Tarea> = { ...v, fecha_limite: v.fecha_limite || null };
    const ed = this.editando();
    this.guardando.set(true);
    const req = ed ? this.api.actualizar<Tarea>('tareas', ed.id, datos) : this.api.crear<Tarea>('tareas', this.eventoId, datos);
    req.subscribe({
      next: () => {
        this.guardando.set(false);
        this.modalAbierto.set(false);
        this.ui.toast(ed ? 'Tarea actualizada' : 'Tarea creada');
        this.cargar();
        this.cambio.emit();
      },
      error: (e) => { this.guardando.set(false); this.ui.error(e); },
    });
  }

  alternar(t: Tarea, completada: boolean): void {
    if (t.completada === completada) return;
    this.api.actualizar<Tarea>('tareas', t.id, { completada }).subscribe({
      next: (r) => {
        this.lista.update((l) => l.map((x) => (x.id === r.id ? r : x)));
        if (completada) this.ui.toast('Tarea completada');
        this.cambio.emit();
      },
      error: (e) => this.ui.error(e),
    });
  }

  async eliminar(t: Tarea): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar tarea', `¿Eliminar "${t.titulo}"?`))) return;
    this.api.eliminar('tareas', t.id).subscribe({
      next: () => { this.ui.toast('Tarea eliminada'); this.cargar(); this.cambio.emit(); },
      error: (e) => this.ui.error(e),
    });
  }
}
