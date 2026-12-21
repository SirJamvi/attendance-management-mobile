# 📋 Attendance & Operations Management (Mobile & Backend)
> **Konteks Proyek & Aturan Tetap untuk Antigravity AI**  
> Terakhir diperbarui: 21 Desember 2026

Dokumen ini berisi seluruh ringkasan arsitektur, basis data, aturan bisnis, dan fitur yang telah diimplementasikan. File ini dibaca otomatis di setiap room baru untuk menghemat token dan menjaga konsistensi kode.

---

## 1. Arsitektur Proyek & Lingkungan

* **Aplikasi Mobile** (`attendance-management-mobile`):
  - Stack: Ionic 8 + Angular 19 + TypeScript + Capacitor (Android/Web).
  - Branch Git: `main` (Push ke `origin main`).
* **Backend API** (`attendance-management`):
  - Stack: Laravel 11 + PHP 8.2 + MySQL.
  - Server Production: cPanel VPS `[resdigaz@bekantan attendance.eskristalkarawang.com]`.
  - Branch Git: `develop` (Push ke `origin develop`, lalu `git pull origin develop` di server).

---

## 2. Aturan Penting Database Ganda & SSO Multi-Tenant

1. **Koneksi `mysql` (Lokal Absensi)**:
   - Tabel: `form_submissions`, `forms`, `form_schedules`, `form_answers`, `deliveries`, `attendances`, `shifts`, `vehicles`, `user_payroll_configs`.
2. **Koneksi `buku_digital` (Pusat SSO)**:
   - Tabel: `users`, `roles`, `branches`.
   - Scope Multi-Tenant: `BUKU_DIGITAL_BUSINESS_ID=10`.
3. ⚠️ **ATURAN MUTLAK QUERY SILANG DATABASE**:
   - Model `User` terhubung ke koneksi `buku_digital`.
   - Model `FormSubmission` & `Delivery` terhubung ke koneksi `mysql`.
   - **DILARANG KERAS** menggunakan `whereHas('user', ...)` pada model lokal, karena Laravel akan menjalankan SQL `EXISTS` pada koneksi `mysql` dan menyebabkan crash: `Unknown column 'business_id' in 'WHERE'`.
   - **Solusi Benar**: Query `User` terlebih dahulu untuk mengambil ID, lalu gunakan `whereIn('user_id', $userIds)` pada model lokal:
     ```php
     $userIds = \App\Models\User::where('name', 'LIKE', '%dika%')->pluck('id');
     $subs = \App\Models\FormSubmission::whereIn('user_id', $userIds)->get();
     ```

---

## 3. Aturan Bisnis & Logika Peran (Roles)

### A. Driver (Kurir Pengiriman)
* **Pengiriman Multi-Varian Bal**:
  - Kolom DB: `qty_20kg`, `qty_15kg`, `qty_10kg`, `qty_5kg`.
  - Total Bal = $\text{qty\_20kg} + \text{qty\_15kg} + \text{qty\_10kg} + \text{qty\_5kg}$.
  - Seluruh varian (termasuk 10kg, 15kg, 5kg) **masuk hitungan target ritase harian**.
  - Target ritase: **20 bal** (shift reguler) / **13 bal** (helper rangkap).
* **Input Manual Pengiriman (`bulk-delivery`)**:
  - Driver bisa input mandiri jika nota POS belum ada (`input_mode: 'manual'`).
  - Status awal `pending` menunggu persetujuan KO.
* **Foto Kartu Nama & Bukti Pengiriman**:
  - Driver bisa memilih **Kamera** atau **Galeri HP**.
  - **Validasi EXIF Usia Foto**:
    - **Kartu Nama (`delivery-proof`)**: Maksimal **hari kemarin (H-1)** berdasarkan kalender lokal & **wajib memiliki tanggal EXIF asli** (foto tanpa EXIF seperti screenshot/unduhan WA otomatis ditolak).
    - **Bukti Pengiriman (`bulk-delivery`)**: Maksimal **7 hari**; foto tanpa EXIF diizinkan dengan notifikasi tanggal hari ini.
* **Gatekeeper Pulang**:
  - Driver tidak bisa absen pulang jika target ritase belum tercapai, kecuali diberi **Bypass Checkout** oleh KO (`checkout_bypass_approved`).

---

