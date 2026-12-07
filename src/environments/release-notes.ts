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
  subtitle: 'Mohon baca aturan terbaru Closing POS Kasir/KO dan pembaruan sistem sebelum melanjutkan.',
  highlights: [
    {
      icon: 'shield-checkmark-outline',
      badge: 'WAJIB KASIR / KO',
      title: 'Nominal Setor Closing POS Wajib > Rp 0',
      description:
        'Saat menutup shift (Closing POS), kolom Nominal Setor ke Owner/Bank kini wajib diisi lebih dari Rp 0 selama ada uang fisik di laci (tidak bisa dibiarkan kosong atau Rp 0).',
    },
    {
      icon: 'checkmark-circle-outline',
      badge: 'CARA INPUT',
      title: 'Hitung Total Fisik Laci Sebelum Disetor',
      description:
        'Isi Total Uang Fisik Laci dengan seluruh uang nyata di laci SEBELUM disetor (termasuk jika ada lebih/kurang), lalu isi Nominal Setor ke Owner/Bank. Sisa modal laci untuk besok otomatis dihitung sistem.',
    },
    {
      icon: 'stats-chart-outline',
      badge: 'AKURAT REAL-TIME',
      title: 'Rekonsiliasi & Sinkronisasi Tutup Shift',
      description:
        'Modal Awal, Masuk Laci, Keluar Laci, Ekspektasi POS, dan Selisih (Variance) kini tercatat otomatis ke Buku Digital saat closing berhasil dikirim.',
    },
    {
      icon: 'camera-outline',
      badge: 'PENGINGAT DRIVER',
      title: 'Konfirmasi Berangkat & Foto Terpal',
      description:
        'Setiap pesanan POS (Bulk maupun Single) tetap wajib dikonfirmasi berangkat beserta foto muatan (terpal wajib sebelum 18:00 WIB) sebagai komponen KPI dan syarat absen pulang.',
    },
  ],
};
