import {
  ArrowUpRight,
  ClockCounterClockwise,
  LockSimple,
  MapPin,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { formatBytes } from '../lib/compressImage';
import {
  buildGoogleMapsUrl,
  buildWhatsappFallbackUrl,
  formatIndoTime,
} from '../lib/reportStore';
import type { ReportRecord, ReportStatus, VillageConfig } from '../types/lamun';

interface HistoryViewProps {
  village: VillageConfig;
  reports: ReportRecord[];
  operatorMode: boolean;
  onChangeStatus: (reportId: string, nextStatus: ReportStatus) => void;
  onGoToReport: () => void;
}

const STATUS_NEXT: Record<ReportStatus, ReportStatus> = {
  Terkirim: 'Ditangani',
  Ditangani: 'Selesai',
  Selesai: 'Terkirim',
};

export function HistoryView({
  village,
  reports,
  operatorMode,
  onChangeStatus,
  onGoToReport,
}: HistoryViewProps) {
  if (reports.length === 0) {
    return (
      <div className="view-reveal pb-28 lg:pb-12">
        <div className="border border-[#DFDDD6] rounded-md bg-white px-6 py-12 text-center space-y-3">
          <span className="w-11 h-11 rounded-md bg-[#F7F6F3] border border-[#DFDDD6] text-[#5C5B57] inline-flex items-center justify-center">
            <ClockCounterClockwise size={22} weight="bold" />
          </span>
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#111111]">
              Belum ada laporan dari perangkat ini
            </h2>
            <p className="text-xs text-[#5C5B57] max-w-xs mx-auto leading-relaxed">
              Setiap laporan yang kamu kirim di {village.villageName} akan tersimpan di sini
              agar mudah dibuka ulang atau diteruskan ke WhatsApp.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToReport}
              className="pressable cursor-pointer min-h-[44px] px-4 rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold"
            >
              Buat Laporan Pertama
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="view-reveal pb-28 lg:pb-12 space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
          Riwayat Perangkat Ini
        </h2>
        <span className="font-mono-tabular text-[11px] text-[#5C5B57]">
          {reports.length} laporan
        </span>
      </div>

      <div className="border border-[#DFDDD6] rounded-md bg-white divide-y divide-[#DFDDD6]">
        {reports.map((item) => {
          const isPrivate = item.privacy === 'private_restricted';
          const mapsUrl = buildGoogleMapsUrl(item.location.lat, item.location.lng);
          const waUrl = buildWhatsappFallbackUrl(village, item);

          return (
            <article key={item.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-tabular text-[11px] text-[#5C5B57]">
                      {item.id}
                    </span>
                    {isPrivate ? (
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase text-[#B91C1C]">
                        <LockSimple size={10} weight="bold" />
                        Privat
                      </span>
                    ) : null}
                  </div>
                  <h3 className="text-sm font-bold text-[#111111] mt-0.5">
                    {item.categoryLabel}
                  </h3>
                  <div className="text-[11px] text-[#5C5B57]">
                    {formatIndoTime(item.createdAt)} · {item.reporterName}
                  </div>
                </div>

                {operatorMode ? (
                  <button
                    type="button"
                    onClick={() => onChangeStatus(item.id, STATUS_NEXT[item.status])}
                    title="Ketuk untuk ubah status (Mode Pengelola)"
                    className="pressable cursor-pointer shrink-0 min-h-[32px] px-2.5 rounded-md border border-[#DFDDD6] bg-[#F7F6F3] hover:border-[#111111] font-mono-tabular text-[11px] font-semibold text-[#111111]"
                  >
                    {item.status}
                  </button>
                ) : (
                  <span className="shrink-0 px-2 py-1 rounded-md bg-[#F7F6F3] border border-[#DFDDD6] font-mono-tabular text-[11px] font-medium text-[#111111]">
                    {item.status}
                  </span>
                )}
              </div>

              {item.photo.dataUrl ? (
                <img
                  src={item.photo.dataUrl}
                  alt={item.categoryLabel}
                  loading="lazy"
                  className="w-full h-40 object-cover rounded-md border border-[#DFDDD6] bg-[#111111]"
                />
              ) : null}

              <p className="text-xs text-[#2F3437] leading-relaxed">{item.description}</p>

              <div className="pt-2 border-t border-[#EFEEE9] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-3">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tabular font-semibold text-[#111111] underline underline-offset-2 inline-flex items-center gap-1"
                  >
                    <MapPin size={13} weight="bold" />
                    {item.location.lat.toFixed(4)}, {item.location.lng.toFixed(4)}
                  </a>
                  <span className="font-mono-tabular text-[#5C5B57]">
                    {formatBytes(item.photo.compressedBytes)}
                  </span>
                </div>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#111111] hover:underline"
                >
                  <WhatsappLogo size={14} weight="bold" />
                  Kirim WA
                  <ArrowUpRight size={11} weight="bold" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
