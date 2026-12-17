import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import type { BroadcastPackageRecord, CadenceType } from '../../server/types';

interface BroadcastDeskProps {
  packages: BroadcastPackageRecord[];
  onPackageCreated: (pkg: BroadcastPackageRecord) => void;
}

const LIVE_BEATS = [
  'Bangladesh economy remittance export port update',
  'Dhaka metro rail urban transport update',
  'Bangladesh renewable energy solar power grid',
  'Global trade supply chain South Asia summit',
];

export function BroadcastDesk({ packages, onPackageCreated }: BroadcastDeskProps) {
  const [topicQuery, setTopicQuery] = useState(LIVE_BEATS[0]);
  const [cadenceType, setCadenceType] = useState<CadenceType>('peak_hour_video');
  const [targetDurationSec, setTargetDurationSec] = useState(42);
  const [allowDuplicateOverride, setAllowDuplicateOverride] = useState(false);
  const [isProducing, setIsProducing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const [normInput, setNormInput] = useState(
    '২৫/১১/২০২৬ তারিখে ইউএন ও ডিএমপি জানিয়েছে, শহরের পরিবহন ব্যয় ১০% কমে ১২৯৯ টাকা হয়েছে।',
  );
  const [normOutput, setNormOutput] = useState<{
    normalizedText: string;
    wordCount: number;
    appliedTransformations: string[];
    estimatedSecAt149Wpm?: number;
    hasLeftoverTokens?: boolean;
    budget?: { targetWords: number; minWords: number; maxWords: number };
  } | null>(null);
  const [normLoading, setNormLoading] = useState(false);

  const activePackage =
    packages.find((p) => p.id === selectedId) ?? packages[0] ?? null;

  const handleProduce = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicQuery.trim() || isProducing) return;
    setIsProducing(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/pipeline/produce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicQuery: topicQuery.trim(),
          cadenceType,
          targetDurationSec,
          allowDuplicateOverride,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Pipeline execution failed');
      }
      onPackageCreated(data.packageRecord);
      setSelectedId(data.packageRecord.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Production request failed');
    } finally {
      setIsProducing(false);
    }
  };

  const handleTestNormalizer = async () => {
    if (!normInput.trim()) return;
    setNormLoading(true);
    try {
      const res = await fetch('/api/normalizer/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: normInput, targetDurationSec }),
      });
      if (res.ok) {
        setNormOutput(await res.json());
      }
    } finally {
      setNormLoading(false);
    }
  };

  const handleCopyContract = async () => {
    if (!activePackage) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(activePackage.contract, null, 2),
      );
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadJson = () => {
    if (!activePackage) return;
    const blob = new Blob([JSON.stringify(activePackage.contract, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activePackage.id}_contract.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Production Trigger Header */}
      <section className="border-t-2 border-[var(--nyt-border-strong)] bg-[var(--nyt-surface)] pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--nyt-border)] pb-4">
          <div>
            <h1 className="font-editorial text-2xl font-bold text-[var(--nyt-ink-primary)]">
              বাংলার ভয়েস · Autonomous Broadcast Desk
            </h1>
            <p className="editorial-prose mt-2 text-sm text-[var(--nyt-ink-primary)]">
              4-Module Autonomy: Search Grounding &amp; Wire Extraction → 72h Episodic Dedup →
              Inverted Pyramid &amp; 149 WPM TTS Normalizer → 7-Tier Forensics &amp; 3-Layer FFmpeg MP4.
            </p>
          </div>
          <span className="font-mono-code text-xs font-semibold text-[var(--nyt-editorial-blue-ink)]">
            149 WPM · 40–45s Broadcast Standard
          </span>
        </div>

        <form onSubmit={handleProduce} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-5">
              <label
                htmlFor="topic-query"
                className="block text-xs font-semibold text-[var(--nyt-ink-primary)]"
              >
                News Event / Grounded Topic Query
              </label>
              <input
                id="topic-query"
                type="text"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
                placeholder="Enter breaking topic, region, or event to verify and produce..."
                className="min-h-[44px] w-full rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-canvas)] px-4 py-2 text-sm text-[var(--nyt-ink-primary)] placeholder:text-[var(--nyt-ink-secondary)] focus:border-[var(--nyt-border-strong)] focus:outline-none"
              />
            </div>

            <div className="space-y-2 lg:col-span-4">
              <label
                htmlFor="cadence-select"
                className="block text-xs font-semibold text-[var(--nyt-ink-primary)]"
              >
                Cadence Slot
              </label>
              <select
                id="cadence-select"
                value={cadenceType}
                onChange={(e) => setCadenceType(e.target.value as CadenceType)}
                className="min-h-[44px] w-full rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-canvas)] px-4 py-2 text-sm text-[var(--nyt-ink-primary)] focus:border-[var(--nyt-border-strong)] focus:outline-none"
              >
                <option value="peak_hour_video">Peak-Hour Video (MP4 + Audio)</option>
                <option value="14_min_article">14-Min Article + Audio</option>
              </select>
            </div>

            <div className="space-y-2 lg:col-span-3">
              <label
                htmlFor="duration-select"
                className="block text-xs font-semibold text-[var(--nyt-ink-primary)]"
              >
                Target Script Length ({targetDurationSec}s)
              </label>
              <select
                id="duration-select"
                value={targetDurationSec}
                onChange={(e) => setTargetDurationSec(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-canvas)] px-4 py-2 text-sm text-[var(--nyt-ink-primary)] focus:border-[var(--nyt-border-strong)] focus:outline-none"
              >
                <option value={40}>40 sec (95–100 words)</option>
                <option value={42}>42 sec (100–105 words)</option>
                <option value={45}>45 sec (108–112 words)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--nyt-border)] pb-6">
            <div className="flex flex-wrap items-center gap-2">
              {LIVE_BEATS.map((beat) => (
                <button
                  key={beat}
                  type="button"
                  onClick={() => setTopicQuery(beat)}
                  className="min-h-[36px] rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-well)] px-3 py-1 text-left text-xs font-medium text-[var(--nyt-ink-primary)] transition-colors hover:border-[var(--nyt-border-strong)]"
                >
                  {beat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-xs text-[var(--nyt-ink-secondary)]">
                <input
                  type="checkbox"
                  checked={allowDuplicateOverride}
                  onChange={(e) => setAllowDuplicateOverride(e.target.checked)}
                  className="h-4 w-4 accent-[var(--nyt-editorial-blue)]"
                />
                <span>Override 72h dedup guard</span>
              </label>

              <button
                type="submit"
                disabled={isProducing}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-sm bg-[var(--nyt-editorial-blue)] px-6 py-2 text-xs font-semibold text-[var(--nyt-accent-ink)] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {isProducing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Producing Verified Broadcast...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Run Autonomous Pipeline</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="border border-[var(--nyt-signal-red)] bg-[var(--nyt-well)] px-4 py-3 text-xs font-medium text-[var(--nyt-signal-red-ink)]"
            >
              {errorMsg}
            </div>
          )}
        </form>
      </section>

      {/* Active Broadcast Package Output OR Empty State + Live Normalizer */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Broadcast Media & Forensics */}
        <div className="space-y-6 lg:col-span-7">
          {activePackage ? (
            <>
              <div className="border border-[var(--nyt-border)] bg-[var(--nyt-surface)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nyt-border)] px-4 py-3">
                  <div className="flex items-center gap-2 text-xs">
                    <Film className="h-4 w-4 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
                    <span className="font-semibold text-[var(--nyt-ink-primary)]">
                      {activePackage.videoUrl
                        ? 'Rendered 3-Layer FFmpeg Broadcast Video (1280×720 H.264)'
                        : 'Verified Broadcast Visual Frame'}
                    </span>
                  </div>
                  <span
                    className={`font-mono-code text-xs font-semibold ${
                      activePackage.contract.pipeline_meta.verification_status === 'VERIFIED'
                        ? 'text-[var(--nyt-editorial-blue-ink)]'
                        : 'text-[var(--nyt-signal-red-ink)]'
                    }`}
                  >
                    {activePackage.contract.pipeline_meta.verification_status}
                  </span>
                </div>

                <div className="bg-[var(--nyt-canvas)] p-4">
                  <figure className="w-full">
                    {activePackage.videoUrl ? (
                      <video
                        key={activePackage.videoUrl}
                        controls
                        poster={activePackage.cardImageUrl}
                        src={activePackage.videoUrl}
                        className="aspect-video w-full border border-[var(--nyt-border)] bg-black"
                      />
                    ) : (
                      <img
                        src={activePackage.cardImageUrl}
                        alt={activePackage.contract.editorial_article.headline_bn}
                        width={1280}
                        height={720}
                        className="nyt-photojournalism aspect-video w-full border border-[var(--nyt-border)] object-cover"
                      />
                    )}
                    <figcaption className="mt-2">
                      <span className="nyt-credit-line block">
                        {activePackage.contract.visual_assets[0]?.tasl_credit ?? 'বাংলার ভয়েস'}
                      </span>
                    </figcaption>
                  </figure>

                  {activePackage.audioUrl && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-4">
                      <div className="flex items-center gap-2 text-xs text-[var(--nyt-ink-primary)]">
                        <Volume2 className="h-4 w-4 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
                        <span>
                          TTS Engine: {activePackage.ttsEngineUsed} ·{' '}
                          {activePackage.audioDurationSec.toFixed(1)}s
                        </span>
                      </div>
                      <audio
                        key={activePackage.audioUrl}
                        controls
                        src={activePackage.audioUrl}
                        className="h-8 max-w-full"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Inverted Pyramid Article & Verified Sources */}
              <div className="space-y-4 border border-[var(--nyt-border)] bg-[var(--nyt-surface)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nyt-border)] pb-3 text-xs text-[var(--nyt-ink-secondary)]">
                  <span>
                    BDT Slot: {activePackage.contract.pipeline_meta.publish_slot_bdt}
                  </span>
                  <span className="font-mono-code font-semibold tabular-nums text-[var(--nyt-editorial-blue-ink)]">
                    {activePackage.contract.broadcast_script.word_count} words · 149 WPM
                  </span>
                </div>

                <h2 className="font-editorial text-xl font-bold leading-snug text-[var(--nyt-ink-primary)]">
                  {activePackage.contract.editorial_article.headline_bn}
                </h2>

                <p className="font-bangla editorial-prose text-sm text-[var(--nyt-ink-primary)] whitespace-pre-line">
                  {activePackage.contract.editorial_article.rewritten_body_bn}
                </p>

                <div className="border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-4">
                  <p className="text-xs font-semibold text-[var(--nyt-editorial-blue-ink)]">
                    Normalized Broadcast Anchor Script (Module 3)
                  </p>
                  <p className="font-bangla editorial-prose mt-2 text-sm text-[var(--nyt-ink-primary)]">
                    {activePackage.contract.broadcast_script.normalized_tts_script_bn}
                  </p>
                </div>

                <div className="space-y-2 border-t border-[var(--nyt-border)] pt-4">
                  <p className="text-xs font-semibold text-[var(--nyt-ink-primary)]">
                    Grounded Sources
                  </p>
                  <div className="flex flex-wrap gap-4">
                    {activePackage.contract.editorial_article.sources.map((src, i) => (
                      <a
                        key={i}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[var(--nyt-editorial-blue-ink)] hover:underline"
                      >
                        <span>
                          {src.name} ({src.relevance_score})
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              {/* Pre-Publish QC Gate + Visual Forensics */}
              <div className="space-y-4 border border-[var(--nyt-border)] bg-[var(--nyt-surface)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nyt-border)] pb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--nyt-ink-primary)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
                    <span>Visual Forensics, Licensing &amp; Pre-Publish QC Gate</span>
                  </div>
                  {activePackage.qcReport && (
                    <span
                      className={`font-mono-code text-xs font-semibold ${
                        activePackage.qcReport.passed
                          ? 'text-[var(--nyt-editorial-blue-ink)]'
                          : 'text-[var(--nyt-signal-red-ink)]'
                      }`}
                    >
                      QC Score: {activePackage.qcReport.score}%
                    </span>
                  )}
                </div>

                {activePackage.qcReport && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activePackage.qcReport.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="flex items-start gap-2 border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-3 text-xs"
                      >
                        {chk.passed ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
                        ) : (
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--nyt-signal-red-ink)]" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--nyt-ink-primary)]">{chk.label}</p>
                          <p className="font-mono-code text-[11px] text-[var(--nyt-ink-secondary)]">
                            {chk.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activePackage.contract.visual_assets.map((v, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-4 border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-4 text-xs sm:grid-cols-2"
                  >
                    <div>
                      <span className="text-[var(--nyt-ink-secondary)]">Fallback Tier &amp; Type: </span>
                      <span className="font-semibold text-[var(--nyt-ink-primary)]">
                        Tier {v.fallback_tier} ({v.visual_type})
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--nyt-ink-secondary)]">Screen Label: </span>
                      <span className="font-bangla font-semibold text-[var(--nyt-signal-red-ink)]">
                        {v.mandatory_screen_label_bn ?? 'None (Exact)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--nyt-ink-secondary)]">EXIF / C2PA / Scene: </span>
                      <span className="text-[var(--nyt-ink-primary)]">
                        EXIF={String(v.forensics.exif_verified)} · C2PA={v.forensics.c2pa_status} · Match=
                        {String(v.forensics.contextual_weather_shadow_match)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--nyt-ink-secondary)]">Visual pHash (64-bit): </span>
                      <span className="font-mono-code text-[var(--nyt-ink-primary)]">
                        {activePackage.phashHex}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[var(--nyt-ink-secondary)]">TASL Credit: </span>
                      <span className="text-[var(--nyt-ink-primary)]">{v.tasl_credit}</span>
                    </div>
                    {activePackage.reverseSearchLinks &&
                      Object.keys(activePackage.reverseSearchLinks).length > 0 && (
                        <div className="flex flex-wrap items-center gap-4 border-t border-[var(--nyt-border)] pt-2 sm:col-span-2">
                          <span className="text-[var(--nyt-ink-secondary)]">Reverse-Search Audit:</span>
                          {Object.entries(activePackage.reverseSearchLinks).map(([engine, url]) => (
                            <a
                              key={engine}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[var(--nyt-editorial-blue-ink)] hover:underline"
                            >
                              <span>{engine}</span>
                              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      )}
                  </div>
                ))}

                <ul className="space-y-1 pt-2 text-xs text-[var(--nyt-ink-secondary)]">
                  {activePackage.verificationNotes.map((note, idx) => (
                    <li key={idx} className="font-mono-code">
                      — {note}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-8">
              <p className="font-editorial text-lg font-bold text-[var(--nyt-ink-primary)]">
                No autonomous broadcast packages produced yet
              </p>
              <p className="editorial-prose mt-2 text-sm text-[var(--nyt-ink-primary)]">
                Click <span className="font-semibold text-[var(--nyt-ink-primary)]">Run Autonomous Pipeline</span>{' '}
                above to execute live retrieval, 72-hour episodic memory deduplication, deterministic
                Bengali TTS normalization, 7-tier visual forensic sourcing, QC Gate validation, and
                3-layer FFmpeg MP4 rendering.
              </p>
            </div>
          )}
        </div>

        {/* Right Column: History + Strict JSON Contract + Live TTS Normalizer */}
        <div className="space-y-6 lg:col-span-5">
          {packages.length > 1 && (
            <div className="border border-[var(--nyt-border)] bg-[var(--nyt-surface)] p-4">
              <p className="mb-2 text-xs font-semibold text-[var(--nyt-ink-primary)]">
                Produced Broadcast Archive ({packages.length})
              </p>
              <div className="max-h-44 divide-y divide-[var(--nyt-border)] overflow-y-auto">
                {packages.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedId(pkg.id)}
                    className={`w-full px-3 py-2 text-left text-xs transition-colors ${
                      activePackage?.id === pkg.id
                        ? 'bg-[var(--nyt-well)] font-semibold text-[var(--nyt-ink-primary)]'
                        : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                    }`}
                  >
                    <p className="font-bangla font-semibold">
                      {pkg.contract.editorial_article.headline_bn}
                    </p>
                    <p className="font-mono-code mt-1 text-[11px] text-[var(--nyt-ink-secondary)]">
                      {pkg.contract.pipeline_meta.publish_slot_bdt} · Tier{' '}
                      {pkg.contract.visual_assets[0]?.fallback_tier}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activePackage && (
            <div className="overflow-hidden border border-[var(--nyt-border)] bg-[var(--nyt-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--nyt-border)] px-4 py-3">
                <span className="text-xs font-semibold text-[var(--nyt-ink-primary)]">
                  Strict JSON Output Contract
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyContract}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-sm border border-[var(--nyt-border)] px-3 py-1 text-xs font-medium text-[var(--nyt-ink-primary)] hover:border-[var(--nyt-border-strong)]"
                  >
                    {copiedJson ? (
                      <Check className="h-3.5 w-3.5 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedJson ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-sm border border-[var(--nyt-border)] px-3 py-1 text-xs font-medium text-[var(--nyt-ink-primary)] hover:border-[var(--nyt-border-strong)]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>
              <pre
                tabIndex={0}
                aria-label="Strict JSON broadcast contract"
                className="font-mono-code max-h-[420px] overflow-auto bg-[var(--nyt-well)] p-4 text-[11px] leading-relaxed text-[var(--nyt-ink-primary)]"
              >
                <code>{JSON.stringify(activePackage.contract, null, 2)}</code>
              </pre>
            </div>
          )}

          {/* Deterministic Bengali TTS Normalizer Live Tool */}
          <div className="space-y-4 border border-[var(--nyt-border)] bg-[var(--nyt-surface)] p-6">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="norm-script-input"
                className="text-xs font-semibold text-[var(--nyt-ink-primary)]"
              >
                Module 3 Deterministic Bengali TTS Normalizer
              </label>
              <button
                type="button"
                onClick={handleTestNormalizer}
                disabled={normLoading}
                className="min-h-[40px] rounded-sm bg-[var(--nyt-editorial-blue)] px-4 py-2 text-xs font-semibold text-[var(--nyt-accent-ink)] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {normLoading ? 'Normalizing...' : 'Normalize Script'}
              </button>
            </div>
            <textarea
              id="norm-script-input"
              rows={3}
              value={normInput}
              onChange={(e) => setNormInput(e.target.value)}
              className="font-bangla w-full rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-canvas)] p-3 text-xs leading-relaxed text-[var(--nyt-ink-primary)] focus:border-[var(--nyt-border-strong)] focus:outline-none"
            />
            {normOutput && (
              <div
                data-testid="normalizer-output"
                className="space-y-2 border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-4 text-xs"
              >
                <p className="font-bangla editorial-prose text-[var(--nyt-ink-primary)]">
                  {normOutput.normalizedText}
                </p>
                <div className="font-mono-code flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--nyt-editorial-blue-ink)]">
                  <span>Words: {normOutput.wordCount}</span>
                  {normOutput.estimatedSecAt149Wpm !== undefined && (
                    <span>Est: {normOutput.estimatedSecAt149Wpm}s @ 149 WPM</span>
                  )}
                  <span>Rules applied: {normOutput.appliedTransformations.length}</span>
                  <span
                    className={
                      normOutput.hasLeftoverTokens
                        ? 'font-semibold text-[var(--nyt-signal-red-ink)]'
                        : 'text-[var(--nyt-ink-primary)]'
                    }
                  >
                    {normOutput.hasLeftoverTokens ? 'Digits/Symbols Remaining' : 'TTS Clean'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
