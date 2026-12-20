import { useState } from 'react';
import {
  Archive,
  Check,
  Coffee,
  Cpu,
  ExternalLink,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  BillingCycle,
  CurrentUser,
  Lang,
  PaymentConfig,
  SiteConfig,
  TierDefinition,
  TierId,
} from '../types/site';

interface PatronageSectionProps {
  site: SiteConfig;
  paymentConfig: PaymentConfig;
  tiers: TierDefinition[];
  user: CurrentUser | null;
  lang: Lang;
  onSelectTier: (tierId: Exclude<TierId, 'free'>, billingCycle: BillingCycle) => void;
  onOpenRedeem: () => void;
  onSendCoffee: (payload: { name: string; amount: number; message: string }) => Promise<void>;
  onNotify: (msg: string) => void;
}

interface ExtraOffer {
  id: string;
  tag: string;
  title: string;
  priceLabel: string;
  unitLabel: string;
  summary: string;
  highlights: string[];
  guardrail: string;
  ctaLabel: string;
  icon: 'wand' | 'archive' | 'cpu';
}

const EXTRA_OFFERS: ExtraOffer[] = [
  {
    id: 'co-create-slot',
    tag: '每月限量 2 席 · 灵感共创',
    title: '单集脑洞共创冠名席',
    priceLabel: '¥599',
    unitLabel: '/ 席（当月拍进正片或番外）',
    summary:
      '你出原创脑洞设定（道具规则 / 身份反转桥段 / 成年原创人设），我将其拍进当月 4 集正片或 3 分钟特别番外，零等待排队。',
    highlights: [
      '成片片头与片尾独立署名「本集脑洞灵感赞助：你的称呼」',
      '赠送该集 4K 纯净无水印母带 + 幕后分镜与定妆原图包',
      '额外附赠 90 天「超前出品会员」通行码（价值 ¥268）',
    ],
    guardrail:
      '创作边界：仅限 100% 虚构原创、成年角色设定与严格非露骨（SFW）奇幻脑洞；不接真人照片、不接侵权第三方 IP，制作人保留最终镜头节奏与剪辑权。',
    ctaLabel: '查看席位细则 / 去小店预约',
    icon: 'wand',
  },
  {
    id: 'season1-archive',
    tag: '永久绑号 · 会员享 4.5 折',
    title: '《附身 APP》第 1 季 27 集典藏卷',
    priceLabel: '¥128',
    unitLabel: '/ 永久解锁卡（在籍会员 ¥58）',
    summary:
      '想补看早期完整合集的新粉首选：凭典藏解锁卡（VOL-S1）永久绑定账号，停订月卡也随时能看全 27 集纯净高清完整版。',
    highlights: [
      '完整收录《附身 APP》EP.01–27 纯净无贴纸高清版（永久归档不过期）',
      '打包附赠第 1 季全角色定妆原画集 + 分场提示词复盘笔记',
      '开 ¥98 超前出品 90 天季卡可直接免费获赠本卷（或任选 2 张往期月卷卡）',
    ],
    guardrail:
      '说明：往期典藏卷与月度解锁卡一经核销即永久写入你的云端账号；任意往期单月 4 集卷（如 2026-11）原价 ¥49，在籍会员半价 ¥25。',
    ctaLabel: '查看典藏卡 / 去小店领取',
    icon: 'archive',
  },
  {
    id: 'creator-toolkit',
    tag: '创作者同款工具 · 独立买断',
    title: 'AI 短剧工作流 + 剧本管理器',
    priceLabel: '¥199',
    unitLabel: '/ 买断包（¥98 会员免费含）',
    summary:
      '专门做给想拍同款高一致性 AI 短剧的创作者：带走我的自研多智能体剧本管理器 + 角色锁脸分镜工作流 + 抽卡省积分复盘。',
    highlights: [
      '自研「多智能体剧本管理器」本地开箱版与完整部署文档（React + FastAPI）',
      '27 集实战打磨的 9:16 分镜拆解表、主角锁脸三视图与声线配音工作流',
      '如何把 AI 视频废片率压低一半、控制单集抽卡预算的真实复盘清单',
    ],
    guardrail:
      '提示：已是「¥98 超前出品会员」无需单独购买，可直接在上方「AI 实验产品」区免费下载全部工具与更新包。',
    ctaLabel: '获取工具买断包说明',
    icon: 'cpu',
  },
];

