'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { youtubeHqThumbnail } from '../lib/video-thumbnail';
import { startPolling } from '../lib/polling';
import { videoIdentity, selectedVideo } from '../lib/video-identity';

export type VideoItem = {
  id?: string;
  title_bn?: string;
  title_en?: string;
  description?: string;
  category?: string;
  thumbnail_url?: string;
  video_url?: string;
  embed_url?: string;
  youtube_id?: string;
  vertical?: boolean;
  duration_sec?: number;
  is_live?: boolean;
  view_count?: number;
  published_at?: string;
};

class PlayerErrorBoundary extends React.Component<
  { locale: 'bn' | 'en'; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { locale: 'bn' | 'en'; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/15 bg-[#0A0F1A] p-6 text-center text-white"
        >
          <p className="text-sm font-semibold text-[#F8FAFC]">
            {this.props.locale === 'en'
              ? 'Video stream could not be initialized.'
              : 'ভিডিও প্লেয়ার চালু করা যায়নি।'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
          >
            {this.props.locale === 'en' ? 'Retry Player' : 'পুনরায় চেষ্টা করুন'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Thumb({
  src,
  fallbackSrc,
  alt,
  vertical = false,
  lazyObserve = false,
}: {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  vertical?: boolean;
  lazyObserve?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(!lazyObserve);
  const [current, setCurrent] = useState(src || fallbackSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrent(src || fallbackSrc);
    setFailed(false);
  }, [src, fallbackSrc]);

  useEffect(() => {
    if (!lazyObserve || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [lazyObserve, inView]);

  const visible = inView && Boolean(current) && !failed;
  return (
    <div
      ref={containerRef}
      className={`relative ${vertical ? 'aspect-[9/16]' : 'aspect-video'} w-full overflow-hidden bg-gradient-to-br from-[#172033] via-[#111827] to-[#0A0F1A]`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={visible ? current : undefined}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={`h-full w-full object-cover ${visible ? 'opacity-100' : 'opacity-0'}`}
        onError={() => {
          if (fallbackSrc && current !== fallbackSrc) setCurrent(fallbackSrc);
          else setFailed(true);
        }}
      />
      {!visible && (
        <span className="absolute inset-0 grid place-items-center text-3xl text-white/75" aria-hidden>
          ▶
        </span>
      )}
    </div>
  );
}

function Player({ video, locale = 'bn', compact = false }: { video?: VideoItem; locale?: 'bn' | 'en'; compact?: boolean }) {
  const title = locale === 'en' ? video?.title_en || video?.title_bn : video?.title_bn || video?.title_en;
  const playLabel = locale === 'en' ? 'Play video' : 'ভিডিও চালান';
  const [playing, setPlaying] = useState(compact);
  const [muted, setMuted] = useState(compact);
  const [playbackSrc, setPlaybackSrc] = useState<string | undefined>(video?.video_url);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (playing) {
      void videoRef.current?.play().catch(() => {});
    }
  }, [playing, playbackSrc]);

  if (!video) {
    return <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-[#111827]" />;
  }

  const src = video.youtube_id
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtube_id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1${muted ? '&mute=1' : ''}`
    : video.embed_url || null;
  const hasDirectVideo = Boolean(video.video_url) && !src;
  const isVertical = !compact && (video.vertical ?? (hasDirectVideo && !video.youtube_id));
  const poster = video.thumbnail_url || youtubeHqThumbnail(video.youtube_id);
  const posterFallback = youtubeHqThumbnail(video.youtube_id);
  const frameClass = `relative w-full overflow-hidden rounded-xl border border-white/15 bg-black ${isVertical ? 'aspect-[9/16] max-w-[420px] mx-auto' : 'aspect-video'}`;

  if (!src && !hasDirectVideo) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-white/15">
        <Thumb src={poster} fallbackSrc={posterFallback} alt={title || (locale === 'en' ? 'Video' : 'ভিডিও')} />
      </div>
    );
  }

  if (!playing) {
    return (
      <div>
        <button
          type="button"
          onClick={() => {
            setPlaybackFailed(false);
            setPlaybackSrc(video.video_url);
            setPlaying(true);
          }}
          aria-label={title ? `${title} — ${playLabel}` : playLabel}
          className={`group block ${frameClass}`}
        >
          <Thumb src={poster} fallbackSrc={posterFallback} vertical={isVertical} alt={title || (locale === 'en' ? 'Video' : 'ভিডিও')} />
          <span className="absolute inset-0 grid place-items-center bg-black/30 transition-colors group-hover:bg-black/45">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-black/80 text-white shadow-lg ring-2 ring-white/85 transition-transform group-hover:scale-105 group-hover:bg-[#7F1D1D]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
        </button>
        {playbackFailed && (
          <p role="status" className="mt-2 text-sm text-[#FCA5A5]">
            {locale === 'en'
              ? 'Playback failed. Try again after the connection recovers.'
              : 'ভিডিও চালানো যায়নি। সংযোগ ফিরে এলে আবার চেষ্টা করুন।'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={frameClass}>
      {hasDirectVideo ? (
        <video
          ref={videoRef}
          key={video.id || playbackSrc}
          src={playbackSrc || video.video_url}
          poster={poster || undefined}
          muted={muted}
          onError={() => {
            setPlaybackFailed(true);
            setPlaying(false);
          }}
          controls
          autoPlay
          playsInline
          preload="metadata"
          className="h-full w-full object-contain"
        />
      ) : (
        <iframe
          key={video.id || src}
          src={src || undefined}
          title={title || (locale === 'en' ? 'Video' : 'ভিডিও')}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          className="h-full w-full"
        />
      )}
      {compact && (
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-pressed={muted}
          aria-label={muted ? (locale === 'en' ? 'Unmute stream' : 'শব্দ চালু করুন') : (locale === 'en' ? 'Mute stream' : 'নিঃশব্দ করুন')}
          className="absolute bottom-2 left-2 z-20 rounded bg-black/80 px-2 py-1 text-[11px] font-bold text-white hover:bg-black"
        >
          {muted ? (locale === 'en' ? 'Unmute' : 'শব্দ') : (locale === 'en' ? 'Mute' : 'নিঃশব্দ')}
        </button>
      )}
    </div>
  );
}

/**
 * VideoHub — Broadcast Multimedia Hub with Floating Picture-in-Picture (PiP)
 * Live TV Player (tv_app stream compatible) + Vertical News Shorts Carousel with IntersectionObserver.
 */
export function VideoHub({ videos, locale = 'bn' }: { videos: VideoItem[]; locale?: 'bn' | 'en' }) {
  const videoTitle = (v: VideoItem) => (locale === 'en' ? v.title_en || v.title_bn : v.title_bn || v.title_en);
  const liveLabel = locale === 'en' ? 'Live' : 'লাইভ';
  const [freshVideos, setFreshVideos] = useState<VideoItem[]>(videos);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [liveVideo, setLiveVideo] = useState<VideoItem | null>(null);
  const [resolvedFallback, setResolvedFallback] = useState<VideoItem | null>(null);
  const [pipOpen, setPipOpen] = useState(false);
  const shortsRailRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const ordered = useMemo(() => {
    const list = [...freshVideos];
    list.sort((a, b) => Number(b?.is_live ?? false) - Number(a?.is_live ?? false));
    return list.slice(0, 8);
  }, [freshVideos]);

  const verticalShorts = useMemo(
    () =>
      freshVideos
        .filter((v) => Boolean(v.vertical) || (Boolean(v.duration_sec) && (v.duration_sec ?? 0) <= 75 && !v.youtube_id && !v.is_live))
        .slice(0, 8),
    [freshVideos],
  );

  useEffect(() => {
    setFreshVideos(videos);
  }, [videos]);

  useEffect(() => {
    if (!pipOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPipOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pipOpen]);

  useEffect(
    () =>
      startPolling(async (signal) => {
        const response = await fetch('/api/public/videos?limit=8', { cache: 'no-store', signal });
        if (!response.ok) return;
        const payload = (await response.json()) as { videos?: VideoItem[] };
        if (!signal.aborted && Array.isArray(payload.videos)) setFreshVideos(payload.videos);
      }, 60_000),
    [],
  );

  useEffect(
    () =>
      startPolling(async (signal) => {
        const result = await fetch('/api/youtube/live', { cache: 'no-store', signal });
        if (!result.ok) return;
        const payload = (await result.json()) as {
          isLive?: boolean;
          video?: VideoItem | null;
          fallback?: VideoItem | null;
        };
        if (signal.aborted) return;
        setLiveVideo(payload.isLive && payload.video ? payload.video : null);
        setResolvedFallback(payload.fallback ?? null);
      }, 120_000),
    [],
  );

  const playlist = useMemo(() => {
    const rows = liveVideo
      ? [liveVideo, ...ordered.filter((video) => video.youtube_id !== liveVideo.youtube_id)]
      : [...ordered];
    if (!rows.length && resolvedFallback) rows.push(resolvedFallback);
    return rows.slice(0, 5);
  }, [liveVideo, ordered, resolvedFallback]);

  const feature = selectedVideo(playlist, activeKey) ?? liveVideo ?? ordered[0] ?? resolvedFallback;
  const pipSource = liveVideo ?? feature;

  const scrollShortsBy = (deltaPx: number) => {
    shortsRailRef.current?.scrollBy({ left: deltaPx, behavior: 'smooth' });
  };

  if (!feature) {
    return (
      <section className="my-14 rounded-xl bg-[#0A0F1A] p-8 text-[#F8FAFC]" aria-live="polite">
        {locale === 'en' ? 'No videos are available right now.' : 'এই মুহূর্তে কোনো ভিডিও উপলভ্য নেই।'}
      </section>
    );
  }

  return (
    <>
      <section
        ref={sectionRef}
        id="live"
        aria-labelledby="videohub-heading"
        className="my-14 overflow-hidden rounded-xl border border-white/15 bg-[#0A0F1A] p-5 text-[#F8FAFC] md:p-8"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
          <div>
            <h2 id="videohub-heading" className="font-serifbn text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
              {locale === 'en' ? 'Banglar Voice Live & Multimedia' : 'বাংলার ভয়েস লাইভ ও মাল্টিমিডিয়া'}
            </h2>
            <p className="mt-0.5 text-xs text-[#CBD5E1]">
              {locale === 'en'
                ? 'Broadcast feed synced with Studio & TV apps'
                : 'স্টুডিও ও টিভি অ্যাপের সাথে সরাসরি সংযুক্ত সম্প্রচার'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {pipSource && (
              <button
                type="button"
                aria-pressed={pipOpen}
                onClick={() => setPipOpen((v) => !v)}
                className="rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#F8FAFC] hover:bg-white/20 whitespace-nowrap"
              >
                {pipOpen
                  ? locale === 'en'
                    ? 'Close PiP'
                    : 'মিনি প্লেয়ার বন্ধ'
                  : locale === 'en'
                    ? 'Float Live TV (PiP)'
                    : 'ভাসমান লাইভ টিভি (PiP)'}
              </button>
            )}
            <span className="bg-[#7F1D1D] px-3 py-1.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest text-white whitespace-nowrap">
              {locale === 'en' ? 'Live Hub' : 'লাইভ হাব'}
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <div className="relative">
              <PlayerErrorBoundary locale={locale}>
                <Player key={videoIdentity(feature)} video={feature} locale={locale} />
              </PlayerErrorBoundary>
              {feature?.is_live && (
                <span className="absolute left-3 top-3 z-10 rounded bg-[#7F1D1D] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white">
                  {liveLabel}
                </span>
              )}
            </div>
            <h3 className="mt-3 font-serifbn text-lg font-bold leading-[1.25] text-[#F8FAFC] md:text-xl">
              {videoTitle(feature) || (locale === 'en' ? 'Live broadcast' : 'লাইভ সম্প্রচার')}
            </h3>
            {locale === 'bn' && feature?.title_en && (
              <p className="mt-1 text-xs uppercase tracking-widest text-[#CBD5E1]">{feature.title_en}</p>
            )}
          </div>

          <div className="flex flex-col gap-2 lg:col-span-2">
            {playlist.map((v) => {
              const isActive = videoIdentity(feature) === videoIdentity(v);
              return (
                <button
                  key={videoIdentity(v)}
                  type="button"
                  onClick={() => setActiveKey(videoIdentity(v))}
                  aria-pressed={isActive}
                  className={`flex gap-3 rounded-lg p-2 text-left transition-colors ${
                    isActive ? 'bg-white/15 ring-1 ring-[#FDE047]/60' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="w-28 shrink-0 overflow-hidden rounded-md">
                    <Thumb
                      key={videoIdentity(v)}
                      src={v.thumbnail_url}
                      fallbackSrc={youtubeHqThumbnail(v.youtube_id)}
                      alt={videoTitle(v) || ''}
                    />
                  </div>
                  <div className="min-w-0">
                    {v.is_live && (
                      <span className="mb-1 inline-block rounded bg-[#7F1D1D] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-white">
                        {liveLabel}
                      </span>
                    )}
                    <h4 className="line-clamp-2 text-sm font-semibold leading-snug text-[#F8FAFC]">
                      {videoTitle(v)}
                    </h4>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vertical News Shorts (9:16 Carousel with Snap Physics & IntersectionObserver Lazy-Load) */}
        {verticalShorts.length > 0 && (
          <div className="mt-8 border-t border-white/15 pt-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="font-serifbn text-base font-bold text-[#F8FAFC]">
                  {locale === 'en' ? 'Vertical News Shorts (9:16)' : 'সংবাদ শর্টস (৯:১৬)'}
                </h3>
                <span className="text-xs text-[#CBD5E1] tabular-nums">
                  {verticalShorts.length} {locale === 'en' ? 'clips' : 'ক্লিপ'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollShortsBy(-240)}
                  aria-label={locale === 'en' ? 'Scroll shorts left' : 'আগের শর্টস'}
                  className="rounded border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-[#F8FAFC] hover:bg-white/20"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => scrollShortsBy(240)}
                  aria-label={locale === 'en' ? 'Scroll shorts right' : 'পরের শর্টস'}
                  className="rounded border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-[#F8FAFC] hover:bg-white/20"
                >
                  →
                </button>
              </div>
            </div>
            <div
              ref={shortsRailRef}
              tabIndex={0}
              aria-label={locale === 'en' ? 'Vertical News Shorts Carousel' : 'সংবাদ শর্টস ক্যারোসেল'}
              className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
            >
              {verticalShorts.map((shortItem) => (
                <button
                  key={`short-${videoIdentity(shortItem)}`}
                  type="button"
                  onClick={() => setActiveKey(videoIdentity(shortItem))}
                  className="group w-36 shrink-0 snap-start overflow-hidden rounded-lg border border-white/15 bg-white/[0.04] text-left transition-colors hover:border-[#FDE047]"
                >
                  <Thumb
                    src={(shortItem.thumbnail_url || "").trim().replace(/^http:\/\//i, "https://") || youtubeHqThumbnail(shortItem.youtube_id)}
                    fallbackSrc={youtubeHqThumbnail(shortItem.youtube_id)}
                    alt={videoTitle(shortItem) || ''}
                    vertical
                    lazyObserve
                  />
                  <div className="p-2">
                    <p className="line-clamp-2 text-xs font-semibold text-[#F8FAFC] group-hover:text-[#FDE047]">
                      {videoTitle(shortItem)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Floating Picture-in-Picture (PiP) Live TV Dock — WCAG AAA + Keyboard Escape */}
      {pipOpen && pipSource && (
        <aside
          role="region"
          aria-label={locale === 'en' ? 'Floating Live TV Player' : 'ভাসমান লাইভ টিভি প্লেয়ার'}
          className="fixed bottom-24 right-4 z-50 w-72 sm:w-80 overflow-hidden rounded-xl border border-white/20 bg-[#0A0F1A] text-[#F8FAFC] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-[#111827] px-3 py-2 text-xs">
            <span className="font-bold text-[#FDE047] truncate">
              {liveLabel} · {videoTitle(pipSource) || 'Banglar Voice TV'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveKey(videoIdentity(pipSource));
                  setPipOpen(false);
                  sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                aria-label={locale === 'en' ? 'Expand to main player' : 'বড় স্ক্রিনে দেখুন'}
                className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#CBD5E1] hover:bg-white/15 hover:text-white"
              >
                ⤢
              </button>
              <button
                type="button"
                onClick={() => setPipOpen(false)}
                aria-keyshortcuts="Escape"
                className="rounded px-1.5 py-0.5 text-[#CBD5E1] hover:bg-white/15 hover:text-white"
                aria-label={locale === 'en' ? 'Close floating player' : 'বন্ধ করুন'}
              >
                ✕
              </button>
            </div>
          </div>
          <div className="p-2">
            <PlayerErrorBoundary locale={locale}>
              <Player video={pipSource} locale={locale} compact />
            </PlayerErrorBoundary>
          </div>
        </aside>
      )}
    </>
  );
}

export function ArticleVideoPlayer({ video }: { video: VideoItem }) {
  return (
    <section className="my-8 rounded-xl bg-[#0A0F1A] p-4 text-[#F8FAFC] md:p-6">
      <h2 className="mb-3 font-serifbn text-xl font-extrabold">এই সংবাদের ভিডিও</h2>
      <PlayerErrorBoundary locale="bn">
        <Player video={video} />
      </PlayerErrorBoundary>
    </section>
  );
}
