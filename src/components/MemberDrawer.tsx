import { useEffect, useState } from 'react';
import {
  Copy,
  CreditCard,
  Film,
  KeyRound,
  Laptop,
  LogOut,
  PauseCircle,
  Save,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { CurrentUser, SiteConfig, TierId } from '../types/site';
import { TIER_META } from '../lib/tiers';

interface MemberDrawerProps {
  open: boolean;
  site: SiteConfig;
  user: CurrentUser | null;
  maxDevices: number;
  allowDemoControls: boolean;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (email: string, password: string, name?: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onRevokeSession: (sessionId: string) => Promise<void>;
  onRedeemCode: (code: string) => Promise<void>;
  onSwitchDemoPersona: (tier: TierId) => Promise<void>;
  onUpdateProfile: (payload: { name?: string; patronMessage?: string }) => Promise<void>;
  onCancelMembership: () => Promise<void>;
  onOpenPatronage: () => void;
  onNotify: (msg: string) => void;
}

const DEMO_PERSONAS: { tier: TierId; label: string; hint: string }[] = [
  { tier: 'free', label: '普通访客', hint: '看第 1 集完整试看、体验互动剧场第 1 幕' },
  { tier: 'lightkeeper', label: '月度会员 (¥30)', hint: '解锁过往全集 + 当月 4 集纯净高清完整版' },
  { tier: 'companion', label: '剧场大会员 (¥68)', hint: '提前看 2 集 + 每月送 1 张自选券 + 废片/投票/隐藏结局' },
  { tier: 'coproducer', label: '超前出品 (¥98)', hint: '提前看最多 4 集存稿 + 每月送 2 张自选券 + 提案 + AI 剧本工具' },
];

export function MemberDrawer({
  open,
  site,
  user,
  maxDevices,
  allowDemoControls,
  onClose,
  onLogin,
  onRegister,
  onLogout,
  onRevokeSession,
  onRedeemCode,
  onSwitchDemoPersona,
  onUpdateProfile,
  onCancelMembership,
  onOpenPatronage,
  onNotify,
}: MemberDrawerProps) {
  const [tab, setTab] = useState<'card' | 'devices' | 'history' | 'demo'>('card');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [quickCode, setQuickCode] = useState('');
  const [editName, setEditName] = useState(user?.name || '');
  const [editMsg, setEditMsg] = useState(user?.patronMessage || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setEditName(user?.name || '');
      setEditMsg(user?.patronMessage || '');
      setError('');
      if (!allowDemoControls && tab === 'demo') {
        setTab('card');
      }
    }
  }, [open, user, allowDemoControls, tab]);

  if (!open) return null;

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (authMode === 'login') {
        await onLogin(email.trim(), password);
      } else {
        await onRegister(email.trim(), password, name.trim() || undefined);
      }
      setEmail('');
      setPassword('');
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '认证失败');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCode.trim()) return;
    setError('');
    setBusy(true);
    try {
      await onRedeemCode(quickCode.trim());
      setQuickCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '通行码兑换失败');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async () => {
    setBusy(true);
    try {
      await onUpdateProfile({ name: editName, patronMessage: editMsg });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCard = async () => {
    if (!user) return;
    const exp = user.expiresAt ? ` | 有效期至 ${user.expiresAt.slice(0, 10)}` : '';
    const text = `${site.brandName} · ${TIER_META[user.tier].name}通行证 ${user.memberNo || ''} | ${user.name}${exp}`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify('已复制数字通行证信息');
    } catch {
      onNotify(text);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <div className="font-mono-archive text-[10px] tracking-[0.2em] text-[var(--accent)] uppercase">
              PATRON PASS & SECURITY
            </div>
            <h3 className="font-serif-editorial text-lg font-semibold text-[var(--text)]">
              全球会员通行证中心
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex flex-wrap gap-1 border-b px-5 py-2.5 text-xs"
          style={{ borderColor: 'var(--border)' }}
        >
          {[
            { id: 'card', label: '通行证' },
            { id: 'devices', label: `设备护盾 (${user?.sessions.length || 0}/${maxDevices})` },
            { id: 'history', label: '订单账本' },
            ...(allowDemoControls ? [{ id: 'demo', label: '体验切换' }] : []),
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className="rounded-full px-3 py-1.5 font-medium transition-colors cursor-pointer"
              style={
                tab === item.id
                  ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {allowDemoControls && tab === 'demo' && (
            <div className="space-y-4">
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                一键切换 4 种会员等级，实时测试放映室双线流解锁、隐形防盗水印、AI 实验产品权限与下集反转投票。
              </div>
              <div className="space-y-2.5">
                {DEMO_PERSONAS.map((p) => {
                  const active = (user?.tier || 'free') === p.tier;
                  return (
                    <button
                      key={p.tier}
                      type="button"
                      onClick={() => onSwitchDemoPersona(p.tier)}
                      className="flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-all hover:border-[var(--accent-border)] cursor-pointer"
                      style={
                        active
                          ? {
                              borderColor: 'var(--accent-border)',
                              backgroundColor: 'var(--accent-soft)',
                            }
                          : { borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }
                      }
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
                          <span>{p.label}</span>
                          {active && (
                            <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] text-[#14110e]">
                              当前生效
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs text-[var(--text-muted)]">{p.hint}</div>
                      </div>
                      <UserCheck
                        className="h-4 w-4 shrink-0"
                        style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'card' && (
            <>
              {!user ? (
                <div className="space-y-5">
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setError('');
                      }}
                      className="rounded-full px-3.5 py-1.5 font-medium cursor-pointer"
                      style={
                        authMode === 'login'
                          ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                          : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }
                      }
                    >
                      邮箱密码登录
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setError('');
                      }}
                      className="rounded-full px-3.5 py-1.5 font-medium cursor-pointer"
                      style={
                        authMode === 'register'
                          ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                          : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }
                      }
                    >
                      注册新通行证
                    </button>
                  </div>

                  <form onSubmit={handleAuth} className="space-y-3.5">
                    {authMode === 'login' && allowDemoControls && (
                      <div
                        className="rounded-xl border px-3 py-2 text-[11px] text-[var(--text-secondary)]"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
                      >
                        示例同行者账号：
                        <code className="mx-1 font-mono-archive text-[var(--accent)]">
                          linche@example.com
                        </code>
                        密码：
                        <code className="mx-1 font-mono-archive text-[var(--accent)]">
                          mirage2026
                        </code>
                      </div>
                    )}

                    {authMode === 'register' && (
                      <div>
                        <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                          称呼 / 昵称
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="你的称呼"
                          className="w-full rounded-xl border px-3.5 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        />
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs text-[var(--text-secondary)]">邮箱</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                        密码（至少 6 位 · 加盐安全存储）
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="请输入密码"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      />
                    </div>

                    {error && (
                      <div className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-400">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-full py-2.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                    >
                      {busy
                        ? '处理中...'
                        : authMode === 'login'
                          ? '登录通行证'
                          : '注册并登录'}
                    </button>
                  </form>

                  {allowDemoControls && (
                    <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
                      <div className="text-xs font-medium text-[var(--text)]">
                        免输入快速预览会员视角
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onSwitchDemoPersona('companion')}
                          className="rounded-xl border px-3 py-2.5 text-xs text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                          style={{ borderColor: 'var(--accent-border)' }}
                        >
                          一键体验「同行者」
                        </button>
                        <button
                          type="button"
                          onClick={() => onSwitchDemoPersona('coproducer')}
                          className="rounded-xl border px-3 py-2.5 text-xs text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          一键体验「联合出品人」
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Collector Digital Patron Card with Expiration Date */}
                  <div className="patron-card-surface relative overflow-hidden rounded-3xl p-6 shadow-xl">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <Film className="h-4 w-4 text-[#ebb973]" />
                        <span className="font-mono-archive text-[11px] tracking-[0.18em] text-[#e5ddd0] uppercase">
                          {site.brandEn}
                        </span>
                      </div>
                      <span className="font-mono-archive text-xs font-medium text-[#ebb973]">
                        {user.memberNo || 'GUEST'}
                      </span>
                    </div>

                    <div className="mt-7">
                      <div className="font-serif-editorial text-2xl font-semibold text-[#f7f2e8]">
                        {user.name}
                      </div>
                      <div className="mt-1 font-mono-archive text-xs text-[#c7bca9]">
                        {user.email}
                      </div>
                    </div>

                    <div className="mt-6 flex items-end justify-between border-t border-white/10 pt-4">
                      <div>
                        <div className="text-[10px] tracking-widest text-[#aba08e] uppercase">
                          MEMBERSHIP PASS
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#ebb973]">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>
                            {TIER_META[user.tier].name} · {TIER_META[user.tier].enName}
                          </span>
                        </div>
                      </div>
                      <div className="text-right font-mono-archive text-[10px] text-[#aba08e]">
                        {user.expiresAt ? (
                          <div>VALID TO {user.expiresAt.slice(0, 10)}</div>
                        ) : (
                          <div>SINCE {user.joinedAt}</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCard}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border py-2 text-xs text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>复制通行证</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPatronage();
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-xs font-medium cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>{user.tier === 'free' ? '加入赞助计划' : '续期 / 升级'}</span>
                    </button>
                  </div>

                  {/* Quick 12-char Redeem Code / Monthly Volume Card Input */}
                  <form
                    onSubmit={handleQuickRedeem}
                    className="rounded-2xl border p-4"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text)]">
                      <KeyRound className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>核销会员码 / ¥40 放映次卡 / 活动赠卡</span>
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={quickCode}
                        onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                        placeholder="如：TKT-4-XXXX 或 APP-COMP-XXXX"
                        className="flex-1 rounded-xl border px-3 py-2 font-mono-archive text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                      >
                        核销
                      </button>
                    </div>
                    {error && <div className="mt-2 text-[11px] text-red-400">{error}</div>}
                  </form>

                  {/* Flex Screening Ticket Balance */}
                  <div
                    className="flex items-center justify-between gap-3 rounded-2xl border p-4"
                    style={{
                      borderColor: 'var(--accent-border)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                  >
                    <div>
                      <div className="text-xs font-medium text-[var(--text)]">
                        随心放映券余额（永不过期 · 自选解锁）
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        点击站内任意锁定月卷，消耗 1 张券即可永久绑号
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono-archive text-2xl font-semibold text-[var(--accent)]">
                        {Number(user.tickets || 0)}
                        <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">张</span>
                      </div>
                    </div>
                  </div>

                  {/* Permanently Unlocked Monthly Volumes Shelf */}
                  <div
                    className="rounded-2xl border p-4"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-[var(--text)]">
                      <span>已永久解锁的月度卷册 / 活动赠卡</span>
                      <span className="font-mono-archive text-[11px] text-[var(--accent)]">
                        {user.ownedVolumes?.length || 0} 卷
                      </span>
                    </div>
                    {user.ownedVolumes && user.ownedVolumes.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {user.ownedVolumes.map((v) => (
                          <span
                            key={v.volumeId}
                            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px]"
                            style={{
                              borderColor: 'color-mix(in srgb, var(--sage) 40%, transparent)',
                              backgroundColor: 'var(--sage-soft)',
                              color: 'var(--sage)',
                            }}
                          >
                            <span className="font-mono-archive font-semibold uppercase">
                              {v.volumeId}
                            </span>
                            <span>{v.volumeLabel}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                        暂未核销单独月度解锁卡。核销往期月卷卡或节日促销赠卡后将永久保存在这里，即使停订会员也不会过期。
                      </p>
                    )}
                  </div>

                  {/* Edit Wall Name & Message */}
                  <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                    <div className="text-xs font-medium text-[var(--text)]">鸣谢墙署名与寄语</div>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="显示昵称"
                      className="w-full rounded-xl border px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                    />
                    <textarea
                      rows={2}
                      value={editMsg}
                      onChange={(e) => setEditMsg(e.target.value)}
                      placeholder="鸣谢墙寄语"
                      className="w-full rounded-xl border px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSaveProfile}
                      className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                      style={{ borderColor: 'var(--accent-border)' }}
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>保存署名设置</span>
                    </button>
                  </div>

                  {/* Cancel & Logout */}
                  <div
                    className="flex items-center justify-between border-t pt-4 text-xs"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {user.tier !== 'free' ? (
                      <button
                        type="button"
                        onClick={onCancelMembership}
                        className="inline-flex items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--terracotta)] cursor-pointer"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span>温和暂停赞助</span>
                      </button>
                    ) : (
                      <span className="text-[var(--text-muted)]">当前为访客状态</span>
                    )}

                    <button
                      type="button"
                      onClick={onLogout}
                      className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>退出登录</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'devices' && (
            <div className="space-y-4">
              <div
                className="flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed text-[var(--text-secondary)]"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
              >
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sage)]" />
                <span>
                  防账号共享护盾已开启：每个通行证最多允许{' '}
                  <strong className="text-[var(--text)]">{maxDevices} 台设备</strong>
                  同时在线；第 {maxDevices + 1} 台登录时将自动下线最早会话。
                </span>
              </div>

              {!user ? (
                <div className="text-center text-xs text-[var(--text-muted)]">
                  登录后可查看并管理当前账号的在线设备。
                </div>
              ) : (
                <div className="space-y-2.5">
                  {user.sessions.map((s) => (
                    <div
                      key={s.sessionId}
                      className="flex items-center justify-between rounded-2xl border p-4 text-xs"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      <div className="flex items-center gap-3">
                        <Laptop className="h-4 w-4 text-[var(--accent)]" />
                        <div>
                          <div className="flex items-center gap-2 font-medium text-[var(--text)]">
                            <span>{s.deviceLabel}</span>
                            {s.isCurrent && (
                              <span className="rounded-full bg-[var(--sage-soft)] px-2 py-0.5 text-[10px] text-[var(--sage)]">
                                本机
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono-archive text-[10px] text-[var(--text-muted)]">
                            最近活跃：{s.lastSeenAt.replace('T', ' ').slice(0, 16)}
                          </div>
                        </div>
                      </div>
                      {!s.isCurrent && (
                        <button
                          type="button"
                          onClick={() => onRevokeSession(s.sessionId)}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--terracotta)] hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>下线</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-3">
              {!user || user.history.length === 0 ? (
                <div
                  className="rounded-2xl border p-6 text-center text-xs text-[var(--text-muted)]"
                  style={{ borderColor: 'var(--border)' }}
                >
                  暂无订单记录。每次赞助或通行码核销都会按 SQLite 唯一订单号严格归档在此。
                </div>
              ) : (
                user.history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border p-4 text-xs"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text)]">{item.label}</span>
                      <span className="font-mono-archive font-medium text-[var(--accent)]">
                        {item.amount > 0 ? `¥${item.amount}` : item.paymentMethod}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono-archive text-[10px] text-[var(--text-muted)]">
                      <span>
                        {item.id} · {item.provider}
                      </span>
                      <span>{item.date}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
