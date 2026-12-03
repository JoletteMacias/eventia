import { Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton, IonButtons, IonCheckbox, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonItemOption,
  IonItemOptions, IonItemSliding, IonLabel, IonList, IonModal, IonSelect, IonSelectOption, IonTitle, IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ApiService } from '../../../core/api.service';
import { UiService } from '../../../core/ui.service';
import { Gasto, Proveedor, ResumenEvento } from '../../../core/models';

@Component({
  selector: 'app-gastos',
  standalone: true,
  imports: [
    ReactiveFormsModule, CurrencyPipe, DatePipe, IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
    IonLabel, IonIcon, IonButton, IonButtons, IonModal, IonHeader, IonToolbar, IonTitle, IonContent, IonInput,
    IonSelect, IonSelectOption, IonToggle, IonCheckbox,
  ],
  template: `
    @if (resumen) {
      <div class="tarjeta resumen-presu">
        <div class="cifras">
          <div><small>Presupuesto</small><strong class="monto">{{ resumen.total | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong></div>
          <div><small>Gastado</small><strong class="monto">{{ resumen.gastado | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong></div>
          <div><small>{{ resumen.disponible < 0 ? 'Excedido' : 'Disponible' }}</small>
            <strong class="monto" [class.rojo]="resumen.disponible < 0">{{ abs(resumen.disponible) | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong></div>
        </div>
        <div class="barra" [class.alerta]="resumen.porcentaje >= 90 && resumen.porcentaje < 100" [class.peligro]="resumen.porcentaje >= 100">
          <span [style.width.%]="resumen.porcentaje > 100 ? 100 : resumen.porcentaje"></span>
        </div>
        <small class="texto-tenue">{{ resumen.porcentaje }}% usado · Pagado {{ resumen.pagado | currency: 'MXN':'symbol-narrow':'1.0-0' }}</small>
        @if (resumen.total === 0) {
          <p class="texto-tenue">Define un presupuesto editando el evento para controlar tus gastos.</p>
        }
      </div>
    }

    <div class="barra-acciones">
      <h2 class="titulo">Gastos</h2>
      <ion-button (click)="abrir()"><ion-icon slot="start" name="add-outline"></ion-icon>Gasto</ion-button>
    </div>

    @if (cargando()) {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    } @else if (lista().length === 0) {
      <div class="vacio">
        <ion-icon name="receipt-outline"></ion-icon>
        <p>Registra anticipos, pagos y compras para ver cuánto llevas gastado.</p>
      </div>
    } @else {
      <ion-list class="lista-limpia">
        @for (g of lista(); track g.id) {
          <ion-item-sliding>
            <ion-item class="item-tarjeta" lines="none">
              <ion-checkbox slot="start" [checked]="g.pagado" (ionChange)="marcarPagado(g, $event.detail.checked)" aria-label="Pagado"></ion-checkbox>
              <ion-label (click)="abrir(g)">
                <h3>{{ g.concepto }}</h3>
                <p>{{ g.categoria }} · {{ g.pagado ? 'Fecha' : 'Pagar antes del' }} {{ g.fecha | date: 'd MMM y' }}@if (nombreProveedor(g.proveedor_id); as np) { · {{ np }} }</p>
                @if (g.comprobante_url) {
                  <a class="comprobante" [href]="g.comprobante_url" target="_blank" rel="noopener" (click)="$event.stopPropagation()">
                    <ion-icon name="attach-outline"></ion-icon>Ver comprobante
                  </a>
                }
              </ion-label>
              <div slot="end" class="ion-text-end">
                <div class="monto">{{ g.monto | currency: 'MXN':'symbol-narrow':'1.2-2' }}</div>
                <span class="estado" [class.ok]="g.pagado" [class.alerta]="!g.pagado">{{ g.pagado ? 'Pagado' : 'Por pagar' }}</span>
              </div>
            </ion-item>
            <ion-item-options side="end">
              <ion-item-option color="tertiary" (click)="elegirComprobante(g)" aria-label="Subir comprobante"><ion-icon slot="icon-only" name="attach-outline"></ion-icon></ion-item-option>
              <ion-item-option color="medium" (click)="abrir(g)"><ion-icon slot="icon-only" name="create-outline"></ion-icon></ion-item-option>
              <ion-item-option color="danger" (click)="eliminar(g)"><ion-icon slot="icon-only" name="trash-outline"></ion-icon></ion-item-option>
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
            <ion-title>{{ editando() ? 'Editar gasto' : 'Nuevo gasto' }}</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="guardar()" [disabled]="guardando()">Guardar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <form class="campos" [formGroup]="form" (ngSubmit)="guardar()">
            <ion-input label="Concepto" labelPlacement="floating" fill="outline" formControlName="concepto" errorText="Obligatorio"
              [class.ion-touched]="form.controls.concepto.touched" [class.ion-invalid]="form.controls.concepto.invalid"></ion-input>
            <div class="fila">
              <ion-input label="Monto (MXN)" labelPlacement="floating" fill="outline" type="number" min="0" inputmode="decimal" formControlName="monto"
                errorText="Monto inválido" [class.ion-touched]="form.controls.monto.touched" [class.ion-invalid]="form.controls.monto.invalid"></ion-input>
              <ion-input label="Fecha" labelPlacement="stacked" fill="outline" type="date" formControlName="fecha"
                errorText="Obligatoria" [class.ion-touched]="form.controls.fecha.touched" [class.ion-invalid]="form.controls.fecha.invalid"></ion-input>
            </div>
            <ion-select label="Categoría" labelPlacement="floating" fill="outline" formControlName="categoria" interface="popover">
              @for (c of categorias; track c) { <ion-select-option [value]="c">{{ c }}</ion-select-option> }
            </ion-select>
            <ion-select label="Proveedor (opcional)" labelPlacement="floating" fill="outline" formControlName="proveedor_id" interface="popover">
              <ion-select-option [value]="null">Sin proveedor</ion-select-option>
              @for (p of proveedores(); track p.id) { <ion-select-option [value]="p.id">{{ p.nombre }} ({{ p.servicio }})</ion-select-option> }
            </ion-select>
            <ion-toggle formControlName="pagado" justify="space-between">Ya está pagado</ion-toggle>
            <p class="texto-tenue nota">Si no está pagado, la fecha se usa como fecha límite de pago y Eventia te avisará 3 días antes.</p>
            @if (editando(); as ed) {
              <div class="tarjeta comprobante-caja">
                <strong>Comprobante</strong>
                @if (ed.comprobante_url) {
                  <a class="comprobante" [href]="ed.comprobante_url" target="_blank" rel="noopener"><ion-icon name="attach-outline"></ion-icon>Ver archivo</a>
                  <ion-button size="small" fill="clear" color="danger" (click)="quitarComprobante(ed)">Quitar</ion-button>
                }
                <ion-button size="small" fill="outline" (click)="elegirComprobante(ed)" [disabled]="subiendo()">
                  <ion-icon slot="start" name="cloud-upload-outline"></ion-icon>{{ ed.comprobante_url ? 'Reemplazar' : 'Subir' }}
                </ion-button>
              </div>
            }
            <button type="submit" hidden></button>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>

    <input #archivo type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden (change)="subirComprobante($event)" />
  `,
  styleUrls: ['./secciones.scss'],
  styles: [`
    .nota { font-size: .8rem; margin: -6px 0 0; }
    .comprobante-caja { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  `],
})
export class GastosComponent implements OnInit {
  @Input({ required: true }) eventoId!: number;
  @Input() resumen: ResumenEvento['presupuesto'] | null = null;
  @Output() cambio = new EventEmitter<void>();

