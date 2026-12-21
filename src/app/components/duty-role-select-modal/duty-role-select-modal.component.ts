import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  briefcaseOutline,
  checkmark,
  close,
  layersOutline,
  personOutline
} from 'ionicons/icons';
import { DutyRoleOption } from 'src/app/types/api.types';

@Component({
  selector: 'app-duty-role-select-modal',
  standalone: true,
  imports: [CommonModule, IonIcon, IonSpinner],
  template: `
    <div
      *ngIf="isOpen"
      class="duty-role-modal-overlay"
      [class.closing]="isClosing"
      role="dialog"
      aria-modal="true"
      aria-labelledby="duty-role-modal-title"
    >
      <div class="duty-role-backdrop" (click)="handleBackdropClick()"></div>

      <div class="duty-role-sheet-card">
        <div class="sheet-handle" aria-hidden="true"></div>

        <div class="sheet-header">
          <div class="header-icon-box">
            <ion-icon name="briefcase-outline"></ion-icon>
          </div>
          <div class="header-texts">
            <h2 id="duty-role-modal-title" class="sheet-title">{{ title }}</h2>
            <p class="sheet-subtitle">{{ subtitle }}</p>
          </div>
          <button
            *ngIf="canDismiss && !isSubmitting"
            type="button"
            class="btn-close"
            (click)="triggerDismiss()"
            aria-label="Tutup"
          >
            <ion-icon name="close"></ion-icon>
          </button>
        </div>

        <div class="mode-list" role="radiogroup" aria-label="Pilihan mode tugas">
          <button
            type="button"
            *ngFor="let opt of options"
            class="mode-item"
            [class.selected]="isSelected(opt)"
            [disabled]="isSubmitting"
            (click)="selectOption(opt)"
            role="radio"
            [attr.aria-checked]="isSelected(opt)"
          >
            <div class="mode-radio" aria-hidden="true">
              <div class="radio-circle" [class.checked]="isSelected(opt)"></div>
            </div>

            <div class="mode-info">
              <div class="mode-title-row">
                <span class="mode-label">{{ opt.label }}</span>
                <span class="mode-badge" [class.double]="opt.is_double_job" [class.single]="!opt.is_double_job">
                  <ion-icon [name]="opt.is_double_job ? 'layers-outline' : 'person-outline'"></ion-icon>
                  {{ opt.is_double_job ? 'Double Role' : 'Single Role' }}
                </span>
              </div>
              <span class="mode-desc">{{ opt.description }}</span>
            </div>

            <div *ngIf="isSelected(opt)" class="selected-check" aria-hidden="true">
              <ion-icon name="checkmark"></ion-icon>
            </div>
          </button>
        </div>

        <div class="sheet-footer">
          <button
            type="button"
            class="ui-btn-action"
            [disabled]="!selectedOption || isSubmitting"
            (click)="confirmSelection()"
          >
            <ion-spinner *ngIf="isSubmitting" name="crescent" class="btn-spinner"></ion-spinner>
            <span>{{ isSubmitting ? 'Menyimpan...' : confirmText }}</span>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .duty-role-modal-overlay {
      position: fixed;
      inset: 0;
      z-index: 100001;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      pointer-events: none;
    }

    .duty-role-backdrop {
      position: fixed;
      inset: 0;
      background: var(--menu-backdrop, rgba(10, 18, 40, 0.5));
      pointer-events: all;
      animation: fadeInBackdrop 0.25s ease-out forwards;
      backdrop-filter: blur(2px);
      -webkit-backdrop-filter: blur(2px);
    }

    .duty-role-sheet-card {
      position: relative;
      background: #ffffff;
      border-radius: 22px 22px 0 0;
      box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.14);
      pointer-events: all;
      animation: slideUpSheet 0.25s ease-out forwards;
      padding: 0 16px calc(16px + env(safe-area-inset-bottom)) 16px;
      max-width: 500px;
      width: 100%;
      margin: 0 auto;
      max-height: 86vh;
      display: flex;
      flex-direction: column;
    }

    .duty-role-modal-overlay.closing {
      .duty-role-backdrop {
        animation: fadeOutBackdrop 0.2s ease-in forwards;
      }
      .duty-role-sheet-card {
        animation: slideDownSheet 0.2s ease-in forwards;
      }
    }

    .sheet-handle {
      width: 36px;
      height: 4px;
      border-radius: 2px;
      background: var(--menu-handle, #D1D5DB);
      margin: 12px auto 10px auto;
      flex-shrink: 0;
    }

    .sheet-header {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid #E5E7EB;
      flex-shrink: 0;
    }

    .header-icon-box {
      width: 42px;
      height: 42px;
      border-radius: 12px;
      background: #E0F2FE;
      color: #0277BD;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      flex-shrink: 0;
    }

    .header-texts {
      flex: 1;
      min-width: 0;
    }

    .sheet-title {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #0F172A;
      line-height: 1.3;
    }

    .sheet-subtitle {
      margin: 3px 0 0 0;
      font-size: 12.5px;
      color: #64748B;
      line-height: 1.4;
    }

    .btn-close {
      background: #F1F5F9;
      border: none;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #475569;
      font-size: 18px;
      cursor: pointer;
      flex-shrink: 0;
    }

    .mode-list {
      overflow-y: auto;
      padding: 12px 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .mode-item {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      text-align: left;
      padding: 13px 14px;
      border-radius: 14px;
      border: 1.5px solid #E2E8F0;
      background: #FFFFFF;
      cursor: pointer;
      transition: all 0.18s ease;

      &.selected {
        border-color: #0277BD;
        background: #F0F9FF;
        box-shadow: 0 2px 10px rgba(2, 119, 189, 0.08);
      }

      &:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
    }

    .mode-radio {
      flex-shrink: 0;
    }

    .radio-circle {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 2px solid #CBD5E1;
      position: relative;
      transition: border-color 0.18s ease;

      &.checked {
        border-color: #0277BD;
        &::after {
          content: '';
          position: absolute;
          inset: 3px;
          border-radius: 50%;
          background: #0277BD;
        }
      }
    }

    .mode-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .mode-title-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }

    .mode-label {
      font-size: 14.5px;
      font-weight: 700;
      color: #0F172A;
    }

    .mode-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;

      &.single {
        background: #F1F5F9;
        color: #475569;
      }

      &.double {
        background: #FEF3C7;
        color: #B45309;
      }
    }

    .mode-desc {
      font-size: 12px;
      color: #64748B;
      line-height: 1.4;
    }

    .selected-check {
      color: #0277BD;
      font-size: 20px;
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }

    .sheet-footer {
      padding-top: 8px;
      border-top: 1px solid #F1F5F9;
      flex-shrink: 0;
    }

    .ui-btn-action {
      width: 100%;
      height: 46px;
      border-radius: 12px;
      border: none;
      background: #0277BD;
      color: #FFFFFF;
      font-size: 14.5px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;

      &:disabled {
        background: #94A3B8;
        cursor: not-allowed;
      }
    }

    .btn-spinner {
      width: 18px;
      height: 18px;
      color: #ffffff;
    }

    @keyframes fadeInBackdrop {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes fadeOutBackdrop {
      from { opacity: 1; }
      to { opacity: 0; }
    }
    @keyframes slideUpSheet {
      from { transform: translateY(100%); }
      to { transform: translateY(0); }
    }
    @keyframes slideDownSheet {
      from { transform: translateY(0); }
      to { transform: translateY(100%); }
    }
  `]
})
export class DutyRoleSelectModalComponent implements OnChanges {
  @Input() isOpen = false;
  @Input() options: DutyRoleOption[] = [];
  @Input() selectedRoles: string[] = [];
  @Input() canDismiss = true;
  @Input() isSubmitting = false;
  @Input() title = 'Pilih Mode Tugas Hari Ini';
  @Input() subtitle = 'Tentukan apakah Anda bertugas sebagai Single Role atau Double Role untuk sesi ini.';
  @Input() confirmText = 'Konfirmasi & Lanjutkan';

