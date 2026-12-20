import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  KeyRound,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BillingCycle,
  CurrentUser,
  Lang,
  PaymentConfig,
  TierDefinition,
  TierId,
} from '../types/site';
import { TIER_META } from '../lib/tiers';

interface PatronageModalProps {
  open: boolean;
  lang: Lang;
  initialMode: 'checkout' | 'redeem';
  initialTierId: Exclude<TierId, 'free'>;
  initialBillingCycle: BillingCycle;
  tiers: TierDefinition[];
  paymentConfig: PaymentConfig;
  user: CurrentUser | null;
  brandName: string;
  allowDemoControls: boolean;
  onClose: () => void;
  onCheckout: (payload: {
    tierId: Exclude<TierId, 'free'>;
    billingCycle: BillingCycle;
    channelId: string;
    paymentMethod: string;
    name: string;
    email: string;
    message: string;
    simulateInstant: boolean;
  }) => Promise<{
    mode: 'redirect' | 'confirmed';
    redirectUrl?: string;
    receipt?: { orderId: string; amountCny: number; expiresAt: string };
  }>;
  onRedeemCode: (payload: {
    code: string;
    email?: string;
    name?: string;
  }) => Promise<{
    orderId: string;
    code: string;
    grantType?: 'membership' | 'volume' | 'tickets';
    tierId: Exclude<TierId, 'free'>;
    volumeId?: string;
    volumeLabel?: string;
    ticketCount?: number;
    totalTickets?: number;
    durationDays: number;
    expiresAt: string | null;
  }>;
  onOpenMemberCard: () => void;
}

