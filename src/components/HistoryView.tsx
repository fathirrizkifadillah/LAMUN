import { useState } from 'react';
import {
  ArrowsClockwise,
  ArrowUpRight,
  ClockCounterClockwise,
  CloudArrowUp,
  LockSimple,
  MagnifyingGlass,
  MapPin,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { formatBytes } from '../lib/compressImage';
import {
  buildGoogleMapsUrl,
  buildWhatsappFallbackUrl,
  formatIndoTime,
} from '../lib/reportStore';
import { lookupReportStatus } from '../lib/submitReport';
import type {
  ReportRecord,
  ReportStatus,
  StatusLookupResult,
  VillageConfig,
} from '../types/lamun';

interface HistoryViewProps {
  village: VillageConfig;
  reports: ReportRecord[];
  operatorMode: boolean;
  retryingIds: string[];
  onRetryQueued: (report: ReportRecord) => void;
  onSyncStatus: (reportId: string, status: ReportStatus, officerNote?: string) => void;
  onGoToReport: () => void;
}

const STATUS_NEXT: Record<ReportStatus, ReportStatus> = {
  Menunggu: 'Ditangani',
  Terkirim: 'Ditangani',
  Ditangani: 'Selesai',
  Selesai: 'Menunggu',
  'Tertunda (Offline)': 'Menunggu',
};

export function HistoryView({
  village,
  reports,
  operatorMode,
  retryingIds,
  onRetryQueued,
  onSyncStatus,
  onGoToReport,
}: HistoryViewProps) {
  const [searchId, setSearchId] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupResult, setLookupResult] = useState<StatusLookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [itemFeedback, setItemFeedback] = useState<{ id: string; text: string } | null>(
    null
  );

  const queuedReports = reports.filter((r) => r.deliveryMode === 'queued_offline');

  const handleLookupById = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) return;
    setSearching(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await lookupReportStatus(searchId);
      setLookupResult(res);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'Gagal memeriksa status laporan.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleRefreshItem = async (reportId: string) => {
    setSyncingId(reportId);
    setItemFeedback(null);
    try {
      const res = await lookupReportStatus(reportId);
      if (res.found && res.status) {
        onSyncStatus(reportId, res.status, res.note);
        setItemFeedback({ id: reportId, text: `Status terbaru: ${res.status}` });
      } else {
        setItemFeedback({
          id: reportId,
          text: res.note || 'Belum ada pembaruan status di server desa.',
        });
      }
    } catch (err) {
      setItemFeedback({
        id: reportId,
        text: err instanceof Error ? err.message : 'Gagal memeriksa status.',
      });
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="view-reveal pb-28 lg:pb-12 space-y-6">
      {/* Lacak Status Laporan via ID (Transparansi 2 Arah dari Google Sheets) */}
      <section className="border border-[#DFDDD6] rounded-md bg-white p-4 space-y-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
            Lacak Status Laporan
          </h2>
          <p className="text-xs text-[#5C5B57] mt-0.5">
            Masukkan ID laporan (misal <span className="font-mono-tabular text-[#111111]">{village.appShortName}-261211-110815</span>) untuk mengecek penanganan dari desa.
          </p>
        </div>

        <form onSubmit={handleLookupById} className="flex gap-2">
          <input
            type="text"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            placeholder={`Contoh: ${village.appShortName}-261211-...`}
            className="flex-1 min-w-0 min-h-[42px] rounded-md border border-[#DFDDD6] bg-[#F7F6F3] px-3 text-base sm:text-xs font-mono-tabular text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching}
            className="pressable cursor-pointer shrink-0 min-h-[42px] px-3.5 rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <MagnifyingGlass size={14} weight="bold" />
            {searching ? 'Cek...' : 'Periksa'}
          </button>
        </form>

        {lookupError ? (
          <p className="text-xs text-[#B91C1C] font-medium">{lookupError}</p>
        ) : lookupResult ? (
          <div className="rounded-md border border-[#DFDDD6] bg-[#F7F6F3] p-3 text-xs space-y-1">
            {lookupResult.found ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-bold text-[#111111]">
                    {lookupResult.reportId}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded bg-[#111111] text-white">
                    {lookupResult.status}
                  </span>
                </div>
                {lookupResult.category ? (
                  <div className="text-[#5C5B57]">
                    {lookupResult.category}
                    {lookupResult.createdAt ? ` · ${lookupResult.createdAt}` : ''}
                  </div>
                ) : null}
                {lookupResult.note ? (
                  <div className="pt-1 text-[#111111]">
                    <span className="font-semibold">Catatan petugas: </span>
                    {lookupResult.note}
                  </div>
                ) : (
                  <div className="text-[11px] text-[#5C5B57]">
                    Belum ada catatan tambahan dari perangkat desa.
                  </div>
                )}
              </>
            ) : (
              <div className="text-[#5C5B57]">
                {lookupResult.note ||
                  `Laporan dengan ID ${lookupResult.reportId} belum ditemukan di catatan desa.`}
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* Antrean Offline Notice */}
      {queuedReports.length > 0 ? (
        <section className="border border-[#111111] rounded-md bg-white p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[#111111]">
              {queuedReports.length} laporan menunggu sinyal
            </div>
            <p className="text-[11px] text-[#5C5B57] mt-0.5">
              Tekan kirim ulang pada laporan bertanda tertunda begitu koneksi kembali.
            </p>
          </div>
          <button
            type="button"
            onClick={() => queuedReports.forEach((r) => onRetryQueued(r))}
            className="pressable cursor-pointer shrink-0 min-h-[38px] px-3 rounded-md bg-[#111111] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <CloudArrowUp size={15} weight="bold" />
            Kirim Semua
          </button>
        </section>
      ) : null}

      {/* Local Reports List */}
      {reports.length === 0 ? (
        <div className="border border-[#DFDDD6] rounded-md bg-white px-6 py-10 text-center space-y-3">
          <span className="w-10 h-10 rounded-md bg-[#F7F6F3] border border-[#DFDDD6] text-[#5C5B57] inline-flex items-center justify-center">
            <ClockCounterClockwise size={20} weight="bold" />
          </span>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#111111]">
              Belum ada laporan dari perangkat ini
            </h3>
            <p className="text-xs text-[#5C5B57] max-w-xs mx-auto leading-relaxed">
              Setiap laporan darurat atau aduan yang kamu kirim di {village.villageName} akan
              tersimpan di sini agar mudah dipantau.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={onGoToReport}
              className="pressable cursor-pointer min-h-[42px] px-4 rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold"
            >
              Buat Laporan
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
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
              const isQueued = item.deliveryMode === 'queued_offline';
              const isRetrying = retryingIds.includes(item.id);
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
                        <span className="text-[11px] text-[#5C5B57]">
                          · {item.mode === 'aduan' ? 'Aduan' : 'Darurat'}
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
                        {formatIndoTime(item.createdAt)} · {item.hamlet}
                      </div>
                    </div>

                    {isQueued ? (
                      <button
                        type="button"
                        disabled={isRetrying}
                        onClick={() => onRetryQueued(item)}
                        className="pressable cursor-pointer shrink-0 min-h-[32px] px-2.5 rounded-md bg-[#B91C1C] text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        <CloudArrowUp size={13} weight="bold" />
                        {isRetrying ? 'Mengirim...' : 'Kirim Ulang'}
                      </button>
                    ) : operatorMode ? (
                      <button
                        type="button"
                        onClick={() => onSyncStatus(item.id, STATUS_NEXT[item.status])}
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
                      className="w-full h-36 object-cover rounded-md border border-[#DFDDD6] bg-[#111111]"
                    />
                  ) : null}

                  <p className="text-xs text-[#2F3437] leading-relaxed">{item.description}</p>

                  <div className="text-[11px] text-[#5C5B57]">
                    <span className="font-semibold text-[#111111]">Tujuan: </span>
                    {item.recipients.join(', ')}
                  </div>

                  {item.officerNote ? (
                    <div className="rounded-md bg-[#F7F6F3] border border-[#DFDDD6] px-3 py-2 text-xs text-[#111111]">
                      <span className="font-semibold">Catatan petugas: </span>
                      {item.officerNote}
                    </div>
                  ) : null}

                  {itemFeedback?.id === item.id ? (
                    <div className="text-[11px] font-medium text-[#5C5B57]">
                      {itemFeedback.text}
                    </div>
                  ) : null}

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

                    <div className="flex items-center gap-3">
                      {!isQueued && item.deliveryMode === 'live' ? (
                        <button
                          type="button"
                          disabled={syncingId === item.id}
                          onClick={() => handleRefreshItem(item.id)}
                          className="pressable cursor-pointer inline-flex items-center gap-1 font-semibold text-[#5C5B57] hover:text-[#111111]"
                        >
                          <ArrowsClockwise
                            size={13}
                            weight="bold"
                            className={syncingId === item.id ? 'animate-spin' : ''}
                          />
                          Cek status
                        </button>
                      ) : null}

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
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
