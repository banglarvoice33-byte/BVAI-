import crypto from 'node:crypto';
import JSZip from 'jszip';
import type { BundleConfig, BundleFileEntry, BundlePreviewResponse, ExportScope } from '../src/types/bvai.ts';
import {
  buildBnNormalizerPy,
  buildBrainArchitectPy,
  buildConfigPy,
  buildSchemasPy,
  buildTtsEnginePy,
} from './templates/pythonCore.ts';
import {
  buildAssetManagerPy,
  buildBroadcastRendererPy,
  buildCaptionBridgePy,
  buildNotifierPy,
  buildOrchestratorPy,
  buildSupabaseBridgePy,
  buildYoutubePublisherPy,
} from './templates/pythonPipeline.ts';
import { buildEditorialQcPy } from './templates/pythonEditorialQc.ts';
import {
  buildEditorialCmsMigrationSql,
  buildEditorialHardeningMigrationSql,
  buildRevalidateRouteTs,
} from './templates/supabaseCmsUpgrade.ts';
import {
  buildBreakingMarqueeTsx,
  buildEditorialGlobalsCss,
  buildHeroBentoTsx,
  buildJsonLdTs,
  buildLiveBlogTsx,
  buildSwrCacheTs,
  buildVideoHubTsx,
} from './templates/frontendEditorialUpgrade.ts';
import {
  buildFrontendHardeningTestsTsx,
  buildPythonEditorialQcTestsPy,
} from './templates/editorialTestsUpgrade.ts';
import {
  buildBootstrapEditorialAdminSql,
  buildEditorialDeployWorkflowYml,
  buildFrontendEnvExample,
} from './templates/devopsDeployUpgrade.ts';

