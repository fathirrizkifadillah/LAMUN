import { ArrowsLeftRight, Check, Trash, X } from '@phosphor-icons/react';
import { API_ENDPOINT, VILLAGES } from '../config/villages';
import type { ReportRecord, VillageConfig } from '../types/lamun';

interface OperatorModalProps {
  open: boolean;
  village: VillageConfig;
  operatorMode: boolean;
  latestReport: ReportRecord | null;
  onClose: () => void;
  onSelectVillage: (villageId: string) => void;
  onToggleOperatorMode: () => void;
  onClearLocalReports: () => void;
}

export function OperatorModal({
  open,
  village,
  operatorMode,
  latestReport,
  onClose,
  onSelectVillage,
  onToggleOperatorMode,
  onClearLocalReports,
}: OperatorModalProps) {
  if (!open) return null;

  const isLive = Boolean(API_ENDPOINT);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="operator-modal-title"
    >
      <div className="view-reveal w-full sm:max-w-md bg-white border border-[#DFDDD6] rounded-t-md sm:rounded-md overflow-hidden max-h-[88dvh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#DFDDD6] flex items-center justify-between">
          <div>
            <h2 id="operator-modal-title" className="text-sm font-bold text-[#111111]">
              Panel Pengelola &amp; Pengujian
            </h2>
            <p className="text-[11px] text-[#5C5B57]">
              Konfigurasi multi-desa dan status koneksi backend
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="pressable cursor-pointer w-9 h-9 rounded-md border border-[#DFDDD6] hover:border-[#111111] flex items-center justify-center text-[#111111]"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-5 overflow-y-auto text-xs">
          {/* Backend Connection Status */}
          <div className="space-y-1.5">
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#5C5B57]">
              Status Backend
            </div>
            <div className="rounded-md border border-[#DFDDD6] bg-[#F7F6F3] p-3 space-y-1">
              <div className="flex items-center gap-2 font-semibold text-[#111111]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isLive ? 'bg-emerald-600' : 'bg-amber-600'
                  }`}
                />
                {isLive
                  ? 'Terhubung ke Google Apps Script (Live)'
                  : 'Mode Lokal (VITE_API_ENDPOINT belum diisi)'}
              </div>
              <p
                className={`text-[11px] text-[#5C5B57] ${
                  isLive ? 'font-mono-tabular break-all' : 'leading-relaxed'
                }`}
              >
                {isLive
                  ? API_ENDPOINT
                  : 'Setel VITE_API_ENDPOINT di .env.local atau Vercel untuk mengirim langsung ke Drive, Sheets, dan Telegram.'}
              </p>
            </div>
          </div>

          {/* Multi-Village Config Switcher */}
          <div className="space-y-1.5">
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#5C5B57] flex items-center gap-1.5">
              <ArrowsLeftRight size={12} weight="bold" />
              Konfigurasi Desa (1 Repo)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(VILLAGES).map((v) => {
                const active = v.id === village.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVillage(v.id)}
                    className={`pressable cursor-pointer text-left p-3 rounded-md border min-h-[58px] ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#111111] border-[#DFDDD6] hover:border-[#111111]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-[11px] font-bold">
                        {v.appShortName}
                      </span>
                      {active ? <Check size={13} weight="bold" /> : null}
                    </div>
                    <div className="text-xs font-semibold mt-0.5">{v.villageName}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Testing Helper Toggle */}
          <div className="pt-3 border-t border-[#DFDDD6] flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-[#111111]">Alat Bantu Pengujian Laptop</div>
              <div className="text-[11px] text-[#5C5B57]">
                Menampilkan tombol Lampiran Uji, Titik Desa, &amp; ubah status di Riwayat
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={operatorMode}
              onClick={onToggleOperatorMode}
              className={`cursor-pointer relative inline-flex h-6 w-11 shrink-0 items-center rounded-md border transition-colors duration-150 ${
                operatorMode
                  ? 'bg-[#111111] border-[#111111]'
                  : 'bg-[#DFDDD6] border-[#C5C2B8]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-[3px] bg-white transition-transform duration-150 ${
                  operatorMode ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Latest Payload Preview (Telegram & Sheets structure) */}
          {latestReport ? (
            <div className="pt-3 border-t border-[#DFDDD6] space-y-1.5">
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#5C5B57]">
                Pratinjau Payload Laporan Terakhir
              </div>
              <pre className="rounded-md border border-[#DFDDD6] bg-[#F7F6F3] p-3 font-mono-tabular text-[11px] text-[#111111] overflow-x-auto leading-relaxed">
{JSON.stringify(
  {
    id: latestReport.id,
    sheet: village.sheetName,
    drivePath: latestReport.drivePath,
    telegramTarget: latestReport.telegramTarget,
    privacy: latestReport.privacy,
    coords: `${latestReport.location.lat}, ${latestReport.location.lng}`,
    deliveryMode: latestReport.deliveryMode,
  },
  null,
  2
)}
              </pre>
            </div>
          ) : null}

          {/* Reset Local Cache */}
          <div className="pt-3 border-t border-[#DFDDD6] flex items-center justify-between">
            <span className="text-[11px] text-[#5C5B57]">
              Hapus riwayat lokal di browser ini
            </span>
            <button
              type="button"
              onClick={onClearLocalReports}
              className="pressable cursor-pointer min-h-[36px] px-3 rounded-md border border-[#DFDDD6] hover:border-[#B91C1C] hover:text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Trash size={14} weight="bold" />
              Bersihkan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
