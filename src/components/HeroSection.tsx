import {
  ArrowDownRight,
  ArrowUpRight,
  Flame,
  Globe2,
  Play,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { CurrentUser, Lang, SiteConfig, SiteStats } from '../types/site';

interface HeroSectionProps {
  site: SiteConfig;
  stats: SiteStats;
  user: CurrentUser | null;
  lang: Lang;
  onJoinPatronage: () => void;
  onOpenFeaturedWork: () => void;
  onOpenRedeem: () => void;
}

export function HeroSection({
  site,
  stats,
  user,
  lang,
  onJoinPatronage,
  onOpenFeaturedWork,
  onOpenRedeem,
}: HeroSectionProps) {
  const isPatron = Boolean(user && user.tier !== 'free');
  const isEn = lang === 'en';
  const isJa = lang === 'ja';

  return (
    <section id="top" className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24">
      <div
        className="pointer-events-none absolute -top-28 right-0 h-[440px] w-[540px] rounded-full opacity-20 blur-[130px]"
        style={{ background: 'radial-gradient(circle, var(--accent), transparent 70%)' }}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left editorial column */}
          <div className="lg:col-span-6">
            <div
              className="mb-6 inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span
                className="h-2 w-2 rounded-full animate-pulse-soft"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span className="font-mono-archive tracking-wide">{site.statusBadge}</span>
            </div>

            <h1 className="font-serif-editorial text-3xl leading-[1.28] font-semibold tracking-tight text-[var(--text)] sm:text-4xl lg:text-[42px]">
              {isJa ? site.headlineJa || site.headline : isEn ? site.headlineEn || site.headline : site.headline}
            </h1>

            <p className="mt-5 max-w-xl text-[15px] leading-[1.85] text-[var(--text-secondary)]">
              {isJa
                ? site.subheadlineJa || site.subheadline
                : isEn
                  ? site.subheadlineEn || site.subheadline
                  : site.subheadline}
            </p>

            {/* Creator identity + global direct-access & compliance trust pill */}
            <div
              className="mt-6 rounded-2xl border p-4"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="flex items-center gap-3.5">
                <img
                  src={site.avatar}
                  alt={site.creatorName}
                  className="h-12 w-12 rounded-full object-cover ring-1 ring-[var(--accent-border)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif-editorial text-base font-semibold text-[var(--text)]">
                      {site.creatorName}
                    </span>
                    <span className="font-mono-archive text-xs text-[var(--text-muted)]">
                      {site.creatorHandle}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <Globe2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>{site.location}</span>
                  </div>
                </div>
              </div>

              <div
                className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3 text-[11px] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="inline-flex items-center gap-1 text-[var(--sage)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {isJa
                      ? '100%オリジナル成人SFW'
                      : isEn
                        ? '100% Original · Adult SFW'
                        : '100% 原创成年 SFW 虚构'}
                  </span>
                </span>
                <span>•</span>
                <span>
                  {isJa
                    ? '中/英/日3言語吹替・字幕'
                    : isEn
                      ? 'CN / EN / JP Audio & Subs'
                      : '中 / 英 / 日三语配音字幕'}
                </span>
                <span>•</span>
                <span>
                  {isJa
                    ? '海外決済：UniFans対応'
                    : isEn
                      ? 'Global: UniFans · CN: WeChat/Alipay'
                      : '国内微信支付宝 · 海外 UniFans'}
                </span>
              </div>
            </div>

            {/* CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onJoinPatronage}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium transition-all hover:brightness-110 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
              >
                <Flame className="h-4 w-4" />
                <span>
                  {isPatron
                    ? isJa
                      ? '会員パス・回数券を管理'
                      : isEn
                        ? 'Manage Pass & Tickets'
                        : '管理我的通行证与放映券'
                    : isJa
                      ? '月額パス・4回券を見る'
                      : isEn
                        ? 'Monthly Pass & $6 Tickets'
                        : '成为会员 / 领 ¥40 随心次卡'}
                </span>
                <ArrowDownRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenFeaturedWork}
                className="inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <Play className="h-3.5 w-3.5 fill-current text-[var(--accent)]" />
                <span>
                  {isJa ? '第1話フル無料試写' : isEn ? 'Watch Free Full Pilot' : '免费试看第 1 集完整版'}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenRedeem}
                className="text-xs text-[var(--text-muted)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--accent)] cursor-pointer"
              >
                {isJa ? '12桁パス・回数券を使う' : isEn ? 'Redeem Pass / Ticket Code' : '核销通行码 / 放映次卡'}
              </button>
            </div>

            {/* Quiet socials strip */}
            <div
              className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-4 text-xs text-[var(--text-muted)]"
              style={{ borderColor: 'var(--border)' }}
            >
              <span>{isEn ? 'Also publishing on:' : '公域同步频道：'}</span>
              {site.socials.map((s) => (
                <a
                  key={s.label}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                >
                  <span>{s.label}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </a>
              ))}
            </div>
          </div>

          {/* Right cinema frame showcase */}
          <div className="lg:col-span-6">
            <div className="editorial-card group relative overflow-hidden rounded-3xl p-3">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl">
                <img
                  src={site.heroImage}
                  alt={site.brandName}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                <div className="absolute top-3.5 left-3.5 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 font-mono-archive text-[11px] text-[#f2ece1] backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d9a45b]" />
                  <span>CN / EN / JP · 8 MIN EPISODES · 4 / MO</span>
                </div>

                <div className="absolute inset-x-4 bottom-4">
                  <div className="font-mono-archive text-[11px] tracking-wide text-[#e5ddd0]/90">
                    {site.heroCaption}
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2.5 px-1.5 pb-1">
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>{isEn ? 'Active Patrons' : '全球同行者'}</span>
                  </div>
                  <div className="mt-1 font-mono-archive text-lg font-medium text-[var(--text)]">
                    {stats.totalPatrons}
                    <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">
                      {isEn ? '' : '位'}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {isEn ? 'Monthly Goal' : '本月补给进度'}
                  </div>
                  <div className="mt-1 font-mono-archive text-lg font-medium text-[var(--accent)]">
                    {stats.progressPercent}%
                  </div>
                </div>

                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {isEn ? 'Device Guard' : '防共享护盾'}
                  </div>
                  <div className="mt-1 font-mono-archive text-lg font-medium text-[var(--text)]">
                    {stats.maxDevicesPerUser}
                    <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">
                      {isEn ? 'devices' : '台上限'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