export const DEFAULT_BUNDLE_CONFIG: BundleConfig = {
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

function buildProductionSpecJson(cfg: BundleConfig): string {
  const [wStr, hStr] = cfg.resolution.split('x');
  const width = Number(wStr) || 1080;
  const height = Number(hStr) || 1920;

  return JSON.stringify(
    {
      width,
      height,
      fps: 30,
      target_wpm: cfg.targetWpm,
      speed: 0.92,
      duration_min_sec: 25,
      duration_max_sec: 60,
      voice_lufs: cfg.voiceLufs,
      lufs_tolerance: 1.5,
      true_peak_dbtp: -1.0,
      music_relative_db: cfg.musicRelativeDb,
      caption_margin_v: height > width ? 590 : 90,
      caption_min_anchor_ratio: 0.5,
      publish_mode: cfg.youtubeAutoPublish ? 'youtube_auto' : 'needs_review',
      youtube_auto_publish: cfg.youtubeAutoPublish,
      youtube_default_privacy: cfg.youtubeDefaultPrivacy,
      flagged_handling: cfg.flaggedHandling,
    },
    null,
    2,
  );
}

function buildEnvExample(cfg: BundleConfig): string {
  return `# BVAI Production Pipeline Environment Configuration
# Copy to /etc/bvai/worker.env (chmod 600) on Linux VPS or .env on Windows

# Deployment & Paths
BVAI_REPO_DIR=/opt/bvai/repo
BVAI_SPEC_PATH=/opt/bvai/bvai-vps-pipeline/production_spec.json
BVAI_WORK_DIR=/var/lib/bvai/jobs
BVAI_OUTPUT_DIR=/var/lib/bvai/output
BVAI_INPUT_DIR=/var/lib/bvai/input
BVAI_PROCESSING_DIR=/var/lib/bvai/processing
BVAI_FAILED_DIR=/var/lib/bvai/failed
BVAI_FONT_PATH=/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf
BVAI_MUSIC_BED_PATH=
BVAI_KEY_SFX_PATH=
BVAI_LICENSED_DROP_DIR=/var/lib/bvai/licensed

# AI Brain Provider (gemini | openrouter | openai | groq | anthropic)
AI_PROVIDER=gemini
AI_API_KEY=
AI_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=gemini-3.5-flash-lite
GEMINI_MODELS=gemini-3.5-flash-lite,gemini-3.5-flash
OPENROUTER_API_KEY=
META_LLAMA_API_KEY=
AGNES_API_KEY=
AGNES_BASE_URL=
AGNES_MODELS=

# TTS Provider Priority (${cfg.ttsOrder.join(',')})
TTS_PROVIDER_ORDER=${cfg.ttsOrder.join(',')}
SARVAM_API_KEY=
SARVAM_SPEAKER=arnab_bn_conversation
GOOGLE_TTS_API_KEY=
GOOGLE_TTS_VOICE=bn-IN-Wavenet-A
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
ELEVENLABS_MODEL_ID=eleven_v3
EDGE_TTS_VOICE=bn-BD-NabanitaNeural
EDGE_TTS_RATE=-8%

# Whisper Karaoke Captioning
GROQ_API_KEY=
CAPTION_OPENAI_API_KEY=

# Visual Sourcing & Multi-Engine Verification
PEXELS_API_KEY=
PIXABAY_API_KEY=
DVIDS_API_KEY=
GOOGLE_VISION_API_KEY=
TINEYE_API_KEY=
BVAI_C2PA_BIN=c2patool
BVAI_USER_AGENT=BanglarVoiceNewsBot/1.0 (+https://banglarvoice24news.com)

# YouTube Data API v3 Auto-Publishing (after QC)
YOUTUBE_CLIENT_ID=
YOUTUBE_CLIENT_SECRET=
YOUTUBE_REFRESH_TOKEN=
YOUTUBE_CHANNEL_ID=

# Supabase Queue & Storage Sync (Required for --daemon mode)
ENABLE_SUPABASE_SYNC=${cfg.enableSupabaseSync ? 'true' : 'false'}
SUPABASE_URL=
SUPABASE_DB_URL=
SUPABASE_SERVICE_ROLE_KEY=
VIDEO_UPLOAD_TOKEN=

# Telegram Editorial Alerts
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHANNEL_ID=

# Worker Runtime
POLL_INTERVAL_SECONDS=15
FAIL_ON_LOW_LUFS=true
BVAI_QC_TIMEOUT_SEC=8.0
BVAI_HEALTH_PORT=8088
BVAI_RETENTION_DAYS=7
`;
}

function buildInstallVpsSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Native Ubuntu 24.04 VPS install (~220 MB total footprint, zero Docker)
sudo apt-get update
sudo apt-get install -y \\
  ffmpeg \\
  python3 python3-venv python3-pip \\
  libfreetype6-dev libharfbuzz-dev libfribidi-dev libraqm0 libraqm-dev \\
  fonts-noto-core fonts-noto-extra fontconfig \\
  libimage-exiftool-perl \\
  curl unzip

fc-cache -fv

if ! id -u bvai >/dev/null 2>&1; then
  sudo useradd -m -s /bin/bash bvai
fi

sudo mkdir -p /opt/bvai/bvai-vps-pipeline \\
  /var/lib/bvai/{jobs,output,input,processing,failed} \\
  /var/log/bvai /etc/bvai
sudo chown -R bvai:bvai /opt/bvai /var/lib/bvai /var/log/bvai

python3 -m venv /opt/bvai/venv
/opt/bvai/venv/bin/pip install --upgrade pip
/opt/bvai/venv/bin/pip install -r requirements.txt

/opt/bvai/venv/bin/python - <<'PY'
from PIL import features
assert features.check("raqm"), "PIL libraqm support is missing! Check libraqm0/libharfbuzz-dev."
print("OK: PIL Raqm Bengali conjunct shaping enabled")
PY

echo "Base system installed successfully."
`;
}

function buildDeployVpsSh(cfg: BundleConfig): string {
  const enableSupabase = cfg.queueMode === 'both' || cfg.queueMode === 'supabase';
  const enableWatcher = cfg.queueMode === 'both' || cfg.queueMode === 'folder';

  return `#!/usr/bin/env bash
set -euo pipefail

PIPELINE_DIR="/opt/bvai/bvai-vps-pipeline"
ENV_FILE="/etc/bvai/worker.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: Copy \${PIPELINE_DIR}/.env.example to \${ENV_FILE} (chmod 600) and fill your secrets first." >&2
  exit 1
fi

echo "1/4 Installing OS dependencies & Python venv..."
bash "\${PIPELINE_DIR}/deploy/install_vps.sh"

echo "2/4 Installing systemd services & logrotate..."
sudo cp "\${PIPELINE_DIR}/deploy/bvai-logrotate" /etc/logrotate.d/bvai-renderer
${enableSupabase ? 'sudo cp "${PIPELINE_DIR}/deploy/bvai-renderer.service" /etc/systemd/system/bvai-renderer.service' : '# Supabase daemon disabled in config'}
${enableWatcher ? 'sudo cp "${PIPELINE_DIR}/deploy/bvai-watcher.service" /etc/systemd/system/bvai-watcher.service' : '# Folder watcher disabled in config'}
sudo systemctl daemon-reload

echo "3/4 Running DevOps pre-flight doctor..."
sudo -u bvai bash -c "set -a && source \${ENV_FILE} && set +a && /opt/bvai/venv/bin/python -m src.orchestrator --doctor"

echo "4/4 Enabling 24/7 systemd service(s)..."
${enableSupabase ? 'sudo systemctl enable --now bvai-renderer && sudo systemctl status bvai-renderer --no-pager -l' : ''}
${enableWatcher ? 'sudo systemctl enable --now bvai-watcher && sudo systemctl status bvai-watcher --no-pager -l' : ''}

echo "Deployment complete. Health endpoints:"
${enableSupabase ? 'curl -fsS http://127.0.0.1:8088/health && echo ""' : ''}
${enableWatcher ? 'curl -fsS http://127.0.0.1:8089/health && echo ""' : ''}
`;
}

function buildSystemdDaemonUnit(): string {
  return `[Unit]
Description=BVAI Supabase Queue Video Render Worker
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=bvai
Group=bvai
WorkingDirectory=/opt/bvai/bvai-vps-pipeline
EnvironmentFile=/etc/bvai/worker.env
ExecStart=/opt/bvai/venv/bin/python -m src.orchestrator --daemon
Restart=always
RestartSec=15
MemoryMax=2G
CPUQuota=150%
StandardOutput=append:/var/log/bvai/worker.log
StandardError=append:/var/log/bvai/worker.err.log

[Install]
WantedBy=multi-user.target
`;
}

function buildSystemdWatcherUnit(): string {
  return `[Unit]
Description=BVAI Standalone Folder-Watcher Video Worker
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=bvai
Group=bvai
WorkingDirectory=/opt/bvai/bvai-vps-pipeline
EnvironmentFile=/etc/bvai/worker.env
ExecStart=/opt/bvai/venv/bin/python -m src.orchestrator --watch-folder
Restart=always
RestartSec=10
MemoryMax=2G
CPUQuota=150%
StandardOutput=append:/var/log/bvai/watcher.log
StandardError=append:/var/log/bvai/watcher.err.log

[Install]
WantedBy=multi-user.target
`;
}

function buildWindowsNssmPs1(): string {
  return `# deploy/windows-nssm-setup.ps1
# Run in elevated PowerShell on Windows hosts after installing Python 3.11+, FFmpeg, and NSSM
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root "venv\\Scripts\\python.exe"

if (-not (Test-Path $VenvPython)) {
  python -m venv (Join-Path $Root "venv")
  & $VenvPython -m pip install --upgrade pip
  & $VenvPython -m pip install -r (Join-Path $Root "requirements.txt")
}

nssm install bvai-watcher $VenvPython "-m src.orchestrator --watch-folder"
nssm set bvai-watcher AppDirectory $Root
nssm set bvai-watcher AppStdout (Join-Path $Root "logs\\watcher.log")
nssm set bvai-watcher AppStderr (Join-Path $Root "logs\\watcher.err.log")
nssm start bvai-watcher
Write-Host "bvai-watcher Windows service started."
`;
}

function buildPackageZipSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
ARCHIVE_NAME="bvai-vps-pipeline.zip"
OUT_ZIP="$(dirname "$ROOT_DIR")/\${ARCHIVE_NAME}"

if grep -rnE "TODO|FIXME|NotImplementedError" "\${ROOT_DIR}/src"; then
  echo "ERROR: incomplete marker found in src/" >&2
  exit 1
fi

python3 -m py_compile "\${ROOT_DIR}"/src/*.py
bash -n "\${ROOT_DIR}/deploy/install_vps.sh" "\${ROOT_DIR}/deploy/deploy_vps.sh"

rm -f "\${OUT_ZIP}" "\${OUT_ZIP}.sha256"
(
  cd "$(dirname "$ROOT_DIR")"
  zip -r -X "\${ARCHIVE_NAME}" "$(basename "$ROOT_DIR")" -x "*/__pycache__/*" "*.pyc" "*/.env" "*/venv/*"
  sha256sum "\${ARCHIVE_NAME}" > "\${ARCHIVE_NAME}.sha256"
  unzip -t "\${ARCHIVE_NAME}" >/dev/null
)
echo "VERIFIED: \${OUT_ZIP}"
`;
}

