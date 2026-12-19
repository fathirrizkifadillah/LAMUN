import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  DownloadSimple,
  PhoneCall,
  Printer,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import { isIosDevice, isStandaloneMode, type BeforeInstallPromptEvent } from '../lib/pwa';
import { formatDialHref, formatIndoPhoneDisplay } from '../lib/reportStore';
import type { VillageConfig } from '../types/lamun';

interface GuidebookViewProps {
  village: VillageConfig;
  installPrompt: BeforeInstallPromptEvent | null;
  onTriggerInstall: () => void;
  onOpenOperator: () => void;
}

export function GuidebookView({
  village,
  installPrompt,
  onTriggerInstall,
  onOpenOperator,
}: GuidebookViewProps) {
  const standalone = isStandaloneMode();
  const [installOs, setInstallOs] = useState<'android' | 'ios'>(() =>
    isIosDevice() ? 'ios' : 'android'
  );
  const publicAgencyList = village.agencies
    .filter((a) => a.allowInPublic)
    .map((a) => a.label)
    .join(', ');
  const privateAgencyList = village.agencies
    .filter((a) => a.allowInPrivate)
    .map((a) => a.label)
    .join(' dan ');

  return (
    <div className="view-reveal pb-28 lg:pb-12 space-y-6">
      {/* 1. PEMASANGAN SEBAGAI APLIKASI (PWA) */}
      <section className="border border-[#DFDDD6] rounded-md bg-white overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold tracking-tight text-[#111111]">
              Pasang {village.appShortName} di Layar Depan HP
            </h2>
            <p className="text-xs text-[#5C5B57] leading-relaxed">
              Dengan memasang {village.appShortName} di layar utama, ikonnya akan muncul
              seperti aplikasi biasa. Saat kejadian mendadak, Anda tinggal menekan ikon itu
              tanpa perlu mencari tautan di WhatsApp.
            </p>
          </div>

          {standalone ? (
            <div className="rounded-md bg-[#F7F6F3] border border-[#DFDDD6] px-3.5 py-2.5 text-xs font-semibold text-[#111111] flex items-center gap-2">
              <Check size={15} weight="bold" />
              {village.appShortName} sudah terpasang di layar utama HP ini.
            </div>
          ) : installPrompt ? (
            <button
              type="button"
              onClick={onTriggerInstall}
              className="pressable cursor-pointer w-full min-h-[48px] rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white px-4 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <DownloadSimple size={17} weight="bold" />
              Pasang {village.appShortName} Sekarang
            </button>
          ) : null}
        </div>

        {/* Pemilih panduan Android / iPhone */}
        <div className="border-t border-[#DFDDD6]">
          <div className="grid grid-cols-2 gap-px bg-[#DFDDD6] border-b border-[#DFDDD6]">
            <button
              type="button"
              onClick={() => setInstallOs('android')}
              className={`pressable cursor-pointer min-h-[44px] text-xs font-bold ${
                installOs === 'android'
                  ? 'bg-[#F7F6F3] text-[#111111]'
                  : 'bg-white text-[#5C5B57] hover:text-[#111111]'
              }`}
            >
              HP Android (Chrome)
            </button>
            <button
              type="button"
              onClick={() => setInstallOs('ios')}
              className={`pressable cursor-pointer min-h-[44px] text-xs font-bold ${
                installOs === 'ios'
                  ? 'bg-[#F7F6F3] text-[#111111]'
                  : 'bg-white text-[#5C5B57] hover:text-[#111111]'
              }`}
            >
              iPhone (Safari)
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {installOs === 'android' ? (
              <>
                {/* Ilustrasi garis minimalis posisi titik tiga Chrome */}
                <div className="rounded-md border border-[#DFDDD6] bg-[#F7F6F3] p-3 flex items-center gap-3.5">
                  <svg
                    viewBox="0 0 84 56"
                    className="w-20 h-14 shrink-0"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="1"
                      y="1"
                      width="82"
                      height="54"
                      rx="5"
                      fill="#FFFFFF"
                      stroke="#C5C2B8"
                      strokeWidth="1.5"
                    />
                    <line x1="1" y1="16" x2="83" y2="16" stroke="#DFDDD6" strokeWidth="1.2" />
                    <rect x="8" y="6" width="48" height="5" rx="2" fill="#EFEEE9" />
                    <circle cx="71" cy="8.5" r="7" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="1.2" />
                    <circle cx="71" cy="5.8" r="1" fill="#111111" />
                    <circle cx="71" cy="8.5" r="1" fill="#111111" />
                    <circle cx="71" cy="11.2" r="1" fill="#111111" />
                    <rect x="34" y="21" width="44" height="28" rx="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1.2" />
                    <line x1="40" y1="29" x2="66" y2="29" stroke="#DFDDD6" strokeWidth="2" strokeLinecap="round" />
                    <line x1="40" y1="36" x2="72" y2="36" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="40" y1="43" x2="62" y2="43" stroke="#DFDDD6" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <p className="text-xs text-[#5C5B57] leading-relaxed">
                    Cari ikon <strong className="text-[#111111]">titik tiga vertikal</strong> di
                    pojok kanan atas Google Chrome, tepat di sebelah kotak alamat situs.
                  </p>
                </div>

                <ol className="space-y-2.5 text-xs text-[#2F3437] leading-relaxed">
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">1.</span>
                    <span>
                      Buka alamat <span className="font-mono-tabular text-[#111111]">lamun.vedora.my.id</span> lewat
                      aplikasi <strong>Google Chrome</strong> (jangan dibuka di browser bawaan WhatsApp).
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">2.</span>
                    <span>
                      Ketuk ikon <strong>titik tiga</strong> di pojok kanan atas Chrome.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">3.</span>
                    <span>
                      Pilih menu <strong>Tambahkan ke layar utama</strong> (atau <strong>Instal aplikasi</strong>).
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">4.</span>
                    <span>
                      Tekan <strong>Instal</strong> atau <strong>Tambahkan</strong>. Tunggu beberapa detik, ikon{' '}
                      <strong>{village.appShortName}</strong> akan muncul di layar depan HP Anda.
                    </span>
                  </li>
                </ol>
              </>
            ) : (
              <>
                {/* Ilustrasi garis minimalis posisi tombol Bagikan Safari iOS */}
                <div className="rounded-md border border-[#DFDDD6] bg-[#F7F6F3] p-3 flex items-center gap-3.5">
                  <svg
                    viewBox="0 0 84 56"
                    className="w-20 h-14 shrink-0"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="1"
                      y="1"
                      width="82"
                      height="54"
                      rx="5"
                      fill="#FFFFFF"
                      stroke="#C5C2B8"
                      strokeWidth="1.5"
                    />
                    <line x1="1" y1="39" x2="83" y2="39" stroke="#DFDDD6" strokeWidth="1.2" />
                    <circle cx="42" cy="47" r="7" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="1.2" />
                    <rect x="39" y="46" width="6" height="5" rx="0.8" stroke="#111111" strokeWidth="1.2" />
                    <path d="M42 47.5V43M42 43L40 45M42 43L44 45" stroke="#111111" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p className="text-xs text-[#5C5B57] leading-relaxed">
                    Di iPhone, wajib dibuka memakai aplikasi <strong className="text-[#111111]">Safari</strong>.
                    Tombol <strong className="text-[#111111]">Bagikan</strong> berbentuk kotak
                    dengan panah ke atas di bagian bawah tengah.
                  </p>
                </div>

                <ol className="space-y-2.5 text-xs text-[#2F3437] leading-relaxed">
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">1.</span>
                    <span>
                      Buka <span className="font-mono-tabular text-[#111111]">lamun.vedora.my.id</span> di{' '}
                      <strong>Safari</strong>.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">2.</span>
                    <span>
                      Ketuk ikon <strong>Bagikan</strong> (kotak panah ke atas) di bagian bawah
                      layar.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">3.</span>
                    <span>
                      Geser menu ke bawah lalu pilih <strong>Tambah ke Layar Utama</strong>{' '}
                      (<em>Add to Home Screen</em>).
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-mono-tabular font-bold text-[#5C5B57] shrink-0">4.</span>
                    <span>
                      Ketuk <strong>Tambah</strong> di pojok kanan atas. Ikon{' '}
                      <strong>{village.appShortName}</strong> langsung tampil di layar depan.
                    </span>
                  </li>
                </ol>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 2. PANDUAN CARA PAKAI DETAIL */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
          Cara Menggunakan {village.appShortName}
        </h2>

        <div className="border border-[#DFDDD6] rounded-md bg-white divide-y divide-[#DFDDD6]">
          <div className="p-4 flex items-start gap-3.5">
            <span className="font-mono-tabular text-xs font-bold text-[#5C5B57] pt-0.5 shrink-0">
              01
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#111111]">
                Pilih jalur: Lapor Darurat atau Aduan Warga
              </h3>
              <p className="text-xs text-[#5C5B57] leading-relaxed">
                Gunakan <strong>Lapor Darurat</strong> untuk kejadian yang butuh tindakan
                cepat (longsor, banjir, kebakaran, hewan buas, kriminal, KDRT). Gunakan{' '}
                <strong>Aduan Warga</strong> untuk keluhan sehari-hari seperti jalan rusak,
                lampu jalan mati, atau saluran air tersumbat.
              </p>
            </div>
          </div>

          <div className="p-4 flex items-start gap-3.5">
            <span className="font-mono-tabular text-xs font-bold text-[#5C5B57] pt-0.5 shrink-0">
              02
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#111111]">
                Izinkan lokasi GPS &amp; ambil foto lapangan
              </h3>
              <p className="text-xs text-[#5C5B57] leading-relaxed">
                Saat HP meminta izin lokasi, tekan <strong>Izinkan</strong> agar titik peta
                langsung terkunci otomatis. Kemudian potret kondisi di depan Anda. Ukuran foto
                akan diperkecil otomatis agar tetap mudah terkirim walau sinyal sedang lemah.
              </p>
            </div>
          </div>

          <div className="p-4 flex items-start gap-3.5">
            <span className="font-mono-tabular text-xs font-bold text-[#5C5B57] pt-0.5 shrink-0">
              03
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#111111]">
                Pilih wilayah dusun &amp; pihak tujuan
              </h3>
              <p className="text-xs text-[#5C5B57] leading-relaxed">
                Pilih dusun tempat kejadian (jika Anda pendatang dan tidak tahu nama dusunnya,
                pilih <em>Tidak tahu / Pendatang</em>). Pihak tujuan sudah dipilih otomatis
                sesuai jenis kejadian, namun Anda boleh ketuk <strong>Ubah</strong> untuk
                menambah atau melepas pilihan ({publicAgencyList}).
              </p>
            </div>
          </div>

          <div className="p-4 flex items-start gap-3.5">
            <span className="font-mono-tabular text-xs font-bold text-[#5C5B57] pt-0.5 shrink-0">
              04
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#111111]">
                Kirim, teruskan ke WhatsApp, &amp; pantau statusnya
              </h3>
              <p className="text-xs text-[#5C5B57] leading-relaxed">
                Setelah terkirim, Anda akan menerima nomor ID laporan. Anda bisa meneruskan
                ringkasannya ke WhatsApp piket desa lewat tombol yang tersedia, atau memantau
                status penanganan dari desa kapan saja lewat tab <strong>Riwayat</strong>.
                Jika saat melapor sinyal benar-benar mati, laporan tetap tersimpan di antrean
                offline dan bisa dikirim ulang begitu sinyal kembali.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. KERAHASIAAN KASUS SENSITIF */}
      <section className="border border-[#DFDDD6] rounded-md bg-white p-4 space-y-1.5">
        <h2 className="text-sm font-bold text-[#111111]">
          Bagaimana dengan laporan Kriminal atau KDRT?
        </h2>
        <p className="text-xs text-[#5C5B57] leading-relaxed">
          Begitu Anda memilih kategori <strong>Tindak Kriminal</strong> atau{' '}
          <strong>Kekerasan / KDRT</strong>, pilihan rahasiakan nama otomatis menyala dan
          tujuan grup terbuka langsung dikunci. Laporan tersebut tidak pernah masuk ke grup
          umum, hanya diteruskan ke <strong>{privateAgencyList}</strong> dengan arsip foto
          yang tertutup.
        </p>
      </section>

      {/* 4. KONTAK TELEPON DARURAT LANGSUNG */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
          Nomor Panggil Cepat (Telepon Langsung)
        </h2>
        <div className="border border-[#DFDDD6] rounded-md bg-white divide-y divide-[#DFDDD6]">
          {village.emergencyContacts.map((contact) => (
            <a
              key={contact.label}
              href={formatDialHref(contact.phone)}
              className="pressable px-4 py-3.5 min-h-[58px] flex items-center justify-between gap-3 hover:bg-[#F7F6F3]"
            >
              <div>
                <div className="text-xs font-bold text-[#111111]">{contact.label}</div>
                <div className="text-xs text-[#5C5B57]">{contact.note}</div>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#111111] inline-flex items-center gap-1.5 shrink-0">
                <PhoneCall size={15} weight="bold" />
                {formatIndoPhoneDisplay(contact.phone)}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* 5. BUKA VERSI CETAK / PDF GUIDEBOOK */}
      <section className="border border-[#DFDDD6] rounded-md bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">
            Buku Panduan Lengkap (Siap Cetak A4 / PDF)
          </h2>
          <p className="text-xs text-[#5C5B57] mt-0.5 leading-relaxed">
            Cocok dicetak untuk Balai Desa, Poskamling, sosialisasi warga, dan lampiran serah
            terima ke perangkat desa.
          </p>
        </div>
        <a
          href="/guidebook.html"
          target="_blank"
          rel="noreferrer"
          className="pressable shrink-0 min-h-[46px] px-4 rounded-md border border-[#111111] bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
        >
          <Printer size={15} weight="bold" />
          Buka Guidebook
          <ArrowUpRight size={13} weight="bold" />
        </a>
      </section>

      {/* Discreet Operator Trigger */}
      <div className="pt-4 border-t border-[#DFDDD6] flex items-center justify-between gap-2 text-xs">
        <span className="text-[#5C5B57]">
          {village.appShortName} · {village.villageName}
        </span>
        <button
          type="button"
          onClick={onOpenOperator}
          className="pressable cursor-pointer min-h-[44px] px-3 rounded-md text-xs font-semibold text-[#5C5B57] hover:text-[#111111] hover:bg-[#EFEEE9] inline-flex items-center gap-1.5"
        >
          <SlidersHorizontal size={14} weight="bold" />
          Pengaturan Petugas
        </button>
      </div>
    </div>
  );
}
