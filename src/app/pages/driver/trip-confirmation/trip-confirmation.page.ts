import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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
import { KtpCargoCameraComponent } from 'src/app/components/ktp-cargo-camera/ktp-cargo-camera.component';
import { TarpAiValidationResult, TarpAiValidatorService } from 'src/app/services/tarp-ai-validator.service';
import { TripConfirmationService } from 'src/app/services/trip-confirmation.service';
import { DriverDepartureTrip } from 'src/app/types/api.types';

@Component({
  selector: 'app-trip-confirmation',
  templateUrl: './trip-confirmation.page.html',
  styleUrls: ['./trip-confirmation.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    BranchBadgeComponent,
    KtpCargoCameraComponent,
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
  private tarpAi = inject(TarpAiValidatorService);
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

  isKtpCameraOpen = false;
  isAnalyzingAi = false;
  aiResult: TarpAiValidationResult | null = null;
  aiFailedAttempts = 0;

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
    void this.tarpAi.preload();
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
    this.aiResult = null;
    this.aiFailedAttempts = 0;
  }

  get isAiBlocked(): boolean {
    return (
      this.isAnalyzingAi ||
      (this.aiResult !== null && !this.aiResult.passed && this.aiFailedAttempts < 3)
    );
  }

  get canSubmit(): boolean {
    if (!this.selectedTrip || this.isSubmitting || this.isAnalyzingAi) {
      return false;
    }
    if (!this.capturedPhoto) {
      return false;
    }
    if (this.isAiBlocked) {
      return false;
    }
    if (this.selectedTrip.is_tarpaulin_required && !this.tarpaulinChecked) {
      return false;
    }
    return true;
  }

  async takeDeparturePhoto(): Promise<void> {
    this.isKtpCameraOpen = true;
  }

  async onKtpPhotoCaptured(dataUrl: string): Promise<void> {
    this.isKtpCameraOpen = false;
    this.capturedPhoto = dataUrl;
    await this.runAiValidation(dataUrl);
  }

  onKtpCameraCancelled(): void {
    this.isKtpCameraOpen = false;
  }

  private async runAiValidation(dataUrl: string): Promise<void> {
    if (!this.selectedTrip) return;

    this.isAnalyzingAi = true;
    this.aiResult = null;

    try {
      const result = await this.tarpAi.validatePhoto(dataUrl, this.selectedTrip.is_tarpaulin_required);
      this.aiResult = result;

      if (!result.passed) {
        this.aiFailedAttempts += 1;
        if (this.aiFailedAttempts < 3) {
          await this.showToast(
            `Foto ditolak AI (${this.aiFailedAttempts}/2): ${result.reason}`,
            'warning'
          );
        } else {
          await this.showToast(
            'Percobaan ke-3: foto tetap bisa dikirim dengan status MERAH untuk review KO.',
            'warning'
          );
        }
      }
    } finally {
      this.isAnalyzingAi = false;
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
        ai_prediction: this.aiResult?.prediction ?? null,
        ai_confidence: this.aiResult?.confidence ?? null,
        ai_status: this.aiResult ? this.aiResult.status : 'unverified',
        ai_retry_count: this.aiFailedAttempts,
        ai_reason: this.aiResult?.reason ?? null,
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
          this.aiResult = null;
          this.aiFailedAttempts = 0;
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
