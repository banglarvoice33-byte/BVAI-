'use client';

import { useEffect, useRef, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { t, type Locale } from '@/lib/i18n';

export type LiveEntry = {
  id?: string;
  headline_bn?: string;
  headline_en?: string;
  body_bn?: string;
  body_en?: string;
  metric_label?: string;
  metric_value?: string;
  is_key_event?: boolean;
  author?: string;
  author_name?: string;
  created_at?: string;
  published_at?: string;
};

type ConnectionState = 'live' | 'reconnecting' | 'offline' | 'static';

function timeLabel(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(locale === 'en' ? 'en-US' : 'bn-BD', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * LiveBlog — Reuters-style live data & real-time event timeline.
 * Includes connection-state awareness, exponential backoff reconnect, and strict unmount cleanup.
 */
export function LiveBlog({ entries, locale = 'bn' as Locale }: { entries: LiveEntry[]; locale?: Locale }) {
  const [liveEntries, setLiveEntries] = useState<LiveEntry[]>(entries || []);
  const [connectionState, setConnectionState] = useState<ConnectionState>('static');
  const backoffAttemptRef = useRef(0);

  useEffect(() => {
    setLiveEntries(entries || []);
  }, [entries]);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setConnectionState('static');
      return;
    }

    const sb = createBrowserClient(url, key);
    let disposed = false;
    let activeChannel: ReturnType<typeof sb.channel> | null = null;
    let reconnectTimer: number | null = null;
    let fetchController: AbortController | null = null;

    const clearReconnectTimer = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const refresh = async () => {
      if (disposed) return;
      fetchController?.abort();
      fetchController = new AbortController();
      try {
        const { data, error } = await sb
          .from('live_blog_entries')
          .select(
            'id, headline_bn, headline_en, body_bn, body_en, metric_label, metric_value, is_key_event, author_name, published_at, created_at',
          )
          .eq('status', 'published')
          .order('published_at', { ascending: false })
          .limit(20);
        if (!error && data && data.length > 0 && !disposed) {
          setLiveEntries(data as LiveEntry[]);
        }
      } catch {
        // Keep initial SSR entries if migration is pending or request aborted
      }
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      clearReconnectTimer();
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnectionState('offline');
        return;
      }
      setConnectionState('reconnecting');
      const attempt = Math.min(backoffAttemptRef.current, 5);
      const baseMs = Math.min(30_000, 1000 * Math.pow(2, attempt));
      const jitterMs = Math.floor(baseMs * 0.2 * (Math.random() - 0.5));
      backoffAttemptRef.current = attempt + 1;
      reconnectTimer = window.setTimeout(() => {
        if (!disposed) {
          subscribeChannel();
        }
      }, baseMs + jitterMs);
    };

    const subscribeChannel = () => {
      if (disposed) return;
      if (activeChannel) {
        void sb.removeChannel(activeChannel);
        activeChannel = null;
      }
      const ch = sb
        .channel(`live_blog_realtime_${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'live_blog_entries' }, refresh)
        .subscribe((status) => {
          if (disposed) return;
          if (status === 'SUBSCRIBED') {
            backoffAttemptRef.current = 0;
            setConnectionState('live');
            void refresh();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            scheduleReconnect();
          }
        });
      activeChannel = ch;
    };

    const handleOnline = () => {
      if (disposed) return;
      backoffAttemptRef.current = 0;
      setConnectionState('reconnecting');
      void refresh();
      subscribeChannel();
    };

    const handleOffline = () => {
      if (disposed) return;
      clearReconnectTimer();
      setConnectionState('offline');
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setConnectionState('offline');
    } else {
      void refresh();
      subscribeChannel();
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      disposed = true;
      clearReconnectTimer();
      fetchController?.abort();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (activeChannel) {
        void sb.removeChannel(activeChannel);
      }
    };
  }, []);

  if (!liveEntries || liveEntries.length === 0) return null;

  const metricCards = liveEntries.filter((e) => e.metric_label && e.metric_value).slice(0, 4);

  const statusText =
    connectionState === 'offline'
      ? locale === 'en'
        ? 'Offline · Showing cached timeline'
        : 'অফলাইন · সংরক্ষিত আপডেট প্রদর্শিত'
      : connectionState === 'reconnecting'
        ? locale === 'en'
          ? 'Reconnecting live stream…'
          : 'লাইভ সংযোগ পুনরায় স্থাপন হচ্ছে…'
        : locale === 'en'
          ? 'Live Desk Feed'
          : 'সরাসরি ডেস্ক আপডেট';

  return (
    <section
      aria-labelledby="liveblog-heading"
      aria-label={t(locale, 'liveblog_aria')}
      aria-live="polite"
      className="my-14 overflow-hidden rounded-xl border border-border bg-white shadow-sm dark:border-white/15 dark:bg-[#111827]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#7F1D1D] px-5 py-3 text-white dark:border-white/15">
        <h2 id="liveblog-heading" className="font-serifbn text-lg font-extrabold tracking-tight text-white">
          {t(locale, 'liveblog_heading')}
        </h2>
        <span
          role="status"
          data-connection-state={connectionState}
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white"
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              connectionState === 'offline'
                ? 'bg-[#FCA5A5]'
                : connectionState === 'reconnecting'
                  ? 'bg-[#FDE047] animate-pulse'
                  : 'bg-[#86EFAC]'
            }`}
          />
          {statusText}
        </span>
      </div>

      {connectionState !== 'live' && connectionState !== 'static' && (
        <div
          role="status"
          className="border-b border-border bg-[#F3EFE6] px-5 py-2 text-xs font-semibold text-[#5C410A] dark:border-white/15 dark:bg-[#0A0F1A] dark:text-[#FDE047]"
        >
          {connectionState === 'offline'
            ? locale === 'en'
              ? 'Network connection lost. Timeline will resume automatically when back online.'
              : 'ইন্টারনেট সংযোগ বিচ্ছিন্ন। সংযোগ ফিরলেই সরাসরি আপডেট স্বয়ংক্রিয়ভাবে চালু হবে।'
            : locale === 'en'
              ? 'Temporary stream interruption detected. Retrying with backoff…'
              : 'লাইভ চ্যানেলে সাময়িক বিঘ্ন ঘটেছে। স্বয়ংক্রিয়ভাবে পুনরায় যুক্ত হচ্ছে…'}
        </div>
      )}

      {metricCards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-border bg-[#FAF8F4] dark:border-white/15 dark:bg-[#0A0F1A]">
          {metricCards.map((m, idx) => (
            <div key={m.id ?? `metric-${idx}`} className="px-4 py-3 border-r last:border-r-0 border-border/80 dark:border-white/15">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#3F3F3D] dark:text-[#CBD5E1]">
                {m.metric_label}
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#111110] dark:text-[#F8FAFC]">
                {m.metric_value}
              </div>
            </div>
          ))}
        </div>
      )}

      <ol className="max-h-[560px] space-y-0 overflow-y-auto p-5">
        {liveEntries.map((e, i) => {
          const ts = e.published_at || e.created_at;
          const headline = locale === 'en' ? e.headline_en || e.headline_bn : e.headline_bn || e.headline_en;
          return (
            <li key={e.id ?? `${ts}-${i}`} className="relative flex gap-4 pb-6 last:pb-0">
              <div className="flex flex-col items-center">
                <span
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 ${
                    e.is_key_event
                      ? 'border-[#7F1D1D] bg-[#7F1D1D] dark:border-[#FCA5A5] dark:bg-[#FCA5A5]'
                      : 'border-[#7F1D1D] bg-white dark:border-[#FCA5A5] dark:bg-[#0A0F1A]'
                  }`}
                />
                {i < liveEntries.length - 1 && (
                  <span className="w-px flex-1 bg-border dark:bg-white/15" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <time className="font-bold tabular-nums text-[#7F1D1D] dark:text-[#FCA5A5]">
                    {timeLabel(ts, locale)}
                  </time>
                  {e.is_key_event && (
                    <span className="font-bold uppercase tracking-wider text-[#5C410A] dark:text-[#FDE047]">
                      · {locale === 'en' ? 'Key Event' : 'মূল ঘটনা'}
                    </span>
                  )}
                </div>
                {headline && (
                  <h3 className="font-serifbn mt-1 text-base font-bold text-[#111110] dark:text-[#F8FAFC]">
                    {headline}
                  </h3>
                )}
                <p className="font-bodybn mt-1 text-sm text-[#3F3F3D] dark:text-[#CBD5E1]">
                  {locale === 'en' ? e.body_en ?? e.body_bn : e.body_bn}
                </p>
                {(e.author_name || e.author) && (
                  <span className="mt-1 inline-block text-[11px] font-semibold text-[#3F3F3D] dark:text-[#CBD5E1]">
                    — {e.author_name || e.author}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
