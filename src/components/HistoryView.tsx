import { useEffect, useRef, useState } from 'react';
import {
  ArrowClockwise,
  ArrowUpRight,
  ClockCounterClockwise,
  CloudArrowUp,
  DownloadSimple,
  FilePdf,
  LockSimple,
  MagnifyingGlass,
  MapPin,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { formatBytes } from '../lib/compressImage';
import { downloadReportAsImage, downloadReportAsPdf } from '../lib/exportReport';
import {
  buildGoogleMapsUrl,
  buildWhatsappFallbackUrl,
  formatIndoTime,
  triggerHaptic,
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
  retryFeedback?: string | null;
  onRetryQueued: (report: ReportRecord) => void;
  onSyncStatus: (reportId: string, status: ReportStatus, officerNote?: string) => void;
  onGoToReport: () => void;
}

const STATUS_NEXT: Record<ReportStatus, ReportStatus> = {
  Menunggu: 'Ditangani',
  Terkirim: 'Ditangani',
  Ditangani: 'Selesai',
  Selesai: 'Menunggu',
  'Tidak Valid': 'Menunggu',
  'Tertunda (Offline)': 'Menunggu',
};

function getStatusPillClass(status: ReportStatus | string): string {
  switch (status) {
    case 'Selesai':
      return 'bg-[#111111] border-[#111111] text-white font-semibold';
    case 'Ditangani':
      return 'bg-white border-[#111111] text-[#111111] font-semibold';
    case 'Tidak Valid':
      return 'bg-[#F7F6F3] border-[#DFDDD6] text-[#B91C1C] font-semibold';
    default:
      return 'bg-[#F7F6F3] border-[#DFDDD6] text-[#5C5B57] font-medium';
  }
}

export function HistoryView({
  village,
  reports,
  operatorMode,
  retryingIds,
  retryFeedback,
  onRetryQueued,
  onSyncStatus,
  onGoToReport,
}: HistoryViewProps) {
  const [searchId, setSearchId] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupResult, setLookupResult] = useState<StatusLookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [autoSyncing, setAutoSyncing] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [itemFeedback, setItemFeedback] = useState<{ id: string; text: string } | null>(
    null
  );
  const lastAutoSyncAtRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);
  const onSyncStatusRef = useRef(onSyncStatus);
  onSyncStatusRef.current = onSyncStatus;

  const queuedReports = reports.filter((r) => r.deliveryMode === 'queued_offline');

  // Sinkronisasi otomatis status terbaru dari Google Sheets saat tab Riwayat dibuka
  // atau saat pengguna kembali ke tab/aplikasi LAMUN setelah status diubah di Sheets.
  const liveReportIdsKey = reports
    .filter((r) => r.deliveryMode === 'live')
    .slice(0, 8)
    .map((r) => r.id)
    .join(',');

  useEffect(() => {
    if (!liveReportIdsKey) return;
    let cancelled = false;
    const ids = liveReportIdsKey.split(',').filter(Boolean);

    const runSync = (force: boolean) => {
      if (cancelled || !navigator.onLine || inFlightRef.current) return;
      const now = Date.now();
      if (!force && now - lastAutoSyncAtRef.current < 4000) return;

      inFlightRef.current = true;
      setAutoSyncing(true);

      Promise.allSettled(
        ids.map(async (id) => {
          const res = await lookupReportStatus(id);
          if (!cancelled && res.found && res.status) {
            onSyncStatusRef.current(id, res.status, res.note);
          }
        })
      ).finally(() => {
        inFlightRef.current = false;
        if (!cancelled) {
          lastAutoSyncAtRef.current = Date.now();
          setAutoSyncing(false);
        }
      });
    };

    runSync(true);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        runSync(false);
      }
    };
    const onOnline = () => runSync(false);

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);

    return () => {
      cancelled = true;
      inFlightRef.current = false;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [liveReportIdsKey]);

  const handleLookupById = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchId.trim();
    if (!cleaned) {
      setLookupResult(null);
      setLookupError('Masukkan nomor ID laporan terlebih dahulu.');
      return;
    }
    setSearching(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await lookupReportStatus(cleaned);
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

  const handleDownloadImage = async (item: ReportRecord) => {
    triggerHaptic(10);
    setExportingId(item.id);
    setItemFeedback(null);
    try {
      await downloadReportAsImage(village, item);
      setItemFeedback({
        id: item.id,
        text: `Bukti gambar Bukti-${item.id}.png berhasil disimpan ke HP.`,
      });
    } catch (err) {
      setItemFeedback({
        id: item.id,
        text: err instanceof Error ? err.message : 'Gagal membuat gambar bukti.',
      });
    } finally {
      setExportingId(null);
    }
  };

  const handleDownloadPdf = (item: ReportRecord) => {
    triggerHaptic(10);
    setItemFeedback({
      id: item.id,
      text: 'Jendela cetak dibuka — pilih "Simpan sebagai PDF" untuk menyimpan berkas.',
    });
    downloadReportAsPdf(village, item);
  };

  return (
    <div className="view-reveal pb-32 lg:pb-12 space-y-6">
      {/* Lacak Status Laporan via ID (Transparansi 2 Arah dari Google Sheets) */}
      <section className="border border-[#DFDDD6] rounded-md bg-white p-4 space-y-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
            Lacak Status Laporan
          </h2>
          <p className="text-xs text-[#5C5B57] mt-1 leading-relaxed">
            Masukkan nomor laporan (misal <span className="font-mono-tabular text-[#111111]">{village.appShortName}-261216-...</span>) untuk melihat apakah laporan sudah ditangani desa.
          </p>
        </div>

        <form onSubmit={handleLookupById} className="flex gap-2">
          <input
            type="text"
            maxLength={40}
            value={searchId}
            onChange={(e) => {
              setSearchId(e.target.value);
              setLookupError(null);
            }}
            placeholder={`Contoh: ${village.appShortName}-261220-...`}
            className="flex-1 min-w-0 min-h-[46px] rounded-md border border-[#DFDDD6] bg-[#F7F6F3] px-3 text-base sm:text-xs font-mono-tabular text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching}
            className="pressable cursor-pointer shrink-0 min-h-[46px] px-4 rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <MagnifyingGlass size={15} weight="bold" />
            {searching ? 'Mencari...' : 'Periksa'}
          </button>
        </form>

        {lookupError ? (
          <p className="text-xs text-[#B91C1C] font-medium break-words [overflow-wrap:anywhere]">
            {lookupError}
          </p>
        ) : lookupResult ? (
          <div className="rounded-md border border-[#DFDDD6] bg-[#F7F6F3] p-3 text-xs space-y-1 break-words [overflow-wrap:anywhere]">
            {lookupResult.found ? (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono-tabular font-bold text-[#111111] break-all">
                    {lookupResult.reportId}
                  </span>
                  <span
                    className={`font-mono-tabular text-[11px] px-2 py-0.5 rounded border ${getStatusPillClass(
                      lookupResult.status || 'Menunggu'
                    )}`}
                  >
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
        <section className="border border-[#111111] rounded-md bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111111]">
                {queuedReports.length} laporan menunggu sinyal
              </div>
              <p className="text-xs text-[#5C5B57] mt-0.5">
                Tekan kirim ulang pada laporan tertunda begitu sinyal kembali.
              </p>
            </div>
            <button
              type="button"
              onClick={() => queuedReports.forEach((r) => onRetryQueued(r))}
              className="pressable cursor-pointer shrink-0 min-h-[44px] px-3 rounded-md bg-[#111111] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <CloudArrowUp size={15} weight="bold" />
              Kirim Semua
            </button>
          </div>
          {retryFeedback ? (
            <p className="text-xs font-semibold text-[#B91C1C]">{retryFeedback}</p>
          ) : null}
        </section>
      ) : retryFeedback ? (
        <div className="rounded-md border border-[#DFDDD6] bg-white px-4 py-3 text-xs font-semibold text-[#111111]">
          {retryFeedback}
        </div>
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
              Setiap laporan umum atau laporan rahasia yang kamu kirim di {village.villageName} akan
              tersimpan di sini dan bisa diunduh sebagai gambar atau PDF.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={onGoToReport}
              className="pressable cursor-pointer min-h-[44px] px-4 rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold"
            >
              Buat Laporan
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
              Riwayat Perangkat Ini
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#5C5B57]">
              {autoSyncing ? 'Memperbarui status...' : `${reports.length} laporan`}
            </span>
          </div>

          <div className="border border-[#DFDDD6] rounded-md bg-white divide-y divide-[#DFDDD6]">
            {reports.map((item) => {
              const isPrivate = item.privacy === 'private_restricted' || item.mode === 'privat';
              const isQueued = item.deliveryMode === 'queued_offline';
              const isRetrying = retryingIds.includes(item.id);
              const mapsUrl = buildGoogleMapsUrl(item.location.lat, item.location.lng);
              const waUrl = buildWhatsappFallbackUrl(village, item);

              return (
                <article key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-tabular text-xs text-[#5C5B57]">
                          {item.id}
                        </span>
                        {isPrivate ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B91C1C]">
                            <LockSimple size={12} weight="bold" />
                            Rahasia
                          </span>
                        ) : (
                          <span className="text-xs text-[#5C5B57]">
                            · {item.isUrgent ? 'Umum · Mendesak' : 'Umum'}
                          </span>
                        )}
                      </div>
                      <h3 className="text-[15px] font-bold text-[#111111] mt-1">
                        {item.categoryLabel}
                      </h3>
                      <div className="text-xs text-[#5C5B57] mt-0.5">
                        {formatIndoTime(item.createdAt)} · {item.hamlet}
                      </div>
                    </div>

                    {isQueued ? (
                      <button
                        type="button"
                        disabled={isRetrying}
                        onClick={() => onRetryQueued(item)}
                        className="pressable cursor-pointer shrink-0 min-h-[44px] px-3 rounded-md bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <CloudArrowUp size={15} weight="bold" />
                        {isRetrying ? 'Mengirim...' : 'Kirim Ulang'}
                      </button>
                    ) : operatorMode ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSyncStatus(item.id, STATUS_NEXT[item.status] ?? 'Ditangani')
                        }
                        className={`pressable cursor-pointer shrink-0 min-h-[44px] px-3 rounded-md border hover:border-[#111111] font-mono-tabular text-xs ${getStatusPillClass(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </button>
                    ) : (
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-md border font-mono-tabular text-xs ${getStatusPillClass(
                          item.status
                        )}`}
                      >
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

                  <p className="text-[13px] text-[#2F3437] leading-relaxed">{item.description}</p>

                  <div className="text-xs text-[#5C5B57] space-y-0.5">
                    <div>
                      <span className="font-semibold text-[#111111]">Tujuan: </span>
                      {item.recipients.join(', ')}
                    </div>
                    <div className="font-mono-tabular text-xs text-[#5C5B57]">
                      Lokasi: {item.location.lat.toFixed(4)}, {item.location.lng.toFixed(4)} ·{' '}
                      Foto {formatBytes(item.photo.compressedBytes)}
                    </div>
                  </div>

                  {item.officerNote ? (
                    <div className="rounded-md bg-[#F7F6F3] border border-[#DFDDD6] px-3 py-2.5 text-xs text-[#111111] leading-relaxed">
                      <span className="font-bold">Catatan petugas: </span>
                      {item.officerNote}
                    </div>
                  ) : null}

                  {itemFeedback?.id === item.id ? (
                    <div className="text-xs font-semibold text-[#111111]">
                      {itemFeedback.text}
                    </div>
                  ) : null}

                  <div className="pt-2.5 border-t border-[#EFEEE9] flex flex-wrap gap-2">
                    {!isQueued && item.deliveryMode === 'live' ? (
                      <button
                        type="button"
                        disabled={syncingId === item.id}
                        onClick={() => handleRefreshItem(item.id)}
                        className="pressable cursor-pointer flex-1 min-w-[110px] min-h-[44px] px-3 rounded-md border border-[#111111] bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        <ArrowClockwise
                          size={14}
                          weight="bold"
                          className={syncingId === item.id ? 'animate-spin' : ''}
                        />
                        Cek Status
                      </button>
                    ) : null}

                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="pressable flex-1 min-w-[96px] min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-[#F7F6F3] hover:border-[#111111] text-xs font-bold text-[#111111] inline-flex items-center justify-center gap-1.5"
                    >
                      <MapPin size={14} weight="bold" />
                      Peta
                    </a>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="pressable flex-1 min-w-[104px] min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-bold text-[#111111] inline-flex items-center justify-center gap-1.5"
                    >
                      <WhatsappLogo size={15} weight="bold" />
                      Kirim WA
                      <ArrowUpRight size={12} weight="bold" />
                    </a>
                  </div>

                  {/* Cadangan Bukti (Unduh Gambar PNG / PDF) */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={exportingId === item.id}
                      onClick={() => handleDownloadImage(item)}
                      className="pressable cursor-pointer min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-[#F7F6F3] hover:border-[#111111] text-xs font-bold text-[#111111] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <DownloadSimple size={14} weight="bold" />
                      {exportingId === item.id ? 'Menyiapkan...' : 'Simpan Gambar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(item)}
                      className="pressable cursor-pointer min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-bold text-[#111111] inline-flex items-center justify-center gap-1.5"
                    >
                      <FilePdf size={14} weight="bold" />
                      Simpan PDF
                    </button>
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
