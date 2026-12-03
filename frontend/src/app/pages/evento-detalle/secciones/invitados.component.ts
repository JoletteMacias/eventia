import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonItemOption, IonItemOptions,
  IonItemSliding, IonLabel, IonList, IonModal, IonSearchbar, IonSelect, IonSelectOption, IonTextarea, IonTitle,
  IonToolbar, ActionSheetController,
} from '@ionic/angular/standalone';
import { ApiService } from '../../../core/api.service';
import { UiService } from '../../../core/ui.service';
import { ETIQUETAS, EstadoInvitado, Invitado } from '../../../core/models';
import { telefonoWhatsapp } from '../../../core/utilidades';

@Component({
  selector: 'app-invitados',
  standalone: true,
  imports: [
    ReactiveFormsModule, DatePipe, IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption, IonLabel, IonIcon,
    IonButton, IonButtons, IonSearchbar, IonModal, IonHeader, IonToolbar, IonTitle, IonContent, IonInput,
    IonSelect, IonSelectOption, IonTextarea,
  ],
  template: `
    <div class="barra-acciones">
      <ion-searchbar placeholder="Buscar" [debounce]="150" (ionInput)="busqueda.set($any($event).detail.value ?? '')"></ion-searchbar>
      <ion-button fill="outline" (click)="envioMasivo()" [disabled]="enviando()" aria-label="Enviar invitaciones">
        <ion-icon slot="icon-only" name="send-outline"></ion-icon>
      </ion-button>
      <ion-button (click)="abrir()"><ion-icon slot="start" name="add-outline"></ion-icon>Invitado</ion-button>
    </div>

    <div class="filtros">
      @for (f of filtros; track f.valor) {
        <button class="chip" [class.activo]="filtro() === f.valor" (click)="filtro.set(f.valor)">
          {{ f.texto }} <span>{{ conteo(f.valor) }}</span>
        </button>
      }
    </div>

    @if (cargando()) {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    } @else if (filtrados().length === 0) {
      <div class="vacio">
        <ion-icon name="people-outline"></ion-icon>
        <p>{{ lista().length ? 'No hay invitados con ese filtro.' : 'Agrega tu lista de invitados y comparte su invitación digital.' }}</p>
      </div>
    } @else {
      <ion-list class="lista-limpia">
        @for (i of filtrados(); track i.id) {
          <ion-item-sliding>
            <ion-item class="item-tarjeta" lines="none" [button]="true" (click)="opciones(i)">
              <div class="avatar" slot="start">{{ iniciales(i.nombre) }}</div>
              <ion-label>
                <h3>{{ i.nombre }}</h3>
                <p>
                  {{ i.email || i.telefono || 'Sin contacto' }}
                  @if (i.acompanantes > 0) { · +{{ i.acompanantes }} }
                </p>
                @if (i.mensaje) { <p class="mensaje">"{{ i.mensaje }}"</p> }
                <p class="envio">
                  @if (!i.vigente) { <span class="rojo">Enlace vencido</span> }
                  @else if (i.enviado_en) { Enviada por {{ i.enviado_por === 'sms' ? 'SMS' : 'correo' }} el {{ i.enviado_en.replace(' ', 'T') | date: 'd MMM, HH:mm' }} }
                  @else { Invitación sin enviar }
                </p>
              </ion-label>
              <span slot="end" class="estado" [class.ok]="i.estado === 'confirmado'" [class.peligro]="i.estado === 'rechazado'" [class.alerta]="i.estado === 'pendiente'">
                {{ etiquetas.estadoInvitado[i.estado] }}
              </span>
            </ion-item>
            <ion-item-options side="end">
              <ion-item-option (click)="compartir(i)"><ion-icon slot="icon-only" name="share-social-outline"></ion-icon></ion-item-option>
              <ion-item-option color="medium" (click)="abrir(i)"><ion-icon slot="icon-only" name="create-outline"></ion-icon></ion-item-option>
              <ion-item-option color="danger" (click)="eliminar(i)"><ion-icon slot="icon-only" name="trash-outline"></ion-icon></ion-item-option>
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
            <ion-title>{{ editando() ? 'Editar invitado' : 'Nuevo invitado' }}</ion-title>
            <ion-buttons slot="end"><ion-button strong (click)="guardar()" [disabled]="guardando()">Guardar</ion-button></ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <form class="campos" [formGroup]="form" (ngSubmit)="guardar()">
            <ion-input label="Nombre" labelPlacement="floating" fill="outline" formControlName="nombre" errorText="Obligatorio"
              [class.ion-touched]="form.controls.nombre.touched" [class.ion-invalid]="form.controls.nombre.invalid"></ion-input>
            <ion-input label="Correo" labelPlacement="floating" fill="outline" type="email" formControlName="email" errorText="Correo inválido"
              [class.ion-touched]="form.controls.email.touched" [class.ion-invalid]="form.controls.email.invalid"></ion-input>
            <ion-input label="Teléfono / WhatsApp" labelPlacement="floating" fill="outline" type="tel" formControlName="telefono"></ion-input>
            <div class="fila">
              <ion-input label="Acompañantes" labelPlacement="floating" fill="outline" type="number" min="0" formControlName="acompanantes"></ion-input>
              <ion-select label="Estado" labelPlacement="floating" fill="outline" formControlName="estado" interface="popover">
                @for (e of estados; track e[0]) { <ion-select-option [value]="e[0]">{{ e[1] }}</ion-select-option> }
              </ion-select>
            </div>
            <ion-textarea label="Nota" labelPlacement="floating" fill="outline" [autoGrow]="true" formControlName="mensaje"></ion-textarea>
            <button type="submit" hidden></button>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styleUrls: ['./secciones.scss'],
})
export class InvitadosComponent implements OnInit {
  @Input({ required: true }) eventoId!: number;
  @Output() cambio = new EventEmitter<void>();

  private api = inject(ApiService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);
  private sheet = inject(ActionSheetController);

  etiquetas = ETIQUETAS;
  estados = Object.entries(ETIQUETAS.estadoInvitado) as [EstadoInvitado, string][];
  filtros: { valor: EstadoInvitado | 'todos'; texto: string }[] = [
    { valor: 'todos', texto: 'Todos' },
    { valor: 'confirmado', texto: 'Confirmados' },
    { valor: 'pendiente', texto: 'Pendientes' },
    { valor: 'rechazado', texto: 'No asistirán' },
  ];

  lista = signal<Invitado[]>([]);
  cargando = signal(true);
  busqueda = signal('');
  filtro = signal<EstadoInvitado | 'todos'>('todos');
  modalAbierto = signal(false);
  editando = signal<Invitado | null>(null);
  guardando = signal(false);
  enviando = signal(false);

  filtrados = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.lista().filter((i) =>
      (this.filtro() === 'todos' || i.estado === this.filtro()) &&
      (!q || `${i.nombre} ${i.email ?? ''} ${i.telefono ?? ''}`.toLowerCase().includes(q))
    );
  });

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.email]],
    telefono: [''],
    acompanantes: [0 as number | string, [Validators.min(0)]],
    estado: ['pendiente' as EstadoInvitado],
    mensaje: [''],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.api.listar<Invitado>('invitados', this.eventoId).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.cargando.set(false); this.ui.error(e); },
    });
  }

  conteo(f: EstadoInvitado | 'todos'): number {
    return f === 'todos' ? this.lista().length : this.lista().filter((i) => i.estado === f).length;
  }

  iniciales(nombre: string): string {
    return nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  }

  abrir(i?: Invitado): void {
    this.editando.set(i ?? null);
    this.form.reset({
      nombre: i?.nombre ?? '',
      email: i?.email ?? '',
      telefono: i?.telefono ?? '',
      acompanantes: i?.acompanantes ?? 0,
      estado: i?.estado ?? 'pendiente',
      mensaje: i?.mensaje ?? '',
    });
    this.modalAbierto.set(true);
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const datos: Partial<Invitado> = { ...v, acompanantes: Number(v.acompanantes) || 0 };
    const ed = this.editando();
    this.guardando.set(true);
    const req = ed ? this.api.actualizar<Invitado>('invitados', ed.id, datos) : this.api.crear<Invitado>('invitados', this.eventoId, datos);
    req.subscribe({
      next: () => {
        this.guardando.set(false);
        this.modalAbierto.set(false);
        this.ui.toast(ed ? 'Invitado actualizado' : 'Invitado agregado');
        this.cargar();
        this.cambio.emit();
      },
      error: (e) => { this.guardando.set(false); this.ui.error(e); },
    });
  }

  async opciones(i: Invitado): Promise<void> {
    const s = await this.sheet.create({
      header: i.nombre,
      subHeader: i.vigente ? 'Enlace vigente' : 'El enlace venció',
      buttons: [
        ...(i.email ? [{ text: 'Enviar invitación por correo', icon: 'mail-outline', handler: () => { this.enviar(i, 'correo'); } }] : []),
        ...(i.telefono ? [{ text: 'Enviar invitación por SMS', icon: 'chatbubble-outline', handler: () => { this.enviar(i, 'sms'); } }] : []),
        ...(i.telefono ? [{ text: 'Enviar por WhatsApp', icon: 'logo-whatsapp', handler: () => { this.whatsapp(i); } }] : []),
        { text: 'Copiar enlace de invitación', icon: 'copy-outline', handler: () => { this.copiar(i); } },
        { text: 'Generar enlace nuevo', icon: 'refresh-outline', handler: () => { this.regenerar(i); } },
        { text: 'Marcar como confirmado', icon: 'checkmark-circle-outline', handler: () => { this.cambiarEstado(i, 'confirmado'); } },
        { text: 'Marcar como no asistirá', icon: 'close-circle-outline', handler: () => { this.cambiarEstado(i, 'rechazado'); } },
        { text: 'Editar', icon: 'create-outline', handler: () => { this.abrir(i); } },
        { text: 'Eliminar', icon: 'trash-outline', role: 'destructive', handler: () => { this.eliminar(i); } },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await s.present();
  }

  /** Envía la invitación desde el servidor: correo (SMTP) o SMS (Twilio) */
  enviar(i: Invitado, canal: 'correo' | 'sms'): void {
    this.api.enviarInvitacion(i.id, canal).subscribe({
      next: (r) => {
        this.ui.toast(r.simulado ? 'Envío simulado (configura ' + (canal === 'sms' ? 'Twilio' : 'el correo') + ' en el .env)' : 'Invitación enviada', r.simulado ? 'medium' : 'success');
        this.cargar();
      },
      error: (e) => this.ui.error(e),
    });
  }

  async envioMasivo(): Promise<void> {
    const pendientes = this.lista().filter((i) => i.estado === 'pendiente');
    const confirmados = this.lista().filter((i) => i.estado === 'confirmado' && (i.email || i.telefono));
    const s = await this.sheet.create({
      header: 'Enviar invitaciones',
      subHeader: `${pendientes.length} invitados pendientes de confirmar`,
      buttons: [
        { text: `Por correo (${pendientes.filter((i) => i.email).length})`, icon: 'mail-outline', handler: () => { this.enviarTodos('correo'); } },
        { text: `Por SMS (${pendientes.filter((i) => i.telefono).length})`, icon: 'chatbubble-outline', handler: () => { this.enviarTodos('sms'); } },
        { text: `Recordatorio a confirmados (${confirmados.length})`, icon: 'alarm-outline', handler: () => { this.enviarRecordatorios(); } },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await s.present();
  }

  private enviarTodos(canal: 'correo' | 'sms'): void {
    this.enviando.set(true);
    this.api.enviarInvitaciones(this.eventoId, canal).subscribe({
      next: (r) => {
        this.enviando.set(false);
        const extra = r.fallidos.length ? ` · ${r.fallidos.length} sin enviar` : '';
        this.ui.toast(`${r.enviados} invitaciones enviadas${r.simulado ? ' (simulado)' : ''}${extra}`, r.fallidos.length ? 'warning' : 'success');
        this.cargar();
      },
      error: (e) => { this.enviando.set(false); this.ui.error(e); },
    });
  }

  /** Correo de recordatorio con Brevo (incluye el clima de OpenWeather si ya hay pronóstico) */
  private enviarRecordatorios(): void {
    this.enviando.set(true);
    this.api.enviarRecordatorios(this.eventoId).subscribe({
      next: (r) => {
        this.enviando.set(false);
        const extra = r.fallidos.length ? ` · ${r.fallidos.length} sin enviar` : '';
        const clima = r.con_clima ? ' con el clima del día' : '';
        this.ui.toast(`${r.enviados} recordatorios enviados${clima}${r.simulado ? ' (simulado)' : ''}${extra}`, r.fallidos.length ? 'warning' : 'success');
      },
      error: (e) => { this.enviando.set(false); this.ui.error(e); },
    });
  }

  async regenerar(i: Invitado): Promise<void> {
    const ok = await this.ui.confirmar('Generar enlace nuevo', 'El enlace anterior dejará de funcionar. Úsalo si se compartió por error.', 'Generar');
    if (!ok) return;
    this.api.regenerarEnlace(i.id).subscribe({
      next: () => { this.ui.toast('Enlace nuevo generado'); this.cargar(); },
      error: (e) => this.ui.error(e),
    });
  }

  compartir(i: Invitado): void {
    const enlace = this.api.enlaceInvitacion(i);
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      nav.share({ title: 'Invitación', text: `Hola ${i.nombre}, estás invitado. Confirma tu asistencia aquí:`, url: enlace }).catch(() => {});
    } else {
      this.copiar(i);
    }
  }

  copiar(i: Invitado): void {
    const enlace = this.api.enlaceInvitacion(i);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(enlace).then(
        () => this.ui.toast('Enlace copiado'),
        () => this.ui.toast(enlace, 'medium')
      );
    } else {
      this.ui.toast(enlace, 'medium');
    }
  }

  whatsapp(i: Invitado): void {
    const texto = encodeURIComponent(`Hola ${i.nombre}, te invito a mi evento. Confirma tu asistencia aquí: ${this.api.enlaceInvitacion(i)}`);
    window.open(`https://wa.me/${telefonoWhatsapp(i.telefono)}?text=${texto}`, '_blank');
  }

  cambiarEstado(i: Invitado, estado: EstadoInvitado): void {
    this.api.actualizar<Invitado>('invitados', i.id, { estado }).subscribe({
      next: () => { this.cargar(); this.cambio.emit(); },
      error: (e) => this.ui.error(e),
    });
  }

  async eliminar(i: Invitado): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar invitado', `¿Eliminar a ${i.nombre}?`))) return;
    this.api.eliminar('invitados', i.id).subscribe({
      next: () => { this.ui.toast('Invitado eliminado'); this.cargar(); this.cambio.emit(); },
      error: (e) => this.ui.error(e),
    });
  }
}
