import { useEffect, useState } from 'react';
import { Moon, Pause, PictureInPicture2, Play, Radio, Sun, Volume2, X } from 'lucide-react';
import type { ArchitectBlueprint } from '../types/bvai';

interface EditorialPortalPreviewProps {
  blueprint: ArchitectBlueprint | null;
}

interface PortalStory {
  id: string;
  tier: 'lead' | 'secondary' | 'opinion';
  categoryBn: string;
  categoryEn: string;
  titleBn: string;
  titleEn: string;
  dekBn: string;
  dekEn: string;
  source: string;
  readMinBn: string;
  readMinEn: string;
  timeBn: string;
  timeEn: string;
  isDeveloping?: boolean;
  factStatus: 'VERIFIED' | 'FLAGGED';
}

const BASE_STORIES: PortalStory[] = [
  {
    id: 'story-lead',
    tier: 'lead',
    categoryBn: 'জাতীয় ও অর্থনীতি',
    categoryEn: 'National & Economy',
    titleBn: 'রপ্তানি ও রেমিট্যান্স প্রবাহে বৈদেশিক মুদ্রার রিজার্ভে স্থিতিশীলতা, ডিজিটাল পেমেন্ট অবকাঠামো সম্প্রসারণ',
    titleEn: 'Foreign Reserves Stabilize on Remittance Inflows as National Digital Settlement Grid Expands',
    dekBn: 'বাংলাদেশ ব্যাংক ও সংশ্লিষ্ট বাণিজ্যিক ব্যাংকের সর্বশেষ ত্রৈমাসিক প্রতিবেদনে আন্তঃব্যাংক লেনদেন নিষ্পত্তির গতি উল্লেখযোগ্যভাবে বেড়েছে বলে জানানো হয়েছে।',
    dekEn: 'Central bank quarterly settlement disclosures confirm faster interbank clearing and broader merchant adoption across regional hubs.',
    source: 'বাংলাদেশ ব্যাংক প্রতিবেদন',
    readMinBn: '৪ মিনিট পড়া',
    readMinEn: '4 min read',
    timeBn: '১২ মিনিট আগে',
    timeEn: '12m ago',
    isDeveloping: true,
    factStatus: 'VERIFIED',
  },
  {
    id: 'story-sec-1',
    tier: 'secondary',
    categoryBn: 'অর্থনীতি',
    categoryEn: 'Economy',
    titleBn: 'চট্টগ্রাম বন্দরে স্বয়ংক্রিয় কনটেইনার স্ক্যানিং চালু, পণ্য খালাসের সময় কমেছে ৩০ শতাংশ',
    titleEn: 'Automated Container Scanning Cuts Port Dwell Time by 30 Percent at Chattogram Terminal',
    dekBn: 'বন্দর কর্তৃপক্ষ জানিয়েছে নতুন কাস্টমস ডেটা ইন্টিগ্রেশনে রপ্তানিমুখী চালান দ্রুত ছাড়পত্র পাচ্ছে।',
    dekEn: 'Customs data integration streamlines clearance queues for outbound garment and agricultural cargo.',
    source: 'বন্দর কর্তৃপক্ষ প্রেস নোট',
    readMinBn: '৩ মিনিট পড়া',
    readMinEn: '3 min read',
    timeBn: '৩৫ মিনিট আগে',
    timeEn: '35m ago',
    factStatus: 'VERIFIED',
  },
  {
    id: 'story-sec-2',
    tier: 'secondary',
    categoryBn: 'প্রযুক্তি',
    categoryEn: 'Technology',
    titleBn: 'কৃষি আবহাওয়া পূর্বাভাসে উপগ্রহ ডেটা ও স্থানীয় সতর্কবার্তা নেটওয়ার্ক যুক্ত হচ্ছে',
    titleEn: 'Agricultural Weather Grid Links Satellite Telemetry With District-Level Flood Alerts',
    dekBn: 'উত্তর ও মধ্যাঞ্চলের ৩২ জেলায় সরাসরি মোবাইল সতর্কবার্তা পাঠানোর পাইলট প্রকল্প শুরু হয়েছে।',
    dekEn: 'Pilot deployment delivers early rainfall advisories to farmers across 32 riverine districts.',
    source: 'আবহাওয়া অধিদপ্তর',
    readMinBn: '৩ মিনিট পড়া',
    readMinEn: '3 min read',
    timeBn: '১ ঘণ্টা আগে',
    timeEn: '1h ago',
    factStatus: 'VERIFIED',
  },
  {
    id: 'story-op-1',
    tier: 'opinion',
    categoryBn: 'মতামত ও বিশ্লেষণ',
    categoryEn: 'Opinion & Analysis',
    titleBn: 'নগর গণপরিবহনে সমন্বিত ই-টিকিটিং কেন দীর্ঘমেয়াদী জ্বালানি সাশ্রয়ের চাবিকাঠি',
    titleEn: 'Why Unified Transit E-Ticketing Remains Essential for Urban Energy Efficiency',
    dekBn: 'যানজট নিরসনে একক ভাড়া কার্ড এবং রুট র‍্যাশনালাইজেশন নিয়ে নীতিগত বিশ্লেষণ।',
    dekEn: 'Policy analysis examining unified fare cards and bus route consolidation across Dhaka.',
    source: 'বাংলার ভয়েস বিশ্লেষণ ডেস্ক',
    readMinBn: '৫ মিনিট পড়া',
    readMinEn: '5 min read',
    timeBn: '২ ঘণ্টা আগে',
    timeEn: '2h ago',
    factStatus: 'VERIFIED',
  },
  {
    id: 'story-op-2',
    tier: 'opinion',
    categoryBn: 'মতামত ও বিশ্লেষণ',
    categoryEn: 'Opinion & Analysis',
    titleBn: 'তথ্য-যাচাইকৃত সাংবাদিকতা ও এআই স্বচ্ছতা: পাঠকের আস্থা ধরে রাখার মানদণ্ড',
    titleEn: 'Fact-Checked Journalism and AI Disclosure: Benchmarks for Reader Trust',
    dekBn: 'প্রতিটি সংবাদের উৎস ও ভিজ্যুয়াল ক্রেডিট প্রকাশ কেন আধুনিক নিউজরুমের মূল ভিত্তি।',
    dekEn: 'How provenance logs and visual source attribution reinforce editorial credibility.',
    source: 'সম্পাদকীয় নীতিমালা ডেস্ক',
    readMinBn: '৪ মিনিট পড়া',
    readMinEn: '4 min read',
    timeBn: '৩ ঘণ্টা আগে',
    timeEn: '3h ago',
    factStatus: 'VERIFIED',
  },
];

