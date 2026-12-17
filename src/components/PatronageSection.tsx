import { useState } from 'react';
import { Check, Coffee, KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import type {
  CurrentUser,
  Lang,
  PaymentConfig,
  TierDefinition,
  TierId,
} from '../types/site';

interface PatronageSectionProps {
  paymentConfig: PaymentConfig;
  tiers: TierDefinition[];
  user: CurrentUser | null;
  lang: Lang;
  onSelectTier: (tierId: Exclude<TierId, 'free'>, billingCycle: 'monthly' | 'yearly') => void;
  onOpenRedeem: () => void;
  onSendCoffee: (payload: { name: string; amount: number; message: string }) => Promise<void>;
}

const COFFEE_PRESETS = [19, 30, 66];

export function PatronageSection({
  paymentConfig,
  tiers,
  user,
  lang,
  onSelectTier,
  onOpenRedeem,
  onSendCoffee,
}: PatronageSectionProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [coffeeAmount, setCoffeeAmount] = useState<number>(30);
  const [coffeeName, setCoffeeName] = useState(user?.name || '');
  const [coffeeMsg, setCoffeeMsg] = useState('');
  const [sendingCoffee, setSendingCoffee] = useState(false);
  const isEn = lang === 'en';

  const handleCoffee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingCoffee(true);
    try {
      await onSendCoffee({
        name: coffeeName.trim() || user?.name || '匿名老粉',
        amount: coffeeAmount,
        message: coffeeMsg.trim() || '帮 UP 主充一管 AI 抽卡积分，催更下一集！',
      });
      setCoffeeMsg('');
    } finally {
      setSendingCoffee(false);
    }
  };

  return (
    <section id="patronage" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="font-mono-archive text-xs tracking-[0.22em] text-[var(--accent)] uppercase">
            05 · PATRONAGE MEMBERSHIP
          </div>
          <h2 className="mt-3 font-serif-editorial text-2xl font-semibold text-[var(--text)] sm:text-4xl">
            {isEn
              ? 'Fuel Monthly AI Compute, Unlock Every Full Cut'
              : '帮我分担一点 AI 算力成本，一起追更下去'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {isEn
              ? 'Simple 2-step flow: get your 12-char Pass Code via WeChat Pay / Alipay shop, then redeem right here in 1 second.'
              : '极简两步：在小店（微信支付 / 支付宝）自动领一张 12 位通行码，回本站 1 秒粘贴激活——没有自动扣费套路，随时可停。'}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px]">
            {['微信支付（微店自动发码）', '支付宝（面包多 / 淘宝 / 闲鱼）', '12 位通行码 1 秒核销', '无自动续费套路'].map(
              (m) => (
                <span
                  key={m}
                  className="rounded-full border px-3 py-1 text-[var(--text-secondary)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  {m}
                </span>
              ),
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <div
              className="inline-flex items-center rounded-full border p-1"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className="rounded-full px-5 py-1.5 text-xs font-medium transition-all cursor-pointer"
                style={
                  billingCycle === 'monthly'
                    ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                {isEn ? 'Monthly' : '按月支持'}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className="rounded-full px-5 py-1.5 text-xs font-medium transition-all cursor-pointer"
                style={
                  billingCycle === 'yearly'
                    ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                {isEn ? 'Yearly (Save ~20%)' : '年度同行 · 省 2 个月'}
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenRedeem}
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
              style={{ borderColor: 'var(--accent-border)' }}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{isEn ? 'Redeem 12-Char Code' : '已领通行码？立即激活'}</span>
            </button>
          </div>
        </div>

        {/* 3 Patronage Tiers */}
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {tiers.map((tier) => {
            const isCurrent = user?.tier === tier.id;
            const cnyPrice = billingCycle === 'yearly' ? tier.yearlyPrice : tier.monthlyPrice;
            const usdPrice = billingCycle === 'yearly' ? tier.usdYearly : tier.usdMonthly;
            const monthlyEq =
              billingCycle === 'yearly' ? Math.round(tier.yearlyPrice / 12) : tier.monthlyPrice;

            return (
              <div
                key={tier.id}
                className="editorial-card relative flex flex-col justify-between rounded-3xl p-6 sm:p-7"
                style={
                  tier.recommended
                    ? {
                        borderColor: 'var(--accent-border)',
                        background:
                          'linear-gradient(180deg, color-mix(in srgb, var(--accent) 9%, var(--bg-card)) 0%, var(--bg-card) 38%)',
                      }
                    : undefined
                }
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-archive text-[11px] tracking-widest text-[var(--text-muted)] uppercase">
                      {tier.enName}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                      style={
                        tier.recommended
                          ? {
                              borderColor: 'var(--accent-border)',
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }
                          : {
                              borderColor: 'var(--border)',
                              backgroundColor: 'var(--bg-subtle)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {tier.recommended && <Sparkles className="h-3 w-3" />}
                      <span>{isCurrent ? '当前通行身份' : tier.badgeText}</span>
                    </span>
                  </div>

                  <h3 className="mt-3 font-serif-editorial text-2xl font-semibold text-[var(--text)]">
                    {isEn ? tier.enName : tier.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {isEn ? tier.taglineEn || tier.tagline : tier.tagline}
                  </p>

                  <div
                    className="mt-6 flex items-baseline gap-2 border-b pb-6"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span className="font-mono-archive text-3xl font-semibold text-[var(--text)]">
                      {isEn ? `$${usdPrice}` : `¥${cnyPrice}`}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      / {billingCycle === 'yearly' ? (isEn ? 'year' : '年') : isEn ? 'mo' : '月'}
                    </span>
                    <span className="ml-auto font-mono-archive text-[11px] text-[var(--accent)]">
                      {isEn
                        ? `≈ ¥${cnyPrice}`
                        : billingCycle === 'yearly'
                          ? `折合 ¥${monthlyEq}/月`
                          : '无自动扣费'}
                    </span>
                  </div>

                  <ul className="mt-6 space-y-3">
                    {tier.perks.map((perk) => (
                      <li
                        key={perk}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--text-secondary)]"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => onSelectTier(tier.id, billingCycle)}
                    className="w-full rounded-full py-3 text-sm font-medium transition-all hover:brightness-110 cursor-pointer"
                    style={
                      isCurrent
                        ? {
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text)',
                            border: '1px solid var(--border-strong)',
                          }
                        : tier.recommended
                          ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                          : {
                              backgroundColor: 'transparent',
                              color: 'var(--text)',
                              border: '1px solid var(--border-strong)',
                            }
                    }
                  >
                    {isCurrent
                      ? `已加入「${tier.name}」· 续期或升级`
                      : user && user.tier !== 'free'
                        ? `切换为「${tier.name}」`
                        : isEn
                          ? `Get ${tier.enName} Pass`
                          : `领取「${tier.name}」通行码`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* One-time AI Compute Boost / Coffee Bar */}
        <form onSubmit={handleCoffee} className="editorial-card mt-8 rounded-3xl p-6 sm:p-8">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
                <Coffee className="h-4 w-4" />
                <span>随心充算力 / 请喝咖啡</span>
              </div>
              <h3 className="mt-2 font-serif-editorial text-xl font-semibold text-[var(--text)]">
                不想办会员？也可以随手给 UP 主充一管抽卡积分
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                留下一句催更寄语直接登上同行者墙，帮下一集《附身 APP》多抽几个好镜头。
              </p>
            </div>

            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                {COFFEE_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCoffeeAmount(amt)}
                    className="rounded-full border px-4 py-1.5 font-mono-archive text-xs font-medium transition-colors cursor-pointer"
                    style={
                      coffeeAmount === amt
                        ? {
                            borderColor: 'var(--accent-border)',
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }
                        : { borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                    }
                  >
                    ¥{amt}
                  </button>
                ))}
                <div
                  className="flex items-center gap-1.5 rounded-full border px-3 py-1"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="font-mono-archive text-xs text-[var(--text-muted)]">¥</span>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={coffeeAmount}
                    onChange={(e) => setCoffeeAmount(Math.max(1, Number(e.target.value) || 1))}
                    className="w-16 bg-transparent font-mono-archive text-xs text-[var(--text)] outline-none"
                    aria-label="自定义金额"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  value={coffeeName}
                  onChange={(e) => setCoffeeName(e.target.value)}
                  placeholder="你的称呼（选填）"
                  className="rounded-xl border px-3.5 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)] sm:col-span-4"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
                <input
                  type="text"
                  value={coffeeMsg}
                  onChange={(e) => setCoffeeMsg(e.target.value)}
                  placeholder="留一句催更寄语（如：坐等第 28 集！）"
                  className="rounded-xl border px-3.5 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)] sm:col-span-5"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
                <button
                  type="submit"
                  disabled={sendingCoffee}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-medium transition-all hover:brightness-110 disabled:opacity-50 sm:col-span-3 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                >
                  <Coffee className="h-3.5 w-3.5" />
                  <span>{sendingCoffee ? '送出中...' : `充算力 ¥${coffeeAmount}`}</span>
                </button>
              </div>
            </div>
          </div>
        </form>

        <div
          className="mt-6 flex items-start gap-2.5 rounded-2xl border px-5 py-4 text-xs text-[var(--text-secondary)]"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sage)]" />
          <span className="leading-relaxed">{paymentConfig.domesticNotice}</span>
        </div>
      </div>
    </section>
  );
}
