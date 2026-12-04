import {
  Camera,
  CheckCircle,
  DeviceMobile,
  DownloadSimple,
  Export,
  MapPin,
  PaperPlaneTilt,
  QrCode,
  ShieldCheck,
} from '@phosphor-icons/react';
import { isIosDevice, isStandaloneMode, type BeforeInstallPromptEvent } from '../lib/pwa';
import type { VillageConfig } from '../types/lamun';

interface GuidebookViewProps {
  village: VillageConfig;
  installPrompt: BeforeInstallPromptEvent | null;
  onTriggerInstall: () => void;
}

export function GuidebookView({
  village,
  installPrompt,
  onTriggerInstall,
}: GuidebookViewProps) {
  const standalone = isStandaloneMode();
  const ios = isIosDevice();

  return (
    <div className="animate-panel-enter space-y-6 pb-28">
      {/* PWA Install Card */}
      <section className="rounded-2xl border-2 border-[#C2410C] bg-white p-4 space-y-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] shrink-0">
            <DeviceMobile size={24} weight="bold" />
          </span>
          <div>
            <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">
              Pasang di Layar Utama HP (PWA)
            </span>
            <h2 className="font-display text-base font-extrabold text-[#111315] mt-0.5">
              Jadikan {village.appShortName} Seperti Aplikasi Biasa
            </h2>
            <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
              Supaya saat kejadian darurat tidak perlu mencari-cari link di WhatsApp, pasang
              ikon {village.appShortName} langsung di layar depan HP Anda.
            </p>
          </div>
        </div>

        {standalone ? (
          <div className="rounded-xl bg-[#F0FDF4] border border-[#86EFAC] p-3 flex items-center gap-2 text-xs font-bold text-[#15803D]">
            <CheckCircle size={18} weight="bold" />
            Aplikasi {village.appShortName} sudah terpasang di layar utama perangkat ini.
          </div>
        ) : installPrompt ? (
          <button
            type="button"
            onClick={onTriggerInstall}
            className="tactile-btn cursor-pointer w-full min-h-[52px] rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white px-4 py-3 flex items-center justify-center gap-2 font-display text-sm font-extrabold"
          >
            <DownloadSimple size={20} weight="bold" />
            Pasang Aplikasi {village.appShortName} Sekarang
          </button>
        ) : ios ? (
          <div className="rounded-xl bg-[#FAFAF8] border border-[#D6D3CD] p-3.5 space-y-2 text-xs text-[#111315]">
            <div className="font-bold">Cara Pasang di iPhone / iPad (Safari):</div>
            <ol className="list-decimal list-inside space-y-1 text-[#4B5563]">
              <li>
                Tekan tombol <span className="font-bold text-[#111315] inline-flex items-center gap-1"><Export size={13} weight="bold" /> Bagikan (Share)</span> di bagian bawah Safari.
              </li>
              <li>
                Pilih menu <span className="font-bold text-[#111315]">Tambah ke Layar Utama (Add to Home Screen)</span>.
              </li>
              <li>Tekan <span className="font-bold text-[#111315]">Tambah</span> di pojok kanan atas.</li>
            </ol>
          </div>
        ) : (
          <div className="rounded-xl bg-[#FAFAF8] border border-[#D6D3CD] p-3.5 space-y-1.5 text-xs text-[#4B5563]">
            <div className="font-bold text-[#111315]">
              Cara Pasang Manual dari Chrome Android / Browser:
            </div>
            <p className="leading-relaxed">
              Ketuk ikon titik tiga di pojok kanan atas browser Chrome, lalu pilih{' '}
              <span className="font-bold text-[#111315]">
                &ldquo;Tambahkan ke Layar Utama&rdquo;
              </span>{' '}
              atau{' '}
              <span className="font-bold text-[#111315]">&ldquo;Install App&rdquo;</span>.
              (Pada HTTPS produksi, tombol pasang otomatis akan langsung aktif).
            </p>
          </div>
        )}
      </section>

      {/* Panduan 3 Langkah Warga Awam */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-wide text-[#111315]">
            Panduan Warga: 3 Langkah Saat Darurat
          </h2>
          <p className="text-xs text-[#4B5563] mt-0.5">
            Bahasa sederhana yang siap dicetak ke dalam Guidebook / Poster Posko KKN.
          </p>
        </div>

        <div className="rounded-2xl border border-[#D6D3CD] bg-white divide-y divide-[#EBEAE4]">
          <div className="p-4 flex items-start gap-3.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#111315] text-white font-display text-sm font-extrabold shrink-0">
              1
            </span>
            <div>
              <div className="font-display text-sm font-bold text-[#111315] flex items-center gap-1.5">
                <QrCode size={16} weight="bold" className="text-[#C2410C]" />
                Buka Ikon {village.appShortName} &amp; Pilih Kejadian
              </div>
              <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                Tidak perlu daftar akun atau ingat kata sandi. Pilih kejadian (misalnya
                Longsor, Banjir, Kebakaran, Hewan Buas, atau KDRT).
              </p>
            </div>
          </div>

          <div className="p-4 flex items-start gap-3.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#111315] text-white font-display text-sm font-extrabold shrink-0">
              2
            </span>
            <div>
              <div className="font-display text-sm font-bold text-[#111315] flex items-center gap-1.5">
                <Camera size={16} weight="bold" className="text-[#C2410C]" />
                Potret Foto &amp; Kunci Titik Lokasi
              </div>
              <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                Ambil foto langsung dari lokasi. Pastikan ikon{' '}
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#111315]">
                  <MapPin size={12} weight="bold" /> Lokasi/GPS
                </span>{' '}
                di HP menyala agar petugas langsung tahu titik peta tanpa perlu bingung
                patokan jalan.
              </p>
            </div>
          </div>

          <div className="p-4 flex items-start gap-3.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#111315] text-white font-display text-sm font-extrabold shrink-0">
              3
            </span>
            <div>
              <div className="font-display text-sm font-bold text-[#111315] flex items-center gap-1.5">
                <PaperPlaneTilt size={16} weight="bold" className="text-[#C2410C]" />
                Tekan Kirim (Otomatis ke Banyak Pihak)
              </div>
              <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                Laporan langsung masuk ke arsip desa dan Telegram pihak terkait. Setelah itu
                Anda juga bisa menekan tombol hijau WhatsApp jika ingin meneruskan ke grup WA
                warga atau Kades.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy & Sustainability Guarantee for Village Officials */}
      <section className="rounded-2xl border border-[#D6D3CD] bg-[#FAFAF8] p-4 space-y-2">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-[#111315]">
          <ShieldCheck size={19} weight="bold" className="text-[#15803D]" />
          Catatan untuk Perangkat Desa ({village.villageName})
        </div>
        <ul className="text-xs text-[#4B5563] space-y-1.5 list-disc list-inside leading-relaxed">
          <li>
            Biaya operasional dasar adalah <strong className="text-[#111315]">Rp0/bulan</strong>{' '}
            (menggunakan Google Drive &amp; Google Sheets akun resmi desa + Telegram Bot).
          </li>
          <li>
            Laporan sensitif (<strong className="text-[#991B1B]">Kriminal &amp; KDRT</strong>)
            dipisahkan otomatis ke jalur privat Kades &amp; Bhabinkamtibmas.
          </li>
          <li>
            Kode program menggunakan 1 repositori terpusat dengan sistem konfigurasi desa,
            sehingga mudah dirawat bersama dan mudah disambungkan ke portal web desa nanti.
          </li>
        </ul>
      </section>
    </div>
  );
}