function buildReadmeMd(cfg: BundleConfig): string {
  return `# BVAI Dual-Mode Broadcast Video Pipeline (v2.0)

Zero-Docker, crash-proof Python + Native FFmpeg broadcast production pipeline.

## Active Configuration
- **Queue Mode**: \`${cfg.queueMode}\`
- **Resolution**: \`${cfg.resolution}\` @ 30fps (\`yuv420p\`)
- **Bangla Narration Speed**: \`${cfg.targetWpm} WPM\` (\`0.92\` pace)
- **TTS Priority**: \`${cfg.ttsOrder.join(' -> ')}\`
- **Audio Target**: \`${cfg.voiceLufs} LUFS\` voice, \`${cfg.musicRelativeDb} dB\` background bed, \`-1.0 dBTP\` peak
- **YouTube Auto-Publish**: \`${cfg.youtubeAutoPublish ? `enabled (${cfg.youtubeDefaultPrivacy})` : 'disabled'}\` | Flagged items: \`${cfg.flaggedHandling}\`

## Quick Deploy on Ubuntu 24.04 VPS (5 Minutes)

\`\`\`bash
unzip bvai-vps-pipeline-v2.zip -d /opt/bvai/
cd /opt/bvai/bvai-vps-pipeline
sudo cp .env.example /etc/bvai/worker.env
sudo chmod 600 /etc/bvai/worker.env
sudo nano /etc/bvai/worker.env   # Fill AI_API_KEY, TTS keys, YouTube OAuth, Supabase URL/DB
bash deploy/deploy_vps.sh
\`\`\`

## Standalone Folder-Watcher Usage
Drop either:
1. A news JSON file (\`news_101.json\` with \`title_bn\`, \`content_bn\`, \`source_name\`) into \`/var/lib/bvai/input/\`, OR
2. A paired audio + media drop (\`clip_101.mp3\` + \`clip_101.jpg\` or \`.mp4\`, with optional \`clip_101.meta.json\`) into \`/var/lib/bvai/input/\`.

The watcher atomically moves inputs through \`processing/\`, renders and verifies \`${cfg.voiceLufs} LUFS\`, writes the finished MP4 to \`output/ready/\` or \`output/review_queue/\`, auto-uploads to YouTube if configured, and routes errors to \`failed/\`.
`;
}

