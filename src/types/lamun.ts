export type ReportMode = 'umum' | 'privat';
export type RoutingPrivacy = 'public_alert' | 'private_restricted';
export type CategoryGroup = 'mendesak' | 'lingkungan' | 'privat';

export type CategoryIconKey =
  | 'landslide'
  | 'flood'
  | 'fire'
  | 'wildlife'
  | 'crime'
  | 'domestic'
  | 'social'
  | 'storm'
  | 'infrastructure'
  | 'lightbulb'
  | 'drainage'
  | 'building'
  | 'custom';

export interface AgencyOption {
  id: string;
  label: string;
  allowInPublic: boolean;
  allowInPrivate: boolean;
}

export interface EmergencyContact {
  label: string;
  phone: string;
  note: string;
}

export interface IncidentCategory {
  id: string;
  mode: ReportMode;
  group?: CategoryGroup;
  isUrgent?: boolean;
  label: string;
  shortHint: string;
  icon: CategoryIconKey;
  privacy: RoutingPrivacy;
  isCustom?: boolean;
  defaultAgencyIds: string[];
  quickTags: string[];
}

export interface VillageConfig {
  id: string;
  appShortName: string;
  appFullName: string;
  villageName: string;
  districtInfo: string;
  defaultCoords: {
    lat: number;
    lng: number;
    landmark: string;
  };
  hamlets: string[];
  agencies: AgencyOption[];
  emergencyContacts: EmergencyContact[];
  driveFolderPath: string;
  sheetName: string;
  telegramPublicGroup: string;
  telegramPrivateChannel: string;
  fallbackWhatsappNumber: string;
  fallbackWhatsappLabel: string;
  officialWebsiteUrl?: string;
  categories: IncidentCategory[];
}

export interface CompressionStats {
  dataUrl: string;
  fileName: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  savingsPercent: number;
}

export interface LocationFix {
  lat: number;
  lng: number;
  accuracyMeters: number;
  source: 'gps' | 'manual_village';
  label: string;
  capturedAt: string;
}

export type ReportStatus =
  | 'Menunggu'
  | 'Terkirim'
  | 'Ditangani'
  | 'Selesai'
  | 'Tidak Valid'
  | 'Tertunda (Offline)';
export type DeliveryMode = 'live' | 'local_preview' | 'queued_offline';

export interface ReportRecord {
  id: string;
  villageId: string;
  mode: ReportMode;
  isUrgent?: boolean;
  createdAt: string;
  categoryId: string;
  categoryLabel: string;
  privacy: RoutingPrivacy;
  hamlet: string;
  recipientIds?: string[];
  recipients: string[];
  description: string;
  reporterName: string;
  reporterPhone: string;
  isAnonymous: boolean;
  location: LocationFix;
  photo: CompressionStats;
  drivePath: string;
  drivePhotoUrl?: string;
  telegramTarget: string;
  telegramSent: boolean;
  waGatewaySent: boolean;
  deliveryMode: DeliveryMode;
  status: ReportStatus;
  officerNote?: string;
  lastSyncedAt?: string;
}

export interface StatusLookupResult {
  found: boolean;
  reportId: string;
  mode?: string;
  category?: string;
  status?: ReportStatus;
  note?: string;
  createdAt?: string;
}
