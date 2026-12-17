import { useCallback, useEffect, useMemo, useState } from 'react';
import { Moon, Radio, Sun } from 'lucide-react';
import type {
  AdminRoleName,
  BroadcastPackageRecord,
  ComplianceAuditLogRecord,
  FieldSubmissionRecord,
  KillSwitchKey,
  KillSwitchRecord,
  RbacRoleRecord,
} from '../server/types';
import { ARTICLES, type NewsArticle } from './data/newsroomData';
import { AdminApp } from './components/AdminApp';
import type { MemorySnapshot, SchedulerStatus } from './components/AgentMemoryDesk';
import { AudioMiniPlayer } from './components/AudioMiniPlayer';
import { PortalView } from './components/PortalView';
import { ReporterApp } from './components/ReporterApp';
import { StudioApp } from './components/StudioApp';
import { TvPlayoutApp } from './components/TvPlayoutApp';

type AppSurface = 'reader' | 'reporter' | 'studio' | 'admin' | 'tv';
type ThemeMode = 'light' | 'dark';

const EMPTY_MEMORY: MemorySnapshot = {
  episodic: [],
  semanticEntities: [],
  visualPhash: [],
};

const NAV_ITEMS: ReadonlyArray<{ key: AppSurface; label: string; mobileLabel: string }> = [
  { key: 'reader', label: 'Reader App', mobileLabel: 'Reader' },
  { key: 'reporter', label: 'Reporter App', mobileLabel: 'Report' },
  { key: 'studio', label: 'Studio App', mobileLabel: 'Studio' },
  { key: 'admin', label: 'Admin App', mobileLabel: 'Admin' },
  { key: 'tv', label: 'TV Playout', mobileLabel: 'TV' },
];

const ROLE_OPTIONS: readonly AdminRoleName[] = [
  'Editor-in-Chief',
  'Fact-Checker',
  'Broadcast Producer',
  'Field Reporter',
  'Compliance Auditor',
];

function getInitialAppFromUrl(): AppSurface {
  if (typeof window === 'undefined') return 'reader';
  const param = new URLSearchParams(window.location.search).get('app');
  if (
    param === 'reader' ||
    param === 'reporter' ||
    param === 'studio' ||
    param === 'admin' ||
    param === 'tv'
  ) {
    return param;
  }
  return 'reader';
}