const COFFEE_PRESETS = [19, 30, 66];

export function PatronageSection({
  site,
  paymentConfig,
  tiers,
  user,
  lang,
  onSelectTier,
  onOpenRedeem,
  onSendCoffee,
  onNotify,
}: PatronageSectionProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [activeOffer, setActiveOffer] = useState<ExtraOffer | null>(null);
  const [coffeeAmount, setCoffeeAmount] = useState<number>(30);
  const [coffeeName, setCoffeeName] = useState(user?.name || '');
  const [coffeeMsg, setCoffeeMsg] = useState('');
  const [sendingCoffee, setSendingCoffee] = useState(false);
  const isEn = lang === 'en';
  const primaryShop = paymentConfig.channels.find((c) => c.enabled) || paymentConfig.channels[0];

  const getTierPrice = (tier: TierDefinition, cycle: BillingCycle) => {
    if (cycle === 'yearly') return { cny: tier.yearlyPrice, usd: tier.usdYearly, months: 12 };
    if (cycle === 'quarterly') {
      const qCny = tier.quarterlyPrice ?? Math.round(tier.monthlyPrice * 3 * 0.92);
      const qUsd = tier.usdQuarterly ?? Math.round(tier.usdMonthly * 3 * 0.92);
      return { cny: qCny, usd: qUsd, months: 3 };
    }
    return { cny: tier.monthlyPrice, usd: tier.usdMonthly, months: 1 };
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      onNotify(`已复制站长联系邮箱：${site.email}`);
    } catch {
      onNotify(`联系邮箱：${site.email}`);
    }
  };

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
              ? 'Subscribe Live for the Best Rate, or Collect Past Monthly Volumes'
              : '当月订阅看新剧最划算 · 往期月卷会员半价 / 活动赠卡永久入库'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {isEn
              ? 'Active members get the current 4-episode monthly volume at the lowest rate + 50% off past archive volumes. Zero auto-billing — if a month goes on hiatus, nobody gets charged.'
              : '作品按月归档、无自动扣费套路：当月订阅 ¥30 看当期 4 集最省钱（有事休刊绝不白扣钱）；错过月份支持用月度解锁卡或活动赠卡永久绑定账号。'}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px]">
            {[
              '按月归档 · 当月订阅最优惠',
              '有事休刊不扣费 · 无自动续费',
              '往期月卷会员半价 / 活动赠卡',
              '核销解锁卡永久绑号不过期',
            ].map(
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
              {(
                [
                  { id: 'monthly', zh: '按月 (30天)', en: 'Monthly' },
                  { id: 'quarterly', zh: '季卡推荐 (90天 · 省10%)', en: 'Quarterly (-10%)' },
                  { id: 'yearly', zh: '年卡 (省2个月)', en: 'Yearly (-17%)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setBillingCycle(item.id)}
                  className="rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer"
                  style={
                    billingCycle === item.id
                      ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                      : { color: 'var(--text-secondary)' }
                  }
                >
                  {isEn ? item.en : item.zh}
                </button>
              ))}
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
            const { cny: cnyPrice, usd: usdPrice, months } = getTierPrice(tier, billingCycle);
            const monthlyEq = Math.round(cnyPrice / months);
            const unitText =
              billingCycle === 'yearly'
                ? isEn
                  ? 'year'
                  : '年'
                : billingCycle === 'quarterly'
                  ? isEn
                    ? '90 days'
                    : '季 (90天)'
                  : isEn
                    ? 'mo'
                    : '月 (30天)';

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
                    <span className="text-xs text-[var(--text-muted)]">/ {unitText}</span>
                    <span className="ml-auto font-mono-archive text-[11px] text-[var(--accent)]">
                      {isEn
                        ? `≈ ¥${cnyPrice}`
                        : billingCycle === 'monthly'
                          ? '无自动扣费'
                          : `折合 ¥${monthlyEq}/月`}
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

        {/* Expanded High-Margin Offerings: Story Co-Creation Slot, Season 1 Archive Pass, AI Toolkit */}
        <div className="mt-10">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="font-mono-archive text-[11px] tracking-[0.2em] text-[var(--accent)] uppercase">
                CO-CREATION & COLLECTOR PACKS
              </div>
              <h3 className="mt-1 font-serif-editorial text-xl font-semibold text-[var(--text)]">
                {isEn
                  ? 'Limited Story Co-Creation, Season Pass & Creator Toolkit'
                  : '更多轻资产共创席位、老季买断与创作者同款工具'}
              </h3>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              均走小店自动发码或站长直连确认 · 零额外繁琐流程
            </span>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {EXTRA_OFFERS.map((offer) => {
              const Icon =
                offer.icon === 'wand' ? Wand2 : offer.icon === 'archive' ? Archive : Cpu;
              return (
                <div
                  key={offer.id}
                  className="editorial-card flex flex-col justify-between rounded-3xl p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
                        style={{
                          borderColor: 'var(--accent-border)',
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{offer.tag}</span>
                      </span>
                    </div>

                    <h4 className="mt-3.5 font-serif-editorial text-lg font-semibold text-[var(--text)]">
                      {offer.title}
                    </h4>

                    <div className="mt-2.5 flex items-baseline gap-1.5">
                      <span className="font-mono-archive text-2xl font-semibold text-[var(--accent)]">
                        {offer.priceLabel}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {offer.unitLabel}
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {offer.summary}
                    </p>

                    <ul className="mt-4 space-y-2">
                      {offer.highlights.map((h) => (
                        <li
                          key={h}
                          className="flex items-start gap-2 text-[11px] leading-relaxed text-[var(--text-secondary)]"
                        >
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveOffer(offer)}
                    className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] cursor-pointer"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <span>{offer.ctaLabel}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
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

      {/* Special Offer Detail Modal */}
      {activeOffer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => setActiveOffer(null)}
        >
          <div
            className="relative w-full max-w-lg rounded-3xl border p-6 shadow-2xl sm:p-7"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveOffer(null)}
              className="absolute top-5 right-5 inline-flex h-8 w-8 items-center justify-center rounded-full border text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="font-mono-archive text-[11px] tracking-widest text-[var(--accent)] uppercase">
              {activeOffer.tag}
            </div>
            <h3 className="mt-2 font-serif-editorial text-2xl font-semibold text-[var(--text)]">
              {activeOffer.title}
            </h3>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono-archive text-2xl font-semibold text-[var(--accent)]">
                {activeOffer.priceLabel}
              </span>
              <span className="text-xs text-[var(--text-muted)]">{activeOffer.unitLabel}</span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {activeOffer.summary}
            </p>

            <ul className="mt-4 space-y-2.5 rounded-2xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}>
              {activeOffer.highlights.map((h) => (
                <li
                  key={h}
                  className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text)]"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>

            <div
              className="mt-4 flex items-start gap-2 rounded-2xl border p-3.5 text-[11px] leading-relaxed text-[var(--text-secondary)]"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sage)]" />
              <span>{activeOffer.guardrail}</span>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {primaryShop && (
                <a
                  href={primaryShop.checkoutBaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-medium transition-all hover:brightness-110"
                  style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>前往小店自助下单</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  const id = activeOffer.id;
                  setActiveOffer(null);
                  if (id === 'co-create-slot') {
                    handleCopyEmail();
                  } else {
                    onOpenRedeem();
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                {activeOffer.id === 'co-create-slot' ? (
                  <>
                    <Mail className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>复制站长邮箱先对脑洞</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>已有 12 位码去激活</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
