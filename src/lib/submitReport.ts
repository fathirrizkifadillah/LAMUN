import { API_ENDPOINT } from '../config/villages';
import type {
  CompressionStats,
  IncidentCategory,
  LocationFix,
  ReportRecord,
  ReportStatus,
  StatusLookupResult,
  VillageConfig,
} from '../types/lamun';
import { buildGoogleMapsUrl } from './reportStore';

export interface SubmitPayloadInput {
  village: VillageConfig;
  category: IncidentCategory;
  hamlet: string;
  recipientIds: string[];
  recipients: string[];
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

interface BackendStatusResponse {
  ok: boolean;
  service?: string;
  found?: boolean;
  reportId?: string;
  mode?: string;
  category?: string;
  status?: ReportStatus;
  note?: string;
  createdAt?: string;
  error?: string;
}

const POST_TIMEOUT_MS = 25_000;
const GET_TIMEOUT_MS = 12_000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function isNetworkOrTimeoutError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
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

function buildTargetLabel(village: VillageConfig, category: IncidentCategory): string {
  if (category.privacy === 'private_restricted') {
    return village.telegramPrivateChannel;
  }
  if (category.mode === 'aduan') {
    return `Arsip Aduan ${village.villageName}`;
  }
  return village.telegramPublicGroup;
}

/**
 * Mengirim laporan ke Google Apps Script Web App.
 * Jika perangkat sedang offline atau koneksi putus total, laporan disimpan ke antrean offline
 * agar bisa dikirim ulang begitu sinyal kembali tanpa perlu memotret ulang.
 */
export async function submitEmergencyReport(
  input: SubmitPayloadInput
): Promise<ReportRecord> {
  const { village, category, hamlet, recipientIds, recipients, location, photo, isAnonymous } = input;
  const now = new Date();
  const yyyyMm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const isPrivate = category.privacy === 'private_restricted';
  const defaultDrivePath = isPrivate
    ? `${village.driveFolderPath}/${yyyyMm}/_PRIVAT_${category.id.toUpperCase()}`
    : category.mode === 'aduan'
    ? `${village.driveFolderPath}/${yyyyMm}/Aduan_${category.label.replace(/\s+/g, '_')}`
    : `${village.driveFolderPath}/${yyyyMm}/${category.label.replace(/\s+/g, '_')}`;

  const cleanName = isAnonymous ? 'Anonim' : input.reporterName.trim() || 'Warga';
  const cleanPhone = isAnonymous ? '-' : input.reporterPhone.trim() || '-';
  const mapsUrl = buildGoogleMapsUrl(location.lat, location.lng);
  const targetLabel = buildTargetLabel(village, category);

  const baseRecord: ReportRecord = {
    id: generateLocalReportId(village.appShortName),
    villageId: village.id,
    mode: category.mode,
    createdAt: now.toISOString(),
    categoryId: category.id,
    categoryLabel: category.label,
    privacy: category.privacy,
    hamlet,
    recipientIds,
    recipients,
    description: input.description.trim(),
    reporterName: cleanName,
    reporterPhone: cleanPhone,
    isAnonymous,
    location,
    photo,
    drivePath: defaultDrivePath,
    telegramTarget: targetLabel,
    telegramSent: false,
    waGatewaySent: false,
    deliveryMode: 'local_preview',
    status: 'Terkirim',
  };

  if (!API_ENDPOINT) {
    await new Promise((r) => setTimeout(r, 280));
    return baseRecord;
  }

  // Jika sedang offline total (blank spot), simpan dulu sebagai antrean offline
  if (!navigator.onLine) {
    return {
      ...baseRecord,
      deliveryMode: 'queued_offline',
      status: 'Tertunda (Offline)',
    };
  }

  try {
    return await postRecordToBackend(baseRecord, village, mapsUrl);
  } catch (err) {
    // Jika gagal jaringan atau timeout di sinyal lemah, simpan ke antrean offline agar tidak hilang
    if (isNetworkOrTimeoutError(err)) {
      return {
        ...baseRecord,
        deliveryMode: 'queued_offline',
        status: 'Tertunda (Offline)',
      };
    }
    throw err;
  }
}

export async function retryQueuedReport(
  village: VillageConfig,
  queued: ReportRecord
): Promise<ReportRecord> {
  if (!API_ENDPOINT) {
    return {
      ...queued,
      deliveryMode: 'local_preview',
      status: 'Terkirim',
    };
  }
  const mapsUrl = buildGoogleMapsUrl(queued.location.lat, queued.location.lng);
  return postRecordToBackend(queued, village, mapsUrl);
}

async function postRecordToBackend(
  record: ReportRecord,
  village: VillageConfig,
  mapsUrl: string
): Promise<ReportRecord> {
  const res = await fetchWithTimeout(
    API_ENDPOINT,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        villageId: village.id,
        villageName: village.villageName,
        appShortName: village.appShortName,
        mode: record.mode,
        hamlet: record.hamlet,
        categoryId: record.categoryId,
        categoryLabel: record.categoryLabel,
        privacy: record.privacy,
        recipientIds: record.recipientIds || [],
        recipients: record.recipients,
        description: record.description,
        reporterName: record.reporterName,
        reporterPhone: record.reporterPhone,
        isAnonymous: record.isAnonymous,
        lat: record.location.lat,
        lng: record.location.lng,
        accuracyMeters: record.location.accuracyMeters,
        mapsUrl,
        photoBase64: record.photo.dataUrl,
        photoFileName: record.photo.fileName,
        photoBytes: record.photo.compressedBytes,
      }),
    },
    POST_TIMEOUT_MS
  );

  if (!res.ok) {
    throw new Error(
      `Server merespons status ${res.status}. Coba kirim ulang atau teruskan lewat WhatsApp.`
    );
  }

  const data = (await res.json()) as BackendResponse;
  if (!data.ok) {
    throw new Error(data.error || 'Server desa belum dapat memproses laporan ini.');
  }

  return {
    ...record,
    id: data.reportId || record.id,
    drivePath: data.drivePath || record.drivePath,
    drivePhotoUrl: data.drivePhotoUrl,
    telegramSent: Boolean(data.telegramSent),
    waGatewaySent: Boolean(data.waGatewaySent),
    deliveryMode: 'live',
    status: 'Menunggu',
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Mengambil status penanganan terbaru dari Google Sheets berdasarkan ID Laporan.
 * Hanya mengembalikan status dan catatan petugas (tanpa membocorkan data pelapor).
 */
export async function lookupReportStatus(reportId: string): Promise<StatusLookupResult> {
  const cleanId = reportId.trim().toUpperCase();
  if (!cleanId) {
    return { found: false, reportId: '' };
  }

  if (!API_ENDPOINT) {
    return {
      found: false,
      reportId: cleanId,
      note: 'Pelacakan status langsung aktif saat backend Google Apps Script terhubung.',
    };
  }

  const url = `${API_ENDPOINT}?id=${encodeURIComponent(cleanId)}`;
  let res: Response;
  try {
    res = await fetchWithTimeout(url, { method: 'GET' }, GET_TIMEOUT_MS);
  } catch (err) {
    if (isNetworkOrTimeoutError(err)) {
      throw new Error('Koneksi lambat atau terputus. Coba periksa kembali sebentar lagi.');
    }
    throw err;
  }
  if (!res.ok) {
    throw new Error('Tidak dapat menghubungi server status saat ini.');
  }

  const data = (await res.json()) as BackendStatusResponse;
  if (typeof data.found !== 'boolean') {
    return {
      found: false,
      reportId: cleanId,
      note: 'Backend Google Apps Script masih versi lama (v1). Perbarui Kode.gs ke v2 agar pelacakan status aktif.',
    };
  }
  if (!data.ok || !data.found) {
    return { found: false, reportId: cleanId };
  }

  return {
    found: true,
    reportId: data.reportId || cleanId,
    mode: data.mode,
    category: data.category,
    status: data.status || 'Menunggu',
    note: data.note || '',
    createdAt: data.createdAt,
  };
}
