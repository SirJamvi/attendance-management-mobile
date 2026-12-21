import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  IonTabs, IonTabBar, IonTabButton, IonIcon,
  IonLabel, IonRouterOutlet, AlertController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  home, homeOutline, time, timeOutline, calendar, calendarOutline,
  person, personOutline, speedometer, speedometerOutline,
  location, locationOutline, documentText, documentTextOutline,
  addCircle, addCircleOutline, wallet, walletOutline,
  people, peopleOutline, cashOutline, cash,
  gridOutline, close, closeOutline, clipboardOutline,
  checkmarkDoneOutline, statsChartOutline, cubeOutline,
  cardOutline, storefrontOutline
} from 'ionicons/icons';
import { AuthService } from 'src/app/services/auth';
import { RadialMenuService, MenuItem } from 'src/app/services/radial-menu.service';
import { TripConfirmationService } from 'src/app/services/trip-confirmation.service';
import { DriverDepartureTrip, User } from 'src/app/types/api.types';

@Component({
  selector: 'app-tabs',
  templateUrl: './tabs.page.html',
  styleUrls: ['./tabs.page.scss'],
  standalone: true,
  imports: [
    IonTabs, IonTabBar, IonTabButton, IonIcon,
    IonLabel, IonRouterOutlet, CommonModule, FormsModule
  ]
})
export class TabsPage implements OnInit, OnDestroy {

  userRole = '';
  currentUser: User | null = null;
  private userSub?: Subscription;
  private tripNotifSub?: Subscription;
  private isTripAlertOpen = false;

  koMenuItems: MenuItem[] = [
    { label: 'Approval', icon: 'checkmark-done-outline', route: '/tabs/ko/deliveries'           },
    { label: 'Riwayat',  icon: 'time-outline',           route: '/tabs/ko/checksheets/history'   },
    { label: 'Cuti',     icon: 'calendar-outline',       route: '/tabs/ko/leave'                 },
    { label: 'Kasbon',   icon: 'cash-outline',           route: '/cash-advance'                  },
    { label: 'Profil',   icon: 'person-outline',         route: '/tabs/profile'                  },
  ];

  driverMenuItems: MenuItem[] = [
    { label: 'Berangkat',  icon: 'cube-outline',     route: '/tabs/driver/trip-confirmation' },
    { label: 'Pelanggan',  icon: 'people-outline',   route: '/tabs/driver/customers'         },
    { label: 'Kartu nama', icon: 'card-outline',     route: '/tabs/driver/delivery-proof'    },
    { label: 'Riwayat',    icon: 'time-outline',     route: '/tabs/driver/history'           },
    { label: 'Cuti',       icon: 'calendar-outline', route: '/tabs/driver/leave'             },
    { label: 'Kasbon',     icon: 'cash-outline',     route: '/cash-advance'                  },
    { label: 'Profil',     icon: 'person-outline',   route: '/tabs/profile'                  },
  ];

  kasirOnlyMenuItems: MenuItem[] = [
    { label: 'Riwayat', icon: 'time-outline',     route: '/tabs/kasir/checksheets/history' },
    { label: 'Cuti',    icon: 'calendar-outline', route: '/tabs/kasir/leave'               },
    { label: 'Kasbon',  icon: 'cash-outline',     route: '/cash-advance'                   },
    { label: 'Profil',  icon: 'person-outline',   route: '/tabs/profile'                   },
  ];

  salesMenuItems: MenuItem[] = [
    { label: 'Visit',    icon: 'add-circle-outline',     route: '/tabs/sales/visit-create' },
    { label: 'Laporan',  icon: 'document-text-outline',  route: '/tabs/sales/daily-report' },
    { label: 'Riwayat',  icon: 'time-outline',           route: '/tabs/sales/history'      },
    { label: 'Kasbon',   icon: 'cash-outline',           route: '/cash-advance'            },
    { label: 'Profil',   icon: 'person-outline',         route: '/tabs/profile'            },
  ];

  get menuOpen() { return this.radialMenuService.isOpen; }

  get isKoTabMode(): boolean {
    if (this.authService.hasMultipleRoles(this.currentUser)) {
      return this.authService.canAccessKoManagement(this.currentUser) && !this.isKasirOnlyTabMode;
    }
    return this.authService.isKoRole(this.userRole);
  }

  get isKasirOnlyTabMode(): boolean {
    return this.authService.isActiveKasirOnlyMode(this.currentUser)
      && !this.authService.canAccessKoManagement(this.currentUser);
  }

