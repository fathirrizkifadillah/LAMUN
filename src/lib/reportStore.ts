import type { ReportRecord, ReportStatus, VillageConfig } from '../types/lamun';

const STORAGE_KEY_PREFIX = 'lamun_reports_v2_';
const REPORTER_PROFILE_KEY = 'lamun_reporter_profile_v2';

export interface SavedReporterProfile {
  name: string;
  phone: string;
}

export function loadReporterProfile(): SavedReporterProfile {
  try {
    const raw = localStorage.getItem(REPORTER_PROFILE_KEY);
    if (!raw) return { name: '', phone: '' };
    return JSON.parse(raw) as SavedReporterProfile;
  } catch {
    return { name: '', phone: '' };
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
    return raw ? (JSON.parse(raw) as ReportRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveVillageReports(villageId: string, reports: ReportRecord[]): void {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${villageId}`, JSON.stringify(reports));
  } catch {
    // Ignore storage quota limits
  }
}

export function addVillageReport(villageId: string, report: ReportRecord): ReportRecord[] {
  const existing = loadVillageReports(villageId);
  const next = [report, ...existing].slice(0, 30);
  saveVillageReports(villageId, next);
  return next;
}

export function updateVillageReportStatus(
  villageId: string,
  reportId: string,
  status: ReportStatus
): ReportRecord[] {
  const existing = loadVillageReports(villageId);
  const next = existing.map((item) => (item.id === reportId ? { ...item, status } : item));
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

  const lines = [
    `*[DARURAT ${village.appShortName} · ${village.villageName.toUpperCase()}]*`,
    `ID: ${report.id}`,
    `Kategori: ${report.categoryLabel}`,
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
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