export function generateBundleFiles(cfg: BundleConfig): BundleFileEntry[] {
  const entries: Array<{ path: string; category: BundleFileEntry['category']; content: string; executable?: boolean }> = [
    { path: 'README.md', category: 'docs', content: buildReadmeMd(cfg) },
    {
      path: 'pyproject.toml',
      category: 'config',
      content: `[project]\nname = "bvai-vps-pipeline"\nversion = "2.0.0"\nrequires-python = ">=3.11"\ndescription = "Zero-Docker Python + FFmpeg broadcast news video renderer for BVAI"\n`,
    },
    {
      path: 'requirements.txt',
      category: 'config',
      content: [
        'pydantic>=2.7.0,<3.0.0',
        'httpx>=0.27.0,<1.0.0',
        'pillow>=10.3.0,<12.0.0',
        'edge-tts>=6.1.12',
        'psycopg[binary]>=3.1.18,<4.0.0',
        'google-auth>=2.29.0',
        'google-api-python-client>=2.130.0',
        'pytest>=8.2.0,<9.0.0',
      ].join('\n') + '\n',
    },
    { path: '.env.example', category: 'config', content: buildEnvExample(cfg) },
    {
      path: '.gitignore',
      category: 'config',
      content: `venv/\n__pycache__/\n*.py[cod]\n.env\n*.mp4\n*.mp3\n*.wav\n*.png\n*.jpg\n*.ass\n*.vtt\n*.apk\n*.aab\nlogs/\n`,
    },
    { path: 'production_spec.json', category: 'config', content: buildProductionSpecJson(cfg) + '\n' },
    { path: 'package_zip.sh', category: 'deploy', content: buildPackageZipSh(), executable: true },
    { path: 'deploy/install_vps.sh', category: 'deploy', content: buildInstallVpsSh(), executable: true },
    { path: 'deploy/deploy_vps.sh', category: 'deploy', content: buildDeployVpsSh(cfg), executable: true },
    { path: 'deploy/bvai-renderer.service', category: 'deploy', content: buildSystemdDaemonUnit() },
    { path: 'deploy/bvai-watcher.service', category: 'deploy', content: buildSystemdWatcherUnit() },
    {
      path: 'deploy/bvai-logrotate',
      category: 'deploy',
      content: `/var/log/bvai/*.log {\n    daily\n    rotate 14\n    compress\n    delaycompress\n    missingok\n    notifempty\n    copytruncate\n}\n`,
    },
    { path: 'deploy/windows-nssm-setup.ps1', category: 'deploy', content: buildWindowsNssmPs1() },
    { path: 'src/__init__.py', category: 'python', content: `"""BVAI zero-Docker production broadcast video pipeline v2.0."""\n` },
    { path: 'src/config.py', category: 'python', content: buildConfigPy() },
    { path: 'src/schemas.py', category: 'python', content: buildSchemasPy() },
    { path: 'src/bn_normalizer.py', category: 'python', content: buildBnNormalizerPy() },
    { path: 'src/brain_architect.py', category: 'python', content: buildBrainArchitectPy() },
    { path: 'src/tts_engine.py', category: 'python', content: buildTtsEnginePy() },
    { path: 'src/asset_manager.py', category: 'python', content: buildAssetManagerPy() },
    { path: 'src/caption_bridge.py', category: 'python', content: buildCaptionBridgePy() },
    { path: 'src/broadcast_renderer.py', category: 'python', content: buildBroadcastRendererPy() },
    { path: 'src/youtube_publisher.py', category: 'python', content: buildYoutubePublisherPy() },
    { path: 'src/supabase_bridge.py', category: 'python', content: buildSupabaseBridgePy() },
    { path: 'src/editorial_qc.py', category: 'python', content: buildEditorialQcPy() },
    { path: 'src/notifier.py', category: 'python', content: buildNotifierPy() },
    { path: 'src/orchestrator.py', category: 'python', content: buildOrchestratorPy() },
    { path: 'tests/__init__.py', category: 'python', content: '' },
    { path: 'tests/test_editorial_qc.py', category: 'python', content: buildPythonEditorialQcTestsPy() },
  ];

  return entries.map((e) => ({
    path: e.path,
    category: e.category,
    content: e.content,
    executable: Boolean(e.executable),
    bytes: Buffer.byteLength(e.content, 'utf8'),
  }));
}

