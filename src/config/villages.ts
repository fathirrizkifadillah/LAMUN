import type { VillageConfig } from '../types/lamun';

/**
 * Konfigurasi multi-desa dalam 1 repositori (branch main).
 * Pilih desa produksi via env: VITE_VILLAGE_ID=muncang atau VITE_VILLAGE_ID=sukamaju
 */
export const VILLAGES: Record<string, VillageConfig> = {
  muncang: {
    id: 'muncang',
    appShortName: 'LAMUN',
    appFullName: 'Lapor Muncang',
    villageName: 'Desa Muncang',
    districtInfo: 'Kec. Muncang, Kab. Lebak',
    defaultCoords: {
      lat: -6.54892,
      lng: 106.30841,
      landmark: 'Jalan Poros Desa Muncang',
    },
    driveFolderPath: '/LAMUN_ARSIP',
    sheetName: 'Log_Siaga_Desa_Muncang',
    telegramPublicGroup: 'Grup Siaga Desa Muncang',
    telegramPrivateChannel: 'Jalur Privat Kades & Bhabinkamtibmas',
    fallbackWhatsappNumber:
      (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '6281234567890',
    fallbackWhatsappLabel: 'WhatsApp Piket Desa Muncang',
    officialWebsiteUrl:
      (import.meta.env.VITE_OFFICIAL_WEB_URL as string | undefined) || undefined,
    categories: [
      {
        id: 'longsor',
        label: 'Tanah Longsor',
        shortHint: 'Tebing runtuh, akses tertutup',
        icon: 'landslide',
        privacy: 'public_alert',
        recipients: ['Perangkat Desa', 'BPBD / Relawan', 'Polsek Muncang'],
        quickTags: ['Jalan tertutup total', 'Mengancam rumah', 'Tiang listrik miring'],
      },
      {
        id: 'banjir',
        label: 'Banjir / Luapan',
        shortHint: 'Sungai meluap, genangan tinggi',
        icon: 'flood',
        privacy: 'public_alert',
        recipients: ['Perangkat Desa', 'BPBD / Relawan', 'Posko Siaga'],
        quickTags: ['Air masuk rumah', 'Jembatan terputus', 'Butuh evakuasi'],
      },
      {
        id: 'kebakaran',
        label: 'Kebakaran',
        shortHint: 'Rumah, lahan, atau korsleting',
        icon: 'fire',
        privacy: 'public_alert',
        recipients: ['Damkar Wilayah', 'Perangkat Desa', 'Polsek Muncang'],
        quickTags: ['Api membesar cepat', 'Dekat pemukiman', 'Butuh Damkar'],
      },
      {
        id: 'hewan_buas',
        label: 'Hewan Buas',
        shortHint: 'Ular berbisa, babi hutan, dll.',
        icon: 'wildlife',
        privacy: 'public_alert',
        recipients: ['Damkar Rescue', 'Perangkat Desa', 'Babinsa'],
        quickTags: ['Masuk pekarangan', 'Membahayakan warga', 'Butuh evakuasi'],
      },
      {
        id: 'kriminal',
        label: 'Tindak Kriminal',
        shortHint: 'Pencurian, ancaman, perkelahian',
        icon: 'crime',
        privacy: 'private_restricted',
        recipients: ['Kepala Desa', 'Bhabinkamtibmas / Polsek'],
        quickTags: ['Sedang berlangsung', 'Pelaku masih sekitar', 'Butuh patroli'],
      },
      {
        id: 'kdrt',
        label: 'Kekerasan / KDRT',
        shortHint: 'Rahasia, identitas terlindungi',
        icon: 'domestic',
        privacy: 'private_restricted',
        recipients: ['Kepala Desa', 'Bhabinkamtibmas', 'Satgas Perlindungan'],
        quickTags: ['Butuh perlindungan', 'Ada luka fisik', 'Hubungi secara rahasia'],
      },
    ],
  },
  sukamaju: {
    id: 'sukamaju',
    appShortName: 'LASU',
    appFullName: 'Lapor Sukamaju',
    villageName: 'Desa Sukamaju',
    districtInfo: 'Desa Mitra KKN',
    defaultCoords: {
      lat: -6.47318,
      lng: 106.26594,
      landmark: 'Dusun Sukamaju Tengah',
    },
    driveFolderPath: '/LASU_ARSIP',
    sheetName: 'Log_Siaga_Desa_Sukamaju',
    telegramPublicGroup: 'Grup Siaga Desa Sukamaju',
    telegramPrivateChannel: 'Jalur Privat Kades & Bhabinkamtibmas',
    fallbackWhatsappNumber:
      (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '6281398765432',
    fallbackWhatsappLabel: 'WhatsApp Siaga Desa Sukamaju',
    officialWebsiteUrl:
      (import.meta.env.VITE_OFFICIAL_WEB_URL as string | undefined) || undefined,
    categories: [
      {
        id: 'angin',
        label: 'Puting Beliung',
        shortHint: 'Pohon tumbang, atap rusak',
        icon: 'storm',
        privacy: 'public_alert',
        recipients: ['Perangkat Desa', 'Relawan Desa', 'PLN / BPBD'],
        quickTags: ['Pohon menimpa kabel', 'Atap rumah rusak', 'Jalan terhambat'],
      },
      {
        id: 'banjir',
        label: 'Banjir / Tanggul',
        shortHint: 'Luapan irigasi, tanggul jebol',
        icon: 'flood',
        privacy: 'public_alert',
        recipients: ['Perangkat Desa', 'BPBD', 'Karang Taruna'],
        quickTags: ['Tanggul jebol', 'Rumah terendam', 'Butuh karung pasir'],
      },
      {
        id: 'kebakaran',
        label: 'Kebakaran',
        shortHint: 'Titik api rumah atau lahan',
        icon: 'fire',
        privacy: 'public_alert',
        recipients: ['Damkar Wilayah', 'Perangkat Desa', 'Babinsa'],
        quickTags: ['Api mendekati rumah', 'Asap tebal', 'Sumber air jauh'],
      },
      {
        id: 'infrastruktur',
        label: 'Akses Putus',
        shortHint: 'Jalan ambles, jembatan rusak',
        icon: 'infrastructure',
        privacy: 'public_alert',
        recipients: ['Perangkat Desa', 'PU / Kecamatan'],
        quickTags: ['Jembatan rusak', 'Gorong-gorong ambles', 'Tidak bisa lewat'],
      },
      {
        id: 'kriminal',
        label: 'Keamanan',
        shortHint: 'Pencurian atau gangguan warga',
        icon: 'crime',
        privacy: 'private_restricted',
        recipients: ['Kepala Desa', 'Bhabinkamtibmas'],
        quickTags: ['Baru saja terjadi', 'Butuh cek pos ronda'],
      },
      {
        id: 'kdrt',
        label: 'Kekerasan / KDRT',
        shortHint: 'Rahasia, hanya pihak berwenang',
        icon: 'domestic',
        privacy: 'private_restricted',
        recipients: ['Kepala Desa', 'Bhabinkamtibmas'],
        quickTags: ['Butuh pendampingan', 'Harap dirahasiakan'],
      },
    ],
  },
};

export const DEFAULT_VILLAGE_ID =
  (import.meta.env.VITE_VILLAGE_ID as string | undefined) || 'muncang';

export const API_ENDPOINT =
  (import.meta.env.VITE_API_ENDPOINT as string | undefined)?.trim() || '';
