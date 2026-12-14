import { useState } from 'react';
import { Check, Copy, Download, Play, RotateCcw } from 'lucide-react';
import type { ArchitectBlueprint, VisualAssetBlueprint } from '../types/bvai';

const SAMPLE_NEWS_CONTENT = `ঢাকা-মাওয়া এক্সপ্রেসওয়ে ও পদ্মা সেতু দিয়ে যানবাহন চলাচল এবং টোল আদায়ের নতুন মাইলফলক অর্জিত হয়েছে। বাংলাদেশ সেতু কর্তৃপক্ষের তথ্য অনুযায়ী, গত ২৪ ঘণ্টায় পদ্মা সেতু দিয়ে ৪৫ হাজার ২০৪টি যানবাহন পারাপার হয়েছে, যা থেকে টোল আদায় হয়েছে ৪ কোটি ৮৯ লাখ টাকা। ঈদ ও সাপ্তাহিক ছুটির বাড়তি চাপ সামলাতে সেতুর উভয় প্রান্তে ৭টি করে আধুনিক টোল বুথ এবং স্বয়ংক্রিয় ইটিসি লেন সচল রাখা হয়েছে। পরিবহন বিশেষজ্ঞরা জানান, নিরবচ্ছিন্ন টোল সংগ্রহের কারণে দক্ষিণাঞ্চলের ২১টি জেলার সঙ্গে রাজধানী ঢাকার যোগাযোগ সময় উল্লেখযোগ্যভাবে কমে এসেছে।`;

interface ArchitectStudioProps {
  targetWpm: number;
  blueprint: ArchitectBlueprint | null;
  onBlueprintGenerated: (bp: ArchitectBlueprint) => void;
}

