import chittagongPortImg from '../assets/images/chittagong_port_dawn_1797377646183.jpg';
import dhakaSkylineImg from '../assets/images/dhaka_skyline_economy_1797377645183.jpg';
import globalSummitImg from '../assets/images/global_diplomacy_summit_1797377643813.jpg';
import aiLabImg from '../assets/images/semiconductor_ai_lab_1797377646859.jpg';

export type NewsCategory =
  | 'সব'
  | 'বাংলাদেশ'
  | 'বিশ্ব'
  | 'অর্থনীতি'
  | 'প্রযুক্তি'
  | 'বাণিজ্য';

export const NEWS_CATEGORIES: readonly NewsCategory[] = [
  'সব',
  'বাংলাদেশ',
  'বিশ্ব',
  'অর্থনীতি',
  'প্রযুক্তি',
  'বাণিজ্য',
];

export interface NewsArticle {
  id: string;
  slug: string;
  category: string;
  headline: string;
  deck: string;
  bodyParagraphs: string[];
  imageUrl: string;
  imageAlt: string;
  captionBn: string;
  photoCredit: string;
  aspectRatio: '16:9' | '3:2';
  imageWidth: number;
  imageHeight: number;
  publishedLabel: string;
  readMinutes: string;
  audioDurationSec: number;
  audioDurationLabel: string;
  anchorScriptBn: string;
  sourceName: string;
  sourceUrl: string;
  isBreaking?: boolean;
  audioUrl?: string | null;
  screenLabelBn?: string | null;
}

export interface PipelineStageSpec {
  step: string;
  title: string;
  owner: string;
  summary: string;
  guardrails: string[];
  codeLabel: string;
  codeSnippet: string;
}

export interface OpsOpportunitySpec {
  rank: number;
  title: string;
  impact: 'High' | 'Medium' | 'Low';
  ease: 'High' | 'Medium' | 'Low';
  risk: 'Low' | 'Medium' | 'High';
  timeSaved: string;
  roi: string;
  toolsNeeded: string;
  mcpApps: string[];
  whatCouldGoWrong: string;
  humanReview: string;
  easiestTest: string;
  setupSteps: string;
}

