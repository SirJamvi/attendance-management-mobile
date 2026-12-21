import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons,
  IonBackButton, IonIcon, IonSpinner, IonModal, IonTextarea,
  IonRefresher, IonRefresherContent,
  AlertController, LoadingController, ToastController, Platform
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cameraOutline, checkmarkCircle, checkmarkDoneCircle, calendarOutline,
  timeOutline, alertCircleOutline, warningOutline, flame, giftOutline,
  lockClosedOutline, lockOpenOutline, chevronForwardOutline, shieldCheckmarkOutline,
  cubeOutline, podiumOutline, speedometerOutline, clipboardOutline,
  checkmarkDoneOutline, statsChartOutline, closeOutline, trashOutline, warning,
  sendOutline, checkmark, storefrontOutline, informationCircleOutline, chevronForward,
  personCircleOutline, cardOutline, locationOutline, hourglassOutline, briefcaseOutline
} from 'ionicons/icons';
import { Geolocation, Position } from '@capacitor/geolocation';

import { CameraViewComponent } from '../../../components/camera-view/camera-view.component';
import { LoadingSpinnerComponent } from '../../../components/loading-spinner/loading-spinner.component';
import { BranchBadgeComponent } from '../../../components/branch-badge/branch-badge.component';
import { BranchSelectModalComponent } from '../../../components/branch-select-modal/branch-select-modal.component';
import { DriverDutySetupModalComponent } from '../../../components/driver-duty-setup-modal/driver-duty-setup-modal.component';
import { DutyRoleSelectModalComponent } from '../../../components/duty-role-select-modal/duty-role-select-modal.component';
import { AttendanceService } from '../../../services/attendance';
import { AuthService } from '../../../services/auth';
import { BranchService } from '../../../services/branch.service';
import { TripConfirmationService } from '../../../services/trip-confirmation.service';

import {
  Attendance,
  Branch,
  CheckinEligibility,
  CheckoutEligibility,
  CheckoutRequirement,
  DriverDepartureTrip,
  DutyRoleOption,
  User,
  OperationalShift
} from '../../../types/api.types';

@Component({
  selector: 'app-attendance-screen',
  templateUrl: './attendance-screen.page.html',
  styleUrls: ['./attendance-screen.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    CameraViewComponent,
    LoadingSpinnerComponent,
    BranchBadgeComponent,
    BranchSelectModalComponent,
    DriverDutySetupModalComponent,
    DutyRoleSelectModalComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButton, IonButtons,
    IonBackButton, IonIcon, IonSpinner, IonModal, IonTextarea,
    IonRefresher, IonRefresherContent
  ]
})
export class AttendanceScreenPage implements OnInit, OnDestroy {

  isLoading = true;
  attendanceToday: Attendance | null = null;
  currentUser: User | null = null;
  userRole = '';

  branches: Branch[] = [];
  selectedBranchId: number | null = null;
  isBranchModalOpen = false;

  shiftInfo: any = null;
  isDayOff = false;
  currentDayName = '';
  emergencyNote = '';

  hasSevereWarning = false;
  warningMessage = '';

  // Multi-Sesi Hari Ini (Helper Pagi & Helper Sore)
  previousSessions: any[] = [];
  currentSessionNumber = 1;
  canCheckInNextSession = false;

  photoData: string | null = null;
  locationData: { latitude: number; longitude: number } | null = null;
  isSubmitDisabled = true;
  isSubmitting = false;

  // Gatekeeper Check-In & Check-Out Eligibility
  checkinEligibility: CheckinEligibility | null = null;
  checkoutEligibility: CheckoutEligibility | null = null;
  isBlockedModalOpen = false;
  blockedModalTitle = 'Absen pulang terkunci';
  blockedModalMessage = '';
  blockedRequirements: CheckoutRequirement[] = [];

  // Driver Active Missions & Pending Trip Confirmations
  activeMissions: any[] = [];
  pendingDepartureTrips: DriverDepartureTrip[] = [];

