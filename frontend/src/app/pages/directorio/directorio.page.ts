import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRefresher, IonRefresherContent,
  IonSearchbar, IonSelect, IonSelectOption, IonSkeletonText, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { DirectorioService, FiltrosDirectorio } from '../../core/directorio.service';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { UiService } from '../../core/ui.service';
import { CATEGORIAS, ETIQUETAS_DIRECTORIO, Evento, PerfilProveedor } from '../../core/models';
import { EstrellasComponent } from '../../components/estrellas/estrellas.component';
import { inicioPorRol } from '../../core/auth.guard';

/** Directorio: el organizador busca proveedores por servicio y precio (historia 3) */
@Component({
  selector: 'app-directorio',
  standalone: true,
  imports: [
    RouterLink, CurrencyPipe, FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
    IonContent, IonSearchbar, IonSelect, IonSelectOption, IonSkeletonText, IonRefresher, IonRefresherContent, IonBadge,
    EstrellasComponent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button [defaultHref]="inicio" text=""></ion-back-button></ion-buttons>
        <ion-title>Proveedores</ion-title>
        @if (esOrganizador) {
          <ion-buttons slot="end">
            <ion-button routerLink="/solicitudes" aria-label="Mis cotizaciones">
              <ion-icon slot="start" name="chatbubbles-outline"></ion-icon>Cotizaciones
            </ion-button>
          </ion-buttons>
        }
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" (ionRefresh)="buscar($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <div class="contenedor">
        @if (evento(); as ev) {
          <div class="para-evento">
            <ion-icon name="calendar-outline"></ion-icon>
            <span>Buscando para <strong>{{ ev.nombre }}</strong>@if (ev.lat !== null) { · ordenado por cercanía disponible }</span>
          </div>
        }

        <ion-searchbar placeholder="Buscar fotógrafo, banquete, salón..." [debounce]="300" [(ngModel)]="texto" (ionInput)="buscar()"></ion-searchbar>

        <div class="categorias">
          <button class="cat" [class.activo]="!categoria()" (click)="elegirCategoria('')">
            <ion-icon name="apps-outline"></ion-icon><span>Todos</span>
          </button>
          @for (c of categorias; track c.valor) {
            <button class="cat" [class.activo]="categoria() === c.valor" (click)="elegirCategoria(c.valor)">
              <ion-icon [name]="c.icono"></ion-icon><span>{{ c.nombre }}</span>
            </button>
          }
        </div>

        <div class="filtros">
          <ion-select label="Precio" labelPlacement="stacked" fill="outline" interface="popover" [(ngModel)]="precioMax" (ionChange)="buscar()">
            <ion-select-option [value]="null">Cualquiera</ion-select-option>
            @for (p of precios; track p) { <ion-select-option [value]="p">Desde menos de {{ p | currency: 'MXN':'symbol-narrow':'1.0-0' }}</ion-select-option> }
          </ion-select>
          <ion-select label="Ordenar" labelPlacement="stacked" fill="outline" interface="popover" [(ngModel)]="orden" (ionChange)="buscar()">
            <ion-select-option value="relevancia">Recomendados</ion-select-option>
            <ion-select-option value="calificacion">Mejor calificados</ion-select-option>
            <ion-select-option value="precio">Menor precio</ion-select-option>
            @if (evento()?.lat !== null && evento()) { <ion-select-option value="distancia">Más cercanos</ion-select-option> }
          </ion-select>
        </div>

        @if (cargando()) {
          @for (i of [1, 2, 3]; track i) {
            <div class="tarjeta"><ion-skeleton-text [animated]="true" style="width: 55%; height: 18px"></ion-skeleton-text>
              <ion-skeleton-text [animated]="true" style="width: 35%"></ion-skeleton-text></div>
          }
        } @else if (lista().length === 0) {
          <div class="vacio">
            <ion-icon name="storefront-outline"></ion-icon>
            <h3>Sin proveedores</h3>
            <p>No hay proveedores publicados con esos filtros. Prueba otra categoría o precio.</p>
          </div>
        } @else {
          <p class="texto-tenue conteo">{{ lista().length }} {{ lista().length === 1 ? 'proveedor' : 'proveedores' }}</p>
          <div class="grid">
            @for (p of lista(); track p.id) {
              <a class="tarjeta proveedor" [class.destacado]="p.destacado" [routerLink]="['/directorio', p.id]" [queryParams]="eventoId ? { evento: eventoId } : {}">
                <div class="foto" [style.background-image]="p.foto_url ? 'url(' + p.foto_url + ')' : null">
                  @if (!p.foto_url) { <ion-icon [name]="iconoCategoria(p.categoria)"></ion-icon> }
                  @if (p.destacado) { <ion-badge class="badge-destacado"><ion-icon name="ribbon-outline"></ion-icon>Destacado</ion-badge> }
                </div>
                <div class="info">
                  @if (p.logo_url) { <img class="logo" [src]="p.logo_url" alt="Logo de {{ p.nombre_negocio }}" loading="lazy" /> }
                  <h3>{{ p.nombre_negocio }}</h3>
                  <p class="texto-tenue">{{ p.categoria_nombre }}@if (p.distancia_km !== null && p.distancia_km !== undefined) { · {{ p.distancia_km }} km }</p>
                  @if (p.num_resenas > 0) {
                    <app-estrellas [valor]="p.promedio" [total]="p.num_resenas" [mostrarNumero]="true"></app-estrellas>
                  } @else {
                    <small class="texto-tenue">Sin reseñas aún</small>
                  }
                  @if (p.precio_desde !== null) {
                    <p class="precio">Desde <strong>{{ p.precio_desde | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong>@if (p.unidad_desde && p.unidad_desde !== 'evento') { <small class="texto-tenue"> {{ unidades[p.unidad_desde] }}</small> }</p>
                  }
                </div>
              </a>
            }
          </div>
        }
      </div>
    </ion-content>
  `,
  styles: [`
    .para-evento { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border-radius: 12px; margin-bottom: 8px;
      background: rgba(var(--ion-color-primary-rgb), .08); color: var(--ion-color-primary); font-size: .88rem; }
    ion-searchbar { padding: 0; --border-radius: 12px; }
    .categorias { display: flex; gap: 8px; overflow-x: auto; padding: 10px 0; scrollbar-width: none; }
    .cat { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; gap: 4px; width: 86px; padding: 10px 6px;
      border-radius: 14px; border: 1px solid var(--ev-borde); background: var(--ev-superficie); color: var(--ev-texto);
      font: inherit; font-size: .72rem; font-weight: 600; cursor: pointer; text-align: center; line-height: 1.2; }
    .cat ion-icon { font-size: 22px; color: var(--ion-color-primary); }
    .cat.activo { background: var(--ion-color-primary); border-color: var(--ion-color-primary); color: var(--ion-color-primary-contrast); }
    .cat.activo ion-icon { color: inherit; }
    .filtros { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 8px; }
    .conteo { font-size: .8rem; margin: 6px 0; }
    .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
    .proveedor { display: flex; flex-direction: column; padding: 0; overflow: hidden; text-decoration: none; color: inherit; }
    .proveedor.destacado { border-color: rgba(245, 165, 36, .7); box-shadow: 0 0 0 1px rgba(245, 165, 36, .35); }
    .foto { position: relative; height: 140px; background: rgba(var(--ion-color-primary-rgb), .08) center/cover no-repeat;
      display: grid; place-items: center; }
    .foto > ion-icon { font-size: 44px; color: rgba(var(--ion-color-primary-rgb), .55); }
    .badge-destacado { position: absolute; top: 10px; left: 10px; --background: #f5a524; --color: #fff;
      display: inline-flex; gap: 4px; align-items: center; padding: 5px 8px; border-radius: 999px; font-size: .72rem; }
    .info { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 3px; position: relative; }
    .info .logo { position: absolute; right: 12px; top: -26px; width: 52px; height: 52px; border-radius: 12px;
      object-fit: cover; background: #fff; border: 2px solid var(--ev-superficie); box-shadow: 0 4px 12px rgba(0,0,0,.15); }
    .info h3 { margin: 0; font-size: 1.02rem; font-weight: 800; }
    .info p { margin: 0; font-size: .85rem; }
    .precio { margin-top: 4px !important; color: var(--ev-texto); }
    .precio strong { color: var(--ion-color-primary); }
  `],
})
export class DirectorioPage {
  private directorio = inject(DirectorioService);
  private api = inject(ApiService);
  private ui = inject(UiService);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  categorias = CATEGORIAS;
  unidades = ETIQUETAS_DIRECTORIO.unidad;
  precios = [3000, 5000, 10000, 20000, 50000];
  esOrganizador = this.auth.usuario()?.rol !== 'proveedor';
  inicio = inicioPorRol(this.auth.usuario()?.rol);

  eventoId = Number(this.route.snapshot.queryParamMap.get('evento')) || null;
  evento = signal<Evento | null>(null);
  lista = signal<PerfilProveedor[]>([]);
  cargando = signal(true);
  categoria = signal(this.route.snapshot.queryParamMap.get('categoria') ?? '');
  texto = '';
  precioMax: number | null = null;
  orden: FiltrosDirectorio['orden'] = 'relevancia';

  hayResultados = computed(() => this.lista().length > 0);

  ionViewWillEnter(): void {
    if (this.eventoId && this.esOrganizador) {
      this.api.evento(this.eventoId).subscribe({ next: (e) => this.evento.set(e), error: () => {} });
    }
    this.buscar();
  }

  elegirCategoria(c: string): void {
    this.categoria.set(c);
    this.buscar();
  }

  buscar(ev?: CustomEvent): void {
    this.directorio.buscar({
      categoria: this.categoria(), q: this.texto.trim(), precio_max: this.precioMax, evento_id: this.eventoId, orden: this.orden,
    }).subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); (ev?.target as HTMLIonRefresherElement | undefined)?.complete(); },
      error: (e) => { this.cargando.set(false); (ev?.target as HTMLIonRefresherElement | undefined)?.complete(); this.ui.error(e); },
    });
  }

  iconoCategoria(c: string): string {
    return CATEGORIAS.find((x) => x.valor === c)?.icono ?? 'storefront-outline';
  }
}