### B. KO / Kasir (Kepala Operasional)
* **Deteksi Shift Dinamis & Aturan Checksheet**:
  - Presensi check-in $< 08:00$ WIB $\rightarrow$ **Shift Pagi** (Fase aktif: Pagi, Siang, Sore).
  - Presensi check-in $\ge 08:00$ WIB (misal 13:00 WIB) $\rightarrow$ **Shift Siang** (Fase aktif: Siang, Sore, Malam).
  - Slot Fase Pagi (seperti "Presensi & Buka Depot Pagi") otomatis **`Dilewati (Shift)` / `Exempt`** untuk KO Shift Siang tanpa penalti nilai KPI.
* **Presensi & Buka Depot Pagi**:
  - Bersifat otomatis (`auto_source: attendance_checkin`). Otomatis `Done` saat KO check-in masuk via GPS + selfie (bukan formulir manual).
* **Rekonsiliasi Kas Laci (Closing POS)**:
  - Dihitung **murni per user kasir (`created_by`)**, mencocokkan angka **`SALDO KAS LACI (FISIK)`** di POS Buku Digital masing-masing kasir (tidak digabung antar-kasir).
* **Approval Pengiriman Driver (Single Container per Driver)**:
  - Halaman `ko-deliveries` mengelompokkan pengiriman per driver agar rapi.
  - Ringkasan container: Nama Driver, Armada, Badge Pending/Approved, Total Bal per Varian, Total Setoran Kasir.
  - **Tombol "Rincian Toko"**: Membuka modal detail toko untuk melihat foto kartu nama dan pembayaran.
  - **Tombol "Approve Semua (X)"**: Batch approval 1 klik melalui `POST /api/v1/ko/deliveries/approve-driver-batch`.
* **Validasi Kartu Nama Pelanggan (Leads Prospek Baru)**:
  - Halaman Approval KO kini memiliki 2 sub-tab: **Pengiriman Bal** dan **Kartu Nama**.
  - KO memeriksa calon pelanggan: Nama Toko, Nomor HP (tombol Chat WA 1-klik), alamat, catatan, titik GPS Maps, dan foto kartu nama/plang toko.
  - **Tombol "Validasi (Setujui)"**: Mengesahkan kartu nama sebagai `valid` (`verified_by = $ko->id`).
  - **Tombol "Tolak"**: Memasukkan alasan penolakan (misal: foto buram / bukan toko asli). Kartu yang ditolak otomatis gugur dari perhitungan KPI mingguan/bulanan driver.
* **Notifikasi Suara Live**:
  - Halaman checksheet KO memiliki audio chime + toast alert saat driver mengunggah inspeksi motor baru.

---

### C. Rangkap Jabatan (`Driver + Kasir` & `KO + Kasir`), Payroll Dinamis, & Gatekeeper Opname Kasir
* **Sumber Role Rangkap (`secondary_roles`)**:
  - Diatur dari Buku Digital (`buku_digital.users.secondary_roles` JSON array); sistem Absensi & Mobile membaca otomatis secara read-only (`User::allRoles()`, `hasRole()`, `isKasir()`, `isDriverWithKasir()`, `isDoubleJobKasir()`, `canAccessKoManagement()`).
* **Pemisahan Menu Mobile `Driver + Kasir`**:
  - Driver yang memiliki role tambahan `kasir` mendapat menu **`Tugas Kasir`** (`/tabs/driver/kasir-jobs`) berisi 3 job checksheet kasir (`ko-opname-stok`, `ko-followup-kasbon`, `kasir-closing-pos`) + **Tracker Transaksi POS 4-Jam**, **TANPA** akses fitur manajemen KO (Approval Driver, Validasi Kartu Nama, Gate-Pass, Mutasi Cabang, Verifikasi Inspeksi Motor, KPI KO).
* **Validasi 4 Job Kasir & Upah Rangkap Dinamis Per User**:
  - Upah rangkap per user disimpan di tabel lokal `user_payroll_configs.double_job_daily_wage` (diatur per user lewat menu **Laporan Gaji / Payroll**).
  - Tarif rangkap cair (maks 1x per tanggal unik) jika **seluruh 4 job kasir** hari itu terpenuhi:
    1. **Transaksi POS (`buku_digital.transactions`)**: Setiap blok **4 jam** kerja sejak check-in wajib ada minimal `+1` transaksi baru (`created_by = user_id`, `type = 'sale'`, non-void).
    2. **Opname Stok (`ko-opname-stok`)**: Seluruh slot fase aktif terpenuhi (Mobile atau two-way sync `opname_sessions` POS).
    3. **Follow-Up Kasbon (`ko-followup-kasbon`)**: Minimal 1x submission hari tersebut.
    4. **Closing POS (`kasir-closing-pos`)**: Minimal 1x submission valid (`actual_cash_drawer` tidak null).
  - Jika salah satu dari 4 job tidak terpenuhi, upah hari tersebut otomatis **fallback ke upah shift/role bawaan sistem**.
