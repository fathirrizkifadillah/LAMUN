import {
  Check,
  DownloadSimple,
  Export,
  LockSimple,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import { isIosDevice, isStandaloneMode, type BeforeInstallPromptEvent } from '../lib/pwa';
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
  const ios = isIosDevice();

  return (
    <div className="view-reveal pb-28 lg:pb-12 space-y-6">
      {/* PWA Install Section */}
      <section className="border border-[#DFDDD6] rounded-md bg-white p-4 sm:p-5 space-y-3.5">
        <div className="space-y-1">
          <div className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57]">
            Pasang di Layar Utama
          </div>
          <h2 className="text-base font-extrabold tracking-tight text-[#111111]">
            Buka {village.appShortName} Seperti Aplikasi HP
          </h2>
          <p className="text-xs text-[#5C5B57] leading-relaxed">
            Pasang sekali di layar depan HP agar saat darurat cukup menekan ikon{' '}
            {village.appShortName} tanpa perlu mencari tautan.
          </p>
        </div>

        {standalone ? (
          <div className="rounded-md bg-[#F7F6F3] border border-[#DFDDD6] px-3.5 py-2.5 text-xs font-semibold text-[#111111] flex items-center gap-2">
            <Check size={16} weight="bold" />
            Sudah terpasang di layar utama perangkat ini.
          </div>
        ) : installPrompt ? (
          <button
            type="button"
            onClick={onTriggerInstall}
            className="pressable cursor-pointer w-full min-h-[48px] rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white px-4 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-2"
          >
            <DownloadSimple size={17} weight="bold" />
            Pasang Aplikasi {village.appShortName}
          </button>
        ) : ios ? (
          <ol className="rounded-md bg-[#F7F6F3] border border-[#DFDDD6] p-3.5 text-xs text-[#2F3437] space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              Tekan tombol{' '}
              <span className="font-bold text-[#111111] inline-flex items-center gap-0.5">
                <Export size={13} weight="bold" /> Bagikan
              </span>{' '}
              di bagian bawah Safari.
            </li>
            <li>
              Pilih <span className="font-bold text-[#111111]">Tambah ke Layar Utama</span>.
            </li>
            <li>
              Tekan <span className="font-bold text-[#111111]">Tambah</span> di pojok kanan atas.
            </li>
          </ol>
        ) : (
          <div className="rounded-md bg-[#F7F6F3] border border-[#DFDDD6] p-3.5 text-xs text-[#5C5B57] leading-relaxed">
            Di Chrome Android, ketuk menu titik tiga di pojok kanan atas lalu pilih{' '}
            <span className="font-semibold text-[#111111]">Tambahkan ke Layar Utama</span>{' '}
            atau <span className="font-semibold text-[#111111]">Install App</span>.
          </div>
        )}
      </section>

      {/* 3-Step Citizen Usage Guide */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
          Cara Melapor Saat Darurat
        </h2>

        <div className="border border-[#DFDDD6] rounded-md bg-white divide-y divide-[#DFDDD6]">
          <div className="p-4 flex items-start gap-3.5">
            <span className="font-mono-tabular text-xs font-bold text-[#5C5B57] pt-0.5 shrink-0">
              01
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#111111]">
                Potret kondisi (GPS otomatis terkunci)
              </h3>
              <p className="text-xs text-[#5C5B57] mt-1 leading-relaxed">
                Pastikan fitur Lokasi/GPS di HP aktif dan izinkan akses lokasi agar titik
                peta langsung terkunci otomatis saat aplikasi dibuka.
              </p>
            </div>
          </div>

          <div className="p-4 flex items-start gap-3.5">
            <span className="font-mono-tabular text-xs font-bold text-[#5C5B57] pt-0.5 shrink-0">
              02
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#111111]">
                Pilih jenis kejadian &amp; tulis keterangan singkat
              </h3>
              <p className="text-xs text-[#5C5B57] mt-1 leading-relaxed">
                Tidak perlu daftar akun. Sebutkan patokan terdekat (misalnya nama dusun,
                RT/RW, atau jembatan) agar tim segera menuju lokasi.
              </p>
            </div>
          </div>

          <div className="p-4 flex items-start gap-3.5">
            <span className="font-mono-tabular text-xs font-bold text-[#5C5B57] pt-0.5 shrink-0">
              03
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#111111]">
                Kirim laporan &amp; teruskan ke WhatsApp jika perlu
              </h3>
              <p className="text-xs text-[#5C5B57] mt-1 leading-relaxed">
                Laporan langsung tercatat di arsip {village.villageName} dan diteruskan ke
                pihak terkait. Tombol WhatsApp tersedia di layar bukti jika ingin mengirim
                langsung ke nomor piket desa.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy Notice */}
      <section className="pt-4 border-t border-[#DFDDD6] flex items-start gap-2.5 text-xs text-[#5C5B57] leading-relaxed">
        <LockSimple size={16} weight="bold" className="text-[#B91C1C] shrink-0 mt-0.5" />
        <p>
          <span className="font-semibold text-[#111111]">Kerahasiaan Terjaga:</span> Laporan
          kategori Kriminal dan KDRT tidak masuk ke grup siaga terbuka, melainkan hanya
          diteruskan ke Kepala Desa dan Bhabinkamtibmas/Polsek.
        </p>
      </section>

      {/* Discreet Operator / Dev Trigger */}
      <div className="pt-4 border-t border-[#DFDDD6] flex items-center justify-between text-xs">
        <span className="text-[#5C5B57]">
          {village.appShortName} · {village.villageName}
        </span>
        <button
          type="button"
          onClick={onOpenOperator}
          className="pressable cursor-pointer min-h-[36px] px-2.5 rounded-md text-xs font-semibold text-[#5C5B57] hover:text-[#111111] hover:bg-[#EFEEE9] inline-flex items-center gap-1.5"
        >
          <SlidersHorizontal size={14} weight="bold" />
          Panel Pengelola
        </button>
      </div>
    </div>
  );
}
