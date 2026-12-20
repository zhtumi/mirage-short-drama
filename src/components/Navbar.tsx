import { Film, Globe, Lock, Moon, SlidersHorizontal, Sparkles, Sun, User } from 'lucide-react';
import type { CurrentUser, Lang, SiteConfig } from '../types/site';
import { TIER_META, getTierBadgeStyle } from '../lib/tiers';

interface NavbarProps {
  site: SiteConfig;
  user: CurrentUser | null;
  theme: 'dark' | 'light';
  lang: Lang;
  studioLocked?: boolean;
  onToggleTheme: () => void;
  onChangeLang: (lang: Lang) => void;
  onOpenMember: () => void;
  onOpenAdmin: () => void;
}

export function Navbar({
  site,
  user,
  theme,
  lang,
  studioLocked = false,
  onToggleTheme,
  onChangeLang,
  onOpenMember,
  onOpenAdmin,
}: NavbarProps) {
  const tierMeta = user ? TIER_META[user.tier] : null;
  const isEn = lang === 'en';
  const isJa = lang === 'ja';
  const nextLang: Lang = lang === 'zh' ? 'en' : lang === 'en' ? 'ja' : 'zh';
  const langLabel = lang === 'zh' ? '中/EN/日' : lang === 'en' ? 'EN → 日本語' : '日本語 → 中';

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg) 84%, transparent)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <a href="#top" className="group flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full border transition-transform duration-300 group-hover:scale-105"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
          >
            <Film className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="font-serif-editorial text-[15px] font-semibold tracking-wide text-[var(--text)]">
              {site.brandName}
            </div>
            <div className="font-mono-archive text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
              {site.brandEn}
            </div>
          </div>
        </a>

        {/* Primary nav */}
        <nav className="hidden items-center gap-5 text-xs font-medium whitespace-nowrap text-[var(--text-secondary)] lg:flex xl:gap-6 xl:text-sm">
          <a href="#manifesto" className="transition-colors hover:text-[var(--text)]">
            {isJa ? '支援理念' : isEn ? 'Philosophy' : '赞助理念'}
          </a>
          <a href="#works" className="transition-colors hover:text-[var(--text)]">
            {isJa ? '月別シアター' : isEn ? 'Monthly Archive' : '月度放映室'}
          </a>
          <a href="#lab" className="transition-colors hover:text-[var(--text)]">
            {isJa ? 'AI ラボ' : isEn ? 'AI Lab' : 'AI 实验产品'}
          </a>
          <a href="#journal" className="transition-colors hover:text-[var(--text)]">
            {isJa ? '制作日誌・投票' : isEn ? 'Journal & Poll' : '手记与投票'}
          </a>
          <a href="#patronage" className="transition-colors hover:text-[var(--accent)]">
            {isJa ? '会員・回数券' : isEn ? 'Pass & Tickets' : '会员与次卡'}
          </a>
        </nav>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <button
            type="button"
            onClick={() => onChangeLang(nextLang)}
            title="Switch Language: 中文 / English / 日本語"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 font-mono-archive text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text)] cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>{langLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            title={
              studioLocked
                ? '创作者工作台（已启用管理口令锁）'
                : '创作者工作台（收款通道、通行码生成与内容发布）'
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text)] cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {studioLocked ? (
              <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isJa ? 'スタジオ' : isEn ? 'Studio' : '工作台'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? '切换至宣纸浅色模式' : '切换至暗房深色模式'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border text-[var(--text-secondary)] transition-colors hover:text-[var(--text)] cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
            aria-label="切换主题"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenMember}
            className="inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-all hover:opacity-90 cursor-pointer"
            style={
              user && user.tier !== 'free'
                ? getTierBadgeStyle(user.tier)
                : {
                    borderColor: 'var(--accent-border)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }
            }
          >
            {user && user.tier !== 'free' ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{user.name}</span>
                <span className="hidden font-mono-archive opacity-85 sm:inline">
                  {isEn ? tierMeta?.enName : tierMeta?.name} {user.memberNo || ''}
                </span>
              </>
            ) : (
              <>
                <User className="h-3.5 w-3.5" />
                <span>
                  {user
                    ? `${user.name}${Number(user.tickets || 0) > 0 ? ` · ${user.tickets}券` : ''}`
                    : isJa
                      ? '会員パス / ログイン'
                      : isEn
                        ? 'Member Pass'
                        : '通行证 / 登录'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