export function generatePlatformUpgradeFiles(cfg: BundleConfig): BundleFileEntry[] {
  const pipelineFiles = generateBundleFiles(cfg).map((f) => ({
    ...f,
    path: `bvai-vps-pipeline/${f.path}`,
  }));

  const monorepoUpgrades: Array<{ path: string; category: BundleFileEntry['category']; content: string }> = [
    {
      path: 'arch-review-20261214/supabase/migrations/20261214010000_editorial_cms_rbac_cloudflare.sql',
      category: 'sql',
      content: buildEditorialCmsMigrationSql(),
    },
    {
      path: 'arch-review-20261214/supabase/migrations/20261214020000_editorial_hardening_dlq_locks.sql',
      category: 'sql',
      content: buildEditorialHardeningMigrationSql(),
    },
    {
      path: 'arch-review-20261214/frontend/app/api/newsroom/revalidate/route.ts',
      category: 'frontend',
      content: buildRevalidateRouteTs(),
    },
    {
      path: 'arch-review-20261214/frontend/lib/json-ld.ts',
      category: 'frontend',
      content: buildJsonLdTs(),
    },
    {
      path: 'arch-review-20261214/frontend/lib/swr-cache.ts',
      category: 'frontend',
      content: buildSwrCacheTs(),
    },
    {
      path: 'arch-review-20261214/frontend/styles/globals.css',
      category: 'frontend',
      content: buildEditorialGlobalsCss(),
    },
    {
      path: 'arch-review-20261214/frontend/components/breaking-marquee.tsx',
      category: 'frontend',
      content: buildBreakingMarqueeTsx(),
    },
    {
      path: 'arch-review-20261214/frontend/components/hero-bento.tsx',
      category: 'frontend',
      content: buildHeroBentoTsx(),
    },
    {
      path: 'arch-review-20261214/frontend/components/live-blog.tsx',
      category: 'frontend',
      content: buildLiveBlogTsx(),
    },
    {
      path: 'arch-review-20261214/frontend/components/video-hub.tsx',
      category: 'frontend',
      content: buildVideoHubTsx(),
    },
    {
      path: 'arch-review-20261214/frontend/__tests__/editorial-hardening.test.tsx',
      category: 'frontend',
      content: buildFrontendHardeningTestsTsx(),
    },
    {
      path: 'arch-review-20261214/frontend/.env.example',
      category: 'config',
      content: buildFrontendEnvExample(),
    },
    {
      path: 'arch-review-20261214/supabase/seed/bootstrap_editorial_admin.sql',
      category: 'sql',
      content: buildBootstrapEditorialAdminSql(),
    },
    {
      path: '.github/workflows/editorial-platform-deploy.yml',
      category: 'deploy',
      content: buildEditorialDeployWorkflowYml(),
    },
  ];

  const mappedUpgrades: BundleFileEntry[] = monorepoUpgrades.map((u) => ({
    path: u.path,
    category: u.category,
    content: u.content,
    executable: false,
    bytes: Buffer.byteLength(u.content, 'utf8'),
  }));

  return [...pipelineFiles, ...mappedUpgrades];
}

