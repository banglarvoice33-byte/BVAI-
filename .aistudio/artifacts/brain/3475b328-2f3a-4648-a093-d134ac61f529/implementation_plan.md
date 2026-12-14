# BVAI Broadcast Autonomy Studio & DevOps Deployment Workbench

An integrated newsroom production studio and DevOps deployment workbench that runs the BVAI News Autonomy Architect pipeline live with Gemini, previews the 9:16 vertical broadcast layout, and packages a complete, conflict-free Python and native FFmpeg v2.0 deployment bundle (supporting both Supabase queue workers and standalone folder-watchers with YouTube auto-publishing) into a downloadable ZIP archive or direct GitHub repository push.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Your Phase 1 preferences are locked into this design. One minor note: since the primary TTS question was skipped, the system uses your recommended default (**Sarvam Bulbul v4 with Edge-TTS fallback and Whisper alignment**, while also supporting Google Cloud TTS and ElevenLabs).

- **Dual Queue Architecture (Confirmed)**: The generated production bundle ships with both an atomic Supabase queue daemon (compatible with `claim_video_generation_job` and `video-upload-authorize`) and a standalone `input -> processing -> output -> failed` folder-watcher service, selectable via a single CLI flag or systemd unit.
- **Primary Voice & Captioning (Recommended Default)**: Configured for Sarvam AI Bulbul v4 (`bn-IN`, `0.92` pace) cascading automatically to Google Cloud TTS, ElevenLabs v3, and Edge-TTS (`bn-BD-NabanitaNeural`), aligned via Whisper + Needleman-Wunsch into `libass` (`Noto Sans Bengali`).
- **Post-QC Auto-Publishing (Confirmed)**: After FFmpeg rendering passes `ffprobe` stream validation and `-16.0 LUFS` (`±1.5 LU`, `≤ -1.0 dBTP`) loudness verification, the worker automatically uploads ready videos via YouTube Data API v3 (OAuth2 refresh token) while routing `FLAGGED` items cleanly to the review queue and Telegram alerts without blocking production.
- **Full Workbench Delivery (Confirmed)**: Includes the live BVAI Architect Studio, real server-built ZIP export (`bvai-vps-pipeline-v2.zip` with SHA-256 verification), and one-click GitHub repository push via GitHub OAuth 2.0.
- **GitHub OAuth Setup Requirement**: Pushing directly to a GitHub repository uses standard GitHub OAuth (`repo` scope) configured via `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in environment secrets; until connected, the ZIP archive download and one-command VPS setup script remain immediately available without login.

---

### 1. Overview & Core Concept

- **What It Does**: Eliminates manual copy-pasting and deployment friction by unifying two workflows in one console:
  1. **Newsroom Architect Studio**: Paste any Bengali or English news source to generate the complete 4-section BVAI production output (Dual Display/TTS-Normalized Bengali Script, 9:16 Broadcast Storyboard, Honest Verification & TASL Credit Report, and Validated Automation JSON) using Gemini on the server.
  2. **Production Bundle & Deployment Exporter**: Inspect every conflict-resolved Python, FFmpeg, systemd, and YouTube uploader module, customize deployment targets (Supabase Worker, Folder Watcher, or Both; YouTube Auto-Publish + Telegram alerts), download the verified `.zip` archive directly, or push the entire repository cleanly to GitHub.
- **Target Audience**: Newsroom automation architects, DevOps engineers, and solo media operators deploying zero-Docker Python + FFmpeg broadcast pipelines onto Ubuntu VPS or local Linux/Windows hosts.
- **Key Value**: Resolves every production conflict upfront (locked `135 WPM` pacing, `-16 LUFS` voice with `-22 dB` bed, 3-layer zero-collision `1080x1920` broadcast frame, `yuv420p` concatenation, honest `exiftool`/`c2patool`/dHash checks, and non-blocking `FLAG` routing) and delivers deployable artifacts in one click.

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Architect Studio View**: User pastes raw news text or loads a curated sample news item, selects target duration (`35s`, `42s`, `45s`), and clicks **Generate Blueprint**. The studio displays the dual Bengali scripts (Display vs. TTS Spoken words with live WPM word-count budget check), an interactive 9:16 Broadcast Frame Preview showing the zero-collision layout (`Top Pills -> Upper Headline Card -> 3-Layer Blurred-Bokeh + Framed Footage -> Karaoke Caption Safe-Zone -> Source Credit`), the TASL & verification audit table, and the validated JSON payload.
  2. **Bundle Inspector & Configurator View**: User toggles deployment options (Queue Mode: Dual / Supabase / Folder Watcher; TTS Priority Order; YouTube Auto-Publish & Privacy Status; Audio Spec `-16 LUFS` / `-22 dB` bed), searches and inspects any generated file in the bundle with live syntax preview, and verifies all pre-flight invariants.
  3. **Export & Deploy View**: User either clicks **Download Production ZIP** (generates and streams the real `.zip` archive plus SHA-256 digest and one-command `curl`/VPS bootstrap instructions) or clicks **Connect GitHub** (opens OAuth popup), picks or creates a target repository, and commits the full `bvai-vps-pipeline` tree directly to GitHub.
- **Visual Identity & Theme** (aligned with SaaS & Developer Console standards):
  - *Aesthetic Direction*: Crisp, high-density editorial DevOps console with dark slate structural clarity and restrained metallic-gold / signal-crimson broadcast accents.
  - *Color Palette*: Deep charcoal-slate canvas (`#0B111E` / `#111827`) for 60% background field, flat `#161F30` structural surfaces separated by `1px` hairline borders (`rgba(255,255,255,0.08)`), warm alabaster `#F8FAFC` primary typography, and concentrated accent points (`#D4AF37` broadcast gold for primary focus/highlights, `#16A34A` nominal pass, `#D97706` flagged review, `#DC2626` alert/failure — always paired with explicit text labels).
  - *Typography & Hierarchy*: `Plus Jakarta Sans` for headings and navigation, `DM Sans` (with `Noto Sans Bengali` fallback) for crisp Bengali & English body copy, and `JetBrains Mono` with `tabular-nums` for WPM budgets, timestamps, LUFS audio metrics, SHA-256 hashes, and code inspection.
  - *Layout & Restraint*: Fixed `256px` left workspace navigation rail paired with a clean single-row top bar (breadcrumb trail + primary **Download ZIP** action), single-elevation flat panels with no nested cards-within-cards, no decorative status dots, no pill-badge clutter on static metadata (using `·` separators), and zero simulated telemetry tickers.