export default function App() {
  const [activeApp, setActiveApp] = useState<AppSurface>(getInitialAppFromUrl);
  const [activeRole, setActiveRole] = useState<AdminRoleName>('Editor-in-Chief');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('theme');
      if (p === 'dark' || p === 'light') return p;
    }
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  const [packages, setPackages] = useState<BroadcastPackageRecord[]>([]);
  const [submissions, setSubmissions] = useState<FieldSubmissionRecord[]>([]);
  const [roles, setRoles] = useState<RbacRoleRecord[]>([]);
  const [killSwitches, setKillSwitches] = useState<KillSwitchRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<ComplianceAuditLogRecord[]>([]);
  const [memory, setMemory] = useState<MemorySnapshot>(EMPTY_MEMORY);
  const [scheduler, setScheduler] = useState<SchedulerStatus | null>(null);

  const [studioArticle, setStudioArticle] = useState<NewsArticle>(ARTICLES[0]);
  const [activeAudioArticle, setActiveAudioArticle] = useState<NewsArticle | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('bvai-theme', theme);
    } catch {
      // Storage unavailable
    }
  }, [theme]);

  const killSwitchMap = useMemo(() => {
    const map: Partial<Record<KillSwitchKey, boolean>> = {};
    for (const sw of killSwitches) {
      map[sw.switchKey] = sw.enabled;
    }
    return map;
  }, [killSwitches]);

  const loadBackendState = useCallback(async () => {
    try {
      const [pkgRes, memRes, schedRes, repRes, govRes] = await Promise.all([
        fetch('/api/packages'),
        fetch('/api/memory'),
        fetch('/api/scheduler'),
        fetch('/api/reporter/submissions'),
        fetch('/api/admin/governance'),
      ]);
      if (pkgRes.ok) {
        const d = await pkgRes.json();
        setPackages(d.packages ?? []);
      }
      if (memRes.ok) {
        setMemory(await memRes.json());
      }
      if (schedRes.ok) {
        setScheduler(await schedRes.json());
      }
      if (repRes.ok) {
        const d = await repRes.json();
        setSubmissions(d.submissions ?? []);
      }
      if (govRes.ok) {
        const d = await govRes.json();
        setRoles(d.roles ?? []);
        setKillSwitches(d.killSwitches ?? []);
        setAuditLogs(d.auditLogs ?? []);
      }
    } catch {
      // Initial load retry handled by manual refresh
    }
  }, []);

  useEffect(() => {
    loadBackendState();
  }, [loadBackendState]);

  const handlePackageCreated = useCallback(
    (pkg: BroadcastPackageRecord) => {
      setPackages((prev) => [pkg, ...prev.filter((p) => p.id !== pkg.id)]);
      loadBackendState();
    },
    [loadBackendState],
  );

  const handlePlayArticle = useCallback((article: NewsArticle) => {
    setActiveAudioArticle(article);
    setIsAudioPlaying(true);
  }, []);

  const handleNextAudio = useCallback(() => {
    setActiveAudioArticle((current) => {
      if (!current) return ARTICLES[0];
      const idx = ARTICLES.findIndex((a) => a.id === current.id);
      return ARTICLES[(idx + 1) % ARTICLES.length];
    });
    setIsAudioPlaying(true);
  }, []);

  const handleOpenInStudio = useCallback((article: NewsArticle) => {
    setStudioArticle(article);
    setActiveApp('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const containerMaxWidth =
    activeApp === 'tv'
      ? 'max-w-[1920px]'
      : activeApp === 'studio'
        ? 'max-w-[1600px]'
        : 'max-w-[1280px]';

  return (
    <div className="min-h-screen bg-[var(--nyt-canvas)] text-[var(--nyt-ink-primary)] transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:border focus:border-[var(--nyt-border-strong)] focus:bg-[var(--nyt-canvas)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--nyt-ink-primary)]"
      >
        Skip to main content
      </a>

      {/* Strict 3-Zone Editorial Top Bar Contract */}
      <header
        role="banner"
        className="sticky top-0 z-40 border-b border-[var(--nyt-border)] bg-[var(--nyt-canvas)]"
      >
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-6 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#main-content"
            onClick={(e) => {
              e.preventDefault();
              setActiveApp('reader');
            }}
            className="font-editorial text-lg font-bold tracking-tight text-[var(--nyt-ink-primary)] whitespace-nowrap shrink-0 sm:text-2xl"
          >
            বাংলার ভয়েস
          </a>

          {/* Zone 2: Concise Single-Line 5-App Ecosystem Links */}
          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-6 text-sm font-medium lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeApp === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveApp(item.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] border-b-2 px-1 py-2 whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'border-[var(--nyt-border-strong)] font-semibold text-[var(--nyt-ink-primary)]'
                      : 'border-transparent text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveApp('studio')}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-sm bg-[var(--nyt-editorial-blue)] px-4 py-2 text-xs font-semibold text-[var(--nyt-accent-ink)] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Studio</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet 5-App Switcher (< lg) */}
      <nav
        aria-label="Mobile sections"
        className="border-b border-[var(--nyt-border)] bg-[var(--nyt-well)] px-4 py-2 lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeApp === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveApp(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] rounded-sm px-1.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border border-[var(--nyt-border-strong)] bg-[var(--nyt-canvas)] font-semibold text-[var(--nyt-ink-primary)]'
                    : 'text-[var(--nyt-ink-secondary)]'
                }`}
              >
                {item.mobileLabel}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Container */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`mx-auto ${containerMaxWidth} px-4 py-6 sm:px-6 sm:py-8 ${
          activeAudioArticle ? 'pb-24' : 'pb-12'
        }`}
      >
        {/* Sub-Header Ecosystem Utility Bar (Role Context & Theme Switcher outside <header>) */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--nyt-border)] pb-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--nyt-ink-secondary)]">
            <span className="font-semibold text-[var(--nyt-ink-primary)]">
              banglarvoice24news.com
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-bangla">৫-অ্যাপ ইকোসিস্টেম</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-code">149 WPM · Zero Copyright Risk</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="active-role-select"
                className="text-xs font-medium text-[var(--nyt-ink-secondary)]"
              >
                Role:
              </label>
              <select
                id="active-role-select"
                data-testid="active-role-select"
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as AdminRoleName)}
                className="min-h-[40px] rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--nyt-ink-primary)]"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              data-testid="theme-toggle"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-surface)] px-4 py-2 text-xs font-medium text-[var(--nyt-ink-primary)] whitespace-nowrap shrink-0 transition-colors hover:border-[var(--nyt-border-strong)]"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dark Edition</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Light Edition</span>
                </>
              )}
            </button>
          </div>
        </div>

        {activeApp === 'reader' && (
          <PortalView
            livePackages={packages}
            activeAudioId={activeAudioArticle?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            breakingOverride={killSwitchMap.tv_breaking_banner_override ?? true}
            freezeActive={Boolean(killSwitchMap.emergency_broadcast_freeze)}
            onPlayArticle={handlePlayArticle}
            onOpenInStudio={handleOpenInStudio}
          />
        )}

        {activeApp === 'reporter' && (
          <ReporterApp
            activeRole={activeRole}
            killSwitches={killSwitchMap}
            submissions={submissions}
            onSubmitted={loadBackendState}
          />
        )}

        {activeApp === 'studio' && (
          <StudioApp
            activeRole={activeRole}
            killSwitches={killSwitchMap}
            packages={packages}
            submissions={submissions}
            initialArticle={studioArticle}
            onPackageCreated={handlePackageCreated}
          />
        )}

        {activeApp === 'admin' && (
          <AdminApp
            activeRole={activeRole}
            roles={roles}
            killSwitches={killSwitches}
            auditLogs={auditLogs}
            memory={memory}
            scheduler={scheduler}
            onRefresh={loadBackendState}
          />
        )}

        {activeApp === 'tv' && (
          <TvPlayoutApp
            killSwitches={killSwitchMap}
            onRefresh={loadBackendState}
          />
        )}
      </main>

      {/* Top-Level Editorial Footer Landmark */}
      <footer
        role="contentinfo"
        className={`mx-auto ${containerMaxWidth} px-4 sm:px-6 ${
          activeAudioArticle ? 'pb-24' : 'pb-12'
        }`}
      >
        <div className="border-t-2 border-[var(--nyt-border-strong)] pt-8 text-xs text-[var(--nyt-ink-secondary)]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="font-editorial text-sm font-bold text-[var(--nyt-ink-primary)]">
                বাংলার ভয়েস · 24NEWS
              </p>
              <p className="font-bangla text-[var(--nyt-ink-secondary)]">
                সম্পাদকীয় ও কারিগরি যোগাযোগ: info@banglarvoice24news.com
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[var(--nyt-ink-secondary)]">
              <span>banglarvoice24news.com</span>
              <span aria-hidden="true">·</span>
              <span>© ২০২৬ বাংলার ভয়েস প্রোডাকশন হাউস</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Persistent Bottom Mini-Player */}
      <AudioMiniPlayer
        article={activeAudioArticle}
        isPlaying={isAudioPlaying}
        onTogglePlay={() => setIsAudioPlaying((prev) => !prev)}
        onNext={handleNextAudio}
        onClose={() => {
          setIsAudioPlaying(false);
          setActiveAudioArticle(null);
        }}
      />
    </div>
  );
}
