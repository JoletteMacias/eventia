import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';

/** Calificación con estrellas: solo lectura o seleccionable (para dejar reseña) */
@Component({
  selector: 'app-estrellas',
  standalone: true,
  imports: [IonIcon],
  template: `
    <span class="estrellas" [class.editable]="editable" [attr.aria-label]="(valor ?? 0) + ' de 5 estrellas'">
      @for (i of [1, 2, 3, 4, 5]; track i) {
        <ion-icon [name]="icono(i)" (click)="elegir(i)" [attr.role]="editable ? 'button' : null"></ion-icon>
      }
      @if (mostrarNumero && valor !== null) { <b>{{ valor.toFixed(1) }}</b> }
      @if (total !== null) { <small>({{ total }})</small> }
    </span>
  `,
  styles: [`
    .estrellas { display: inline-flex; align-items: center; gap: 1px; color: var(--ev-oro); font-size: var(--tam, 15px); }
    .estrellas.editable ion-icon { font-size: 30px; cursor: pointer; padding: 2px; }
    b { margin-left: 4px; color: var(--ev-texto); font-size: .85rem; }
    small { margin-left: 3px; color: var(--ev-texto-tenue); font-size: .75rem; }
  `],
})
export class EstrellasComponent {
  @Input() valor: number | null = null;
  @Input() total: number | null = null;
  @Input() editable = false;
  @Input() mostrarNumero = false;
  @Output() cambio = new EventEmitter<number>();

  icono(i: number): string {
    const v = this.valor ?? 0;
    return v >= i ? 'star' : v >= i - 0.5 ? 'star-half' : 'star-outline';
  }

  elegir(i: number): void {
    if (!this.editable) return;
    this.valor = i;
    this.cambio.emit(i);
  }
}
