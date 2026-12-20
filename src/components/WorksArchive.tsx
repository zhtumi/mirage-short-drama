import { useState } from 'react';
import { ArrowUpRight, CalendarDays, CheckCircle2, Film, KeyRound, Play, Sparkles } from 'lucide-react';
import type { ArchiveWork, Lang } from '../types/site';
import { TIER_META, getTierBadgeStyle } from '../lib/tiers';

interface WorksArchiveProps {
  works: ArchiveWork[];
  lang: Lang;
  onSelectWork: (work: ArchiveWork) => void;
}

const VOLUME_FILTERS = [
  { id: 'all', zh: '全部月卷', en: 'All Volumes', ja: '全巻' },
  { id: 'monthly-window', zh: '当月热更', en: 'Active Month', ja: '今月の新作' },
  { id: 'early-vault', zh: '超前存稿', en: 'Early Vault', ja: '先行公開' },
  { id: 'archive-pack', zh: '往期月卷 & 典藏', en: 'Past Archives', ja: '過去アーカイブ' },
  { id: 'free-pilot', zh: '免费试看', en: 'Free Pilot', ja: '無料お試し' },
] as const;

export function WorksArchive({ works, lang, onSelectWork }: WorksArchiveProps) {
  const [activeFilter, setActiveFilter] = useState<(typeof VOLUME_FILTERS)[number]['id']>('all');
  const isEn = lang === 'en';
  const isJa = lang === 'ja';

  const filtered =
    activeFilter === 'all'
      ? works
      : activeFilter === 'archive-pack'
        ? works.filter((w) => w.accessMode === 'archive-pack' || w.volumeId === 's1-classic')
        : works.filter((w) => w.accessMode === activeFilter);

  return (
    <section id="works" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono-archive text-xs tracking-[0.22em] text-[var(--accent)] uppercase">
              02 · MONTHLY VOLUMES & ARCHIVE VAULT
            </div>
            <h2 className="mt-2.5 font-serif-editorial text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              {isJa
                ? '月別アーカイブ · 9:16 縦型AIショートドラマ劇場'
                : isEn
                  ? 'Monthly 9:16 AI Short Drama Volumes'
                  : '按月归档 · 9:16 竖屏脑洞放映室'}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {isJa
                ? '月4本のボリューム単位で管理。今月の新作は月額プランがお得、見逃した過去回や好きな作品は「4回セレクト券（無期限）」でいつでも永久解放できます。'
                : isEn
                  ? 'Organized by monthly 4-episode volumes. Subscribe live for the lowest price, or permanently unlock any favorite episode/volume via Flex 4-Ticket Passes.'
                  : '作品按「月度卷（每月 4 集）」清晰归档：当月订阅最划算，有事休刊绝不白扣费；错过的往期月卷支持会员半价补票或用随心放映券永久解锁。'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {VOLUME_FILTERS.map((f) => {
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
                  {isJa ? f.ja : isEn ? f.en : f.zh}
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
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-black/65 px-2.5 py-1 font-mono-archive text-[10px] text-[#f2ece1] backdrop-blur-md">
                      <CalendarDays className="h-2.5 w-2.5 text-[#ebb973]" />
                      <span>{work.volumeId ? work.volumeId.toUpperCase() : work.aspectRatio}</span>
                    </span>

                    <span
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-medium backdrop-blur-md"
                      style={
                        work.unlockedByVolume
                          ? {
                              backgroundColor: 'rgba(18, 30, 22, 0.85)',
                              color: '#9fd1ae',
                              borderColor: 'rgba(134, 184, 146, 0.45)',
                            }
                          : work.unlocked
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
                      {work.unlockedByVolume ? (
                        <CheckCircle2 className="h-2.5 w-2.5" />
                      ) : work.minTier === 'free' ? (
                        <Play className="h-2.5 w-2.5 fill-current" />
                      ) : work.unlocked ? (
                        <Sparkles className="h-2.5 w-2.5" />
                      ) : (
                        <KeyRound className="h-2.5 w-2.5 text-[#d9a45b]" />
                      )}
                      <span>
                        {work.unlockedByVolume
                          ? '已永久解锁'
                          : work.minTier === 'free'
                            ? '首集免费试看'
                            : work.unlocked
                              ? '当期会员畅看'
                              : work.accessMode === 'archive-pack'
                                ? '往期月卷 · 解锁卡'
                                : work.accessMode === 'early-vault'
                                  ? '大会员/出品抢先'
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
                      <span>
                        {work.unlockedByVolume
                          ? '永久绑号 · 随时回看'
                          : work.accessMode === 'archive-pack' && work.archivePriceCny
                            ? `原价 ¥${work.archivePriceCny} · 会员 ¥${work.memberArchivePriceCny ?? Math.round(work.archivePriceCny / 2)}`
                            : work.unlocked
                              ? '进入选集放映'
                              : work.accessMode === 'early-vault'
                                ? '¥68提前2集 · ¥98看4集'
                                : '当月 ¥30 畅看最划算'}
                      </span>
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
