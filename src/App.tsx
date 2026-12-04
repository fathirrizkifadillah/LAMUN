import { useEffect, useState } from 'react';
import {
  ArrowsLeftRight,
  BookOpenText,
  Database,
  Megaphone,
  WifiSlash,
} from '@phosphor-icons/react';
import { ArchiveSimulator } from './components/ArchiveSimulator';
import { GuidebookView } from './components/GuidebookView';
import { ReportForm } from './components/ReportForm';
import { ReportSuccess } from './components/ReportSuccess';
import { DEFAULT_VILLAGE_ID, VILLAGES } from './config/villages';
import type { BeforeInstallPromptEvent } from './lib/pwa';
import {
  addVillageReport,
  loadVillageReports,
  updateVillageReportStatus,
} from './lib/reportStore';
import type { ReportRecord, ReportStatus } from './types/lamun';

type ActiveTab = 'lapor' | 'simulasi' | 'panduan';

function getInitialVillageId(): string {
  const param = new URLSearchParams(window.location.search).get('desa');
  if (param && VILLAGES[param]) return param;
  return VILLAGES[DEFAULT_VILLAGE_ID] ? DEFAULT_VILLAGE_ID : 'muncang';
}

export function App() {
  const [villageId, setVillageId] = useState<string>(getInitialVillageId);
  const village = VILLAGES[villageId] ?? VILLAGES.muncang;

  const [activeTab, setActiveTab] = useState<ActiveTab>('lapor');
  const [lastSubmitted, setLastSubmitted] = useState<ReportRecord | null>(null);
  const [reports, setReports] = useState<ReportRecord[]>(() =>
    loadVillageReports(VILLAGES[getInitialVillageId()] ?? VILLAGES.muncang)
  );
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );

  useEffect(() => {
    setReports(loadVillageReports(village));
    setLastSubmitted(null);
    document.title = `${village.appShortName} — ${village.appFullName}`;
  }, [village]);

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

  const handleToggleVillage = () => {
    const ids = Object.keys(VILLAGES);
    const idx = ids.indexOf(village.id);
    const nextId = ids[(idx + 1) % ids.length];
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

  const handleChangeStatus = (reportId: string, nextStatus: ReportStatus) => {
    const updated = updateVillageReportStatus(village.id, reportId, nextStatus);
    setReports(updated);
  };

  const handleTriggerInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F4F4F0] text-[#111315]">
      {/* Grounded Civic Header */}
      <header className="sticky top-0 z-30 bg-[#F4F4F0]/95 backdrop-blur-sm border-b border-[#D6D3CD]">
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: village.accentHex }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
                <circle
                  cx="16"
                  cy="15"
                  r="11.5"
                  stroke="#FED7AA"
                  strokeWidth="1.5"
                  strokeDasharray="3 2.5"
                  opacity="0.7"
                />
                <path
                  d="M16 6.5C12.1 6.5 9 9.6 9 13.5C9 18.7 16 25.5 16 25.5C16 25.5 23 18.7 23 13.5C23 9.6 19.9 6.5 16 6.5Z"
                  fill="#FFFFFF"
                />
                <circle cx="16" cy="13.5" r="2.8" fill={village.accentHex} />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-display text-base font-extrabold tracking-tight text-[#111315] truncate">
                  {village.appShortName} · {village.appFullName}
                </h1>
              </div>
              <p className="text-[11px] font-medium text-[#4B5563] truncate">
                {village.districtInfo}
              </p>
            </div>
          </div>

          {/* Multi-Desa Config Switcher (Demonstrating 1-Repo Architecture) */}
          <button
            type="button"
            onClick={handleToggleVillage}
            title="Ganti config desa untuk demo multi-desa dalam 1 repo"
            className="tactile-btn cursor-pointer shrink-0 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white border border-[#D6D3CD] hover:border-[#111315] flex items-center gap-1.5 text-[11px] font-bold text-[#111315]"
          >
            <ArrowsLeftRight size={14} weight="bold" className="text-[#C2410C]" />
            <span>{village.id === 'muncang' ? 'Desa 1/2' : 'Desa 2/2'}</span>
          </button>
        </div>

        {!isOnline ? (
          <div className="bg-[#FEF2F2] border-t border-[#FECACA] px-4 py-1.5 text-[11px] font-bold text-[#991B1B] flex items-center justify-center gap-1.5">
            <WifiSlash size={14} weight="bold" />
            Koneksi offline — form tetap aktif dalam mode PWA lokal
          </div>
        ) : null}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 pt-5">
        {activeTab === 'lapor' ? (
          lastSubmitted ? (
            <ReportSuccess
              village={village}
              report={lastSubmitted}
              onOpenSimulator={() => switchTab('simulasi')}
              onCreateAnother={() => setLastSubmitted(null)}
            />
          ) : (
            <ReportForm village={village} onSubmitted={handleSubmitted} />
          )
        ) : activeTab === 'simulasi' ? (
          <ArchiveSimulator
            village={village}
            reports={reports}
            onChangeStatus={handleChangeStatus}
          />
        ) : (
          <GuidebookView
            village={village}
            installPrompt={installPrompt}
            onTriggerInstall={handleTriggerInstall}
          />
        )}
      </main>

      {/* Ergonomic Bottom Navigation (3 Destinations, Touch Target >= 56px) */}
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-[#D6D3CD] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-xl mx-auto grid grid-cols-3">
          <button
            type="button"
            onClick={() => switchTab('lapor')}
            className={`tactile-btn cursor-pointer min-h-[58px] py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${
              activeTab === 'lapor' ? 'text-[#C2410C]' : 'text-[#4B5563]'
            }`}
          >
            <Megaphone
              size={21}
              weight={activeTab === 'lapor' ? 'fill' : 'bold'}
            />
            <span>Lapor Cepat</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('simulasi')}
            className={`tactile-btn cursor-pointer min-h-[58px] py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-bold relative ${
              activeTab === 'simulasi' ? 'text-[#C2410C]' : 'text-[#4B5563]'
            }`}
          >
            <Database
              size={21}
              weight={activeTab === 'simulasi' ? 'fill' : 'bold'}
            />
            <span>Simulasi Arsip</span>
            <span className="absolute top-1.5 right-[24%] min-w-[18px] h-[18px] px-1 rounded-full bg-[#111315] text-white font-mono-tabular text-[10px] flex items-center justify-center">
              {reports.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('panduan')}
            className={`tactile-btn cursor-pointer min-h-[58px] py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${
              activeTab === 'panduan' ? 'text-[#C2410C]' : 'text-[#4B5563]'
            }`}
          >
            <BookOpenText
              size={21}
              weight={activeTab === 'panduan' ? 'fill' : 'bold'}
            />
            <span>Panduan PWA</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default App;
