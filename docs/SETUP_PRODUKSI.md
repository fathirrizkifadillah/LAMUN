# Panduan Setup Produksi LAMUN (Biaya Operasional Rp0)

Dokumen ini berisi langkah manual yang perlu dilakukan sekali saat menaikkan LAMUN ke produksi (masing-masing desa menjalankan langkah ini memakai akun resmi desanya sendiri).

---

## 1. Siapkan Akun Google Resmi Desa
Jangan pakai akun Google pribadi mahasiswa KKN agar serah terima bersih.
1. Buat atau gunakan 1 akun Gmail resmi desa (contoh: `siaga.desamuncang@gmail.com`).
2. Login ke akun tersebut, lalu buat 1 **Google Sheets** baru bernama `Log_Siaga_Desa_Muncang`.
3. Catat **Spreadsheet ID** dari URL-nya:
   `https://docs.google.com/spreadsheets/d/SPREADSHEET_ID_DISINI/edit`

---

## 2. Buat Bot Telegram & Ambil Chat ID
1. Buka Telegram, cari **`@BotFather`**, kirim `/newbot`.
2. Beri nama bot (misal: `Bot Siaga Desa Muncang`) dan username (`lamun_muncang_bot`).
3. Simpan **`TELEGRAM_BOT_TOKEN`** yang diberikan BotFather.
4. Buat **Grup Telegram sesuai struktur Desa Muncang** (masukkan Bot yang sama ke tiap grup):
   - **Publik (Darurat & Aduan):** Pemerintah Desa (`TG_CHAT_DESA`), RPB / Rencana Penanggulangan Bencana (`TG_CHAT_RPB`), Kepala Dusun (`TG_CHAT_KADUS`), Bidang Kesra (`TG_CHAT_KESRA`), Sekretaris Desa / Sekdes (`TG_CHAT_SEKDES`).
   - **Privat (Kriminal / KDRT / Rahasia):** Bidang Kesra Privat (`TG_CHAT_KESRA_PRIVAT`) dan Kepala Dusun Privat (`TG_CHAT_KADUS_PRIVAT`), atau gabungkan sementara ke 1 grup `TELEGRAM_CHAT_ID_PRIVATE`.
5. Kirim 1 pesan sembarang di masing-masing grup, lalu buka URL berikut di browser (ganti `TOKEN`):
   `https://api.telegram.org/botTOKEN/getUpdates`
6. Cari nilai `"chat":{"id":-100xxxxxxxxxx}` untuk masing-masing grup. Catat sebagai:
   - `TELEGRAM_CHAT_ID_PUBLIC`
   - `TELEGRAM_CHAT_ID_PRIVATE`

---

## 3. Pasang Backend Gratis di Google Apps Script
1. Dari Google Sheets `Log_Siaga_Desa_Muncang`, klik menu **Extensions -> Apps Script**.
2. Hapus kode bawaan, lalu salin seluruh isi file [`backend/apps-script/Code.gs`](../backend/apps-script/Code.gs) ke editor Apps Script.
3. Simpan (`Ctrl+S`).
4. Klik ikon gerigi **Project Settings** di sidebar kiri -> gulir ke **Script Properties** -> klik **Add script property** dan masukkan:

| Property | Nilai Contoh | Wajib? |
| :--- | :--- | :--- |
| `VILLAGE_NAME` | `Desa Muncang` | Ya |
| `APP_SHORT_NAME` | `LAMUN` | Ya |
| `SPREADSHEET_ID` | *(ID Google Sheets langkah 1)* | Ya |
| `TELEGRAM_BOT_TOKEN` | *(Token dari @BotFather)* | Ya |
| `TELEGRAM_CHAT_ID_PUBLIC` | `-100xxxxxxxxxx` *(Grup Siaga Desa / fallback umum)* | Ya |
| `TELEGRAM_CHAT_ID_PRIVATE` | `-100yyyyyyyyyy` *(Grup Privat Kesra & Kadus / fallback privat)* | Ya |
| `TELEGRAM_CHAT_ID_ADUAN` | `-100zzzzzzzzzz` *(Grup khusus Aduan Warga, opsional)* | Opsional |
| `TG_CHAT_DESA` | `-100...` *(Pemerintah Desa)* | Opsional |
| `TG_CHAT_RPB` | `-100...` *(RPB — Rencana Penanggulangan Bencana)* | Opsional |
| `TG_CHAT_KADUS` | `-100...` *(Kepala Dusun — jalur publik)* | Opsional |
| `TG_CHAT_KESRA` | `-100...` *(Bidang Kesra / Kesejahteraan Rakyat — publik)* | Opsional |
| `TG_CHAT_SEKDES` | `-100...` *(Sekretaris Desa / Sekdes)* | Opsional |
| `TG_CHAT_KESRA_PRIVAT` | `-100...` *(Bidang Kesra — jalur privat)* | Opsional |
| `TG_CHAT_KADUS_PRIVAT` | `-100...` *(Kepala Dusun — jalur privat)* | Opsional |
| `WEB_APP_URL` | `https://script.google.com/macros/s/.../exec` *(untuk tombol status Telegram)* | Opsional |
| `WABLAS_DOMAIN` | `https://jkt.wablas.com` *(Domain server Wablas v2)* | Opsional |
| `WABLAS_TOKEN` | *(API Token device Wablas)* | Opsional |
| `WABLAS_SECRET_KEY` | *(Secret Key Wablas bila aktif)* | Opsional |
| `WA_TARGETS_PUBLIC` | `62831xxx` atau `120363xxx@g.us` *(fallback umum WA)* | Opsional |
| `WA_TARGETS_PRIVATE` | `62851xxx` *(fallback privat WA)* | Opsional |
| `WA_TARGET_DESA` | `62831xxx` *(Kades / Pemerintah Desa)* | Opsional |
| `WA_TARGET_RPB` | `62878xxx` *(RPB)* | Opsional |
| `WA_TARGET_KADUS` | `628...` *(Kepala Dusun — publik)* | Opsional |
| `WA_TARGET_KESRA` | `62851xxx` *(Bidang Kesra — publik)* | Opsional |
| `WA_TARGET_SEKDES` | `62819xxx` *(Sekdes)* | Opsional |
| `WA_TARGET_KESRA_PRIVAT` | `62851xxx` *(Bidang Kesra — privat)* | Opsional |
| `WA_TARGET_KADUS_PRIVAT` | `628...` *(Kepala Dusun — privat)* | Opsional |
| `WA_GATEWAY_TOKEN` | *(Alternatif Token Fonnte bila tidak memakai Wablas)* | Opsional |