  // Driver Duty Setup (Cabang & Shift)
  driverShifts: OperationalShift[] = [];
  scheduledShiftId: number | null = null;
  scheduledShiftName: string | null = null;
  selectedShiftId: number | null = null;
  selectedShiftName: string | null = null;
  isDriverDutyModalOpen = false;

  // Multi-Role Duty Mode Setup
  hasMultipleRoles = false;
  activeDutyRoles: string[] = [];
  activeRoleLabel = '';
  dutyRoleLocked = false;
  needsDutyRoleSelection = false;
  availableDutyModes: DutyRoleOption[] = [];
  isDutyRoleModalOpen = false;
  isSavingDutyRole = false;
  private justCheckedOutInThisView = false;

  get isShiftMatch(): boolean {
    if (this.isDayOff || !this.scheduledShiftId || !this.selectedShiftId) {
      return false;
    }
    return this.selectedShiftId === this.scheduledShiftId;
  }

  openDriverDutyModal() {
    this.isDriverDutyModalOpen = true;
  }

  closeDriverDutyModal() {
    this.isDriverDutyModalOpen = false;
  }

  async onDriverDutyConfirmedFromModal(event: {
    branch: Branch;
    shift: OperationalShift;
    note?: string;
    isMatch: boolean;
  }) {
    this.isDriverDutyModalOpen = false;
    this.selectedBranchId = event.branch.id;
    this.selectedShiftId = event.shift.id;
    this.selectedShiftName = event.shift.name;
    if (event.note) {
      this.emergencyNote = event.note;
    }

    await this.applyDutyBranchChange(event.branch.id, event.branch.name);
    this.attendanceService.updateDutyShift(event.shift.id, event.note).subscribe({
      next: () => console.log('✅ Duty shift driver diperbarui:', event.shift.name),
      error: (err) => console.warn('⚠️ Gagal sinkron duty shift:', err)
    });

    const toast = await this.toastCtrl.create({
      message: `Shift tugas: ${event.shift.name} (${event.isMatch ? 'Sesuai Jadwal' : 'Validasi Admin'})`,
      duration: 2500,
      color: event.isMatch ? 'success' : 'warning',
      position: 'bottom'
    });
    await toast.present();
  }

  private subs = new Subscription();

  constructor(
    private attendanceService: AttendanceService,
    private authService: AuthService,
    private branchService: BranchService,
    private tripConfirmationService: TripConfirmationService,
    private router: Router,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController,
    private toastCtrl: ToastController,
    private platform: Platform
  ) {
    addIcons({
      cameraOutline, checkmarkCircle, checkmarkDoneCircle, calendarOutline,
      timeOutline, alertCircleOutline, warningOutline, flame, giftOutline,
      lockClosedOutline, lockOpenOutline, chevronForwardOutline, shieldCheckmarkOutline,
      cubeOutline, podiumOutline, speedometerOutline, clipboardOutline,
      checkmarkDoneOutline, statsChartOutline, closeOutline, trashOutline, warning,
      sendOutline, checkmark, storefrontOutline, informationCircleOutline, chevronForward,
      personCircleOutline, locationOutline, hourglassOutline, briefcaseOutline
    });
  }

  openDutyRoleModal() {
    if (this.dutyRoleLocked || !this.hasMultipleRoles || this.availableDutyModes.length === 0) {
      return;
    }
    this.isDutyRoleModalOpen = true;
  }

  closeDutyRoleModal() {
    this.isDutyRoleModalOpen = false;
  }