* **Gatekeeper Opname Pagi & Sore untuk Role Kasir (`KasirOpnameGatekeeperService`)**:
  - Seluruh user ber-role `kasir` (Kasir murni, `KO + Kasir`, `Driver + Kasir`) **wajib menyelesaikan Opname Stok Pagi** sebelum bisa **Check-In**, dan **wajib menyelesaikan Opname Stok Sore** sebelum bisa **Check-Out** (mendukung input via Mobile maupun two-way sync `opname_sessions` Web POS, serta tetap mendukung bypass KO/Owner & cuti).
* **System Secure Follow-Up Kasbon (> 3 Hari) & QRIS Adin Crystal**:
  - Form `ko-followup-kasbon` bersifat fleksibel sepanjang jam shift kerja kasir (`00:00–23:59`, tanpa batas jam 12:00–14:00, tanpa `is_late_submission`, dan bisa dibuka/dikirim ulang).
  - Klik tombol **Chat WA** pada mobile otomatis mencatat log permanen per pelanggan ke `kasbon_followup_logs` (`POST /api/v1/ko/checksheets/kasbon/log-followup`) yang tersinkronisasi lintas shift selama 3 hari terakhir, serta menyisipkan link halaman QRIS publik resmi Adin Crystal (`/qris/adin-crystal?nominal=...`) ke teks WhatsApp.
  - Pelanggan kasbon usia **> 3 hari** yang belum di-follow up dalam 3 hari terakhir memicu: (1) pemblokiran **Check-Out** kasir (`KASIR_CHECKOUT_KASBON_BLOCKED`), (2) pemotongan KPI otomatis (`ko_kpi_kasbon_penalty_per_customer`, default Rp 5.000/pelanggan), dan (3) Alert merah di Dashboard Owner (`admin.dashboard`).
* **Gatekeeper Setor Uang Closing POS (`kasir_cash_handover_checkout`)**:
  - Seluruh user ber-role `kasir` (Kasir murni, `KO + Kasir`, `Driver + Kasir`) **wajib submit `kasir-closing-pos` milik dirinya sendiri (`user_id`) dengan nominal setor (`cash_handover_amount`) > Rp 0** sebelum bisa **Check-Out** (`KASIR_CHECKOUT_HANDOVER_BLOCKED`; bila uang tunai laci nihil Rp 0 wajib Bypass Checkout KO/Owner).

---

## 4. Alur Kerja & Deploy Standar

* **Otomatisasi Deploy Staging via FTP (`staging.resdigaza.my.id`)**:
  - Setiap kali Antigravity membuat atau mengubah file backend di `attendance-management`, Antigravity **WAJIB LANGSUNG** mengeksekusi skrip upload:
    ```powershell
    powershell -ExecutionPolicy Bypass -File "E:\SYSTEM\attendance-management\deploy-ftp.ps1" -Recent
    ```
    atau `-Files "<path/file>"` agar server staging langsung terupdate otomatis tanpa menunggu manual git push/pull.
* **Jika ada perubahan Backend Production**:
  ```bash
  # Di server:
  cd /home/resdigaz/attendance.eskristalkarawang.com
  git pull origin develop
  php artisan route:clear
  php artisan cache:clear
  ```
* **Otomatisasi Versi Aplikasi Mobile (Semantic Versioning — WAJIB Tanpa Perintah User)**:
  - Setiap kali Antigravity membuat perubahan kode pada `attendance-management-mobile`, sebelum menjalankan `npm run build`, `npm run ota:pack`, atau `git push`, Antigravity **WAJIB OTOMATIS** menaikkan versi sesuai tingkat perubahan melalui skrip `scripts/bump-version.ps1`:
    - `npm run release:patch` $\rightarrow$ Bug fix / perubahan tampilan atau teks ringan (naikkan angka belakang, misal `2.1.0` $\rightarrow$ `2.1.1`).
    - `npm run release:minor` $\rightarrow$ Penambahan fitur baru (naikkan angka tengah & reset belakang ke `0`, misal `2.1.0` $\rightarrow$ `2.2.0`).
    - `npm run release:major` $\rightarrow$ Rombak besar / breaking change / wajib update APK native (naikkan angka depan, misal `2.1.0` $\rightarrow$ `3.0.0`).
  - Skrip ini otomatis menyinkronkan `package.json`, `src/environments/app-version.ts` (tampil dinamis di layar **Login** & **Profil** + badge `(OTA)` dari `OtaUpdateService`), dan `android/app/build.gradle` (`versionName` & `versionCode +1`).
