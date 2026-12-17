import { useEffect, useState } from 'react';
import { Check, Copy, Download, Play, Sparkles } from 'lucide-react';
import { ARTICLES, type NewsArticle } from '../data/newsroomData';

interface StudioCardDesignerProps {
  initialArticle: NewsArticle;
}

const CONJUNCT_STRESS_HEADLINE =
  'ক্ষুদ্র ও প্রজ্ঞাপনভিত্তিক বিজ্ঞান-প্রযুক্তি খাতে ত্রৈমাসিক প্রবৃদ্ধি এবং রাষ্ট্রীয় অবকাঠামোর রূপান্তর';

const REMOTION_COMPOSITION_SPEC = `// remotion/BroadcastComposition.tsx (3-Layer Editorial Kit · 1280x720 @ 25fps)
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export const BroadcastComposition = ({ imageUrl, headline, microLabel, accentColor }: Props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const reveal = spring({ frame, fps, config: { damping: 24, stiffness: 120 } });
  const kenBurnsScale = interpolate(frame, [0, 1050], [1.0, 1.07], { extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: '#121212' }}>
      <Img src={imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: \`scale(\${kenBurnsScale})\` }} />
      <div style={{ position: 'absolute', inset: 32, border: '1px solid rgba(255,255,255,0.22)' }} />
      <div style={{ position: 'absolute', left: 64, right: 64, bottom: 56, opacity: reveal, borderTop: \`2px solid \${accentColor}\`, background: 'rgba(18,18,18,0.90)', padding: '24px' }}>
        <h1 style={{ fontFamily: 'Noto Serif Bengali', fontSize: 32, color: '#F4F4F4' }}>{headline}</h1>
        <p style={{ fontFamily: 'Hind Siliguri', fontSize: 15, color: '#F4F4F4' }}>{microLabel}</p>
      </div>
    </AbsoluteFill>
  );
};`;

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function StudioCardDesigner({ initialArticle }: StudioCardDesignerProps) {
  const [cardMode, setCardMode] = useState<'social' | 'brand'>('social');
  const [aspectMode, setAspectMode] = useState<'broadcast' | 'og' | 'portrait'>('broadcast');
  const [accentColor, setAccentColor] = useState<'#D0021B' | '#326891'>('#D0021B');
  const [selectedId, setSelectedId] = useState(initialArticle.id);
  const [headline, setHeadline] = useState(initialArticle.headline);
  const [screenLabel, setScreenLabel] = useState<'প্রতীকী ছবি' | 'আর্কাইভ ফুটেজ' | 'পুনর্নির্মিত দৃশ্য'>('প্রতীকী ছবি');
  const [motionReplayKey, setMotionReplayKey] = useState(0);
  const [motionActive, setMotionActive] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [exporting, setExporting] = useState(false);

  const selectedArticle =
    ARTICLES.find((a) => a.id === selectedId) ?? initialArticle;

  useEffect(() => {
    setSelectedId(initialArticle.id);
    setHeadline(initialArticle.headline);
  }, [initialArticle]);

  const microLabel = `বাংলার ভয়েস · ${screenLabel} · ${selectedArticle.sourceName}`;

  const handleSelectArticle = (articleId: string) => {
    const found = ARTICLES.find((a) => a.id === articleId);
    if (!found) return;
    setSelectedId(found.id);
    setHeadline(found.headline);
  };

  const handleReplayMotion = () => {
    setMotionActive(false);
    requestAnimationFrame(() => {
      setMotionReplayKey((k) => k + 1);
      setMotionActive(true);
    });
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(REMOTION_COMPOSITION_SPEC);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const width = aspectMode === 'broadcast' ? 1280 : aspectMode === 'og' ? 1200 : 1080;
      const height = aspectMode === 'broadcast' ? 720 : aspectMode === 'og' ? 630 : 1350;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      baseGrad.addColorStop(0, '#121212');
      baseGrad.addColorStop(1, '#1E1E1E');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      if (cardMode === 'social') {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const scale = Math.max(width / img.width, height / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = selectedArticle.imageUrl;
        });

        const scrim = ctx.createLinearGradient(0, 0, 0, height);
        scrim.addColorStop(0, 'rgba(18, 18, 18, 0.30)');
        scrim.addColorStop(0.55, 'rgba(18, 18, 18, 0.35)');
        scrim.addColorStop(1, 'rgba(18, 18, 18, 0.96)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.strokeStyle = 'rgba(244, 244, 244, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(32, 32, width - 64, height - 64);

      const pad = 64;
      const headlineSize = aspectMode === 'portrait' ? 44 : 34;
      ctx.font = `700 ${headlineSize}px "Noto Serif Bengali", "Hind Siliguri", serif`;
      const lines = wrapCanvasLines(ctx, headline, width - pad * 2 - 48, 2);
      const bandHeight = lines.length > 1 ? 148 : 114;
      const bandY = height - 56 - bandHeight;

      ctx.fillStyle = 'rgba(18, 18, 18, 0.92)';
      ctx.fillRect(pad, bandY, width - pad * 2, bandHeight);
      ctx.strokeStyle = 'rgba(244, 244, 244, 0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad, bandY, width - pad * 2, bandHeight);

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, bandY);
      ctx.lineTo(width - pad, bandY);
      ctx.stroke();

      ctx.fillStyle = '#F4F4F4';
      lines.forEach((line, idx) => {
        ctx.fillText(line, pad + 24, bandY + 46 + idx * (headlineSize * 1.28));
      });

      ctx.fillStyle = '#A8A8A8';
      ctx.font = '600 16px "Hind Siliguri", sans-serif';
      ctx.fillText(microLabel, pad + 24, bandY + bandHeight - 20);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `banglarvoice-${cardMode}-${aspectMode}.png`;
      link.href = url;
      link.click();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-t-2 border-[var(--nyt-border-strong)] pt-6 pb-4 border-b border-b-[var(--nyt-border)]">
        <div className="space-y-2">
          <h1 className="font-editorial text-2xl font-bold tracking-tight text-[var(--nyt-ink-primary)]">
            Broadcast Studio Card &amp; Remotion Frame Designer
          </h1>
          <p className="editorial-prose text-sm text-[var(--nyt-ink-primary)]">
            3-layer editorial broadsheet frame with 1px hairline border, neutral photo grading,
            strictly 1 headline + 1 micro-label, and 0.5s ease-out transition.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReplayMotion}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-sm border border-[var(--nyt-border-strong)] bg-[var(--nyt-canvas)] px-4 py-2 text-xs font-semibold text-[var(--nyt-ink-primary)] hover:bg-[var(--nyt-well)]"
          >
            <Play className="h-3.5 w-3.5 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
            <span>Replay 0.5s Ease-Out</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-sm bg-[var(--nyt-editorial-blue)] px-4 py-2 text-xs font-semibold text-[var(--nyt-accent-ink)] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>
              {exporting
                ? 'Rendering PNG...'
                : `Export ${
                    aspectMode === 'broadcast'
                      ? '1280×720'
                      : aspectMode === 'og'
                        ? '1200×630'
                        : '1080×1350'
                  } PNG`}
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Controls Column */}
        <div className="space-y-6 border border-[var(--nyt-border)] bg-[var(--nyt-surface)] p-6 lg:col-span-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--nyt-ink-primary)]">
              Visual Layer Mode
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-1">
              <button
                type="button"
                onClick={() => setCardMode('social')}
                aria-pressed={cardMode === 'social'}
                className={`min-h-[36px] rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  cardMode === 'social'
                    ? 'bg-[var(--nyt-ink-primary)] font-semibold text-[var(--nyt-canvas)]'
                    : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                }`}
              >
                Photo Frame
              </button>
              <button
                type="button"
                onClick={() => setCardMode('brand')}
                aria-pressed={cardMode === 'brand'}
                className={`min-h-[36px] rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  cardMode === 'brand'
                    ? 'bg-[var(--nyt-ink-primary)] font-semibold text-[var(--nyt-canvas)]'
                    : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                }`}
              >
                Tier 7 Text Card
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--nyt-ink-primary)]">
              Output Dimensions
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-1">
              <button
                type="button"
                onClick={() => setAspectMode('broadcast')}
                aria-pressed={aspectMode === 'broadcast'}
                className={`min-h-[36px] rounded-sm px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  aspectMode === 'broadcast'
                    ? 'bg-[var(--nyt-ink-primary)] font-semibold text-[var(--nyt-canvas)]'
                    : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                }`}
              >
                1280×720
              </button>
              <button
                type="button"
                onClick={() => setAspectMode('og')}
                aria-pressed={aspectMode === 'og'}
                className={`min-h-[36px] rounded-sm px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  aspectMode === 'og'
                    ? 'bg-[var(--nyt-ink-primary)] font-semibold text-[var(--nyt-canvas)]'
                    : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                }`}
              >
                1200×630
              </button>
              <button
                type="button"
                onClick={() => setAspectMode('portrait')}
                aria-pressed={aspectMode === 'portrait'}
                className={`min-h-[36px] rounded-sm px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  aspectMode === 'portrait'
                    ? 'bg-[var(--nyt-ink-primary)] font-semibold text-[var(--nyt-canvas)]'
                    : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                }`}
              >
                1080×1350
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--nyt-ink-primary)]">
              Editorial Accent Rule
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-well)] p-1">
              <button
                type="button"
                onClick={() => setAccentColor('#D0021B')}
                aria-pressed={accentColor === '#D0021B'}
                className={`min-h-[36px] rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors ${
                  accentColor === '#D0021B'
                    ? 'bg-[var(--nyt-signal-red)] text-white'
                    : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                }`}
              >
                Signal Red (#D0021B)
              </button>
              <button
                type="button"
                onClick={() => setAccentColor('#326891')}
                aria-pressed={accentColor === '#326891'}
                className={`min-h-[36px] rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors ${
                  accentColor === '#326891'
                    ? 'bg-[var(--nyt-editorial-blue)] text-white'
                    : 'text-[var(--nyt-ink-secondary)] hover:text-[var(--nyt-ink-primary)]'
                }`}
              >
                Editorial Blue (#326891)
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="studio-article-select"
              className="block text-xs font-semibold text-[var(--nyt-ink-primary)]"
            >
              Source Story Preset
            </label>
            <select
              id="studio-article-select"
              value={selectedId}
              onChange={(e) => handleSelectArticle(e.target.value)}
              className="font-bangla min-h-[44px] w-full rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-canvas)] px-3 py-2 text-xs text-[var(--nyt-ink-primary)] focus:border-[var(--nyt-border-strong)] focus:outline-none"
            >
              {ARTICLES.map((a) => (
                <option key={a.id} value={a.id}>
                  [{a.category}] {a.headline.slice(0, 48)}...
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="studio-headline-input"
                className="text-xs font-semibold text-[var(--nyt-ink-primary)]"
              >
                Bangla Headline (1 Display Element)
              </label>
              <button
                type="button"
                onClick={() => setHeadline(CONJUNCT_STRESS_HEADLINE)}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[var(--nyt-editorial-blue-ink)] hover:underline"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>যুক্তবর্ণ Stress Test</span>
              </button>
            </div>
            <textarea
              id="studio-headline-input"
              rows={3}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="font-editorial w-full rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-canvas)] p-3 text-sm leading-relaxed text-[var(--nyt-ink-primary)] focus:border-[var(--nyt-border-strong)] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="studio-label-select"
              className="block text-xs font-semibold text-[var(--nyt-ink-primary)]"
            >
              Mandatory Screen Label (Principle 2)
            </label>
            <select
              id="studio-label-select"
              value={screenLabel}
              onChange={(e) =>
                setScreenLabel(
                  e.target.value as 'প্রতীকী ছবি' | 'আর্কাইভ ফুটেজ' | 'পুনর্নির্মিত দৃশ্য',
                )
              }
              className="font-bangla min-h-[44px] w-full rounded-sm border border-[var(--nyt-border)] bg-[var(--nyt-canvas)] px-3 py-2 text-xs text-[var(--nyt-ink-primary)] focus:border-[var(--nyt-border-strong)] focus:outline-none"
            >
              <option value="প্রতীকী ছবি">প্রতীকী ছবি (Symbolic Image)</option>
              <option value="আর্কাইভ ফুটেজ">আর্কাইভ ফুটেজ (Archive Footage)</option>
              <option value="পুনর্নির্মিত দৃশ্য">পুনর্নির্মিত দৃশ্য (Reconstructed Scene)</option>
            </select>
          </div>
        </div>

        {/* Live 3-Layer Broadcast Frame Preview + Remotion Spec */}
        <div className="space-y-6 lg:col-span-8">
          <div className="border border-[var(--nyt-border)] bg-[var(--nyt-surface)] p-4 sm:p-6">
            <figure>
              <div
                key={motionReplayKey}
                className={`relative mx-auto flex flex-col justify-end overflow-hidden border border-[var(--nyt-border)] bg-[#121212] ${
                  aspectMode === 'broadcast'
                    ? 'aspect-video w-full'
                    : aspectMode === 'og'
                      ? 'aspect-[1200/630] w-full'
                      : 'aspect-[4/5] max-w-[440px] w-full'
                }`}
              >
                {cardMode === 'social' ? (
                  <>
                    <img
                      src={selectedArticle.imageUrl}
                      alt={selectedArticle.imageAlt}
                      width={1280}
                      height={720}
                      referrerPolicy="no-referrer"
                      className={`nyt-photojournalism absolute inset-0 h-full w-full object-cover transition-transform duration-[4000ms] ease-out ${
                        motionActive ? 'scale-[1.05]' : 'scale-100'
                      }`}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-b from-[#121212]/30 via-[#121212]/25 to-[#121212]/95"
                    />
                  </>
                ) : (
                  <div
                    aria-hidden="true"
                    className="studio-ambient-glow studio-micro-grid absolute inset-0"
                  />
                )}

                {/* 1px Hairline Border Frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 border border-white/20 sm:inset-6"
                />

                {/* Glass-Matte Lower Band (1 Headline + 1 Micro-Label ONLY) */}
                <div
                  style={{ borderTopColor: accentColor }}
                  className={`relative z-10 m-4 border border-white/20 border-t-2 bg-[#121212]/90 px-4 py-4 transition-all duration-500 ease-out sm:m-8 sm:px-6 sm:py-4 ${
                    motionActive ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
                  }`}
                >
                  <h2
                    className={`font-editorial font-bold leading-snug text-[#F4F4F4] ${
                      aspectMode === 'portrait'
                        ? 'text-xl sm:text-2xl'
                        : 'text-lg sm:text-2xl'
                    }`}
                  >
                    {headline}
                  </h2>
                  <p className="font-bangla mt-2 text-xs font-semibold text-[#D4D4D4] sm:text-sm">
                    {microLabel}
                  </p>
                </div>
              </div>
              <figcaption className="mt-2">
                <span className="font-bangla nyt-credit-line block">
                  {selectedArticle.photoCredit}
                </span>
              </figcaption>
            </figure>
          </div>

          {/* Remotion Composition Reference */}
          <div className="overflow-hidden border border-[var(--nyt-border)] bg-[var(--nyt-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--nyt-border)] px-4 py-3">
              <span className="text-xs font-semibold text-[var(--nyt-ink-primary)]">
                Remotion 3-Layer Motion Composition Spec (0.5s ease-out)
              </span>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[var(--nyt-border)] px-3 py-1 text-xs font-medium text-[var(--nyt-ink-primary)] hover:border-[var(--nyt-border-strong)]"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Spec</span>
                  </>
                )}
              </button>
            </div>
            <pre
              tabIndex={0}
              aria-label="Remotion composition specification"
              className="font-mono-code overflow-x-auto bg-[var(--nyt-well)] p-4 text-xs leading-relaxed text-[var(--nyt-ink-primary)]"
            >
              <code>{REMOTION_COMPOSITION_SPEC}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
