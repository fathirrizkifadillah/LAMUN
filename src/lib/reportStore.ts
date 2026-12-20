import type { ReportRecord, ReportStatus, VillageConfig } from '../types/lamun';

const STORAGE_KEY_PREFIX = 'lamun_reports_v2_';
const REPORTER_PROFILE_KEY = 'lamun_reporter_profile_v2';

export interface SavedReporterProfile {
  name: string;
  phone: string;
  hamlet?: string;
}

export function loadReporterProfile(): SavedReporterProfile {
  try {
    const raw = localStorage.getItem(REPORTER_PROFILE_KEY);
    if (!raw) return { name: '', phone: '', hamlet: '' };
    return JSON.parse(raw) as SavedReporterProfile;
  } catch {
    return { name: '', phone: '', hamlet: '' };
  }
}

export function saveReporterProfile(profile: SavedReporterProfile): void {
  try {
    localStorage.setItem(REPORTER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function loadVillageReports(villageId: string): ReportRecord[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${villageId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<ReportRecord>[];
    return parsed.map((item) => {
      const isPrivate = item.privacy === 'private_restricted' || item.mode === 'privat';
      return {
        ...(item as ReportRecord),
        mode: isPrivate ? 'privat' : 'umum',
        hamlet: item.hamlet ?? 'Tidak tahu / Pendatang',
      };
    });
  } catch {
    return [];
  }
}

export function saveVillageReports(villageId: string, reports: ReportRecord[]): void {
  const key = `${STORAGE_KEY_PREFIX}${villageId}`;
  try {
    localStorage.setItem(key, JSON.stringify(reports));
  } catch {
    // Jika kuota localStorage penuh karena banyak foto, hapus pratinjau foto pada item lama (kecuali antrean offline)
    try {
      const compacted = reports.slice(0, 12).map((item, idx) =>
        idx > 2 && item.deliveryMode !== 'queued_offline'
          ? { ...item, photo: { ...item.photo, dataUrl: '' } }
          : item
      );
      localStorage.setItem(key, JSON.stringify(compacted));
    } catch {
      // Ignore if device storage is completely restricted
    }
  }
}

export function addVillageReport(villageId: string, report: ReportRecord): ReportRecord[] {
  const existing = loadVillageReports(villageId).filter((r) => r.id !== report.id);
  const next = [report, ...existing].slice(0, 30);
  saveVillageReports(villageId, next);
  return next;
}

export function replaceVillageReport(
  villageId: string,
  oldId: string,
  updated: ReportRecord
): ReportRecord[] {
  const existing = loadVillageReports(villageId);
  const next = existing.map((item) => (item.id === oldId ? updated : item));
  saveVillageReports(villageId, next);
  return next;
}

export function updateVillageReportStatus(
  villageId: string,
  reportId: string,
  status: ReportStatus,
  officerNote?: string
): ReportRecord[] {
  const existing = loadVillageReports(villageId);
  const next = existing.map((item) =>
    item.id === reportId
      ? {
          ...item,
          status,
          officerNote: officerNote !== undefined ? officerNote : item.officerNote,
          lastSyncedAt: new Date().toISOString(),
        }
      : item
  );
  saveVillageReports(villageId, next);
  return next;
}

export function clearVillageReports(villageId: string): void {
  try {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${villageId}`);
  } catch {
    // Ignore
  }
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function buildWhatsappFallbackUrl(
  village: VillageConfig,
  report: ReportRecord
): string {
  const mapsUrl = buildGoogleMapsUrl(report.location.lat, report.location.lng);
  const reporterLine = report.isAnonymous
    ? 'Pelapor: Anonim'
    : `Pelapor: ${report.reporterName}${report.reporterPhone !== '-' ? ` (${report.reporterPhone})` : ''}`;

  const photoLine = report.drivePhotoUrl
    ? `Foto Bukti: ${report.drivePhotoUrl}`
    : `Arsip Foto: ${report.drivePath}/${report.photo.fileName}`;

  const prefix =
    report.privacy === 'private_restricted' || report.mode === 'privat'
      ? 'RAHASIA'
      : report.isUrgent
      ? 'DARURAT'
      : 'LAPORAN UMUM';

  const lines = [
    `*[${prefix} ${village.appShortName} · ${village.villageName.toUpperCase()}]*`,
    `ID: ${report.id}`,
    `Kategori: ${report.categoryLabel}`,
    `Wilayah: ${report.hamlet}`,
    `Tujuan: ${report.recipients.join(', ')}`,
    `Waktu: ${formatIndoTime(report.createdAt)}`,
    reporterLine,
    `Keterangan: ${report.description}`,
    `Lokasi: ${mapsUrl}`,
    photoLine,
  ];

  return `https://wa.me/${village.fallbackWhatsappNumber}?text=${encodeURIComponent(
    lines.join('\n')
  )}`;
}

export function formatIndoTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Mengubah nomor 6281931101038 menjadi tampilan akrab warga: 0819-3110-1038.
 * Nomor pendek darurat (112, 110, 113) dibiarkan apa adanya.
 */
export function formatIndoPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length <= 5) return raw;
  const local = digits.startsWith('62') ? `0${digits.slice(2)}` : digits;
  if (local.length >= 10 && local.length <= 13) {
    return `${local.slice(0, 4)}-${local.slice(4, 8)}-${local.slice(8)}`;
  }
  return local;
}

export function formatDialHref(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length <= 5) return `tel:${digits}`;
  if (digits.startsWith('62')) return `tel:+${digits}`;
  return `tel:${digits}`;
}

export function triggerHaptic(pattern: number | number[] = 12): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Abaikan pada perangkat/browser yang tidak mendukung getar
  }
}
