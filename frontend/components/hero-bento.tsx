'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { t, translateCategory, type Locale } from '@/lib/i18n';

export type Article = {
  source_url?: string | null;
  id?: string;
  slug?: string;
  title: string;
  summary?: string;
  category?: string;
  image_url?: string;
  image_alt_bn?: string;
  image_credit?: string;
  image_is_representational?: boolean;
  published_at?: string;
  author?: string;
  source_name?: string;
  read_time?: number;
  origin?: string;
  editorial_tier?: 'lead' | 'secondary' | 'opinion' | 'analysis' | 'brief';
  is_live_developing?: boolean;
};

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function fmtNum(n: number | string, locale: Locale): string {
  const s = String(n);
  return locale === 'en' ? s : s.replace(/[0-9]/g, (d) => BN_DIGITS[+d]);
}

function timeAgo(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diff / 60000));
  if (mins < 60) return `${fmtNum(mins, locale)} ${t(locale, 'time_ago_minutes')}`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${fmtNum(hrs, locale)} ${t(locale, 'time_ago_hours')}`;
  return `${fmtNum(Math.floor(hrs / 24), locale)} ${t(locale, 'time_ago_days')}`;
}

function ClientTimeAgo({ iso, locale, className }: { iso?: string; locale: Locale; className?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !iso) {
    return (
      <span className={`inline-block min-w-[3.5rem] ${className ?? ''}`} aria-hidden>
        ···
      </span>
    );
  }
  return <span className={`inline-block min-w-[3.5rem] ${className ?? ''}`}>{timeAgo(iso, locale)}</span>;
}

function ZeroClsImg({
  src,
  alt,
  className,
  overlay = false,
  priority = false,
}: {
  src?: string;
  alt: string;
  className?: string;
  overlay?: boolean;
  priority?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#EDE8DF] via-[#F7F4EE] to-[#E2DDD5] dark:from-[#111827] dark:via-[#172033] dark:to-[#0A0F1A] ${className ?? 'aspect-[16/9] w-full'}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src || undefined}
        alt={alt}
        width={1600}
        height={900}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={`img-zoom relative z-10 h-full w-full object-cover ${src ? 'opacity-100' : 'opacity-0'}`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      {!src && (
        <span
          aria-hidden
          className="absolute inset-0 z-0 grid select-none place-items-center font-serifbn text-4xl font-extrabold text-[#111110]/20 dark:text-[#F8FAFC]/15"
        >
          {(alt || 'বাংলার ভয়েস').slice(0, 1)}
        </span>
      )}
      {overlay && <div className="card-image-overlay z-20" />}
    </div>
  );
}

/** Lead broadsheet story — 60% visual weight, WCAG AAA contrast & zero-pill editorial metadata */
export function LeadCard({ article, href, locale }: { article: Article; href: string; locale: Locale }) {
  return (
    <a href={href} className="card-premium group relative flex h-full flex-col">
      <ZeroClsImg
        src={article.image_url}
        alt={article.image_alt_bn || article.title}
        className="aspect-[16/10] w-full sm:aspect-[16/9]"
        overlay
        priority
      />
      <div className="relative z-10 flex flex-1 flex-col p-5 sm:p-7">
        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.12em]">
          <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">
            {translateCategory(locale, article.category || 'সর্বশেষ')}
          </span>
          {article.is_live_developing && (
            <>
              <span aria-hidden="true" className="text-[#3F3F3D] dark:text-[#CBD5E1]">·</span>
              <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">
                {locale === 'en' ? 'Developing' : 'চলমান আপডেট'}
              </span>
            </>
          )}
          {article.origin === 'original' && (
            <>
              <span aria-hidden="true" className="text-[#3F3F3D] dark:text-[#CBD5E1]">·</span>
              <span className="text-[#065F46] dark:text-[#6EE7B7]">
                {locale === 'bn' ? 'মূল প্রতিবেদন' : 'Original'}
              </span>
            </>
          )}
        </div>

        <h3 className="headline-fluid font-serifbn font-extrabold tracking-tight text-[#111110] transition-colors group-hover:text-[#7F1D1D] dark:text-[#F8FAFC] dark:group-hover:text-[#FDE047]">
          {article.title}
        </h3>

        {article.summary && (
          <p className="font-bodybn mt-3 line-clamp-3 text-[0.98rem] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {article.summary}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/80 pt-4 text-xs text-[#3F3F3D] dark:border-white/15 dark:text-[#CBD5E1]">
          <span className="font-semibold text-[#111110] dark:text-[#F8FAFC]">
            {article.source_name || article.author || t(locale, 'source_label')}
          </span>
          {article.read_time ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {fmtNum(article.read_time, locale)} {t(locale, 'min_read')}
              </span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <ClientTimeAgo iso={article.published_at} locale={locale} />
        </div>

        {article.image_is_representational && (
          <p className="pt-1.5 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {t(locale, 'representative_image')}
          </p>
        )}
        {article.image_credit && (
          <p className="pt-1 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {t(locale, 'image_credit')}: {article.image_credit}
          </p>
        )}
      </div>
    </a>
  );
}

/** Secondary editorial featurette card */
export function ArticleCard({ article, href, locale }: { article: Article; href: string; locale: Locale }) {
  return (
    <a href={href} className="card-premium group flex h-full flex-col">
      <ZeroClsImg
        src={article.image_url}
        alt={article.image_alt_bn || article.title}
        className="aspect-[16/9] w-full"
      />
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#7F1D1D] dark:text-[#FCA5A5]">
          {translateCategory(locale, article.category || 'সর্বশেষ')}
        </div>
        <h3 className="font-serifbn text-[1.05rem] font-bold leading-[1.25] text-[#111110] transition-colors group-hover:text-[#7F1D1D] dark:text-[#F8FAFC] dark:group-hover:text-[#FDE047] sm:text-lg">
          {article.title}
        </h3>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
          <span className="font-semibold text-[#111110] dark:text-[#F8FAFC]">
            {article.source_name || article.author || t(locale, 'source_label')}
          </span>
          {article.read_time ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{fmtNum(article.read_time, locale)} {t(locale, 'min_short')}</span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <ClientTimeAgo iso={article.published_at} locale={locale} />
        </div>
        {article.image_is_representational && (
          <p className="pt-1.5 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {t(locale, 'representative_image')}
          </p>
        )}
      </div>
    </a>
  );
}

/** Compact ranked / analysis list item for side column */
export function TrendingItem({
  rank,
  article,
  href,
  locale,
}: {
  rank?: number;
  article: Article;
  href: string;
  locale: Locale;
}) {
  return (
    <a
      href={href}
      className="group flex items-start gap-3 border-b border-border/70 px-3 py-3 last:border-b-0 transition-colors hover:bg-[#F3EFE6]/70 dark:border-white/15 dark:hover:bg-white/5"
    >
      {rank !== undefined && (
        <span className="mt-0.5 font-serifbn text-lg font-extrabold leading-none tabular-nums text-[#3F3F3D] dark:text-[#FDE047]">
          {String(rank).padStart(2, '0')}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h4 className="font-serifbn line-clamp-2 text-[0.92rem] font-bold leading-[1.3] text-[#111110] transition-colors group-hover:text-[#7F1D1D] dark:text-[#F8FAFC] dark:group-hover:text-[#FDE047]">
          {article.title}
        </h4>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
          <span className="font-semibold text-[#111110] dark:text-[#F8FAFC]">
            {article.source_name || article.author || t(locale, 'source_label')}
          </span>
          <span aria-hidden="true">·</span>
          <ClientTimeAgo iso={article.published_at} locale={locale} />
        </div>
      </div>
    </a>
  );
}

export function HeroBentoGrid({ articles, locale }: { articles: Article[]; locale: Locale }) {
  const [tab, setTab] = useState<'latest' | 'trending' | 'opinion'>('latest');
  const lead = articles[0];
  const secondary = articles.slice(1, 3);
  const sortedByTime = [...articles].sort((a, b) => {
    const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
    const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
    return tb - ta;
  });

  const opinionItems = sortedByTime.filter(
    (a) =>
      a.editorial_tier === 'opinion' ||
      a.editorial_tier === 'analysis' ||
      /opinion|analysis|মতামত|বিশ্লেষণ/i.test(a.category || ''),
  );
  const railItems =
    tab === 'opinion'
      ? (opinionItems.length > 0 ? opinionItems : sortedByTime.slice(3, 8)).slice(0, 6)
      : tab === 'trending'
        ? sortedByTime.slice(3, 9)
        : sortedByTime.slice(1, 7);

  if (!lead) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-12 text-center dark:border-white/15 dark:bg-white/5">
        <p className="font-serifbn text-lg font-semibold text-[#3F3F3D] dark:text-[#CBD5E1]">
          {t(locale, 'no_published_stories')}
        </p>
        <p className="mt-2 text-sm text-[#3F3F3D] dark:text-[#CBD5E1]">
          {locale === 'bn' ? 'শীঘ্রই নতুন সংবাদ প্রকাশিত হবে' : 'New stories coming soon'}
        </p>
      </div>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-7">
      <div className="lg:col-span-7 animate-fade-up">
        <LeadCard
          article={lead}
          locale={locale}
          href={`/article/${lead.slug ?? lead.id ?? ''}`}
        />
      </div>

      <div className="flex flex-col gap-5 lg:col-span-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {secondary.map((a, idx) => (
            <div
              key={a.id ?? a.slug ?? a.title}
              className="animate-fade-up"
              style={{ animationDelay: `${(idx + 1) * 70}ms` }}
            >
              <ArticleCard
                locale={locale}
                article={a}
                href={`/article/${a.slug ?? a.id ?? ''}`}
              />
            </div>
          ))}
        </div>

        <div
          id="trending"
          className="scroll-mt-24 overflow-hidden rounded-xl border border-border bg-white shadow-card dark:border-white/15 dark:bg-[#111827]"
        >
          <div
            role="tablist"
            aria-label={t(locale, 'side_column')}
            className="flex gap-1 border-b border-border/80 bg-[#F3EFE6] p-1.5 dark:border-white/15 dark:bg-[#0A0F1A]"
          >
            {(
              [
                ['latest', t(locale, 'latest_tab')],
                ['trending', t(locale, 'trending_tab')],
                ['opinion', locale === 'en' ? 'Opinion' : 'মতামত'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  tab === key
                    ? 'bg-white text-[#111110] shadow-sm dark:bg-[#172033] dark:text-[#FDE047]'
                    : 'text-[#3F3F3D] hover:text-[#111110] dark:text-[#CBD5E1] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col">
            {railItems.map((a, i) => (
              <TrendingItem
                locale={locale}
                key={a.id ?? a.slug ?? a.title}
                rank={tab === 'trending' ? i + 1 : undefined}
                article={a}
                href={`/article/${a.slug ?? a.id ?? ''}`}
              />
            ))}
          </div>

          <div className="border-t border-border/80 px-4 py-3 text-center dark:border-white/15">
            <Link
              href="/#latest"
              className="text-sm font-bold text-[#7F1D1D] transition-colors hover:text-[#5C1111] dark:text-[#FDE047] dark:hover:text-white"
            >
              {locale === 'bn' ? 'আরও সংবাদ দেখুন →' : 'More stories →'}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
