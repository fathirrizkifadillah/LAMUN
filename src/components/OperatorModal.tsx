import { useEffect, useState } from 'react';
import { ArrowsLeftRight, ArrowUpRight, BookOpen, Check, Trash, X } from '@phosphor-icons/react';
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
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isLive = Boolean(API_ENDPOINT);
  const maskedEndpoint =
    API_ENDPOINT.length > 52
      ? `${API_ENDPOINT.slice(0, 38)}...${API_ENDPOINT.slice(-10)}`
      : API_ENDPOINT;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="operator-modal-title"
      onClick={onClose}
    >
      <div
        className="view-reveal w-full sm:max-w-md bg-white border border-[#DFDDD6] rounded-t-md sm:rounded-md overflow-hidden max-h-[88dvh] flex flex-col pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#DFDDD6] flex items-center justify-between gap-3">
          <div>
            <h2 id="operator-modal-title" className="text-sm font-bold text-[#111111]">
              Pengaturan Pengelola &amp; Pengujian
            </h2>
            <p className="text-xs text-[#5C5B57]">
              Khusus petugas / mahasiswa KKN
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            title="Tutup panel"
            className="pressable cursor-pointer w-11 h-11 rounded-md border border-[#DFDDD6] hover:border-[#111111] flex items-center justify-center text-[#111111] shrink-0"
          >
            <X size={18} weight="bold" aria-hidden="true" />
            <span className="sr-only">Tutup panel</span>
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
                  ? maskedEndpoint
                  : 'Setel VITE_API_ENDPOINT di .env.local atau Vercel untuk mengirim langsung ke WhatsApp, Google Drive, dan Google Sheets.'}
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
          <button
            type="button"
            role="switch"
            aria-checked={operatorMode}
            onClick={onToggleOperatorMode}
            className="pressable cursor-pointer w-full pt-3 border-t border-[#DFDDD6] min-h-[52px] flex items-center justify-between gap-3 text-left"
          >
            <div>
              <div className="font-semibold text-[#111111]">Alat Bantu Pengujian Laptop</div>
              <div className="text-xs text-[#5C5B57]">
                Menampilkan tombol Lampiran Uji, Titik Desa, &amp; ubah status di Riwayat
              </div>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-md border transition-colors duration-150 ${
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
            </span>
          </button>

          {/* Latest Payload Preview (WhatsApp & Sheets structure) */}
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
    recipients: latestReport.recipients,
    waGatewaySent: latestReport.waGatewaySent,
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

          {/* Admin Guidebook Shortcut */}
          <div className="pt-3 border-t border-[#DFDDD6]">
            <a
              href="/guidebook-admin.html"
              target="_blank"
              rel="noreferrer"
              className="pressable w-full min-h-[46px] px-3.5 rounded-md border border-[#111111] bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-2">
                <BookOpen size={15} weight="bold" />
                Buka Buku Panduan Admin Desa (A4 / PDF)
              </span>
              <ArrowUpRight size={14} weight="bold" />
            </a>
          </div>

          {/* Reset Local Cache (2-step confirmation) */}
          <div className="pt-3 border-t border-[#DFDDD6] flex items-center justify-between gap-3">
            <span className="text-xs text-[#5C5B57]">
              {confirmClear
                ? 'Hapus semua riwayat lokal di perangkat ini?'
                : 'Hapus riwayat lokal di browser ini'}
            </span>
            {confirmClear ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="pressable cursor-pointer min-h-[44px] px-3 rounded-md border border-[#DFDDD6] text-xs font-semibold text-[#5C5B57]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearLocalReports();
                    setConfirmClear(false);
                  }}
                  className="pressable cursor-pointer min-h-[44px] px-3 rounded-md bg-[#B91C1C] text-white text-xs font-bold"
                >
                  Ya, Hapus
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="pressable cursor-pointer shrink-0 min-h-[44px] px-3 rounded-md border border-[#DFDDD6] hover:border-[#B91C1C] hover:text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Trash size={14} weight="bold" />
                Bersihkan
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