export function ArchitectStudio({
  targetWpm,
  blueprint,
  onBlueprintGenerated,
}: ArchitectStudioProps) {
  const [title, setTitle] = useState('পদ্মা সেতুতে যানবাহন চলাচল ও টোল আদায়ে নতুন রেকর্ড');
  const [sourceName, setSourceName] = useState('বাংলাদেশ সেতু কর্তৃপক্ষ / প্রথম আলো');
  const [sourceUrl, setSourceUrl] = useState('');
  const [content, setContent] = useState(SAMPLE_NEWS_CONTENT);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(42);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSegIdx, setSelectedSegIdx] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'scripts' | 'verification' | 'json'>('scripts');

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/architect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          sourceName,
          sourceUrl,
          content,
          targetDurationSec,
          targetWpm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate broadcast blueprint');
      }
      setSelectedSegIdx(0);
      onBlueprintGenerated(data as ArchitectBlueprint);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected server error');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleDownloadJson = () => {
    if (!blueprint) return;
    const blob = new Blob([JSON.stringify(blueprint, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${blueprint.news_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeSegment: VisualAssetBlueprint | null =
    blueprint && blueprint.visual_assets.length > 0
      ? blueprint.visual_assets[Math.min(selectedSegIdx, blueprint.visual_assets.length - 1)]
      : null;

  const expectedWords = Math.max(40, Math.round((targetDurationSec * targetWpm) / 60) - 3);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Source Input Panel */}
        <section className="xl:col-span-5 rounded-lg border border-white/[0.08] bg-[#111827] p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[#F8FAFC]">Source News Ingestion</h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Inverted pyramid synthesis locked at {targetWpm} WPM
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTitle('পদ্মা সেতুতে যানবাহন চলাচল ও টোল আদায়ে নতুন রেকর্ড');
                  setSourceName('বাংলাদেশ সেতু কর্তৃপক্ষ / প্রথম আলো');
                  setContent(SAMPLE_NEWS_CONTENT);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#161F30] border border-white/[0.08] rounded-md hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Load Sample
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-1">
                  Headline (Bengali or English)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                  placeholder="Enter verified headline"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">
                    Source Attribution
                  </label>
                  <input
                    type="text"
                    value={sourceName}
                    onChange={(e) => setSourceName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">
                    Target Duration
                  </label>
                  <div className="flex items-center gap-1 p-1 bg-[#0B111E] border border-white/[0.08] rounded-md">
                    {[40, 42, 45].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setTargetDurationSec(sec)}
                        className={`flex-1 py-1 text-xs font-mono tabular-nums rounded transition-colors whitespace-nowrap ${
                          targetDurationSec === sec
                            ? 'bg-[#161F30] text-[#D4AF37] font-semibold'
                            : 'text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-1">
                  Source URL (optional)
                </label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#94a3b8]">
                    Raw Source Body
                  </label>
                  <span className="text-xs font-mono tabular-nums text-[#94a3b8]">
                    Target ~{expectedWords} words
                  </span>
                </div>
                <textarea
                  rows={7}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm leading-relaxed bg-[#0B111E] border border-white/[0.08] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                  placeholder="Paste verified news text..."
                />
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-white/[0.08] space-y-3">
            {error && (
              <div
                role="alert"
                className="px-3 py-2 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-md"
              >
                {error}
              </div>
            )}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || content.trim().length < 40}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B111E] bg-[#D4AF37] rounded-md hover:bg-[#e0be4c] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              {loading ? 'Generating Architect Blueprint...' : 'Generate Broadcast Blueprint'}
            </button>
          </div>
        </section>

        {/* Live 9:16 Broadcast Frame Preview */}
        <section className="xl:col-span-7 rounded-lg border border-white/[0.08] bg-[#111827] p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                9:16 Broadcast Frame & Safe-Zone Preview
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                Zero-collision layout · 1080x1920 · -16.0 LUFS / -22 dB bed
              </p>
            </div>
            {blueprint && (
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#CBD5E1]">
                <span
                  className={
                    blueprint.pipeline_status === 'READY' ? 'text-[#4ADE80]' : 'text-[#FBBF24]'
                  }
                >
                  Status: {blueprint.pipeline_status}
                </span>
                <span aria-hidden="true">·</span>
                <span>{blueprint.duration_sec}s</span>
                <span aria-hidden="true">·</span>
                <span>{blueprint.word_count} words</span>
              </div>
            )}
          </div>

          {!blueprint ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-white/[0.08] rounded-md bg-[#0B111E]">
              <p className="text-sm font-medium text-[#E2E8F0]">No Blueprint Generated Yet</p>
              <p className="text-xs text-[#94a3b8] max-w-md mt-1.5 leading-relaxed">
                Click Generate Broadcast Blueprint to synthesize dual Bengali scripts, storyboard
                segments, TASL provenance credits, and the automation JSON via Gemini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* 9:16 Scaled Viewport */}
              <div className="md:col-span-5 flex justify-center">
                <div className="w-[240px] aspect-[9/16] rounded-lg border border-white/15 bg-[#080F20] p-3 flex flex-col justify-between relative overflow-hidden">
                  {/* Top Bar */}
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="px-2 py-0.5 bg-[#0A1122] border border-[#CC0000] rounded text-white font-semibold truncate">
                      বাংলার ভয়েস
                    </span>
                    {activeSegment && activeSegment.on_screen_label !== 'None' && (
                      <span className="px-2 py-0.5 bg-[#0A1122] border border-[#D4AF37] rounded text-[#D4AF37] font-medium truncate">
                        {activeSegment.on_screen_label}
                      </span>
                    )}
                  </div>

                  {/* Upper Headline Card */}
                  <div className="mt-2 rounded-md bg-[#0C162E] border border-[#D4AF37]/40 p-2.5">
                    <p className="text-xs font-semibold leading-snug text-[#F8FAFC] line-clamp-2">
                      {activeSegment?.headline_overlay_bn || blueprint.title_bn}
                    </p>
                  </div>

                  {/* 3-Layer Blurred Bokeh + Framed Midground Subject */}
                  <div className="my-2 flex-1 rounded-md border border-[#D4AF37]/60 bg-gradient-to-br from-[#162848] via-[#0B1325] to-[#1D2E4E] p-3 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-mono text-[#D4AF37]">
                      {activeSegment?.fallback_tier || 'Graphics'} · {activeSegment?.visual_type || 'Image'}
                    </span>
                    <p className="text-[11px] text-[#CBD5E1] mt-1.5 line-clamp-3">
                      {activeSegment?.search_query || blueprint.title_bn}
                    </p>
                  </div>

                  {/* Whisper Karaoke Caption Safe Zone */}
                  <div className="mb-2 text-center px-2 py-1 rounded bg-black/50">
                    <p className="text-[11px] font-semibold text-white truncate">
                      {blueprint.display_script_bn.slice(0, 34)}...
                    </p>
                  </div>

                  {/* Source Credit & Shorts Bottom Guard */}
                  <div className="pb-6">
                    <div className="inline-block px-2 py-0.5 rounded bg-[#0A1122] border border-white/15 text-[10px] text-[#D4AF37] truncate max-w-full">
                      {activeSegment?.source_credit_bn || 'সূত্র: বাংলার ভয়েস'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Storyboard Segment Selector */}
              <div className="md:col-span-7 space-y-2.5">
                <div className="text-xs font-medium text-[#94a3b8]">
                  Storyboard Timeline Segments ({blueprint.visual_assets.length})
                </div>
                <div className="space-y-2">
                  {blueprint.visual_assets.map((seg, idx) => (
                    <button
                      key={`${seg.segment}-${idx}`}
                      type="button"
                      onClick={() => setSelectedSegIdx(idx)}
                      className={`w-full text-left p-3 rounded-md border transition-colors ${
                        selectedSegIdx === idx
                          ? 'bg-[#161F30] border-[#D4AF37]/70'
                          : 'bg-[#0B111E] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                        <span className="text-[#D4AF37] font-medium">{seg.segment}</span>
                        <span className="text-[#94a3b8]">
                          {seg.fallback_tier} · {seg.on_screen_label} ·{' '}
                          <span
                            className={
                              seg.verification_status === 'VERIFIED'
                                ? 'text-[#4ADE80]'
                                : 'text-[#FBBF24]'
                            }
                          >
                            {seg.verification_status}
                          </span>
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#F8FAFC] mt-1">
                        {seg.headline_overlay_bn}
                      </p>
                      <p className="text-xs text-[#94a3b8] font-mono mt-0.5 truncate">
                        Query: {seg.search_query}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Detailed Output Tabs (Scripts, Verification/TASL Table, JSON) */}
      {blueprint && (
        <section className="rounded-lg border border-white/[0.08] bg-[#111827] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-1 p-1 bg-[#0B111E] border border-white/[0.08] rounded-md">
              {[
                { id: 'scripts', label: 'Dual Bangla Scripts & Pronunciation' },
                { id: 'verification', label: 'TASL & Verification Audit' },
                { id: 'json', label: 'Automation JSON' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id as typeof activeSubTab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    activeSubTab === tab.id
                      ? 'bg-[#161F30] text-[#F8FAFC]'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('json', JSON.stringify(blueprint, null, 2))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161F30] border border-white/[0.08] rounded-md text-[#CBD5E1] hover:text-white whitespace-nowrap"
              >
                {copiedKey === 'json' ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                Copy JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161F30] border border-white/[0.08] rounded-md text-[#D4AF37] hover:bg-[#1e293b] whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Save Folder-Drop JSON
              </button>
            </div>
          </div>

          {activeSubTab === 'scripts' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-4 rounded-md bg-[#0B111E] border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-xs text-[#94a3b8]">
                  <span className="font-medium text-[#E2E8F0]">Display Script (Captions & Web)</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('display', blueprint.display_script_bn)}
                    className="hover:text-white"
                  >
                    {copiedKey === 'display' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-sm leading-relaxed text-[#F8FAFC]">
                  {blueprint.display_script_bn}
                </p>
              </div>

              <div className="p-4 rounded-md bg-[#0B111E] border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-xs text-[#94a3b8]">
                  <span className="font-medium text-[#D4AF37]">
                    TTS Normalized Spoken Script (Numbers Expanded)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('spoken', blueprint.spoken_script_bn)}
                    className="hover:text-white"
                  >
                    {copiedKey === 'spoken' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-sm leading-relaxed text-[#F8FAFC]">
                  {blueprint.spoken_script_bn}
                </p>
              </div>

              {blueprint.pronunciation_guide.length > 0 && (
                <div className="lg:col-span-2 p-4 rounded-md bg-[#0B111E] border border-white/[0.08]">
                  <div className="text-xs font-medium text-[#94a3b8] mb-2">
                    Pronunciation Guide
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                    {blueprint.pronunciation_guide.map((item, i) => (
                      <div key={i} className="px-3 py-2 rounded bg-[#161F30] text-[#E2E8F0]">
                        <span className="font-medium">{item.term}</span>
                        <span className="text-[#94a3b8] mx-1.5">→</span>
                        <span className="text-[#D4AF37]">{item.phonetic_bn}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeSubTab === 'verification' && (
            <div className="space-y-4">
              {blueprint.brand_kit && (
                <div className="p-3.5 rounded-md bg-[#0B111E] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-[#94a3b8]">Palette:</span>{' '}
                    <span className="font-mono text-[#E2E8F0]">
                      {blueprint.brand_kit.primary_bg} · {blueprint.brand_kit.accent_gold} ·{' '}
                      {blueprint.brand_kit.accent_red}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#94a3b8]">Fonts:</span>{' '}
                    <span className="text-[#E2E8F0]">{blueprint.brand_kit.display_font}</span>
                  </div>
                  <div>
                    <span className="text-[#94a3b8]">Motion:</span>{' '}
                    <span className="font-mono text-[#D4AF37]">
                      {blueprint.brand_kit.motion_duration_sec}
                    </span>
                  </div>
                  <div className="truncate">
                    <span className="text-[#94a3b8]">Logo Rule:</span>{' '}
                    <span className="text-[#CBD5E1]">{blueprint.brand_kit.logo_rule}</span>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[#94a3b8]">
                      <th className="py-2.5 pr-4 font-medium">Segment</th>
                      <th className="py-2.5 pr-4 font-medium">Visual / Label</th>
                      <th className="py-2.5 pr-4 font-medium">Motion / Grade</th>
                      <th className="py-2.5 pr-4 font-medium">TASL Credit</th>
                      <th className="py-2.5 pr-4 font-medium">Checks (EXIF / C2PA / Reverse)</th>
                      <th className="py-2.5 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {blueprint.visual_assets.map((a, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-mono tabular-nums text-[#D4AF37] whitespace-nowrap">
                          {a.segment}
                        </td>
                        <td className="py-3 pr-4 text-[#E2E8F0]">
                          {a.fallback_tier} · {a.on_screen_label}
                        </td>
                        <td className="py-3 pr-4 text-[#CBD5E1] max-w-[180px]">
                          {a.motion_grade || 'Slow Ken Burns 1.07x · Clean HDR'}
                        </td>
                        <td className="py-3 pr-4 text-[#CBD5E1] max-w-xs">{a.TASL}</td>
                        <td className="py-3 pr-4 font-mono text-[#94a3b8]">
                          EXIF: {a.verification_checks.EXIF} · C2PA: {a.verification_checks.C2PA} ·{' '}
                          {a.verification_checks.reverse_search}
                        </td>
                        <td className="py-3 text-right font-mono whitespace-nowrap">
                          <span
                            className={
                              a.verification_status === 'VERIFIED'
                                ? 'text-[#4ADE80]'
                                : 'text-[#FBBF24]'
                            }
                          >
                            {a.verification_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeSubTab === 'json' && (
            <pre className="p-4 rounded-md bg-[#0B111E] border border-white/[0.08] text-xs font-mono text-[#CBD5E1] overflow-x-auto max-h-[420px]">
              {JSON.stringify(blueprint, null, 2)}
            </pre>
          )}
        </section>
      )}
    </div>
  );
}
