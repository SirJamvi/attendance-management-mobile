import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonContent, IonItem, IonLabel,
  IonInput, IonButton, IonIcon, IonText, IonSpinner,
  ToastController, AlertController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { eye, eyeOff, eyeOutline, eyeOffOutline, logIn, logoGoogle, storefrontOutline } from 'ionicons/icons';

import { AuthService } from 'src/app/services/auth';
import { Storage } from 'src/app/services/storage';
import { BranchService } from 'src/app/services/branch.service';
import { AttendanceService } from 'src/app/services/attendance';
import { AudioNotificationService } from 'src/app/services/audio-notification.service';
import { OtaUpdateService } from 'src/app/services/ota-update.service';
import { APP_VERSION } from 'src/environments/app-version';
import { BranchSelectModalComponent } from 'src/app/components/branch-select-modal/branch-select-modal.component';
import { DriverDutySetupModalComponent } from 'src/app/components/driver-duty-setup-modal/driver-duty-setup-modal.component';
import { DutyRoleSelectModalComponent } from 'src/app/components/duty-role-select-modal/duty-role-select-modal.component';
import { Branch, DutyRoleOption, User, OperationalShift } from 'src/app/types/api.types';
import { environment } from 'src/environments/environment';
import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';

declare const google: any;

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonItem, IonLabel, IonInput, IonButton, IonIcon, IonText, IonSpinner,
    BranchSelectModalComponent,
    DriverDutySetupModalComponent,
    DutyRoleSelectModalComponent
  ]
})
export class LoginPage implements OnInit {
  private storage = inject(Storage);
  private alertCtrl = inject(AlertController);
  private branchService = inject(BranchService);
  private attendanceService = inject(AttendanceService);
  private audioService = inject(AudioNotificationService);
  private otaService = inject(OtaUpdateService);

  readonly appVersion$ = this.otaService.version$;
  readonly fallbackVersion = APP_VERSION;

  username = '';
  password = '';
  isSubmitting = false;
  isGoogleSubmitting = false;
  showPassword = false;
  errorMessage = '';

  // State Pop-up Pemilihan Mode Tugas Harian (Multi-Role)
  isDutyRoleModalOpen = false;
  isSavingDutyRole = false;
  dutyRoleOptions: DutyRoleOption[] = [];
  selectedDutyRoles: string[] = [];

  // State Pop-up Pemilihan Cabang Pasca-Login (KO / Kasir / Sales)
  isBranchModalOpen = false;
  branches: Branch[] = [];
  selectedBranchId: number | null = null;
  pendingUser: User | null = null;

