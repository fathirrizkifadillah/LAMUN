import { useEffect } from 'react';
import { PhoneCall, X } from '@phosphor-icons/react';
import { formatDialHref, formatIndoPhoneDisplay } from '../lib/reportStore';
import type { VillageConfig } from '../types/lamun';

interface EmergencyCallModalProps {
  open: boolean;
  village: VillageConfig;
  onClose: () => void;
}

export function EmergencyCallModal({ open, village, onClose }: EmergencyCallModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-call-title"
      onClick={onClose}
    >
      <div
        className="view-reveal w-full sm:max-w-md bg-white border border-[#DFDDD6] rounded-t-md sm:rounded-md overflow-hidden max-h-[85dvh] flex flex-col pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-[#DFDDD6] flex items-center justify-between gap-3">
          <div>
            <h2 id="emergency-call-title" className="text-base font-extrabold text-[#111111]">
              Telepon Darurat Langsung
            </h2>
            <p className="text-xs text-[#5C5B57] mt-0.5">
              Ketuk nomor di bawah bila butuh bicara langsung tanpa mengetik
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup daftar telepon darurat"
            title="Tutup"
            className="pressable cursor-pointer w-11 h-11 rounded-md border border-[#DFDDD6] hover:border-[#111111] flex items-center justify-center text-[#111111] shrink-0"
          >
            <X size={18} weight="bold" aria-hidden="true" />
            <span className="sr-only">Tutup daftar telepon darurat</span>
          </button>
        </div>

        <div className="divide-y divide-[#DFDDD6] overflow-y-auto">
          {village.emergencyContacts.map((contact, idx) => (
            <a
              key={contact.label}
              href={formatDialHref(contact.phone)}
              className="pressable px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 hover:bg-[#F7F6F3]"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#111111]">{contact.label}</div>
                <div className="text-xs text-[#5C5B57] mt-0.5">{contact.note}</div>
              </div>
              <span
                className={`font-mono-tabular text-xs font-bold px-3 min-h-[44px] rounded-md inline-flex items-center gap-1.5 shrink-0 ${
                  idx === 0
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#F7F6F3] border border-[#DFDDD6] text-[#111111]'
                }`}
              >
                <PhoneCall size={15} weight="bold" />
                {formatIndoPhoneDisplay(contact.phone)}
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