  @Output() modeConfirmed = new EventEmitter<DutyRoleOption>();
  @Output() dismiss = new EventEmitter<void>();

  selectedOption: DutyRoleOption | null = null;
  isClosing = false;

  constructor() {
    addIcons({ briefcaseOutline, checkmark, close, layersOutline, personOutline });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen']?.currentValue === true || changes['options'] || changes['selectedRoles']) {
      this.syncSelection();
    }
  }

  private syncSelection(): void {
    if (!this.options || this.options.length === 0) {
      this.selectedOption = null;
      return;
    }
    const normSelected = this.normalizeKey(this.selectedRoles);
    const matched = this.options.find((opt) => this.normalizeKey(opt.roles) === normSelected);
    this.selectedOption = matched ?? this.options[this.options.length - 1];
  }

  private normalizeKey(roles: string[] | undefined): string {
    if (!Array.isArray(roles)) return '';
    return [...roles].map((r) => String(r).toLowerCase().trim()).filter(Boolean).sort().join('+');
  }

  isSelected(opt: DutyRoleOption): boolean {
    if (!this.selectedOption) return false;
    return this.selectedOption.key === opt.key;
  }

  selectOption(opt: DutyRoleOption): void {
    if (this.isSubmitting) return;
    this.selectedOption = opt;
  }

  confirmSelection(): void {
    if (!this.selectedOption || this.isSubmitting) return;
    this.modeConfirmed.emit(this.selectedOption);
  }

  handleBackdropClick(): void {
    if (this.canDismiss && !this.isSubmitting) {
      this.triggerDismiss();
    }
  }

  triggerDismiss(): void {
    if (this.isSubmitting) return;
    this.isClosing = true;
    setTimeout(() => {
      this.isClosing = false;
      this.dismiss.emit();
    }, 180);
  }
}
