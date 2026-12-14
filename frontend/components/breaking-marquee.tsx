'use client';

import { useEffect, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { resolveBreakingTicker, FALLBACK_TICKER_TEXT } from '@/lib/breaking-ticker';
import { t, type Locale } from '@/lib/i18n';

export function BreakingMarquee({ locale = 'bn' as Locale }: { locale?: Locale }) {
  const [texts, setTexts] = useState<string[]>([FALLBACK_TICKER_TEXT[locale]]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    try {
      setPaused(window.localStorage.getItem('bv_ticker_paused') === '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const togglePaused = () => {
    setPaused((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('bv_ticker_paused', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setTexts([FALLBACK_TICKER_TEXT[locale]]);
      return;
    }

    const sb = createBrowserClient(url, key);
    let disposed = false;

    const load = async () => {
      try {
        const nowIso = new Date().toISOString();
        const priorityRes = await sb
          .from('breaking_tickers')
          .select('text_bn, text_en')
          .eq('is_active', true)
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
          .order('priority', { ascending: true })
          .order('updated_at', { ascending: false })
          .limit(5);
        if (!priorityRes.error && priorityRes.data && priorityRes.data.length > 0) {
          const items = priorityRes.data
            .map((r) => (locale === 'en' ? r.text_en || r.text_bn : r.text_bn || r.text_en) || '')
            .map((s) => s.trim())
            .filter(Boolean);
          if (items.length > 0 && !disposed) {
            setTexts(items);
            return;
          }
        }
      } catch {
        // Fallback smoothly to resolveBreakingTicker hierarchy
      }

      const result = await resolveBreakingTicker(
        {
          activeTicker: async () => {
            const { data, error } = await sb
              .from('breaking_ticker')
              .select('text_bn')
              .eq('id', 1)
              .eq('is_active', true);
            return { data, error };
          },
          breakingArticles: async () => {
            const { data, error } = await sb
              .from('articles')
              .select('title_bn, title_en')
              .eq('status', 'published')
              .eq('is_breaking', true)
              .gte('published_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
              .order('published_at', { ascending: false })
              .limit(5);
            return { data, error };
          },
          recentArticles: async () => {
            const { data, error } = await sb
              .from('articles')
              .select('title_bn, title_en')
              .eq('status', 'published')
              .gte('published_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
              .order('published_at', { ascending: false })
              .limit(5);
            return { data, error };
          },
        },
        locale,
      );
      if (!disposed) setTexts(result);
    };

    void load();
    const poll = setInterval(load, 60000);
    const channel = sb
      .channel('breaking_ticker_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'breaking_ticker' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'breaking_tickers' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'articles' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'editorial_articles' }, load)
      .subscribe();

    return () => {
      disposed = true;
      clearInterval(poll);
      void sb.removeChannel(channel);
    };
  }, [locale]);

  const loopTexts = texts.length > 0 ? texts : [FALLBACK_TICKER_TEXT[locale]];

  /* WCAG AAA: #FFFFFF text on #7F1D1D track (9.8:1) and #5C1111 badge (12.6:1) */
  return (
    <div className="relative flex h-9 items-center overflow-hidden border-b border-white/15 bg-[#7F1D1D] text-white">
      <div className="z-20 flex h-full shrink-0 items-center bg-[#5C1111] px-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white">
        {t(locale, 'breaking_badge')}
      </div>

      <div
        className="group relative flex-1 overflow-hidden h-full"
        aria-live="polite"
        aria-label={t(locale, 'marquee_aria')}
      >
        <p className="sr-only">{loopTexts.join(' • ')}</p>
        <div className="absolute inset-0 flex items-center">
          <div
            className="marquee-track flex items-center whitespace-nowrap will-change-transform animate-[marquee_30s_linear_infinite]"
            style={{ animationPlayState: paused ? 'paused' : 'running' }}
          >
            {[0, 1].map((copy) => (
              <span
                key={copy}
                className="flex items-center whitespace-nowrap text-xs sm:text-sm font-medium text-white"
                aria-hidden
              >
                {loopTexts.map((text, index) => (
                  <span key={`${copy}-${index}`} className="flex items-center">
                    {text}
                    <span className="mx-6 text-white/75">/</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-pressed={paused}
        aria-label={paused ? 'চালু করুন' : 'থামান'}
        onClick={togglePaused}
        className="z-20 flex h-full shrink-0 items-center bg-[#111110] px-3 text-xs font-bold text-white hover:bg-black transition-colors"
      >
        {paused ? '▶' : '❚❚'}
      </button>
    </div>
  );
}
