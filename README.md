# LAMUN — Lapor Muncang

Aplikasi **pelaporan kejadian darurat desa berbasis PWA (Progressive Web App)** dengan biaya operasional **Rp0/bulan**, ramah sinyal lemah di wilayah terpencil, dan mendukung **multi-desa dalam 1 repositori**.

![Flowchart Sistem LAMUN](docs/flowchart-lamun.png)

## Ringkasan Arsitektur
- **Frontend PWA (Vite + React + Tailwind CSS):** Mobile-first, tanpa login, kompresi foto otomatis di browser (`< 250 KB`), penguncian koordinat GPS otomatis, serta riwayat laporan lokal dan tombol teruskan WhatsApp (`wa.me`) gratis.
- **Backend Serverless Rp0 ([`backend/apps-script/Code.gs`](backend/apps-script/Code.gs)):** Berjalan di akun Google resmi desa:
  - Menyimpan foto bukti terstruktur di **Google Drive Desa** (`/LAMUN_ARSIP/YYYY-MM/Kategori/`).
  - Mencatat log terpisah di **Google Sheets Desa** (`Log_Umum` dan `Log_Privat` untuk Kriminal/KDRT).
  - Mengirim foto, keterangan, dan pin peta lokasi ke **Telegram Bot** (dipisah antara Grup Siaga dan Jalur Privat Kades/Bhabinkamtibmas).
  - Menyediakan adapter opsional **WA Gateway (Fonnte)** via Script Properties jika desa memutuskan upgrade di kemudian hari.
- **Multi-Desa (1 Repo, Branch `main`):** Setiap desa dibedakan lewat [`src/config/villages.ts`](src/config/villages.ts) dan environment variable (`VITE_VILLAGE_ID`, `VITE_API_ENDPOINT`, `VITE_WHATSAPP_NUMBER`).

## Menjalankan Secara Lokal

Prasyarat: Node.js 18+

```bash
npm install
npm run dev
```

Untuk mencoba langsung dari HP pada jaringan Wi-Fi/hotspot yang sama:

```bash
npm run dev -- --host
```

Build produksi:

```bash
npm run build
npm run preview
```

## Dokumentasi & Setup Produksi
- **Setup Backend, Bot Telegram & Deploy Multi-Desa:** [`docs/SETUP_PRODUKSI.md`](docs/SETUP_PRODUKSI.md)
- **Panduan Warga Awam & Serah Terima Desa:** [`docs/GUIDEBOOK_WARGA.md`](docs/GUIDEBOOK_WARGA.md)
- **Diagram Alur Sistem:** [`docs/flowchart-lamun.png`](docs/flowchart-lamun.png)

## Struktur Proyek

```text
├── backend/
│   └── apps-script/
│       └── Code.gs               # Backend Google Apps Script (Drive, Sheets, Telegram, WA optional)
├── docs/
│   ├── flowchart-lamun.png       # Flowchart sistem
│   ├── GUIDEBOOK_WARGA.md        # Panduan cetak warga awam & perangkat desa
│   └── SETUP_PRODUKSI.md         # Langkah setup produksi & deploy multi-desa
├── public/
│   ├── icons/                    # Ikon PWA maskable (192px & 512px)
│   ├── _headers                  # Cache headers untuk Cloudflare Pages
│   ├── manifest.webmanifest      # Web App Manifest
│   ├── offline.html              # Halaman cadangan offline
│   └── sw.js                     # Service Worker app shell
├── src/
│   ├── components/               # Form lapor, bukti kirim, riwayat, panduan & panel pengelola
│   ├── config/villages.ts        # Konfigurasi multi-desa
│   ├── lib/                      # Kompresi foto, API client, local store & helper PWA
│   └── types/lamun.ts            # Definisi tipe TypeScript
├── .env.example
├── vercel.json                   # Cache headers & rewrite untuk Vercel
└── package.json
```
