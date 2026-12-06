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
  subtitle: 'Mohon baca informasi fitur & aturan operasional terbaru sebelum melanjutkan.',
  highlights: [
    {
      icon: 'camera-outline',
      badge: 'WAJIB DRIVER',
      title: 'Konfirmasi Berangkat & Foto Terpal',
      description:
        'Setiap pesanan POS (Bulk maupun Single) yang dipilih kasir kini wajib dikonfirmasi berangkat dengan foto muatan sebelum meninggalkan depot.',
    },
    {
      icon: 'time-outline',
      badge: 'ATURAN 18:00 WIB',
      title: 'Terpal Wajib Siang, Opsional Malam',
      description:
        'Input sebelum jam 18:00 WIB wajib pasang terpal menutupi es dan foto. Mulai 18:00 WIB ke atas, terpal bersifat opsional namun foto muatan tetap wajib.',
    },
    {
      icon: 'notifications-outline',
      badge: 'AKSES CEPAT',
      title: 'Pop-up Otomatis, Banner & Rekap Order',
      description:
        'Pesanan baru dari kasir memunculkan bunyi notifikasi + pop-up otomatis, banner di Dashboard Presensi, serta kartu prioritas di bagian atas menu Rekap Order.',
    },
    {
      icon: 'stats-chart-outline',
      badge: 'KPI 10%',
      title: 'Masuk Penilaian KPI & Syarat Pulang',
      description:
        'Konfirmasi dalam <= 15 menit bernilai 100% di komponen KPI Operasional (Inspeksi 15% + Bal 15% + Terpal 10%) dan menjadi syarat sebelum absen pulang.',
    },
    {
      icon: 'eye-outline',
      badge: 'REAL-TIME',
      title: 'Pantauan Langsung Kasir, KO & Admin',
      description:
        'Status kesiapan berangkat, waktu persiapan, dan foto muatan tampil langsung di Dashboard Kasir, halaman Admin Users, serta menu Approval KO.',
    },
  ],
};
