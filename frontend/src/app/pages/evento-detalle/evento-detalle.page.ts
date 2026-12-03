import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonLabel, IonSegment, IonSegmentButton,
  IonSkeletonText, IonTitle, IonToolbar, ModalController,
} from '@ionic/angular/standalone';
import { ApiService } from '../../core/api.service';
import { UiService } from '../../core/ui.service';
import { Clima, ETIQUETAS, Evento } from '../../core/models';
import { EventoFormComponent } from '../../components/evento-form/evento-form.component';
import { InvitadosComponent } from './secciones/invitados.component';
import { ProveedoresComponent } from './secciones/proveedores.component';
import { GastosComponent } from './secciones/gastos.component';
import { TareasComponent } from './secciones/tareas.component';
import { CronogramaComponent } from './secciones/cronograma.component';
import { MapaComponent } from '../../components/mapa/mapa.component';
import { ClimaComponent } from '../../components/clima/clima.component';

type Seccion = 'resumen' | 'invitados' | 'proveedores' | 'presupuesto' | 'tareas' | 'cronograma';

@Component({
  selector: 'app-evento-detalle',
  standalone: true,
  imports: [
    DatePipe, CurrencyPipe, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent,
    IonSegment, IonSegmentButton, IonLabel, IonSkeletonText,
    InvitadosComponent, ProveedoresComponent, GastosComponent, TareasComponent, CronogramaComponent,
    MapaComponent, ClimaComponent, RouterLink,
  ],
  templateUrl: './evento-detalle.page.html',
  styleUrls: ['./evento-detalle.page.scss'],
})
export class EventoDetallePage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private ui = inject(UiService);
  private modal = inject(ModalController);

  etiquetas = ETIQUETAS;
  id = Number(this.route.snapshot.paramMap.get('id'));
  evento = signal<Evento | null>(null);
  seccion = signal<Seccion>('resumen');
  urlCalendario = signal<string | null>(null);
  subiendo = signal(false);
  clima = signal<Clima | null>(null);

  secciones: { valor: Seccion; texto: string; icono: string }[] = [
    { valor: 'resumen', texto: 'Resumen', icono: 'bar-chart-outline' },
    { valor: 'invitados', texto: 'Invitados', icono: 'people-outline' },
    { valor: 'proveedores', texto: 'Proveedores', icono: 'briefcase-outline' },
    { valor: 'presupuesto', texto: 'Presupuesto', icono: 'wallet-outline' },
    { valor: 'tareas', texto: 'Tareas', icono: 'checkmark-done-outline' },
    { valor: 'cronograma', texto: 'Cronograma', icono: 'time-outline' },
  ];

  ionViewWillEnter(): void {
    this.cargar();
  }

  cargar(): void {
    this.api.evento(this.id).subscribe({
      next: (e) => {
        this.evento.set(e);
        this.api.calendario(this.id).subscribe({ next: (c) => this.urlCalendario.set(c.evento), error: () => {} });
        this.cargarClima();
      },
      error: (e) => {
        this.ui.error(e);
        this.router.navigateByUrl('/eventos', { replaceUrl: true });
      },
    });
  }

  /** OpenWeather: se pide aparte para no hacer más lento el resumen */
  cargarClima(): void {
    this.api.clima(this.id).subscribe({ next: (c) => this.clima.set(c), error: () => this.clima.set(null) });
  }

  cambiarSeccion(valor: unknown): void {
    this.seccion.set((valor as Seccion) ?? 'resumen');
  }

  irA(s: Seccion): void {
    this.seccion.set(s);
  }

  async editar(): Promise<void> {
    const ev = this.evento();
    if (!ev) return;
    const m = await this.modal.create({ component: EventoFormComponent, componentProps: { evento: ev }, cssClass: 'modal-form' });
    await m.present();
    const { data, role } = await m.onDidDismiss<Evento>();
    if (role === 'guardado' && data) {
      this.evento.set(data);
      this.cargarClima(); // pudo cambiar la fecha, la hora o el lugar
    }
  }

  async eliminar(): Promise<void> {
    const ev = this.evento();
    if (!ev) return;
    const ok = await this.ui.confirmar('Eliminar evento', `Se borrará "${ev.nombre}" con todos sus invitados, proveedores, gastos, tareas y cronograma.`);
    if (!ok) return;
    this.api.eliminarEvento(ev.id).subscribe({
      next: () => {
        this.ui.toast('Evento eliminado');
        this.router.navigateByUrl('/eventos', { replaceUrl: true });
      },
      error: (e) => this.ui.error(e),
    });
  }

  /** Foto de portada: se guarda en Cloudinary (o en S3 / uploads/ si Cloudinary no está configurado) */
  subirImagen(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    if (archivo.size > 5 * 1024 * 1024) {
      this.ui.toast('La imagen supera 5 MB', 'warning');
      return;
    }
    this.subiendo.set(true);
    this.api.subirImagenEvento(this.id, archivo).subscribe({
      next: (e) => { this.subiendo.set(false); this.evento.set(e); this.ui.toast('Portada guardada'); },
      error: (e) => { this.subiendo.set(false); this.ui.error(e); },
    });
  }

  async quitarImagen(): Promise<void> {
    if (!(await this.ui.confirmar('Quitar portada', '¿Quitar la foto de portada del evento?', 'Quitar'))) return;
    this.api.eliminarImagenEvento(this.id).subscribe({
      next: (e) => this.evento.set(e),
      error: (e) => this.ui.error(e),
    });
  }

  diasRestantes(): number {
    const ev = this.evento();
    if (!ev) return 0;
    const hoy = new Date(new Date().toISOString().substring(0, 10) + 'T00:00:00').getTime();
    return Math.round((new Date(ev.fecha + 'T00:00:00').getTime() - hoy) / 86400000);
  }

  porcentajeTareas(): number {
    const t = this.evento()?.resumen?.tareas;
    return t && t.total > 0 ? Math.round((t.completadas / t.total) * 100) : 0;
  }

  porcentajeConfirmados(): number {
    const i = this.evento()?.resumen?.invitados;
    return i && i.total > 0 ? Math.round((i.confirmados / i.total) * 100) : 0;
  }

  min(a: number, b: number): number {
    return Math.min(a, b);
  }
}
