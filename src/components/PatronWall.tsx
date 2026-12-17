import { Coffee, HeartHandshake, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import type { CoffeeEntry, PatronWallEntry, SiteConfig } from '../types/site';
import { TIER_META, getTierBadgeStyle } from '../lib/tiers';
import type { LegalDocTab } from './LegalComplianceModal';

interface PatronWallProps {
  site: SiteConfig;
  patrons: PatronWallEntry[];
  coffees: CoffeeEntry[];
  onJoinPatronage: () => void;
  onOpenLegal: (tab: LegalDocTab) => void;
}

export function PatronWall({
  site,
  patrons,
  coffees,
  onJoinPatronage,
  onOpenLegal,
}: PatronWallProps) {
  return (
    <>
      <section
        id="wall"
        className="border-t py-16 sm:py-24"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="font-mono-archive text-xs tracking-[0.22em] text-[var(--accent)] uppercase">
                06 · GLOBAL WALL OF PATRONS
              </div>
              <h2 className="mt-2.5 font-serif-editorial text-2xl font-semibold text-[var(--text)] sm:text-3xl">
                同行者鸣谢墙
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[var(--text-secondary)]">
                来自全球与国内各地的长期同行者共同托举了这座独立剧场与 AI 实验室。
              </p>
            </div>

            <button
              type="button"
              onClick={onJoinPatronage}
              className="inline-flex items-center gap-2 self-start rounded-full border px-4 py-2 text-xs font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] sm:self-auto cursor-pointer"
              style={{ borderColor: 'var(--accent-border)' }}
            >
              <HeartHandshake className="h-3.5 w-3.5" />
              <span>留下你的名字与寄语</span>
            </button>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
              {patrons.map((p) => (
                <div key={p.id} className="editorial-card rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[var(--text)]">{p.name}</span>
                        <span className="font-mono-archive text-[11px] text-[var(--text-muted)]">
                          {p.memberNo}
                        </span>
                      </div>
                      <div className="mt-1 font-mono-archive text-[11px] text-[var(--text-muted)]">
                        自 {p.since} 同行 · 已支持 {p.months} 个月
                      </div>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
                      style={getTierBadgeStyle(p.tier)}
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      <span>{TIER_META[p.tier].name}</span>
                    </span>
                  </div>

                  <p className="mt-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    “{p.message}”
                  </p>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4">
              <div className="editorial-card rounded-3xl p-6">
                <div className="flex items-center gap-2 font-mono-archive text-xs tracking-wider text-[var(--accent)] uppercase">
                  <Coffee className="h-3.5 w-3.5" />
                  <span>RECENT COFFEE NOTES</span>
                </div>
                <h3 className="mt-2 font-serif-editorial text-lg font-semibold text-[var(--text)]">
                  最近收到的手冲咖啡
                </h3>

                <div className="mt-4 space-y-3">
                  {coffees.slice(0, 6).map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border p-3.5 text-xs"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text)]">{c.name}</span>
                        <span className="font-mono-archive text-[11px] text-[var(--accent)]">
                          ¥{c.amount} · {c.date}
                        </span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">
                        {c.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Global Compliance & Editorial Footer (ready for Lemon Squeezy / Unifans / Ko-fi review) */}
      <footer className="border-t py-12" style={{ borderColor: 'var(--border)' }}>
        <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div
            className="flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed text-[var(--text-secondary)]"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sage)]" />
            <span>{site.complianceNote}</span>
          </div>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-serif-editorial text-base font-semibold text-[var(--text)]">
                {site.brandName}{' '}
                <span className="font-mono-archive text-xs font-normal text-[var(--text-muted)]">
                  · {site.brandEn}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{site.supportContact}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
              <button
                type="button"
                onClick={() => onOpenLegal('content')}
                className="hover:text-[var(--accent)] cursor-pointer"
              >
                原创合规声明
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="hover:text-[var(--accent)] cursor-pointer"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('refund')}
                className="hover:text-[var(--accent)] cursor-pointer"
              >
                Refund Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="hover:text-[var(--accent)] cursor-pointer"
              >
                Privacy
              </button>
              <a
                href={`mailto:${site.email}`}
                className="inline-flex items-center gap-1 hover:text-[var(--accent)]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{site.email}</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