export const ARTICLES: NewsArticle[] = [
  {
    id: 'dhaka-metro-corridor-2026',
    slug: 'dhaka-metro-corridor-investment',
    category: 'অর্থনীতি',
    headline: 'ঢাকার মেট্রো করিডোরে নতুন বাণিজ্যিক বিনিয়োগ, পরিবহন ব্যয় কমবে ১৮ শতাংশ',
    deck: 'রাজধানীর প্রধান অর্থনৈতিক অঞ্চলের সঙ্গে দ্রুতগতির গণপরিবহন যুক্ত হওয়ায় সরবরাহ ব্যবস্থায় গতি এসেছে বলে জানিয়েছে অর্থনৈতিক সমীক্ষা।',
    bodyParagraphs: [
      'ঢাকার প্রধান বাণিজ্যিক করিডোর ঘিরে নতুন প্রাতিষ্ঠানিক বিনিয়োগ বাড়তে শুরু করেছে। মেট্রোরেল ও এলিভেটেড সংযোগ সড়কের কারণে অফিস ও খুচরা বাণিজ্যিক এলাকায় দৈনিক যাতায়াত সময় গড়ে ৩৮ শতাংশ কমেছে বলে সাম্প্রতিক সমীক্ষায় উঠে এসেছে।',
      'অর্থনীতিবিদদের মতে, পরিবহন খাতে সময় ও জ্বালানি ব্যয় সাশ্রয় হওয়ায় ক্ষুদ্র ও মাঝারি উদ্যোক্তাদের পরিচালন খরচ প্রায় ১৮ শতাংশ পর্যন্ত হ্রাস পেতে পারে।',
      'তবে দীর্ঘমেয়াদী সুফল ধরে রাখতে হলে স্টেশন-সংলগ্ন ফিডার বাস সার্ভিস এবং ডিজিটাল টিকিটিং ব্যবস্থার সমন্বয় জরুরি বলে প্রতিবেদনে উল্লেখ করা হয়েছে।',
    ],
    imageUrl: dhakaSkylineImg,
    imageAlt: 'সন্ধ্যায় ঢাকার বাণিজ্যিক এলাকা ও মেট্রোরেল ভায়াডাক্টের দৃশ্য',
    captionBn: 'সন্ধ্যার আলোয় ঢাকার মতিঝিল-ফার্মগেট মেট্রোরেল করিডোর ও বাণিজ্যিক অঞ্চলের সংযোগ সড়ক।',
    photoCredit: 'বাংলার ভয়েস আর্কাইভ · ফটোগ্রাফি ডেস্ক',
    aspectRatio: '16:9',
    imageWidth: 1280,
    imageHeight: 720,
    publishedLabel: '১৫ ডিসেম্বর ২০২৬ · ২৫ মিনিট আগে',
    readMinutes: '৪ মিনিট পড়া',
    audioDurationSec: 85,
    audioDurationLabel: '০১:২৫',
    anchorScriptBn:
      'ঢাকার প্রধান বাণিজ্যিক করিডোর ঘিরে নতুন বিনিয়োগ বাড়তে শুরু করেছে। অর্থনৈতিক সমীক্ষায় দেখা গেছে, মেট্রোরেল সংযোগের ফলে যাতায়াত সময় কমেছে এবং পরিবহন ব্যয় আঠারো শতাংশ পর্যন্ত কমতে পারে।',
    sourceName: 'Bangladesh Economic Review',
    sourceUrl: 'https://banglarvoice24news.com/sources/economic-review',
    isBreaking: true,
    screenLabelBn: 'প্রতীকী ছবি',
  },
  {
    id: 'geneva-digital-trade-2026',
    slug: 'geneva-digital-customs-accord',
    category: 'বিশ্ব',
    headline: 'জেনেভা সম্মেলনে ডিজিটাল শুল্ক ও সরবরাহ নিরাপত্তা চুক্তিতে ঐকমত্য',
    deck: 'উন্নয়নশীল দেশগুলোর রপ্তানি প্রক্রিয়া সহজ করতে সীমান্ত-পারাপার কাগজপত্র শতভাগ ডিজিটাল করার প্রস্তাব গৃহীত হয়েছে।',
    bodyParagraphs: [
      'জেনেভায় অনুষ্ঠিত আন্তর্জাতিক বাণিজ্য সম্মেলনে ৪২টি দেশের প্রতিনিধিরা ডিজিটাল কাস্টমস ক্লিয়ারেন্স ও স্বয়ংক্রিয় শুল্ক যাচাইকরণ কাঠামোয় একমত হয়েছেন।',
      'নতুন এই কাঠামোর আওতায় বন্দর থেকে পণ্য খালাসের সময়সীমা ৩০ শতাংশ কমে আসবে এবং মধ্যস্বত্বভোগী ব্যয় উল্লেখযোগ্যভাবে কমবে বলে আশা করা হচ্ছে।',
    ],
    imageUrl: globalSummitImg,
    imageAlt: 'আন্তর্জাতিক কূনৈতিক সম্মেলন কক্ষের মঞ্চ ও মাইক্রোফোন',
    captionBn: 'জেনেভায় বহুপাক্ষিক বাণিজ্য নিরাপত্তা ও ডিজিটাল শুল্ক অধিবেশনের মূল কক্ষ।',
    photoCredit: 'Geneva Trade Wire · সিসি বাই ৪.০',
    aspectRatio: '3:2',
    imageWidth: 1200,
    imageHeight: 800,
    publishedLabel: '১৫ ডিসেম্বর ২০২৬ · ১ ঘণ্টা আগে',
    readMinutes: '৩ মিনিট পড়া',
    audioDurationSec: 72,
    audioDurationLabel: '০১:১২',
    anchorScriptBn:
      'জেনেভায় আন্তর্জাতিক বাণিজ্য সম্মেলনে ডিজিটাল শুল্ক ও সরবরাহ নিরাপত্তা চুক্তিতে বিয়াল্লিশটি দেশ একমত হয়েছে। এর ফলে বন্দর থেকে পণ্য খালাস প্রক্রিয়া আরও দ্রুত হবে।',
    sourceName: 'Geneva Trade Wire',
    sourceUrl: 'https://banglarvoice24news.com/sources/geneva-trade',
    isBreaking: false,
    screenLabelBn: 'আর্কাইভ ফুটেজ',
  },
  {
    id: 'edge-ai-bangla-newsroom-2026',
    slug: 'low-latency-bangla-edge-ai',
    category: 'প্রযুক্তি',
    headline: 'বাংলা ভাষা ও সংবাদ প্রক্রিয়াকরণে লো-ল্যাটেন্সি এজ এআই অবকাঠামো চালু',
    deck: 'স্থানীয় ডেটা সেন্টারে ভয়েস সিন্থেসিস ও রিয়েল-টাইম ফ্যাক্ট-চেকিং মডেল যুক্ত হওয়ায় ব্রডকাস্ট গতি দ্বিগুণ হয়েছে।',
    bodyParagraphs: [
      'বাংলা ভাষার যুক্তবর্ণ, সংখ্যা ও তারিখ স্বাভাবিকীকরণের জন্য বিশেষায়িত এজ কম্পিউটিং ও অডিও সিন্থেসিস পাইপলাইন চালু করা হয়েছে।',
      'স্বয়ংক্রিয় প্রি-পাবলিশ যাচাইকরণ গেটের মাধ্যমে প্রতিটি খবরের সূত্র, ছবি এবং ভয়েস স্ক্রিপ্ট সম্প্রচারের আগেই পরীক্ষা করা সম্ভব হচ্ছে।',
    ],
    imageUrl: aiLabImg,
    imageAlt: 'আধুনিক ক্লাউড ডেটা সেন্টারের সার্ভার র‍্যাক করিডোর',
    captionBn: 'স্বয়ংক্রিয় বাংলা সংবাদ ও অডিও সিন্থেসিসের জন্য ব্যবহৃত লো-ল্যাটেন্সি ডেটা সেন্টার।',
    photoCredit: 'South Asia Tech Desk · প্রতীকী চিত্র',
    aspectRatio: '3:2',
    imageWidth: 1200,
    imageHeight: 800,
    publishedLabel: '১৫ ডিসেম্বর ২০২৬ · ২ ঘণ্টা আগে',
    readMinutes: '৫ মিনিট পড়া',
    audioDurationSec: 94,
    audioDurationLabel: '০১:৩৪',
    anchorScriptBn:
      'বাংলা ভাষায় স্বয়ংক্রিয় সংবাদ প্রক্রিয়াকরণ ও অডিও সিন্থেসিসের জন্য নতুন লো-ল্যাটেন্সি অবকাঠামো চালু হয়েছে। এতে ব্রডকাস্ট উৎপাদন গতি দ্বিগুণ হয়েছে।',
    sourceName: 'South Asia Tech Desk',
    sourceUrl: 'https://banglarvoice24news.com/sources/tech-desk',
    isBreaking: false,
    screenLabelBn: 'প্রতীকী ছবি',
  },
  {
    id: 'chittagong-port-record-2026',
    slug: 'chittagong-port-container-record',
    category: 'বাণিজ্য',
    headline: 'চট্টগ্রাম বন্দরে অটোমেটেড কনটেইনার হ্যান্ডলিংয়ে নতুন দৈনিক রেকর্ড',
    deck: 'নতুন গ্যান্ট্রি ক্রেন ও ডিজিটাল ইয়ার্ড ম্যানেজমেন্ট চালুর পর জাহাজের গড় অবস্থানকাল ২৪ ঘণ্টার নিচে নেমেছে।',
    bodyParagraphs: [
      'চট্টগ্রাম সমুদ্রবন্দরের নিউমুরিং টার্মিনালে স্বয়ংক্রিয় ইয়ার্ড ট্র্যাকিং ও অতিরিক্ত গ্যান্ট্রি ক্রেন যুক্ত হওয়ায় দৈনিক কনটেইনার হ্যান্ডলিং সক্ষমতা বেড়েছে।',
      'বন্দর কর্তৃপক্ষ জানিয়েছে, রপ্তানিমুখী তৈরি পোশাক ও শিল্প কাঁচামালের চালান এখন নির্ধারিত সময়ের আগেই জাহাজীকরণ করা সম্ভব হচ্ছে।',
    ],
    imageUrl: chittagongPortImg,
    imageAlt: 'ভোরের কুয়াশায় চট্টগ্রাম বন্দরের কনটেইনার ও গ্যান্ট্রি ক্রেন',
    captionBn: 'ভোরের আলোয় চট্টগ্রাম বন্দরের কনটেইনার টার্মিনালে স্বয়ংক্রিয় গ্যান্ট্রি ক্রেন কার্যক্রম।',
    photoCredit: 'Maritime Logistics Bulletin · আর্কাইভ',
    aspectRatio: '3:2',
    imageWidth: 1200,
    imageHeight: 800,
    publishedLabel: '১৫ ডিসেম্বর ২০২৬ · ৩ ঘণ্টা আগে',
    readMinutes: '৩ মিনিট পড়া',
    audioDurationSec: 68,
    audioDurationLabel: '০১:০৮',
    anchorScriptBn:
      'চট্টগ্রাম বন্দরে স্বয়ংক্রিয় কনটেইনার ব্যবস্থাপনার ফলে জাহাজের গড় অবস্থানকাল চব্বিশ ঘণ্টার নিচে নেমে এসেছে এবং রপ্তানি কার্যক্রম আরও গতিশীল হয়েছে।',
    sourceName: 'Maritime Logistics Bulletin',
    sourceUrl: 'https://banglarvoice24news.com/sources/port-bulletin',
    isBreaking: false,
    screenLabelBn: 'আর্কাইভ ফুটেজ',
  },
  {
    id: 'northern-solar-grid-storage-2026',
    slug: 'northern-solar-battery-grid',
    category: 'বাংলাদেশ',
    headline: 'উত্তরাঞ্চলে গ্রিড-স্কেল ব্যাটারি স্টোরেজসহ ৩০০ মেগাওয়াট সৌরবিদ্যুৎ প্রকল্প',
    deck: 'পিক আওয়ারে লোডশেডিং কমাতে জাতীয় গ্রিডে নবায়নযোগ্য শক্তির অংশীদারিত্ব বাড়ানোর উদ্যোগ নেওয়া হয়েছে।',
    bodyParagraphs: [
      'উত্তরাঞ্চলের তিনটি জেলায় গ্রিড-স্কেল লিথিয়াম আয়রন ফসফেট ব্যাটারি স্টোরেজসহ ৩০০ মেগাওয়াট ক্ষমতার সৌরবিদ্যুৎ কেন্দ্র জাতীয় গ্রিডে যুক্ত হতে যাচ্ছে।',
      'সন্ধ্যার পিক চাহিদার সময় সঞ্চিত বিদ্যুৎ সরবরাহ করা সম্ভব হওয়ায় কৃষি সেচ ও আঞ্চলিক শিল্প কারখানায় নিরবচ্ছিন্ন বিদ্যুৎ নিশ্চিত হবে।',
    ],
    imageUrl: dhakaSkylineImg,
    imageAlt: 'জাতীয় বিদ্যুৎ গ্রিড ও নগর অবকাঠামো',
    captionBn: 'জাতীয় বিদ্যুৎ সঞ্চালন গ্রিড ও নবায়নযোগ্য শক্তি সমন্বয় কেন্দ্র।',
    photoCredit: 'Energy & Grid Report · প্রতীকী ছবি',
    aspectRatio: '3:2',
    imageWidth: 1200,
    imageHeight: 800,
    publishedLabel: '১৫ ডিসেম্বর ২০২৬ · ৪ ঘণ্টা আগে',
    readMinutes: '৪ মিনিট পড়া',
    audioDurationSec: 76,
    audioDurationLabel: '০১:১৬',
    anchorScriptBn:
      'উত্তরাঞ্চলে ব্যাটারি স্টোরেজসহ তিনশত মেগাওয়াট সৌরবিদ্যুৎ প্রকল্প জাতীয় গ্রিডে যুক্ত হচ্ছে। এতে পিক আওয়ারে বিদ্যুৎ সরবরাহ স্থিতিশীল থাকবে।',
    sourceName: 'Energy & Grid Report',
    sourceUrl: 'https://banglarvoice24news.com/sources/energy-grid',
    isBreaking: false,
    screenLabelBn: 'প্রতীকী ছবি',
  },
  {
    id: 'instant-remittance-corridor-2026',
    slug: 'instant-remittance-settlement-corridor',
    category: 'অর্থনীতি',
    headline: 'তাৎক্ষণিক রেমিট্যান্স নিষ্পত্তিতে নতুন আন্তঃব্যাংক পেমেন্ট করিডোর চালু',
    deck: 'মধ্যপ্রাচ্য ও ইউরোপ থেকে বৈধ পথে প্রবাসী আয় পাঠাতে খরচ ১ শতাংশের নিচে নামানোর লক্ষ্য নির্ধারণ।',
    bodyParagraphs: [
      'প্রবাসী বাংলাদেশিদের জন্য রিয়েল-টাইম আন্তঃব্যাংক রেমিট্যান্স নিষ্পত্তি করিডোর চালু হওয়ায় লেনদেন সম্পন্ন হতে এখন মাত্র কয়েক সেকেন্ড সময় লাগছে।',
      'বৈধ ব্যাংকিং চ্যানেলে লেনদেন ব্যয় কমানো এবং স্বচ্ছ বিনিময় হার নিশ্চিত করার ফলে বৈদেশিক মুদ্রার রিজার্ভ প্রবাহ আরও শক্তিশালী হবে বলে আশা করা হচ্ছে।',
    ],
    imageUrl: globalSummitImg,
    imageAlt: 'আন্তর্জাতিক আর্থিক নীতি নির্ধারণী বৈঠক',
    captionBn: 'আন্তর্জাতিক আর্থিক ও রেমিট্যান্স নিষ্পত্তি কাঠামো পর্যালোচনা বৈঠক।',
    photoCredit: 'Central Banking Digest · প্রতীকী ছবি',
    aspectRatio: '3:2',
    imageWidth: 1200,
    imageHeight: 800,
    publishedLabel: '১৫ ডিসেম্বর ২০২৬ · ৫ ঘণ্টা আগে',
    readMinutes: '৩ মিনিট পড়া',
    audioDurationSec: 62,
    audioDurationLabel: '০১:০২',
    anchorScriptBn:
      'তাৎক্ষণিক রেমিট্যান্স নিষ্পত্তির জন্য নতুন আন্তঃব্যাংক পেমেন্ট করিডোর চালু হয়েছে। এর ফলে বৈধ পথে প্রবাসী আয় পাঠানোর খরচ এক শতাংশের নিচে নেমে আসবে।',
    sourceName: 'Central Banking Digest',
    sourceUrl: 'https://banglarvoice24news.com/sources/banking-digest',
    isBreaking: false,
    screenLabelBn: 'প্রতীকী ছবি',
  },
];

