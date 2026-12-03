import { Component, effect, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline, alertCircleOutline, arrowBackOutline, barChartOutline, briefcaseOutline, calendarOutline,
  callOutline, cashOutline, checkmarkCircle, checkmarkCircleOutline, checkmarkDoneOutline, closeCircleOutline,
  closeOutline, copyOutline, createOutline, ellipseOutline, logOutOutline, locationOutline, mailOutline,
  notificationsOutline, peopleOutline, personCircleOutline, personOutline, receiptOutline, saveOutline,
  searchOutline, shareSocialOutline, timeOutline, trashOutline, walletOutline, listOutline, sparklesOutline,
  eyeOutline, eyeOffOutline, logoWhatsapp, homeOutline, documentTextOutline, locateOutline, navigateOutline,
  cloudUploadOutline, imageOutline, sendOutline, refreshOutline, warningOutline, keyOutline, downloadOutline,
  chatbubbleOutline, attachOutline, mapOutline, linkOutline, closeCircle, phonePortraitOutline,
  storefrontOutline, chevronForwardOutline, star, starOutline, starHalf, ribbonOutline, chatbubblesOutline, cardOutline, statsChartOutline, globeOutline, imagesOutline, appsOutline, businessOutline, restaurantOutline, cameraOutline, musicalNotesOutline, flowerOutline, iceCreamOutline, cubeOutline, happyOutline,
 umbrellaOutline, waterOutline, flagOutline, partlySunnyOutline, alarmOutline, cloudDoneOutline, cloudOfflineOutline, pulseOutline,
} from 'ionicons/icons';
import { AuthService } from './core/auth.service';
import { PushService } from './core/push.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
  template: `
    <ion-app>
      <ion-router-outlet></ion-router-outlet>
    </ion-app>
  `,
})
export class AppComponent {
  private auth = inject(AuthService);
  private push = inject(PushService);

  constructor() {
    // Al iniciar sesión se registra el dispositivo para recibir notificaciones push
    effect(() => {
      if (this.auth.autenticado()) {
        void this.push.activar();
      }
    });

    addIcons({
      addOutline, alertCircleOutline, arrowBackOutline, barChartOutline, briefcaseOutline, calendarOutline,
      callOutline, cashOutline, checkmarkCircle, checkmarkCircleOutline, checkmarkDoneOutline, closeCircleOutline,
      closeOutline, copyOutline, createOutline, ellipseOutline, logOutOutline, locationOutline, mailOutline,
      notificationsOutline, peopleOutline, personCircleOutline, personOutline, receiptOutline, saveOutline,
      searchOutline, shareSocialOutline, timeOutline, trashOutline, walletOutline, listOutline, sparklesOutline,
      eyeOutline, eyeOffOutline, logoWhatsapp, homeOutline, documentTextOutline, locateOutline, navigateOutline,
      cloudUploadOutline, imageOutline, sendOutline, refreshOutline, warningOutline, keyOutline, downloadOutline,
      chatbubbleOutline, attachOutline, mapOutline, linkOutline, closeCircle, phonePortraitOutline,
      storefrontOutline, chevronForwardOutline, star, starOutline, starHalf, ribbonOutline, chatbubblesOutline, cardOutline, statsChartOutline, globeOutline, imagesOutline, appsOutline, businessOutline, restaurantOutline, cameraOutline, musicalNotesOutline, flowerOutline, iceCreamOutline, cubeOutline, happyOutline,
      umbrellaOutline, waterOutline, flagOutline, partlySunnyOutline, alarmOutline, cloudDoneOutline, cloudOfflineOutline, pulseOutline,
    });
  }
}