  onDutyRoleConfirmed(option: DutyRoleOption) {
    if (this.isSavingDutyRole) return;
    this.isSavingDutyRole = true;

    this.attendanceService.updateDutyRoles(option.roles).subscribe({
      next: async (res) => {
        this.isSavingDutyRole = false;
        this.isDutyRoleModalOpen = false;
        this.justCheckedOutInThisView = false;

        const data = res?.data;
        const updatedRoles = data?.active_duty_roles ?? option.roles;
        const updatedLabel = data?.active_role_label ?? option.label;

        this.activeDutyRoles = updatedRoles;
        this.activeRoleLabel = updatedLabel;
        this.dutyRoleLocked = Boolean(data?.duty_role_locked);
        this.needsDutyRoleSelection = false;

        await this.authService.updateActiveDutyRoles({
          active_duty_roles: updatedRoles,
          active_role_label: updatedLabel,
          duty_role_locked: this.dutyRoleLocked,
          needs_duty_role_selection: false,
        });

        await this.showToast(`Mode tugas sesi ini: ${updatedLabel}`, 'success', 2200);
        this.syncRouteToActiveMode();
        this.loadStatus();
      },
      error: async (err: any) => {
        this.isSavingDutyRole = false;
        const msg = err?.error?.message || 'Gagal memperbarui mode tugas.';
        await this.showAlert('Gagal', msg);
      },
    });
  }

  private syncRouteToActiveMode() {
    const expectedBase = this.authService.getDefaultRouteForUser(this.currentUser);
    const currentUrl = this.router.url || '';
    if (expectedBase !== '/login' && !currentUrl.startsWith(expectedBase)) {
      void this.router.navigate([`${expectedBase}/attendance`], { replaceUrl: true });
    }
  }

  get userDisplayName(): string {
    return this.currentUser?.name || this.currentUser?.username || 'Rekan';
  }

  openBranchModal() {
    this.isBranchModalOpen = true;
  }

  closeBranchModal() {
    this.isBranchModalOpen = false;
  }

  async onBranchSelectedFromModal(branch: Branch) {
    this.isBranchModalOpen = false;
    await this.applyDutyBranchChange(branch.id, branch.name);
    const toast = await this.toastCtrl.create({
      message: `Cabang tugas aktif: ${branch.name}`,
      duration: 2000,
      color: 'success',
      position: 'bottom'
    });
    await toast.present();
  }

  async onBranchChange(event: any) {
    const branchId = Number(event?.detail?.value ?? event);
    if (branchId) {
      await this.applyDutyBranchChange(branchId);
    }
  }

  async applyDutyBranchChange(branchId: number, branchName?: string) {
    this.selectedBranchId = branchId;
    const branch = this.branches.find(b => b.id === branchId);
    const resolvedName = branchName || branch?.name || '';

    // 1. Reaktivitas Header Badge: Langsung update local auth state detik itu juga agar app-branch-badge seketika berganti
    await this.authService.updateUserBranch(branchId, resolvedName);

    // 2. Sinkronkan cabang tugas ke backend via POST /api/v1/attendance/duty-branch
    this.attendanceService.updateDutyBranch(branchId).subscribe({
      next: (res) => {
        console.log('✅ Duty branch berhasil disinkronkan ke backend:', res);
      },
      error: (err) => {
        console.warn('⚠️ Gagal update duty branch ke backend:', err);
      }
    });
  }

  get showActionBar(): boolean {
    if (this.isLoading) return false;
    return !this.attendanceToday || !this.attendanceToday.check_out_time;
  }

  get completedRequirementsCount(): number {
    return this.checkoutEligibility?.requirements?.filter(r => r.completed).length || 0;
  }

  get totalRequirementsCount(): number {
    return this.checkoutEligibility?.requirements?.length || 0;
  }

  get requirementsProgressPercent(): number {
    if (!this.totalRequirementsCount) return 0;
    return Math.round((this.completedRequirementsCount / this.totalRequirementsCount) * 100);
  }

  get helpText(): string {
    if (!this.attendanceToday && this.isCheckinLocked) {
      return 'Selesaikan Opname Stok Pagi dulu sebelum presensi masuk.';
    }
    if (this.attendanceToday && this.isCheckoutLocked) {
      return 'Selesaikan syarat absen pulang dulu.';
    }
    if (!this.photoData) {
      return 'Ambil foto selfie dulu.';
    }
    if (this.photoData && !this.locationData) {
      return 'Mencari lokasi GPS…';
    }
    return '';
  }

  get selectedBranchName(): string {
    const branch = this.branches.find(b => b.id === this.selectedBranchId);
    return branch ? branch.name : (this.currentUser?.branch_name || '');
  }