export const PIPELINE_STAGES: PipelineStageSpec[] = [
  {
    step: '01',
    title: 'Browser-Free Retrieval & 72h Episodic Dedup',
    owner: 'Retrieval & Fact-Check Worker',
    summary:
      'Fetches authoritative wire feeds and Gemini search grounding without headless browser fragility, normalizing topics against 72-hour SQLite episodic memory.',
    guardrails: [
      'Rejects near-duplicate angles within 72 hours via Jaccard token overlap',
      'Requires at least one verifiable HTTP/HTTPS citation URL per fact',
      'Tags unverified breaking details rather than fabricating certainty',
    ],
    codeLabel: 'server/memory.ts',
    codeSnippet: `const dupCheck = isTopicDuplicate72h(normalizedTopic);
if (dupCheck.duplicate) {
  throw new Error(\`72h Episodic Dedup blocked duplicate topic: \${dupCheck.matchedId}\`);
}`,
  },
  {
    step: '02',
    title: '149 WPM Inverted-Pyramid Bangla Normalization',
    owner: 'Editorial Script Engine',
    summary:
      'Transforms written Bangladeshi Bangla wire copy into broadcast-ready spoken prose (99–112 words for 40–45s) while expanding percentages, dates, and symbols.',
    guardrails: [
      'Strips raw URLs, markdown tokens, and non-broadcast punctuation',
      'Expands numeric dates, percentages (১৮%), and currencies into spoken Bangla words',
      'Enforces strict word budget for 149 WPM vocal cadence',
    ],
    codeLabel: 'server/normalizer.ts',
    codeSnippet: `const normalized = normalizeBanglaBroadcastScript(rawScript);
const budget = computeWordBudget(targetDurationSec); // 149 WPM target`,
  },
  {
    step: '03',
    title: 'Visual Forensics, EXIF/C2PA & 64-Bit pHash Guard',
    owner: 'Visual Compliance & Forensics',
    summary:
      'Inspects candidate images across a 7-tier fallback chain, extracting EXIF/C2PA metadata and computing a 64-bit perceptual hash to block recycled visuals.',
    guardrails: [
      'Mandatory TASL attribution (Title | Author | Source | License) + licenseProofUrl',
      'Non-exact assets require screen labels (প্রতীকী ছবি / আর্কাইভ ফুটেজ / পুনর্নির্মিত দৃশ্য)',
      'Exact footage blocked if both EXIF and C2PA provenance are absent',
    ],
    codeLabel: 'server/visualForensics.ts',
    codeSnippet: `const inspection = await inspectReporterMediaBuffer(buffer);
if (isVisualPhashDuplicate(inspection.phashHex, 8).duplicate) {
  flag = 'SIMILAR_VISUAL_REUSE';
}`,
  },
  {
    step: '04',
    title: 'Pre-Publish Policy Gate, QC Scoring & Broadcast Render',
    owner: 'Broadcast Studio & Playout Deck',
    summary:
      'Executes the 8-point broadcast QC gate and legal policy lock before synthesizing 1280×720 editorial PNG cards, WAV narration, and H.264 MP4 output.',
    guardrails: [
      'Emergency Broadcast Freeze kill-switch halts Studio & TV airing immediately (HTTP 423)',
      'Validates UTF-8 spoken purity before TTS synthesis begins',
      'Persists immutable audit logs, compliance hashes, and social dispatch records',
    ],
    codeLabel: 'server/qcGate.ts',
    codeSnippet: `const qcReport = evaluateBroadcastQcGate(contract);
if (!qcReport.passed) {
  return res.status(422).json({ error: 'QC Gate failed', qcReport });
}`,
  },
];

