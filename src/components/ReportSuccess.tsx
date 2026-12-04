import {
  ArrowSquareOut,
  CheckCircle,
  Database,
  FolderSimple,
  Globe,
  LockKey,
  PaperPlaneTilt,
  Plus,
  WhatsappLogo,
} from '@phosphor-icons/react';
import {
  buildGoogleMapsUrl,
  buildWhatsappFallbackUrl,
  formatIndoTime,
} from '../lib/reportStore';
import type { ReportRecord, VillageConfig } from '../types/lamun';

interface ReportSuccessProps {
  village: VillageConfig;
  report: ReportRecord;
  onOpenSimulator: () => void;
  onCreateAnother: () => void;
}

export function ReportSuccess({
  village,
  report,
  onOpenSimulator,
  onCreateAnother,
}: ReportSuccessProps) {
  const waUrl = buildWhatsappFallbackUrl(village, report);
  const mapsUrl = buildGoogleMapsUrl(report.location.lat, report.location.lng);
  const isPrivate = report.privacy === 'private_restricted';

  return (
    <div className="animate-panel-enter space-y-5 pb-28">
      {/* Confirmation Banner */}
      <div className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-5 space-y-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#15803D] text-white shrink-0">
            <CheckCircle size={26} weight="bold" />
          </span>
          <div>
            <div className="font-mono-tabular text-xs font-bold text-[#15803D] uppercase tracking-wider">
              ID: {report.id}
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#14532D] leading-tight mt-0.5">
              Laporan Berhasil Disalurkan
            </h2>
            <p className="text-xs text-[#166534] mt-1">
              Dicatat pada {formatIndoTime(report.createdAt)} · Mode Simulasi Prototype
            </p>
          </div>
        </div>
      </div>

      {/* 3-Step Backend Trace (Visual Proof of Flowchart Zones 3 & 4) */}
      <div className="rounded-2xl border border-[#D6D3CD] bg-white divide-y divide-[#EBEAE4]">
        <div className="p-3.5 flex items-start gap-3">
          <FolderSimple size={20} weight="bold" className="text-[#059669] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111315]">
              1. Foto Tersimpan di Google Drive Desa
            </div>
            <div className="font-mono-tabular text-[11px] text-[#4B5563] break-words mt-0.5">
              {report.drivePath}/{report.photo.fileName}
            </div>
          </div>
        </div>

        <div className="p-3.5 flex items-start gap-3">
          <Database size={20} weight="bold" className="text-[#059669] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111315]">
              2. Log Baris Baru di Google Sheets Desa
            </div>
            <div className="font-mono-tabular text-[11px] text-[#4B5563] break-words mt-0.5">
              {village.sheetName} · Status: {report.status}
            </div>
          </div>
        </div>

        <div className="p-3.5 flex items-start gap-3">
          {isPrivate ? (
            <LockKey size={20} weight="bold" className="text-[#991B1B] shrink-0 mt-0.5" />
          ) : (
            <PaperPlaneTilt size={20} weight="bold" className="text-[#0284C7] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111315]">
              3. Notifikasi Telegram Real-Time ({isPrivate ? 'Jalur Privat' : 'Grup Siaga'})
            </div>
            <div className="text-xs text-[#4B5563] mt-0.5">{report.telegramTarget}</div>
          </div>
        </div>
      </div>

      {/* Primary Free WhatsApp Fallback (Zone 5) */}
      <div className="rounded-2xl border-2 border-[#0F766E] bg-[#F0FDFA] p-4 space-y-3">
        <div>
          <span className="inline-block px-2 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold uppercase tracking-wider">
            Jalur Cadangan WhatsApp · Gratis
          </span>
          <h3 className="font-display text-base font-extrabold text-[#134E4A] mt-2">
            Perlu Teruskan ke WhatsApp {village.villageName}?
          </h3>
          <p className="text-xs text-[#115E59] mt-1 leading-relaxed">
            Jika perangkat desa sedang tidak membuka Telegram, tekan tombol di bawah. Teks
            kejadian, tautan Google Maps, dan lokasi arsip Drive sudah terisi otomatis.
          </p>
        </div>

        <a
          href={waUrl}
          target="_blank"
          rel="noreferrer"
          className="tactile-btn w-full min-h-[54px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white px-4 py-3 flex items-center justify-center gap-2 font-display text-sm font-extrabold"
        >
          <WhatsappLogo size={22} weight="bold" />
          Teruskan ke {village.fallbackWhatsappLabel}
        </a>

        <a
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] hover:underline"
        >
          <ArrowSquareOut size={15} weight="bold" />
          Lihat koordinat pada Google Maps
        </a>
      </div>

      {/* Navigation Next Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenSimulator}
          className="tactile-btn cursor-pointer min-h-[48px] rounded-xl bg-[#111315] hover:bg-[#272A2E] text-white px-4 py-2.5 text-xs font-bold"
        >
          Lihat Hasil di Simulasi Arsip &amp; Telegram
        </button>

        <button
          type="button"
          onClick={onCreateAnother}
          className="tactile-btn cursor-pointer min-h-[48px] rounded-xl bg-white border border-[#D6D3CD] hover:border-[#9CA3AF] text-[#111315] px-4 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5"
        >
          <Plus size={16} weight="bold" />
          Buat Laporan Lain
        </button>
      </div>

      {/* Optional Official Village Portal Link */}
      {village.officialWebsiteUrl ? (
        <div className="pt-2 border-t border-[#D6D3CD] flex items-center justify-between text-xs text-[#4B5563]">
          <span>Integrasi Web Resmi Desa (Opsional)</span>
          <a
            href={village.officialWebsiteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#C2410C] hover:underline"
          >
            <Globe size={15} weight="bold" />
            Portal {village.villageName}
          </a>
        </div>
      ) : null}
    </div>
  );
}
