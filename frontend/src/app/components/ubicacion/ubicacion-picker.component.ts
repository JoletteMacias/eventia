import { AfterViewInit, Component, ElementRef, Input, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import type * as L from 'leaflet';
import { FormsModule } from '@angular/forms';
import {
  IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonInput, IonSpinner, IonTitle, IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';
import { LugarElegido, MapasService, SugerenciaLugar } from '../../core/mapas.service';
import { UiService } from '../../core/ui.service';
import { Ubicacion } from '../../core/models';

/**
 * Modal para elegir la ubicación (OpenStreetMap + Geoapify):
 *  - Autocompletado de Geoapify mientras escribes (salones, jardines, restaurantes, direcciones…)
 *  - Tocar cualquier punto o arrastrar el marcador (dirección por geocodificación inversa)
 */
@Component({
  selector: 'app-ubicacion-picker',
  standalone: true,
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, IonInput, IonSpinner, IonFooter],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="cerrar()" aria-label="Cerrar"><ion-icon slot="icon-only" name="close-outline"></ion-icon></ion-button>
        </ion-buttons>
        <ion-title>{{ titulo }}</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <form class="buscador" (ngSubmit)="buscar()">
          <ion-input fill="outline" placeholder="Busca un salón, jardín o dirección" [(ngModel)]="texto" name="texto"
            [debounce]="300" (ionInput)="escribiendo($any($event).detail.value ?? '')" autocomplete="off"></ion-input>
          <ion-button type="submit" [disabled]="buscando()" aria-label="Buscar">
            @if (buscando()) { <ion-spinner name="crescent"></ion-spinner> } @else { <ion-icon slot="icon-only" name="search-outline"></ion-icon> }
          </ion-button>
          <ion-button fill="outline" (click)="miUbicacion()" aria-label="Usar mi ubicación">
            <ion-icon slot="icon-only" name="locate-outline"></ion-icon>
          </ion-button>
        </form>
        @if (sugerencias().length) {
          <ul class="sugerencias" role="listbox">
            @for (s of sugerencias(); track s.placeId) {
              <li role="option">
                <button type="button" (click)="elegirSugerencia(s)">
                  <ion-icon name="location-outline"></ion-icon>
                  <span><strong>{{ s.principal }}</strong><small>{{ s.secundario }}</small></span>
                </button>
              </li>
            }
            <li class="atribucion">Sugerencias de Geoapify · © OpenStreetMap</li>
          </ul>
        }
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (error()) {
        <div class="aviso">{{ error() }}</div>
      }
      <div #mapa class="mapa"></div>
    </ion-content>
    <ion-footer>
      <ion-toolbar>
        <div class="pie">
          <div class="seleccion">
            <ion-icon name="location-outline"></ion-icon>
            <span>{{ ubicacion().lugar || 'Busca el lugar o toca el mapa para marcarlo' }}</span>
          </div>
          <ion-button (click)="usar()" [disabled]="ubicacion().lat === null">Usar esta ubicación</ion-button>
        </div>
      </ion-toolbar>
    </ion-footer>
  `,
  styles: [`
    .buscador { display: flex; gap: 6px; padding: 4px 10px 8px; align-items: center; }
    .buscador ion-input { flex: 1; --border-radius: 12px; min-height: 44px; }
    .buscador ion-button { margin: 0; height: 44px; }
    .sugerencias { list-style: none; margin: 0 10px 8px; padding: 4px 0; border: 1px solid var(--ev-borde);
      border-radius: 12px; background: var(--ev-superficie); max-height: 46vh; overflow: auto; }
    .sugerencias button { all: unset; box-sizing: border-box; display: flex; gap: 10px; width: 100%; padding: 10px 12px; cursor: pointer; }
    .sugerencias button:hover, .sugerencias button:focus-visible { background: rgba(var(--ion-color-primary-rgb), .08); }
    .sugerencias ion-icon { color: var(--ion-color-primary); font-size: 18px; flex: 0 0 auto; margin-top: 2px; }
    .sugerencias strong { display: block; font-size: .92rem; }
    .sugerencias small { display: block; color: var(--ev-texto-tenue); font-size: .8rem; }
    .sugerencias .atribucion { text-align: right; font-size: .7rem; color: var(--ev-texto-tenue); padding: 2px 12px 4px; }
    .mapa { width: 100%; height: 100%; min-height: 320px; z-index: 0; }
    .aviso { padding: 16px; color: var(--ion-color-danger); text-align: center; }
    .pie { display: flex; flex-direction: column; gap: 8px; padding: 8px 12px; }
    .seleccion { display: flex; gap: 8px; align-items: flex-start; font-size: .9rem; }
    .seleccion ion-icon { color: var(--ion-color-primary); font-size: 20px; flex: 0 0 auto; }
  `],
})
export class UbicacionPickerComponent implements AfterViewInit, OnDestroy {
  @Input() inicial: Ubicacion = { lugar: '', lat: null, lng: null, place_id: null };
  @Input() titulo = 'Ubicación';
  @ViewChild('mapa', { static: true }) mapaRef!: ElementRef<HTMLDivElement>;

  private modal = inject(ModalController);
  private mapas = inject(MapasService);
  private ui = inject(UiService);

  ubicacion = signal<Ubicacion>({ lugar: '', lat: null, lng: null, place_id: null });
  sugerencias = signal<SugerenciaLugar[]>([]);
  buscando = signal(false);
  error = signal('');
  texto = '';

  private mapa?: L.Map;
  private marcador?: L.Marker;
  private consulta = 0;

  ngAfterViewInit(): void {
    this.ubicacion.set({ place_id: null, ...this.inicial });
    this.texto = this.inicial.lugar ?? '';
    try {
      const hay = this.inicial.lat != null && this.inicial.lng != null;
      const centro = hay ? { lat: this.inicial.lat!, lng: this.inicial.lng! } : this.mapas.centroDefecto;
      this.mapa = this.mapas.crearMapa(this.mapaRef.nativeElement, centro, hay ? 16 : 12);
      this.marcador = this.mapas.marcador(centro, true);
      if (hay) this.marcador.addTo(this.mapa);
      this.mapa.on('click', (e: L.LeafletMouseEvent) => void this.marcar(e.latlng.lat, e.latlng.lng));
      this.marcador.on('dragend', () => {
        const p = this.marcador!.getLatLng();
        void this.marcar(p.lat, p.lng);
      });
      if (!this.mapas.autocompletado) {
        this.error.set('Sin clave de Geoapify no hay sugerencias: escribe la dirección y presiona Enter, o toca el mapa.');
      }
    } catch (e) {
      this.error.set((e as Error).message + '. Puedes escribir la dirección a mano en el formulario.');
    }
  }

  ngOnDestroy(): void {
    this.consulta++;
    this.mapa?.remove();
  }

  /** Autocompletado de Geoapify (con debounce de 300 ms en el input) */
  async escribiendo(valor: string): Promise<void> {
    const id = ++this.consulta;
    if (valor.trim().length < 3 || !this.mapa) {
      this.sugerencias.set([]);
      return;
    }
    try {
      const c = this.mapa.getCenter();
      const lista = await this.mapas.sugerencias(valor, { lat: c.lat, lng: c.lng });
      if (id === this.consulta) this.sugerencias.set(lista);
    } catch (e) {
      console.warn('Geoapify', e);
      if (id === this.consulta) this.sugerencias.set([]);
    }
  }

  elegirSugerencia(s: SugerenciaLugar): void {
    this.consulta++;
    this.sugerencias.set([]);
    this.aplicarLugar(this.mapas.elegir(s));
  }

  private aplicarLugar(l: LugarElegido): void {
    const lugar = MapasService.textoLugar(l);
    this.texto = l.nombre || lugar;
    this.mapa?.setView([l.lat, l.lng], 17);
    this.ponerMarcador(l.lat, l.lng);
    this.ubicacion.set({ lugar, lat: l.lat, lng: l.lng, place_id: l.placeId });
  }

  private ponerMarcador(lat: number, lng: number): void {
    if (!this.mapa || !this.marcador) return;
    this.marcador.setLatLng([lat, lng]);
    if (!this.mapa.hasLayer(this.marcador)) this.marcador.addTo(this.mapa);
  }

  /** Punto marcado a mano: ya no corresponde a un lugar de la lista */
  async marcar(lat: number, lng: number, lugar?: string): Promise<void> {
    this.ponerMarcador(lat, lng);
    this.ubicacion.set({ lat, lng, lugar: lugar ?? this.ubicacion().lugar, place_id: null });
    if (!lugar) {
      const dir = await this.mapas.direccion(lat, lng);
      if (dir) this.ubicacion.update((u) => ({ ...u, lugar: dir }));
    }
  }

  /** Enter / botón de lupa: primera sugerencia o, si no hay, búsqueda directa */
  async buscar(): Promise<void> {
    if (!this.texto.trim() || !this.mapa) return;
    const primera = this.sugerencias()[0];
    if (primera) {
      this.elegirSugerencia(primera);
      return;
    }
    this.buscando.set(true);
    try {
      const r = await this.mapas.buscar(this.texto.trim());
      if (!r) {
        this.ui.toast('No se encontró esa dirección', 'warning');
      } else {
        this.mapa.setView([r.lat, r.lng], 16);
        await this.marcar(r.lat, r.lng, r.lugar);
      }
    } catch {
      this.ui.toast('No se pudo buscar la dirección', 'danger');
    } finally {
      this.buscando.set(false);
    }
  }

  miUbicacion(): void {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        this.mapa?.setView([p.coords.latitude, p.coords.longitude], 16);
        void this.marcar(p.coords.latitude, p.coords.longitude);
      },
      () => this.ui.toast('No se pudo obtener tu ubicación', 'warning'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  usar(): void {
    this.modal.dismiss(this.ubicacion(), 'elegida');
  }

  cerrar(): void {
    this.modal.dismiss(null, 'cancel');
  }
}
