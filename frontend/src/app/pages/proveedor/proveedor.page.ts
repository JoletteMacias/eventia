import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonLabel, IonSegment, IonSegmentButton, IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ApiService } from '../../core/api.service';
import { PerfilNegocioComponent } from './perfil-negocio.component';
import { SolicitudesRecibidasComponent } from './solicitudes-recibidas.component';
import { EstadisticasComponent } from './estadisticas.component';
import { PlanComponent } from './plan.component';

type Pestana = 'perfil' | 'solicitudes' | 'estadisticas' | 'plan';

/** Panel del proveedor (quien paga): perfil, solicitudes, estadísticas y plan */
@Component({
  selector: 'app-proveedor',
  standalone: true,
  imports: [
    RouterLink, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonBadge, IonContent, IonSegment,
    IonSegmentButton, IonLabel, PerfilNegocioComponent, SolicitudesRecibidasComponent, EstadisticasComponent, PlanComponent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Mi negocio</ion-title>
        <ion-buttons slot="end">
          <ion-button routerLink="/notificaciones" aria-label="Notificaciones">
            <ion-icon slot="icon-only" name="notifications-outline"></ion-icon>
            @if (api.noLeidas() > 0) { <ion-badge color="danger" class="badge">{{ api.noLeidas() > 9 ? '9+' : api.noLeidas() }}</ion-badge> }
          </ion-button>
          <ion-button routerLink="/perfil" aria-label="Mi cuenta"><ion-icon slot="icon-only" name="person-circle-outline"></ion-icon></ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="pestana()" (ionChange)="pestana.set($any($event.detail.value))" [scrollable]="true">
          <ion-segment-button value="perfil"><ion-icon name="storefront-outline"></ion-icon><ion-label>Perfil</ion-label></ion-segment-button>
          <ion-segment-button value="solicitudes"><ion-icon name="chatbubbles-outline"></ion-icon><ion-label>Solicitudes</ion-label></ion-segment-button>
          <ion-segment-button value="estadisticas"><ion-icon name="stats-chart-outline"></ion-icon><ion-label>Estadísticas</ion-label></ion-segment-button>
          <ion-segment-button value="plan"><ion-icon name="ribbon-outline"></ion-icon><ion-label>Plan</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="contenedor">
        @switch (pestana()) {
          @case ('perfil') { <app-perfil-negocio (irA)="pestana.set($event)"></app-perfil-negocio> }
          @case ('solicitudes') { <app-solicitudes-recibidas></app-solicitudes-recibidas> }
          @case ('estadisticas') { <app-estadisticas></app-estadisticas> }
          @case ('plan') { <app-plan [resultadoPago]="resultadoPago" (irA)="pestana.set($event)"></app-plan> }
        }
      </div>
    </ion-content>
  `,
  styles: [`.badge { position: absolute; top: 4px; right: 2px; font-size: .6rem; }`],
})
export class ProveedorPage {
  api = inject(ApiService);
  private route = inject(ActivatedRoute);

  /** Al regresar de Stripe llega ?pago=ok o ?pago=cancelado */
  resultadoPago = this.route.snapshot.queryParamMap.get('pago');
  pestana = signal<Pestana>((this.route.snapshot.queryParamMap.get('tab') as Pestana) ?? (this.resultadoPago ? 'plan' : 'perfil'));

  ionViewWillEnter(): void {
    this.api.refrescarContador();
    const tab = this.route.snapshot.queryParamMap.get('tab') as Pestana | null;
    if (tab) this.pestana.set(tab);
  }
}
