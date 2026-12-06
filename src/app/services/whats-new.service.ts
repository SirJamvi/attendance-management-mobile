import { Injectable, OnDestroy, inject } from '@angular/core';
import { Storage } from './storage';
import { LATEST_RELEASE_ANNOUNCEMENT, ReleaseAnnouncementConfig } from 'src/environments/release-notes';

@Injectable({
  providedIn: 'root',
})
export class WhatsNewService implements OnDestroy {
  private storage = inject(Storage);
  private readonly STORAGE_KEY_PREFIX = 'whats_new_seen_version_u';

  readonly announcement: ReleaseAnnouncementConfig = LATEST_RELEASE_ANNOUNCEMENT;
  readonly totalHoldSeconds = LATEST_RELEASE_ANNOUNCEMENT.holdSeconds;

  isOpen = false;
  remainingSeconds = LATEST_RELEASE_ANNOUNCEMENT.holdSeconds;

  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private isChecking = false;
  private currentUserId: number | null = null;

  get progressPercent(): number {
    if (this.totalHoldSeconds <= 0) {
      return 100;
    }
    const elapsed = this.totalHoldSeconds - this.remainingSeconds;
    return Math.min(100, Math.max(0, Math.round((elapsed / this.totalHoldSeconds) * 100)));
  }

  private storageKeyForUser(userId: number): string {
    return `${this.STORAGE_KEY_PREFIX}${userId}`;
  }

  async checkAndShow(userId?: number | null): Promise<void> {
    if (!userId || userId <= 0) {
      return;
    }
    if (this.isChecking || (this.isOpen && this.currentUserId === userId)) {
      return;
    }

    this.isChecking = true;
    this.currentUserId = userId;
    const key = this.storageKeyForUser(userId);

    try {
      let seenVersion = await this.storage.get<string>(key);
      if (!seenVersion && typeof localStorage !== 'undefined') {
        seenVersion = localStorage.getItem(key);
      }

      if (seenVersion !== this.announcement.version) {
        this.openWithHold();
      }
    } catch {
      const fallback = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      if (fallback !== this.announcement.version) {
        this.openWithHold();
      }
    } finally {
      this.isChecking = false;
    }
  }

  private openWithHold(): void {
    this.clearTimer();
    this.remainingSeconds = this.totalHoldSeconds;
    this.isOpen = true;

    if (this.remainingSeconds <= 0) {
      return;
    }

    this.countdownTimer = setInterval(() => {
      if (this.remainingSeconds > 0) {
        this.remainingSeconds -= 1;
      }
      if (this.remainingSeconds <= 0) {
        this.remainingSeconds = 0;
        this.clearTimer();
      }
    }, 1000);
  }

  async acknowledgeAndClose(): Promise<void> {
    if (this.remainingSeconds > 0) {
      return;
    }

    this.clearTimer();

    if (this.currentUserId) {
      const key = this.storageKeyForUser(this.currentUserId);
      try {
        await this.storage.set(key, this.announcement.version);
      } catch {
        // Fallback handled below
      }

      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(key, this.announcement.version);
        } catch {
          // Ignore storage quota errors
        }
      }
    }

    this.isOpen = false;
  }

  resetOnLogout(): void {
    this.clearTimer();
    this.isOpen = false;
    this.currentUserId = null;
    this.remainingSeconds = this.totalHoldSeconds;
  }

  private clearTimer(): void {
    if (this.countdownTimer !== null) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }
}
