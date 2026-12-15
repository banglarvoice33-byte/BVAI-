export type QueueMode = 'both' | 'supabase' | 'folder';
export type TtsProvider = 'sarvam' | 'google' | 'elevenlabs' | 'edge';
export type FlaggedHandling = 'hold_review' | 'upload_unlisted';
export type YoutubePrivacy = 'public' | 'unlisted' | 'private';
export type VideoResolution = '1080x1920' | '1920x1080';
export type ExportScope = 'pipeline' | 'platform';

export interface BundleConfig {
  queueMode: QueueMode;
  ttsOrder: TtsProvider[];
  youtubeAutoPublish: boolean;
  youtubeDefaultPrivacy: YoutubePrivacy;
  flaggedHandling: FlaggedHandling;
  voiceLufs: number;
  musicRelativeDb: number;
  resolution: VideoResolution;
  targetWpm: number;
  enableTelegramAlerts: boolean;
  enableSupabaseSync: boolean;
}

export interface VerificationChecks {
  EXIF: string;
  C2PA: string;
  reverse_search: string;
  contextual_match: string;
}

export interface VisualAssetBlueprint {
  segment: string;
  fallback_tier: 'Exact' | 'Archive' | 'PD_CC' | 'Stock' | 'Symbolic' | 'Paid' | 'Graphics';
  search_query: string;
  source: string;
  license: string;
  license_proof: string;
  TASL: string;
  visual_type: 'Video' | 'Image' | 'Graphic';
  headline_overlay_bn: string;
  on_screen_label: 'None' | 'আর্কাইভ ফুটেজ' | 'প্রতীকী ছবি' | 'পুনর্নির্মিত দৃশ্য';
  source_credit_bn: string;
  verification_status: 'VERIFIED' | 'FLAGGED';
  verification_checks: VerificationChecks;
  motion_grade?: string;
}

export interface BrandKitSpec {
  primary_bg: string;
  accent_gold: string;
  accent_red: string;
  display_font: string;
  micro_font: string;
  motion_duration_sec: string;
  logo_rule: string;
}

export interface PronunciationItem {
  term: string;
  phonetic_bn: string;
}

export interface ArchitectBlueprint {
  news_id: string;
  pipeline_status: 'READY' | 'FLAGGED';
  duration_sec: number;
  word_count: number;
  title_bn: string;
  display_script_bn: string;
  spoken_script_bn: string;
  pronunciation_guide: PronunciationItem[];
  flag_reasons: string[];
  visual_assets: VisualAssetBlueprint[];
  brand_kit?: BrandKitSpec;
}

export interface BundleFileEntry {
  path: string;
  category: 'config' | 'deploy' | 'python' | 'docs' | 'sql' | 'frontend';
  content: string;
  executable: boolean;
  bytes: number;
}

export interface BundlePreviewResponse {
  archiveName: string;
  fileCount: number;
  totalBytes: number;
  sha256: string;
  zeroStubVerified: boolean;
  files: BundleFileEntry[];
}

export interface AuthStatusResponse {
  connected: boolean;
  oauthConfigured: boolean;
  user?: {
    login: string;
    name: string | null;
    avatar_url: string;
  };
  callbackUrls: {
    development: string;
    shared: string;
  };
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  html_url: string;
}
