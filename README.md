# LAMUN — Lapor Muncang

Platform **pelaporan kejadian darurat desa berbasis PWA (Progressive Web App)** yang ringan, dirancang untuk biaya operasional **Rp0/bulan**, ramah sinyal lemah di daerah terpencil, dan mendukung **multi-desa dalam 1 repositori** lewat sistem konfigurasi.

![Flowchart Sistem LAMUN](docs/flowchart-lamun.png)

## Ringkasan Konsep
- **Tanpa Login / Antipanik:** Warga langsung buka ikon aplikasi (PWA) di layar utama HP, pilih jenis kejadian, ambil foto, kunci lokasi GPS otomatis, lalu kirim.
- **Kompresi Foto di Browser:** Foto kamera HP (~3–8 MB) otomatis dikompres di sisi klien menjadi JPEG ringan (`< 250 KB`) agar tetap terkirim saat sinyal lemah.
- **Privasi Terpisah:** Laporan umum (Bencana, Kebakaran, Hewan Buas) masuk ke Grup Siaga Desa; laporan sensitif (**Kriminal & KDRT**) dialihkan ke jalur privat terbatas (Kepala Desa & Bhabinkamtibmas/Polsek) dengan opsi anonim.
- **Arsip Rp0 milik Desa:** Foto masuk ke **Google Drive Resmi Desa**, log masuk ke **Google Sheets Resmi Desa**, notifikasi real-time via **Bot Telegram**, disertai tombol cadangan **WhatsApp (`wa.me`)** gratis (dengan slot adapter WA Gateway jika desa bersedia upgrade).

## Fitur Prototype Saat Ini
- Form pelaporan mobile-first dengan kompresi foto `<canvas>` nyata + tombol **Pakai Foto Uji** untuk demo tanpa kamera.
- Penguncian koordinat GPS (`Geolocation API`) + fallback titik wilayah desa.
- Halaman konfirmasi dengan tautan **WhatsApp `wa.me`** terisi otomatis (deskripsi, Google Maps, path arsip Drive).
- Tab **Simulasi Arsip** untuk demo ke Kepala Desa/DPL (pratinjau pesan Bot Telegram, simulasi toggle WA Gateway berbayar, dan log interaktif ala Google Sheets).
- Tab **Panduan PWA** dengan dukungan tombol instalasi (`beforeinstallprompt`), panduan iOS Safari, dan panduan 3 langkah warga awam.
- **Multi-Desa dalam 1 Codebase:** Pengalih konfigurasi (`Desa Muncang / LAMUN` & `Desa Sukamaju / LASU`) lewat tombol header, parameter `?desa=sukamaju`, atau environment variable `VITE_VILLAGE_ID`.

## Menjalankan Secara Lokal

Prasyarat: Node.js 18+

```bash
npm install
npm run dev
```

Untuk mencoba langsung dari HP yang terhubung satu jaringan Wi-Fi/hotspot:

```bash
npm run dev -- --host
```

Build produksi:

```bash
npm run build
npm run preview
```

## Konfigurasi Multi-Desa (1 Repo, Banyak Desa)
Tidak perlu membuat branch terpisah untuk tiap desa. Cukup tambahkan konfigurasi desa baru di [`src/config/villages.ts`](src/config/villages.ts), lalu atur environment variable saat deploy (Cloudflare Pages / Vercel):

```env
VITE_VILLAGE_ID=muncang
```

Salin `.env.example` ke `.env.local` jika ingin mengganti desa default saat pengembangan lokal.

## Struktur Proyek

```text
├── docs/
│   └── flowchart-lamun.png       # Diagram alur sistem LAMUN
├── public/
│   ├── icons/                    # Ikon PWA maskable (192px & 512px)
│   ├── manifest.webmanifest      # Web App Manifest (installable PWA)
│   ├── offline.html              # Halaman cadangan saat offline
│   └── sw.js                     # Service Worker app shell
├── src/
│   ├── components/               # UI form lapor, konfirmasi, simulator & panduan
│   ├── config/villages.ts        # Konfigurasi multi-desa (config-driven)
│   ├── lib/                      # Kompresi foto, penyimpanan lokal & helper PWA
│   └── types/lamun.ts            # Definisi tipe TypeScript
├── .env.example
└── package.json
```