export function verifyZeroStubs(files: BundleFileEntry[]): boolean {
  const markerRe = /\b(TODO|FIXME|NotImplementedError)\b/;
  return files
    .filter((f) => f.category === 'python' || f.category === 'frontend' || f.category === 'sql')
    .every((f) => !markerRe.test(f.content));
}

export async function buildZipArchive(
  cfg: BundleConfig,
  scope: ExportScope = 'pipeline',
): Promise<{
  buffer: Buffer;
  sha256: string;
  preview: BundlePreviewResponse;
}> {
  const files = scope === 'platform' ? generatePlatformUpgradeFiles(cfg) : generateBundleFiles(cfg);
  const zeroStubVerified = verifyZeroStubs(files);
  const zip = new JSZip();

  if (scope === 'platform') {
    for (const file of files) {
      zip.file(file.path, file.content, {
        unixPermissions: file.executable ? '755' : '644',
      });
    }
  } else {
    const root = zip.folder('bvai-vps-pipeline');
    if (!root) {
      throw new Error('Failed to initialize zip root folder');
    }
    for (const file of files) {
      root.file(file.path, file.content, {
        unixPermissions: file.executable ? '755' : '644',
      });
    }
  }

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const totalBytes = files.reduce((acc, f) => acc + f.bytes, 0);
  const archiveName = scope === 'platform' ? 'bvai-platform-upgrade-v2.zip' : 'bvai-vps-pipeline-v2.zip';

  return {
    buffer,
    sha256,
    preview: {
      archiveName,
      fileCount: files.length,
      totalBytes,
      sha256,
      zeroStubVerified,
      files,
    },
  };
}
