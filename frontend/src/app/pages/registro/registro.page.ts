import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton, IonContent, IonIcon, IonInput, IonInputPasswordToggle, IonSelect, IonSelectOption, IonSpinner,
} from '@ionic/angular/standalone';
import { AuthService } from '../../core/auth.service';
import { UiService } from '../../core/ui.service';
import { ETIQUETAS, Rol, TipoCuenta } from '../../core/models';
import { inicioPorRol } from '../../core/auth.guard';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IonContent, IonInput, IonInputPasswordToggle, IonButton, IonIcon, IonSpinner, IonSelect, IonSelectOption],
  templateUrl: './registro.page.html',
  styleUrls: ['../auth.scss'],
})
export class RegistroPage {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private ui = inject(UiService);

  cargando = signal(false);
  tiposCuenta = Object.entries(ETIQUETAS.tipoCuenta) as [TipoCuenta, string][];

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    telefono: ['', [Validators.maxLength(20)]],
    rol: ['organizador' as Rol],
    tipo_cuenta: ['personal' as TipoCuenta],
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72), Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,72}$/)]],
    confirmar_password: ['', [Validators.required]],
    acepta_privacidad: [false, [Validators.requiredTrue]],
    version_aviso: ['2026-10-25'],
  });

  registrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.form.controls.password.value !== this.form.controls.confirmar_password.value) {
      this.ui.toast('Las contraseñas no coinciden');
      return;
    }
    this.cargando.set(true);
    this.auth.registro(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.cargando.set(false);
        this.ui.toast(res.usuario.rol === 'proveedor' ? 'Cuenta creada. Ahora completa tu perfil' : 'Cuenta creada. Bienvenido a Eventia');
        this.router.navigateByUrl(inicioPorRol(res.usuario.rol), { replaceUrl: true });
      },
      error: (e) => {
        this.cargando.set(false);
        this.ui.error(e);
      },
    });
  }
}