  private api = inject(ApiService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);

  categorias = ['General', 'Lugar', 'Comida', 'Bebidas', 'Decoración', 'Música', 'Fotografía', 'Mobiliario', 'Invitaciones', 'Transporte', 'Vestuario', 'Otros'];

  lista = signal<Gasto[]>([]);
  proveedores = signal<Proveedor[]>([]);
  cargando = signal(true);
  modalAbierto = signal(false);
  editando = signal<Gasto | null>(null);
  guardando = signal(false);
  subiendo = signal(false);
  @ViewChild('archivo') archivoRef!: ElementRef<HTMLInputElement>;
  private gastoComprobante: Gasto | null = null;

  form = this.fb.nonNullable.group({
    concepto: ['', [Validators.required, Validators.maxLength(150)]],
    monto: ['' as number | string, [Validators.required, Validators.min(0)]],
    fecha: [this.hoy(), Validators.required],
    categoria: ['General'],
    proveedor_id: [null as number | null],
    pagado: [false],
  });

  ngOnInit(): void {
    this.cargar();
    this.api.listar<Proveedor>('proveedores', this.eventoId).subscribe({ next: (p) => this.proveedores.set(p), error: () => {} });
  }

  cargar(): void {
    this.api.listar<Gasto>('gastos', this.eventoId).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.cargando.set(false); this.ui.error(e); },
    });
  }

  hoy(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  abs(n: number): number {
    return Math.abs(n);
  }

  nombreProveedor(id: number | null): string | null {
    return id ? this.proveedores().find((p) => p.id === id)?.nombre ?? null : null;
  }

  abrir(g?: Gasto): void {
    this.editando.set(g ?? null);
    this.form.reset({
      concepto: g?.concepto ?? '',
      monto: g?.monto ?? '',
      fecha: g?.fecha ?? this.hoy(),
      categoria: g?.categoria ?? 'General',
      proveedor_id: g?.proveedor_id ?? null,
      pagado: g?.pagado ?? false,
    });
    this.modalAbierto.set(true);
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const datos: Partial<Gasto> = { ...v, monto: Number(v.monto) || 0 };
    const ed = this.editando();
    this.guardando.set(true);
    const req = ed ? this.api.actualizar<Gasto>('gastos', ed.id, datos) : this.api.crear<Gasto>('gastos', this.eventoId, datos);
    req.subscribe({
      next: () => {
        this.guardando.set(false);
        this.modalAbierto.set(false);
        this.ui.toast(ed ? 'Gasto actualizado' : 'Gasto registrado');
        this.cargar();
        this.cambio.emit();
      },
      error: (e) => { this.guardando.set(false); this.ui.error(e); },
    });
  }

  marcarPagado(g: Gasto, pagado: boolean): void {
    if (g.pagado === pagado) return;
    this.api.actualizar<Gasto>('gastos', g.id, { pagado }).subscribe({
      next: (r) => { this.lista.update((l) => l.map((x) => (x.id === r.id ? r : x))); this.cambio.emit(); },
      error: (e) => this.ui.error(e),
    });
  }

  /** Comprobantes: se guardan en Amazon S3 (o en la carpeta uploads en desarrollo) */
  elegirComprobante(g: Gasto): void {
    this.gastoComprobante = g;
    this.archivoRef.nativeElement.value = '';
    this.archivoRef.nativeElement.click();
  }

  subirComprobante(ev: Event): void {
    const archivo = (ev.target as HTMLInputElement).files?.[0];
    const g = this.gastoComprobante;
    if (!archivo || !g) return;
    if (archivo.size > 5 * 1024 * 1024) {
      this.ui.toast('El archivo supera 5 MB', 'warning');
      return;
    }
    this.subiendo.set(true);
    this.api.subirComprobante(g.id, archivo).subscribe({
      next: (r) => {
        this.subiendo.set(false);
        this.lista.update((l) => l.map((x) => (x.id === r.id ? r : x)));
        if (this.editando()?.id === r.id) this.editando.set(r);
        this.ui.toast('Comprobante guardado');
      },
      error: (e) => { this.subiendo.set(false); this.ui.error(e); },
    });
  }

  async quitarComprobante(g: Gasto): Promise<void> {
    if (!(await this.ui.confirmar('Quitar comprobante', '¿Eliminar el archivo de este gasto?', 'Quitar'))) return;
    this.api.eliminarComprobante(g.id).subscribe({
      next: (r) => {
        this.lista.update((l) => l.map((x) => (x.id === r.id ? r : x)));
        this.editando.set(r);
      },
      error: (e) => this.ui.error(e),
    });
  }

  async eliminar(g: Gasto): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar gasto', `¿Eliminar "${g.concepto}"?`))) return;
    this.api.eliminar('gastos', g.id).subscribe({
      next: () => { this.ui.toast('Gasto eliminado'); this.cargar(); this.cambio.emit(); },
      error: (e) => this.ui.error(e),
    });
  }
}