export const OPS_OPPORTUNITIES: OpsOpportunitySpec[] = [
  {
    rank: 1,
    title: 'Spoken-Word Bangla Broadcast Normalization + 149 WPM Budget Lock',
    impact: 'High',
    ease: 'High',
    risk: 'Low',
    timeSaved: '4.5 hrs/day',
    roi: 'Eliminates robotic digit/symbol TTS reads and locks every bulletin cleanly inside 40–45 seconds.',
    toolsNeeded: 'Normalizer Core + Regex/Semantic Table',
    mcpApps: ['SQLite Semantic Memory'],
    whatCouldGoWrong: 'Rare foreign acronyms need periodic entity table updates by newsroom editors.',
    humanReview: 'Manage custom Bangla phonetic expansions inside Admin Semantic Memory.',
    easiestTest: 'POST /api/normalizer/test with dates, %, and USD amounts.',
    setupSteps: 'Enabled automatically in runAutonomousNewsPipeline() and /api/qc/evaluate.',
  },
  {
    rank: 2,
    title: '7-Tier Visual Forensics & Mandatory Screen-Label Enforcement',
    impact: 'High',
    ease: 'Medium',
    risk: 'Low',
    timeSaved: '3 hrs/day',
    roi: 'Prevents copyright claims and unverified graphic airing across Web, YouTube Hub, and Smart TV.',
    toolsNeeded: 'exif-reader + Sharp pHash + Policy Gate',
    mcpApps: ['Visual Forensics Engine'],
    whatCouldGoWrong: 'Stock photos without EXIF are automatically blocked unless labeled প্রতীকী ছবি.',
    humanReview: 'Fact-Checker reviews FLAGGED assets before promotion to TV playout.',
    easiestTest: 'Submit an asset without TASL parts in Reporter App -> returns HTTP 422.',
    setupSteps: 'Enforced in evaluateEditorialPolicyGate() across Reporter, Studio, and TV.',
  },
  {
    rank: 3,
    title: 'Bangladesh Peak-Hour BDT (+06:00) Autonomous Scheduler',
    impact: 'Medium',
    ease: 'High',
    risk: 'Low',
    timeSaved: '2 hrs/day',
    roi: 'Aligns 10 daily MP4 video bulletins to peak Dhaka/Chattogram readership windows automatically.',
    toolsNeeded: 'Express Timer + SQLite Scheduler State',
    mcpApps: ['SQLite State'],
    whatCouldGoWrong: 'Missing primary AI API key skips autopilot runs cleanly without crashing server.',
    humanReview: 'Toggle 24/7 Auto-Pilot from Agent Memory Desk.',
    easiestTest: 'GET /api/scheduler and inspect nextPeakVideoSlotBdt.',
    setupSteps: 'Active in server.ts interval loop with persistent SQLite logs.',
  },
];
