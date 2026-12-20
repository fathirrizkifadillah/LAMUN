# Buku Panduan LAMUN — Lapor Muncang

Versi siap cetak (layout A4 dengan ilustrasi layar HP Android & iPhone) tersedia langsung di:
- Lokal: `public/guidebook.html`
- Produksi: `https://lamun.vedora.my.id/guidebook.html` (tekan tombol **Cetak / Simpan PDF**).

---

## 1. Pengenalan Singkat
**LAMUN (Lapor Muncang)** adalah layanan pelaporan darurat dan aduan warga untuk Desa Muncang. Warga tidak perlu mendaftar akun atau mengunduh dari Play Store.

Tersedia dua jalur pelaporan di bagian atas layar:
- **Lapor Darurat:** untuk kejadian yang butuh tindakan segera (tanah longsor, banjir, kebakaran, hewan buas, tindak kriminal, dan KDRT).
- **Aduan Warga:** untuk keluhan harian non-darurat (jalan/jembatan rusak, lampu PJU mati, saluran air/sampah, dan fasilitas umum).

---

## 2. Cara Pasang LAMUN Jadi Aplikasi di HP (PWA)

Pemasangan cukup dilakukan sekali dan ukurannya kurang dari 1 MB.

### A. HP Android (Google Chrome)
> **Catatan penting:** Jika tautan terbuka di browser bawaan WhatsApp, ketuk titik tiga di pojok kanan atas lalu pilih **Buka di Chrome** terlebih dahulu.

1. Buka `lamun.vedora.my.id` melalui aplikasi **Google Chrome**.
2. Ketuk ikon **titik tiga vertikal** di pojok kanan atas Chrome (sebelah kotak alamat web).
3. Pilih **Tambahkan ke layar utama** (atau **Instal aplikasi**).
4. Ketuk **Instal / Tambahkan**. Ikon **LAMUN** akan langsung muncul di layar depan HP.

*(Atau buka menu **Panduan** di dalam LAMUN, lalu tekan tombol **Pasang LAMUN Sekarang** jika muncul.)*

### B. iPhone (Safari)
1. Buka `lamun.vedora.my.id` menggunakan aplikasi **Safari**.
2. Ketuk ikon **Bagikan** (kotak dengan panah ke atas) di bagian bawah tengah layar.
3. Geser menu ke bawah lalu pilih **Tambah ke Layar Utama** (*Add to Home Screen*).
4. Ketuk **Tambah** di pojok kanan atas. Ikon **LAMUN** langsung tampil di layar depan.

---

## 3. Cara Melapor (4 Langkah)

1. **Pilih Jalur (Lapor Darurat atau Aduan Warga)** di bagian paling atas.
2. **Izinkan Lokasi GPS & Potret Kondisi Lapangan:**
   - Tekan **Izinkan** saat HP meminta akses lokasi agar koordinat Google Maps langsung terkunci otomatis.
   - Tekan **Potret Kondisi Lapangan** (atau **Pilih dari Galeri**). Foto otomatis diperkecil di HP (< 250 KB) agar tetap terkirim saat sinyal lemah.
   - Jika GPS tidak terbaca di dalam ruangan, nyalakan fitur Lokasi di HP lalu tekan **Coba Lagi**, atau pilih **Titik Desa Muncang** dan tulis patokan alamat di keterangan.
3. **Pilih Jenis Kejadian, Dusun, & Pihak Tujuan:**
   - Pilih kategori yang sesuai, atau pilih **Lainnya (Tulis Sendiri)** bila kejadian/usulan di luar daftar (misalnya kecelakaan, orang hilang, atau usulan kerja bakti), lalu pilih **Wilayah / Dusun** (bagi pengendara atau pendatang yang tidak hafal dusun, pilih **Tidak tahu / Pendatang**).
   - Pada bagian **Otomatis Dikirim Ke**, tujuan utama sudah terpilih otomatis sesuai arahan Desa Muncang. Pelapor dapat mengetuk **Ubah** untuk menambah atau melepas pilihan (Pemerintah Desa, RPB / Rencana Penanggulangan Bencana, Kepala Dusun, Bidang Kesra, Sekretaris Desa / Sekdes).
   - Khusus **Tindak Kriminal** dan **Kekerasan / KDRT**, pilihan rahasiakan nama menyala otomatis dan grup terbuka disembunyikan — laporan hanya diteruskan ke jalur privat **Bidang Kesra (Privat)** dan **Kepala Dusun (Privat)**.
4. **Tulis Keterangan Singkat & Kirim:**
   - Ketuk tombol teks cepat atau tulis patokan lokasi, lalu tekan tombol kirim.
   - Setelah muncul bukti pengiriman dan nomor ID, Anda juga dapat meneruskannya ke WhatsApp piket desa atau menghubungi nomor panggil cepat bila mendesak.

---

## 4. Lacak Status & Kondisi Sinyal Mati (Offline)
- **Cek Status Penanganan:** Buka menu **Riwayat**, lalu tekan **Cek status** pada laporan Anda atau ketik nomor ID (`LAMUN-...`) pada kotak **Lacak Status Laporan** untuk membaca status terbaru dan catatan petugas dari desa.
- **Saat Sinyal Mati Total (0 Bar):** Laporan dan foto tetap tersimpan aman di perangkat sebagai **Antrean Offline**. Begitu sinyal kembali, buka menu **Riwayat** lalu tekan **Kirim Ulang** tanpa perlu memotret ulang.

---

## 5. Panduan Perangkat Desa (Google Sheets & Drive)
Seluruh arsip tersimpan di akun Google resmi desa tanpa biaya bulanan:
- **`Log_Umum`:** laporan darurat terbuka (longsor, banjir, kebakaran, hewan buas).
- **`Log_Aduan`:** aduan warga harian non-darurat.
- **`Log_Privat`:** laporan kriminal dan KDRT (arsip foto di Google Drive tetap terkunci privat).

**Cara memperbarui status agar terbaca di HP pelapor:**
1. Buka Google Sheets `LOG LAPORAN LAMUN`.
2. Ubah kolom **Status** (`Menunggu` → `Ditangani` → `Selesai`).
3. Isi kolom **Catatan Petugas** dengan keterangan singkat tindak lanjut.
4. Untuk laporan bulanan ke Kecamatan/BPBD, pilih **File → Download → PDF / Excel (.xlsx)**.
