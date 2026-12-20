# Panduan Setup Produksi LAMUN (WhatsApp Wablas v2 + Google Drive & Sheets)

Dokumen ini berisi langkah setup backend & frontend LAMUN menggunakan **WhatsApp Gateway Wablas v2** (bisa kirim foto langsung ke nomor maupun grup WA) serta arsip otomatis ke **Google Drive & Google Sheets** resmi desa.

---

## 1. Siapkan Akun Google Resmi Desa
Jangan pakai akun Google pribadi mahasiswa KKN agar serah terima bersih.
1. Buat atau gunakan 1 akun Gmail resmi desa (contoh: `siaga.desamuncang@gmail.com`).
2. Login ke akun tersebut, lalu buat 1 **Google Sheets** baru bernama `LOG LAPOR MUNCANG`.
3. Catat **Spreadsheet ID** dari URL-nya:
   `https://docs.google.com/spreadsheets/d/SPREADSHEET_ID_DISINI/edit`

---

## 2. Siapkan WhatsApp Gateway (Wablas v2)
1. Daftar di [wablas.com](https://wablas.com) (tersedia Free Trial untuk uji coba, lalu **Paket Lite** untuk operasional desa).
2. Buat 1 device (misal `Bot LAMUN Muncang`) dengan **nomor WA khusus desa / cadangan** (format `628...`), lalu klik ikon **QR Code** untuk scan dari HP hingga status menjadi **Connected**.
3. Buka pengaturan device (**ikon gerigi**) -> bagian **API Configuration**:
   - Catat **Domain / Base URL** (contoh: `https://jkt.wablas.com`)
   - Catat **API Keys / Token**
   - Klik ikon panah melingkar di kolom **Secret Key** lalu langsung catat **Secret Key**-nya *(hanya muncul sekali)*.
   - **Whitelist IP** dibiarkan kosong karena IP Google Apps Script bersifat dinamis.

---

## 3. Pasang Backend di Google Apps Script
1. Dari Google Sheets `LOG LAPOR MUNCANG`, klik menu **Ekstensi -> Apps Script**.
2. Hapus kode bawaan, lalu salin seluruh isi file [`backend/apps-script/Code.gs`](../backend/apps-script/Code.gs) ke `Kode.gs` -> **Simpan (`Ctrl+S`)**.
3. Klik ikon gerigi **Setelan Project** di sidebar kiri -> gulir ke **Properti Skrip** -> klik **Tambahkan properti skrip**:

| Properti | Nilai Contoh | Wajib? |
| :--- | :--- | :--- |
| `VILLAGE_NAME` | `Desa Muncang` | Ya |
| `APP_SHORT_NAME` | `LAMUN` | Ya |
| `SPREADSHEET_ID` | *(ID Google Sheets langkah 1)* | Ya |
| `WABLAS_DOMAIN` | `https://jkt.wablas.com` | Ya |
| `WABLAS_TOKEN` | *(API Token device Wablas)* | Ya |
| `WABLAS_SECRET_KEY` | *(Secret Key device Wablas)* | Ya |
| `WA_TARGETS_PUBLIC` | `62831xxx` atau `120363xxx@g.us` *(fallback umum)* | Ya |
| `WA_TARGETS_PRIVATE` | `62851xxx` *(fallback privat — tidak pernah bocor ke umum)* | Ya |
| `WA_TARGETS_ADUAN` | `62831xxx` *(opsional, khusus Aduan Warga)* | Opsional |
| `WA_TARGET_DESA` | `62831xxx` *(Kades / Pemerintah Desa)* | Opsional |
| `WA_TARGET_RPB` | `62878xxx` *(RPB — Rencana Penanggulangan Bencana)* | Opsional |
| `WA_TARGET_KADUS` | `628...` *(Kepala Dusun — publik)* | Opsional |
| `WA_TARGET_KESRA` | `62851xxx` *(Bidang Kesra — publik)* | Opsional |
| `WA_TARGET_SEKDES` | `62819xxx` *(Sekretaris Desa / Sekdes)* | Opsional |
| `WA_TARGET_KESRA_PRIVAT` | `62851xxx` *(Bidang Kesra — jalur privat)* | Opsional |
| `WA_TARGET_KADUS_PRIVAT` | `628...` *(Kepala Dusun — jalur privat)* | Opsional |

> **Mendukung nomor pribadi & Grup WA sekaligus:** Cukup isi nomor format `628...` atau ID Grup WA (`120363...@g.us`, pisahkan dengan koma bila lebih dari satu). Sistem otomatis mendeteksi grup (`isGroup: "true"`).

4. Kembali ke tab **Editor (`<>`)**, pilih fungsi **`testSetup`** -> klik **Jalankan**.
   - Tab `Log_Umum`, `Log_Aduan`, dan `Log_Privat` otomatis dibuat lengkap dengan dropdown & warna kolom **Status** (`Menunggu`, `Ditangani`, `Selesai`, `Tidak Valid`).
   - Semua nomor/grup WA terdaftar langsung menerima pesan tes koneksi.
5. Klik **Terapkan -> Deployment baru** *(atau **Kelola deployment -> Edit -> Versi baru** saat update kode agar URL lama tidak berubah)*:
   - Jenis: **Aplikasi web**
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
6. Salin **URL Aplikasi web** (`https://script.google.com/macros/s/.../exec`).

---

## 4. Deploy Frontend (Vercel / Cloudflare Pages) — 1 Repo untuk 2 Desa
Cukup pakai **1 repositori GitHub (`main` branch)** untuk Desa Muncang dan desa temanmu:

### Deployment 1 — Desa Muncang (`LAMUN`)
1. Import repo GitHub ke Vercel atau Cloudflare Pages.
2. Tambahkan **Environment Variables**:
   - `VITE_VILLAGE_ID=muncang`
   - `VITE_API_ENDPOINT=https://script.google.com/macros/s/.../exec` *(URL Apps Script Desa Muncang)*
   - `VITE_WHATSAPP_NUMBER=628xxxxxxxxxx` *(nomor piket WA Desa Muncang untuk tombol fallback)*
   - `VITE_OFFICIAL_WEB_URL=` *(opsional jika web desa sudah ada)*
3. Klik **Deploy**.

### Deployment 2 — Desa Mitra KKN (`LASU` / sesuai config di `src/config/villages.ts`)
1. Buat project baru dari **repo dan branch `main` yang sama**.
2. Setel **Environment Variables** berbeda (`VITE_VILLAGE_ID=sukamaju`, `VITE_API_ENDPOINT`, `VITE_WHATSAPP_NUMBER`).
3. Klik **Deploy**.
