import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CaretDown,
  CaretUp,
  Check,
  Crosshair,
  Image as ImageIcon,
  LockSimple,
  MapPin,
  PaperPlaneTilt,
  Trash,
  User,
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
  triggerHaptic,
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

type MissingField = 'photo' | 'location' | 'customTitle' | 'description' | null;

export function ReportForm({ village, operatorMode, onSubmitted }: ReportFormProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const photoSectionRef = useRef<HTMLElement>(null);
  const locationSectionRef = useRef<HTMLDivElement>(null);
  const customTitleRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);

  const [mode, setMode] = useState<ReportMode>('umum');
  const modeCategories = useMemo(
    () => village.categories.filter((c) => c.mode === mode),
    [village.categories, mode]
  );
  const urgentPublicCategories = useMemo(
    () => modeCategories.filter((c) => c.group === 'mendesak'),
    [modeCategories]
  );
  const environmentPublicCategories = useMemo(
    () => modeCategories.filter((c) => c.group !== 'mendesak'),
    [modeCategories]
  );

  const [selectedCategory, setSelectedCategory] = useState<IncidentCategory>(
    () => village.categories.find((c) => c.mode === 'umum') ?? village.categories[0]
  );
  const [customTitle, setCustomTitle] = useState('');
  const [selectedAgencyIds, setSelectedAgencyIds] = useState<string[]>(
    () => selectedCategory.defaultAgencyIds
  );
  const [agenciesExpanded, setAgenciesExpanded] = useState(false);
  const [agencyHint, setAgencyHint] = useState<string | null>(null);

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
  const [identityExpanded, setIdentityExpanded] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [missingField, setMissingField] = useState<MissingField>(null);

  const requestGps = useCallback(() => {
    const reqId = ++gpsReqIdRef.current;
    setLocationLoading(true);
    setLocationError(null);

    if (!('geolocation' in navigator)) {
      setLocationLoading(false);
      setLocationError('HP ini tidak mendukung GPS otomatis.');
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
          label: `Akurasi ±${Math.round(pos.coords.accuracy)} m`,
          capturedAt: new Date().toISOString(),
        });
        setLocationLoading(false);
        setMissingField((prev) => (prev === 'location' ? null : prev));
      },
      () => {
        if (gpsReqIdRef.current !== reqId) return;
        setLocationLoading(false);
        setLocationError('Izin lokasi belum aktif atau sinyal GPS lemah.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  }, []);

  // Reset saat desa berubah + otomatis kunci GPS
  useEffect(() => {
    const firstUmum =
      village.categories.find((c) => c.mode === 'umum') ?? village.categories[0];
    setMode('umum');
    setSelectedCategory(firstUmum);
    setCustomTitle('');
    setSelectedAgencyIds(firstUmum.defaultAgencyIds);
    setAgenciesExpanded(false);
    setAgencyHint(null);
    const savedHamlet = loadReporterProfile().hamlet;
    setHamlet(
      savedHamlet && village.hamlets.includes(savedHamlet)
        ? savedHamlet
        : village.hamlets[0] ?? 'Tidak tahu / Pendatang'
    );
    setIsAnonymous(firstUmum.privacy === 'private_restricted');
    setLocation(null);
    setFormError(null);
    setMissingField(null);
    requestGps();
  }, [village, requestGps]);

  const handleChangeMode = (nextMode: ReportMode) => {
    triggerHaptic(10);
    setMode(nextMode);
    const first = village.categories.find((c) => c.mode === nextMode) ?? village.categories[0];
    setSelectedCategory(first);
    setCustomTitle('');
    setSelectedAgencyIds(first.defaultAgencyIds);
    setAgencyHint(null);
    setIsAnonymous(nextMode === 'privat' || first.privacy === 'private_restricted');
    setFormError(null);
    setMissingField(null);
  };

  const handleSelectCategory = (cat: IncidentCategory) => {
    triggerHaptic(10);
    setSelectedCategory(cat);
    if (!cat.isCustom) {
      setCustomTitle('');
    }
    setSelectedAgencyIds(cat.defaultAgencyIds);
    setAgencyHint(null);
    setIsAnonymous(mode === 'privat' || cat.privacy === 'private_restricted');
    setFormError(null);
    setMissingField((prev) => (prev === 'customTitle' ? null : prev));
  };

  const privateAgencies = useMemo(
    () => village.agencies.filter((agency) => agency.allowInPrivate),
    [village.agencies]
  );

  const defaultPrivateIds = useMemo(
    () => privateAgencies.map((agency) => agency.id),
    [privateAgencies]
  );

  const privateAgencySummary = useMemo(
    () => privateAgencies.map((agency) => agency.label).join(' & '),
    [privateAgencies]
  );

  const isPrivate = mode === 'privat' || selectedCategory.privacy === 'private_restricted';

  const availableAgencies = useMemo(
    () =>
      village.agencies.filter((agency) =>
        isPrivate ? agency.allowInPrivate : agency.allowInPublic
      ),
    [village.agencies, isPrivate]
  );

  const toggleAgency = (agencyId: string) => {
    triggerHaptic(10);
    setSelectedAgencyIds((prev) => {
      if (prev.includes(agencyId)) {
        if (prev.length <= 1) {
          setAgencyHint('Minimal 1 pihak tujuan harus tetap dipilih.');
          return prev;
        }
        setAgencyHint(null);
        return prev.filter((id) => id !== agencyId);
      }
      setAgencyHint(null);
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
    setMissingField((prev) => (prev === 'photo' ? null : prev));
    try {
      const compressed = await compressImageFile(file);
      setPhoto(compressed);
      triggerHaptic(15);
      if (!location && !locationLoading) {
        requestGps();
      }
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Foto gagal diproses. Coba potret ulang.'
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleDiagnosticPhoto = async () => {
    setPhotoLoading(true);
    setPhotoError(null);
    setFormError(null);
    setMissingField((prev) => (prev === 'photo' ? null : prev));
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
    triggerHaptic(10);
    setFormError(null);
    requestGps();
  };

  const handleManualVillagePoint = () => {
    triggerHaptic(12);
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
    setMissingField((prev) => (prev === 'location' ? null : prev));
  };

  const toggleQuickTag = (tag: string) => {
    triggerHaptic(10);
    setDescription((prev) => {
      const trimmed = prev.trim();
      const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const hasTag = new RegExp(`(^|\\.\\s*)${escaped}(?=(\\.|$))`, 'i').test(trimmed);
      if (hasTag) {
        return trimmed
          .replace(new RegExp(`(^|\\.\\s*)${escaped}\\.?\\s*`, 'i'), '$1')
          .replace(/^\.\s*|\.\s*$/g, '')
          .trim();
      }
      if (!trimmed) return tag;
      return `${trimmed}. ${tag}`;
    });
    setFormError(null);
    setMissingField((prev) => (prev === 'description' ? null : prev));
  };

  const scrollToField = (target: Exclude<MissingField, null>) => {
    const el =
      target === 'photo'
        ? photoSectionRef.current
        : target === 'location'
        ? locationSectionRef.current
        : target === 'customTitle'
        ? customTitleRef.current
        : descRef.current;

    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (target === 'customTitle') {
      window.setTimeout(() => customTitleRef.current?.focus(), 260);
    } else if (target === 'description') {
      window.setTimeout(() => descRef.current?.focus(), 260);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setMissingField(null);

    if (!photo) {
      triggerHaptic([20, 40, 20]);
      setMissingField('photo');
      setFormError('Foto kejadian belum diambil. Ketuk tombol kamera di Langkah 1.');
      scrollToField('photo');
      return;
    }
    if (!location) {
      triggerHaptic([20, 40, 20]);
      setMissingField('location');
      setFormError('Lokasi belum terkunci. Ketuk Coba Lagi atau Pakai Titik Desa.');
      scrollToField('location');
      return;
    }
    if (selectedCategory.isCustom && customTitle.trim().length < 3) {
      triggerHaptic([20, 40, 20]);
      setMissingField('customTitle');
      setFormError('Tulis singkat jenis kejadian atau aduan di Langkah 2.');
      scrollToField('customTitle');
      return;
    }
    if (description.trim().length < 5) {
      triggerHaptic([20, 40, 20]);
      setMissingField('description');
      setFormError('Tulis keterangan singkat (atau ketuk pilihan cepat) di Langkah 3.');
      scrollToField('description');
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
            ? defaultPrivateIds.slice(0, 1)
            : [village.agencies.find((a) => a.allowInPublic)?.id || 'desa'],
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

      triggerHaptic([15, 30, 20]);
      onSubmitted(record);
    } catch (err) {
      triggerHaptic([30, 50, 30]);
      setFormError(
        err instanceof Error ? err.message : 'Laporan belum terkirim. Coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const hasSavedIdentity = Boolean(reporterName.trim() || reporterPhone.trim());
  const descReady = description.trim().length >= 5;

  return (
    <form onSubmit={handleSubmit} className="view-reveal pb-36 lg:pb-14">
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

      {/* MODE SWITCHER: LAPORAN UMUM vs LAPORAN RAHASIA (PRIVAT) */}
      <div className="mb-4 space-y-2.5">
        <div
          role="tablist"
          aria-label="Jalur pelaporan"
          className="grid grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6] rounded-md overflow-hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'umum'}
            onClick={() => handleChangeMode('umum')}
            className={`pressable cursor-pointer min-h-[48px] px-3 py-2 text-[13px] font-bold flex items-center justify-center gap-2 ${
              mode === 'umum'
                ? 'bg-[#111111] text-white'
                : 'bg-white text-[#5C5B57] hover:text-[#111111]'
            }`}
          >
            Laporan Umum
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'privat'}
            onClick={() => handleChangeMode('privat')}
            className={`pressable cursor-pointer min-h-[48px] px-3 py-2 text-[13px] font-bold flex items-center justify-center gap-1.5 ${
              mode === 'privat'
                ? 'bg-[#B91C1C] text-white'
                : 'bg-white text-[#5C5B57] hover:text-[#111111]'
            }`}
          >
            <LockSimple
              size={14}
              weight="bold"
              className={mode === 'privat' ? 'text-white' : 'text-[#B91C1C]'}
            />
            Laporan Rahasia
          </button>
        </div>

        {mode === 'privat' ? (
          <div className="rounded-md border border-[#B91C1C]/35 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] flex items-start gap-2 leading-relaxed">
            <LockSimple size={15} weight="bold" className="shrink-0 mt-0.5 text-[#B91C1C]" />
            <span>
              <strong>Jalur tertutup:</strong> Nama Anda otomatis dirahasiakan dan laporan hanya
              dikirim ke <strong>{privateAgencySummary || 'pihak berwenang'}</strong>.
            </span>
          </div>
        ) : null}
      </div>

      {/* LANGKAH 1: FOTO & LOKASI */}
      <section
        ref={photoSectionRef}
        aria-labelledby="step1-heading"
        className="space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="step1-heading"
            className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57] flex items-center gap-2"
          >
            <span className="font-mono-tabular w-5 h-5 rounded-md bg-[#111111] text-white inline-flex items-center justify-center text-[11px]">
              1
            </span>
            Foto &amp; Lokasi Kejadian
          </h2>
          {photo && location ? (
            <span className="text-xs font-semibold text-[#111111] inline-flex items-center gap-1">
              <Check size={13} weight="bold" />
              Siap
            </span>
          ) : null}
        </div>

        <div
          className={`border rounded-md bg-white overflow-hidden transition-colors ${
            missingField === 'photo' || missingField === 'location'
              ? 'border-[#B91C1C]'
              : 'border-[#DFDDD6]'
          }`}
        >
          {photoLoading ? (
            <div className="h-44 bg-[#EFEEE9] flex flex-col items-center justify-center gap-2 px-4">
              <div className="h-2.5 w-36 rounded bg-[#DFDDD6] animate-pulse" />
              <div className="text-xs text-[#5C5B57]">Memperkecil ukuran foto...</div>
            </div>
          ) : photo ? (
            <div className="relative bg-[#111111]">
              <img
                src={photo.dataUrl}
                alt={`Foto ${selectedCategory.label}`}
                className="w-full h-52 object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-[#111111]/88 px-3 py-2 flex items-center justify-between gap-2 text-white">
                <div className="font-mono-tabular text-xs flex items-center gap-1.5 min-w-0">
                  <Check size={14} weight="bold" className="shrink-0" />
                  <span className="font-semibold truncate">
                    Foto siap ({formatBytes(photo.compressedBytes)})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="pressable cursor-pointer px-3 rounded-md text-xs font-semibold bg-white/15 hover:bg-white/25 min-h-[44px]"
                  >
                    Foto Ulang
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhoto(null)}
                    aria-label="Hapus foto"
                    className="pressable cursor-pointer rounded-md bg-white/15 hover:bg-white/25 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  >
                    <Trash size={16} weight="bold" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-white">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className={`pressable cursor-pointer w-full min-h-[120px] rounded-md border border-dashed px-4 py-4 flex flex-col items-center justify-center gap-2 text-center ${
                  missingField === 'photo'
                    ? 'border-[#B91C1C] bg-[#FEF2F2]'
                    : 'border-[#C5C2B8] bg-[#F7F6F3] hover:bg-[#EFEEE9] hover:border-[#111111]'
                }`}
              >
                <span className="w-11 h-11 rounded-md bg-[#111111] text-white flex items-center justify-center">
                  <Camera size={22} weight="bold" />
                </span>
                <div>
                  <div className="text-[15px] font-bold tracking-tight text-[#111111]">
                    {mode === 'privat'
                      ? 'Potret Bukti Kejadian'
                      : 'Potret Kejadian Sekarang'}
                  </div>
                  <div className="text-xs text-[#5C5B57] mt-0.5 leading-snug">
                    Ketuk di sini untuk membuka kamera HP Anda
                  </div>
                </div>
              </button>

              <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="pressable cursor-pointer min-h-[44px] px-3.5 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-semibold text-[#111111] inline-flex items-center gap-1.5"
                >
                  <ImageIcon size={16} weight="bold" />
                  Pilih dari Galeri
                </button>

                {operatorMode ? (
                  <button
                    type="button"
                    onClick={handleDiagnosticPhoto}
                    className="pressable cursor-pointer min-h-[44px] px-3.5 rounded-md bg-[#EFEEE9] hover:bg-[#DFDDD6] text-xs font-mono-tabular font-semibold text-[#111111]"
                  >
                    + Lampiran Uji
                  </button>
                ) : (
                  <span className="text-xs text-[#5C5B57]">
                    Otomatis hemat kuota
                  </span>
                )}
              </div>
            </div>
          )}

          {photoError ? (
            <div className="px-4 py-2.5 border-t border-[#DFDDD6] bg-[#FEF2F2] text-xs font-medium text-[#B91C1C] flex items-center gap-2">
              <Warning size={16} weight="bold" className="shrink-0" />
              <span>{photoError}</span>
            </div>
          ) : null}

          {/* Fused Auto-GPS Bar */}
          <div
            ref={locationSectionRef}
            className="border-t border-[#DFDDD6] bg-[#F7F6F3] px-4 py-3"
          >
            {locationLoading ? (
              <div className="flex items-center justify-between gap-3 min-h-[44px]">
                <div className="flex items-center gap-2 min-w-0">
                  <Crosshair
                    size={18}
                    weight="bold"
                    className="text-[#111111] shrink-0 animate-pulse"
                  />
                  <span className="text-xs font-medium text-[#5C5B57]">
                    Mencari lokasi HP otomatis...
                  </span>
                </div>
                {operatorMode ? (
                  <button
                    type="button"
                    onClick={handleManualVillagePoint}
                    className="pressable cursor-pointer shrink-0 min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-white text-xs font-semibold text-[#111111]"
                  >
                    Titik Desa
                  </button>
                ) : null}
              </div>
            ) : location ? (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex items-start gap-2">
                    <MapPin size={18} weight="bold" className="text-[#111111] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[#111111]">
                        {location.source === 'gps'
                          ? 'Lokasi HP Terkunci'
                          : `Patokan ${village.villageName}`}
                      </div>
                      <div className="text-xs text-[#5C5B57] mt-0.5">
                        {location.label} ·{' '}
                        <span className="font-mono-tabular">
                          {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <a
                    href={buildGoogleMapsUrl(location.lat, location.lng)}
                    target="_blank"
                    rel="noreferrer"
                    className="pressable min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-semibold text-[#111111] inline-flex items-center gap-1"
                  >
                    Lihat Peta
                    <ArrowUpRight size={13} weight="bold" />
                  </a>
                  <button
                    type="button"
                    onClick={handleLockGps}
                    className="pressable cursor-pointer min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-white hover:border-[#111111] text-xs font-semibold text-[#111111]"
                  >
                    Ambil Ulang GPS
                  </button>
                  {operatorMode ? (
                    <button
                      type="button"
                      onClick={handleManualVillagePoint}
                      className="pressable cursor-pointer min-h-[44px] px-3 rounded-md bg-[#EFEEE9] hover:bg-[#DFDDD6] text-xs font-semibold text-[#111111]"
                    >
                      Titik Desa
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2 text-xs font-medium text-[#B91C1C]">
                  <Warning size={16} weight="bold" className="shrink-0 mt-0.5" />
                  <span>
                    {locationError || 'Lokasi HP belum terkunci. Izinkan lokasi atau pakai patokan desa.'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleLockGps}
                    className="pressable cursor-pointer min-h-[44px] px-3 rounded-md bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs font-bold"
                  >
                    Coba Lagi
                  </button>
                  <button
                    type="button"
                    onClick={handleManualVillagePoint}
                    className="pressable cursor-pointer min-h-[44px] px-3 rounded-md border border-[#111111] bg-white hover:bg-[#EFEEE9] text-xs font-bold text-[#111111]"
                  >
                    Titik {village.villageName}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* LANGKAH 2: JENIS KEJADIAN, DUSUN & TUJUAN */}
      <section aria-labelledby="cat-heading" className="mt-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="cat-heading"
            className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57] flex items-center gap-2"
          >
            <span className="font-mono-tabular w-5 h-5 rounded-md bg-[#111111] text-white inline-flex items-center justify-center text-[11px]">
              2
            </span>
            {mode === 'privat' ? 'Apa yang Ingin Dilaporkan?' : 'Apa yang Terjadi?'}
          </h2>
          <span
            className={`text-xs font-semibold ${
              isPrivate ? 'text-[#B91C1C]' : 'text-[#5C5B57]'
            }`}
          >
            {isPrivate ? 'Jalur Rahasia' : selectedCategory.isUrgent ? 'Respon Cepat' : 'Jalur Umum'}
          </span>
        </div>

        {mode === 'umum' ? (
          <div className="space-y-3">
            {/* Sekat 1: Kejadian Mendesak / Bencana */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#B91C1C]">
                Kejadian Mendesak / Bencana
              </div>
              <div className="grid grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6] rounded-md overflow-hidden">
                {urgentPublicCategories.map((cat) => {
                  const active = selectedCategory.id === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategory(cat)}
                      className={`pressable cursor-pointer text-left p-3.5 min-h-[84px] flex flex-col justify-between ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'bg-white text-[#111111] hover:bg-[#F7F6F3]'
                      }`}
                    >
                      <CategoryIcon
                        name={cat.icon}
                        size={20}
                        className={active ? 'text-white' : 'text-[#111111]'}
                      />
                      <div className="mt-2">
                        <div className="text-sm font-bold leading-snug">{cat.label}</div>
                        <div
                          className={`text-xs leading-snug mt-0.5 ${
                            active ? 'text-white/85' : 'text-[#5C5B57]'
                          }`}
                        >
                          {cat.shortHint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sekat 2: Lingkungan, Fasilitas & Lainnya */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#5C5B57]">
                Lingkungan, Fasilitas, &amp; Lainnya
              </div>
              <div className="grid grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6] rounded-md overflow-hidden">
                {environmentPublicCategories.map((cat) => {
                  const active = selectedCategory.id === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategory(cat)}
                      className={`pressable cursor-pointer text-left p-3.5 min-h-[84px] flex flex-col justify-between ${
                        cat.isCustom ? 'col-span-2' : ''
                      } ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'bg-white text-[#111111] hover:bg-[#F7F6F3]'
                      }`}
                    >
                      <CategoryIcon
                        name={cat.icon}
                        size={20}
                        className={active ? 'text-white' : 'text-[#111111]'}
                      />
                      <div className="mt-2">
                        <div className="text-sm font-bold leading-snug">{cat.label}</div>
                        <div
                          className={`text-xs leading-snug mt-0.5 ${
                            active ? 'text-white/85' : 'text-[#5C5B57]'
                          }`}
                        >
                          {cat.shortHint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6] rounded-md overflow-hidden">
            {modeCategories.map((cat) => {
              const active = selectedCategory.id === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`pressable cursor-pointer text-left p-3.5 min-h-[88px] flex flex-col justify-between ${
                    active
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-white text-[#111111] hover:bg-[#FEF2F2]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <CategoryIcon
                      name={cat.icon}
                      size={20}
                      className={active ? 'text-white' : 'text-[#111111]'}
                    />
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        active ? 'text-white' : 'text-[#B91C1C]'
                      }`}
                    >
                      <LockSimple size={12} weight="bold" />
                      Privat
                    </span>
                  </div>
                  <div className="mt-2">
                    <div className="text-sm font-bold leading-snug">{cat.label}</div>
                    <div
                      className={`text-xs leading-snug mt-0.5 ${
                        active ? 'text-white/85' : 'text-[#5C5B57]'
                      }`}
                    >
                      {cat.shortHint}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Input khusus saat memilih "Lainnya (Tulis Sendiri)" */}
        {selectedCategory.isCustom ? (
          <div className="pt-1 space-y-1.5">
            <label
              htmlFor="custom-category-title"
              className="block text-xs font-bold text-[#111111]"
            >
              {mode === 'privat'
                ? 'Tulis Singkat Topik Laporan Rahasia'
                : 'Tulis Singkat Jenis Kejadian atau Keluhan'}
            </label>
            <input
              ref={customTitleRef}
              id="custom-category-title"
              type="text"
              maxLength={80}
              value={customTitle}
              onChange={(e) => {
                setCustomTitle(e.target.value);
                setFormError(null);
                setMissingField((prev) => (prev === 'customTitle' ? null : prev));
              }}
              placeholder={
                mode === 'privat'
                  ? 'Misal: Sengketa warga, butuh pendampingan...'
                  : 'Misal: Kecelakaan, pohon tumbang, air mati...'
              }
              className={`w-full min-h-[48px] rounded-md border bg-white px-3.5 text-base sm:text-sm text-[#111111] placeholder:text-[#8A8882] focus:outline-none ${
                missingField === 'customTitle' ? 'border-[#B91C1C]' : 'border-[#111111]'
              }`}
            />
          </div>
        ) : null}

        {/* Wilayah / Dusun */}
        <div className="pt-2 space-y-1.5">
          <label
            htmlFor="hamlet-select"
            className="block text-xs font-bold text-[#111111]"
          >
            Di Dusun Mana Kejadiannya?
          </label>
          <select
            id="hamlet-select"
            value={hamlet}
            onChange={(e) => setHamlet(e.target.value)}
            className="w-full min-h-[48px] rounded-md border border-[#DFDDD6] bg-white px-3.5 text-base sm:text-sm font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            {village.hamlets.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
          <p className="text-xs text-[#5C5B57]">
            Kalau sedang melintas dan tidak tahu nama dusunnya, pilih &ldquo;Tidak tahu / Pendatang&rdquo;.
          </p>
        </div>

        {/* Progressive Disclosure: Ringkasan Pihak Tujuan + Tombol Ubah */}
        <div className="rounded-md border border-[#DFDDD6] bg-white overflow-hidden">
          <div className="px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                {isPrivate ? (
                  <LockSimple size={14} weight="bold" className="text-[#B91C1C] shrink-0" />
                ) : null}
                <span>
                  {isPrivate ? 'Dikirim Rahasia Ke:' : 'Otomatis Dikirim Ke:'}
                </span>
              </div>
              <p className="text-xs text-[#5C5B57] leading-snug">
                {resolvedRecipientLabels.join(', ')}
              </p>
            </div>
            <button
              type="button"
              aria-expanded={agenciesExpanded}
              onClick={() => {
                triggerHaptic(10);
                setAgenciesExpanded((v) => !v);
                setAgencyHint(null);
              }}
              className="pressable cursor-pointer shrink-0 min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-[#F7F6F3] hover:border-[#111111] text-xs font-bold text-[#111111] inline-flex items-center gap-1"
            >
              {agenciesExpanded ? 'Tutup' : 'Ubah'}
              {agenciesExpanded ? (
                <CaretUp size={13} weight="bold" />
              ) : (
                <CaretDown size={13} weight="bold" />
              )}
            </button>
          </div>

          {agenciesExpanded ? (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#DFDDD6] bg-[#F7F6F3] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableAgencies.map((agency) => {
                  const checked = selectedAgencyIds.includes(agency.id);
                  return (
                    <button
                      key={agency.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleAgency(agency.id)}
                      className={`pressable cursor-pointer min-h-[46px] px-3 py-2 rounded-md border text-left flex items-center gap-2.5 text-xs font-semibold ${
                        checked
                          ? 'border-[#111111] bg-white text-[#111111]'
                          : 'border-[#DFDDD6] bg-white/60 text-[#5C5B57] hover:border-[#C5C2B8]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-[4px] border flex items-center justify-center shrink-0 ${
                          checked
                            ? isPrivate
                              ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                              : 'bg-[#111111] border-[#111111] text-white'
                            : 'bg-white border-[#C5C2B8]'
                        }`}
                      >
                        {checked ? <Check size={12} weight="bold" /> : null}
                      </span>
                      <span className="leading-snug">{agency.label}</span>
                    </button>
                  );
                })}
              </div>

              {agencyHint ? (
                <p className="text-xs font-semibold text-[#B91C1C]">{agencyHint}</p>
              ) : isPrivate ? (
                <p className="text-xs text-[#B91C1C] flex items-start gap-1.5 leading-relaxed">
                  <LockSimple size={14} weight="bold" className="shrink-0 mt-0.5" />
                  <span>
                    Grup umum dikunci otomatis agar laporan sensitif ini hanya diterima pihak berwenang.
                  </span>
                </p>
              ) : (
                <p className="text-xs text-[#5C5B57] leading-relaxed">
                  Ketuk kotak di atas untuk menambah atau melepas pihak penerima.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* LANGKAH 3: CERITAKAN SINGKAT & IDENTITAS */}
      <section aria-labelledby="desc-heading" className="mt-6 pt-6 border-t border-[#DFDDD6] space-y-4">
        <div className="space-y-2.5">
          <label
            id="desc-heading"
            htmlFor="report-desc"
            className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57] flex items-center gap-2"
          >
            <span className="font-mono-tabular w-5 h-5 rounded-md bg-[#111111] text-white inline-flex items-center justify-center text-[11px]">
              3
            </span>
            Ceritakan Singkat
          </label>

          <div className="space-y-1.5">
            <div className="text-xs text-[#5C5B57]">
              Malas mengetik? Ketuk pilihan cepat di bawah ini:
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedCategory.quickTags.map((tag) => {
                const alreadyAdded = description.toLowerCase().includes(tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={alreadyAdded}
                    onClick={() => toggleQuickTag(tag)}
                    className={`pressable cursor-pointer min-h-[44px] px-3.5 rounded-md border text-[13px] font-semibold inline-flex items-center gap-1.5 ${
                      alreadyAdded
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#DFDDD6] bg-white hover:border-[#111111] text-[#111111]'
                    }`}
                  >
                    {alreadyAdded ? <Check size={13} weight="bold" /> : <span>+</span>}
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            ref={descRef}
            id="report-desc"
            rows={3}
            maxLength={1500}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setFormError(null);
              setMissingField((prev) => (prev === 'description' ? null : prev));
            }}
            placeholder={
              mode === 'privat'
                ? 'Ceritakan kejadian secara singkat agar petugas bisa membantu dengan aman...'
                : 'Tulis keadaan dan patokan terdekat (misal: dekat masjid / jembatan)...'
            }
            className={`w-full rounded-md border bg-white px-3.5 py-3 text-base sm:text-sm text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:outline-none ${
              missingField === 'description' ? 'border-[#B91C1C]' : 'border-[#DFDDD6]'
            }`}
          />
        </div>

        {/* Identitas Pelapor (Compact & Full-Row Touch Targets) */}
        <div className="rounded-md border border-[#DFDDD6] bg-white overflow-hidden divide-y divide-[#DFDDD6]">
          <button
            type="button"
            role="switch"
            aria-checked={isAnonymous}
            onClick={() => {
              triggerHaptic(10);
              setIsAnonymous((v) => !v);
            }}
            className="pressable cursor-pointer w-full min-h-[54px] px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F7F6F3]"
          >
            <div>
              <div className="text-[13px] font-bold text-[#111111]">
                Rahasiakan Nama Saya
              </div>
              <div className="text-xs text-[#5C5B57]">
                {isAnonymous
                  ? 'Aktif — nama dan nomor HP Anda tidak dicantumkan'
                  : 'Aktifkan jika tidak ingin nama Anda tampil di laporan'}
              </div>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-md border transition-colors duration-150 ${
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
            </span>
          </button>

          {!isAnonymous ? (
            identityExpanded ? (
              <div className="p-3.5 bg-[#F7F6F3] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="reporter-name"
                      className="block text-xs font-bold text-[#111111]"
                    >
                      Nama Anda <span className="font-normal text-[#5C5B57]">(opsional)</span>
                    </label>
                    <input
                      id="reporter-name"
                      type="text"
                      maxLength={80}
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder="Nama panggilan / lengkap"
                      className="w-full min-h-[48px] rounded-md border border-[#DFDDD6] bg-white px-3.5 text-base sm:text-sm text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="reporter-phone"
                      className="block text-xs font-bold text-[#111111]"
                    >
                      No. WhatsApp <span className="font-normal text-[#5C5B57]">(opsional)</span>
                    </label>
                    <input
                      id="reporter-phone"
                      type="tel"
                      maxLength={20}
                      value={reporterPhone}
                      onChange={(e) => setReporterPhone(e.target.value)}
                      placeholder="08xx-xxxx-xxxx"
                      className="w-full min-h-[48px] rounded-md border border-[#DFDDD6] bg-white px-3.5 text-base sm:text-sm font-mono-tabular text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIdentityExpanded(false)}
                    className="pressable cursor-pointer min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-white text-xs font-bold text-[#111111]"
                  >
                    Selesai Isi Identitas
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setIdentityExpanded(true);
                }}
                className="pressable cursor-pointer w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F7F6F3]"
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111] min-w-0">
                  <User size={15} weight="bold" className="text-[#5C5B57] shrink-0" />
                  <span className="truncate">
                    {hasSavedIdentity
                      ? `Pelapor: ${reporterName || 'Warga'}${
                          reporterPhone ? ` (${reporterPhone})` : ''
                        }`
                      : 'Nama & No. WA (opsional)'}
                  </span>
                </span>
                <span className="text-xs font-bold text-[#5C5B57] shrink-0">
                  {hasSavedIdentity ? 'Ubah' : 'Isi'}
                </span>
              </button>
            )
          ) : null}
        </div>
      </section>

      {/* RINGKASAN KELENGKAPAN 3 SYARAT SEBELUM KIRIM */}
      <div
        aria-label="Kelengkapan laporan"
        className="mt-5 grid grid-cols-3 gap-2"
      >
        <button
          type="button"
          onClick={() => {
            if (!photo) {
              scrollToField('photo');
            }
          }}
          className={`pressable cursor-pointer min-h-[44px] px-2 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1 ${
            photo
              ? 'border-[#111111] bg-white text-[#111111]'
              : 'border-[#DFDDD6] bg-[#F7F6F3] text-[#5C5B57] hover:border-[#111111]'
          }`}
        >
          {photo ? <Check size={13} weight="bold" /> : <span className="font-mono-tabular">1.</span>}
          Foto
        </button>

        <button
          type="button"
          onClick={() => {
            if (!location) {
              scrollToField('location');
            }
          }}
          className={`pressable cursor-pointer min-h-[44px] px-2 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1 ${
            location
              ? 'border-[#111111] bg-white text-[#111111]'
              : 'border-[#DFDDD6] bg-[#F7F6F3] text-[#5C5B57] hover:border-[#111111]'
          }`}
        >
          {location ? <Check size={13} weight="bold" /> : <span className="font-mono-tabular">2.</span>}
          Lokasi
        </button>

        <button
          type="button"
          onClick={() => {
            if (!descReady) {
              scrollToField('description');
            }
          }}
          className={`pressable cursor-pointer min-h-[44px] px-2 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1 ${
            descReady
              ? 'border-[#111111] bg-white text-[#111111]'
              : 'border-[#DFDDD6] bg-[#F7F6F3] text-[#5C5B57] hover:border-[#111111]'
          }`}
        >
          {descReady ? <Check size={13} weight="bold" /> : <span className="font-mono-tabular">3.</span>}
          Cerita
        </button>
      </div>

      {/* ERROR RECOVERY ALERT */}
      {formError ? (
        <div
          role="alert"
          className="mt-3 rounded-md border border-[#B91C1C] bg-[#FEF2F2] p-3.5 text-xs font-semibold text-[#B91C1C] space-y-2.5"
        >
          <div className="flex items-start gap-2">
            <Warning size={17} weight="bold" className="shrink-0 mt-0.5" />
            <span className="leading-snug">{formError}</span>
          </div>
          {missingField === 'photo' ? (
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="pressable cursor-pointer w-full min-h-[44px] rounded-md bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Camera size={16} weight="bold" />
              Buka Kamera Sekarang
            </button>
          ) : null}
        </div>
      ) : null}

      {/* PRIMARY ACTION BUTTON */}
      <div className="mt-4">
        <button
          type="submit"
          disabled={submitting}
          className={`pressable cursor-pointer w-full min-h-[56px] rounded-md text-white px-5 py-3.5 flex items-center justify-center gap-2 text-[15px] font-bold tracking-tight disabled:opacity-60 ${
            isPrivate || selectedCategory.isUrgent
              ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
              : 'bg-[#111111] hover:bg-[#2B2B2B]'
          }`}
        >
          <PaperPlaneTilt size={19} weight="bold" />
          {submitting
            ? 'Sedang Mengirim...'
            : isPrivate
            ? 'Kirim Laporan Rahasia'
            : selectedCategory.isUrgent
            ? 'Kirim Laporan Darurat'
            : 'Kirim Laporan Umum'}
        </button>
      </div>
    </form>
  );
}
