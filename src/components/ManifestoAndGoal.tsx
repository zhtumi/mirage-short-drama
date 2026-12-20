import { CheckCircle2, Compass, Sparkles } from 'lucide-react';
import type { SiteConfig, SiteStats } from '../types/site';

interface ManifestoAndGoalProps {
  site: SiteConfig;
  stats: SiteStats;
}

export function ManifestoAndGoal({ site, stats }: ManifestoAndGoalProps) {
  const barWidth = Math.min(100, Math.round((stats.currentPledgedCny / Math.max(1, stats.targetCny)) * 100));
  const breakdownColors = ['var(--accent)', 'var(--terracotta)', 'var(--sage)', 'var(--text-muted)'];

  return (
    <section id="manifesto" className="border-y py-16 sm:py-24" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Creator Manifesto */}
          <div className="lg:col-span-6">
            <div className="font-mono-archive text-xs tracking-[0.22em] text-[var(--accent)] uppercase">
              01 · PATRONAGE PHILOSOPHY
            </div>
            <h2 className="mt-3 font-serif-editorial text-2xl leading-snug font-semibold text-[var(--text)] sm:text-3xl">
              {site.manifestoTitle}
            </h2>

            <div className="mt-6 space-y-4 text-[15px] leading-[1.9] text-[var(--text-secondary)]">
              {site.manifestoBody.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>

            {/* Contrast callout: Patronage vs Ecommerce */}
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <div
                className="rounded-2xl border p-4"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
              >
                <div className="font-mono-archive text-[11px] text-[var(--text-muted)]">
                  我不希望这里是
                </div>
                <div className="mt-1.5 text-sm font-medium text-[var(--text-secondary)] line-through decoration-[var(--text-muted)]/60">
                  按集标价的视频商品货架
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  没有“限时秒杀 ¥29.9 解锁单集”，也不靠制造观看焦虑来催促成交。
                </p>
              </div>
              <div
                className="rounded-2xl border p-4"
                style={{
                  borderColor: 'var(--accent-border)',
                  backgroundColor: 'var(--accent-soft)',
                }}
              >
                <div className="font-mono-archive text-[11px] text-[var(--accent)]">
                  我更希望这里是
                </div>
                <div className="mt-1.5 text-sm font-medium text-[var(--text)]">
                  长期同行的创作者暗房
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  公域发高能精剪试映切片引流，站内留免费完整试看；赞助会员按月/季托举 4 集稳定产能，解锁全集完整版、存稿抢先看与共创席位。
                </p>
              </div>
            </div>
          </div>

          {/* Right: Transparent Monthly Funding Goal & Milestones */}
          <div className="lg:col-span-6">
            <div className="editorial-card rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 font-mono-archive text-xs tracking-wider text-[var(--accent)] uppercase">
                    <Compass className="h-3.5 w-3.5" />
                    <span>TRANSPARENT STUDIO FUNDING</span>
                  </div>
                  <h3 className="mt-2 font-serif-editorial text-xl font-semibold text-[var(--text)]">
                    本月创作补给站与资金去向
                  </h3>
                </div>
                <div className="text-right">
                  <div className="font-mono-archive text-2xl font-semibold text-[var(--text)]">
                    ¥{stats.currentPledgedCny.toLocaleString()}
                    <span className="ml-1 text-sm font-normal text-[var(--text-muted)]">
                      / ¥{stats.targetCny.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                    来自 {stats.totalPatrons} 位同行者 · 另收 {stats.coffeeCount} 杯咖啡
                  </div>
                </div>
              </div>

              {/* Main progress bar */}
              <div className="mt-6">
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${barWidth}%`,
                      background: 'linear-gradient(90deg, var(--terracotta), var(--accent))',
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between font-mono-archive text-[11px] text-[var(--text-muted)]">
                  <span>已覆盖本月 {stats.progressPercent}% 独立制作基础成本</span>
                  <span>每月初自动更新账目</span>
                </div>
              </div>

              {/* Cost allocation breakdown */}
              <div className="mt-6 rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div className="text-xs font-medium text-[var(--text)]">每一笔赞助实际花在哪里？</div>
                <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full gap-0.5">
                  {site.monthlyGoal.costBreakdown.map((item, idx) => (
                    <div
                      key={item.label}
                      style={{
                        width: `${item.percent}%`,
                        backgroundColor: breakdownColors[idx % breakdownColors.length],
                      }}
                      title={`${item.label} ${item.percent}%`}
                    />
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  {site.monthlyGoal.costBreakdown.map((item, idx) => (
                    <div key={item.label} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: breakdownColors[idx % breakdownColors.length] }}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="font-mono-archive text-[var(--text-muted)]">
                        {item.percent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Creative Milestones */}
              <div className="mt-6 space-y-3">
                <div className="text-xs font-medium text-[var(--text-secondary)]">创作里程碑解锁</div>
                {site.monthlyGoal.milestones.map((m) => {
                  const reached = stats.currentPledgedCny >= m.thresholdCny;
                  return (
                    <div
                      key={m.thresholdCny}
                      className="flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors"
                      style={{
                        borderColor: reached ? 'var(--accent-border)' : 'var(--border)',
                        backgroundColor: reached ? 'var(--accent-soft)' : 'transparent',
                      }}
                    >
                      <div className="mt-0.5 shrink-0">
                        {reached ? (
                          <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-[var(--text-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[var(--text)]">{m.title}</span>
                          <span className="font-mono-archive text-[11px] text-[var(--text-muted)]">
                            ¥{m.thresholdCny.toLocaleString()}/月 · {reached ? '已达成' : '进行中'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {m.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
