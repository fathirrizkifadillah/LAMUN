import type { ReportRecord, ReportStatus, VillageConfig } from '../types/lamun';

const STORAGE_KEY_PREFIX = 'lamun_prototype_reports_v1_';
const REPORTER_PROFILE_KEY = 'lamun_reporter_profile_v1';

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
    // Ignore storage quota errors
  }
}

export function loadVillageReports(village: VillageConfig): ReportRecord[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${village.id}`);
    if (raw) {
      return JSON.parse(raw) as ReportRecord[];
    }
  } catch {
    // Fallback to initial seed
  }
  const seeded = createSeedReports(village);
  saveVillageReports(village.id, seeded);
  return seeded;
}

export function saveVillageReports(villageId: string, reports: ReportRecord[]): void {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${villageId}`, JSON.stringify(reports));
  } catch {
    // Ignore storage quota errors
  }
}

export function addVillageReport(villageId: string, report: ReportRecord): ReportRecord[] {
  const existing = getRawReports(villageId);
  const next = [report, ...existing];
  saveVillageReports(villageId, next);
  return next;
}

export function updateVillageReportStatus(
  villageId: string,
  reportId: string,
  status: ReportStatus
): ReportRecord[] {
  const existing = getRawReports(villageId);
  const next = existing.map((item) => (item.id === reportId ? { ...item, status } : item));
  saveVillageReports(villageId, next);
  return next;
}

function getRawReports(villageId: string): ReportRecord[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${villageId}`);
    return raw ? (JSON.parse(raw) as ReportRecord[]) : [];
  } catch {
    return [];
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
    ? 'Pelapor: Anonim (Jalur Privat)'
    : `Pelapor: ${report.reporterName || 'Warga'}${report.reporterPhone ? ` (${report.reporterPhone})` : ''}`;

  const lines = [
    `*[DARURAT ${village.appShortName} - ${village.villageName.toUpperCase()}]*`,
    `ID Laporan: ${report.id}`,
    `Kategori: ${report.categoryLabel}`,
    `Waktu: ${formatIndoTime(report.createdAt)}`,
    reporterLine,
    `Keterangan: ${report.description}`,
    `Lokasi GPS: ${mapsUrl}`,
    `Arsip Foto Drive: ${report.drivePath}/${report.photo.fileName}`,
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

function createSeedReports(village: VillageConfig): ReportRecord[] {
  const primaryCat = village.categories[0];
  const privateCat =
    village.categories.find((c) => c.privacy === 'private_restricted') ??
    village.categories[village.categories.length - 1];

  const now = Date.now();
  return [
    {
      id: `${village.appShortName}-261204-01`,
      villageId: village.id,
      createdAt: new Date(now - 38 * 60 * 1000).toISOString(),
      categoryId: primaryCat.id,
      categoryLabel: primaryCat.label,
      privacy: primaryCat.privacy,
      recipients: primaryCat.recipients,
      description: `Tebing tanah menutup separuh badan ${village.defaultCoords.landmark}, kendaraan roda empat belum bisa melintas.`,
      reporterName: 'Hendra Wijaya',
      reporterPhone: '0852-9104-3318',
      isAnonymous: false,
      location: {
        lat: village.defaultCoords.lat,
        lng: village.defaultCoords.lng,
        accuracyMeters: 14,
        source: 'gps',
        label: village.defaultCoords.landmark,
        capturedAt: new Date(now - 39 * 60 * 1000).toISOString(),
      },
      photo: {
        dataUrl: '',
        fileName: 'longsor-poros-km3.jpg',
        originalBytes: 3_420_000,
        compressedBytes: 184_320,
        width: 1280,
        height: 960,
        savingsPercent: 95,
      },
      drivePath: `${village.driveFolderPath}/${primaryCat.label.replace(/\s+/g, '_')}`,
      telegramTarget: village.telegramPublicGroup,
      status: 'Ditangani',
    },
    {
      id: `${village.appShortName}-261204-02`,
      villageId: village.id,
      createdAt: new Date(now - 145 * 60 * 1000).toISOString(),
      categoryId: privateCat.id,
      categoryLabel: privateCat.label,
      privacy: 'private_restricted',
      recipients: privateCat.recipients,
      description:
        'Laporan masuk jalur tertutup — hanya diteruskan ke Kepala Desa dan Bhabinkamtibmas.',
      reporterName: 'Pelapor Rahasia',
      reporterPhone: '-',
      isAnonymous: true,
      location: {
        lat: Number((village.defaultCoords.lat + 0.0041).toFixed(5)),
        lng: Number((village.defaultCoords.lng - 0.0032).toFixed(5)),
        accuracyMeters: 18,
        source: 'gps',
        label: 'RT 04 / RW 02 (Titik Terkunci)',
        capturedAt: new Date(now - 146 * 60 * 1000).toISOString(),
      },
      photo: {
        dataUrl: '',
        fileName: 'laporan-privat-02.jpg',
        originalBytes: 2_610_000,
        compressedBytes: 152_400,
        width: 1280,
        height: 960,
        savingsPercent: 94,
      },
      drivePath: `${village.driveFolderPath}/_PRIVAT_${privateCat.id.toUpperCase()}`,
      telegramTarget: village.telegramPrivateChannel,
      status: 'Menunggu',
    },
  ];
}
