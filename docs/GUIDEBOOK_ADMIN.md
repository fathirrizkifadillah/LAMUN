# Buku Panduan Admin & Pengelola Desa — LAMUN (Lapor Muncang)

Versi siap cetak A4/PDF (lengkap dengan ilustrasi tampilan Google Sheets, cara ganti nomor WA, dan lembar serah terima) tersedia di:
- Lokal: `public/guidebook-admin.html`
- Produksi: `https://lamun.vedora.my.id/guidebook-admin.html`

> **Mencari panduan untuk warga umum?** Lihat [`docs/GUIDEBOOK_WARGA.md`](./GUIDEBOOK_WARGA.md) atau `https://lamun.vedora.my.id/guidebook.html`.

---

## 1. Gambaran Sederhana (Tanpa Istilah Teknis Rumit)
Perangkat desa tidak perlu paham coding atau panel admin rumit. Pengelolaan LAMUN cukup memakai 3 hal yang sudah akrab sehari-hari:
1. **WhatsApp Perangkat** — menerima pesan otomatis berisi foto + titik Google Maps dalam hitungan detik setelah warga melapor.
2. **Google Sheets (`LOG LAPOR MUNCANG`)** — buku besar online (seperti Excel) berisi seluruh riwayat laporan, dipakai untuk mengubah status dan mencetak rekap bulanan.
3. **Google Drive (`LAMUN_ARSIP`)** — lemari arsip foto yang otomatis rapi per bulan dan jenis kejadian.
4. **Wablas (`jkt.wablas.com`)** — penghubung 1 nomor WA khusus desa untuk mengirim pesan otomatis (cara kerjanya persis seperti WhatsApp Web).

---

## 2. Tugas Harian Perangkat Desa

### A. Mengenal 3 Lembar (Tab) di Google Sheets `LOG LAPOR MUNCANG`
- **`Log_Umum`:** Laporan darurat terbuka (longsor, banjir, kebakaran, hewan buas, darurat lainnya).
- **`Log_Aduan`:** Aduan harian non-darurat (jalan rusak, lampu PJU, selokan/sampah, fasilitas umum).
- **`Log_Privat`:** **KHUSUS RAHASIA** (Tindak Kriminal & KDRT). Hanya dibuka petugas berwenang; foto Drive terkunci privat dan **dilarang disebar ke grup umum**.

### B. Cara Mengubah Status (Supaya HP Warga Ikut Terupdate)
1. Buka Google Sheets `LOG LAPOR MUNCANG` (dari laptop kantor desa atau aplikasi Google Sheets di HP memakai akun Gmail resmi desa).
2. Geser ke kanan ke **Kolom N (`Status`)**, klik tanda panah kecil lalu pilih:
   - `Menunggu` (kuning) — baru masuk, belum dicek
   - `Ditangani` (biru) — petugas sedang menuju lokasi / sedang dikerjakan
   - `Selesai` (hijau) — sudah tertangani / beres
   - `Tidak Valid` (merah muda) — laporan iseng, salah kirim, atau tidak ditemukan
3. Ketik keterangan singkat di **Kolom O (`Catatan Petugas`)** (contoh: *Tim RPB dan Kadus sudah di lokasi*). Warga yang menekan **Cek Status** di HP-nya langsung melihat pembaruan ini.
4. **Unduh rekap bulanan:** klik menu **File -> Download -> PDF (.pdf)** atau **Microsoft Excel (.xlsx)**. Untuk melihat foto bukti, klik tautan di **Kolom M (`Link Foto Drive`)**.

---

## 3. Cara Mengganti Nomor WA Pejabat / Grup (Tanpa Sentuh Kode)
Jika ada perangkat desa yang ganti nomor HP atau berganti jabatan:
1. Buka Google Sheets `LOG LAPOR MUNCANG` di laptop (pakai akun Gmail resmi desa).
2. Klik menu **Ekstensi -> Apps Script**.
3. Di sidebar kiri, klik ikon **gerigi (Setelan Project)** -> gulir ke bawah ke bagian **Properti Skrip** -> klik **Edit properti skrip**.
4. Ganti nomor pada baris jabatan yang diinginkan, lalu klik **Simpan properti skrip**.

### Aturan Penulisan Nomor WA
- **Wajib diawali `628...`** (bukan `08...`), tanpa spasi, tanpa `+`, tanpa `-`. Contoh benar: `6281904448625`.
- Jika 1 jabatan dikirim ke lebih dari 1 nomor, pisahkan dengan tanda koma tanpa spasi: `6281904448625,6283165048795`.
- Jika tujuan berupa **Grup WA**, masukkan angka ID Grup 18 digit dari Inbox Wablas (contoh: `120363411045049040`).

