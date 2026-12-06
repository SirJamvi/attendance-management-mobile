// app.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonApp, IonRouterOutlet, IonIcon, Platform } from '@ionic/angular/standalone';
import { Subscription } from 'rxjs';
import { addIcons } from 'ionicons';
import {
  close, closeOutline, gridOutline, peopleOutline, cardOutline,
  timeOutline, calendarOutline, cashOutline, personOutline,
  addCircleOutline, documentTextOutline
} from 'ionicons/icons';
import { RadialMenuService, MenuItem } from './services/radial-menu.service';
import { OtaUpdateService } from './services/ota-update.service';
import { WhatsNewService } from './services/whats-new.service';
import { AuthService } from './services/auth';
import { WhatsNewOverlayComponent } from './components/whats-new-overlay/whats-new-overlay.component';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: true,
  imports: [IonApp, IonRouterOutlet, IonIcon, CommonModule, WhatsNewOverlayComponent]
})
export class AppComponent implements OnInit, OnDestroy {

  private backButtonSub?: Subscription;
  private authUserSub?: Subscription;

  constructor(
    public radialMenu: RadialMenuService,
    private platform: Platform,
    private otaService: OtaUpdateService,
    private whatsNew: WhatsNewService,
    private authService: AuthService
  ) {
    addIcons({
      close,
      closeOutline,
      gridOutline,
      peopleOutline,
      cardOutline,
      timeOutline,
      calendarOutline,
      cashOutline,
      personOutline,
      addCircleOutline,
      documentTextOutline
    });
  }

  ngOnInit() {
    // Inisialisasi OTA Live Update di background
    this.otaService.init();

    // Tampilkan pengumuman pembaruan wajib 15 detik sekali per akun & versi (hanya setelah login)
    this.authUserSub = this.authService.getCurrentUser().subscribe((user) => {
      if (user?.id) {
        void this.whatsNew.checkAndShow(user.id);
      } else {
        this.whatsNew.resetOnLogout();
      }
    });

    // Intersep tombol back hardware Android saat overlay info pembaruan / menu sheet terbuka
    this.backButtonSub = this.platform.backButton.subscribeWithPriority(10000, (processNextHandler) => {
      if (this.whatsNew.isOpen) {
        return;
      }
      if (this.radialMenu.isOpen) {
        this.radialMenu.close();
      } else {
        processNextHandler();
      }
    });
  }

  ngOnDestroy() {
    this.backButtonSub?.unsubscribe();
    this.authUserSub?.unsubscribe();
  }

  closeMenu() {
    this.radialMenu.close();
  }

  selectItem(item: MenuItem) {
    this.radialMenu.navigate(item.route);
  }
}
