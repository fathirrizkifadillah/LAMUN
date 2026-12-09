import { useCallback, useEffect, useRef, useState } from 'react';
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

  const [selectedCategory, setSelectedCategory] = useState<IncidentCategory>(
    village.categories[0]
  );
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
      setLocationError('Perangkat tidak mendukung GPS otomatis.');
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

  // Otomatis ambil titik GPS begitu halaman dibuka atau desa berganti
  useEffect(() => {
    setSelectedCategory(village.categories[0]);
    setLocation(null);
    setFormError(null);
    requestGps();
  }, [village, requestGps]);

  const handleSelectCategory = (cat: IncidentCategory) => {
    setSelectedCategory(cat);
    setIsAnonymous(cat.privacy === 'private_restricted');
    setFormError(null);
  };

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
        err instanceof Error ? err.message : 'Gagal memproses foto. Coba ambil ulang.'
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
      setFormError('Ambil foto kondisi kejadian terlebih dahulu.');
      return;
    }
    if (!location) {
      setFormError('Kunci titik lokasi GPS terlebih dahulu.');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Tulis keterangan singkat kondisi di lapangan.');
      return;
    }

    setSubmitting(true);
    try {
      if (!isAnonymous) {
        saveReporterProfile({
          name: reporterName.trim(),
          phone: reporterPhone.trim(),
        });
      }

      const record = await submitEmergencyReport({
        village,
        category: selectedCategory,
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
        err instanceof Error ? err.message : 'Gagal mengirim laporan. Coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isPrivate = selectedCategory.privacy === 'private_restricted';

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

      {/* BLOCK 1: INTEGRATED CAMERA VIEWFINDER + FUSED GPS STRIP */}
      <section aria-label="Foto dan titik lokasi" className="border border-[#DFDDD6] rounded-md bg-white overflow-hidden">
        {/* Camera Surface */}
        {photoLoading ? (
          <div className="h-52 bg-[#EFEEE9] flex flex-col items-center justify-center gap-2 px-4">
            <div className="h-2.5 w-36 rounded bg-[#DFDDD6] animate-pulse" />
            <div className="h-2 w-24 rounded bg-[#DFDDD6] animate-pulse" />
          </div>
        ) : photo ? (
          <div className="relative bg-[#111111]">
            <img
              src={photo.dataUrl}
              alt={`Foto ${selectedCategory.label}`}
              className="w-full h-56 object-cover"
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
          <div className="p-4 sm:p-5 bg-white">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="pressable cursor-pointer w-full min-h-[124px] rounded-md border border-dashed border-[#C5C2B8] bg-[#F7F6F3] hover:bg-[#EFEEE9] hover:border-[#111111] px-4 py-5 flex flex-col items-center justify-center gap-2 text-center"
            >
              <span className="w-11 h-11 rounded-md bg-[#111111] text-white flex items-center justify-center">
                <Camera size={22} weight="bold" />
              </span>
              <div>
                <div className="text-sm font-bold tracking-tight text-[#111111]">
                  Potret Kondisi Lapangan
                </div>
                <div className="text-xs text-[#5C5B57] mt-0.5">
                  Foto otomatis diperkecil agar cepat terkirim di sinyal lemah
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
                  Maks. ~200 KB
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
                  Aktifkan izin lokasi di browser atau gunakan titik wilayah:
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
            Jenis Kejadian
          </h2>
          <span className="font-mono-tabular text-[11px] text-[#5C5B57]">
            {isPrivate ? 'Jalur Privat' : `${selectedCategory.recipients.length} Pihak Tujuan`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6] rounded-md overflow-hidden">
          {village.categories.map((cat) => {
            const active = selectedCategory.id === cat.id;
            const catPrivate = cat.privacy === 'private_restricted';

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`pressable cursor-pointer text-left p-3.5 min-h-[78px] flex flex-col justify-between ${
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

        {/* Minimalist Routing Line (No Colored Callout Box) */}
        <div className="pt-1 flex items-start gap-2 text-xs text-[#5C5B57]">
          {isPrivate ? (
            <LockSimple size={15} weight="bold" className="text-[#B91C1C] shrink-0 mt-0.5" />
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-[#111111] shrink-0 mt-1.5" />
          )}
          <p className="leading-relaxed">
            <span className={isPrivate ? 'font-semibold text-[#B91C1C]' : 'font-semibold text-[#111111]'}>
              {isPrivate ? 'Hanya diteruskan secara tertutup ke: ' : 'Diteruskan ke: '}
            </span>
            {selectedCategory.recipients.join(', ')}.
          </p>
        </div>
      </section>

      {/* BLOCK 3: KETERANGAN & IDENTITAS */}
      <section aria-labelledby="desc-heading" className="mt-6 pt-6 border-t border-[#DFDDD6] space-y-4">
        <div className="space-y-2">
          <label
            id="desc-heading"
            htmlFor="report-desc"
            className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]"
          >
            Keterangan Kejadian
          </label>

          {/* Flat monochrome quick tags */}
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
            placeholder={`Tulis kondisi dan patokan terdekat di ${village.villageName}...`}
            className="w-full rounded-md border border-[#DFDDD6] bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#111111] placeholder:text-[#8A8882] focus:border-[#111111] focus:outline-none"
          />
        </div>

        {/* Reporter Identity — Flat Hairline Group */}
        <div className="pt-4 border-t border-[#DFDDD6] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111111]">Kirim Tanpa Nama (Anonim)</div>
              <div className="text-[11px] text-[#5C5B57]">
                Identitas tidak dicantumkan pada laporan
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
          className="pressable cursor-pointer w-full min-h-[54px] rounded-md bg-[#B91C1C] hover:bg-[#991B1B] text-white px-5 py-3 flex items-center justify-center gap-2 text-sm font-bold tracking-tight disabled:opacity-60"
        >
          <PaperPlaneTilt size={18} weight="bold" />
          {submitting
            ? 'Mengirim laporan...'
            : isPrivate
            ? 'Kirim Laporan Privat'
            : 'Kirim Laporan Darurat'}
        </button>
      </div>
    </form>
  );
}
