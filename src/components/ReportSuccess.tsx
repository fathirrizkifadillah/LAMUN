import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Globe,
  LockSimple,
  MapPin,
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
  onOpenHistory: () => void;
  onCreateAnother: () => void;
}

export function ReportSuccess({
  village,
  report,
  onOpenHistory,
  onCreateAnother,
}: ReportSuccessProps) {
  const waUrl = buildWhatsappFallbackUrl(village, report);
  const mapsUrl = buildGoogleMapsUrl(report.location.lat, report.location.lng);
  const isPrivate = report.privacy === 'private_restricted';

  return (
    <div className="view-reveal pb-28 lg:pb-12 space-y-6">
      {/* Crisp Receipt Header */}
      <div className="border border-[#DFDDD6] rounded-md bg-white overflow-hidden">
        <div className="px-4 py-4 border-b border-[#DFDDD6] flex items-start justify-between gap-3">
          <div>
            <div className="font-mono-tabular text-[11px] font-semibold text-[#5C5B57] uppercase tracking-wider">
              {report.id}
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#111111] mt-0.5">
              Laporan Tercatat
            </h2>
            <p className="text-xs text-[#5C5B57] mt-0.5">
              {formatIndoTime(report.createdAt)} · {report.categoryLabel}
            </p>
          </div>
          <span className="w-9 h-9 rounded-md bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Check size={18} weight="bold" />
          </span>
        </div>

        {/* Structural Key-Value Dispatch Table (No Rainbow Boxes) */}
        <dl className="divide-y divide-[#DFDDD6] text-xs">
          <div className="px-4 py-3 flex items-start justify-between gap-4">
            <dt className="text-[#5C5B57] shrink-0">Jalur Tujuan</dt>
            <dd className="text-right font-semibold text-[#111111] flex items-center justify-end gap-1.5">
              {isPrivate ? (
                <LockSimple size={13} weight="bold" className="text-[#B91C1C]" />
              ) : null}
              <span>{report.telegramTarget}</span>
            </dd>
          </div>

          <div className="px-4 py-3 flex items-start justify-between gap-4">
            <dt className="text-[#5C5B57] shrink-0">Penerima</dt>
            <dd className="text-right font-medium text-[#111111]">
              {report.recipients.join(', ')}
            </dd>
          </div>

          <div className="px-4 py-3 flex items-start justify-between gap-4">
            <dt className="text-[#5C5B57] shrink-0">Arsip Foto</dt>
            <dd className="text-right font-mono-tabular text-[11px] text-[#111111] break-words min-w-0">
              {report.drivePhotoUrl ? (
                <a
                  href={report.drivePhotoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 inline-flex items-center gap-0.5"
                >
                  Buka di Google Drive
                  <ArrowUpRight size={12} weight="bold" />
                </a>
              ) : (
                `${report.drivePath}/${report.photo.fileName}`
              )}
            </dd>
          </div>

          <div className="px-4 py-3 flex items-start justify-between gap-4">
            <dt className="text-[#5C5B57] shrink-0">Titik GPS</dt>
            <dd className="text-right font-mono-tabular text-[11px]">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#111111] underline underline-offset-2 inline-flex items-center gap-1"
              >
                <MapPin size={13} weight="bold" />
                {report.location.lat.toFixed(5)}, {report.location.lng.toFixed(5)}
              </a>
            </dd>
          </div>
        </dl>
      </div>

      {/* WhatsApp Direct Forward Action */}
      <div className="space-y-2.5">
        <a
          href={waUrl}
          target="_blank"
          rel="noreferrer"
          className="pressable w-full min-h-[52px] rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white px-4 py-3 flex items-center justify-center gap-2 text-sm font-bold"
        >
          <WhatsappLogo size={20} weight="bold" />
          Teruskan ke {village.fallbackWhatsappLabel}
        </a>
        <p className="text-[11px] text-[#5C5B57] leading-relaxed">
          Pesan WhatsApp sudah terisi otomatis dengan detail kejadian, koordinat Google Maps,
          dan referensi foto bukti.
        </p>
      </div>

      {/* Secondary Actions */}
      <div className="pt-4 border-t border-[#DFDDD6] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCreateAnother}
          className="pressable cursor-pointer min-h-[44px] px-3.5 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-bold text-[#111111] inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={14} weight="bold" />
          Laporan Baru
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          className="pressable cursor-pointer min-h-[44px] px-3.5 text-xs font-bold text-[#111111] underline underline-offset-4"
        >
          Lihat Riwayat
        </button>
      </div>

      {village.officialWebsiteUrl ? (
        <div className="pt-3 border-t border-[#DFDDD6] flex items-center justify-between text-xs">
          <span className="text-[#5C5B57]">Portal Resmi</span>
          <a
            href={village.officialWebsiteUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[#111111] underline underline-offset-2 inline-flex items-center gap-1"
          >
            <Globe size={14} weight="bold" />
            {village.villageName}
          </a>
        </div>
      ) : null}
    </div>
  );
}
