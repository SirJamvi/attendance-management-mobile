import { Injectable } from '@angular/core';
import { ApiClient } from './api-client';
import { Storage } from './storage';
import { AuthResponse, DutyRoleOption, User, ApiResponse } from '../types/api.types';
import { BehaviorSubject, Observable, firstValueFrom } from 'rxjs';
import { switchMap } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private authState = new BehaviorSubject<boolean | null>(null);
  private currentUser = new BehaviorSubject<User | null>(null);

  constructor(private apiClient: ApiClient, private storage: Storage) {
    this.apiClient.unauthorized$.subscribe(() => {
      this.currentUser.next(null);
      this.authState.next(false);
    });
    this.loadToken();
  }

  async loadToken(): Promise<void> {
    const token = await this.storage.getToken();

    if (!token) {
      this.currentUser.next(null);
      this.authState.next(false);
      return;
    }

    // Instant Startup: Hydrate from storage cache immediately
    const cachedUser = await this.storage.getUser();
    if (cachedUser) {
      if (this.isWebOnlyRole(cachedUser.role)) {
        await this.storage.clearSession();
        this.currentUser.next(null);
        this.authState.next(false);
        return;
      }
      this.currentUser.next(cachedUser);
      // Unblock app navigation instantly (<50ms) without waiting for network round-trip!
      this.authState.next(true);

      // Verify and update profile in the background silently
      this.refreshUserProfile().catch(() => {});
      return;
    }

    // If no cached user yet (fresh install/update), fetch from server
    try {
      const response = await firstValueFrom(
        this.apiClient.get<ApiResponse<User>>('user')
      );

      if (response && response.success && response.data) {
        if (this.isWebOnlyRole(response.data.role)) {
          await this.storage.clearSession();
          this.currentUser.next(null);
          this.authState.next(false);
          return;
        }

        await this.storage.saveUser(response.data);
        this.currentUser.next(response.data);
        this.authState.next(true);
      } else {
        throw new Error('Token tidak valid');
      }
    } catch (error: any) {
      console.warn('⚠️ Token tidak valid atau gagal verifikasi:', error);
      await this.storage.clearSession();
      this.currentUser.next(null);
      this.authState.next(false);
    }
  }

  login(username: string, password: string, fcmToken?: string): Observable<ApiResponse<AuthResponse>> {
    const payload: Record<string, any> = {
      username,
      password,
      device_name: 'ionic-angular-device',
    };
    if (fcmToken) {
      payload['fcm_token'] = fcmToken;
    }

    return this.apiClient.post<ApiResponse<AuthResponse>>('login', payload).pipe(
      switchMap(async (response) => {
        if (response.success && response.data?.token && response.data?.user) {
          await this.persistSession(response.data.token, response.data.user);
        }
        return response;
      })
    );
  }

  loginWithGoogle(idToken: string, fcmToken?: string): Observable<ApiResponse<AuthResponse>> {
    const payload: Record<string, any> = {
      id_token: idToken,
      device_name: 'ionic-angular-device',
    };
    if (fcmToken) {
      payload['fcm_token'] = fcmToken;
    }

    return this.apiClient.post<ApiResponse<AuthResponse>>('auth/google', payload).pipe(
      switchMap(async (response) => {
        if (response.success && response.data?.token && response.data?.user) {
          await this.persistSession(response.data.token, response.data.user);
        }
        return response;
      })
    );
  }

  private async persistSession(token: string, user: User): Promise<void> {
    await this.storage.saveToken(token);
    await this.storage.saveUser(user);
    this.currentUser.next(user);
    this.authState.next(true);
  }

  async refreshUserProfile(): Promise<User | null> {
    try {
      const response = await firstValueFrom(
        this.apiClient.get<ApiResponse<User>>('user')
      );
      if (response?.success && response.data) {
        if (this.isWebOnlyRole(response.data.role)) {
          await this.logout();
          return null;
        }
        await this.storage.saveUser(response.data);
        this.currentUser.next(response.data);
        return response.data;
      }
      return null;
    } catch {
      return null;
    }
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.apiClient.post('logout', {}));
    } catch (error) {
      console.warn('⚠️ Gagal logout di server, tetap logout lokal:', error);
    }

    await this.storage.clearSession();
    this.currentUser.next(null);
    this.authState.next(false);
  }

  getAuthState(): Observable<boolean | null> {
    return this.authState.asObservable();
  }

  getCurrentUser(): Observable<User | null> {
    return this.currentUser.asObservable();
  }

  getCurrentUserValue(): User | null {
    return this.currentUser.value;
  }

  getBranchName(): string {
    return this.currentUser.value?.branch_name || '';
  }

  async updateUserBranch(branchId: number, branchName: string): Promise<void> {
    const current = this.currentUser.value;
    if (current) {
      const updated: User = {
        ...current,
        branch_id: branchId,
        branch_name: branchName,
      };
      await this.storage.saveUser(updated);
      this.currentUser.next(updated);
    }
  }

  isLoggedIn(): boolean {
    return this.authState.value === true;
  }

  isKoRole(role?: string | null): boolean {
    return role === 'ko' || role === 'kasir';
  }

  hasRole(role: string, user?: User | null): boolean {
    const target = user ?? this.currentUser.value;
    if (!target) return false;
    const norm = role.toLowerCase().trim();
    if (Array.isArray(target.all_roles) && target.all_roles.length > 0) {
      return target.all_roles.map((r) => String(r).toLowerCase().trim()).includes(norm);
    }
    if ((target.role || '').toLowerCase().trim() === norm) {
      return true;
    }
    if (Array.isArray(target.secondary_roles)) {
      return target.secondary_roles.map((r) => String(r).toLowerCase().trim()).includes(norm);
    }
    return false;
  }

  isDriverWithKasir(user?: User | null): boolean {
    const target = user ?? this.currentUser.value;
    if (!target) return false;
    return (target.role || '').toLowerCase().trim() === 'driver' && this.hasRole('kasir', target);
  }

  isKasirUser(user?: User | null): boolean {
    const target = user ?? this.currentUser.value;
    if (!target) return false;
    return Boolean(target.is_kasir) || this.hasRole('kasir', target);
  }

  canAccessKoManagement(user?: User | null): boolean {
    const target = user ?? this.currentUser.value;
    if (!target) return false;
    if (typeof target.can_access_ko_management === 'boolean') {
      return target.can_access_ko_management;
    }
    return this.isKoRole(target.role) && !this.hasRole('driver', target);
  }

  isWebOnlyRole(role?: string | null): boolean {
    return role === 'owner' || role === 'admin';
  }

  hasMultipleRoles(user?: User | null): boolean {
    const target = user ?? this.currentUser.value;
    if (!target) return false;
    if (typeof target.has_multiple_roles === 'boolean') {
      return target.has_multiple_roles;
    }
    const opRoles = (target.all_roles ?? [target.role])
      .map((r) => String(r).toLowerCase().trim())
      .filter((r) => ['ko', 'kasir', 'driver', 'sales'].includes(r));
    return new Set(opRoles).size > 1;
  }

  getActiveDutyRoles(user?: User | null): string[] {
    const target = user ?? this.currentUser.value;
    if (!target) return [];
    if (Array.isArray(target.active_duty_roles) && target.active_duty_roles.length > 0) {
      return target.active_duty_roles.map((r) => String(r).toLowerCase().trim()).filter(Boolean);
    }
    if (Array.isArray(target.all_roles) && target.all_roles.length > 0) {
      return target.all_roles.map((r) => String(r).toLowerCase().trim()).filter(Boolean);
    }
    return target.role ? [String(target.role).toLowerCase().trim()] : [];
  }

  hasActiveDutyRole(role: string, user?: User | null): boolean {
    const norm = role.toLowerCase().trim();
    return this.getActiveDutyRoles(user).includes(norm);
  }

  isActiveDriver(user?: User | null): boolean {
    return this.hasActiveDutyRole('driver', user);
  }

  isActiveKasir(user?: User | null): boolean {
    return this.hasActiveDutyRole('kasir', user);
  }

  isActiveKo(user?: User | null): boolean {
    return this.hasActiveDutyRole('ko', user);
  }

  isActiveKasirOnlyMode(user?: User | null): boolean {
    const roles = this.getActiveDutyRoles(user);
    return roles.includes('kasir') && !roles.includes('driver') && !roles.includes('ko');
  }

  isActiveDriverWithKasir(user?: User | null): boolean {
    const roles = this.getActiveDutyRoles(user);
    return roles.includes('driver') && roles.includes('kasir');
  }

  isDutyRoleLocked(user?: User | null): boolean {
    const target = user ?? this.currentUser.value;
    return Boolean(target?.duty_role_locked);
  }

  needsDutyRoleSelection(user?: User | null): boolean {
    const target = user ?? this.currentUser.value;
    return Boolean(target?.needs_duty_role_selection);
  }

  async updateActiveDutyRoles(state: {
    has_multiple_roles?: boolean;
    active_duty_roles?: string[];
    active_role_label?: string;
    duty_role_locked?: boolean;
    needs_duty_role_selection?: boolean;
    available_duty_modes?: DutyRoleOption[];
  }): Promise<void> {
    const current = this.currentUser.value;
    if (!current) return;

    const updated: User = {
      ...current,
      ...(state.has_multiple_roles !== undefined ? { has_multiple_roles: state.has_multiple_roles } : {}),
      ...(state.active_duty_roles !== undefined ? { active_duty_roles: state.active_duty_roles } : {}),
      ...(state.active_role_label !== undefined ? { active_role_label: state.active_role_label } : {}),
      ...(state.duty_role_locked !== undefined ? { duty_role_locked: state.duty_role_locked } : {}),
      ...(state.needs_duty_role_selection !== undefined
        ? { needs_duty_role_selection: state.needs_duty_role_selection }
        : {}),
      ...(state.available_duty_modes !== undefined ? { available_duty_modes: state.available_duty_modes } : {}),
    };
    await this.storage.saveUser(updated);
    this.currentUser.next(updated);
  }

  getDefaultRouteForUser(user?: User | null): string {
    const target = user ?? this.currentUser.value;
    if (!target) return '/login';

    if (this.hasMultipleRoles(target)) {
      if (this.isActiveKasirOnlyMode(target) && !this.canAccessKoManagement(target)) {
        return '/tabs/kasir';
      }
      if (this.isActiveDriver(target)) {
        return '/tabs/driver';
      }
      if (this.isActiveKo(target) || this.isActiveKasir(target)) {
        return '/tabs/ko';
      }
    }

    return this.getDefaultRouteForRole(target.role);
  }

  getDefaultRouteForRole(role?: string | null): string {
    if (this.isKoRole(role)) {
      return '/tabs/ko';
    }
    if (role === 'driver') {
      return '/tabs/driver';
    }
    if (role === 'sales') {
      return '/tabs/sales';
    }
    return '/login';
  }

  async checkAuthStatus(): Promise<boolean> {
    const token = await this.storage.getToken();
    if (!token) {
      return false;
    }

    try {
      const response = await firstValueFrom(
        this.apiClient.get<ApiResponse<User>>('user')
      );
      return response?.success === true;
    } catch {
      return false;
    }
  }

  getAuthStateValue(): boolean | null {
    return this.authState.value;
  }
}
