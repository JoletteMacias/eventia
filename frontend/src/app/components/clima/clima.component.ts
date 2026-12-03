import { Component, Input } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { Clima } from '../../core/models';

/** Tarjeta con el pronóstico de OpenWeather para el día del evento */
@Component({
  selector: 'app-clima',
  standalone: true,
  imports: [IonIcon],
  template: `
    @if (clima?.disponible) {
      @let c = clima!;
      <div class="clima" [class.compacto]="compacto">
        <img [src]="c.icono_url" [alt]="c.descripcion" width="64" height="64" />
        <div class="principal">
          <span class="temp">{{ c.temperatura }}°</span>
          <div>
            <strong>{{ c.descripcion }}</strong>
            <small>Mín. {{ c.minima }}° · Máx. {{ c.maxima }}° · {{ c.hora_pronostico }} h</small>
          </div>
        </div>
        <div class="datos">
          <span><ion-icon name="umbrella-outline"></ion-icon>{{ c.prob_lluvia_dia }} %</span>
          <span><ion-icon name="water-outline"></ion-icon>{{ c.humedad }} %</span>
          <span><ion-icon name="flag-outline"></ion-icon>{{ c.viento_kmh }} km/h</span>
        </div>
        @if (c.consejo) { <p class="consejo">{{ c.consejo }}</p> }
        <p class="fuente">Pronóstico de OpenWeather@if (c.aproximado && c.ciudad) { para {{ c.ciudad }} (marca el lugar en el mapa para mayor precisión)}</p>
      </div>
    } @else if (clima && mostrarMotivo) {
      <div class="clima vacio">
        <ion-icon name="partly-sunny-outline"></ion-icon>
        <span>{{ clima.motivo }}@if (clima.faltan_dias) { (faltan {{ clima.faltan_dias }} {{ clima.faltan_dias === 1 ? 'día' : 'días' }})}.</span>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .clima { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; align-items: center; padding: 14px 16px;
      border-radius: 16px; background: linear-gradient(135deg, rgba(var(--ion-color-primary-rgb), .1), rgba(var(--ion-color-primary-rgb), .02));
      border: 1px solid var(--ev-borde); }
    .clima img { grid-row: span 2; width: 64px; height: 64px; }
    .principal { display: flex; align-items: center; gap: 10px; }
    .temp { font-size: 2rem; font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
    .principal strong { display: block; }
    .principal small, .fuente { color: var(--ev-texto-tenue); font-size: .78rem; }
    .datos { display: flex; gap: 14px; flex-wrap: wrap; font-size: .85rem; color: var(--ev-texto-tenue); }
    .datos span { display: inline-flex; align-items: center; gap: 4px; }
    .datos ion-icon { color: var(--ion-color-primary); }
    .consejo { grid-column: 1 / -1; margin: 6px 0 0; font-weight: 600; font-size: .9rem; }
    .fuente { grid-column: 1 / -1; margin: 2px 0 0; }
    .vacio { display: flex; gap: 10px; grid-template-columns: none; color: var(--ev-texto-tenue); font-size: .88rem; }
    .vacio ion-icon { font-size: 22px; color: var(--ion-color-primary); flex: 0 0 auto; }
    .compacto { padding: 12px; }
  `],
})
export class ClimaComponent {
  @Input() clima: Clima | null | undefined = null;
  /** En el resumen del organizador se explica por qué no hay pronóstico; en la invitación no */
  @Input() mostrarMotivo = false;
  @Input() compacto = false;
}
