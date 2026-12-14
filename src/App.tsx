import { useCallback, useEffect, useState } from 'react';
import { Download, FolderGit2, Layers, Menu, Newspaper, Sparkles, X } from 'lucide-react';
import { ArchitectStudio } from './components/ArchitectStudio';
import { BundleInspector } from './components/BundleInspector';
import { EditorialPortalPreview } from './components/EditorialPortalPreview';
import { ExportDeploy } from './components/ExportDeploy';
import type {
  ArchitectBlueprint,
  BundleConfig,
  BundlePreviewResponse,
  ExportScope,
} from './types/bvai';

type WorkspaceTab = 'architect' | 'editorial' | 'bundle' | 'deploy';

const INITIAL_CONFIG: BundleConfig = {
  queueMode: 'both',
  ttsOrder: ['sarvam', 'edge', 'google', 'elevenlabs'],
  youtubeAutoPublish: true,
  youtubeDefaultPrivacy: 'public',
  flaggedHandling: 'upload_unlisted',
  voiceLufs: -16.0,
  musicRelativeDb: -22.0,
  resolution: '1080x1920',
  targetWpm: 149,
  enableTelegramAlerts: true,
  enableSupabaseSync: true,
};

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; subtitle: string; icon: typeof Sparkles }> = [
  {
    id: 'architect',
    label: 'Architect Studio',
    subtitle: 'Gemini blueprint & 9:16 preview',
    icon: Sparkles,
  },
  {
    id: 'editorial',
    label: 'Editorial Portal',
    subtitle: 'NYT/Reuters/BBC Bangla preview',
    icon: Newspaper,
  },
  {
    id: 'bundle',
    label: 'Bundle & Config',
    subtitle: 'Dual worker, TTS & code inspector',
    icon: Layers,
  },
  {
    id: 'deploy',
    label: 'Export & Deploy',
    subtitle: 'ZIP archive & GitHub repo push',
    icon: FolderGit2,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('architect');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [config, setConfig] = useState<BundleConfig>(INITIAL_CONFIG);
  const [exportScope, setExportScope] = useState<ExportScope>('platform');
  const [preview, setPreview] = useState<BundlePreviewResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [blueprint, setBlueprint] = useState<ArchitectBlueprint | null>(() => {
    try {
      const saved = window.localStorage.getItem('bvai_last_blueprint');
      return saved ? (JSON.parse(saved) as ArchitectBlueprint) : null;
    } catch {
      return null;
    }
  });

  const refreshPreview = useCallback(async (cfg: BundleConfig, scope: ExportScope) => {
    setLoadingPreview(true);
    try {
      const res = await fetch('/api/bundle/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cfg, exportScope: scope }),
      });
      if (res.ok) {
        const data = (await res.json()) as BundlePreviewResponse;
        setPreview(data);
      }
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    refreshPreview(config, exportScope);
  }, [config, exportScope, refreshPreview]);

  const handleDownloadZip = async () => {
    setZipError(null);
    setDownloadingZip(true);
    try {
      const res = await fetch('/api/bundle/zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...config, exportScope }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Failed to generate ZIP archive' }));
        throw new Error(err.error || 'Failed to generate ZIP archive');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        preview?.archiveName ||
        (exportScope === 'platform' ? 'bvai-platform-upgrade-v2.zip' : 'bvai-vps-pipeline-v2.zip');
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setZipError(err instanceof Error ? err.message : 'ZIP download failed');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleSaveBlueprint = (bp: ArchitectBlueprint) => {
    setBlueprint(bp);
    try {
      window.localStorage.setItem('bvai_last_blueprint', JSON.stringify(bp));
    } catch {
      // Ignore storage quota errors
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-[#0B111E] text-[#F8FAFC] flex">
      {/* Desktop Sidebar Rail (256px) */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-white/[0.08] bg-[#0E1525] flex-col justify-between p-4">
        <div className="space-y-6">
          <div className="px-2 pt-1">
            <div className="text-base font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap">
              BVAI Studio
            </div>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Zero-Docker Broadcast DevOps
            </p>
          </div>

          <nav className="space-y-1" aria-label="Workspace Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-md flex items-start gap-3 transition-colors ${
                    isActive
                      ? 'bg-[#161F30] text-[#F8FAFC] border border-white/[0.08]'
                      : 'text-[#94a3b8] hover:text-[#F8FAFC] hover:bg-white/[0.03] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-[#D4AF37]' : 'text-[#64748b]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium leading-tight">{item.label}</div>
                    <div className="text-[11px] text-[#64748b] mt-0.5 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 rounded-md bg-[#111827] border border-white/[0.08] text-xs space-y-1.5">
          <div className="font-medium text-[#E2E8F0]">Locked Production Spec</div>
          <div className="font-mono tabular-nums text-[11px] text-[#94a3b8] space-y-0.5">
            <div>Format: {config.resolution} @ 30fps</div>
            <div>Audio: {config.voiceLufs} LUFS / {config.musicRelativeDb} dB</div>
            <div>Narration: {config.targetWpm} WPM · 0.92x</div>
            <div>Queue: {config.queueMode}</div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#0E1525] border-r border-white/[0.08] p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-[#F8FAFC]">BVAI Studio</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-[#94a3b8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-md flex items-center gap-3 text-sm ${
                      isActive ? 'bg-[#161F30] text-[#D4AF37]' : 'text-[#94a3b8]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, Primary ZIP Download CTA on right */}
        <header className="h-14 px-4 lg:px-6 border-b border-white/[0.08] bg-[#0E1525] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded border border-white/[0.08] text-[#CBD5E1]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#94a3b8] whitespace-nowrap">BVAI Console</span>
              <span className="text-[#64748b]" aria-hidden="true">/</span>
              <span className="font-semibold text-[#F8FAFC] truncate">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloadingZip}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-[#0B111E] bg-[#D4AF37] rounded-md hover:bg-[#e0be4c] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingZip ? 'Building ZIP...' : 'Download ZIP'}
            </button>
          </div>
        </header>

        {zipError && (
          <div
            role="alert"
            className="mx-4 lg:mx-6 mt-4 px-4 py-2.5 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-md"
          >
            {zipError}
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeTab === 'architect' && (
            <ArchitectStudio
              targetWpm={config.targetWpm}
              blueprint={blueprint}
              onBlueprintGenerated={handleSaveBlueprint}
            />
          )}
          {activeTab === 'editorial' && <EditorialPortalPreview blueprint={blueprint} />}
          {activeTab === 'bundle' && (
            <BundleInspector
              config={config}
              onChangeConfig={setConfig}
              exportScope={exportScope}
              onChangeExportScope={setExportScope}
              preview={preview}
              loadingPreview={loadingPreview}
            />
          )}
          {activeTab === 'deploy' && (
            <ExportDeploy
              config={config}
              exportScope={exportScope}
              onChangeExportScope={setExportScope}
              preview={preview}
              downloadingZip={downloadingZip}
              onDownloadZip={handleDownloadZip}
            />
          )}
        </main>
      </div>
    </div>
  );
}
