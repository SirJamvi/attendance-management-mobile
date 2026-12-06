import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CameraDirection, CameraSource } from '@capacitor/camera';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonIcon,
  IonBadge,
  IonCheckbox,
  IonSpinner,
  IonRefresher,
  IonRefresherContent,
  IonModal,
  LoadingController,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cameraOutline,
  checkmarkCircle,
  checkmarkDoneCircleOutline,
  timeOutline,
  alertCircleOutline,
  cubeOutline,
  shieldCheckmarkOutline,
  refreshOutline,
  chevronDownOutline,
  chevronUpOutline,
  closeOutline,
  sendOutline,
  storefrontOutline,
  informationCircleOutline,
} from 'ionicons/icons';

import { BranchBadgeComponent } from 'src/app/components/branch-badge/branch-badge.component';
import { TripConfirmationService } from 'src/app/services/trip-confirmation.service';
import { DriverDepartureTrip } from 'src/app/types/api.types';
import { captureCompressedPhoto } from 'src/app/utils/image-compressor';

@Component({
  selector: 'app-trip-confirmation',
  templateUrl: './trip-confirmation.page.html',
  styleUrls: ['./trip-confirmation.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    BranchBadgeComponent,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonBadge,
    IonCheckbox,
    IonSpinner,
    IonRefresher,
    IonRefresherContent,
    IonModal,
  ],
})
export class TripConfirmationPage implements OnInit {
  private tripService = inject(TripConfirmationService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private loadingCtrl = inject(LoadingController);
  private toastCtrl = inject(ToastController);

  isLoading = true;
  isSubmitting = false;
  errorMsg = '';

  pendingTrips: DriverDepartureTrip[] = [];
  confirmedTrips: DriverDepartureTrip[] = [];
  selectedTrip: DriverDepartureTrip | null = null;
  requestedTripCode: string | null = null;

  tarpaulinChecked = false;
  capturedPhoto: string | null = null;
  showHistoryList = false;

  isPhotoModalOpen = false;
  previewPhotoUrl: string | null = null;

  constructor() {
    addIcons({
      cameraOutline,
      checkmarkCircle,
      checkmarkDoneCircleOutline,
      timeOutline,
      alertCircleOutline,
      cubeOutline,
      shieldCheckmarkOutline,
      refreshOutline,
      chevronDownOutline,
      chevronUpOutline,
      closeOutline,
      sendOutline,
      storefrontOutline,
      informationCircleOutline,
    });
  }

  ngOnInit(): void {
    this.requestedTripCode = this.route.snapshot.queryParamMap.get('trip');
  }

  ionViewWillEnter(): void {
    this.requestedTripCode = this.route.snapshot.queryParamMap.get('trip');
    this.loadTodayTrips();
  }

  loadTodayTrips(event?: any): void {
    if (!event && this.pendingTrips.length === 0 && this.confirmedTrips.length === 0) {
      this.isLoading = true;
    }
    this.errorMsg = '';

    this.tripService.getTodayTrips().subscribe({
      next: (res) => {
        this.isLoading = false;
        if (event) event.target.complete();

        if (!res?.success || !res.data) {
          this.errorMsg = res?.message || 'Gagal memuat data trip keberangkatan.';
          return;
        }

        const allTrips = Array.isArray(res.data.trips) ? res.data.trips : [];
        this.pendingTrips = allTrips.filter((t) => !t.is_confirmed);
        this.confirmedTrips = allTrips.filter((t) => t.is_confirmed);

        if (this.pendingTrips.length > 0) {
          const target = this.requestedTripCode
            ? this.pendingTrips.find((t) => t.delivery_trip_code === this.requestedTripCode)
            : null;
          this.selectTrip(target || this.pendingTrips[0]);
        } else {
          this.selectedTrip = null;
        }
      },
      error: (err) => {
        this.isLoading = false;
        if (event) event.target.complete();
        this.errorMsg = err?.error?.message || 'Tidak dapat terhubung ke server.';
      },
    });
  }

  selectTrip(trip: DriverDepartureTrip): void {
    this.selectedTrip = trip;
    this.tarpaulinChecked = false;
    this.capturedPhoto = null;
  }

  get canSubmit(): boolean {
    if (!this.selectedTrip || this.isSubmitting) {
      return false;
    }
    if (!this.capturedPhoto) {
      return false;
    }
    if (this.selectedTrip.is_tarpaulin_required && !this.tarpaulinChecked) {
      return false;
    }
    return true;
  }

  async takeDeparturePhoto(): Promise<void> {
    try {
      const dataUrl = await captureCompressedPhoto({
        direction: CameraDirection.Rear,
        source: CameraSource.Camera,
        maxWidth: 640,
        quality: 0.55,
      });

      if (dataUrl) {
        this.capturedPhoto = dataUrl;
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      if (message.toLowerCase().includes('cancel')) {
        return;
      }
      await this.showToast('Gagal membuka kamera. Pastikan izin kamera aktif.', 'danger');
    }
  }

  async submitConfirmation(): Promise<void> {
    if (!this.selectedTrip || !this.capturedPhoto) {
      return;
    }
    if (this.selectedTrip.is_tarpaulin_required && !this.tarpaulinChecked) {
      await this.showToast('Centang konfirmasi terpal terlebih dahulu (wajib sebelum jam 18:00 WIB).', 'warning');
      return;
    }

    this.isSubmitting = true;
    const loading = await this.loadingCtrl.create({
      message: 'Menyimpan konfirmasi berangkat...',
    });
    await loading.present();

    this.tripService
      .confirmTrip({
        delivery_trip_code: this.selectedTrip.delivery_trip_code,
        tarpaulin_checked: this.tarpaulinChecked,
        photo: this.capturedPhoto,
        trip_date: this.selectedTrip.trip_date,
      })
      .subscribe({
        next: async (res) => {
          this.isSubmitting = false;
          await loading.dismiss();

          const prep = res?.data?.confirmation?.prep_duration_minutes ?? 0;
          const slaLabel = res?.data?.confirmation?.sla_status === 'late' ? 'Telat >15 mnt' : 'Tepat Waktu';
          await this.showToast(
            `Berangkat terkonfirmasi! (${prep} mnt • ${slaLabel})`,
            'success'
          );

          this.capturedPhoto = null;
          this.tarpaulinChecked = false;
          this.requestedTripCode = null;
          this.loadTodayTrips();

          // Jika tidak ada pending trip tersisa, langsung arahkan ke dashboard agar driver siap jalan
          if (this.pendingTrips.length <= 1) {
            setTimeout(() => {
              this.router.navigate(['/tabs/driver/attendance']);
            }, 600);
          }
        },
        error: async (err) => {
          this.isSubmitting = false;
          await loading.dismiss();
          await this.showToast(
            err?.error?.message || 'Gagal mengirim konfirmasi keberangkatan.',
            'danger'
          );
        },
      });
  }

  openPhotoPreview(url: string | null | undefined): void {
    if (!url) return;
    this.previewPhotoUrl = url;
    this.isPhotoModalOpen = true;
  }

  private async showToast(message: string, color: 'success' | 'warning' | 'danger'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      color,
      duration: 2800,
      position: 'top',
    });
    await toast.present();
  }
}