  ngOnInit() {
    this.subs.add(
      this.authService.getCurrentUser().subscribe((user) => {
        this.currentUser = user;
        this.userRole = user?.role || '';
        if (!this.selectedBranchId && user?.branch_id) {
          this.selectedBranchId = user.branch_id;
        }
      })
    );

    this.subs.add(
      this.branchService.getBranches().subscribe({
        next: (res) => {
          if (res?.data && Array.isArray(res.data)) {
            this.branches = res.data;
            if (!this.selectedBranchId && this.currentUser?.branch_id) {
              this.selectedBranchId = this.currentUser.branch_id;
            } else if (!this.selectedBranchId && this.branches.length > 0) {
              this.selectedBranchId = this.branches[0].id;
            }
          }
        },
        error: (err) => console.warn('Gagal memuat cabang:', err)
      })
    );

    this.subs.add(
      this.attendanceService.checkoutEligibility$.subscribe((eligibility) => {
        this.checkoutEligibility = eligibility;
      })
    );

    this.subs.add(
      this.tripConfirmationService.pendingTrips$.subscribe((trips) => {
        this.pendingDepartureTrips = trips;
      })
    );
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  ionViewWillEnter() {
    this.justCheckedOutInThisView = false;
    this.currentUser = this.authService.getCurrentUserValue();
    this.userRole = this.currentUser?.role || '';
    this.loadStatus();
    if (this.isDriver) {
      this.tripConfirmationService.refreshNow(false);
    }
    this.resetForm();
  }

  get isDriver(): boolean {
    return this.authService.isActiveDriver(this.currentUser);
  }

  get isKoOrKasir(): boolean {
    return this.authService.isActiveKasir(this.currentUser) || this.authService.isActiveKo(this.currentUser);
  }

  get isCheckinLocked(): boolean {
    if (this.attendanceToday || !this.checkinEligibility) {
      return false;
    }
    return this.checkinEligibility.can_checkin === false;
  }

  get isCheckoutLocked(): boolean {
    if (!this.checkoutEligibility) {
      return false;
    }
    if (this.checkoutEligibility.bypass_applied) {
      return false;
    }
    return this.checkoutEligibility.can_checkout === false;
  }

  doRefresh(event: any) {
    this.loadStatus(event);
    if (this.isDriver) {
      this.tripConfirmationService.refreshNow(false);
    }
  }

  async loadStatus(event?: any) {
    if (!event && !this.attendanceToday && !this.shiftInfo) {
      this.isLoading = true;
    }
    this.attendanceService.getStatus().subscribe({
      next: (response) => {
        this.attendanceToday = response.data;
        if (response.data?.branch_id) {
          this.selectedBranchId = response.data.branch_id;
        }

        if (response.meta) {
          this.shiftInfo = response.meta.shift_name
            ? {
                name: response.meta.shift_name,
                start: response.meta.shift_start,
                end: response.meta.shift_end,
              }
            : null;
          this.isDayOff = !!response.meta.is_day_off;
          this.currentDayName = response.meta.current_day || '';
          this.hasSevereWarning = !!response.meta.severe_warning;
          this.warningMessage = response.meta.warning_message || '';

          if ('checkin_eligibility' in response.meta) {
            this.checkinEligibility = response.meta.checkin_eligibility ?? null;
          }

          if ('checkin_eligibility' in response.meta) {
            this.checkinEligibility = response.meta.checkin_eligibility ?? null;
          }

          if ('checkout_eligibility' in response.meta) {
            this.checkoutEligibility = response.meta.checkout_eligibility ?? null;
          }

          if ('has_multiple_roles' in response.meta) {
            this.hasMultipleRoles = Boolean(response.meta.has_multiple_roles);
            this.activeDutyRoles = response.meta.active_duty_roles || [];
            this.activeRoleLabel = response.meta.active_role_label || '';
            this.dutyRoleLocked = Boolean(response.meta.duty_role_locked);
            this.needsDutyRoleSelection = Boolean(response.meta.needs_duty_role_selection);
            this.availableDutyModes = response.meta.available_duty_modes || [];

            void this.authService.updateActiveDutyRoles({
              has_multiple_roles: this.hasMultipleRoles,
              active_duty_roles: this.activeDutyRoles,
              active_role_label: this.activeRoleLabel,
              duty_role_locked: this.dutyRoleLocked,
              needs_duty_role_selection: this.needsDutyRoleSelection,
              available_duty_modes: this.availableDutyModes,
            }).then(() => {
              this.syncRouteToActiveMode();
            });
          }

          if (response.meta.duty_branch_id) {
            this.selectedBranchId = response.meta.duty_branch_id;
            if (response.meta.duty_branch_name) {
              this.authService.updateUserBranch(response.meta.duty_branch_id, response.meta.duty_branch_name);
            }
          }

          if (response.meta.duty_shift_id) {
            this.selectedShiftId = response.meta.duty_shift_id;
            this.selectedShiftName = response.meta.duty_shift_name || null;
          }

          this.previousSessions = response.meta.previous_sessions || [];
          this.currentSessionNumber = response.meta.current_session_number || (this.previousSessions.length + 1);
          this.canCheckInNextSession = !!response.meta.can_check_in_next_session;
        }

        this.isLoading = false;
        if (event) event.target.complete();

        if (
          this.hasMultipleRoles &&
          this.needsDutyRoleSelection &&
          !this.attendanceToday &&
          !this.justCheckedOutInThisView &&
          this.availableDutyModes.length > 1
        ) {
          this.isDutyRoleModalOpen = true;
        }
      },
      error: (err: any) => {
        this.isLoading = false;
        if (event) event.target.complete();
        console.error('Error loading status:', err);
      }
    });

    if (this.isDriver) {
      this.attendanceService.getShifts().subscribe({
        next: (sRes) => {
          if (sRes?.data?.shifts && sRes.data.shifts.length > 0) {
            this.driverShifts = sRes.data.shifts;
            this.scheduledShiftId = sRes.data.today_scheduled_shift_id;
            this.scheduledShiftName = sRes.data.today_scheduled_shift?.name || null;
            if (!this.selectedShiftId && sRes.data.selected_duty_shift_id) {
              this.selectedShiftId = sRes.data.selected_duty_shift_id;
              this.selectedShiftName = this.driverShifts.find((s) => Number(s.id) === Number(this.selectedShiftId))?.name || null;
            } else if (!this.selectedShiftId && this.scheduledShiftId) {
              this.selectedShiftId = this.scheduledShiftId;
              this.selectedShiftName = this.scheduledShiftName;
            }
          } else {
            this.driverShifts = this.getDefaultShifts();
            if (!this.selectedShiftId) {
              this.selectedShiftId = this.driverShifts[0].id;
              this.selectedShiftName = this.driverShifts[0].name;
            }
          }
        },
        error: (err) => {
          console.warn('Gagal memuat shift di attendance screen, memakai default:', err);
          this.driverShifts = this.getDefaultShifts();
          if (!this.selectedShiftId) {
            this.selectedShiftId = this.driverShifts[0].id;
            this.selectedShiftName = this.driverShifts[0].name;
          }
        }
      });

      this.attendanceService.getActiveMissions().subscribe({
        next: (res: any) => {
          if (res && Array.isArray(res.data)) {
            this.activeMissions = res.data;
          } else {
            this.activeMissions = [];
          }
        },
        error: () => {
          this.activeMissions = [];
        }
      });
    } else {
      this.activeMissions = [];
    }
  }

  async handlePhoto(photoBase64: string | null) {
    this.photoData = photoBase64;
    if (this.photoData) {
      await this.getGeolocation();
    }
    this.checkFormState();
  }

  async getGeolocation() {
    try {
      const position: Position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 6000,
      });
      this.locationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
    } catch (error: any) {
      console.warn('GPS High accuracy failed, trying coarse fallback...', error);
      try {
        const fallbackPos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 4000,
        });
        this.locationData = {
          latitude: fallbackPos.coords.latitude,
          longitude: fallbackPos.coords.longitude,
        };
      } catch (e2) {
        console.error('GPS Fallback Error', e2);
        this.showAlert('Gagal Lokasi', 'Pastikan GPS perangkat Anda aktif.');
        this.locationData = null;
      }
    }
  }

  checkFormState() {
    this.isSubmitDisabled = !(this.photoData && this.locationData);
  }

  resetForm() {
    this.photoData = null;
    this.locationData = null;
    this.emergencyNote = '';
    this.isSubmitDisabled = true;
  }

  openTripConfirmation(tripCode?: string) {
    const queryParams = tripCode ? { trip: tripCode } : undefined;
    void this.router.navigate(['/tabs/driver/trip-confirmation'], { queryParams });
  }

  navigateToRequirement(req: CheckoutRequirement) {
    this.isBlockedModalOpen = false;
    if (
      req.key === 'pos_trip_departure_confirmation' ||
      req.action_slug === 'trip-departure-confirmation'
    ) {
      this.router.navigate(['/tabs/driver/trip-confirmation']);
      return;
    }
    if (
      req.key === 'kasir_opname_checkin' ||
      req.key === 'kasir_opname_checkout' ||
      req.key === 'kasir_kasbon_followup_checkout' ||
      req.key === 'kasir_cash_handover_checkout' ||
      req.action_slug === 'ko-opname-stok' ||
      req.action_slug === 'ko-followup-kasbon' ||
      req.action_slug === 'kasir-closing-pos'
    ) {
      const isKasirOnlyActive = this.authService.isActiveKasirOnlyMode(this.currentUser) && !this.authService.canAccessKoManagement(this.currentUser);
      const isDriverKasir = this.authService.isActiveDriverWithKasir(this.currentUser);
      const slug =
        req.action_slug ||
        (req.key === 'kasir_kasbon_followup_checkout'
          ? 'ko-followup-kasbon'
          : req.key === 'kasir_cash_handover_checkout'
            ? 'kasir-closing-pos'
            : 'ko-opname-stok');
      const targetPath = isKasirOnlyActive
        ? `/tabs/kasir/checksheets/form/${slug}`
        : isDriverKasir
          ? `/tabs/driver/kasir-jobs/form/${slug}`
          : `/tabs/ko/checksheets/form/${slug}`;
      const queryParams: Record<string, any> = {
        mode: (isKasirOnlyActive || isDriverKasir) ? 'kasir' : 'ko',
      };
      if (req.form_schedule_id) {
        queryParams['form_schedule_id'] = req.form_schedule_id;
      }
      this.router.navigate([targetPath], { queryParams });
      return;
    }
    if (req.key === 'vehicle_fuel_inspection' || req.action_slug === 'shared-inspeksi-bensin-armada') {
      const slug = req.action_slug || 'shared-inspeksi-bensin-armada';
      this.router.navigate(['/tabs/driver/inspection/form', slug]);
      return;
    }
    if (req.key === 'daily_delivery_report') {
      this.router.navigate(['/tabs/driver/bulk-delivery']);
      return;
    }
    if (req.action_slug) {
      this.router.navigate(['/tabs/driver/inspection/form', req.action_slug]);
    } else {
      this.router.navigate(['/tabs/driver/inspection']);
    }
  }

  async submitCheckIn() {
    if (this.isSubmitDisabled || this.isCheckinLocked || this.isSubmitting) return;
    if (this.hasMultipleRoles && this.needsDutyRoleSelection) {
      this.openDutyRoleModal();
      return;
    }

    this.isSubmitting = true;
    const isUnscheduled = this.isDayOff || (!this.isShiftMatch && this.isDriver);
    const loading = await this.loadingCtrl.create({
      message: isUnscheduled ? 'Mengirim Presensi (Di Luar Jadwal)...' : 'Mengirim Absen Masuk...'
    });
    await loading.present();

    const noteToSend = isUnscheduled ? (this.emergencyNote || undefined) : undefined;

    this.attendanceService.checkIn(
      this.photoData!,
      this.locationData!.latitude,
      this.locationData!.longitude,
      noteToSend,
      this.selectedBranchId,
      this.isDriver ? this.selectedShiftId : null,
      this.hasMultipleRoles ? this.activeDutyRoles : undefined
    ).subscribe({
      next: async (response) => {
        this.isSubmitting = false;
        await loading.dismiss();

        if (this.selectedBranchId) {
          const selected = this.branches.find(b => b.id === this.selectedBranchId);
          if (selected) {
            await this.authService.updateUserBranch(selected.id, selected.name);
          }
        }

        const hasAutoChecksheet = !!(response?.data as any)?.auto_checksheet;
        if (this.isKoOrKasir && hasAutoChecksheet) {
          await this.showToast(
            'Presensi masuk berhasil & Checksheet Buka Depot Pagi otomatis selesai!',
            'success',
            4000
          );
        } else {
          const message = isUnscheduled
            ? 'Presensi mandiri (di luar jadwal) berhasil dicatat. Menunggu validasi Admin di Dashboard Web.'
            : 'Absen Masuk Tercatat!';
          await this.showAlert('Berhasil', message);
        }

        this.loadStatus();
        this.resetForm();
      },
      error: async (err: any) => {
        this.isSubmitting = false;
        await loading.dismiss();

        if (err.status === 422 && err.error?.data?.code === 'KASIR_CHECKIN_OPNAME_BLOCKED') {
          this.blockedModalTitle = 'Absen masuk terkunci';
          this.blockedModalMessage =
            err.error?.message || 'Harap lakukan Opname Stok Pagi terlebih dahulu sebelum check-in.';
          const allReqs: CheckoutRequirement[] = err.error?.data?.requirements || [];
          this.blockedRequirements = allReqs.filter((r) => !r.completed);
          this.checkinEligibility = err.error?.data ?? this.checkinEligibility;
          this.isBlockedModalOpen = true;
          return;
        }

        this.showAlert('Gagal', err.error?.message || 'Gagal mengirim data.');
      }
    });
  }

  async submitCheckOut() {
    if (this.isSubmitDisabled || this.isCheckoutLocked || this.isSubmitting) return;

    this.isSubmitting = true;
    const loading = await this.loadingCtrl.create({ message: 'Mengirim Absen Pulang...' });
    await loading.present();

    this.attendanceService.checkOut(
      this.photoData!,
      this.locationData!.latitude,
      this.locationData!.longitude
    ).subscribe({
      next: async () => {
        this.isSubmitting = false;
        this.justCheckedOutInThisView = true;
        await loading.dismiss();
        await this.showAlert('Berhasil', 'Absen Pulang Tercatat!');
        this.loadStatus();
        this.resetForm();
      },
      error: async (err: any) => {
        this.isSubmitting = false;
        await loading.dismiss();

        if (
          err.status === 422 &&
          (err.error?.data?.code === 'DRIVER_CHECKOUT_BLOCKED' ||
            err.error?.data?.code === 'KASIR_CHECKOUT_OPNAME_BLOCKED' ||
            err.error?.data?.code === 'KASIR_CHECKOUT_KASBON_BLOCKED' ||
            err.error?.data?.code === 'KASIR_CHECKOUT_HANDOVER_BLOCKED')
        ) {
          this.blockedModalTitle = 'Absen pulang terkunci';
          this.blockedModalMessage =
            err.error?.message || 'Absen pulang belum dapat dilakukan sebelum syarat harian terpenuhi.';
          const allReqs: CheckoutRequirement[] = err.error?.data?.requirements || [];
          this.blockedRequirements = allReqs.filter((r) => !r.completed);
          if (err.error?.data?.checkout_eligibility) {
            this.attendanceService.updateCheckoutEligibility(err.error.data.checkout_eligibility);
          }
          this.isBlockedModalOpen = true;
          return;
        }

        this.showAlert('Gagal', err.error?.message || 'Gagal mengirim data.');
      }
    });
  }

  async showAlert(header: string, message: string) {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: ['OK'],
    });
    await alert.present();
  }

  async showToast(message: string, color: 'success' | 'warning' | 'danger', duration = 3000) {
    const toast = await this.toastCtrl.create({
      message,
      color,
      duration,
      position: 'top',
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