  // State Pop-up 2-Langkah Driver Pasca-Login (Cabang + Shift)
  isDriverDutyModalOpen = false;
  shifts: OperationalShift[] = [];
  scheduledShiftId: number | null = null;
  scheduledShiftName: string | null = null;
  isDayOff = false;
  selectedShiftId: number | null = null;
  shiftNote = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController
  ) {
    addIcons({ eye, eyeOff, eyeOutline, eyeOffOutline, logIn, logoGoogle, storefrontOutline });
  }

  ngOnInit() {}

  ionViewDidEnter() {
    this.audioService.playLoginSplashSound();
  }

  togglePassword(event?: Event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    this.showPassword = !this.showPassword;
  }

  async onLogin() {
    if (!this.username || !this.password) {
      this.errorMessage = 'Username/Nama/Email dan Password wajib diisi.';
      return;
    }

    this.username = this.username.trim();
    this.password = this.password.trim();

    this.isSubmitting = true;
    this.errorMessage = '';
    this.audioService.playLoginSplashSound();

    this.authService.login(this.username, this.password).subscribe({
      next: async (response) => {
        this.isSubmitting = false;

        if (response.success && response.data?.user) {
          const savedToken = await this.storage.getToken();
          if (!savedToken) {
            await this.showToast('Error: Token tidak tersimpan. Coba login lagi.', 'danger');
            return;
          }

          await this.handlePostLoginSuccess(response.data.user);
        } else {
          this.errorMessage = response.message || 'Login gagal.';
        }
      },
      error: async (err) => {
        this.isSubmitting = false;
        console.error('❌ Login error:', err);

        // Role Guard: HTTP 403 WEB_ONLY_ROLE (Owner / Admin)
        if (err.status === 403 && err.error?.data?.code === 'WEB_ONLY_ROLE') {
          const webOnlyMsg = 'Akun Owner/Admin hanya dapat diakses melalui Website Monitoring.';
          this.errorMessage = webOnlyMsg;
          await this.showRoleGuardAlert(webOnlyMsg);
          return;
        }

        if (err.status === 403) {
          const forbiddenMsg =
            err.error?.data?.error ||
            err.error?.message ||
            'Akun Anda dinonaktifkan atau tidak memiliki izin akses mobile.';
          this.errorMessage = forbiddenMsg;
          await this.showRoleGuardAlert(forbiddenMsg);
          return;
        }

        let apiMsg = 'Login gagal. Periksa koneksi atau kredensial Anda.';
        if (err.status === 0 || err.name === 'TimeoutError' || err.status === 408) {
          apiMsg = 'Gagal terhubung ke server. Periksa koneksi internet Anda atau coba beberapa saat lagi.';
        } else if (err.status === 401) {
          apiMsg =
            err.error?.data?.error ||
            (err.error?.message && err.error?.message !== 'Unauthorized.'
              ? err.error.message
              : 'Username atau Password salah. Silakan periksa kembali.');
        } else if (err.status === 422) {
          apiMsg = err.error?.message || 'Data login tidak lengkap.';
        } else {
          apiMsg = err.error?.data?.error || err.error?.message || apiMsg;
        }

        this.errorMessage = apiMsg;
        await this.showToast(apiMsg, 'danger');
      }
    });
  }

  async onGoogleLogin() {
    this.errorMessage = '';
    this.audioService.playLoginSplashSound();
    const clientId = environment.googleClientId;

    // Jika berjalan pada platform native (Android / iOS)
    if (Capacitor.isNativePlatform()) {
      await this.nativeGoogleLogin(clientId);
      return;
    }

    // Jika berjalan pada browser web
    if (clientId && typeof window !== 'undefined') {
      await this.triggerGoogleOneTap(clientId);
    } else {
      // Tampilkan dialog Google ID Token atau panduan jika belum di-set
      await this.showGoogleTokenPrompt();
    }
  }

  private async nativeGoogleLogin(clientId: string) {
    if (!clientId) {
      await this.showToast('Google Client ID belum dikonfigurasi.', 'warning');
      return;
    }

    this.isGoogleSubmitting = true;
    try {
      await SocialLogin.initialize({
        google: {
          webClientId: clientId,
        },
      });

      const res = await SocialLogin.login({
        provider: 'google',
        options: {
          style: 'bottom',
        },
      });

      let idToken: string | null = null;
      if (res?.result && 'idToken' in res.result) {
        idToken = res.result.idToken;
      }

      if (idToken) {
        this.processGoogleLogin(idToken);
      } else {
        this.isGoogleSubmitting = false;
        await this.showToast('Gagal memperoleh token autentikasi Google.', 'warning');
      }
    } catch (err: any) {
      this.isGoogleSubmitting = false;
      console.error('❌ Native Google Login error:', err);
      const errMsg = err?.message || err?.code || 'Login Google dibatalkan atau terjadi kesalahan.';
      if (typeof errMsg === 'string' && (errMsg.toLowerCase().includes('cancel') || errMsg.toLowerCase().includes('user_cancel') || errMsg.includes('16'))) {
        return;
      }
      await this.showToast(`Login Google gagal: ${errMsg}`, 'danger');
    }
  }

  private async triggerGoogleOneTap(clientId: string) {
    this.isGoogleSubmitting = true;
    try {
      await this.loadGoogleScript();

      if (typeof google !== 'undefined' && google.accounts?.id) {
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (response: any) => {
            if (response?.credential) {
              this.processGoogleLogin(response.credential);
            } else {
              this.isGoogleSubmitting = false;
            }
          },
        });
        google.accounts.id.prompt((notification: any) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            this.isGoogleSubmitting = false;
            this.showGoogleTokenPrompt();
          }
        });
      } else {
        this.isGoogleSubmitting = false;
        await this.showGoogleTokenPrompt();
      }
    } catch (e) {
      this.isGoogleSubmitting = false;
      await this.showGoogleTokenPrompt();
    }
  }

  private loadGoogleScript(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (typeof google !== 'undefined' && google.accounts) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = (err) => reject(err);
      document.body.appendChild(script);
    });
  }

  private async showGoogleTokenPrompt() {
    const alert = await this.alertCtrl.create({
      header: 'Masuk dengan Google',
      message: 'Masukkan ID Token Google akun Anda untuk otentikasi:',
      inputs: [
        {
          name: 'id_token',
          type: 'textarea',
          placeholder: 'Tempel Google id_token di sini...',
        },
      ],
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Masuk',
          handler: (data) => {
            const token = (data?.id_token || '').trim();
            if (token) {
              this.processGoogleLogin(token);
              return true;
            }
            this.showToast('ID Token Google tidak boleh kosong.', 'warning');
            return false;
          },
        },
      ],
    });
    await alert.present();
  }

  private processGoogleLogin(idToken: string) {
    this.isGoogleSubmitting = true;
    this.errorMessage = '';

    this.authService.loginWithGoogle(idToken).subscribe({
      next: async (response) => {
        this.isGoogleSubmitting = false;
        if (response.success && response.data?.user) {
          await this.handlePostLoginSuccess(response.data.user);
        } else {
          this.errorMessage = response.message || 'Login Google gagal.';
        }
      },
      error: async (err) => {
        this.isGoogleSubmitting = false;
        console.error('❌ Google Login error:', err);

        if (err.status === 403 && err.error?.data?.code === 'WEB_ONLY_ROLE') {
          const webOnlyMsg = 'Akun Owner/Admin hanya dapat diakses melalui Website Monitoring.';
          this.errorMessage = webOnlyMsg;
          await this.showRoleGuardAlert(webOnlyMsg);
          return;
        }

        let msg = 'Login Google gagal diverifikasi di server.';
        if (err.status === 0 || err.name === 'TimeoutError' || err.status === 408) {
          msg = 'Gagal terhubung ke server. Periksa koneksi internet Anda.';
        } else if (err.status === 401) {
          msg = err.error?.data?.error || err.error?.message || 'Autentikasi Google ditolak.';
        } else if (err.status === 404) {
          msg = err.error?.message || 'Akun Google tidak terdaftar di sistem.';
        } else if (err.status === 403) {
          msg = err.error?.data?.error || err.error?.message || 'Akun Anda dinonaktifkan atau tidak memiliki izin akses mobile.';
        } else {
          msg = err.error?.data?.error || err.error?.message || msg;
        }
        this.errorMessage = msg;
        await this.showToast(msg, 'danger');
      }
    });
  }

  async redirectUser(user: User) {
    await this.handlePostLoginSuccess(user);
  }

  private async handlePostLoginSuccess(user: User) {
    if (this.authService.isWebOnlyRole(user.role)) {
      const msg = 'Akun Owner/Admin hanya dapat diakses melalui Website Monitoring.';
      this.errorMessage = msg;
      await this.authService.logout();
      await this.showRoleGuardAlert(msg);
      return;
    }

    this.pendingUser = user;

    // Jika user memiliki lebih dari 1 role & belum terkunci Check-In, minta pilih mode tugas dulu
    if (
      user.has_multiple_roles &&
      !user.duty_role_locked &&
      Array.isArray(user.available_duty_modes) &&
      user.available_duty_modes.length > 1
    ) {
      this.dutyRoleOptions = user.available_duty_modes;
      this.selectedDutyRoles = user.active_duty_roles ?? user.all_roles ?? [user.role];
      this.isDutyRoleModalOpen = true;
      return;
    }

    await this.continuePostLoginBranchSetup(user);
  }

  onDutyRoleConfirmed(option: DutyRoleOption) {
    if (!this.pendingUser || this.isSavingDutyRole) return;
    this.isSavingDutyRole = true;

    this.attendanceService.updateDutyRoles(option.roles).subscribe({
      next: async (res) => {
        this.isSavingDutyRole = false;
        this.isDutyRoleModalOpen = false;

        const data = res?.data;
        const updatedRoles = data?.active_duty_roles ?? option.roles;
        const updatedLabel = data?.active_role_label ?? option.label;

        await this.authService.updateActiveDutyRoles({
          active_duty_roles: updatedRoles,
          active_role_label: updatedLabel,
          needs_duty_role_selection: false,
          duty_role_locked: Boolean(data?.duty_role_locked),
        });

        this.pendingUser = {
          ...this.pendingUser!,
          active_duty_roles: updatedRoles,
          active_role_label: updatedLabel,
          needs_duty_role_selection: false,
        };

        await this.showToast(`Mode tugas hari ini: ${option.label}`, 'success');
        await this.continuePostLoginBranchSetup(this.pendingUser);
      },
      error: async (err) => {
        this.isSavingDutyRole = false;
        const msg = err?.error?.message || 'Gagal menyimpan mode tugas hari ini.';
        await this.showToast(msg, 'danger');
      },
    });
  }

  private async continuePostLoginBranchSetup(user: User) {
    // Bersihkan cache lama dan ambil daftar cabang segar pasca-login
    this.branchService.clearCache();
    this.branchService.getBranches(true).subscribe({
      next: (res) => {
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          this.branches = res.data;
          this.selectedBranchId = user.branch_id || this.branches[0].id;

          // Jika mode tugas hari ini mencakup DRIVER: Muat daftar shift & buka Modal 2-Langkah (Cabang + Shift)
          if (this.authService.isActiveDriver(user)) {
            this.attendanceService.getShifts().subscribe({
              next: (shiftRes) => {
                if (shiftRes?.data?.shifts && shiftRes.data.shifts.length > 0) {
                  this.shifts = shiftRes.data.shifts;
                  this.scheduledShiftId = shiftRes.data.today_scheduled_shift_id;
                  this.scheduledShiftName = shiftRes.data.today_scheduled_shift?.name || null;
                  this.isDayOff = !!shiftRes.data.is_day_off;
                  this.selectedShiftId = shiftRes.data.selected_duty_shift_id || this.scheduledShiftId || (this.shifts[0]?.id ?? null);
                  this.shiftNote = shiftRes.data.selected_duty_note || '';
                } else {
                  this.shifts = this.getDefaultShifts();
                  this.selectedShiftId = this.shifts[0].id;
                }
                this.isDriverDutyModalOpen = true;
              },
              error: (err) => {
                console.warn('Gagal memuat shift pasca login driver, memakai default:', err);
                this.shifts = this.getDefaultShifts();
                this.selectedShiftId = this.shifts[0].id;
                this.isDriverDutyModalOpen = true;
              }
            });
          } else {
            // Tampilkan pop-up modal pemilihan cabang standar untuk KO, Kasir, Sales
            this.isBranchModalOpen = true;
          }
        } else {
          this.proceedToApp(user);
        }
      },
      error: (err) => {
        console.warn('Gagal memuat cabang pasca login:', err);
        this.proceedToApp(user);
      }
    });
  }

  async onDriverDutyConfirmed(event: {
    branch: Branch;
    shift: OperationalShift;
    note?: string;
    isMatch: boolean;
  }) {
    this.isDriverDutyModalOpen = false;
    if (this.pendingUser) {
      // 1. Simpan cabang ke auth & duty branch backend
      await this.authService.updateUserBranch(event.branch.id, event.branch.name);
      this.attendanceService.updateDutyBranch(event.branch.id).subscribe({
        next: (res) => console.log('✅ Duty branch driver tersinkron:', res),
        error: (err) => console.warn('⚠️ Gagal sinkron duty branch driver:', err)
      });

      // 2. Simpan shift ke duty shift backend & client state
      this.attendanceService.updateDutyShift(event.shift.id, event.note).subscribe({
        next: (res) => console.log('✅ Duty shift driver tersinkron:', res),
        error: (err) => console.warn('⚠️ Gagal sinkron duty shift driver:', err)
      });

      const matchMsg = event.isMatch
        ? `Shift ${event.shift.name} sesuai jadwal resmi`
        : `Shift ${event.shift.name} di luar jadwal (Menunggu validasi admin)`;

      await this.showToast(`Login berhasil (${event.branch.name} • ${matchMsg})`, event.isMatch ? 'success' : 'warning');
      await this.proceedToApp(this.pendingUser);
    }
  }

  onDriverDutyModalDismiss() {
    this.isDriverDutyModalOpen = false;
    if (this.pendingUser) {
      this.proceedToApp(this.pendingUser);
    }
  }

  async onBranchConfirmed(branch: Branch) {
    this.isBranchModalOpen = false;
    if (this.pendingUser) {
      await this.authService.updateUserBranch(branch.id, branch.name);
      this.attendanceService.updateDutyBranch(branch.id).subscribe({
        next: (res) => console.log('✅ Duty branch pasca-login tersinkron:', res),
        error: (err) => console.warn('⚠️ Gagal sinkron duty branch pasca-login:', err)
      });
      await this.showToast(`Login berhasil (${branch.name})`, 'success');
      await this.proceedToApp(this.pendingUser);
    }
  }

  onBranchModalDismiss() {
    this.isBranchModalOpen = false;
    if (this.pendingUser) {
      this.proceedToApp(this.pendingUser);
    }
  }

  private async proceedToApp(user: User) {
    const targetRoute = this.authService.getDefaultRouteForUser(user);
    if (targetRoute !== '/login') {
      this.router.navigate([targetRoute], { replaceUrl: true });
    } else {
      this.errorMessage = 'Role akun tidak dikenali untuk aplikasi mobile.';
      await this.authService.logout();
    }
  }

  async showRoleGuardAlert(message: string) {
    const alert = await this.alertCtrl.create({
      header: 'Akses Dibatasi',
      message,
      buttons: ['Mengerti']
    });
    await alert.present();
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2500,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  private getDefaultShifts(): OperationalShift[] {
    return [
      { id: 1, name: 'Shift 1 (Pagi)', start_time: '07:20:00', end_time: '15:20:00', daily_wage: 60000 },
      { id: 3, name: 'Helper Pagi', start_time: '07:20:00', end_time: '12:00:00', daily_wage: 30000, is_helper: true },
      { id: 2, name: 'Shift 2 (09:40)', start_time: '09:40:00', end_time: '17:40:00', daily_wage: 60000 },
      { id: 6, name: 'Shift 2 (12:00)', start_time: '12:00:00', end_time: '20:00:00', daily_wage: 60000 },
      { id: 4, name: 'Helper Sore', start_time: '16:30:00', end_time: '22:00:00', daily_wage: 30000, is_helper: true },
      { id: 5, name: 'Helper Rangkap (Pagi + Sore)', start_time: '07:20:00', end_time: '22:00:00', daily_wage: 60000, is_rangkap: true },
    ];
  }
}