const LIVE_BLOG_UPDATES = [
  {
    id: 'lb-1',
    timeBn: '১০:৪২ পূর্বাহ্ণ',
    timeEn: '10:42 AM',
    keyEvent: true,
    headlineBn: 'আন্তঃব্যাংক নিষ্পত্তি ব্যবস্থায় নতুন স্লট চালু',
    headlineEn: 'New real-time interbank clearing window goes live',
    bodyBn: 'সর্বশেষ আপডেট অনুযায়ী বাণিজ্যিক ব্যাংকগুলো তাৎক্ষণিক রেমিট্যান্স ক্রেডিট সুবিধা সক্রিয় করেছে।',
    bodyEn: 'Participating commercial banks enabled instant settlement windows for inbound remittances.',
    author: 'অর্থনীতি ডেস্ক',
  },
  {
    id: 'lb-2',
    timeBn: '১০:১৮ পূর্বাহ্ণ',
    timeEn: '10:18 AM',
    keyEvent: false,
    headlineBn: 'চট্টগ্রাম কাস্টমস স্ক্যানার থ্রুপুট বৃদ্ধি',
    headlineEn: 'Port scanner throughput exceeds morning target',
    bodyBn: 'সকালের শিফটে ৪২০টি রপ্তানি কনটেইনার নির্ধারিত সময়ের আগেই ছাড়পত্র পেয়েছে।',
    bodyEn: '420 export containers cleared customs ahead of the midday vessel cutoff.',
    author: 'চট্টগ্রাম ব্যুরো',
  },
];

