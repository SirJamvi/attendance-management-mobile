import { APP_VERSION } from './app-version';

export interface ReleaseHighlightItem {
  icon: string;
  badge?: string;
  title: string;
  description: string;
}

export interface ReleaseAnnouncementConfig {
  version: string;
  holdSeconds: number;
  title: string;
  subtitle: string;
  highlights: ReleaseHighlightItem[];
}

export const LATEST_RELEASE_ANNOUNCEMENT: ReleaseAnnouncementConfig = {
  version: APP_VERSION,
  holdSeconds: 15,
  title: 'Info Pembaruan Terbaru',
  subtitle: 'Fitur baru: Pilihan Mode Tugas Harian (Single Role vs Double Role) untuk karyawan multi-role.',
  highlights: [
    {
      icon: 'sparkles-outline',
      badge: 'PILIH MODE TUGAS',
      title: 'Pilih Single Role atau Double Role Sebelum Check-In',
      description:
        'Karyawan multi-role (misal Driver + Kasir) kini dapat memilih bertugas sebagai Driver Saja, Kasir Saja, atau Double Role setiap hari maupun setiap pergantian shift.',
    },
    {
      icon: 'lock-closed-outline',
      badge: 'KUNCI OTOMATIS',
      title: 'Terkunci Setelah Check-In, Reset Saat Pulang',
      description:
        'Mode tugas dapat diubah bebas sebelum Check-In dan otomatis terkunci setelah Check-In. Setelah absen pulang, mode dapat dipilih kembali untuk shift atau hari berikutnya.',
    },
    {
      icon: 'shield-checkmark-outline',
      badge: 'SYARAT & KPI SESUAI MODE',
      title: 'Menu, Syarat Pulang, & Gaji Mengikuti Mode Harian',
      description:
        'Menu aplikasi, syarat opname/armada, target KPI driver, serta perhitungan gaji otomatis menyesuaikan mode tugas yang Anda pilih hari itu.',
    },
  ],
};
