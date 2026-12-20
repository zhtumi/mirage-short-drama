import { useState } from 'react';
import { ArrowUpRight, Film, KeyRound, Play, Sparkles } from 'lucide-react';
import type { ArchiveWork, Lang } from '../types/site';
import { TIER_META, getTierBadgeStyle } from '../lib/tiers';

interface WorksArchiveProps {
  works: ArchiveWork[];
  lang: Lang;
  onSelectWork: (work: ArchiveWork) => void;
}

const SERIES_FILTERS = [
  { id: 'all', zh: '全部系列', en: 'All Series' },
  { id: 'possession', zh: '附身 APP 连载', en: 'Possession App' },
  { id: 'disguise', zh: '变身相机', en: 'Morph Camera' },
  { id: 'hypnosis', zh: '现实改变与邪记', en: 'Reality Note' },
  { id: 'pipeline', zh: '未公开与幕后', en: 'Outtakes' },
] as const;

export function WorksArchive({ works, lang, onSelectWork }: WorksArchiveProps) {
  const [activeFilter, setActiveFilter] = useState<(typeof SERIES_FILTERS)[number]['id']>('all');
  const isEn = lang === 'en';

  const filtered =
    activeFilter === 'all' ? works : works.filter((w) => w.series === activeFilter);

  return (
    <section id="works" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono-archive text-xs tracking-[0.22em] text-[var(--accent)] uppercase">
              02 · 9:16 VERTICAL SHORT DRAMA ARCHIVE
            </div>
            <h2 className="mt-2.5 font-serif-editorial text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              {isEn ? 'Original AI Vertical Short Dramas' : '9:16 竖屏脑洞短剧放映室'}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {isEn
                ? '100% original SFW vertical AI short dramas (4 new episodes/mo). Public clips stream on social feeds; members unlock full masters and early-access vault episodes.'
                : '全站 100% 原创成年 SFW 竖屏爽剧，固定每月稳定更新 4 集（每周 1 集）。公域看精剪试映、站内免费试看首集；会员一键解锁全集完整版与存稿抢先看。'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SERIES_FILTERS.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilter(f.id)}
                  className="rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                  style={
                    active
                      ? {
                          borderColor: 'var(--accent-border)',
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }
                      : {
                          borderColor: 'var(--border)',
                          backgroundColor: 'transparent',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  {isEn ? f.en : f.zh}
                </button>
              );
            })}
          </div>
        </div>

        {/* 9:16 Poster-Inspired Editorial Grid */}
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((work) => {
            const tierMeta = TIER_META[work.minTier];

            return (
              <article
                key={work.id}
                onClick={() => onSelectWork(work)}
                className="editorial-card group flex cursor-pointer flex-col overflow-hidden rounded-3xl"
              >
                {/* Vertical Poster Frame */}
                <div className="relative aspect-[3/4] overflow-hidden">
                  <img
                    src={work.cover}
                    alt={work.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/25" />

                  {/* Top markers */}
                  <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-1.5">
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-black/65 px-2.5 py-1 font-mono-archive text-[10px] text-[#f2ece1] backdrop-blur-md">
                      {work.aspectRatio}
                    </span>

                    <span
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-medium backdrop-blur-md"
                      style={
                        work.unlocked
                          ? {
                              backgroundColor: 'rgba(18, 16, 14, 0.78)',
                              color: work.minTier === 'free' ? '#9fd1ae' : '#ebb973',
                              borderColor: 'rgba(242, 236, 225, 0.22)',
                            }
                          : {
                              backgroundColor: 'rgba(18, 16, 14, 0.82)',
                              color: '#e5ddd0',
                              borderColor: 'rgba(217, 164, 91, 0.45)',
                            }
                      }
                    >
                      {work.minTier === 'free' ? (
                        <Play className="h-2.5 w-2.5 fill-current" />
                      ) : work.unlocked ? (
                        <Sparkles className="h-2.5 w-2.5" />
                      ) : (
                        <KeyRound className="h-2.5 w-2.5 text-[#d9a45b]" />
                      )}
                      <span>
                        {work.minTier === 'free'
                          ? '公开可看'
                          : work.unlocked
                            ? `${tierMeta.name}已解锁`
                            : `${tierMeta.name}完整版`}
                      </span>
                    </span>
                  </div>

                  {/* Bottom poster title overlay */}
                  <div className="absolute inset-x-3.5 bottom-3.5">
                    <div className="font-mono-archive text-[10px] text-[#ebb973]">
                      {work.code} · {work.duration}
                    </div>
                    <h3 className="mt-1 font-serif-editorial text-lg leading-snug font-semibold text-[#f7f2e8] transition-colors group-hover:text-[#ebb973]">
                      {work.title}
                    </h3>
                  </div>
                </div>

                {/* Concise Card Body */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-[var(--text-muted)]">
                        {work.seriesLabel}
                      </span>
                      <span
                        className="shrink-0 rounded-full border px-2 py-0.5 text-[10px]"
                        style={getTierBadgeStyle(work.minTier)}
                      >
                        {tierMeta.shortBadge}
                      </span>
                    </div>
                    <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {work.summary}
                    </p>
                  </div>

                  <div
                    className="mt-4 flex items-center justify-between border-t pt-3 text-[11px]"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                      <Film className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>{work.unlocked ? '进入选集放映' : '预览与解锁'}</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