> **Cara kerja routing multi-pihak:** Jika `TG_CHAT_*` diisi (cukup pakai 1 Bot yang sama dimasukkan ke beberapa grup), laporan otomatis dikirim **hanya ke grup instansi yang dicentang pelapor**. Jika ada instansi yang belum punya `TG_CHAT_*` sendiri, otomatis fallback ke `TELEGRAM_CHAT_ID_PUBLIC` (atau `TELEGRAM_CHAT_ID_PRIVATE` untuk laporan privat — tidak pernah bocor ke grup publik).

5. Kembali ke tab **Editor**, pilih fungsi **`testSetup`** di dropdown atas -> klik **Run** -> izinkan akses Drive/Sheets/External Request. Tab `Log_Umum`, `Log_Aduan`, `Log_Privat` otomatis dibuat lengkap dengan **dropdown & warna kolom Status** (`Menunggu`, `Ditangani`, `Selesai`, `Tidak Valid`), dan semua grup Telegram terdaftar menerima pesan tes.
6. Klik **Deploy -> New deployment** (atau **Manage deployments -> Edit -> Versi baru** bila sedang memperbarui kode agar URL lama tidak berubah):
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Klik **Deploy** dan salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).
8. **Aktifkan tombol status langsung di Telegram (`[Tangani]` `[Selesai]` `[Tidak Valid]`):**
   - Masuk ke **Project Settings -> Script Properties**, tambahkan **`WEB_APP_URL`** berisi Web app URL langkah 7 -> Simpan.
   - Kembali ke **Editor**, pilih fungsi **`setupTelegramWebhook`** -> klik **Run**.
   - Sejak saat itu, petugas cukup klik tombol **`Tangani` / `Selesai` / `Tidak Valid`** di bawah pesan Telegram (atau ketik `/catatan ID_LAPORAN isi catatan` untuk menambah catatan petugas, dan `/id` untuk melihat Chat ID grup baru). Google Sheets dan pelacakan status warga otomatis ter-update.

---

## 4. Deploy Frontend (Vercel / Cloudflare Pages) — 1 Repo untuk 2 Desa
Cukup pakai **1 repositori GitHub (`main` branch)** untuk Desa Muncang dan desa temanmu:

### Deployment 1 — Desa Muncang (`LAMUN`)
1. Import repo GitHub ke Vercel atau Cloudflare Pages.
2. Tambahkan **Environment Variables**:
   - `VITE_VILLAGE_ID=muncang`
   - `VITE_API_ENDPOINT=https://script.google.com/macros/s/.../exec` *(URL Apps Script Desa Muncang)*
   - `VITE_WHATSAPP_NUMBER=628xxxxxxxxxx` *(nomor piket WA Desa Muncang)*
   - `VITE_OFFICIAL_WEB_URL=` *(opsional jika web desa sudah ada)*
3. Klik **Deploy**.

### Deployment 2 — Desa Teman KKN (`LASU` / sesuai config di `src/config/villages.ts`)
1. Buat project baru dari **repo dan branch `main` yang sama**.
2. Setel **Environment Variables** berbeda:
   - `VITE_VILLAGE_ID=sukamaju` *(atau ID desa temanmu yang ditambahkan di `src/config/villages.ts`)*
   - `VITE_API_ENDPOINT=https://script.google.com/macros/s/.../exec` *(URL Apps Script desa temanmu)*
   - `VITE_WHATSAPP_NUMBER=628yyyyyyyyyy`
3. Klik **Deploy**.

---

## 5. Cara Mengaktifkan Upgrade WA Gateway (Jika Desa Setuju Biaya)
Tidak perlu ubah kode maupun deploy ulang frontend:
1. Siapkan 1 kartu SIM khusus nomor bot desa dan hubungkan ke akun Fonnte.
2. Buka Apps Script -> **Project Settings -> Script Properties**, isi `WA_GATEWAY_TOKEN`, `WA_TARGETS_PUBLIC`, dan `WA_TARGETS_PRIVATE`.
3. Mulai laporan berikutnya, pesan otomatis terkirim ke WhatsApp paralel dengan Telegram.