* **Otomatisasi Release Notes Pop-Up 15 Detik (`src/environments/release-notes.ts` — WAJIB Tanpa Perintah User)**:
  - Setiap kali ada penambahan fitur baru atau perubahan aturan penting pada `attendance-management-mobile`, **sebelum** menjalankan `npm run build`, `npm run ota:publish:staging`, `npm run ota:publish:prod`, atau `git push`, Antigravity **WAJIB OTOMATIS** memperbarui `src/environments/release-notes.ts` (`LATEST_RELEASE_ANNOUNCEMENT`: `subtitle` & `highlights`) agar pop-up pengumuman wajib 15 detik (`WhatsNewOverlayComponent`) selalu menampilkan informasi rilis terbaru.
  - Gunakan hanya nama icon Ionicons yang sudah terdaftar di `WhatsNewOverlayComponent`: `sparkles-outline`, `camera-outline`, `shield-checkmark-outline`, `notifications-outline`, `stats-chart-outline`, `eye-outline`, `lock-closed-outline`, `checkmark-circle-outline`, `time-outline`.
* **Perintah Cepat OTA Otomatis (Terminal Lokal Windows — Tanpa cPanel / SSH)**:
  - **Konfigurasi Lokal**: URL server dan secret OTA disimpan pada file lokal `.env.ota` (gitignored; template tersedia di `.env.ota.example`). Secret dicocokkan dengan `OTA_PUBLISH_SECRET` (atau fallback `BUKU_DIGITAL_SECRET`) via header `X-Ota-Secret` ke endpoint `POST /api/v1/app/publish-ota`.
  - **Trigger Prompt User `"lakukan ota staging"`**:
    Antigravity langsung menjalankan di terminal lokal `e:\SYSTEM\attendance-management-mobile`:
    ```powershell
    npm run ota:publish:staging -- -Notes "<ringkasan perubahan>"
    ```
    *(Otomatis build `--configuration development` agar tetap mengarah ke Staging + pack zip + upload & publish ke Staging + verifikasi `check-update` live).*
  - **Trigger Prompt User `"lakukan ota prod"`**:
    Antigravity memastikan versi sudah naik (`release:patch` / `release:minor` / `release:major`) bila ada perubahan `src/` yang belum di-bump, lalu langsung menjalankan di terminal lokal `e:\SYSTEM\attendance-management-mobile`:
    ```powershell
    npm run ota:publish:prod -- -Notes "<ringkasan perubahan>"
    ```
    *(Otomatis build `--configuration production` agar mengarah ke Production `attendance.eskristalkarawang.com` + pack zip + upload & publish ke Production + verifikasi `check-update` live, lalu git push ke `main`).*
* **Jika ada perubahan Mobile (Live Update OTA Manual / Fallback CLI Server)**:
  - Edit kode Angular/TypeScript di mobile seperti biasa.
  - Jalankan `npm run release:patch` / `release:minor` / `release:major` sesuai jenis perubahan.
  - Pastikan `npm run build` berhasil tanpa error TypeScript / Angular.
  - Jalankan packaging bundle OTA di terminal mobile:
    ```bash
    npm run ota:pack
    ```
    *(Menghasilkan bundle zip web super ringan ~0.8 MB di `dist-ota/bundle-<versi>.zip`)*.
  - Unggah file zip tersebut ke server backend (`storage/app/ota/`) dan jalankan publish (atau otomatis via `npm run ota:publish:prod`):
    ```bash
    php artisan app:publish-ota <versi> --zip="storage/app/ota/bundle-<versi>.zip" --notes="<Catatan perbaikan fitur>"
    ```
  - Push kode mobile ke branch `main`.
  - *Hasil*: Seluruh Driver dan KO otomatis menerima fitur baru di latar belakang saat membuka aplikasi tanpa perlu install ulang / update APK Play Store.
  - *(Khusus jika ada update native skala besar seperti penambahan plugin hardware baru / izin Android baru, gunakan opsi `-ForceNative` atau `--force-native`)*:
    ```powershell
    npm run ota:publish:prod -- -ForceNative -Notes "Pembaruan besar sistem. Silakan update APK."
    # atau di server: php artisan app:publish-ota <versi> --force-native --notes="Pembaruan besar sistem. Silakan update APK."
    ```