- **Interactive Feedback & Motion**: Tab switching, file-tree selection, and drawer expansions settle within `150ms–200ms` (`cubic-bezier(0.16, 1, 0.3, 1)`); Gemini generation displays structured loading skeletons and clear actionable errors if `GEMINI_API_KEY` or `GITHUB_CLIENT_ID` is unset.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Server-Generated Real ZIP + Direct GitHub Git Data API Push**
  - *Chosen Approach*: Build the complete production bundle dynamically in the Express backend (`jszip`) and support atomic multi-file commits via GitHub's REST Git Trees/Commits API after GitHub OAuth.
  - *Why*: Users get an immediately usable `.zip` archive with zero manual file assembly, plus genuine one-click GitHub repository creation/push without needing CLI Git credentials in the browser.
  - *Alternatives Considered*: Displaying static text blocks or shell-script echoes only, which caused friction and copy-paste errors.
- **Decision 2: Unified Dual-Mode Worker Package (Supabase Queue + Folder Watcher + YouTube Publisher)**
  - *Chosen Approach*: Bundle a shared core (`config`, `schemas`, `bn_normalizer`, `brain_architect`, `tts_engine`, `asset_manager`, `caption_bridge`, `broadcast_renderer`, `youtube_publisher`, `notifier`) driven by two entry modes in `orchestrator.py` (`--daemon` for Supabase RPC queue, `--watch-folder` for `input/ -> processing/ -> output/ -> failed/`, plus `--local-json` and `--doctor`).
  - *Why*: Eliminates duplicated rendering code while satisfying both existing Supabase production deployments and standalone VPS/Windows folder-drop automation.
  - *Alternatives Considered*: Two separate codebases, which would reintroduce drift in LUFS targets, Bengali normalization, and `yuv420p` filtergraphs.
- **Decision 3: Honest Verification & Non-Blocking YouTube Auto-Publish Gate**
  - *Chosen Approach*: Enforce `ffprobe` + `ebur128` (`-16.0 LUFS ±1.5`, `TP ≤ -1.0 dBTP`) before any YouTube upload. Ready (`READY`) videos auto-upload via YouTube Data API v3 (`youtube_publisher.py`) with optional Supabase sync; `FLAGGED` videos (e.g., missing C2PA manifest or unverified stock clip) can either hold in `review_queue` (`unlisted` or held) or alert Telegram immediately so bad footage never auto-publishes silently as public news.
  - *Why*: Protects channel credibility and copyright compliance while keeping automated throughput running continuously.

