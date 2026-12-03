import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import type * as L from 'leaflet';
import { IonIcon } from '@ionic/angular/standalone';
import { MapasService } from '../../core/mapas.service';
import { urlComoLlegar, urlMapaGrande } from '../../core/utilidades';

/**
 * Mapa de solo lectura (OpenStreetMap) con un marcador, el enlace "Cómo llegar"
 * (abre la navegación en el celular) y "Ver mapa grande".
 */
@Component({
  selector: 'app-mapa',
  standalone: true,
  imports: [IonIcon],
  template: `
    @if (mostrarMapa()) {
      <div #contenedor class="mapa" [style.height.px]="alto"></div>
    }
    <div class="enlaces">
      <a class="llegar" [href]="enlace()" target="_blank" rel="noopener">
        <ion-icon name="navigate-outline"></ion-icon>Cómo llegar
      </a>
      @if (mapaGrande()) {
        <a class="llegar" [href]="mapaGrande()" target="_blank" rel="noopener">
          <ion-icon name="map-outline"></ion-icon>Ver mapa grande
        </a>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .mapa { width: 100%; border-radius: 14px; overflow: hidden; border: 1px solid var(--ev-borde); margin-bottom: 8px; z-index: 0; }
    .enlaces { display: flex; flex-wrap: wrap; gap: 16px; }
    .llegar { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; font-size: .9rem;
      color: var(--ion-color-primary); text-decoration: none; }
  `],
})
export class MapaComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() lat: number | null = null;
  @Input() lng: number | null = null;
  @Input() lugar: string | null = null;
  /** Id del lugar en Geoapify (se guarda, no cambia el mapa) */
  @Input() placeId: string | null = null;
  @Input() alto = 200;
  @ViewChild('contenedor') contenedor?: ElementRef<HTMLDivElement>;

  private mapas = inject(MapasService);
  private mapa?: L.Map;
  mostrarMapa = signal(false);
  enlace = signal('');
  mapaGrande = signal<string | null>(null);

  ngOnChanges(): void {
    this.mostrarMapa.set(this.lat != null && this.lng != null);
    this.enlace.set(urlComoLlegar(this.lugar, this.lat, this.lng));
    this.mapaGrande.set(urlMapaGrande(this.lat, this.lng));
    if (this.contenedor) void this.dibujar();
  }

  ngAfterViewInit(): void {
    void this.dibujar();
  }

  ngOnDestroy(): void {
    this.mapa?.remove();
  }

  private async dibujar(): Promise<void> {
    if (!this.mostrarMapa()) return;
    // Espera a que Angular pinte el contenedor
    await new Promise((r) => setTimeout(r));
    if (!this.contenedor) return;
    this.mapa?.remove();
    const pos = { lat: this.lat!, lng: this.lng! };
    this.mapa = this.mapas.crearMapa(this.contenedor.nativeElement, pos, 16, false);
    this.mapas.marcador(pos).addTo(this.mapa);
  }
}
