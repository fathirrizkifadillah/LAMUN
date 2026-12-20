import { useEffect, useState } from 'react';
import {
  BookOpen,
  ClockCounterClockwise,
  Megaphone,
  PhoneCall,
  SlidersHorizontal,
  WifiSlash,
} from '@phosphor-icons/react';
import { EmergencyCallModal } from './components/EmergencyCallModal';
import { GuidebookView } from './components/GuidebookView';
import { HistoryView } from './components/HistoryView';
import { OperatorModal } from './components/OperatorModal';
import { ReportForm } from './components/ReportForm';
import { ReportSuccess } from './components/ReportSuccess';
import { API_ENDPOINT, DEFAULT_VILLAGE_ID, VILLAGES } from './config/villages';
import type { BeforeInstallPromptEvent } from './lib/pwa';
import {
  addVillageReport,
  clearVillageReports,
  loadVillageReports,
  replaceVillageReport,
  updateVillageReportStatus,
} from './lib/reportStore';
import { retryQueuedReport } from './lib/submitReport';
import type { ReportRecord, ReportStatus } from './types/lamun';

type ActiveTab = 'lapor' | 'riwayat' | 'panduan';

function getInitialVillageId(): string {
  const param = new URLSearchParams(window.location.search).get('desa');
  if (param && VILLAGES[param]) return param;
  return VILLAGES[DEFAULT_VILLAGE_ID] ? DEFAULT_VILLAGE_ID : 'muncang';
}

function getInitialOperatorMode(): boolean {
  return new URLSearchParams(window.location.search).get('operator') === '1';
}

