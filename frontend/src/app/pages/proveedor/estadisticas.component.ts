import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { DirectorioService } from '../../core/directorio.service';
import { UiService } from '../../core/ui.service';
import { EstadisticasProveedor } from '../../core/models';
import { EstrellasComponent } from '../../components/estrellas/estrellas.component';

/** Visitas y solicitudes del mes para saber si el plan conviene (historia 8) */
@Component({
  selector: 'app-estadisticas',
  standalone: true,
  imports: [DatePipe, IonIcon, EstrellasComponent],
  template: `
    @if (datos(); as d) {
      <div class="kpis">
        <div class="tarjeta kpi"><ion-icon name="eye-outline"></ion-icon><span class="valor">{{ d.visitas_mes }}</span><span class="texto-tenue">Visitas este mes</span></div>
        <div class="tarjeta kpi"><ion-icon name="chatbubbles-outline"></ion-icon><span class="valor">{{ d.solicitudes_mes }}</span><span class="texto-tenue">Solicitudes este mes</span></div>
        <div class="tarjeta kpi"><ion-icon name="checkmark-circle-outline"></ion-icon><span class="valor">{{ d.aceptadas_mes }}</span><span class="texto-tenue">Cotizaciones aceptadas</span></div>
        <div class="tarjeta kpi"><ion-icon name="star-outline"></ion-icon>
          <span class="valor">{{ d.promedio ?? '—' }}</span>
          @if (d.num_resenas) { <app-estrellas [valor]="d.promedio" [total]="d.num_resenas"></app-estrellas> } @else { <span class="texto-tenue">Sin reseñas</span> }
        </div>
      </div>

      <p class="etiqueta-seccion">Últimos 6 meses</p>
      <div class="tarjeta">
        <div class="leyenda"><span class="punto v"></span>Visitas <span class="punto s"></span>Solicitudes</div>
        <div class="grafica" role="img" [attr.aria-label]="'Visitas y solicitudes de los últimos 6 meses'">
          @for (m of d.ultimos_meses; track m.mes) {
            <div class="mes">
              <div class="barras">
                <div class="barra-v" [style.height.%]="alto(m.visitas)" [title]="m.visitas + ' visitas'"><span>{{ m.visitas || '' }}</span></div>
                <div class="barra-s" [style.height.%]="alto(m.solicitudes)" [title]="m.solicitudes + ' solicitudes'"><span>{{ m.solicitudes || '' }}</span></div>
              </div>
              <small>{{ m.mes + '-01' | date: 'MMM' }}</small>
            </div>
          }
        </div>
      </div>
      @if (d.pendientes > 0) {
        <p class="texto-tenue">Tienes {{ d.pendientes }} {{ d.pendientes === 1 ? 'solicitud' : 'solicitudes' }} por responder. Responder rápido aumenta tus contrataciones.</p>
      }
    } @else {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    }
  `,
  styles: [`
    .kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    @media (min-width: 720px) { .kpis { grid-template-columns: repeat(4, 1fr); } }
    .kpi { display: flex; flex-direction: column; gap: 2px; margin: 0; }
    .kpi ion-icon { font-size: 22px; color: var(--ion-color-primary); }
    .valor { font-size: 1.7rem; font-weight: 800; }
    .leyenda { display: flex; align-items: center; gap: 6px; font-size: .8rem; color: var(--ev-texto-tenue); margin-bottom: 8px; }
    .punto { width: 10px; height: 10px; border-radius: 3px; display: inline-block; margin-left: 8px; }
    .punto.v, .barra-v { background: rgba(var(--ion-color-primary-rgb), .35); }
    .punto.s, .barra-s { background: var(--ion-color-primary); }
    .grafica { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; height: 170px; align-items: end; }
    .mes { display: flex; flex-direction: column; align-items: center; height: 100%; gap: 4px; }
    .barras { flex: 1; width: 100%; display: flex; align-items: flex-end; justify-content: center; gap: 3px; }
    .barra-v, .barra-s { width: 40%; max-width: 18px; min-height: 2px; border-radius: 4px 4px 0 0; position: relative; }
    .barras span { position: absolute; top: -16px; left: 50%; transform: translateX(-50%); font-size: .65rem; color: var(--ev-texto-tenue); }
    .mes small { font-size: .72rem; color: var(--ev-texto-tenue); text-transform: capitalize; }
  `],
})
export class EstadisticasComponent implements OnInit {
  private directorio = inject(DirectorioService);
  private ui = inject(UiService);
  datos = signal<EstadisticasProveedor | null>(null);
  private maximo = computed(() => Math.max(1, ...(this.datos()?.ultimos_meses ?? []).map((m) => Math.max(m.visitas, m.solicitudes))));

  ngOnInit(): void {
    this.directorio.estadisticas().subscribe({ next: (d) => this.datos.set(d), error: (e) => this.ui.error(e) });
  }

  alto(n: number): number {
    return Math.round((n / this.maximo()) * 88);
  }
}
