import { useState } from 'react';
import { Check, Copy, FileCode2, Search } from 'lucide-react';
import type {
  BundleConfig,
  BundleFileEntry,
  BundlePreviewResponse,
  ExportScope,
  TtsProvider,
} from '../types/bvai';

interface BundleInspectorProps {
  config: BundleConfig;
  onChangeConfig: (next: BundleConfig) => void;
  exportScope: ExportScope;
  onChangeExportScope: (scope: ExportScope) => void;
  preview: BundlePreviewResponse | null;
  loadingPreview: boolean;
}

const TTS_LABELS: Record<TtsProvider, string> = {
  sarvam: 'Sarvam Bulbul v4',
  edge: 'Edge-TTS Neural',
  google: 'Google Cloud TTS',
  elevenlabs: 'ElevenLabs v3',
};

export function BundleInspector({
  config,
  onChangeConfig,
  exportScope,
  onChangeExportScope,
  preview,
  loadingPreview,
}: BundleInspectorProps) {
  const [selectedPath, setSelectedPath] = useState<string>(
    exportScope === 'platform'
      ? 'arch-review-20261214/supabase/migrations/20261214010000_editorial_cms_rbac_cloudflare.sql'
      : 'src/orchestrator.py',
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | BundleFileEntry['category']>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const toggleTtsProvider = (provider: TtsProvider) => {
    const exists = config.ttsOrder.includes(provider);
    if (exists && config.ttsOrder.length === 1) return;
    const nextOrder = exists
      ? config.ttsOrder.filter((p) => p !== provider)
      : [...config.ttsOrder, provider];
    onChangeConfig({ ...config, ttsOrder: nextOrder });
  };

  const promoteTtsProvider = (provider: TtsProvider) => {
    const filtered = config.ttsOrder.filter((p) => p !== provider);
    onChangeConfig({ ...config, ttsOrder: [provider, ...filtered] });
  };

  const filteredFiles = (preview?.files || []).filter((f) => {
    if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
    if (searchTerm.trim() && !f.path.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  const activeFile =
    filteredFiles.find((f) => f.path === selectedPath) ||
    preview?.files.find((f) => f.path === selectedPath) ||
    filteredFiles[0] ||
    null;

  const copyFile = async (file: BundleFileEntry) => {
    await navigator.clipboard.writeText(file.content);
    setCopiedPath(file.path);
    window.setTimeout(() => setCopiedPath(null), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Configuration Bar */}
      <section className="rounded-lg border border-white/[0.08] bg-[#111827] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Production Bundle Parameters
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Inspect both the Phase 1–3 monorepo upgrade (Frontend + Supabase RBAC + Pipeline) or
              the standalone VPS worker bundle
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0B111E] border border-white/[0.08] text-xs">
              <button
                type="button"
                onClick={() => {
                  onChangeExportScope('platform');
                  setCategoryFilter('all');
                }}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  exportScope === 'platform'
                    ? 'bg-[#161F30] text-[#D4AF37]'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                Full Platform Upgrade
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeExportScope('pipeline');
                  setCategoryFilter('all');
                }}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  exportScope === 'pipeline'
                    ? 'bg-[#161F30] text-[#D4AF37]'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                Pipeline Only
              </button>
            </div>
            {preview && (
              <div className="text-xs font-mono tabular-nums text-[#CBD5E1]">
                {preview.fileCount} files · {(preview.totalBytes / 1024).toFixed(1)} KB ·{' '}
                <span className={preview.zeroStubVerified ? 'text-[#4ADE80]' : 'text-[#F87171]'}>
                  {preview.zeroStubVerified ? 'Zero-Stub Verified' : 'Check Failed'}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Queue Mode */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94a3b8]">Queue Architecture</label>
            <select
              value={config.queueMode}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  queueMode: e.target.value as BundleConfig['queueMode'],
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="both">Both (Supabase + Folder Watcher)</option>
              <option value="supabase">Supabase RPC Daemon Only</option>
              <option value="folder">Standalone Folder Watcher Only</option>
            </select>
          </div>

          {/* Resolution */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94a3b8]">Broadcast Format</label>
            <select
              value={config.resolution}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  resolution: e.target.value as BundleConfig['resolution'],
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="1080x1920">1080x1920 (9:16 Shorts / Reels)</option>
              <option value="1920x1080">1920x1080 (16:9 Broadcast)</option>
            </select>
          </div>

          {/* YouTube Auto-Publish */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94a3b8]">
              Post-QC YouTube Routing
            </label>
            <select
              value={config.youtubeAutoPublish ? config.youtubeDefaultPrivacy : 'disabled'}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'disabled') {
                  onChangeConfig({ ...config, youtubeAutoPublish: false });
                } else {
                  onChangeConfig({
                    ...config,
                    youtubeAutoPublish: true,
                    youtubeDefaultPrivacy: v as BundleConfig['youtubeDefaultPrivacy'],
                  });
                }
              }}
              className="w-full px-3 py-2 text-sm bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="public">Auto-Publish Public after QC</option>
              <option value="unlisted">Auto-Publish Unlisted after QC</option>
              <option value="private">Auto-Publish Private after QC</option>
              <option value="disabled">Disabled (Local / Supabase Only)</option>
            </select>
          </div>

          {/* Flagged Behavior */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94a3b8]">
              FLAGGED Item Handling
            </label>
            <select
              value={config.flaggedHandling}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  flaggedHandling: e.target.value as BundleConfig['flaggedHandling'],
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="upload_unlisted">Upload as Unlisted + Alert Telegram</option>
              <option value="hold_review">Hold in Review Queue (Skip Public)</option>
            </select>
          </div>
        </div>

        {/* TTS Priority & Toggles */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-white/[0.06] items-center">
          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#94a3b8] mr-1">TTS Fallback Order:</span>
            {(['sarvam', 'edge', 'google', 'elevenlabs'] as TtsProvider[]).map((provider) => {
              const activeIdx = config.ttsOrder.indexOf(provider);
              const enabled = activeIdx !== -1;
              return (
                <div
                  key={provider}
                  className={`inline-flex items-center rounded-md border text-xs ${
                    enabled
                      ? 'bg-[#161F30] border-[#D4AF37]/50 text-[#F8FAFC]'
                      : 'bg-[#0B111E] border-white/[0.08] text-[#64748b]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleTtsProvider(provider)}
                    className="px-2.5 py-1.5 whitespace-nowrap"
                    title="Toggle provider"
                  >
                    {enabled ? `${activeIdx + 1}. ` : ''}
                    {TTS_LABELS[provider]}
                  </button>
                  {enabled && activeIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => promoteTtsProvider(provider)}
                      className="px-1.5 py-1.5 border-l border-white/[0.08] text-[#D4AF37] hover:text-white"
                      title="Make Primary"
                    >
                      ↑
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-center justify-end gap-4 text-xs text-[#CBD5E1]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enableSupabaseSync}
                onChange={(e) =>
                  onChangeConfig({ ...config, enableSupabaseSync: e.target.checked })
                }
                className="accent-[#D4AF37]"
              />
              Supabase Upload Sync
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enableTelegramAlerts}
                onChange={(e) =>
                  onChangeConfig({ ...config, enableTelegramAlerts: e.target.checked })
                }
                className="accent-[#D4AF37]"
              />
              Telegram Alerts
            </label>
            <span className="font-mono tabular-nums text-[#94a3b8]">
              {config.voiceLufs} LUFS · {config.musicRelativeDb} dB bed
            </span>
          </div>
        </div>
      </section>

      {/* File Explorer & Code Inspector */}
      <section className="rounded-lg border border-white/[0.08] bg-[#111827] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Left Tree */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0E1525] flex flex-col">
          <div className="p-3 border-b border-white/[0.08] space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter files..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B111E] border border-white/[0.08] rounded text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {(exportScope === 'platform'
                ? (['all', 'frontend', 'sql', 'python', 'deploy', 'config'] as const)
                : (['all', 'python', 'deploy', 'config'] as const)
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`flex-1 min-w-[54px] py-1 px-1.5 text-[11px] font-medium rounded capitalize transition-colors ${
                    categoryFilter === cat
                      ? 'bg-[#161F30] text-[#D4AF37]'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[460px] divide-y divide-white/[0.04]">
            {loadingPreview && !preview ? (
              <div className="p-4 text-xs text-[#94a3b8]">Loading bundle manifest...</div>
            ) : (
              filteredFiles.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors ${
                    activeFile?.path === file.path
                      ? 'bg-[#161F30] text-[#F8FAFC]'
                      : 'text-[#94a3b8] hover:bg-white/[0.02] hover:text-[#E2E8F0]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-mono truncate">
                    <FileCode2 className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                    <span className="truncate">{file.path}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[#64748b] shrink-0">
                    {(file.bytes / 1024).toFixed(1)}K
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Code View */}
        <div className="lg:col-span-8 flex flex-col bg-[#0B111E]">
          {activeFile ? (
            <>
              <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#111827] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-mono text-[#E2E8F0] truncate">
                  <span>
                    {exportScope === 'platform' ? activeFile.path : `bvai-vps-pipeline/${activeFile.path}`}
                  </span>
                  <span className="text-[#64748b]">·</span>
                  <span className="text-[#94a3b8] tabular-nums">{activeFile.bytes} bytes</span>
                  {activeFile.executable && (
                    <>
                      <span className="text-[#64748b]">·</span>
                      <span className="text-[#D4AF37]">chmod +x</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => copyFile(activeFile)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#161F30] border border-white/[0.08] rounded text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0"
                >
                  {copiedPath === activeFile.path ? (
                    <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedPath === activeFile.path ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono leading-relaxed text-[#CBD5E1] overflow-auto max-h-[500px]">
                {activeFile.content}
              </pre>
            </>
          ) : (
            <div className="p-6 text-xs text-[#94a3b8]">Select a file to inspect.</div>
          )}
        </div>
      </section>
    </div>
  );
}
