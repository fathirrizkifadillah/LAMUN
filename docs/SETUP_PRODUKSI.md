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
4. Buat **2 Grup Telegram**:
   - **Grup Siaga Desa (Umum):** Masukkan Kades, Perangkat Desa, Damkar/Relawan, dan Bot tadi.
   - **Grup Privat Terbatas (Kriminal/KDRT):** Masukkan hanya Kades, Bhabinkamtibmas/Polsek, dan Bot tadi.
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
| `TELEGRAM_CHAT_ID_PUBLIC` | `-100xxxxxxxxxx` | Ya |
| `TELEGRAM_CHAT_ID_PRIVATE` | `-100yyyyyyyyyy` | Ya |
| `WA_GATEWAY_TOKEN` | *(Token Fonnte jika desa upgrade)* | Opsional |
| `WA_TARGETS_PUBLIC` | `62812xxx,120363xxx@g.us` | Opsional |
| `WA_TARGETS_PRIVATE` | `62813xxx` | Opsional |

5. Kembali ke tab **Editor**, pilih fungsi **`testSetup`** di dropdown atas -> klik **Run** -> izinkan akses Drive/Sheets/External Request. Pastikan grup Telegram menerima pesan tes.
6. Klik **Deploy -> New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Klik **Deploy** dan salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).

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
