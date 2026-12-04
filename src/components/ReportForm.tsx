import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle,
  Crosshair,
  EyeSlash,
  Image as ImageIcon,
  LockKey,
  MapPin,
  PaperPlaneTilt,
  Radio,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  compressImageFile,
  formatBytes,
  generateDemoFieldPhoto,
} from '../lib/compressImage';
import {
  buildGoogleMapsUrl,
  loadReporterProfile,
  saveReporterProfile,
} from '../lib/reportStore';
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
  onSubmitted: (report: ReportRecord) => void;
}

export function ReportForm({ village, onSubmitted }: ReportFormProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<IncidentCategory>(
    village.categories[0]
  );
  const [photo, setPhoto] = useState<CompressionStats | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [location, setLocation] = useState<LocationFix | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState(() => loadReporterProfile().name);
  const [reporterPhone, setReporterPhone] = useState(() => loadReporterProfile().phone);
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Reset selected category and demo location when switching village config
  useEffect(() => {
    setSelectedCategory(village.categories[0]);
    setLocation(null);
    setLocationError(null);
    setFormError(null);
  }, [village]);

  // Automatically encourage anonymous mode when private category (KDRT / Kriminal) selected
  const handleSelectCategory = (cat: IncidentCategory) => {
    setSelectedCategory(cat);
    if (cat.privacy === 'private_restricted') {
      setIsAnonymous(true);
    } else {
      setIsAnonymous(false);
    }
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
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Gagal memproses foto. Coba pilih ulang.'
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleDemoPhoto = async () => {
    setPhotoLoading(true);
    setPhotoError(null);
    setFormError(null);
    try {
      const demo = await generateDemoFieldPhoto(selectedCategory.label, village.villageName);
      setPhoto(demo);
    } catch {
      setPhotoError('Gagal membuat foto uji lapangan.');
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleLockGps = () => {
    setLocationLoading(true);
    setLocationError(null);
    setFormError(null);

    if (!('geolocation' in navigator)) {
      setLocationLoading(false);
      setLocationError(
        'Browser ini tidak mendukung GPS. Gunakan titik contoh desa untuk simulasi.'
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          source: 'gps',
          label: `GPS Perangkat (±${Math.round(pos.coords.accuracy)} m)`,
          capturedAt: new Date().toISOString(),
        });
        setLocationLoading(false);
      },
      () => {
        setLocationLoading(false);
        setLocationError(
          'Izin GPS belum aktif atau sinyal tertahan. Kamu bisa coba ulang atau pakai titik wilayah desa.'
        );
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 15000 }
    );
  };

  const handleUseVillageFallbackLocation = () => {
    // Small realistic offset so consecutive test submissions look distinct
    const jitterLat = (Math.random() - 0.5) * 0.0024;
    const jitterLng = (Math.random() - 0.5) * 0.0024;
    setLocation({
      lat: Number((village.defaultCoords.lat + jitterLat).toFixed(6)),
      lng: Number((village.defaultCoords.lng + jitterLng).toFixed(6)),
      accuracyMeters: 15,
      source: 'village_fallback',
      label: `${village.defaultCoords.landmark} (Titik Simulasi)`,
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
      setFormError('Lampirkan foto kejadian (atau tekan "Pakai Foto Uji" untuk demo).');
      return;
    }

    if (!location) {
      setFormError('Kunci titik lokasi terlebih dahulu sebelum mengirim laporan.');
      return;
    }

    const cleanDesc = description.trim();
    if (cleanDesc.length < 5) {
      setFormError('Tulis keterangan singkat kondisi kejadian (minimal 5 huruf).');
      return;
    }

    setSubmitting(true);
    if (!isAnonymous) {
      saveReporterProfile({
        name: reporterName.trim(),
        phone: reporterPhone.trim(),
      });
    }

    // Brief realistic dispatch delay for feedback clarity
    await new Promise((r) => setTimeout(r, 420));

    const now = new Date();
    const idSuffix = String(now.getMinutes()).padStart(2, '0') + String(now.getSeconds()).padStart(2, '0');
    const reportId = `${village.appShortName}-${now.getFullYear().toString().slice(-2)}${String(
      now.getMonth() + 1
    ).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${idSuffix}`;

    const isPrivate = selectedCategory.privacy === 'private_restricted';
    const record: ReportRecord = {
      id: reportId,
      villageId: village.id,
      createdAt: now.toISOString(),
      categoryId: selectedCategory.id,
      categoryLabel: selectedCategory.label,
      privacy: selectedCategory.privacy,
      recipients: selectedCategory.recipients,
      description: cleanDesc,
      reporterName: isAnonymous ? 'Pelapor Rahasia' : reporterName.trim() || 'Warga Setempat',
      reporterPhone: isAnonymous ? '-' : reporterPhone.trim() || '-',
      isAnonymous,
      location,
      photo,
      drivePath: isPrivate
        ? `${village.driveFolderPath}/_PRIVAT_${selectedCategory.id.toUpperCase()}`
        : `${village.driveFolderPath}/${selectedCategory.label.replace(/\s+/g, '_')}`,
      telegramTarget: isPrivate
        ? village.telegramPrivateChannel
        : village.telegramPublicGroup,
      status: 'Menunggu',
    };

    setSubmitting(false);
    onSubmitted(record);
  };

  const isPrivateCategory = selectedCategory.privacy === 'private_restricted';

  return (
    <form onSubmit={handleSubmit} className="animate-panel-enter space-y-6 pb-28">
      {/* Intro Strip */}
      <div className="border-l-4 border-[#C2410C] bg-white px-4 py-3 border-y border-r border-[#D6D3CD] rounded-r-xl">
        <p className="font-display text-base font-bold text-[#111315]">
          Lapor Kejadian Darurat Tanpa Login
        </p>
        <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
          Foto otomatis dikompres agar tembus sinyal lemah, lalu langsung masuk ke arsip{' '}
          <span className="font-semibold text-[#111315]">{village.villageName}</span> &amp;{' '}
          Telegram pihak terkait.
        </p>
      </div>

      {/* STEP 1: KATEGORI */}
      <section aria-labelledby="step-category" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="step-category" className="font-display text-sm font-bold uppercase tracking-wide text-[#111315]">
            1. Pilih Jenis Kejadian
          </h2>
          <span className="font-mono-tabular text-[11px] font-semibold text-[#4B5563]">
            Wajib · 1 ketukan
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {village.categories.map((cat) => {
            const active = selectedCategory.id === cat.id;
            const catPrivate = cat.privacy === 'private_restricted';

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`tactile-btn cursor-pointer text-left p-3.5 rounded-xl border min-h-[76px] flex flex-col justify-between ${
                  active
                    ? catPrivate
                      ? 'bg-[#FEF2F2] border-[#991B1B] ring-1 ring-[#991B1B]'
                      : 'bg-[#FFF7ED] border-[#C2410C] ring-1 ring-[#C2410C]'
                    : 'bg-white border-[#D6D3CD] hover:border-[#9CA3AF]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${
                      active
                        ? catPrivate
                          ? 'bg-[#991B1B] text-white'
                          : 'bg-[#C2410C] text-white'
                        : 'bg-[#EBEAE4] text-[#111315]'
                    }`}
                  >
                    <CategoryIcon name={cat.icon} size={20} />
                  </span>
                  {catPrivate ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B] text-[10px] font-bold uppercase tracking-wide">
                      <LockKey size={11} weight="bold" />
                      Privat
                    </span>
                  ) : null}
                </div>

                <div className="mt-2.5">
                  <div className="font-display text-sm font-bold text-[#111315] leading-tight">
                    {cat.label}
                  </div>
                  <div className="text-[11px] text-[#4B5563] mt-0.5 leading-snug">
                    {cat.shortHint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Dynamic Routing Transparency Box */}
        <div
          className={`rounded-xl px-3.5 py-2.5 border text-xs leading-relaxed flex items-start gap-2.5 ${
            isPrivateCategory
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
              : 'bg-[#F0F9FF] border-[#BAE6FD] text-[#0C4A6E]'
          }`}
        >
          {isPrivateCategory ? (
            <LockKey size={18} weight="bold" className="shrink-0 mt-0.5 text-[#991B1B]" />
          ) : (
            <Radio size={18} weight="bold" className="shrink-0 mt-0.5 text-[#0369A1]" />
          )}
          <div>
            <span className="font-bold">
              {isPrivateCategory ? 'Jalur Privat Terbatas: ' : 'Tujuan Siaga Otomatis: '}
            </span>
            {selectedCategory.recipients.join(' · ')}
            {isPrivateCategory
              ? ' (tidak disebarkan ke grup umum/warga).'
              : '.'}
          </div>
        </div>
      </section>

      {/* STEP 2: FOTO BUKTI + KOMPRESI REAL */}
      <section aria-labelledby="step-photo" className="pt-4 border-t border-[#D6D3CD] space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="step-photo" className="font-display text-sm font-bold uppercase tracking-wide text-[#111315]">
            2. Foto Kondisi Kejadian
          </h2>
          <span className="font-mono-tabular text-[11px] font-semibold text-[#15803D]">
            Auto-kompres &lt;250 KB
          </span>
        </div>

        {/* Hidden real file inputs */}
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

        {photoLoading ? (
          <div className="rounded-xl border border-[#D6D3CD] bg-white p-4 space-y-3">
            <div className="h-40 w-full rounded-lg bg-[#EBEAE4] animate-pulse" />
            <div className="h-4 w-2/3 rounded bg-[#EBEAE4] animate-pulse" />
          </div>
        ) : photo ? (
          <div className="rounded-xl border border-[#D6D3CD] bg-white overflow-hidden">
            <div className="relative">
              <img
                src={photo.dataUrl}
                alt={`Pratinjau foto ${selectedCategory.label}`}
                className="w-full h-52 object-cover bg-[#111315]"
              />
              <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111315]/85 text-white text-[11px] font-semibold">
                <CheckCircle size={14} weight="bold" className="text-emerald-400" />
                Siap kirim (sinyal lemah aman)
              </div>
            </div>

            <div className="p-3 bg-[#FAFAF8] border-t border-[#D6D3CD] flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono-tabular text-xs text-[#111315]">
                <span className="line-through text-[#6B7280] mr-1.5">
                  {formatBytes(photo.originalBytes)}
                </span>
                <span className="font-bold text-[#15803D]">
                  {formatBytes(photo.compressedBytes)}
                </span>
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
                  Hemat {photo.savingsPercent}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="tactile-btn cursor-pointer text-xs font-bold text-[#C2410C] px-2.5 py-1.5 rounded-lg hover:bg-orange-50 min-h-[36px]"
              >
                Ganti Foto
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="tactile-btn cursor-pointer w-full min-h-[58px] rounded-xl bg-[#111315] hover:bg-[#272A2E] text-white px-4 py-3 flex items-center justify-center gap-2.5 font-display text-sm font-bold"
            >
              <Camera size={22} weight="bold" />
              Buka Kamera &amp; Potret Kejadian
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="tactile-btn cursor-pointer min-h-[48px] rounded-xl bg-white border border-[#D6D3CD] hover:border-[#9CA3AF] px-3 py-2 flex items-center justify-center gap-2 text-xs font-bold text-[#111315]"
              >
                <ImageIcon size={18} weight="bold" />
                Pilih dari Galeri
              </button>

              <button
                type="button"
                onClick={handleDemoPhoto}
                className="tactile-btn cursor-pointer min-h-[48px] rounded-xl bg-[#FFF7ED] border border-[#FDBA74] hover:bg-orange-100 px-3 py-2 flex items-center justify-center gap-1.5 text-xs font-bold text-[#9A3412]"
              >
                <Sparkle size={17} weight="bold" />
                Pakai Foto Uji
              </button>
            </div>
          </div>
        )}

        {photoError ? (
          <p className="text-xs font-semibold text-[#B91C1C] flex items-center gap-1.5">
            <WarningCircle size={16} weight="bold" />
            {photoError}
          </p>
        ) : null}
      </section>

      {/* STEP 3: AUTO SHARE-LOC GPS */}
      <section aria-labelledby="step-gps" className="pt-4 border-t border-[#D6D3CD] space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="step-gps" className="font-display text-sm font-bold uppercase tracking-wide text-[#111315]">
            3. Titik Lokasi (Auto Share-Loc)
          </h2>
          <span className="font-mono-tabular text-[11px] font-semibold text-[#4B5563]">
            Pin Google Maps
          </span>
        </div>

        {locationLoading ? (
          <div className="rounded-xl border border-[#D6D3CD] bg-white p-4 space-y-2.5">
            <div className="h-4 w-1/2 rounded bg-[#EBEAE4] animate-pulse" />
            <div className="h-3.5 w-3/4 rounded bg-[#EBEAE4] animate-pulse" />
          </div>
        ) : location ? (
          <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3.5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <MapPin size={20} weight="bold" className="text-[#15803D] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#14532D]">{location.label}</div>
                  <div className="font-mono-tabular text-xs font-semibold text-[#166534] mt-0.5">
                    {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLockGps}
                className="tactile-btn cursor-pointer text-xs font-bold text-[#15803D] underline underline-offset-2 shrink-0 min-h-[36px] px-2"
              >
                Perbarui
              </button>
            </div>

            <a
              href={buildGoogleMapsUrl(location.lat, location.lng)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] hover:underline"
            >
              Cek titik di Google Maps
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleLockGps}
              className="tactile-btn cursor-pointer min-h-[52px] rounded-xl bg-white border border-[#111315] hover:bg-[#EBEAE4] px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-bold text-[#111315]"
            >
              <Crosshair size={19} weight="bold" />
              Ambil Koordinat GPS HP
            </button>

            <button
              type="button"
              onClick={handleUseVillageFallbackLocation}
              className="tactile-btn cursor-pointer min-h-[52px] rounded-xl bg-[#EBEAE4] border border-[#D6D3CD] hover:bg-[#E2E0D8] px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-bold text-[#111315]"
            >
              <MapPin size={19} weight="bold" />
              Titik Contoh {village.villageName}
            </button>
          </div>
        )}

        {locationError ? (
          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#991B1B] space-y-2">
            <p className="font-semibold flex items-start gap-1.5">
              <WarningCircle size={16} weight="bold" className="shrink-0 mt-0.5" />
              <span>{locationError}</span>
            </p>
            <button
              type="button"
              onClick={handleUseVillageFallbackLocation}
              className="tactile-btn cursor-pointer text-xs font-bold underline underline-offset-2 text-[#991B1B]"
            >
              Pakai titik contoh {village.villageName} sekarang
            </button>
          </div>
        ) : null}
      </section>

      {/* STEP 4: KETERANGAN & IDENTITAS */}
      <section aria-labelledby="step-desc" className="pt-4 border-t border-[#D6D3CD] space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="step-desc" className="font-display text-sm font-bold uppercase tracking-wide text-[#111315]">
            4. Keterangan Singkat
          </h2>
          <span className="font-mono-tabular text-[11px] font-semibold text-[#4B5563]">
            Ketuk cepat / ketik
          </span>
        </div>

        {/* Quick panic chips */}
        <div className="flex flex-wrap gap-2">
          {selectedCategory.quickTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => appendQuickTag(tag)}
              className="tactile-btn cursor-pointer min-h-[36px] px-3 py-1.5 rounded-full bg-white border border-[#D6D3CD] hover:border-[#C2410C] text-xs font-semibold text-[#111315]"
            >
              + {tag}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="report-desc" className="block text-xs font-bold text-[#111315]">
            Ceritakan kondisi atau patokan terdekat
          </label>
          <textarea
            id="report-desc"
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setFormError(null);
            }}
            placeholder={`Contoh: Tebing longsor menutup jalan dekat ${village.defaultCoords.landmark}, butuh alat berat / evakuasi...`}
            className="w-full rounded-xl border border-[#D6D3CD] bg-white px-3.5 py-3 text-base sm:text-sm text-[#111315] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C]"
          />
          <p className="text-[11px] text-[#4B5563]">
            Tulis singkat saja agar petugas langsung paham situasi di lapangan.
          </p>
        </div>

        {/* Anonymous / Identity Toggle */}
        <div className="rounded-xl border border-[#D6D3CD] bg-white p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <EyeSlash size={18} weight="bold" className="text-[#4B5563]" />
              <div>
                <div className="text-xs font-bold text-[#111315]">Kirim Tanpa Nama (Anonim)</div>
                <div className="text-[11px] text-[#4B5563]">
                  Disarankan untuk kasus KDRT atau kriminal
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isAnonymous}
              onClick={() => setIsAnonymous((v) => !v)}
              className={`cursor-pointer relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-150 ${
                isAnonymous
                  ? 'bg-[#991B1B] border-[#991B1B]'
                  : 'bg-[#D6D3CD] border-[#D6D3CD]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
                  isAnonymous ? 'translate-x-6' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {!isAnonymous ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EBEAE4]">
              <div className="space-y-1">
                <label htmlFor="reporter-name" className="block text-xs font-bold text-[#111315]">
                  Nama Pelapor (Opsional)
                </label>
                <input
                  id="reporter-name"
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Contoh: Ibu Siti Aminah"
                  className="w-full min-h-[44px] rounded-lg border border-[#D6D3CD] bg-[#FAFAF8] px-3 text-base sm:text-sm text-[#111315] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C2410C]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="reporter-phone" className="block text-xs font-bold text-[#111315]">
                  No. WhatsApp (Opsional)
                </label>
                <input
                  id="reporter-phone"
                  type="tel"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="08xx-xxxx-xxxx"
                  className="w-full min-h-[44px] rounded-lg border border-[#D6D3CD] bg-[#FAFAF8] px-3 text-base sm:text-sm font-mono-tabular text-[#111315] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C2410C]"
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {formError ? (
        <div
          role="alert"
          className="rounded-xl bg-[#FEF2F2] border border-[#DC2626] px-4 py-3 text-xs font-bold text-[#991B1B] flex items-center gap-2"
        >
          <WarningCircle size={18} weight="bold" className="shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      {/* THUMB-ZONE PRIMARY SUBMIT CTA */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={submitting}
          className={`tactile-btn cursor-pointer w-full min-h-[58px] rounded-xl px-5 py-3.5 flex items-center justify-center gap-2.5 font-display text-base font-extrabold text-white shadow-sm disabled:opacity-60 ${
            isPrivateCategory
              ? 'bg-[#991B1B] hover:bg-[#7F1D1D]'
              : 'bg-[#C2410C] hover:bg-[#9A3412]'
          }`}
        >
          <PaperPlaneTilt size={21} weight="bold" />
          {submitting
            ? 'Mengirim ke Arsip & Telegram...'
            : isPrivateCategory
            ? `Kirim Privat ke ${selectedCategory.recipients.length} Pihak`
            : `Kirim Laporan ke ${selectedCategory.recipients.length} Pihak`}
        </button>
      </div>
    </form>
  );
}