  get isDriverTabMode(): boolean {
    if (this.authService.hasMultipleRoles(this.currentUser)) {
      return this.authService.isActiveDriver(this.currentUser);
    }
    return this.userRole === 'driver';
  }

  get isSalesTabMode(): boolean {
    return !this.isKoTabMode && !this.isKasirOnlyTabMode && !this.isDriverTabMode && this.userRole === 'sales';
  }

  get isKoRole(): boolean {
    return this.isKoTabMode;
  }

  constructor(
    private authService: AuthService,
    private router: Router,
    private radialMenuService: RadialMenuService,
    private tripConfirmationService: TripConfirmationService,
    private alertCtrl: AlertController
  ) {
    addIcons({
      home, homeOutline, time, timeOutline, calendar, calendarOutline,
      person, personOutline, speedometer, speedometerOutline,
      location, locationOutline, documentText, documentTextOutline,
      addCircle, addCircleOutline, wallet, walletOutline,
      people, peopleOutline, cashOutline, cash,
      gridOutline, close, closeOutline, clipboardOutline,
      checkmarkDoneOutline, statsChartOutline, cubeOutline,
      cardOutline, storefrontOutline
    });
  }

  ngOnInit() {
    const user = this.authService.getCurrentUserValue();
    this.currentUser = user;
    this.userRole = user?.role || '';

    this.tripNotifSub = this.tripConfirmationService.newTripDetected$.subscribe((trip) => {
      void this.showNewTripPopup(trip);
    });

    this.userSub = this.authService.getCurrentUser().subscribe((u) => {
      this.currentUser = u;
      if (u?.role) {
        this.userRole = u.role;
      }
      if (this.authService.isActiveDriver(u)) {
        this.tripConfirmationService.startPolling();
      } else {
        this.tripConfirmationService.stopPolling();
      }
    });
  }

  private async showNewTripPopup(trip: DriverDepartureTrip): Promise<void> {
    if (this.isTripAlertOpen || this.router.url.includes('/tabs/driver/trip-confirmation')) {
      return;
    }
    this.isTripAlertOpen = true;

    const tarpNote = trip.is_tarpaulin_required
      ? 'Wajib pasang terpal & foto muatan sebelum berangkat.'
      : 'Sudah ≥18:00 WIB (terpal opsional), foto muatan tetap wajib.';

    const alert = await this.alertCtrl.create({
      header: 'Pesanan Baru Siap Berangkat!',
      subHeader: `${trip.delivery_trip_code} • ${trip.total_balls} Bal (${trip.order_count} Toko)`,
      message: `${tarpNote} Input kasir ${trip.pos_created_at_wib} WIB.`,
      backdropDismiss: false,
      buttons: [
        {
          text: 'Nanti',
          role: 'cancel',
          handler: () => {
            this.isTripAlertOpen = false;
          },
        },
        {
          text: 'Konfirmasi Sekarang',
          handler: () => {
            this.isTripAlertOpen = false;
            void this.router.navigate(['/tabs/driver/trip-confirmation'], {
              queryParams: { trip: trip.delivery_trip_code },
            });
          },
        },
      ],
    });

    await alert.present();
    await alert.onDidDismiss();
    this.isTripAlertOpen = false;
  }

  ngOnDestroy() {
    this.radialMenuService.close();
    this.userSub?.unsubscribe();
    this.tripNotifSub?.unsubscribe();
    this.tripConfirmationService.stopPolling();
  }

  /**
   * Menampilkan atau menutup bottom sheet menu navigasi sekali ketuk
   */
  toggleMenu() {
    if (this.menuOpen) {
      this.radialMenuService.close();
    } else {
      let items = this.salesMenuItems;
      if (this.isKasirOnlyTabMode) {
        items = this.kasirOnlyMenuItems;
      } else if (this.isKoTabMode) {
        items = this.koMenuItems;
      } else if (this.isDriverTabMode) {
        items = this.authService.isActiveDriverWithKasir(this.currentUser)
          ? [
              { label: 'Tugas Kasir', icon: 'storefront-outline', route: '/tabs/driver/kasir-jobs' },
              ...this.driverMenuItems,
            ]
          : this.driverMenuItems;
      }

      this.radialMenuService.open(items, (route) => {
        this.router.navigateByUrl(route);
      });
    }
  }

  /**
   * Tutup bottom sheet saat tab lain disentuh / berpindah
   */
  onTabChange() {
    if (this.menuOpen) {
      this.radialMenuService.close();
    }
  }
}
