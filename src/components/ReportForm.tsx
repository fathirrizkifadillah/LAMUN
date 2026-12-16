import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Check,
  Crosshair,
  Image as ImageIcon,
  LockSimple,
  MapPin,
  PaperPlaneTilt,
  Trash,
  Warning,
} from '@phosphor-icons/react';
import {
  compressImageFile,
  createDiagnosticTestPhoto,
  formatBytes,
} from '../lib/compressImage';
import {
  buildGoogleMapsUrl,
  loadReporterProfile,
  saveReporterProfile,
} from '../lib/reportStore';
import { submitEmergencyReport } from '../lib/submitReport';
import type {
  CompressionStats,
  IncidentCategory,
  LocationFix,
  ReportMode,
  ReportRecord,
  VillageConfig,
} from '../types/lamun';
import { CategoryIcon } from './CategoryIcon';

interface ReportFormProps {
  village: VillageConfig;
  operatorMode: boolean;
  onSubmitted: (report: ReportRecord) => void;
}

export function ReportForm({ village, operatorMode, onSubmitted }: ReportFormProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<ReportMode>('darurat');
  const modeCategories = useMemo(
    () => village.categories.filter((c) => c.mode === mode),
    [village.categories, mode]
  );

  const [selectedCategory, setSelectedCategory] = useState<IncidentCategory>(
    () => village.categories.find((c) => c.mode === 'darurat') ?? village.categories[0]
  );
  const [customTitle, setCustomTitle] = useState('');
  const [customPrivate, setCustomPrivate] = useState(false);
  const [selectedAgencyIds, setSelectedAgencyIds] = useState<string[]>(
    () => selectedCategory.defaultAgencyIds
  );

  const [hamlet, setHamlet] = useState<string>(() => {
    const saved = loadReporterProfile().hamlet;
    if (saved && village.hamlets.includes(saved)) return saved;
    return village.hamlets[0] ?? 'Tidak tahu / Pendatang';
  });

  const [photo, setPhoto] = useState<CompressionStats | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [location, setLocation] = useState<LocationFix | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const gpsReqIdRef = useRef(0);

  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState(() => loadReporterProfile().name);
  const [reporterPhone, setReporterPhone] = useState(() => loadReporterProfile().phone);
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const requestGps = useCallback(() => {
    const reqId = ++gpsReqIdRef.current;
    setLocationLoading(true);
    setLocationError(null);

    if (!('geolocation' in navigator)) {
      setLocationLoading(false);
      setLocationError('Perangkat ini tidak mendukung GPS otomatis.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (gpsReqIdRef.current !== reqId) return;
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          source: 'gps',
          label: `GPS otomatis (±${Math.round(pos.coords.accuracy)} m)`,
          capturedAt: new Date().toISOString(),
        });
        setLocationLoading(false);
      },
      () => {
        if (gpsReqIdRef.current !== reqId) return;
        setLocationLoading(false);
        setLocationError('Izin lokasi ditolak atau GPS belum aktif.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  }, []);

  // Reset saat desa berubah + otomatis kunci GPS
  useEffect(() => {
    const firstDarurat =
      village.categories.find((c) => c.mode === 'darurat') ?? village.categories[0];
    setMode('darurat');
    setSelectedCategory(firstDarurat);
    setCustomTitle('');
    setCustomPrivate(false);
    setSelectedAgencyIds(firstDarurat.defaultAgencyIds);
    const savedHamlet = loadReporterProfile().hamlet;
    setHamlet(
      savedHamlet && village.hamlets.includes(savedHamlet)
        ? savedHamlet
        : village.hamlets[0] ?? 'Tidak tahu / Pendatang'
    );
    setIsAnonymous(firstDarurat.privacy === 'private_restricted');
    setLocation(null);
    setFormError(null);
    requestGps();
  }, [village, requestGps]);

  const handleChangeMode = (nextMode: ReportMode) => {
    setMode(nextMode);
    const first = village.categories.find((c) => c.mode === nextMode) ?? village.categories[0];
    setSelectedCategory(first);
    setCustomTitle('');
    setCustomPrivate(false);
    setSelectedAgencyIds(first.defaultAgencyIds);
    setIsAnonymous(first.privacy === 'private_restricted');
    setFormError(null);
  };

  const handleSelectCategory = (cat: IncidentCategory) => {
    setSelectedCategory(cat);
    if (!cat.isCustom) {
      setCustomTitle('');
      setCustomPrivate(false);
    }
    setSelectedAgencyIds(cat.defaultAgencyIds);
    setIsAnonymous(cat.privacy === 'private_restricted');
    setFormError(null);
  };

  const handleToggleCustomPrivate = () => {
    const next = !customPrivate;
    setCustomPrivate(next);
    if (next) {
      setSelectedAgencyIds(['kades_privat', 'polsek']);
      setIsAnonymous(true);
    } else {
      setSelectedAgencyIds(selectedCategory.defaultAgencyIds);
      setIsAnonymous(false);
    }
  };

  const isPrivate =
    selectedCategory.privacy === 'private_restricted' ||
    (Boolean(selectedCategory.isCustom) && customPrivate);

  const availableAgencies = useMemo(
    () =>
      village.agencies.filter((agency) =>
        isPrivate ? agency.allowInPrivate : agency.allowInPublic
      ),
    [village.agencies, isPrivate]
  );

  const toggleAgency = (agencyId: string) => {
    setSelectedAgencyIds((prev) => {
      if (prev.includes(agencyId)) {
        // Minimal 1 tujuan harus tetap dipilih
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== agencyId);
      }
      return [...prev, agencyId];
    });
    setFormError(null);
  };

  const resolvedRecipientLabels = useMemo(() => {
    return availableAgencies
      .filter((a) => selectedAgencyIds.includes(a.id))
      .map((a) => a.label);
  }, [availableAgencies, selectedAgencyIds]);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoLoading(true);
    setPhotoError(null);
    setFormError(null);
    try {
      const compressed = await compressImageFile(file);
      setPhoto(compressed);
      if (!location && !locationLoading) {
        requestGps();
      }
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Foto gagal diproses. Coba ambil ulang.'
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleDiagnosticPhoto = async () => {
    setPhotoLoading(true);
    setPhotoError(null);
    setFormError(null);
    try {
      const testImg = await createDiagnosticTestPhoto(
        village.villageName,
        selectedCategory.label
      );
      setPhoto(testImg);
    } catch {
      setPhotoError('Gagal membuat lampiran uji.');
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleLockGps = () => {
    setFormError(null);
    requestGps();
  };

  const handleManualVillagePoint = () => {
    gpsReqIdRef.current += 1;
    setLocationLoading(false);
    const offsetLat = (Math.random() - 0.5) * 0.0018;
    const offsetLng = (Math.random() - 0.5) * 0.0018;
    setLocation({
      lat: Number((village.defaultCoords.lat + offsetLat).toFixed(6)),
      lng: Number((village.defaultCoords.lng + offsetLng).toFixed(6)),
      accuracyMeters: 25,
      source: 'manual_village',
      label: village.defaultCoords.landmark,
      capturedAt: new Date().toISOString(),
    });
    setLocationError(null);
    setFormError(null);
  };

  const appendQuickTag = (tag: string) => {
    setDescription((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return tag;
      if (trimmed.toLowerCase().includes(tag.toLowerCase())) return prev;
      return `${trimmed}. ${tag}`;
    });
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!photo) {
      setFormError('Lampirkan foto kondisi lapangan terlebih dahulu.');
      return;
    }
    if (!location) {
      setFormError('Koordinat lokasi belum terkunci. Tekan Coba Lagi atau Titik Desa.');
      return;
    }
    if (selectedCategory.isCustom && customTitle.trim().length < 3) {
      setFormError('Tulis jenis kejadian atau aduan yang ingin dilaporkan.');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Tulis keterangan singkat supaya petugas tahu situasinya.');
      return;
    }

    setSubmitting(true);
    try {
      if (!isAnonymous) {
        saveReporterProfile({
          name: reporterName.trim(),
          phone: reporterPhone.trim(),
          hamlet,
        });
      }

      const effectiveCategory: IncidentCategory = selectedCategory.isCustom
        ? {
            ...selectedCategory,
            label: customTitle.trim(),
            privacy: isPrivate ? 'private_restricted' : 'public_alert',
          }
        : selectedCategory;

      const resolvedRecipientIds = availableAgencies
        .filter((a) => selectedAgencyIds.includes(a.id))
        .map((a) => a.id);

      const record = await submitEmergencyReport({
        village,
        category: effectiveCategory,
        hamlet,
        recipientIds:
          resolvedRecipientIds.length > 0
            ? resolvedRecipientIds
            : isPrivate
            ? ['kades_privat']
            : ['desa'],
        recipients:
          resolvedRecipientLabels.length > 0
            ? resolvedRecipientLabels
            : ['Pemerintah Desa'],
        description,
        reporterName,
        reporterPhone,
        isAnonymous,
        location,
        photo,
      });

      onSubmitted(record);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Laporan belum terkirim. Coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="view-reveal pb-28 lg:pb-12">
      {/* Hidden native camera & gallery inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFilePicked}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="hidden"
      />

      {/* MODE SWITCHER: DARURAT vs ADUAN WARGA */}
      <div
        role="tablist"
        aria-label="Jenis pelaporan"
        className="mb-4 grid grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6] rounded-md overflow-hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'darurat'}
          onClick={() => handleChangeMode('darurat')}
          className={`pressable cursor-pointer min-h-[46px] px-3 py-2 text-xs font-bold flex items-center justify-center gap-2 ${
            mode === 'darurat'
              ? 'bg-[#B91C1C] text-white'
              : 'bg-white text-[#5C5B57] hover:text-[#111111]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              mode === 'darurat' ? 'bg-white' : 'bg-[#B91C1C]'
            }`}
          />
          Lapor Darurat
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'aduan'}
          onClick={() => handleChangeMode('aduan')}
          className={`pressable cursor-pointer min-h-[46px] px-3 py-2 text-xs font-bold flex items-center justify-center gap-2 ${
            mode === 'aduan'
              ? 'bg-[#111111] text-white'
              : 'bg-white text-[#5C5B57] hover:text-[#111111]'
          }`}
        >
          Aduan Warga
        </button>
      </div>

      {/* BLOCK 1: INTEGRATED CAMERA VIEWFINDER + FUSED AUTO-GPS STRIP */}
      <section aria-label="Foto dan titik lokasi" className="border border-[#DFDDD6] rounded-md bg-white overflow-hidden">
        {photoLoading ? (
          <div className="h-48 bg-[#EFEEE9] flex flex-col items-center justify-center gap-2 px-4">
            <div className="h-2.5 w-36 rounded bg-[#DFDDD6] animate-pulse" />
            <div className="h-2 w-24 rounded bg-[#DFDDD6] animate-pulse" />
          </div>
        ) : photo ? (
          <div className="relative bg-[#111111]">
            <img
              src={photo.dataUrl}
              alt={`Foto ${selectedCategory.label}`}
              className="w-full h-52 object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-[#111111]/85 px-3 py-2 flex items-center justify-between gap-2 text-white">
              <div className="font-mono-tabular text-[11px] flex items-center gap-2">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Check size={13} weight="bold" />
                  {formatBytes(photo.compressedBytes)}
                </span>
                <span className="text-neutral-400">
                  (dari {formatBytes(photo.originalBytes)})
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="pressable cursor-pointer px-2 py-1 rounded text-[11px] font-semibold bg-white/15 hover:bg-white/25 min-h-[32px]"
                >
                  Ulangi
                </button>
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  aria-label="Hapus foto"
                  className="pressable cursor-pointer p-1.5 rounded bg-white/15 hover:bg-white/25 min-h-[32px] min-w-[32px] flex items-center justify-center"
                >
                  <Trash size={14} weight="bold" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-white">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="pressable cursor-pointer w-full min-h-[116px] rounded-md border border-dashed border-[#C5C2B8] bg-[#F7F6F3] hover:bg-[#EFEEE9] hover:border-[#111111] px-4 py-4 flex flex-col items-center justify-center gap-2 text-center"
            >
              <span className="w-10 h-10 rounded-md bg-[#111111] text-white flex items-center justify-center">
                <Camera size={20} weight="bold" />
              </span>
              <div>
                <div className="text-sm font-bold tracking-tight text-[#111111]">
                  {mode === 'darurat' ? 'Potret Kondisi Lapangan' : 'Foto Bagian yang Dilaporkan'}
                </div>
                <div className="text-xs text-[#5C5B57] mt-0.5">
                  Ukuran foto diperkecil otomatis agar tetap terkirim di sinyal lemah
                </div>
              </div>
            </button>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="pressable cursor-pointer min-h-[40px] px-3 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-semibold text-[#111111] inline-flex items-center gap-1.5"
              >
                <ImageIcon size={15} weight="bold" />
                Pilih dari Galeri
              </button>

              {operatorMode ? (
                <button
                  type="button"
                  onClick={handleDiagnosticPhoto}
                  className="pressable cursor-pointer min-h-[40px] px-3 rounded-md bg-[#EFEEE9] hover:bg-[#DFDDD6] text-xs font-mono-tabular font-semibold text-[#111111]"
                >
                  + Lampiran Uji
                </button>
              ) : (
                <span className="font-mono-tabular text-[11px] text-[#5C5B57]">
                  Kompres &lt; 250 KB
                </span>
              )}
            </div>
          </div>
        )}

        {photoError ? (
          <div className="px-4 py-2 border-t border-[#DFDDD6] bg-[#FEF2F2] text-xs font-medium text-[#B91C1C] flex items-center gap-1.5">
            <Warning size={15} weight="bold" className="shrink-0" />
            <span>{photoError}</span>
          </div>
        ) : null}

        {/* Fused Auto-GPS Bar */}
        <div className="border-t border-[#DFDDD6] bg-[#F7F6F3] px-4 py-3">
          {locationLoading ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <div className="flex items-center gap-2 min-w-0">
                <Crosshair size={16} weight="bold" className="text-[#111111] shrink-0 animate-pulse" />
                <span className="text-xs font-medium text-[#5C5B57] truncate">
                  Mengambil koordinat GPS otomatis...
                </span>
              </div>
              {operatorMode ? (
                <button
                  type="button"
                  onClick={handleManualVillagePoint}
                  className="pressable cursor-pointer shrink-0 text-[11px] font-semibold text-[#111111] underline underline-offset-2 min-h-[32px]"
                >
                  Titik {village.villageName}
                </button>
              ) : null}
            </div>
          ) : location ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex items-start gap-2">
                <MapPin size={17} weight="bold" className="text-[#111111] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-mono-tabular text-xs font-semibold text-[#111111] truncate">
                    {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                  </div>
                  <div className="text-[11px] text-[#5C5B57] flex items-center gap-2 mt-0.5">
                    <span className="truncate">{location.label}</span>
                    <a
                      href={buildGoogleMapsUrl(location.lat, location.lng)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-[#111111] underline underline-offset-2 shrink-0"
                    >
                      Peta
                      <ArrowUpRight size={11} weight="bold" />
                    </a>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLockGps}
                className="pressable cursor-pointer shrink-0 min-h-[36px] px-2.5 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-semibold text-[#111111]"
              >
                Perbarui
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#B91C1C]">
                  <Warning size={15} weight="bold" className="shrink-0" />
                  <span>{locationError || 'GPS belum berhasil terkunci.'}</span>
                </div>
                <button
                  type="button"
                  onClick={handleLockGps}
                  className="pressable cursor-pointer min-h-[36px] px-3 rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-semibold shrink-0"
                >
                  Coba Lagi
                </button>
              </div>

              <div className="pt-2 border-t border-[#DFDDD6] flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#5C5B57]">
                  Aktifkan izin lokasi di HP atau pakai patokan wilayah:
                </span>
                <button
                  type="button"
                  onClick={handleManualVillagePoint}
                  className="pressable cursor-pointer shrink-0 font-semibold text-[#111111] underline underline-offset-2 min-h-[32px]"
                >
                  Titik {village.villageName}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* BLOCK 2: HAIRLINE 2-COLUMN CATEGORY MATRIX */}
      <section aria-labelledby="cat-heading" className="mt-6 space-y-2.5">
        <div className="flex items-baseline justify-between">
          <h2 id="cat-heading" className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
            {mode === 'darurat' ? 'Jenis Kejadian Darurat' : 'Kategori Aduan Warga'}
          </h2>
          <span className="font-mono-tabular text-[11px] text-[#5C5B57]">
            {mode === 'aduan' ? 'Non-Darurat' : isPrivate ? 'Jalur Tertutup' : 'Prioritas Cepat'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6] rounded-md overflow-hidden">
          {modeCategories.map((cat) => {
            const active = selectedCategory.id === cat.id;
            const catPrivate =
              cat.privacy === 'private_restricted' || (Boolean(cat.isCustom) && customPrivate);

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`pressable cursor-pointer text-left p-3.5 min-h-[76px] flex flex-col justify-between ${
                  cat.isCustom ? 'col-span-2' : ''
                } ${
                  active
                    ? catPrivate
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-[#111111] text-white'
                    : 'bg-white text-[#111111] hover:bg-[#F7F6F3]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <CategoryIcon
                    name={cat.icon}
                    size={19}
                    className={active ? 'text-white' : 'text-[#111111]'}
                  />
                  {catPrivate ? (
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-mono-tabular font-semibold uppercase tracking-wide ${
                        active ? 'text-white/90' : 'text-[#B91C1C]'
                      }`}
                    >
                      <LockSimple size={11} weight="bold" />
                      Privat
                    </span>
                  ) : null}
                </div>

                <div className="mt-2.5">
                  <div className="text-[13px] font-bold leading-snug">{cat.label}</div>
                  <div
                    className={`text-[11px] leading-snug mt-0.5 ${
                      active ? 'text-white/75' : 'text-[#5C5B57]'
                    }`}
                  >
                    {cat.shortHint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Category Input when "Lainnya (Tulis Sendiri)" is selected */}
        {selectedCategory.isCustom ? (
          <div className="pt-2 space-y-2.5">
            <div className="space-y-1">
              <label
                htmlFor="custom-category-title"
                className="block text-xs font-semibold text-[#111111]"
              >
                {mode === 'darurat'
                  ? 'Tulis Jenis Kejadian Darurat'
                  : 'Tulis Topik Aduan atau Usulan'}
              </label>
              <input
                id="custom-category-title"
                type="text"
                value={customTitle}
                onChange={(e) => {
                  setCustomTitle(e.target.value);
                  setFormError(null);
                }}
                placeholder={
                  mode === 'darurat'
                    ? 'Contoh: Kecelakaan motor, orang hilang, pohon tumbang...'
                    : 'Contoh: Air bersih mati, usulan kerja bakti, pagar balai rusak...'
                }
                className="w-full min-h-[44px] rounded-md border border-[#111111] bg-white px-3 text-base sm:text-sm text-[#111111] placeholder:text-[#8A8882] focus:outline-none"
              />
            </div>

            {mode === 'darurat' ? (
              <button
                type="button"
                role="checkbox"
                aria-checked={customPrivate}
                onClick={handleToggleCustomPrivate}
                className="pressable cursor-pointer w-full min-h-[42px] px-3 py-2 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] flex items-center gap-2.5 text-left text-xs"
              >
                <span
                  className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 ${
                    customPrivate
                      ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                      : 'bg-white border-[#C5C2B8]'
                  }`}
                >
                  {customPrivate ? <Check size={11} weight="bold" /> : null}
                </span>
                <span className="font-medium text-[#111111]">
                  Kirim lewat jalur privat / rahasia (hanya Kades &amp; Polsek)
                </span>
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* BLOCK 3: WILAYAH / DUSUN + MULTI-SELECT TUJUAN (SMART DEFAULT) */}
      <section aria-labelledby="routing-heading" className="mt-6 pt-6 border-t border-[#DFDDD6] space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="hamlet-select"
            className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]"
          >
            Wilayah / Dusun Kejadian
          </label>
          <select
            id="hamlet-select"
            value={hamlet}
            onChange={(e) => setHamlet(e.target.value)}
            className="w-full min-h-[44px] rounded-md border border-[#DFDDD6] bg-white px-3 text-base sm:text-sm font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            {village.hamlets.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[#5C5B57]">
            Bila sedang melintas dan tidak hafal nama dusun, pilih &ldquo;Tidak tahu / Pendatang&rdquo;.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="routing-heading"
              className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]"
            >
              Kirim Ke Pihak Terkait
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#5C5B57]">
              {resolvedRecipientLabels.length} dipilih
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {availableAgencies.map((agency) => {
              const checked = selectedAgencyIds.includes(agency.id);
              return (
                <button
                  key={agency.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleAgency(agency.id)}
                  className={`pressable cursor-pointer min-h-[44px] px-3 py-2 rounded-md border text-left flex items-center gap-2.5 text-xs font-semibold ${
                    checked
                      ? 'border-[#111111] bg-white text-[#111111]'
                      : 'border-[#DFDDD6] bg-[#F7F6F3] text-[#5C5B57] hover:border-[#C5C2B8]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 ${
                      checked
                        ? isPrivate
                          ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                          : 'bg-[#111111] border-[#111111] text-white'
                        : 'bg-white border-[#C5C2B8]'
                    }`}
                  >
                    {checked ? <Check size={11} weight="bold" /> : null}
                  </span>
                  <span className="leading-snug">{agency.label}</span>
                </button>
              );
            })}
          </div>

          {isPrivate ? (
            <p className="text-[11px] text-[#B91C1C] flex items-start gap-1.5 pt-0.5 leading-relaxed">
              <LockSimple size={14} weight="bold" className="shrink-0 mt-0.5" />
              <span>
                Pilihan grup terbuka dikunci otomatis agar laporan ini hanya diterima pihak
                berwenang.
              </span>
            </p>
          ) : (
            <p className="text-[11px] text-[#5C5B57] leading-relaxed">
              Tujuan utama sudah dicentang otomatis. Ketuk untuk menambah atau melepas pihak
              lain sesuai keadaan di lapangan.
            </p>
          )}
        </div>
      </section>

      {/* BLOCK 4: KETERANGAN & IDENTITAS */}
      <section aria-labelledby="desc-heading" className="mt-6 pt-6 border-t border-[#DFDDD6] space-y-4">
        <div className="space-y-2">
          <label
            id="desc-heading"
            htmlFor="report-desc"
            className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]"
          >
            Keterangan Singkat
          </label>

          <div className="flex flex-wrap gap-1.5">
            {selectedCategory.quickTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => appendQuickTag(tag)}
                className="pressable cursor-pointer min-h-[34px] px-2.5 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-medium text-[#111111]"
              >
                + {tag}
              </button>
            ))}
          </div>

          <textarea
            id="report-desc"
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setFormError(null);
            }}
            placeholder={
              mode === 'darurat'
                ? `Sebutkan kondisi dan patokan terdekat di ${village.villageName}...`
                : `Jelaskan lokasi kerusakan atau keluhan warga di ${village.villageName}...`
            }
            className="w-full rounded-md border border-[#DFDDD6] bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:outline-none"
          />
        </div>

        {/* Reporter Identity */}
        <div className="pt-4 border-t border-[#DFDDD6] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111111]">Kirim Tanpa Nama (Anonim)</div>
              <div className="text-[11px] text-[#5C5B57]">
                Nama dan nomor telepon tidak dicantumkan pada laporan
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isAnonymous}
              onClick={() => setIsAnonymous((v) => !v)}
              className={`cursor-pointer relative inline-flex h-6 w-11 shrink-0 items-center rounded-md border transition-colors duration-150 ${
                isAnonymous
                  ? 'bg-[#B91C1C] border-[#B91C1C]'
                  : 'bg-[#DFDDD6] border-[#C5C2B8]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-[3px] bg-white transition-transform duration-150 ${
                  isAnonymous ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {!isAnonymous ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="reporter-name" className="block text-xs font-semibold text-[#111111]">
                  Nama Pelapor <span className="font-normal text-[#5C5B57]">(opsional)</span>
                </label>
                <input
                  id="reporter-name"
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Nama panggilan / lengkap"
                  className="w-full min-h-[44px] rounded-md border border-[#DFDDD6] bg-white px-3 text-base sm:text-sm text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="reporter-phone" className="block text-xs font-semibold text-[#111111]">
                  No. WhatsApp <span className="font-normal text-[#5C5B57]">(opsional)</span>
                </label>
                <input
                  id="reporter-phone"
                  type="tel"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="08xx-xxxx-xxxx"
                  className="w-full min-h-[44px] rounded-md border border-[#DFDDD6] bg-white px-3 text-base sm:text-sm font-mono-tabular text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {formError ? (
        <div
          role="alert"
          className="mt-4 rounded-md border border-[#B91C1C] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C] flex items-center gap-2"
        >
          <Warning size={16} weight="bold" className="shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      {/* PRIMARY ACTION BUTTON */}
      <div className="mt-6">
        <button
          type="submit"
          disabled={submitting}
          className={`pressable cursor-pointer w-full min-h-[54px] rounded-md text-white px-5 py-3 flex items-center justify-center gap-2 text-sm font-bold tracking-tight disabled:opacity-60 ${
            mode === 'darurat'
              ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
              : 'bg-[#111111] hover:bg-[#2B2B2B]'
          }`}
        >
          <PaperPlaneTilt size={18} weight="bold" />
          {submitting
            ? 'Mengirim laporan...'
            : isPrivate
            ? 'Kirim Laporan Privat'
            : mode === 'aduan'
            ? 'Kirim Aduan Warga'
            : 'Kirim Laporan Darurat'}
        </button>
      </div>
    </form>
  );
}
