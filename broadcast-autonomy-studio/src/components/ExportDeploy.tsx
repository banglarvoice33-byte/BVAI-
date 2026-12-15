import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, GitBranch, LogOut, Upload } from 'lucide-react';
import type {
  AuthStatusResponse,
  BundleConfig,
  BundlePreviewResponse,
  ExportScope,
  GitHubRepoSummary,
} from '../types/bvai';

interface ExportDeployProps {
  config: BundleConfig;
  exportScope: ExportScope;
  onChangeExportScope: (scope: ExportScope) => void;
  preview: BundlePreviewResponse | null;
  downloadingZip: boolean;
  onDownloadZip: () => void;
}

export function ExportDeploy({
  config,
  exportScope,
  onChangeExportScope,
  preview,
  downloadingZip,
  onDownloadZip,
}: ExportDeployProps) {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);

  const [createNewRepo, setCreateNewRepo] = useState(false);
  const [newRepoName, setNewRepoName] = useState('bvai-vps-pipeline');
  const [isPrivate, setIsPrivate] = useState(true);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState(
    'parliamentarianahosan-razib/Social-automation',
  );
  const [branch, setBranch] = useState('main');
  const [targetSubdir, setTargetSubdir] = useState('bvai-vps-pipeline');
  const [commitMessage, setCommitMessage] = useState(
    'feat(bvai): deploy Phase 1-3 editorial newsroom, Supabase RBAC & quality gate',
  );

  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState<{
    repoFullName: string;
    branch: string;
    existingFileCount: number;
    hasAndroidProject: boolean;
    hasCapacitorConfig: boolean;
    hasNodeProject: boolean;
    hasWhisperBridge: boolean;
    hasExistingApkWorkflow: boolean;
    collisions: string[];
    safeToPush: boolean;
  } | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const [pushing, setPushing] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [pushSuccess, setPushSuccess] = useState<{
    repoUrl: string;
    commitUrl: string;
    commitSha: string;
    fileCount: number;
    targetSubdir?: string;
  } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const loadAuthAndRepos = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as AuthStatusResponse;
      setAuthStatus(data);

      if (data.connected) {
        const repoRes = await fetch('/api/github/repos', { credentials: 'include' });
        if (repoRes.ok) {
          const list = (await repoRes.json()) as GitHubRepoSummary[];
          setRepos(list);
          if (list.length > 0) {
            const preferred = list.find(
              (r) => r.full_name.toLowerCase() === 'parliamentarianahosan-razib/social-automation',
            );
            const chosen = preferred || list[0];
            setSelectedRepoFullName((prev) =>
              prev && prev !== 'parliamentarianahosan-razib/Social-automation'
                ? prev
                : chosen.full_name,
            );
            setBranch(chosen.default_branch || 'main');
          }
        }
      } else {
        setRepos([]);
      }
    } catch {
      // Ignore transient status refresh error
    }
  }, []);

  useEffect(() => {
    loadAuthAndRepos();
  }, [loadAuthAndRepos]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setOauthError(null);
        loadAuthAndRepos();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setOauthError(event.data.error || 'GitHub authentication failed');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [loadAuthAndRepos]);

  const handleConnectGitHub = async () => {
    setOauthError(null);
    setConnecting(true);
    try {
      const res = await fetch('/api/auth/url', { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Unable to start GitHub OAuth');
      }
      const popup = window.open(data.url, 'oauth_popup', 'width=620,height=720');
      if (!popup) {
        setConnecting(false);
        setOauthError('Popups were blocked. Please allow popups for this site to connect GitHub.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        loadAuthAndRepos();
      }, 500);
    } catch (err) {
      setConnecting(false);
      setOauthError(err instanceof Error ? err.message : 'GitHub connection error');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setPushSuccess(null);
    loadAuthAndRepos();
  };

  const handleInspectRepo = async () => {
    setInspectError(null);
    setInspectResult(null);
    setInspecting(true);
    try {
      const res = await fetch('/api/github/inspect', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoFullName: selectedRepoFullName,
          branch,
          targetSubdir,
          exportScope,
          config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to inspect repository');
      }
      setInspectResult(data);
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Repository check failed');
    } finally {
      setInspecting(false);
    }
  };

  const handlePushToGitHub = async () => {
    setPushError(null);
    setPushSuccess(null);
    setPushing(true);
    try {
      const res = await fetch('/api/github/push', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          createNewRepo,
          repoName: newRepoName,
          repoFullName: selectedRepoFullName,
          isPrivate,
          branch,
          targetSubdir: createNewRepo || exportScope === 'platform' ? '' : targetSubdir,
          exportScope,
          commitMessage,
          config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to push repository');
      }
      setPushSuccess({
        repoUrl: data.repoUrl,
        commitUrl: data.commitUrl,
        commitSha: data.commitSha,
        fileCount: data.fileCount,
        targetSubdir: data.targetSubdir,
      });
      loadAuthAndRepos();
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'GitHub export failed');
    } finally {
      setPushing(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedCmd(key);
    window.setTimeout(() => setCopiedCmd(null), 1600);
  };

  const [showCliFallback, setShowCliFallback] = useState(false);

  const normalizedRepo = selectedRepoFullName.trim() || 'parliamentarianahosan-razib/Social-automation';
  const normalizedBranch = branch.trim() || 'main';
  const normalizedSubdir = targetSubdir.trim().replace(/^\/+|\/+$/g, '') || 'bvai-vps-pipeline';
  const repoFolderName = normalizedRepo.split('/').pop() || 'Social-automation';
  const archiveFileName =
    preview?.archiveName ||
    (exportScope === 'platform' ? 'bvai-platform-upgrade-v2.zip' : 'bvai-vps-pipeline-v2.zip');

  const cliPushScript = createNewRepo
    ? [
        `# Push extracted ${archiveFileName} to a new GitHub repo (${newRepoName || 'bvai-vps-pipeline'})`,
        `unzip -o ${archiveFileName} -d ./${newRepoName || 'bvai-vps-pipeline'}-repo`,
        `cd ./${newRepoName || 'bvai-vps-pipeline'}-repo${exportScope === 'pipeline' ? '/bvai-vps-pipeline' : ''}`,
        `git init -b ${normalizedBranch}`,
        'git add .',
        `git commit -m "${commitMessage.replace(/"/g, '\\"')}"`,
        `gh repo create ${newRepoName || 'bvai-vps-pipeline'} --${isPrivate ? 'private' : 'public'} --source=. --push`,
      ].join('\n')
    : exportScope === 'platform'
      ? [
          `# Apply Phase 1-3 Monorepo Upgrade cleanly without touching mobile_monorepo/, Dockerfile, or .github/workflows/`,
          `git clone --branch ${normalizedBranch} https://github.com/${normalizedRepo}.git`,
          `cd ${repoFolderName}`,
          `unzip -o ../${archiveFileName} -d .`,
          `git status`,
          `git add arch-review-20261214/frontend arch-review-20261214/supabase bvai-vps-pipeline`,
          `git commit -m "${commitMessage.replace(/"/g, '\\"')}"`,
          `git push origin ${normalizedBranch}`,
        ].join('\n')
      : [
          `# Push isolated ${normalizedSubdir}/ into ${normalizedRepo} without touching existing files or APK builds`,
          `git clone --branch ${normalizedBranch} https://github.com/${normalizedRepo}.git`,
          `cd ${repoFolderName}`,
          `unzip -o ../${archiveFileName} -d .`,
          ...(normalizedSubdir !== 'bvai-vps-pipeline'
            ? [`rm -rf "${normalizedSubdir}" && mv bvai-vps-pipeline "${normalizedSubdir}"`]
            : []),
          `git add "${normalizedSubdir}"`,
          `git commit -m "${commitMessage.replace(/"/g, '\\"')}"`,
          `git push origin ${normalizedBranch}`,
        ].join('\n');

  const expectedCallbackOrigins = [
    authStatus?.callbackUrls?.development,
    authStatus?.callbackUrls?.shared,
  ]
    .filter((u): u is string => Boolean(u))
    .map((u) => {
      try {
        return new URL(u).origin;
      } catch {
        return '';
      }
    })
    .filter(Boolean);

  const isOriginMismatch =
    typeof window !== 'undefined' &&
    expectedCallbackOrigins.length > 0 &&
    !expectedCallbackOrigins.includes(window.location.origin);

  const vpsDeployScript = [
    '# 1. Upload & extract bvai-vps-pipeline-v2.zip on Ubuntu 24.04 VPS',
    'sudo mkdir -p /opt/bvai && sudo unzip -o bvai-vps-pipeline-v2.zip -d /opt/bvai/',
    'cd /opt/bvai/bvai-vps-pipeline',
    '',
    '# 2. Configure secrets safely (never commit to Git)',
    'sudo cp .env.example /etc/bvai/worker.env',
    'sudo chmod 600 /etc/bvai/worker.env',
    'sudo nano /etc/bvai/worker.env',
    '',
    '# 3. Install native FFmpeg + Raqm/HarfBuzz + Noto Sans Bengali + systemd services',
    'bash deploy/deploy_vps.sh',
  ].join('\n');

  const verifyCommands = [
    '# Verify OS binaries, Raqm Bengali shaping, YouTube OAuth & Supabase RPC',
    'sudo -u bvai bash -c "set -a && source /etc/bvai/worker.env && set +a && /opt/bvai/venv/bin/python -m src.orchestrator --doctor"',
    '',
    '# Check live systemd worker & folder watcher health endpoints',
    'curl -fsS http://127.0.0.1:8088/health',
    'curl -fsS http://127.0.0.1:8089/health',
  ].join('\n');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Card 1: Real Binary ZIP Download */}
        <section className="rounded-lg border border-white/[0.08] bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                1. Download Production ZIP Archive
              </h2>
              <span className="text-xs font-mono text-[#4ADE80]">Ready</span>
            </div>
            <p className="text-sm text-[#94a3b8] leading-relaxed">
              Streams a complete, conflict-resolved archive containing all{' '}
              <span className="font-mono tabular-nums text-[#F8FAFC]">
                {preview?.fileCount ?? 25}
              </span>{' '}
              production Python modules, native FFmpeg 3-layer renderer, YouTube Data API v3
              resumable uploader, and systemd / Windows NSSM installers.
            </p>

            {preview && (
              <div className="p-3.5 rounded-md bg-[#0B111E] border border-white/[0.08] space-y-1.5 text-xs font-mono">
                <div className="flex items-center justify-between text-[#CBD5E1]">
                  <span>Archive</span>
                  <span className="text-[#D4AF37]">{preview.archiveName}</span>
                </div>
                <div className="flex items-center justify-between text-[#CBD5E1]">
                  <span>Source Size</span>
                  <span className="tabular-nums">{(preview.totalBytes / 1024).toFixed(1)} KB</span>
                </div>
                <div className="flex items-center justify-between text-[#CBD5E1] gap-4">
                  <span>SHA-256</span>
                  <span className="truncate text-[#94a3b8]">{preview.sha256}</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onDownloadZip}
            disabled={downloadingZip}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B111E] bg-[#D4AF37] rounded-md hover:bg-[#e0be4c] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {downloadingZip ? 'Building ZIP Archive...' : `Download ${archiveFileName}`}
          </button>
        </section>

        {/* Card 2: GitHub OAuth Repository Exporter */}
        <section className="rounded-lg border border-white/[0.08] bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                2. Direct GitHub Repository Export
              </h2>
              {authStatus?.connected && authStatus.user ? (
                <div className="flex items-center gap-2 text-xs text-[#4ADE80]">
                  <span>Connected @{authStatus.user.login}</span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 text-[#94a3b8] hover:text-white"
                    title="Disconnect GitHub"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <span className="text-[11px] font-mono text-[#FBBF24]">
                  GitHub OAuth Not Connected
                </span>
              )}
            </div>

            {/* Always-visible Target Repository Configuration */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B111E] border border-white/[0.08] rounded-md">
                <button
                  type="button"
                  onClick={() => onChangeExportScope('platform')}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors ${
                    exportScope === 'platform'
                      ? 'bg-[#161F30] text-[#D4AF37]'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  Full Monorepo Upgrade (Phase 1–3)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeExportScope('pipeline')}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors ${
                    exportScope === 'pipeline'
                      ? 'bg-[#161F30] text-[#D4AF37]'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  Pipeline Only (bvai-vps-pipeline/)
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#0B111E] border border-white/[0.08] rounded-md">
                <button
                  type="button"
                  onClick={() => setCreateNewRepo(false)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
                    !createNewRepo ? 'bg-[#161F30] text-[#D4AF37]' : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  Existing Repo {repos.length > 0 ? `(${repos.length})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setCreateNewRepo(true)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
                    createNewRepo ? 'bg-[#161F30] text-[#D4AF37]' : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  Create New Repo
                </button>
              </div>

              {createNewRepo ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={newRepoName}
                    onChange={(e) => setNewRepoName(e.target.value)}
                    placeholder="bvai-vps-pipeline"
                    className="sm:col-span-2 px-3 py-2 text-xs font-mono bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <select
                    value={isPrivate ? 'private' : 'public'}
                    onChange={(e) => setIsPrivate(e.target.value === 'private')}
                    className="px-3 py-2 text-xs bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC]"
                  >
                    <option value="private">Private</option>
                    <option value="public">Public</option>
                  </select>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      list="bvai-user-repos"
                      value={selectedRepoFullName}
                      onChange={(e) => {
                        setSelectedRepoFullName(e.target.value);
                        const found = repos.find((r) => r.full_name === e.target.value);
                        if (found) setBranch(found.default_branch || 'main');
                      }}
                      placeholder="owner/repo"
                      className="sm:col-span-2 px-3 py-2 text-xs font-mono bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                    />
                    <datalist id="bvai-user-repos">
                      {repos.map((r) => (
                        <option key={r.id} value={r.full_name} />
                      ))}
                    </datalist>
                    <input
                      type="text"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="main"
                      className="px-3 py-2 text-xs font-mono bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                    <div className="sm:col-span-2">
                      {exportScope === 'platform' ? (
                        <div className="px-3 py-2 text-[11px] font-mono bg-[#0B111E] border border-white/[0.08] rounded-md text-[#4ADE80] truncate">
                          Routes to arch-review-20261214/frontend + supabase + bvai-vps-pipeline/ (APKs untouched)
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={targetSubdir}
                          onChange={(e) => setTargetSubdir(e.target.value)}
                          placeholder="bvai-vps-pipeline"
                          className="w-full px-3 py-2 text-xs font-mono bg-[#0B111E] border border-white/[0.08] rounded-md text-[#D4AF37]"
                          title="Isolated subfolder so existing app & Android APK build files stay untouched"
                        />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleInspectRepo}
                      disabled={!authStatus?.connected || inspecting || !selectedRepoFullName.includes('/')}
                      title={
                        authStatus?.connected
                          ? 'Inspect repository tree and APK paths via GitHub API'
                          : 'Connect GitHub OAuth first to run live API inspection'
                      }
                      className="px-3 py-2 text-xs font-medium bg-[#0B111E] border border-white/15 rounded-md text-[#CBD5E1] hover:text-white disabled:opacity-50 whitespace-nowrap"
                    >
                      {inspecting ? 'Checking...' : 'Check Structure & APK'}
                    </button>
                  </div>

                  {inspectError && (
                    <p role="alert" className="text-xs text-[#FCA5A5]">
                      {inspectError}
                    </p>
                  )}

                  {inspectResult && (
                    <div className="p-2.5 rounded-md bg-[#0B111E] border border-white/[0.08] text-[11px] space-y-1 text-[#CBD5E1]">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[#E2E8F0]">
                          {inspectResult.repoFullName} ({inspectResult.existingFileCount} files)
                        </span>
                        <span
                          className={
                            inspectResult.safeToPush ? 'text-[#4ADE80] font-semibold' : 'text-[#F87171]'
                          }
                        >
                          {inspectResult.safeToPush ? 'Zero Conflict Confirmed' : 'Path Guard Triggered'}
                        </span>
                      </div>
                      <div className="text-[#94a3b8]">
                        Android/APK: {inspectResult.hasAndroidProject ? 'Detected & Preserved' : 'None'} ·{' '}
                        Capacitor: {inspectResult.hasCapacitorConfig ? 'Detected' : 'None'} ·{' '}
                        Whisper Bridge: {inspectResult.hasWhisperBridge ? 'Detected' : 'Built-in Fallback'}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC]"
                placeholder="Commit message"
              />

              {!authStatus?.connected && (
                <div className="p-3 rounded-md bg-[#0B111E] border border-white/[0.08] space-y-2 text-xs">
                  <p className="text-[#94a3b8] leading-relaxed">
                    Authorize your GitHub account once to push directly to{' '}
                    <span className="font-mono text-[#E2E8F0]">
                      {createNewRepo ? newRepoName || 'bvai-vps-pipeline' : normalizedRepo}
                    </span>{' '}
                    or use the CLI push command below.
                  </p>

                  {isOriginMismatch && authStatus?.callbackUrls?.development && (
                    <p className="text-[#FBBF24]">
                      Open the app on its Cloud Run URL ({authStatus.callbackUrls.development.replace('/auth/callback', '')}) and allow popups + third-party cookies for GitHub OAuth.
                    </p>
                  )}

                  {!authStatus?.oauthConfigured && authStatus?.callbackUrls && (
                    <div className="pt-1 space-y-1.5 border-t border-white/[0.06]">
                      <p className="font-medium text-[#FBBF24]">
                        GitHub OAuth App Credentials Needed in Settings &gt; Secrets
                      </p>
                      <div className="font-mono text-[11px] text-[#CBD5E1] break-all bg-[#111827] p-2 rounded border border-white/[0.06]">
                        {authStatus.callbackUrls.development}
                      </div>
                    </div>
                  )}

                  {oauthError && (
                    <p role="alert" className="text-[#FCA5A5]">
                      {oauthError}
                    </p>
                  )}
                </div>
              )}

              {pushError && (
                <p role="alert" className="text-xs text-[#FCA5A5]">
                  {pushError}
                </p>
              )}

              {pushSuccess && (
                <div className="p-3 rounded-md bg-[#16A34A]/10 border border-[#16A34A]/30 text-xs space-y-1">
                  <div className="text-[#4ADE80] font-medium">
                    Pushed {pushSuccess.fileCount} files to {pushSuccess.targetSubdir || '/'} ({pushSuccess.commitSha.slice(0, 8)})
                  </div>
                  <div className="flex items-center gap-4">
                    <a
                      href={pushSuccess.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#E2E8F0] hover:underline"
                    >
                      Open Repository <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={pushSuccess.commitUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline"
                    >
                      View Commit <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => setShowCliFallback((prev) => !prev)}
                  className="text-xs text-[#94a3b8] hover:text-[#D4AF37] underline underline-offset-4"
                >
                  {showCliFallback
                    ? 'Hide Local Git CLI Push Command'
                    : `Show Local Git CLI Push Command for ${createNewRepo ? newRepoName || 'new repo' : repoFolderName}`}
                </button>

                {showCliFallback && (
                  <div className="mt-2 rounded-md bg-[#0B111E] border border-white/[0.08] overflow-hidden">
                    <div className="px-3 py-1.5 border-b border-white/[0.08] bg-[#161F30] flex items-center justify-between text-[11px]">
                      <span className="font-mono text-[#E2E8F0]">
                        git push →{' '}
                        {createNewRepo
                          ? newRepoName
                          : exportScope === 'platform'
                            ? `${normalizedRepo} (Phase 1–3)`
                            : `${normalizedRepo}/${normalizedSubdir}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('cliPush', cliPushScript)}
                        className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white"
                      >
                        {copiedCmd === 'cliPush' ? (
                          <Check className="w-3 h-3 text-[#4ADE80]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        Copy
                      </button>
                    </div>
                    <pre className="p-3 text-[11px] font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
                      {cliPushScript}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>

          {!authStatus?.connected ? (
            <button
              type="button"
              onClick={handleConnectGitHub}
              disabled={connecting || !authStatus?.oauthConfigured}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] bg-[#161F30] border border-[#D4AF37]/50 rounded-md hover:bg-[#1e293b] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <GitBranch className="w-4 h-4 text-[#D4AF37]" />
              {connecting
                ? 'Waiting for GitHub...'
                : `Connect GitHub & Push to ${createNewRepo ? newRepoName || 'New Repo' : repoFolderName}`}
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePushToGitHub}
              disabled={pushing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] bg-[#161F30] border border-[#D4AF37]/60 rounded-md hover:bg-[#1e293b] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[#D4AF37]" />
              {pushing
                ? 'Pushing Atomic Commit...'
                : createNewRepo
                  ? `Push New Repo (${newRepoName || 'bvai-vps-pipeline'})`
                  : exportScope === 'platform'
                    ? `Push Phase 1–3 Upgrade to ${repoFolderName}`
                    : `Push to ${repoFolderName}/${normalizedSubdir}`}
            </button>
          )}
        </section>
      </div>

      {/* Step-by-Step Zero-Docker VPS Deployment Runbook */}
      <section className="rounded-lg border border-white/[0.08] bg-[#111827] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            5-Minute Ubuntu 24.04 VPS Deployment Commands
          </h2>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            Native FFmpeg + Raqm Bengali shaping + systemd daemon ({config.queueMode} mode) · Zero
            Docker bloat
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-md bg-[#0B111E] border border-white/[0.08] overflow-hidden">
            <div className="px-3.5 py-2 border-b border-white/[0.08] bg-[#161F30] flex items-center justify-between text-xs">
              <span className="font-medium text-[#E2E8F0]">Install & Start Services</span>
              <button
                type="button"
                onClick={() => copyText('deploy', vpsDeployScript)}
                className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white"
              >
                {copiedCmd === 'deploy' ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
            </div>
            <pre className="p-3.5 text-xs font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
              {vpsDeployScript}
            </pre>
          </div>

          <div className="rounded-md bg-[#0B111E] border border-white/[0.08] overflow-hidden">
            <div className="px-3.5 py-2 border-b border-white/[0.08] bg-[#161F30] flex items-center justify-between text-xs">
              <span className="font-medium text-[#E2E8F0]">Pre-Flight Verification & Health</span>
              <button
                type="button"
                onClick={() => copyText('verify', verifyCommands)}
                className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white"
              >
                {copiedCmd === 'verify' ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
            </div>
            <pre className="p-3.5 text-xs font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
              {verifyCommands}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