---

### 4. Technical Architecture & Data Strategy

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                   React SPA Workbench (Port 3000 via Vite)                │
│  ┌──────────────────────┐ ┌─────────────────────┐ ┌────────────────────┐  │
│  │ Architect Studio     │ │ Bundle Configurator │ │ GitHub & ZIP Export│  │
│  │ (Script, 9:16 Stage, │ │ (Dual Queue, TTS,   │ │ (OAuth Popup, Repo │  │
│  │  TASL & JSON Audit)  │ │  YouTube QC Rules)  │ │  Picker, ZIP Stream)│  │
│  └──────────┬───────────┘ └──────────┬──────────┘ └─────────┬──────────┘  │
└─────────────┼────────────────────────┼──────────────────────┼─────────────┘
              │ POST /api/architect    │ GET /api/bundle/files│ GET/POST
              ▼                        ▼ / POST /api/bundle/zip /api/auth/* & /api/github/*
┌───────────────────────────────────────────────────────────────────────────┐
│                    Express Server (server.ts, Port 3000)                  │
│  ┌──────────────────────┐ ┌─────────────────────┐ ┌────────────────────┐  │
│  │ Gemini Architect API │ │ Production Bundle   │ │ GitHub OAuth &     │  │
│  │ (@google/genai       │ │ Assembler (Real v2  │ │ Git Trees Push API │  │
│  │  gemini-4-hydrogen)  │ │  Python+FFmpeg+ZIP) │ │ (HttpOnly Cookie)  │  │
│  └──────────────────────┘ └─────────────────────┘ └────────────────────┘  │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Studio Blueprint State**: Structured `ArchitectBlueprint` JSON (news metadata, `display_script_bn`, `spoken_script_bn`, word count & estimated duration at `135 WPM`, `pronunciation_guide`, `visual_assets` timeline with `TASL` & honest `verification_checks`, and `flag_reasons`). Stored in component state with optional browser `localStorage` history of generated blueprints for quick reload.
  - **Bundle Configuration State**: Typed configuration (`queueMode: 'both' | 'supabase' | 'folder'`, `ttsOrder`, `youtubeAutoPublish`, `youtubeDefaultPrivacy`, `voiceLufs`, `musicRelativeDb`, `resolution`, `enableTelegramAlerts`) that dynamically parameterizes `production_spec.json`, `.env.example`, `deploy/bvai-renderer.service`, and `deploy/bvai-watcher.service` inside the generated archive and GitHub commit.
  - **GitHub OAuth Session State**: Ephemeral server-side `globalThis` session map keyed by an `HttpOnly; Secure; SameSite=None` session cookie (with `app.set('trust proxy', 1)`), paired with single-use browser-bound `oauth_state_nonce` CSRF protection and strict `Origin` checks on all state-changing routes.
- **Interactive Component & State Mapping**:
  - Submitting news input validates length and dispatches `POST /api/architect` to Gemini (`gemini-4-hydrogen` with structured `responseSchema`), returning validated JSON and updating the interactive 9:16 storyboard preview (clicking any timeline segment highlights its overlay card, micro-label, and verification checks).
  - Changing any deployment toggle regenerates the live file list and manifests via `POST /api/bundle/preview`, immediately updating the code inspector and pre-flight config preview.
  - Clicking **Download Production ZIP** calls `POST /api/bundle/zip`, streaming a real binary `application/zip` attachment along with its SHA-256 checksum.
  - Clicking **Connect GitHub** opens the GitHub OAuth popup via `/api/auth/url`, receives `OAUTH_AUTH_SUCCESS` via exact-origin `postMessage`, loads the user's repositories (`GET /api/github/repos`), and enables **Create Repo & Push** (`POST /api/github/push`) to commit the entire production bundle atomically.
- **Security Safeguards**:
  - All Gemini API keys (`GEMINI_API_KEY`) and GitHub OAuth credentials (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`) remain strictly on the Express server via `process.env` and are never exposed to client bundles or UI inputs.
  - Generated `.env.example` templates inside the downloadable bundle and GitHub push contain blank placeholders only, ensuring secrets are never accidentally committed to GitHub.
  - OAuth callbacks enforce single-use browser-bound state verification (`timingSafeEqual`), `SameSite=None; Secure; HttpOnly` cookies, and exact `Origin` checks on all authenticated POST endpoints.
