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
  subtitle: 'Perbaikan sinkronisasi data kasbon POS & pencatatan status hijau Follow-Up Kasbon.',
  highlights: [
    {
      icon: 'shield-checkmark-outline',
      badge: 'SINKRON POS',
      title: 'Data Kasbon 100% Sesuai Web POS',
      description:
        'Transaksi yang dibatalkan atau di-void di POS otomatis dikecualikan dan sisa tagihan kini menghitung potongan deposit secara akurat.',
    },
    {
      icon: 'checkmark-circle-outline',
      badge: 'FOLLOW-UP HIJAU',
      title: 'Status Follow-Up Tersimpan Sebelum Buka WA',
      description:
        'Klik Chat WA Tagihan kini menyimpan log permanen ke server sebelum membuka WhatsApp sehingga kartu langsung berubah hijau dan sinkron lintas shift.',
    },
    {
      icon: 'time-outline',
      badge: 'REAL-TIME',
      title: 'Tombol Refresh POS Langsung di Form Kasbon',
      description:
        'Kasir dapat menekan tombol Refresh POS untuk memuat ulang status pelunasan terbaru tanpa perlu keluar halaman.',
    },
  ],
};
