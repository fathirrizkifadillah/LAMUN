import { API_ENDPOINT } from '../config/villages';
import type {
  CompressionStats,
  IncidentCategory,
  LocationFix,
  ReportRecord,
  VillageConfig,
} from '../types/lamun';
import { buildGoogleMapsUrl } from './reportStore';

export interface SubmitPayloadInput {
  village: VillageConfig;
  category: IncidentCategory;
  description: string;
  reporterName: string;
  reporterPhone: string;
  isAnonymous: boolean;
  location: LocationFix;
  photo: CompressionStats;
}

interface BackendResponse {
  ok: boolean;
  reportId?: string;
  drivePhotoUrl?: string;
  drivePath?: string;
  telegramSent?: boolean;
  waGatewaySent?: boolean;
  error?: string;
}

function generateLocalReportId(appShortName: string): string {
  const now = new Date();
  const yy = now.getFullYear().toString().slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const seq =
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0') +
    String(now.getSeconds()).padStart(2, '0');
  return `${appShortName}-${yy}${mm}${dd}-${seq}`;
}

/**
 * Mengirim laporan ke Google Apps Script Web App jika VITE_API_ENDPOINT sudah diisi.
 * Menggunakan text/plain agar terhindar dari CORS preflight pada Apps Script.
 * Jika VITE_API_ENDPOINT belum disetel, berjalan aman pada mode lokal di perangkat.
 */
export async function submitEmergencyReport(
  input: SubmitPayloadInput
): Promise<ReportRecord> {
  const { village, category, location, photo, isAnonymous } = input;
  const now = new Date();
  const yyyyMm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const isPrivate = category.privacy === 'private_restricted';
  const defaultDrivePath = isPrivate
    ? `${village.driveFolderPath}/${yyyyMm}/_PRIVAT_${category.id.toUpperCase()}`
    : `${village.driveFolderPath}/${yyyyMm}/${category.label.replace(/\s+/g, '_')}`;

  const cleanName = isAnonymous ? 'Anonim' : input.reporterName.trim() || 'Warga';
  const cleanPhone = isAnonymous ? '-' : input.reporterPhone.trim() || '-';
  const mapsUrl = buildGoogleMapsUrl(location.lat, location.lng);

  if (API_ENDPOINT) {
    const res = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        villageId: village.id,
        villageName: village.villageName,
        appShortName: village.appShortName,
        categoryId: category.id,
        categoryLabel: category.label,
        privacy: category.privacy,
        recipients: category.recipients,
        description: input.description.trim(),
        reporterName: cleanName,
        reporterPhone: cleanPhone,
        isAnonymous,
        lat: location.lat,
        lng: location.lng,
        accuracyMeters: location.accuracyMeters,
        mapsUrl,
        photoBase64: photo.dataUrl,
        photoFileName: photo.fileName,
        photoBytes: photo.compressedBytes,
      }),
    });

    if (!res.ok) {
      throw new Error(`Server merespons status ${res.status}. Coba kirim ulang atau pakai tombol WhatsApp.`);
    }

    const data = (await res.json()) as BackendResponse;
    if (!data.ok) {
      throw new Error(data.error || 'Gagal memproses laporan di server desa.');
    }

    return {
      id: data.reportId || generateLocalReportId(village.appShortName),
      villageId: village.id,
      createdAt: now.toISOString(),
      categoryId: category.id,
      categoryLabel: category.label,
      privacy: category.privacy,
      recipients: category.recipients,
      description: input.description.trim(),
      reporterName: cleanName,
      reporterPhone: cleanPhone,
      isAnonymous,
      location,
      photo,
      drivePath: data.drivePath || defaultDrivePath,
      drivePhotoUrl: data.drivePhotoUrl,
      telegramTarget: isPrivate
        ? village.telegramPrivateChannel
        : village.telegramPublicGroup,
      telegramSent: Boolean(data.telegramSent),
      waGatewaySent: Boolean(data.waGatewaySent),
      deliveryMode: 'live',
      status: 'Terkirim',
    };
  }

  // Fallback lokal ketika VITE_API_ENDPOINT belum dihubungkan ke Apps Script
  await new Promise((r) => setTimeout(r, 320));
  return {
    id: generateLocalReportId(village.appShortName),
    villageId: village.id,
    createdAt: now.toISOString(),
    categoryId: category.id,
    categoryLabel: category.label,
    privacy: category.privacy,
    recipients: category.recipients,
    description: input.description.trim(),
    reporterName: cleanName,
    reporterPhone: cleanPhone,
    isAnonymous,
    location,
    photo,
    drivePath: defaultDrivePath,
    telegramTarget: isPrivate
      ? village.telegramPrivateChannel
      : village.telegramPublicGroup,
    telegramSent: false,
    waGatewaySent: false,
    deliveryMode: 'local_preview',
    status: 'Terkirim',
  };
}