export function App() {
  const [villageId, setVillageId] = useState<string>(getInitialVillageId);
  const village = VILLAGES[villageId] ?? VILLAGES.muncang;

  const [activeTab, setActiveTab] = useState<ActiveTab>('lapor');
  const [operatorMode, setOperatorMode] = useState<boolean>(getInitialOperatorMode);
  const [operatorModalOpen, setOperatorModalOpen] = useState<boolean>(false);
  const [emergencyCallOpen, setEmergencyCallOpen] = useState<boolean>(false);
  const [lastSubmitted, setLastSubmitted] = useState<ReportRecord | null>(null);
  const [reports, setReports] = useState<ReportRecord[]>(() =>
    loadVillageReports(getInitialVillageId())
  );
  const [retryingIds, setRetryingIds] = useState<string[]>([]);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );

  useEffect(() => {
    setReports(loadVillageReports(village.id));
    setLastSubmitted(null);
    document.title = `${village.appShortName} — ${village.appFullName}`;
  }, [village]);

  // Normalisasi path tak dikenal (SPA fallback) kembali ke / tanpa menghilangkan query ?desa=
  useEffect(() => {
    if (window.location.pathname !== '/' && !window.location.pathname.endsWith('.html')) {
      window.history.replaceState({}, '', `/${window.location.search}`);
    }
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => setInstallPrompt(null);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const switchTab = (next: ActiveTab) => {
    setActiveTab(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleSelectVillage = (nextId: string) => {
    if (!VILLAGES[nextId]) return;
    setVillageId(nextId);
    const url = new URL(window.location.href);
    url.searchParams.set('desa', nextId);
    window.history.replaceState({}, '', url.toString());
  };

  const handleSubmitted = (record: ReportRecord) => {
    const updated = addVillageReport(village.id, record);
    setReports(updated);
    setLastSubmitted(record);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSyncStatus = (
    reportId: string,
    nextStatus: ReportStatus,
    officerNote?: string
  ) => {
    const updated = updateVillageReportStatus(
      village.id,
      reportId,
      nextStatus,
      officerNote
    );
    setReports(updated);
  };

  const handleRetryQueued = async (queued: ReportRecord) => {
    if (retryingIds.includes(queued.id)) return;
    setRetryFeedback(null);
    setRetryingIds((prev) => [...prev, queued.id]);
    try {
      const sent = await retryQueuedReport(village, queued);
      const updated = replaceVillageReport(village.id, queued.id, sent);
      setReports(updated);
      setRetryFeedback(`Laporan ${sent.id} berhasil dikirim ulang.`);
    } catch (err) {
      setRetryFeedback(
        err instanceof Error
          ? err.message
          : 'Sinyal masih belum stabil. Coba kirim ulang sebentar lagi.'
      );
    } finally {
      setRetryingIds((prev) => prev.filter((id) => id !== queued.id));
    }
  };

  const handleClearReports = () => {
    clearVillageReports(village.id);
    setReports([]);
    setLastSubmitted(null);
  };

  const handleTriggerInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F7F6F3] text-[#111111]">
      {/* Mobile Sticky Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#F7F6F3]/95 backdrop-blur-sm border-b border-[#DFDDD6]">
        <div className="max-w-[540px] mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#111111] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
                <path
                  d="M12 2.5C8.1 2.5 5 5.6 5 9.5C5 14.5 12 21.5 12 21.5C12 21.5 19 14.5 19 9.5C19 5.6 15.9 2.5 12 2.5Z"
                  fill="#FFFFFF"
                />
                <circle cx="12" cy="9.5" r="2.6" fill="#B91C1C" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-extrabold tracking-tight text-[#111111] shrink-0">
                  {village.appShortName}
                </span>
                <span className="text-[#C5C2B8] shrink-0">/</span>
                <span className="text-xs font-semibold text-[#5C5B57] truncate">
                  {village.villageName}
                </span>
              </div>
              <p className="text-xs text-[#5C5B57] truncate leading-tight">
                {village.districtInfo}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEmergencyCallOpen(true)}
            className="pressable cursor-pointer shrink-0 min-h-[44px] px-2.5 sm:px-3 rounded-md border border-[#DFDDD6] bg-white hover:border-[#B91C1C] text-xs font-bold text-[#B91C1C] inline-flex items-center gap-1"
          >
            <PhoneCall size={15} weight="bold" />
            <span>Telepon</span>
          </button>
        </div>

        {!isOnline ? (
          <div className="bg-[#111111] text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-1.5">
            <WifiSlash size={14} weight="bold" />
            Sedang offline — laporan akan disimpan di HP ini dulu
          </div>
        ) : null}
      </header>

      {/* Main Layout: Asymmetric Split on Desktop, Single Column on Mobile */}
      <div className="flex-1 w-full max-w-[1060px] mx-auto px-4 lg:px-8 lg:py-10 lg:grid lg:grid-cols-[340px_1fr] lg:gap-12 items-start">
        {/* Desktop Left Rail */}
        <aside className="hidden lg:flex flex-col sticky top-10 space-y-8 pr-6 border-r border-[#DFDDD6] min-h-[calc(100dvh-5rem)] justify-between">
          <div className="space-y-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-md bg-[#111111] flex items-center justify-center"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
                    <path
                      d="M12 2.5C8.1 2.5 5 5.6 5 9.5C5 14.5 12 21.5 12 21.5C12 21.5 19 14.5 19 9.5C19 5.6 15.9 2.5 12 2.5Z"
                      fill="#FFFFFF"
                    />
                    <circle cx="12" cy="9.5" r="2.6" fill="#B91C1C" />
                  </svg>
                </div>
                <div className="font-mono-tabular text-[11px] font-semibold uppercase tracking-widest text-[#5C5B57] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#B91C1C]" />
                  Siaga 24 Jam
                </div>
              </div>

              <div>
                <h1 className="text-3xl font-extrabold tracking-[-0.03em] leading-none text-[#111111]">
                  {village.appFullName}
                </h1>
                <p className="text-sm text-[#5C5B57] mt-2 leading-relaxed">
                  Layanan pelaporan umum dan laporan rahasia warga {village.villageName} (
                  {village.districtInfo}). Foto dan koordinat GPS diteruskan langsung ke
                  dusun, perangkat desa, dan pihak terkait.
                </p>
              </div>
            </div>

            <nav aria-label="Navigasi desktop" className="space-y-1">
              <button
                type="button"
                onClick={() => switchTab('lapor')}
                className={`pressable cursor-pointer w-full min-h-[44px] px-3 rounded-md flex items-center justify-between text-sm font-semibold ${
                  activeTab === 'lapor'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#5C5B57] hover:bg-[#EFEEE9] hover:text-[#111111]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Megaphone size={17} weight="bold" />
                  Buat Laporan
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('riwayat')}
                className={`pressable cursor-pointer w-full min-h-[44px] px-3 rounded-md flex items-center justify-between text-sm font-semibold ${
                  activeTab === 'riwayat'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#5C5B57] hover:bg-[#EFEEE9] hover:text-[#111111]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <ClockCounterClockwise size={17} weight="bold" />
                  Riwayat &amp; Lacak Status
                </span>
                {reports.length > 0 ? (
                  <span
                    className={`font-mono-tabular text-xs ${
                      activeTab === 'riwayat' ? 'text-white/80' : 'text-[#5C5B57]'
                    }`}
                  >
                    {reports.length}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => switchTab('panduan')}
                className={`pressable cursor-pointer w-full min-h-[44px] px-3 rounded-md flex items-center justify-between text-sm font-semibold ${
                  activeTab === 'panduan'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#5C5B57] hover:bg-[#EFEEE9] hover:text-[#111111]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <BookOpen size={17} weight="bold" />
                  Panduan &amp; Pasang di HP
                </span>
              </button>

              <button
                type="button"
                onClick={() => setEmergencyCallOpen(true)}
                className="pressable cursor-pointer w-full min-h-[44px] px-3 rounded-md border border-[#DFDDD6] bg-white hover:border-[#B91C1C] flex items-center justify-between text-sm font-semibold text-[#B91C1C] mt-3"
              >
                <span className="inline-flex items-center gap-2.5">
                  <PhoneCall size={17} weight="bold" />
                  Telepon Darurat (112)
                </span>
              </button>
            </nav>
          </div>

          <div className="pt-6 border-t border-[#DFDDD6] space-y-3 text-xs text-[#5C5B57]">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#111111]">
                {API_ENDPOINT ? 'Layanan Siaga Aktif' : 'Mode Uji Lokal'}
              </div>
              <p className="text-xs leading-relaxed">
                Laporan langsung diteruskan ke perangkat {village.villageName} dan instansi terkait.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOperatorModalOpen(true)}
              className="pressable cursor-pointer min-h-[44px] px-2.5 -ml-2.5 rounded-md text-xs font-semibold text-[#5C5B57] hover:text-[#111111] hover:bg-[#EFEEE9] inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal size={14} weight="bold" />
              Pengaturan Pengelola
            </button>
          </div>
        </aside>

        {/* Main Active Surface */}
        <main className="w-full max-w-[540px] mx-auto lg:mx-0 pt-4 lg:pt-0">
          {activeTab === 'lapor' ? (
            lastSubmitted ? (
              <ReportSuccess
                village={village}
                report={lastSubmitted}
                onOpenHistory={() => switchTab('riwayat')}
                onCreateAnother={() => setLastSubmitted(null)}
              />
            ) : (
              <ReportForm
                village={village}
                operatorMode={operatorMode}
                onSubmitted={handleSubmitted}
              />
            )
          ) : activeTab === 'riwayat' ? (
            <HistoryView
              village={village}
              reports={reports}
              operatorMode={operatorMode}
              retryingIds={retryingIds}
              retryFeedback={retryFeedback}
              onRetryQueued={handleRetryQueued}
              onSyncStatus={handleSyncStatus}
              onGoToReport={() => switchTab('lapor')}
            />
          ) : (
            <GuidebookView
              village={village}
              installPrompt={installPrompt}
              onTriggerInstall={handleTriggerInstall}
              onOpenOperator={() => setOperatorModalOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-t border-[#DFDDD6] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-[540px] mx-auto grid grid-cols-3">
          <button
            type="button"
            onClick={() => switchTab('lapor')}
            className={`pressable cursor-pointer min-h-[58px] py-2 flex flex-col items-center justify-center gap-1 text-xs font-bold ${
              activeTab === 'lapor' ? 'text-[#111111]' : 'text-[#5C5B57]'
            }`}
          >
            <Megaphone size={20} weight={activeTab === 'lapor' ? 'fill' : 'bold'} />
            <span>Lapor</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('riwayat')}
            className={`pressable cursor-pointer min-h-[58px] py-2 flex flex-col items-center justify-center gap-1 text-xs font-bold relative ${
              activeTab === 'riwayat' ? 'text-[#111111]' : 'text-[#5C5B57]'
            }`}
          >
            <ClockCounterClockwise
              size={20}
              weight={activeTab === 'riwayat' ? 'fill' : 'bold'}
            />
            <span>Riwayat</span>
            {reports.length > 0 ? (
              <span className="absolute top-1.5 right-[23%] min-w-[18px] h-[18px] px-1 rounded-sm bg-[#111111] text-white font-mono-tabular text-[11px] font-bold flex items-center justify-center">
                {reports.length}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => switchTab('panduan')}
            className={`pressable cursor-pointer min-h-[58px] py-2 flex flex-col items-center justify-center gap-1 text-xs font-bold ${
              activeTab === 'panduan' ? 'text-[#111111]' : 'text-[#5C5B57]'
            }`}
          >
            <BookOpen size={20} weight={activeTab === 'panduan' ? 'fill' : 'bold'} />
            <span>Panduan</span>
          </button>
        </div>
      </nav>

      {/* Emergency Direct Voice Call Sheet */}
      <EmergencyCallModal
        open={emergencyCallOpen}
        village={village}
        onClose={() => setEmergencyCallOpen(false)}
      />

      {/* Discreet Operator Modal */}
      <OperatorModal
        open={operatorModalOpen}
        village={village}
        operatorMode={operatorMode}
        latestReport={reports[0] ?? null}
        onClose={() => setOperatorModalOpen(false)}
        onSelectVillage={handleSelectVillage}
        onToggleOperatorMode={() => setOperatorMode((v) => !v)}
        onClearLocalReports={handleClearReports}
      />
    </div>
  );
}

export default App;
