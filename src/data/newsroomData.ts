export interface NewsStory {
  id: string;
  titleBn: string;
  summaryBn: string;
  bodyBn: string;
  category: string;
  publishedAt: string;
  authorBn: string;
  imageUrl: string;
  captionBn: string;
  photoCredit: string;
  aspectRatio: '16:9' | '3:2';
  imageWidth: number;
  imageHeight: number;
  youtubeVideoId?: string;
  isBreaking?: boolean;
}

export const INITIAL_NEWS_STORIES: NewsStory[] = [
  {
    id: 'bv-lead-001',
    titleBn: 'ডিজিটাল অর্থনীতি ও রপ্তানি খাতে নতুন গতি, প্রযুক্তিনির্ভর উৎপাদনে জোর',
    summaryBn: 'দেশের তথ্যপ্রযুক্তি ও রপ্তানিমুখী শিল্প খাতে অবকাঠামোগত উন্নয়ন ও বিনিয়োগ বৃদ্ধির উদ্যোগ নেওয়া হয়েছে।',
    bodyBn: 'ঢাকা ও চট্টগ্রামের শিল্পাঞ্চলগুলোতে আধুনিক লজিস্টিকস এবং ডিজিটাল অটোমেশন চালুর ফলে উৎপাদনশীলতা বাড়ছে। অর্থনীতিবিদরা বলছেন, রপ্তানি বৈচিত্র্যকরণ ও দক্ষ জনশক্তি তৈরি করা গেলে বৈদেশিক মুদ্রার রিজার্ভ আরও শক্তিশালী হবে।',
    category: 'অর্থনীতি',
    publishedAt: '২০২৬-১২-১৭T১২:০০:০০+০৬:০০',
    authorBn: 'বাংলার ভয়েস অর্থনীতি ডেস্ক',
    imageUrl: '/banglarvoice-social-og.png',
    captionBn: 'রাজধানীর বাণিজ্যিক এলাকায় আধুনিক অবকাঠামো ও আর্থিক কার্যক্রমের চিত্র।',
    photoCredit: 'বাংলার ভয়েস আর্কাইভ | সিসি-বাই ৪.০',
    aspectRatio: '16:9',
    imageWidth: 1280,
    imageHeight: 720,
    isBreaking: true,
  },
];

export const PIPELINE_STAGES = [
  { id: 'ingest', label: '১৪-মিনিট সংবাদ সংগ্রহ', status: 'active' },
  { id: 'verify', label: 'EXIF ও C2PA ফরেনসিক যাচাই', status: 'active' },
  { id: 'tts', label: '১৪৯ WPM বাংলা ভয়েস নরমালাইজেশন', status: 'active' },
  { id: 'render', label: 'Remotion + FFmpeg ১৬:৯ ব্রডকাস্ট', status: 'active' },
];

export const OPS_OPPORTUNITIES = [
  { area: 'Zero-Trust Isolation', detail: 'পাবলিক রিডার ও এডিটোরিয়াল ডেস্ক সম্পূর্ণ আলাদা রাউটে সুরক্ষিত।' },
  { area: 'YouTube-Only Video CDN', detail: 'সার্ভার স্টোরেজ খরচ শূন্য রেখে youtube-nocookie প্লেয়ারে স্ট্রিমিং।' },
];