const SHORTS_CARDS = [
  { id: 'sh-1', titleBn: '৪২ সেকেন্ডে রিজার্ভ ও রেমিট্যান্স আপডেট', titleEn: 'Reserves & Remittance in 42s', duration: '0:42' },
  { id: 'sh-2', titleBn: 'চট্টগ্রাম বন্দরে নতুন ডিজিটাল স্ক্যানার', titleEn: 'Smart Cargo Screening Launch', duration: '0:45' },
  { id: 'sh-3', titleBn: 'কৃষি আবহাওয়া সতর্কবার্তা কীভাবে কাজ করে', titleEn: 'How Satellite Crop Alerts Work', duration: '0:39' },
  { id: 'sh-4', titleBn: 'ঢাকা মেট্রো সূচি ও নতুন স্টেশন তথ্য', titleEn: 'Metro Schedule & Station Guide', duration: '0:44' },
];

export function EditorialPortalPreview({ blueprint }: EditorialPortalPreviewProps) {
  const [darkPaper, setDarkPaper] = useState(false);
  const [locale, setLocale] = useState<'bn' | 'en'>('bn');
  const [tickerPaused, setTickerPaused] = useState(false);
  const [railTab, setRailTab] = useState<'latest' | 'trending' | 'opinion'>('latest');
  const [pipOpen, setPipOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [activeShortId, setActiveShortId] = useState<string>('sh-1');

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stories: PortalStory[] = blueprint
    ? [
        {
          id: blueprint.news_id,
          tier: 'lead',
          categoryBn: 'অটোমেশন ব্রেকিং',
          categoryEn: 'Verified Wire',
          titleBn: blueprint.title_bn,
          titleEn: blueprint.title_bn,
          dekBn: blueprint.display_script_bn,
          dekEn: blueprint.display_script_bn,
          source: blueprint.visual_assets[0]?.source_credit_bn || 'বাংলার ভয়েস ডেস্ক',
          readMinBn: '১ মিনিট পড়া',
          readMinEn: '1 min read',
          timeBn: 'এইমাত্র',
          timeEn: 'Just now',
          isDeveloping: true,
          factStatus: blueprint.pipeline_status === 'READY' ? 'VERIFIED' : 'FLAGGED',
        },
        ...BASE_STORIES,
      ]
    : BASE_STORIES;

  const lead = stories[0];
  const secondary = stories.slice(1, 3);
  const opinionStories = stories.filter((s) => s.tier === 'opinion');
  const railList =
    railTab === 'opinion'
      ? opinionStories
      : railTab === 'trending'
        ? [...stories].reverse().slice(0, 4)
        : stories.slice(1, 5);

  const toggleAudioRead = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = locale === 'bn' ? `${lead.titleBn}। ${lead.dekBn}` : `${lead.titleEn}. ${lead.dekEn}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale === 'bn' ? 'bn-BD' : 'en-US';
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };

  const tickerText =
    locale === 'bn'
      ? `${lead.titleBn}  /  ${BASE_STORIES[1].titleBn}  /  ${BASE_STORIES[2].titleBn}`
      : `${lead.titleEn}  /  ${BASE_STORIES[1].titleEn}  /  ${BASE_STORIES[2].titleEn}`;

  const surfaceBg = darkPaper ? 'bg-[#0A0F1A] text-[#F1F5F9]' : 'bg-[#FAF8F4] text-[#141413]';
  const cardBg = darkPaper
    ? 'bg-[#111827] border-white/10 text-[#F1F5F9]'
    : 'bg-white border-[#E2DDD5] text-[#141413]';
  const mutedText = darkPaper ? 'text-[#94A3B8]' : 'text-[#57534E]';
  const hairline = darkPaper ? 'border-white/10' : 'border-[#E2DDD5]';

  return (
    <div className="space-y-4">
      {/* Workbench Framing Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs">
        <div className="text-[#CBD5E1]">
          <span className="font-semibold text-[#F8FAFC]">Phase 1 Editorial Broadsheet Preview</span>
          <span className="mx-2 text-[#64748B]">·</span>
          <span className="text-[#94A3B8]">
            Cloudflare SWR Edge-Ready · Supabase Realtime Ticker &amp; Live Blog · PiP Live TV
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLocale((l) => (l === 'bn' ? 'en' : 'bn'))}
            className="px-3 py-1.5 rounded-md bg-[#0B111E] border border-white/15 text-[#E2E8F0] hover:border-[#D4AF37]/60 whitespace-nowrap"
          >
            {locale === 'bn' ? 'Switch to EN' : 'বাংলায় দেখুন'}
          </button>
          <button
            type="button"
            onClick={() => setDarkPaper((d) => !d)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B111E] border border-white/15 text-[#E2E8F0] hover:border-[#D4AF37]/60 whitespace-nowrap"
          >
            {darkPaper ? <Sun className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Moon className="w-3.5 h-3.5" />}
            {darkPaper ? 'Paper Light' : 'OLED Dark'}
          </button>
        </div>
      </div>

      {/* Live Broadsheet Canvas */}
      <div className={`rounded-xl border transition-colors ${hairline} ${surfaceBg} overflow-hidden shadow-lg`}>
        {/* Breaking News Realtime Ticker */}
        <div className="flex items-center h-9 bg-[#991B1B] text-white text-xs">
          <div className="h-full px-3 bg-[#7F1D1D] flex items-center font-bold uppercase tracking-wider shrink-0">
            {locale === 'bn' ? 'ব্রেকিং' : 'Breaking'}
          </div>
          <div className="flex-1 px-3 truncate font-medium">
            {tickerPaused ? (locale === 'bn' ? `[বিরতি] ${lead.titleBn}` : `[Paused] ${lead.titleEn}`) : tickerText}
          </div>
          <button
            type="button"
            onClick={() => setTickerPaused((p) => !p)}
            aria-pressed={tickerPaused}
            className="h-full px-3 bg-[#141413] text-white hover:bg-black/80 shrink-0 inline-flex items-center gap-1"
          >
            {tickerPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
          </button>
        </div>

        {/* Masthead (3-zone editorial top bar) */}
        <header className={`border-b ${hairline} px-6 py-4 flex items-center justify-between gap-6`}>
          <div className="font-serif text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap shrink-0">
            {locale === 'bn' ? 'বাংলার ভয়েস' : 'Banglar Voice'}
          </div>
          <nav className={`hidden md:flex items-center gap-6 text-xs font-semibold ${mutedText}`}>
            <span className="whitespace-nowrap">{locale === 'bn' ? 'সর্বশেষ' : 'Latest'}</span>
            <span className="whitespace-nowrap">{locale === 'bn' ? 'রাজনীতি' : 'Politics'}</span>
            <span className="whitespace-nowrap">{locale === 'bn' ? 'অর্থনীতি' : 'Economy'}</span>
            <span className="whitespace-nowrap">{locale === 'bn' ? 'আন্তর্জাতিক' : 'World'}</span>
            <span className="whitespace-nowrap">{locale === 'bn' ? 'মতামত' : 'Opinion'}</span>
          </nav>
          <button
            type="button"
            onClick={() => setPipOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#991B1B] text-white text-xs font-semibold hover:bg-[#7F1D1D] whitespace-nowrap shrink-0"
          >
            <Radio className="w-3.5 h-3.5" />
            {pipOpen ? (locale === 'bn' ? 'লাইভ বন্ধ' : 'Hide Live TV') : (locale === 'bn' ? 'লাইভ টিভি' : 'Live TV')}
          </button>
        </header>

        <div className="p-5 sm:p-7 space-y-8">
          {/* NYT / BBC Asymmetric Hero Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Lead Story (7 cols) */}
            <article className={`lg:col-span-7 rounded-xl border ${cardBg} overflow-hidden flex flex-col`}>
              <div className="aspect-[16/9] bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#334155] p-6 flex flex-col justify-between text-white">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-[#D4AF37]">
                  <span>{locale === 'bn' ? lead.categoryBn : lead.categoryEn}</span>
                  <span>{lead.factStatus}</span>
                </div>
                <div className="space-y-2 max-w-xl">
                  <div className="text-xs text-white/70 uppercase tracking-wider">
                    {locale === 'bn' ? 'প্রধান প্রতিবেদন' : 'Lead Dispatch'}
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-snug text-balance">
                    {locale === 'bn' ? lead.titleBn : lead.titleEn}
                  </h2>
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <p className={`text-sm sm:text-base leading-relaxed ${mutedText}`}>
                  {locale === 'bn' ? lead.dekBn : lead.dekEn}
                </p>

                <div className={`pt-4 border-t ${hairline} flex flex-wrap items-center justify-between gap-3 text-xs ${mutedText}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{lead.source}</span>
                    <span aria-hidden="true">·</span>
                    <span>{locale === 'bn' ? lead.readMinBn : lead.readMinEn}</span>
                    <span aria-hidden="true">·</span>
                    <span>{locale === 'bn' ? lead.timeBn : lead.timeEn}</span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleAudioRead}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border ${hairline} font-semibold hover:border-[#991B1B]`}
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#991B1B]" />
                    {speaking
                      ? (locale === 'bn' ? 'শোনা বন্ধ করুন' : 'Stop Audio')
                      : (locale === 'bn' ? 'শুনুন (TTS)' : 'Listen (TTS)')}
                  </button>
                </div>
              </div>
            </article>

            {/* Secondary + Tabbed Rail (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {secondary.map((item) => (
                  <article key={item.id} className={`rounded-xl border ${cardBg} p-4 flex flex-col justify-between space-y-3`}>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
                        {locale === 'bn' ? item.categoryBn : item.categoryEn}
                      </div>
                      <h3 className="font-serif text-base font-bold leading-snug">
                        {locale === 'bn' ? item.titleBn : item.titleEn}
                      </h3>
                    </div>
                    <div className={`text-[11px] ${mutedText} flex items-center gap-1.5`}>
                      <span>{item.source}</span>
                      <span>·</span>
                      <span>{locale === 'bn' ? item.timeBn : item.timeEn}</span>
                    </div>
                  </article>
                ))}
              </div>

              {/* Tabbed Rail (Latest / Trending / Opinion) */}
              <div className={`rounded-xl border ${cardBg} overflow-hidden flex-1 flex flex-col`}>
                <div role="tablist" className={`grid grid-cols-3 border-b ${hairline} p-1 gap-1`}>
                  {(
                    [
                      ['latest', locale === 'bn' ? 'সর্বশেষ' : 'Latest'],
                      ['trending', locale === 'bn' ? 'ট্রেন্ডিং' : 'Trending'],
                      ['opinion', locale === 'bn' ? 'মতামত' : 'Opinion'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={railTab === key}
                      onClick={() => setRailTab(key)}
                      className={`py-1.5 text-xs font-bold rounded-md transition-colors ${
                        railTab === key
                          ? 'bg-[#991B1B] text-white'
                          : `${mutedText} hover:opacity-80`
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="divide-y divide-current/10">
                  {railList.map((item, idx) => (
                    <div key={`${railTab}-${item.id}`} className="px-4 py-3 flex items-start gap-3">
                      {railTab === 'trending' && (
                        <span className="font-serif text-lg font-bold tabular-nums opacity-40">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold leading-snug">
                          {locale === 'bn' ? item.titleBn : item.titleEn}
                        </div>
                        <div className={`mt-1 text-[11px] ${mutedText}`}>
                          {item.source} · {locale === 'bn' ? item.timeBn : item.timeEn}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Reuters-Style Data & Live Blog Module */}
          <section className={`rounded-xl border ${cardBg} overflow-hidden`}>
            <div className="bg-[#991B1B] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-serif text-base font-bold">
                {locale === 'bn' ? 'লাইভ ব্লগ ও ডেটা ডেস্ক' : 'Reuters-Style Data & Live Blog'}
              </h3>
              <span className="text-[11px] uppercase tracking-widest text-white/90">
                Supabase Realtime
              </span>
            </div>
            <div className={`grid grid-cols-2 sm:grid-cols-4 border-b ${hairline}`}>
              {[
                { label: locale === 'bn' ? 'বন্দর থ্রুপুট' : 'Port Throughput', val: '+30%' },
                { label: locale === 'bn' ? 'ক্লিয়ারিং সময়' : 'Clearing Window', val: '14m' },
                { label: locale === 'bn' ? 'সতর্কবার্তা জেলা' : 'Alert Districts', val: '32' },
                { label: locale === 'bn' ? 'যাচাইকৃত উৎস' : 'Verified Sources', val: '100%' },
              ].map((kpi) => (
                <div key={kpi.label} className={`p-3.5 border-r last:border-r-0 ${hairline}`}>
                  <div className={`text-[11px] uppercase tracking-wider ${mutedText}`}>{kpi.label}</div>
                  <div className="text-lg font-extrabold tabular-nums mt-0.5">{kpi.val}</div>
                </div>
              ))}
            </div>
            <div className="p-5 space-y-4">
              {LIVE_BLOG_UPDATES.map((entry) => (
                <div key={entry.id} className="flex gap-3 items-start">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-[#B91C1C] shrink-0" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold tabular-nums text-[#B91C1C]">
                      {locale === 'bn' ? entry.timeBn : entry.timeEn} · {entry.author}
                    </div>
                    <div className="text-sm font-bold">
                      {locale === 'bn' ? entry.headlineBn : entry.headlineEn}
                    </div>
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      {locale === 'bn' ? entry.bodyBn : entry.bodyEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Multimedia Hub: Vertical News Shorts Carousel + PiP Live TV */}
          <section className="rounded-xl bg-[#0A0F1A] border border-white/10 p-5 text-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold">
                  {locale === 'bn' ? 'মাল্টিমিডিয়া হাব ও ৯:১৬ শর্টস' : 'Multimedia Hub & 9:16 Vertical Shorts'}
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  {locale === 'bn'
                    ? 'bvai-vps-pipeline থেকে প্রস্তুতকৃত শর্টস এবং tv_app লাইভ স্ট্রিম'
                    : 'Auto-rendered vertical shorts + tv_app PiP live stream'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPipOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/20 bg-white/5 text-xs font-semibold hover:bg-white/10"
              >
                <PictureInPicture2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                {pipOpen
                  ? (locale === 'bn' ? 'ভাসমান টিভি বন্ধ' : 'Close PiP Live TV')
                  : (locale === 'bn' ? 'ভাসমান লাইভ টিভি (PiP)' : 'Float Live TV (PiP)')}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {SHORTS_CARDS.map((card) => {
                const selected = activeShortId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setActiveShortId(card.id)}
                    className={`rounded-lg border p-3 text-left transition-colors aspect-[9/12] flex flex-col justify-between bg-gradient-to-b from-[#162033] to-[#0B111E] ${
                      selected ? 'border-[#D4AF37]' : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#D4AF37]">
                      <span>9:16</span>
                      <span>{card.duration}</span>
                    </div>
                    <div className="text-xs sm:text-sm font-semibold leading-snug text-white">
                      {locale === 'bn' ? card.titleBn : card.titleEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Floating PiP Live TV Window */}
      {pipOpen && (
        <aside
          aria-label="Floating Live TV"
          className="fixed bottom-5 right-5 z-50 w-72 rounded-xl border border-white/15 bg-[#0A0F1A] text-white shadow-2xl overflow-hidden"
        >
          <div className="px-3 py-2 bg-[#111827] border-b border-white/10 flex items-center justify-between text-xs">
            <span className="font-bold text-[#D4AF37] truncate">
              {locale === 'bn' ? 'লাইভ · বাংলার ভয়েস টিভি' : 'LIVE · Banglar Voice TV'}
            </span>
            <button
              type="button"
              onClick={() => setPipOpen(false)}
              className="text-white/70 hover:text-white"
              aria-label="Close PiP"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="aspect-video bg-[#080F20] p-4 flex flex-col justify-between">
            <div className="text-[11px] font-mono text-[#4ADE80]">tv_app HLS Stream Ready</div>
            <div className="text-xs font-semibold leading-snug text-[#F8FAFC]">
              {locale === 'bn' ? lead.titleBn : lead.titleEn}
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
