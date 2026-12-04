import { useState } from 'react';
import {
  ArrowSquareOut,
  Check,
  Database,
  FolderSimple,
  LockKey,
  MapPin,
  PaperPlaneTilt,
  Radio,
  ToggleLeft,
  ToggleRight,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { formatBytes } from '../lib/compressImage';
import { buildGoogleMapsUrl, formatIndoTime } from '../lib/reportStore';
import type { ReportRecord, ReportStatus, VillageConfig } from '../types/lamun';

interface ArchiveSimulatorProps {
  village: VillageConfig;
  reports: ReportRecord[];
  onChangeStatus: (reportId: string, nextStatus: ReportStatus) => void;
}

const STATUS_CYCLE: Record<ReportStatus, ReportStatus> = {
  Menunggu: 'Ditangani',
  Ditangani: 'Selesai',
  Selesai: 'Menunggu',
};

const STATUS_STYLE: Record<ReportStatus, string> = {
  Menunggu: 'bg-amber-100 text-amber-900 border-amber-300',
  Ditangani: 'bg-sky-100 text-sky-900 border-sky-300',
  Selesai: 'bg-emerald-100 text-emerald-900 border-emerald-300',
};

export function ArchiveSimulator({
  village,
  reports,
  onChangeStatus,
}: ArchiveSimulatorProps) {
  const [subView, setSubView] = useState<'telegram' | 'sheets'>('telegram');
  const [selectedId, setSelectedId] = useState<string>(reports[0]?.id ?? '');
  const [waUpgradeDemo, setWaUpgradeDemo] = useState<boolean>(
    village.waGatewayUpgradeEnabled
  );

  const activeReport =
    reports.find((r) => r.id === selectedId) ?? reports[0] ?? null;

  return (
    <div className="animate-panel-enter space-y-5 pb-28">
      {/* Prototype Mode Explainer */}
      <div className="rounded-xl border border-[#D6D3CD] bg-white px-4 py-3 flex items-start justify-between gap-3">
        <div>
          <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">
            Mode Simulasi Backend (Tanpa Server Berbayar)
          </div>
          <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
            Halaman ini memperlihatkan hasil data yang diterima oleh perangkat{' '}
            <span className="font-semibold text-[#111315]">{village.villageName}</span> di
            Telegram &amp; Google Sheets/Drive.
          </p>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div
        role="tablist"
        aria-label="Pilih tampilan simulasi"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EBEAE4] border border-[#D6D3CD]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'telegram'}
          onClick={() => setSubView('telegram')}
          className={`tactile-btn cursor-pointer min-h-[44px] rounded-lg px-3 py-2 text-xs font-bold flex items-center justify-center gap-2 ${
            subView === 'telegram'
              ? 'bg-white text-[#111315] shadow-xs'
              : 'text-[#4B5563] hover:text-[#111315]'
          }`}
        >
          <PaperPlaneTilt size={16} weight="bold" className="text-[#0284C7]" />
          Pratinjau Bot Telegram
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subView === 'sheets'}
          onClick={() => setSubView('sheets')}
          className={`tactile-btn cursor-pointer min-h-[44px] rounded-lg px-3 py-2 text-xs font-bold flex items-center justify-center gap-2 ${
            subView === 'sheets'
              ? 'bg-white text-[#111315] shadow-xs'
              : 'text-[#4B5563] hover:text-[#111315]'
          }`}
        >
          <Database size={16} weight="bold" className="text-[#059669]" />
          Google Sheets &amp; Drive
        </button>
      </div>

      {!activeReport ? (
        <div className="rounded-2xl border border-dashed border-[#D6D3CD] bg-white p-8 text-center space-y-2">
          <p className="font-display text-sm font-bold text-[#111315]">
            Belum ada laporan di simulasi ini
          </p>
          <p className="text-xs text-[#4B5563]">
            Kirim 1 laporan uji di tab Lapor untuk melihat simulasi Telegram dan Google Sheets.
          </p>
        </div>
      ) : subView === 'telegram' ? (
        <div className="space-y-4">
          {/* Report Selector Chips */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
              Pilih Laporan Masuk ({reports.length})
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {reports.map((item) => {
                const isSelected = item.id === activeReport.id;
                const isPriv = item.privacy === 'private_restricted';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`tactile-btn cursor-pointer shrink-0 min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#111315] text-white border-[#111315]'
                        : 'bg-white text-[#111315] border-[#D6D3CD]'
                    }`}
                  >
                    {isPriv ? <LockKey size={13} weight="bold" /> : <Radio size={13} weight="bold" />}
                    <span>{item.categoryLabel}</span>
                    <span className="font-mono-tabular text-[10px] opacity-75">
                      #{item.id.split('-').pop()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Telegram Bot Message Preview */}
          <div className="rounded-2xl border border-[#CBD5E1] bg-[#E2E8F0] overflow-hidden">
            {/* Telegram Top Bar */}
            <div
              className={`px-4 py-3 text-white flex items-center justify-between gap-2 ${
                activeReport.privacy === 'private_restricted'
                  ? 'bg-[#7F1D1D]'
                  : 'bg-[#0F172A]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                  {activeReport.privacy === 'private_restricted'
                    ? 'Telegram Jalur Privat Terbatas'
                    : 'Telegram Grup Siaga Desa (Gratis)'}
                </div>
                <div className="text-xs font-bold truncate mt-0.5">
                  {activeReport.telegramTarget}
                </div>
              </div>
              <span className="font-mono-tabular text-[10px] px-2 py-0.5 rounded bg-white/15 shrink-0">
                BOT
              </span>
            </div>

            {/* Chat Bubble */}
            <div className="p-4">
              <div className="bg-white rounded-2xl rounded-tl-sm border border-[#CBD5E1] overflow-hidden max-w-md shadow-xs">
                {activeReport.photo.dataUrl ? (
                  <img
                    src={activeReport.photo.dataUrl}
                    alt={activeReport.categoryLabel}
                    className="w-full h-44 object-cover bg-[#111315]"
                  />
                ) : (
                  <div className="w-full h-32 bg-[#1E293B] text-white px-4 flex flex-col justify-center gap-1">
                    <div className="font-mono-tabular text-[11px] text-amber-300">
                      [LAMPIRAN FOTO ARSIP DRIVE]
                    </div>
                    <div className="font-mono-tabular text-xs font-semibold truncate">
                      {activeReport.photo.fileName} (
                      {formatBytes(activeReport.photo.compressedBytes)})
                    </div>
                  </div>
                )}

                <div className="p-3.5 space-y-2 text-xs text-[#111315]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-extrabold text-sm text-[#C2410C]">
                      [{village.appShortName}] {activeReport.categoryLabel.toUpperCase()}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#4B5563]">
                      {activeReport.id}
                    </span>
                  </div>

                  <p className="leading-relaxed text-[#1E293B]">{activeReport.description}</p>

                  <div className="pt-2 border-t border-[#E2E8F0] space-y-1 text-[11px] text-[#475569]">
                    <div>
                      <span className="font-bold text-[#0F172A]">Pelapor: </span>
                      {activeReport.isAnonymous
                        ? 'Anonim (Identitas Dirahasiakan)'
                        : `${activeReport.reporterName} (${activeReport.reporterPhone})`}
                    </div>
                    <div>
                      <span className="font-bold text-[#0F172A]">Tujuan: </span>
                      {activeReport.recipients.join(', ')}
                    </div>
                    <div className="font-mono-tabular">
                      <span className="font-sans font-bold text-[#0F172A]">Koordinat: </span>
                      {activeReport.location.lat.toFixed(6)},{' '}
                      {activeReport.location.lng.toFixed(6)}
                    </div>
                  </div>

                  {/* Telegram Pin Location Card */}
                  <a
                    href={buildGoogleMapsUrl(
                      activeReport.location.lat,
                      activeReport.location.lng
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="tactile-btn mt-2 w-full min-h-[42px] rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] px-3 py-2 flex items-center justify-between text-xs font-bold text-[#0369A1]"
                  >
                    <span className="flex items-center gap-1.5">
                      <MapPin size={16} weight="bold" />
                      Buka Pin Lokasi Google Maps
                    </span>
                    <ArrowSquareOut size={15} weight="bold" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Upgrade Pitch Demo Toggle (for Kepala Desa presentation) */}
          <div className="rounded-2xl border border-[#D6D3CD] bg-white p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#4B5563]">
                  Opsi Demo Presentasi Kepala Desa
                </div>
                <h3 className="font-display text-sm font-bold text-[#111315] mt-0.5">
                  Simulasi Upgrade WA Gateway Otomatis
                </h3>
                <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
                  Tunjukkan ke Kades bagaimana modul WA berbayar bekerja paralel dengan
                  Telegram tanpa mengubah aplikasi warga.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaUpgradeDemo((v) => !v)}
                aria-pressed={waUpgradeDemo}
                className="cursor-pointer shrink-0 text-[#111315] p-1"
              >
                {waUpgradeDemo ? (
                  <ToggleRight size={36} weight="fill" className="text-[#15803D]" />
                ) : (
                  <ToggleLeft size={36} weight="regular" className="text-[#6B7280]" />
                )}
              </button>
            </div>

            {waUpgradeDemo ? (
              <div className="rounded-xl bg-[#F0FDF4] border border-[#86EFAC] p-3 space-y-1.5 text-xs text-[#14532D]">
                <div className="font-bold flex items-center gap-1.5">
                  <WhatsappLogo size={16} weight="bold" />
                  Adapter WA Gateway Aktif (Simulasi Terkirim Otomatis)
                </div>
                <p className="text-[11px] leading-relaxed">
                  Terkirim otomatis lewat 1 nomor Bot Resmi Desa ke:{' '}
                  <span className="font-semibold">
                    {activeReport.recipients.join(', ')}
                  </span>
                  . (Membutuhkan langganan WA Gateway desa).
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAFAF8] border border-[#E5E7EB] p-3 text-[11px] text-[#4B5563]">
                Status saat ini: <span className="font-bold text-[#111315]">Mode Rp0</span>{' '}
                (Telegram Otomatis + tombol manual <code className="font-mono-tabular">wa.me</code>{' '}
                gratis di layar warga).
              </div>
            )}
          </div>
        </div>
      ) : (
        /* GOOGLE SHEETS & DRIVE VIEW */
        <div className="space-y-4">
          <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#14532D]">
              <FolderSimple size={17} weight="bold" />
              Drive Desa: <span className="font-mono-tabular">{village.driveFolderPath}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#14532D]">
              <Database size={17} weight="bold" />
              Google Sheets: <span className="font-mono-tabular">{village.sheetName}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D6D3CD] bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-[#FAFAF8] border-b border-[#D6D3CD] flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold text-[#111315]">
                Baris Log Perangkat Desa (Ketuk Status untuk Ubah)
              </span>
              <span className="font-mono-tabular text-[11px] text-[#4B5563] shrink-0 whitespace-nowrap">
                {reports.length} baris
              </span>
            </div>

            <div className="divide-y divide-[#EBEAE4]">
              {reports.map((item) => {
                const nextStatus = STATUS_CYCLE[item.status];
                return (
                  <div key={item.id} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-tabular text-[11px] font-bold text-[#4B5563]">
                            {item.id}
                          </span>
                          <span className="font-display text-sm font-bold text-[#111315]">
                            {item.categoryLabel}
                          </span>
                          {item.privacy === 'private_restricted' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B] text-[10px] font-bold">
                              <LockKey size={10} weight="bold" />
                              PRIVAT
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-[#4B5563] mt-0.5">
                          {formatIndoTime(item.createdAt)} · Pelapor: {item.reporterName}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onChangeStatus(item.id, nextStatus)}
                        title={`Ketuk untuk ubah ke ${nextStatus}`}
                        className={`tactile-btn cursor-pointer shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 ${
                          STATUS_STYLE[item.status]
                        }`}
                      >
                        {item.status === 'Selesai' ? <Check size={12} weight="bold" /> : null}
                        {item.status}
                      </button>
                    </div>

                    <p className="text-xs text-[#1E293B] leading-relaxed">{item.description}</p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                      <a
                        href={buildGoogleMapsUrl(item.location.lat, item.location.lng)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono-tabular font-semibold text-[#0F766E] hover:underline inline-flex items-center gap-1"
                      >
                        <MapPin size={13} weight="bold" />
                        {item.location.lat.toFixed(4)}, {item.location.lng.toFixed(4)}
                      </a>
                      <span className="font-mono-tabular text-[#4B5563]">
                        Foto: {item.photo.fileName} ({formatBytes(item.photo.compressedBytes)})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
