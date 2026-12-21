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
  subtitle: 'Mohon baca aturan terbaru Follow-Up Kasbon (> 3 Hari), QRIS Adin Crystal, & Gatekeeper Setor Uang sebelum melanjutkan.',
  highlights: [
    {
      icon: 'sparkles-outline',
      badge: 'QRIS + WA OTOMATIS',
      title: 'Follow-Up Kasbon + Link QRIS Adin Crystal',
      description:
        'Pesan tagihan WhatsApp pelanggan kini otomatis menyertakan tautan QRIS resmi Adin Crystal lengkap dengan nominal tagihan agar pelanggan bisa langsung membayar.',
    },
    {
      icon: 'time-outline',
      badge: 'TANPA BATAS JAM',
      title: 'Fleksibel Sepanjang Shift & Sinkron Antar-Shift',
      description:
        'Follow-Up Kasbon bisa dikerjakan kapan saja selama jam shift kerja aktif (tanpa batas 12:00–14:00 WIB) dan statusnya otomatis tersinkronisasi lintas shift selama 3 hari.',
    },
    {
      icon: 'shield-checkmark-outline',
      badge: 'SECURE KASBON > 3 HARI',
      title: 'Kasbon > 3 Hari Wajib Di-Follow Up Sebelum Pulang',
      description:
        'Jika masih ada pelanggan kasbon menunggak > 3 hari yang belum di-follow up dalam 3 hari terakhir, Absen Pulang kasir terkunci otomatis dan KPI bulanan akan terpotong.',
    },
    {
      icon: 'lock-closed-outline',
      badge: 'WAJIB SETOR UANG',
      title: 'Closing POS (> Rp 0) Syarat Absen Pulang Kasir',
      description:
        'Setiap kasir (Kasir, KO+Kasir, Driver+Kasir) wajib mengisi Form Closing POS Mobile dengan nominal setor > Rp 0 sebelum absen pulang. Bila uang tunai nihil (Rp 0), ajukan Bypass ke KO/Owner.',
    },
  ],
};