export function PatronageModal({
  open,
  lang,
  initialMode,
  initialTierId,
  initialBillingCycle,
  tiers,
  paymentConfig,
  user,
  brandName,
  allowDemoControls,
  onClose,
  onCheckout,
  onRedeemCode,
  onOpenMemberCard,
}: PatronageModalProps) {
  const [modalTab, setModalTab] = useState<'checkout' | 'redeem'>(initialMode);
  const [tierId, setTierId] = useState<Exclude<TierId, 'free'>>(initialTierId);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialBillingCycle);
  const [channelId, setChannelId] = useState<string>(paymentConfig.channels[0]?.id || 'weidian');
  const [paymentMethod, setPaymentMethod] = useState<string>('微信支付');
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [message, setMessage] = useState(user?.patronMessage || '');
  const [redeemCode, setRedeemCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [redirectInfo, setRedirectInfo] = useState<{ url: string; channelName: string } | null>(
    null,
  );
  const [confirmed, setConfirmed] = useState<{
    orderId: string;
    label: string;
    expiresAt?: string | null;
    tierName: string;
    isVolume?: boolean;
    isTickets?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setModalTab(initialMode);
    setTierId(initialTierId);
    setBillingCycle(initialBillingCycle);
    const defaultGlobal =
      lang !== 'zh'
        ? paymentConfig.channels.find((c) => c.id === 'unifans' && c.enabled)?.id
        : undefined;
    setChannelId(defaultGlobal || paymentConfig.channels.find((c) => c.enabled)?.id || 'weidian');
    setPaymentMethod(lang !== 'zh' ? 'UniFans Global' : '微信支付');
    setName(user?.name || '');
    setEmail(user?.email || '');
    setMessage(user?.patronMessage || '');
    setRedeemCode('');
    setError('');
    setRedirectInfo(null);
    setConfirmed(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, initialTierId, initialBillingCycle, lang]);

  if (!open) return null;

  const selectedTier = tiers.find((t) => t.id === tierId) || tiers[1] || tiers[0];
  const selectedChannel =
    paymentConfig.channels.find((c) => c.id === channelId) || paymentConfig.channels[0];
  const getPriceForCycle = (t: TierDefinition, cycle: BillingCycle) =>
    cycle === 'yearly'
      ? t.yearlyPrice
      : cycle === 'quarterly'
        ? (t.quarterlyPrice ?? Math.round(t.monthlyPrice * 3 * 0.92))
        : t.monthlyPrice;
  const amount = getPriceForCycle(selectedTier, billingCycle);
  const cycleUnit =
    billingCycle === 'yearly' ? '年 (365天)' : billingCycle === 'quarterly' ? '季 (90天)' : '月 (30天)';

  const runCheckout = async (simulateInstant: boolean) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await onCheckout({
        tierId: selectedTier.id,
        billingCycle,
        channelId: selectedChannel.id,
        paymentMethod,
        name: name.trim(),
        email: email.trim() || 'guest@mirage-drama.example',
        message: message.trim(),
        simulateInstant,
      });

      if (res.mode === 'redirect' && res.redirectUrl) {
        setRedirectInfo({ url: res.redirectUrl, channelName: selectedChannel.name });
        window.open(res.redirectUrl, '_blank', 'noopener,noreferrer');
      } else if (res.mode === 'confirmed' && res.receipt) {
        setConfirmed({
          orderId: res.receipt.orderId,
          label: `¥${res.receipt.amountCny} · ${paymentMethod}`,
          expiresAt: res.receipt.expiresAt,
          tierName: selectedTier.name,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请检查输入');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const receipt = await onRedeemCode({
        code: redeemCode.trim(),
        email: email.trim() || undefined,
        name: name.trim() || undefined,
      });
      if (receipt.grantType === 'tickets') {
        setConfirmed({
          orderId: receipt.orderId,
          label: `+${receipt.ticketCount || 4} 张永久放映券 · 当前余额 ${receipt.totalTickets ?? receipt.ticketCount ?? 4} 张`,
          expiresAt: null,
          tierName: '随心放映次卡已到账',
          isTickets: true,
        });
      } else if (receipt.grantType === 'volume') {
        setConfirmed({
          orderId: receipt.orderId,
          label: `月度解锁卡 ${receipt.code} · 永久有效`,
          expiresAt: null,
          tierName: receipt.volumeLabel || `${receipt.volumeId} 月度卷`,
          isVolume: true,
        });
      } else {
        setConfirmed({
          orderId: receipt.orderId,
          label: `通行码 ${receipt.code} · ${receipt.durationDays} 天`,
          expiresAt: receipt.expiresAt,
          tierName: TIER_META[receipt.tierId].name,
          isVolume: false,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '通行码兑换失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border p-6 shadow-2xl sm:p-8"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 inline-flex h-8 w-8 items-center justify-center rounded-full border text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
          style={{ borderColor: 'var(--border)' }}
          aria-label="关闭"
        >
          <X className="h-4 w-4" />
        </button>

        {confirmed ? (
          <div className="py-4 text-center">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="mt-4 font-mono-archive text-xs tracking-widest text-[var(--accent)] uppercase">
              {confirmed.isTickets
                ? 'TICKETS CREDITED · 放映券已到账'
                : confirmed.isVolume
                  ? 'VOLUME UNLOCKED · 永久入库'
                  : 'PASS ACTIVATED'}{' '}
              · {confirmed.orderId}
            </div>
            <h3 className="mt-2 font-serif-editorial text-2xl font-semibold text-[var(--text)]">
              {confirmed.isTickets
                ? confirmed.tierName
                : confirmed.isVolume
                  ? `「${confirmed.tierName}」已永久绑定你的账号`
                  : `欢迎成为「${confirmed.tierName}」，通行证已激活`}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {confirmed.isTickets
                ? '放映券永不过期！现在回到剧场，点击任意锁定的剧集或往期月卷，点「消耗 1 张放映券」即可永久解锁入库！'
                : confirmed.isVolume
                  ? '本卷作品已永久存入你的通行证档案库——即使未来暂停月度订阅，也依然可以随时跨设备回看与下载！'
                  : '当月热更 4 集完整正片、自选放映券与对应互动/工具权益已立即为你解锁！'}
            </p>

            <div className="patron-card-surface mx-auto mt-6 max-w-sm rounded-2xl p-5 text-left">
              <div className="flex items-center justify-between text-[11px] opacity-80">
                <span className="font-mono-archive tracking-widest uppercase">{brandName}</span>
                <span className="font-mono-archive text-[#ebb973]">
                  {confirmed.isVolume ? 'PERMANENT' : user?.memberNo || '#NEW'}
                </span>
              </div>
              <div className="mt-5 font-serif-editorial text-xl font-semibold">
                {user?.name || name || '同行者'}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-[#d6cbb8]">
                <span>{confirmed.tierName}</span>
                <span className="font-mono-archive">{confirmed.label}</span>
              </div>
              {confirmed.isVolume ? (
                <div className="mt-3 border-t border-white/10 pt-2.5 font-mono-archive text-[10px] text-[#9fd1ae]">
                  永久有效 · 随时在「通行证中心」查看已解锁月度卷册
                </div>
              ) : (
                confirmed.expiresAt && (
                  <div className="mt-3 border-t border-white/10 pt-2.5 font-mono-archive text-[10px] text-[#aba08e]">
                    有效期至：{confirmed.expiresAt.slice(0, 10)} · 最多 2 台设备同时在线
                  </div>
                )
              )}
            </div>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMemberCard();
                }}
                className="rounded-full px-6 py-2.5 text-sm font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
              >
                查看我的数字通行证
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border px-5 py-2.5 text-sm text-[var(--text-secondary)] cursor-pointer"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                回到剧场看全集
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono-archive text-[11px] tracking-widest text-[var(--accent)] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              <span>2-STEP PATRON PASS</span>
            </div>
            <h3 className="mt-2 font-serif-editorial text-2xl font-semibold text-[var(--text)]">
              两步成为同行者 · 微信 / 支付宝直通
            </h3>

            {/* Mode Switcher */}
            <div
              className="mt-4 inline-flex rounded-full border p-1 text-xs"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setModalTab('checkout');
                  setError('');
                }}
                className="rounded-full px-4 py-1.5 font-medium cursor-pointer"
                style={
                  modalTab === 'checkout'
                    ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                第 1 步：去小店领通行码
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalTab('redeem');
                  setError('');
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-medium cursor-pointer"
                style={
                  modalTab === 'redeem'
                    ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>第 2 步：粘贴 12 位通行码激活</span>
              </button>
            </div>

            {modalTab === 'redeem' ? (
              <form onSubmit={handleRedeem} className="mt-5 space-y-4">
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  支持核销全部 3 种 12 位码：① <strong>会员码</strong>（<code className="font-mono-archive text-[var(--accent)]">APP-COMP-XXXX</code>）② <strong>¥40 随心 4 次放映卡</strong>（<code className="font-mono-archive text-[var(--accent)]">TKT-4-XXXX</code>，永不过期自选解锁）③ <strong>指定月卷/活动赠卡</strong>（<code className="font-mono-archive text-[var(--accent)]">VOL-2611-XXXX</code>）。
                  {allowDemoControls && (
                    <>
                      （体验：
                      <button
                        type="button"
                        onClick={() => setRedeemCode('TKT-4-DEMO')}
                        className="mx-1 font-mono-archive text-[var(--accent)] underline cursor-pointer"
                      >
                        TKT-4-DEMO
                      </button>
                      /
                      <button
                        type="button"
                        onClick={() => setRedeemCode('VOL-2611-GIFT')}
                        className="mx-1 font-mono-archive text-[var(--accent)] underline cursor-pointer"
                      >
                        VOL-2611-GIFT
                      </button>
                      ）
                    </>
                  )}
                </p>

                <div>
                  <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                    12 位会员码 / 放映次卡 / 活动赠卡
                  </label>
                  <input
                    type="text"
                    required
                    value={redeemCode}
                    onChange={(e) => setRedeemCode(e.target.value.toUpperCase())}
                    placeholder="如：TKT-4-XXXX / APP-COMP-XXXX / VOL-2611-XXXX"
                    className="w-full rounded-xl border px-3.5 py-2.5 font-mono-archive text-sm tracking-wider text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>

                {!user && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                        绑定邮箱（用于以后找回通行证）
                      </label>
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
                        鸣谢墙称呼
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="你的昵称"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-red-500/15 px-3.5 py-2 text-xs text-red-400">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-medium cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                >
                  <KeyRound className="h-4 w-4" />
                  <span>{submitting ? '正在核销...' : '1 秒核销并激活通行证'}</span>
                </button>
              </form>
            ) : (
              <div className="mt-5 space-y-4">
                {/* Cycle selector inside modal */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">选择时长周期</span>
                  <div
                    className="inline-flex rounded-full border p-0.5 text-[11px]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {(
                      [
                        { id: 'monthly', label: '月卡 30天' },
                        { id: 'quarterly', label: '季卡 90天' },
                        { id: 'yearly', label: '年卡 365天' },
                      ] as const
                    ).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setBillingCycle(c.id)}
                        className="rounded-full px-3 py-1 font-medium cursor-pointer"
                        style={
                          billingCycle === c.id
                            ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                            : { color: 'var(--text-secondary)' }
                        }
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tier selector */}
                <div className="grid grid-cols-3 gap-2">
                  {tiers.map((t) => {
                    const active = t.id === selectedTier.id;
                    const price = getPriceForCycle(t, billingCycle);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTierId(t.id)}
                        className="rounded-2xl border p-3 text-left transition-all cursor-pointer"
                        style={
                          active
                            ? {
                                borderColor: 'var(--accent-border)',
                                backgroundColor: 'var(--accent-soft)',
                              }
                            : {
                                borderColor: 'var(--border)',
                                backgroundColor: 'var(--bg-elevated)',
                              }
                        }
                      >
                        <div className="text-xs font-medium text-[var(--text)]">{t.name}</div>
                        <div className="mt-1 font-mono-archive text-sm font-semibold text-[var(--accent)]">
                          ¥{price}
                          <span className="text-[10px] font-normal text-[var(--text-muted)]">
                            /{billingCycle === 'yearly' ? '年' : billingCycle === 'quarterly' ? '季' : '月'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Shop Channel Selector */}
                <div>
                  <div className="mb-2 text-xs text-[var(--text-secondary)]">
                    选择你习惯的付款小店（均自动发 12 位通行码，付完切到第 2 步粘贴即可）
                  </div>
                  <div className="space-y-2">
                    {paymentConfig.channels
                      .filter((c) => c.enabled)
                      .map((ch) => {
                        const active = ch.id === selectedChannel.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              setChannelId(ch.id);
                              setPaymentMethod(ch.methods[0] || '微信支付');
                              setRedirectInfo(null);
                            }}
                            className="w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer"
                            style={
                              active
                                ? {
                                    borderColor: 'var(--accent-border)',
                                    backgroundColor: 'var(--accent-soft)',
                                  }
                                : {
                                    borderColor: 'var(--border)',
                                    backgroundColor: 'var(--bg-elevated)',
                                  }
                            }
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-medium text-[var(--text)]">
                                {ch.name}
                              </span>
                              <span className="text-[10px] text-[var(--accent)]">
                                {ch.recommendedFor}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {ch.methods.map((m) => (
                                <span
                                  key={m}
                                  className="rounded px-1.5 py-0.5 font-mono-archive text-[10px] text-[var(--text-secondary)]"
                                  style={{ backgroundColor: 'var(--bg-card)' }}
                                >
                                  {m}
                                </span>
                              ))}
                            </div>
                            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                              {ch.note}
                            </p>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Member Info */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      你的称呼（鸣谢墙署名）
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="印在数字通行证与鸣谢墙"
                      className="w-full rounded-xl border px-3.5 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      绑定邮箱（登录通行证用）
                    </label>
                    <input
                      type="email"
                      disabled={Boolean(user)}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border px-3.5 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)] disabled:opacity-70"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                    />
                  </div>
                </div>

                {redirectInfo && (
                  <div
                    className="rounded-2xl border p-3.5 text-xs"
                    style={{
                      borderColor: 'var(--accent-border)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                  >
                    <div className="font-medium text-[var(--text)]">
                      已为你打开：{redirectInfo.channelName}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      完成付款后，把自动发货弹出的 12 位通行码复制下来，点上方「第 2 步：粘贴 12 位通行码激活」即可 1 秒解锁！
                    </p>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-red-500/15 px-3.5 py-2 text-xs text-red-400">
                    {error}
                  </div>
                )}

                <div
                  className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">对应方案</div>
                    <div className="font-mono-archive text-xl font-semibold text-[var(--text)]">
                      ¥{amount}
                      <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">
                        / {cycleUnit}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => runCheckout(false)}
                      className={
                        allowDemoControls
                          ? 'inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50'
                          : 'inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-medium transition-all hover:brightness-110 cursor-pointer disabled:opacity-50'
                      }
                      style={
                        allowDemoControls
                          ? { borderColor: 'var(--border-strong)' }
                          : { backgroundColor: 'var(--accent)', color: '#14110e' }
                      }
                    >
                      <ExternalLink
                        className="h-3.5 w-3.5"
                        style={allowDemoControls ? { color: 'var(--accent)' } : undefined}
                      />
                      <span>前往小店领通行码</span>
                    </button>

                    {allowDemoControls && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => runCheckout(true)}
                        className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-medium transition-all hover:brightness-110 cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                      >
                        <Flame className="h-3.5 w-3.5" />
                        <span>{submitting ? '激活中...' : '演示：直接体验开通'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sage)]" />
                  <span>
                    创作者可在右上角「工作台 → 小店与卡密」随时填入自己的微店 / 面包多 / 闲鱼商品链接，并一键批量导出纯文本 12 位通行码导入自动发货库。
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
