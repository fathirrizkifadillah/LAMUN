export type RoutingPrivacy = 'public_alert' | 'private_restricted';

export type CategoryIconKey =
  | 'landslide'
  | 'flood'
  | 'fire'
  | 'wildlife'
  | 'crime'
  | 'domestic'
  | 'storm'
  | 'infrastructure';

export interface IncidentCategory {
  id: string;
  label: string;
  shortHint: string;
  icon: CategoryIconKey;
  privacy: RoutingPrivacy;
  recipients: string[];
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

export type ReportStatus = 'Terkirim' | 'Ditangani' | 'Selesai';
export type DeliveryMode = 'live' | 'local_preview';

export interface ReportRecord {
  id: string;
  villageId: string;
  createdAt: string;
  categoryId: string;
  categoryLabel: string;
  privacy: RoutingPrivacy;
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
}
