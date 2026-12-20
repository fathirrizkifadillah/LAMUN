# Buku Panduan Admin & Pengelola Desa — LAMUN (Lapor Muncang)

Versi bergambar siap cetak A4/PDF (lengkap dengan ilustrasi WhatsApp, Google Sheets dropdown terbuka, Apps Script Properti Skrip, Wablas QR, dan lembar serah terima) tersedia di:
- Lokal: `public/guidebook-admin.html`
- Produksi: `https://lamun.vedora.my.id/guidebook-admin.html`

> **Mencari panduan untuk warga umum?** Lihat [`docs/GUIDEBOOK_WARGA.md`](./GUIDEBOOK_WARGA.md) atau `https://lamun.vedora.my.id/guidebook.html`.

---

## 1. Gambaran Sederhana (Tanpa Istilah Teknis Rumit)
Pengelolaan LAMUN cukup memakai 3 alat yang akrab sehari-hari:
1. **WhatsApp Perangkat** — menerima pesan otomatis berisi foto + titik Google Maps dalam hitungan detik.
2. **Google Sheets (`LOG LAPOR MUNCANG`)** — buku besar online (seperti Excel) berisi 2 lembar sederhana: **`Log_Umum`** dan **`Log_Privat`**.
3. **Google Drive (`LAMUN_ARSIP`)** — lemari arsip foto otomatis rapi per bulan dan jenis kejadian.
4. **Wablas (`jkt.wablas.com`)** — penghubung 1 nomor WA khusus desa untuk mengirim pesan otomatis (cara kerjanya persis seperti WhatsApp Web).

---

## 2. Tugas Harian Perangkat Desa

### A. Mengenal 2 Lembar (Tab) di Google Sheets `LOG LAPOR MUNCANG`
- **`Log_Umum`:** Semua **Laporan Umum** (kejadian mendesak seperti Longsor/Banjir/Kebakaran bertanda `UMUM (DARURAT)`, keluhan Jalan/Lampu PJU/Fasilitas bertanda `UMUM`).
- **`Log_Privat`:** **KHUSUS LAPORAN RAHASIA** (Tindak Kriminal, KDRT, Masalah Sosial, Rahasia Lainnya). Hanya dibuka petugas berwenang; foto Drive terkunci dan **dilarang disebar ke grup umum**.

### B. Cara Mengubah Status (Supaya HP Warga Ikut Terupdate)
1. Buka Google Sheets `LOG LAPOR MUNCANG` memakai akun Gmail resmi desa.
2. Geser ke **Kolom N (`Status`)**, klik panah kecil lalu pilih: `Menunggu` (kuning), `Ditangani` (biru), `Selesai` (hijau), atau `Tidak Valid` (merah muda).
3. Ketik keterangan singkat di **Kolom O (`Catatan Petugas`)**. Warga yang menekan **Cek Status** di HP-nya langsung melihat pembaruan ini.
4. **Unduh rekap bulanan:** **File -> Download -> PDF (.pdf)** atau **Microsoft Excel (.xlsx)**. Jika warga datang ke Balai Desa membawa **Bukti Gambar / PDF**, tekan `Ctrl + F` di Sheets lalu cari **Nomor ID**-nya.

---

## 3. Cara Mengganti Nomor WA Pejabat / Grup (Tanpa Sentuh Kode)
1. Dari Google Sheets `LOG LAPOR MUNCANG`, klik **Ekstensi -> Apps Script**.
2. Klik ikon **gerigi (Setelan Project)** di kiri -> gulir ke **Properti Skrip** -> **Edit properti skrip**.
3. Ubah nomor (wajib format `628...`, tanpa spasi/`+`/`-`, pisahkan dengan koma bila lebih dari 1 nomor; untuk Grup WA isi 18 digit ID Grup dari Inbox Wablas) -> **Simpan properti skrip**.
4. Tes koneksi: klik `<>` (**Editor**) -> pilih **`testWaSetup`** -> klik **Jalankan**.

### Kamus Kode Penerima WA Desa Muncang
| Nama Properti Skrip | Pihak Penerima | Jenis Laporan |
| :--- | :--- | :--- |
| `WA_TARGET_DESA` | Kepala Desa / Pemerintah Desa | Laporan Umum |
| `WA_TARGET_RPB` | Tim RPB (Rencana Penanggulangan Bencana) | Laporan Umum (Mendesak / Bencana) |
| `WA_TARGET_KADUS` | Kepala Dusun / Grup Kadus | Laporan Umum |
| `WA_TARGET_KESRA` | Bidang Kesra (Kesejahteraan Rakyat) | Laporan Umum |
| `WA_TARGET_SEKDES` | Sekretaris Desa (Sekdes) | Laporan Umum |
| `WA_TARGET_KESRA_PRIVAT` | Bidang Kesra (Jalur Tertutup) | **Hanya Laporan Rahasia (Privat)** |
| `WA_TARGET_KADUS_PRIVAT` | Kepala Dusun (Jalur Tertutup) | **Hanya Laporan Rahasia (Privat)** |
| `WA_TARGETS_PUBLIC` | Cadangan Laporan Umum | Dipakai bila target umum kosong |
| `WA_TARGETS_PRIVATE` | Cadangan Laporan Rahasia | Dipakai bila target privat kosong |

---

## 4. Menjaga Wablas Tetap Aktif & Keamanan Data Privat
- Jaga HP nomor bot tetap hidup & sesekali terhubung internet (jangan mati > 14 hari).
- Bila status di `jkt.wablas.com` -> **Device** berubah jadi **Disconnected**, klik ikon **QR Code** lalu scan ulang dari *WhatsApp HP bot -> titik tiga -> Perangkat tertaut -> Tautkan perangkat*.
- **Dilarang keras** men-screenshot atau menyebar isi `Log_Privat` ke grup WA umum; simpan akun Gmail resmi desa dan akun Wablas hanya pada petugas penanggung jawab desa.
