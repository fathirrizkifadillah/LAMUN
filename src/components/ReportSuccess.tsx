import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CloudSlash,
  DownloadSimple,
  FilePdf,
  Globe,
  LockSimple,
  MapPin,
  PhoneCall,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { downloadReportAsImage, downloadReportAsPdf } from '../lib/exportReport';
import {
  buildGoogleMapsUrl,
  buildWhatsappFallbackUrl,
  formatDialHref,
  formatIndoPhoneDisplay,
  formatIndoTime,
  triggerHaptic,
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
  const [exportingImg, setExportingImg] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const waUrl = buildWhatsappFallbackUrl(village, report);
  const mapsUrl = buildGoogleMapsUrl(report.location.lat, report.location.lng);
  const isPrivate = report.privacy === 'private_restricted' || report.mode === 'privat';
  const isQueued = report.deliveryMode === 'queued_offline';

  const handleSaveImage = async () => {
    triggerHaptic(10);
    setExportingImg(true);
    setExportNotice(null);
    try {
      await downloadReportAsImage(village, report);
      setExportNotice(`Bukti gambar Bukti-${report.id}.png berhasil disimpan ke HP.`);
    } catch (err) {
      setExportNotice(
        err instanceof Error ? err.message : 'Gagal membuat gambar bukti. Coba Simpan PDF.'
      );
    } finally {
      setExportingImg(false);
    }
  };

  const handleSavePdf = () => {
    triggerHaptic(10);
    setExportNotice('Jendela cetak dibuka — pilih "Simpan sebagai PDF" untuk menyimpan berkas.');
    downloadReportAsPdf(village, report);
  };

  return (
    <div className="view-reveal pb-28 lg:pb-12 space-y-5">
      {/* Receipt Card */}
      <div className="border border-[#DFDDD6] rounded-md bg-white overflow-hidden">
        <div className="px-4 py-4 border-b border-[#DFDDD6] flex items-start justify-between gap-3">
          <div>
            <div className="font-mono-tabular text-[11px] font-semibold text-[#5C5B57] uppercase tracking-wider">
              {report.id}
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#111111] mt-0.5">
              {isQueued ? 'Disimpan di Antrean Offline' : 'Laporan Tercatat'}
            </h2>
            <p className="text-xs text-[#5C5B57] mt-0.5">
              {formatIndoTime(report.createdAt)} · {report.categoryLabel}
            </p>
          </div>
          <span
            className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
              isQueued
                ? 'bg-[#EFEEE9] text-[#111111]'
                : isPrivate
                ? 'bg-[#B91C1C] text-white'
                : 'bg-[#111111] text-white'
            }`}
          >
            {isQueued ? <CloudSlash size={18} weight="bold" /> : <Check size={18} weight="bold" />}
          </span>
        </div>

        {isQueued ? (
          <div className="px-4 py-3 bg-[#F7F6F3] border-b border-[#DFDDD6] text-xs text-[#2F3437] leading-relaxed">
            Sinyal internet sedang terputus. Foto dan lokasi tetap aman di perangkat ini —
            buka tab <strong>Riwayat</strong> begitu sinyal kembali untuk mengirimnya dalam
            satu ketukan tanpa perlu memotret ulang.
          </div>
        ) : report.deliveryMode === 'live' && !report.waGatewaySent ? (
          <div className="px-4 py-3 bg-[#FEF2F2] border-b border-[#DFDDD6] text-xs text-[#991B1B] leading-relaxed">
            <strong>Data &amp; foto sudah aman tercatat di arsip desa</strong>, tetapi pengirim
            WhatsApp otomatis sedang terganggu. Bila mendesak, tekan tombol{' '}
            <strong>Teruskan ke {village.fallbackWhatsappLabel}</strong> di bawah.
          </div>
        ) : null}

        <dl className="divide-y divide-[#DFDDD6] text-xs">
          <div className="px-4 py-3 flex items-start justify-between gap-4">
            <dt className="text-[#5C5B57] shrink-0">Jalur &amp; Wilayah</dt>
            <dd className="text-right font-semibold text-[#111111]">
              {isPrivate ? 'Laporan Rahasia' : 'Laporan Umum'} · {report.hamlet}
            </dd>
          </div>

          <div className="px-4 py-3 flex items-start justify-between gap-4">
            <dt className="text-[#5C5B57] shrink-0">Pihak Tujuan</dt>
            <dd className="text-right font-medium text-[#111111] flex items-center justify-end gap-1.5">
              {isPrivate ? (
                <LockSimple size={13} weight="bold" className="text-[#B91C1C] shrink-0" />
              ) : null}
              <span>{report.recipients.join(', ')}</span>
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

      {/* Simpan Bukti ke HP (PNG / PDF) */}
      <div className="border border-[#DFDDD6] rounded-md bg-white p-4 space-y-2.5">
        <div>
          <div className="text-xs font-bold text-[#111111]">
            Simpan Salinan Bukti Laporan (Anti Hilang)
          </div>
          <p className="text-xs text-[#5C5B57] mt-0.5 leading-relaxed">
            Unduh ke HP sebagai gambar atau PDF agar nomor ID dan bukti tetap aman bila riwayat
            browser terhapus.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={exportingImg}
            onClick={handleSaveImage}
            className="pressable cursor-pointer min-h-[46px] px-3 rounded-md border border-[#111111] bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <DownloadSimple size={15} weight="bold" />
            {exportingImg ? 'Menyiapkan...' : 'Simpan Gambar'}
          </button>
          <button
            type="button"
            onClick={handleSavePdf}
            className="pressable cursor-pointer min-h-[46px] px-3 rounded-md border border-[#DFDDD6] bg-[#F7F6F3] hover:border-[#111111] text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <FilePdf size={15} weight="bold" />
            Simpan PDF
          </button>
        </div>
        {exportNotice ? (
          <p className="text-xs font-semibold text-[#111111]">{exportNotice}</p>
        ) : null}
      </div>

      {/* WhatsApp Direct Forward */}
      <div className="space-y-2">
        <a
          href={waUrl}
          target="_blank"
          rel="noreferrer"
          className="pressable w-full min-h-[48px] rounded-md border border-[#111111] bg-white hover:bg-[#F7F6F3] text-[#111111] px-4 py-3 flex items-center justify-center gap-2 text-xs font-bold"
        >
          <WhatsappLogo size={18} weight="bold" />
          Teruskan ke {village.fallbackWhatsappLabel}
        </a>
        <p className="text-xs text-[#5C5B57] leading-relaxed">
          Opsional: pesan WhatsApp sudah terisi otomatis beserta dusun, link peta, dan link foto
          bukti.
        </p>
      </div>

      {/* Direct Voice Call Option for Urgent or Private Situations */}
      {(report.isUrgent || isPrivate) && village.emergencyContacts.length > 0 ? (
        <div className="border border-[#DFDDD6] rounded-md bg-white divide-y divide-[#DFDDD6]">
          <div className="px-4 py-2.5 bg-[#F7F6F3] text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
            Butuh Bantuan Suara Segera?
          </div>
          {village.emergencyContacts.slice(0, 3).map((contact) => (
            <a
              key={contact.label}
              href={formatDialHref(contact.phone)}
              className="pressable px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-3 hover:bg-[#F7F6F3]"
            >
              <div>
                <div className="text-xs font-bold text-[#111111]">{contact.label}</div>
                <div className="text-xs text-[#5C5B57]">{contact.note}</div>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#111111] inline-flex items-center gap-1.5 shrink-0">
                <PhoneCall size={15} weight="bold" />
                {formatIndoPhoneDisplay(contact.phone)}
              </span>
            </a>
          ))}
        </div>
      ) : null}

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
          Lihat &amp; Lacak Riwayat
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
