import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { DirectorioService } from '../../core/directorio.service';
import { UiService } from '../../core/ui.service';
import { PlanProveedor } from '../../core/models';

/** Plan mensual de $250: el perfil sale destacado en las búsquedas (historia 2) */
@Component({
  selector: 'app-plan',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, IonButton, IonIcon, IonSpinner],
  template: `
    @if (plan(); as p) {
      <div class="tarjeta plan" [class.activo]="p.activo">
        <div class="cab">
          <ion-icon name="ribbon-outline"></ion-icon>
          <div>
            <h2>Plan destacado</h2>
            <p class="precio">{{ p.precio | currency: 'MXN':'symbol-narrow':'1.0-0' }} <small>/ {{ p.dias }} días</small></p>
          </div>
        </div>
        <ul>
          <li><ion-icon name="checkmark-circle-outline"></ion-icon>Apareces primero en las búsquedas de tu categoría</li>
          <li><ion-icon name="checkmark-circle-outline"></ion-icon>Insignia "Destacado" en tu perfil</li>
          <li><ion-icon name="checkmark-circle-outline"></ion-icon>Recibes solicitudes de cotización directas</li>
        </ul>
        @if (p.activo) {
          <p class="vigente"><ion-icon name="checkmark-circle"></ion-icon>Activo hasta el {{ p.destacado_hasta!.replace(' ', 'T') | date: "d 'de' MMMM 'de' y" }}</p>
        }
        <ion-button expand="block" (click)="pagar()" [disabled]="pagando()">
          @if (pagando()) { <ion-spinner name="crescent"></ion-spinner> }
          @else { <ion-icon slot="start" name="card-outline"></ion-icon>{{ p.activo ? 'Renovar un mes más' : 'Contratar por ' + (p.precio | currency: 'MXN':'symbol-narrow':'1.0-0') }} }
        </ion-button>
        <small class="texto-tenue nota">
          @if (p.metodo === 'stripe') { Pagarás en la página segura de Stripe; Eventia no guarda datos de tu tarjeta. }
          @else { Modo de prueba: el pago se simula y se activa al instante (configura Stripe en el .env para cobrar de verdad). }
        </small>
      </div>

      @if (p.pagos.length) {
        <p class="etiqueta-seccion">Historial de pagos</p>
        <div class="tarjeta historial">
          @for (x of p.pagos; track x.id) {
            <div class="pago">
              <div><strong>{{ x.monto | currency: 'MXN':'symbol-narrow':'1.0-0' }}</strong>
                <small class="texto-tenue">{{ x.creado_en.replace(' ', 'T') | date: 'd MMM y' }} · {{ x.metodo === 'stripe' ? 'Tarjeta (Stripe)' : 'Simulado' }}</small></div>
              <span class="estado" [class.ok]="x.estado === 'pagado'" [class.alerta]="x.estado === 'pendiente'" [class.peligro]="x.estado === 'fallido'">{{ x.estado }}</span>
            </div>
          }
        </div>
      }
    } @else if (sinPerfil()) {
      <div class="vacio">
        <ion-icon name="storefront-outline"></ion-icon>
        <p>Primero crea y publica tu perfil para contratar el plan.</p>
        <ion-button (click)="irA.emit('perfil')">Completar perfil</ion-button>
      </div>
    } @else {
      <p class="texto-tenue ion-text-center">Cargando...</p>
    }
  `,
  styles: [`
    .plan { border: 1.5px solid var(--ev-borde); }
    .plan.activo { border-color: var(--ev-oro); }
    .cab { display: flex; gap: 12px; align-items: center; }
    .cab > ion-icon { font-size: 40px; color: var(--ev-oro); }
    .cab h2 { margin: 0; font-size: 1.2rem; font-weight: 800; }
    .precio { margin: 2px 0 0; font-size: 1.6rem; font-weight: 800; color: var(--ion-color-primary); }
    .precio small { font-size: .85rem; color: var(--ev-texto-tenue); font-weight: 600; }
    ul { list-style: none; padding: 0; margin: 14px 0; display: flex; flex-direction: column; gap: 8px; }
    li { display: flex; gap: 8px; align-items: flex-start; font-size: .92rem; }
    li ion-icon { color: var(--ion-color-success); font-size: 18px; flex: 0 0 auto; margin-top: 1px; }
    .vigente { display: flex; gap: 6px; align-items: center; color: var(--ion-color-success); font-weight: 700; }
    .nota { display: block; margin-top: 8px; text-align: center; }
    .historial { padding: 4px 14px; }
    .pago { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--ev-borde); }
    .pago:last-child { border-bottom: 0; }
    .pago div { display: flex; flex-direction: column; }
  `],
})
export class PlanComponent implements OnInit {
  @Input() resultadoPago: string | null = null;
  @Output() irA = new EventEmitter<'perfil'>();

  private directorio = inject(DirectorioService);
  private ui = inject(UiService);

  plan = signal<PlanProveedor | null>(null);
  sinPerfil = signal(false);
  pagando = signal(false);

  ngOnInit(): void {
    this.cargar();
    if (this.resultadoPago === 'ok') this.ui.toast('Pago recibido. Tu plan se activará en unos segundos.');
    if (this.resultadoPago === 'cancelado') this.ui.toast('Pago cancelado', 'medium');
  }

  cargar(): void {
    this.directorio.plan().subscribe({
      next: (p) => this.plan.set(p),
      error: (e) => { if (e?.status === 409) this.sinPerfil.set(true); else this.ui.error(e); },
    });
  }

  pagar(): void {
    this.pagando.set(true);
    this.directorio.pagarPlan().subscribe({
      next: (r) => {
        if (r.metodo === 'stripe' && r.url) {
          window.location.href = r.url; // página de pago de Stripe
          return;
        }
        this.pagando.set(false);
        this.ui.toast('¡Plan activado! Tu perfil ya sale destacado');
        this.cargar();
      },
      error: (e) => { this.pagando.set(false); this.ui.error(e); },
    });
  }
}
