import { Injectable, OnDestroy, inject } from '@angular/core';
import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { BehaviorSubject, Observable, Subject, tap } from 'rxjs';
import { ApiClient } from './api-client';
import { AudioNotificationService } from './audio-notification.service';
import { AuthService } from './auth';
import {
  AiPredictionLabel,
  AiValidationStatus,
  ApiResponse,
  DriverDepartureTrip,
  DriverPendingTripsResponse,
  DriverTripConfirmationRecord,
} from '../types/api.types';

export interface ConfirmTripPayload {
  delivery_trip_code: string;
  tarpaulin_checked: boolean;
  photo: string;
  trip_date?: string;
  notes?: string;
  ai_prediction?: AiPredictionLabel | null;
  ai_confidence?: number | null;
  ai_status?: Extract<AiValidationStatus, 'verified' | 'flagged' | 'unverified'>;
  ai_retry_count?: number;
  ai_reason?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class TripConfirmationService implements OnDestroy {
  private apiClient = inject(ApiClient);
  private audioNotif = inject(AudioNotificationService);
  private authService = inject(AuthService);

  private readonly POLL_INTERVAL_MS = 20000;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private appStateListener: PluginListenerHandle | null = null;
  private isPolling = false;
  private isFetching = false;
  private notifiedTripCodes = new Set<string>();

  private pendingTripsSubject = new BehaviorSubject<DriverDepartureTrip[]>([]);
  readonly pendingTrips$ = this.pendingTripsSubject.asObservable();

  private pendingCountSubject = new BehaviorSubject<number>(0);
  readonly pendingCount$ = this.pendingCountSubject.asObservable();

  private newTripDetectedSubject = new Subject<DriverDepartureTrip>();
  readonly newTripDetected$ = this.newTripDetectedSubject.asObservable();

  getPendingTrips(date?: string): Observable<ApiResponse<DriverPendingTripsResponse>> {
    const params: Record<string, string> = {};
    if (date) params['date'] = date;
    return this.apiClient.get<ApiResponse<DriverPendingTripsResponse>>('driver/trip-confirmations/pending', params);
  }

  getTodayTrips(date?: string): Observable<ApiResponse<DriverPendingTripsResponse>> {
    const params: Record<string, string> = {};
    if (date) params['date'] = date;
    return this.apiClient.get<ApiResponse<DriverPendingTripsResponse>>('driver/trip-confirmations/today', params);
  }

  confirmTrip(
    payload: ConfirmTripPayload
  ): Observable<ApiResponse<{ confirmation: DriverTripConfirmationRecord }>> {
    return this.apiClient
      .post<ApiResponse<{ confirmation: DriverTripConfirmationRecord }>>('driver/trip-confirmations', payload)
      .pipe(
        tap((res) => {
          if (res?.success) {
            this.notifiedTripCodes.add(payload.delivery_trip_code);
            this.refreshNow(false);
          }
        })
      );
  }

  startPolling(): void {
    const user = this.authService.getCurrentUserValue();
    if (!user || user.role !== 'driver') {
      this.stopPolling();
      return;
    }

    if (this.isPolling) {
      return;
    }

    this.isPolling = true;
    this.refreshNow(true);

    this.pollTimer = setInterval(() => {
      this.refreshNow(true);
    }, this.POLL_INTERVAL_MS);

    App.addListener('appStateChange', ({ isActive }) => {
      if (isActive && this.isPolling) {
        this.refreshNow(true);
      }
    })
      .then((handle) => {
        if (!this.isPolling) {
          void handle.remove();
          return;
        }
        this.appStateListener = handle;
      })
      .catch(() => {
        // Fallback aman saat berjalan di browser web
      });
  }

  stopPolling(): void {
    this.isPolling = false;
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.appStateListener) {
      void this.appStateListener.remove();
      this.appStateListener = null;
    }
    this.notifiedTripCodes.clear();
    this.pendingTripsSubject.next([]);
    this.pendingCountSubject.next(0);
  }

  refreshNow(notifyOnNew = false): void {
    const user = this.authService.getCurrentUserValue();
    if (!user || user.role !== 'driver' || this.isFetching) {
      return;
    }

    this.isFetching = true;
    this.getPendingTrips().subscribe({
      next: (res) => {
        this.isFetching = false;
        if (!res?.success || !res.data) {
          return;
        }

        const pendingTrips = Array.isArray(res.data.pending_trips) ? res.data.pending_trips : [];
        this.pendingTripsSubject.next(pendingTrips);
        this.pendingCountSubject.next(pendingTrips.length);

        const activeCodes = new Set(pendingTrips.map((t) => t.delivery_trip_code));
        for (const existingCode of Array.from(this.notifiedTripCodes)) {
          if (!activeCodes.has(existingCode)) {
            this.notifiedTripCodes.delete(existingCode);
          }
        }

        if (notifyOnNew && pendingTrips.length > 0) {
          const unseenTrip = pendingTrips.find((t) => !this.notifiedTripCodes.has(t.delivery_trip_code));
          if (unseenTrip) {
            pendingTrips.forEach((t) => this.notifiedTripCodes.add(t.delivery_trip_code));
            void this.audioNotif.playNotificationChime();
            this.newTripDetectedSubject.next(unseenTrip);
          }
        }
      },
      error: () => {
        this.isFetching = false;
      },
    });
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }
}
