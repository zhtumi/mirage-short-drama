import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Flame,
  Globe2,
  KeyRound,
  Pause,
  Play,
  Shield,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import type { ArchiveWork, CurrentUser, TierId } from '../types/site';
import { TIER_META, getTierBadgeStyle } from '../lib/tiers';

interface WorkScreeningModalProps {
  work: ArchiveWork | null;
  user: CurrentUser | null;
  onClose: () => void;
  onJoinTier: (tierId: Exclude<TierId, 'free'>) => void;
  onOpenRedeem: () => void;
  onUnlockWithTicket: (workId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function WorkScreeningModal({
  work,
  user,
  onClose,
  onJoinTier,
  onOpenRedeem,
  onUnlockWithTicket,
  onNotify,
}: WorkScreeningModalProps) {
  const [isScreening, setIsScreening] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [route, setRoute] = useState<'cnDirect' | 'globalCdn'>('cnDirect');
  const [usingTicket, setUsingTicket] = useState(false);

  if (!work) return null;

  const userTickets = Number(user?.tickets || 0);

  const tierMeta = TIER_META[work.minTier];
  const recommendedJoinTier: Exclude<TierId, 'free'> =
    work.minTier === 'free' ? 'companion' : work.minTier;

  const activeRouteLabel =
    route === 'cnDirect'
      ? work.streams?.cnDirect || '国内香港高速节点 · HLS 4K（免梯子直连）'
      : work.streams?.globalCdn || 'Global Cloudflare R2 Edge · HLS 4K';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border shadow-2xl"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Top Bar */}
        <div
          className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4 backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-card) 90%, transparent)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-archive text-xs text-[var(--accent)]">{work.code}</span>
            <span className="text-sm font-medium text-[var(--text)]">{work.title}</span>
            {work.unlockedByVolume ? (
              <span
                className="hidden items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] sm:inline-flex"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  color: 'var(--sage)',
                  borderColor: 'color-mix(in srgb, var(--sage) 40%, transparent)',
                }}
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>已凭月度解锁卡永久入库</span>
              </span>
            ) : (
              <span
                className="hidden rounded-full border px-2.5 py-0.5 text-[11px] sm:inline-flex"
                style={getTierBadgeStyle(work.minTier)}
              >
                {work.accessMode === 'archive-pack' ? '往期月卷 · 解锁卡' : tierMeta.accessLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Dual Route Switcher (CN Direct vs Global CDN) */}
            {work.unlocked && (
              <div
                className="flex items-center rounded-full border p-0.5 text-[11px]"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <button
                  type="button"
                  onClick={() => setRoute('cnDirect')}
                  className="rounded-full px-2.5 py-1 font-medium cursor-pointer"
                  style={
                    route === 'cnDirect'
                      ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                      : { color: 'var(--text-secondary)' }
                  }
                >
                  国内直连
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('globalCdn')}
                  className="rounded-full px-2.5 py-1 font-medium cursor-pointer"
                  style={
                    route === 'globalCdn'
                      ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                      : { color: 'var(--text-secondary)' }
                  }
                >
                  Global CDN
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
              aria-label="关闭窗口"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Screening Frame */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-black select-none">
          <img
            src={work.cover}
            alt={work.title}
            className={`h-full w-full object-cover transition-all duration-700 ${
              !work.unlocked
                ? 'scale-105 brightness-50 blur-[3px]'
                : isScreening
                  ? 'scale-[1.03] brightness-95'
                  : 'brightness-90'
            }`}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" />

          {/* Subtle Anti-Leak Member Watermark (only on unlocked playback for signed-in patrons) */}
          {work.unlocked && user?.memberNo && (
            <div
              className="pointer-events-none absolute top-4 right-4 rounded bg-black/25 px-2 py-0.5 font-mono-archive text-[10px] tracking-widest text-white/30"
              title="会员专属隐形防盗录编号水印"
            >
              MIRAGE PASS · {user.memberNo} · SIGNED STREAM
            </div>
          )}

          {work.unlocked ? (
            <>
              <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 font-mono-archive text-[10px] text-[#dfd7c9] backdrop-blur-md">
                <Globe2 className="h-3 w-3 text-[#d9a45b]" />
                <span>{activeRouteLabel}</span>
              </div>

              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsScreening((prev) => !prev);
                    onNotify(
                      isScreening
                        ? '已暂停放映预览'
                        : `已切换至 ${route === 'cnDirect' ? '国内直连高速流' : 'Global CDN'} 放映《${work.title}》`,
                    );
                  }}
                  className="group flex h-16 w-16 items-center justify-center rounded-full border border-[#ebb973]/60 bg-black/55 text-[#f2ece1] backdrop-blur-md transition-transform hover:scale-105 cursor-pointer"
                >
                  {isScreening ? (
                    <Pause className="h-6 w-6 text-[#ebb973]" />
                  ) : (
                    <Play className="ml-0.5 h-6 w-6 fill-current text-[#ebb973]" />
                  )}
                </button>
                <div className="mt-3 font-mono-archive text-xs tracking-wider text-[#f2ece1]/90">
                  {isScreening
                    ? `SCREENING · 章节 ${activeChapter + 1}/${work.highlights.length}`
                    : `点击进入直连放映预览 · ${work.duration} · ${work.aspectRatio}`}
                </div>
                {isScreening && (
                  <div className="mt-2 max-w-lg rounded-full bg-black/65 px-4 py-1.5 text-xs text-[#e5ddd0] backdrop-blur-md">
                    {work.highlights[activeChapter]}
                  </div>
                )}
              </div>

              <div className="absolute inset-x-5 bottom-4 flex items-center gap-3 font-mono-archive text-[11px] text-[#e5ddd0]">
                <span>{isScreening ? '02:14' : '00:00'}</span>
                <div className="flex flex-1 gap-1.5">
                  {work.highlights.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setActiveChapter(i);
                        setIsScreening(true);
                      }}
                      className="h-1.5 flex-1 rounded-full transition-colors cursor-pointer"
                      style={{
                        backgroundColor:
                          i <= activeChapter && isScreening
                            ? '#d9a45b'
                            : 'rgba(242, 236, 225, 0.28)',
                      }}
                      title={`切换章节 ${i + 1}`}
                    />
                  ))}
                </div>
                <span>{work.duration}</span>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d9a45b]/45 bg-black/65 px-3.5 py-1.5 text-xs text-[#ebb973] backdrop-blur-md">
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {work.accessMode === 'archive-pack'
                    ? `往期归档卷 · ${work.volumeLabel || work.volumeId}`
                    : `本卷面向「${tierMeta.name}」及以上会员开放`}
                </span>
              </div>
              <h4 className="mt-4 max-w-lg font-serif-editorial text-xl font-semibold text-[#f2ece1] sm:text-2xl">
                {work.accessMode === 'archive-pack'
                  ? `使用月度解锁卡 / 活动赠卡永久入库`
                  : work.accessMode === 'early-vault'
                    ? '超前存稿放映室 · 大会员提前看 2 集 / 出品人看 4 集'
                    : '当月订阅 ¥30 最划算 · 畅看本月 4 集完整正片'}
              </h4>
              <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[#d9d0c1] sm:text-sm">
                {work.accessMode === 'archive-pack'
                  ? `本卷已过当月热更期，支持凭 12 位月度解锁卡（或促销活动赠卡）永久绑定账号：非会员原价 ¥${work.archivePriceCny ?? 49}，在籍会员享半价 ¥${work.memberArchivePriceCny ?? 25}！`
                  : `当月追更订阅仅 ¥30（比往期单买更优惠），且无自动扣费；如手头已有本卷解锁卡或通行码，也可直接 1 秒激活。`}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {user && userTickets > 0 && (
                  <button
                    type="button"
                    disabled={usingTicket}
                    onClick={async () => {
                      setUsingTicket(true);
                      try {
                        await onUnlockWithTicket(work.id);
                      } finally {
                        setUsingTicket(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium transition-transform hover:scale-[1.02] cursor-pointer disabled:opacity-50 sm:text-sm"
                    style={{ backgroundColor: '#86b892', color: '#0f1711' }}
                  >
                    <Ticket className="h-4 w-4" />
                    <span>
                      {usingTicket
                        ? '正在核销放映券...'
                        : `消耗 1 张放映券 · 永久解锁（余 ${userTickets} 张）`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRedeem();
                  }}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium transition-transform hover:scale-[1.02] cursor-pointer sm:text-sm"
                  style={{ backgroundColor: '#d9a45b', color: '#14110e' }}
                >
                  <KeyRound className="h-4 w-4" />
                  <span>
                    {work.accessMode === 'archive-pack'
                      ? '核销次卡 / 月度解锁卡'
                      : '已有通行码 / 次卡去激活'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJoinTier(recommendedJoinTier);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-[#ebb973]/60 bg-black/55 px-5 py-2.5 text-xs font-medium text-[#f2ece1] backdrop-blur-md transition-colors hover:bg-black/80 cursor-pointer sm:text-sm"
                >
                  <Flame className="h-4 w-4 text-[#ebb973]" />
                  <span>
                    {work.accessMode === 'archive-pack'
                      ? '加入会员享半价 / 领次卡'
                      : `以「${tierMeta.name}」身份订阅`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Details Body */}
        <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-12">
          <div className="space-y-6 md:col-span-7">
            <div>
              <div className="font-mono-archive text-[11px] tracking-widest text-[var(--accent)] uppercase">
                DIRECTOR’S NOTE · 创作说明与边界
              </div>
              <p className="mt-2.5 text-sm leading-[1.9] text-[var(--text-secondary)]">
                {work.directorNote}
              </p>
            </div>

            <div>
              <div className="font-mono-archive text-[11px] tracking-widest text-[var(--text-muted)] uppercase">
                CHAPTERS & NOTES · 章节看点
              </div>
              <ul className="mt-3 space-y-2">
                {work.highlights.map((h, i) => (
                  <li
                    key={h}
                    onClick={() => {
                      if (work.unlocked) {
                        setActiveChapter(i);
                        setIsScreening(true);
                      }
                    }}
                    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                      work.unlocked ? 'cursor-pointer hover:border-[var(--accent-border)]' : ''
                    }`}
                    style={{
                      borderColor:
                        work.unlocked && isScreening && activeChapter === i
                          ? 'var(--accent-border)'
                          : 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <Film className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-5 md:col-span-5">
            <div
              className="rounded-2xl border p-4"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="font-mono-archive text-[11px] text-[var(--text-muted)] uppercase">
                SPECIFICATIONS & CREDITS
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {work.specs.map((s) => (
                  <span
                    key={s}
                    className="rounded-md px-2 py-1 font-mono-archive text-[11px] text-[var(--text)]"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    {s}
                  </span>
                ))}
              </div>
              <div
                className="mt-4 space-y-1 border-t pt-3 text-xs text-[var(--text-secondary)]"
                style={{ borderColor: 'var(--border)' }}
              >
                {work.credits.map((c) => (
                  <div key={c}>{c}</div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[var(--sage)]">
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>会员流采用限时签名直链与淡水印保护，严禁二次搬运</span>
              </div>
            </div>

            <div
              className="rounded-2xl border p-4"
              style={{ borderColor: 'var(--accent-border)', backgroundColor: 'var(--accent-soft)' }}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>同行者延伸归档（双线高速下载）</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {work.patronBonus.note}
              </p>

              <div className="mt-3 space-y-2">
                {work.patronBonus.downloads.map((dl) => {
                  const dlTier = TIER_META[dl.minTier];
                  return (
                    <div
                      key={dl.name}
                      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[var(--text)]">{dl.name}</div>
                        <div className="font-mono-archive text-[10px] text-[var(--text-muted)]">
                          {dl.size} · {dl.routeLabel || `${dlTier.name}+`}
                        </div>
                      </div>
                      {dl.unlocked ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNotify(`已签发 30 分钟限时直链：${dl.name}（双线高速节点）`)
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                        >
                          <Download className="h-3 w-3" />
                          <span>获取</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJoinTier(dl.minTier === 'free' ? 'lightkeeper' : dl.minTier);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] text-[var(--accent)] cursor-pointer"
                          style={{ borderColor: 'var(--accent-border)' }}
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>{dlTier.name}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {work.minTier === 'free' && (
                <div
                  className="mt-4 flex items-center gap-2 border-t pt-3 text-[11px] text-[var(--text-secondary)]"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--sage)]" />
                  <span>正片永久免费；若喜欢这个世界观，欢迎成为同行者支持下一集。</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
