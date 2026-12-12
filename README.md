# LAMUN — Lapor Muncang (v2)

Aplikasi **pelaporan darurat dan aduan warga desa berbasis PWA (Progressive Web App)** dengan biaya operasional **Rp0/bulan**, ramah sinyal lemah, mendukung antrean offline, dan memakai arsitektur **multi-desa dalam 1 repositori**.

![Flowchart Sistem LAMUN](docs/flowchart-lamun.png)

## Fitur Utama (v2)
- **Dua Jalur Pelaporan:** **Lapor Darurat** (longsor, banjir, kebakaran, hewan buas, kriminal, KDRT) dan **Aduan Warga** (jalan/jembatan, lampu PJU, saluran/sampah, fasilitas umum).
- **Wilayah Dusun & Multi-Select Tujuan (*Smart Default*):** Pelapor memilih dusun (termasuk opsi pendatang) dan dapat menambah/melepas tujuan (Dusun Setempat, Pemerintah Desa, BPBD/Relawan, Damkar, Polsek, Bidan Desa). Khusus Kriminal & KDRT, grup terbuka dikunci otomatis.
- **Auto-GPS & Kompresi Foto di Browser:** Koordinat Google Maps terkunci otomatis saat halaman dibuka dan foto dikompres di sisi klien (`< 250 KB`).
- **Lacak Status 2 Arah & Antrean Offline:** Warga dapat memeriksa status dan catatan petugas terbaru dari Google Sheets memakai ID laporan (`GET ?id=LAMUN-...`), serta menyimpan antrean offline jika sinyal terputus.
- **Guidebook Siap Cetak A4/PDF:** Tersedia di dalam tab **Panduan** dan versi cetak rapi di [`public/guidebook.html`](public/guidebook.html) (`/guidebook.html`).
- **Backend Serverless Rp0 ([`backend/apps-script/Code.gs`](backend/apps-script/Code.gs)):** Menyimpan foto ke **Google Drive Desa**, mencatat ke 3 tab **Google Sheets** (`Log_Umum`, `Log_Aduan`, `Log_Privat`), mengirim foto + pin peta ke **Telegram Bot**, dan menyediakan slot opsional **WA Gateway (Fonnte)**.

## Menjalankan Secara Lokal

Prasyarat: Node.js 18+

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

## Dokumentasi
- **Panduan Warga & Perangkat Desa (Siap Cetak):** [`public/guidebook.html`](public/guidebook.html) & [`docs/GUIDEBOOK_WARGA.md`](docs/GUIDEBOOK_WARGA.md)
- **Panduan Setup Backend & Deploy Multi-Desa:** [`docs/SETUP_PRODUKSI.md`](docs/SETUP_PRODUKSI.md)
- **Flowchart Sistem:** [`docs/flowchart-lamun.png`](docs/flowchart-lamun.png)