### Kamus Kode Penerima WA Desa Muncang
| Nama Properti Skrip | Pihak Penerima | Jenis Laporan |
| :--- | :--- | :--- |
| `WA_TARGET_DESA` | Kepala Desa / Pemerintah Desa | Darurat & Aduan (Umum) |
| `WA_TARGET_RPB` | Tim RPB (Rencana Penanggulangan Bencana) | Darurat (Umum) |
| `WA_TARGET_KADUS` | Kepala Dusun / Grup Kadus | Darurat & Aduan (Umum) |
| `WA_TARGET_KESRA` | Bidang Kesra (Kesejahteraan Rakyat) | Darurat & Aduan (Umum) |
| `WA_TARGET_SEKDES` | Sekretaris Desa (Sekdes) | Darurat & Aduan (Umum) |
| `WA_TARGET_KESRA_PRIVAT` | Bidang Kesra (Jalur Tertutup) | **Hanya Kriminal & KDRT** |
| `WA_TARGET_KADUS_PRIVAT` | Kepala Dusun (Jalur Tertutup) | **Hanya Kriminal & KDRT** |
| `WA_TARGETS_PUBLIC` | Cadangan darurat umum | Dipakai bila target umum kosong |
| `WA_TARGETS_PRIVATE` | Cadangan khusus rahasia | Dipakai bila target privat kosong |
| `WA_SKIP_ADUAN` | Opsional (`true`) | Aduan hanya masuk Sheet tanpa bunyikan WA |

**Cara tes setelah ganti nomor:** Klik ikon `<>` (**Editor**) di kiri -> pilih **`testWaSetup`** di atas -> klik **Jalankan**. Semua nomor yang benar akan langsung menerima pesan `[TES KONEKSI WA LAMUN]`.

---

## 4. Menjaga Pengirim WA Otomatis (Wablas) Tetap Aktif
1. **Jaga HP nomor bot tetap hidup & sesekali online** (jangan mati total > 14 hari agar tautan WhatsApp tidak terputus).
2. **Jika status di `jkt.wablas.com` berubah menjadi `Disconnected` (merah):**
   - Login ke `jkt.wablas.com` -> menu **Device** -> klik ikon **QR Code**.
   - Di HP nomor bot, buka WhatsApp -> titik tiga kanan atas -> **Perangkat tertaut** -> **Tautkan perangkat** -> scan QR sampai status kembali **Connected** (hijau).
3. **Cek masa aktif paket** di menu **Payment** (Paket Lite sudah cukup untuk skala desa). Bila Wablas sedang terputus pun, seluruh laporan dan foto warga tetap 100% aman tersimpan di Google Sheets & Google Drive.
4. **Cara mengambil ID Grup WA baru:** Di Wablas -> Edit Device -> aktifkan **Get Incoming Message** -> kirim 1 pesan (`tes`) ke grup tujuan dari HP bot -> buka menu **Inbox** di Wablas -> salin angka 18 digit di kolom *Phone Number*.

---

## 5. Solusi Cepat Jika Ada Kendala
- **Laporan masuk Sheets tapi WA tidak bunyi:** Cek status `Connected` & masa aktif paket di `jkt.wablas.com`, cek format nomor `628...` di Properti Skrip, lalu jalankan `testWaSetup`.
- **Foto `Log_Privat` tidak bisa dibuka orang lain:** Memang sengaja dikunci demi keselamatan pelapor; hanya bisa dibuka pakai login akun Gmail resmi desa.
- **Ada laporan palsu / spam:** Jangan hapus barisnya. Ubah kolom **Status** menjadi `Tidak Valid` dan tulis catatan singkat.
- **Mau uji coba dari laptop tanpa foto asli:** Buka `lamun.vedora.my.id` -> **Pengaturan Pengelola** -> nyalakan **Alat Bantu Pengujian Laptop** (muncul `+ Lampiran Uji` & `Titik Desa`), lalu matikan lagi selesai latihan.
- **Laporan warga tertunda karena sinyal mati:** Minta warga buka tab **Riwayat** saat sinyal kembali, lalu tekan **Kirim Ulang**.

---

## 6. Aturan Kerahasiaan Laporan Privat (Kriminal & KDRT)
1. Dilarang men-screenshot atau menyebar isi `Log_Privat` maupun pesan jalur privat ke grup WhatsApp umum.
2. Hanya ditangani petugas berwenang (Bidang Kesra Privat & Kepala Dusun Privat).
3. Hindari menulis identitas korban secara berlebihan di kolom **Catatan Petugas**.
4. Jaga kerahasiaan akun Gmail resmi desa dan akun Wablas hanya pada petugas penanggung jawab yang ditunjuk desa.
