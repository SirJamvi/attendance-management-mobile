import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonButton, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  sparklesOutline,
  cameraOutline,
  shieldCheckmarkOutline,
  notificationsOutline,
  statsChartOutline,
  eyeOutline,
  lockClosedOutline,
  checkmarkCircleOutline,
  timeOutline,
} from 'ionicons/icons';
import { WhatsNewService } from 'src/app/services/whats-new.service';

@Component({
  selector: 'app-whats-new-overlay',
  templateUrl: './whats-new-overlay.component.html',
  styleUrls: ['./whats-new-overlay.component.scss'],
  standalone: true,
  imports: [CommonModule, IonButton, IonIcon],
})
export class WhatsNewOverlayComponent {
  readonly whatsNew = inject(WhatsNewService);

  constructor() {
    addIcons({
      sparklesOutline,
      cameraOutline,
      shieldCheckmarkOutline,
      notificationsOutline,
      statsChartOutline,
      eyeOutline,
      lockClosedOutline,
      checkmarkCircleOutline,
      timeOutline,
    });
  }

  onAcknowledge(): void {
    void this.whatsNew.acknowledgeAndClose();
  }
}
