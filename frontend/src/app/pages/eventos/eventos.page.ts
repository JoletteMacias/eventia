import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  IonBadge, IonButton, IonButtons, IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonRefresher,
  IonRefresherContent, IonSearchbar, IonSegment, IonSegmentButton, IonLabel, IonSkeletonText, IonTitle, IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { UiService } from '../../core/ui.service';
import { ETIQUETAS, Evento } from '../../core/models';
import { EventoFormComponent } from '../../components/evento-form/evento-form.component';

type Filtro = 'proximos' | 'pasados' | 'todos';

@Component({
  selector: 'app-eventos',
  standalone: true,
  imports: [
    RouterLink, DatePipe, CurrencyPipe, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonBadge,
    IonContent, IonRefresher, IonRefresherContent, IonFab, IonFabButton, IonSearchbar, IonSegment, IonSegmentButton,
    IonLabel, IonSkeletonText,
  ],
  templateUrl: './eventos.page.html',
  styleUrls: ['./eventos.page.scss'],
})
export class EventosPage {
  api = inject(ApiService);
  auth = inject(AuthService);
  private ui = inject(UiService);
  private modal = inject(ModalController);
  private router = inject(Router);

  etiquetas = ETIQUETAS;
  cargando = signal(true);
  eventos = signal<Evento[]>([]);
  busqueda = signal('');
  filtro = signal<Filtro>('proximos');

  private hoy = new Date().toISOString().substring(0, 10);

  filtrados = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.eventos().filter((e) => {
      if (this.filtro() === 'proximos' && (e.fecha < this.hoy || e.estado === 'cancelado' || e.estado === 'realizado')) return false;
      if (this.filtro() === 'pasados' && !(e.fecha < this.hoy || e.estado === 'realizado' || e.estado === 'cancelado')) return false;
      if (q && !`${e.nombre} ${e.lugar ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  primerNombre = computed(() => (this.auth.usuario()?.nombre ?? '').split(' ')[0]);

  ionViewWillEnter(): void {
    this.cargar();
    this.api.refrescarContador();
  }

  cargar(evento?: CustomEvent): void {
    this.api.eventos().subscribe({
      next: (lista) => {
        this.eventos.set(lista);
        this.cargando.set(false);
        (evento?.target as HTMLIonRefresherElement | undefined)?.complete();
      },
      error: (e) => {
        this.cargando.set(false);
        (evento?.target as HTMLIonRefresherElement | undefined)?.complete();
        this.ui.error(e);
      },
    });
  }

  async nuevo(): Promise<void> {
    const m = await this.modal.create({ component: EventoFormComponent, cssClass: 'modal-form' });
    await m.present();
    const { data, role } = await m.onDidDismiss<Evento>();
    if (role === 'guardado' && data) {
      this.router.navigate(['/eventos', data.id]);
    }
  }

  diasRestantes(fecha: string): number {
    const f = new Date(fecha + 'T00:00:00').getTime();
    const h = new Date(this.hoy + 'T00:00:00').getTime();
    return Math.round((f - h) / 86400000);
  }

  porcentaje(e: Evento): number {
    return e.presupuesto > 0 ? Math.min(100, Math.round(((e.gastado ?? 0) / e.presupuesto) * 100)) : 0;
  }

  claseEstado(e: Evento): string {
    return { planeacion: 'info', confirmado: 'ok', realizado: '', cancelado: 'peligro' }[e.estado];
  }

  cambiarFiltro(valor: unknown): void {
    this.filtro.set((valor as Filtro) ?? 'proximos');
  }
}
