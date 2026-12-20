import { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  KeyRound,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { AiProduct, Lang, TierId } from '../types/site';
import { TIER_META, getTierBadgeStyle } from '../lib/tiers';

interface AiProductsSectionProps {
  products: AiProduct[];
  lang: Lang;
  onJoinTier: (tierId: Exclude<TierId, 'free'>) => void;
  onNotify: (msg: string) => void;
}

const DEMO_NODES = {
  start: {
    scene: 'SCENE 01 · 23:42 · 雨后海滨站台',
    text: '广播响起三秒后，你低头看向手中的车票——原本属于右手的折痕，此刻正被你用左手熟练抚平。对面长椅上，那个穿着你风衣的陌生人缓缓抬起头，冲你露出了一抹极其熟悉的微笑。',
    choices: [
      { id: 'mirror', label: '转向身旁的玻璃橱窗，确认此刻镜中人的眼神', next: 'mirror', locked: false },
      { id: 'pocket', label: '翻开大衣内袋，核对不属于你的那张站务通行证', next: 'pocket', locked: false },
      { id: 'hidden', label: '【同行者隐藏分支】直接说出十年前那卷 107.4 磁带的编号', next: 'hidden', locked: true },
    ],
  },
  mirror: {
    scene: 'BRANCH A · 镜面延迟 0.6 秒',
    text: '潮湿的橱窗玻璃里映出一张陌生的成年女性面孔，但当你抬起左手整理衣领时，玻璃里的倒影却慢了半拍才跟上动作——像是原主人的残余意识正隔着玻璃向你传递暗号。',
    choices: [],
  },
  pocket: {
    scene: 'BRANCH B · 伪装档案卡',
    text: '内袋里夹着一张印有「境象档案馆 · 临时拟态测试 04」的硬质纸卡，背面用你的字迹写着一行小字：“如果现在读到这句话的是你，千万别在终点站之前下车。”',
    choices: [],
  },
  hidden: {
    scene: 'TRUE BRANCH · 频率 107.4 交汇',
    text: '你脱口报出磁带编号的瞬间，对面长椅上的人收敛了微笑——雨声骤然退去，站台灯光逐盏转暗。原来这场意识置换并非意外，而是你们两人在七天前共同签署的「镜面协议」第一阶段。',
    choices: [],
  },
} as const;

export function AiProductsSection({
  products,
  lang,
  onJoinTier,
  onNotify,
}: AiProductsSectionProps) {
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoProduct, setDemoProduct] = useState<AiProduct | null>(null);
  const [nodeKey, setNodeKey] = useState<keyof typeof DEMO_NODES>('start');
  const isEn = lang === 'en';
  const isJa = lang === 'ja';

  const handleAction = (product: AiProduct) => {
    if (!product.unlocked) {
      onJoinTier(product.minTier === 'free' ? 'companion' : product.minTier);
      return;
    }
    if (product.actionType === 'interactive-demo') {
      setDemoProduct(product);
      setNodeKey('start');
      setDemoOpen(true);
    } else {
      onNotify(`已为你准备好「${product.name}」双线下载包（国内直连 / Global R2）`);
    }
  };

  const activeNode = DEMO_NODES[nodeKey];

  return (
    <section
      id="lab"
      className="border-t py-16 sm:py-24"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 font-mono-archive text-xs tracking-[0.22em] text-[var(--accent)] uppercase">
              <Cpu className="h-3.5 w-3.5" />
              <span>03 · AI LAB & INTERACTIVE PRODUCTS</span>
            </div>
            <h2 className="mt-2.5 font-serif-editorial text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              {isJa
                ? 'オリジナルAIツール & インタラクティブ工房'
                : isEn
                  ? 'Original AI Products & Interactive Lab'
                  : 'AI 实验产品与互动工坊'}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {isJa
                ? 'AIドラマ本編だけでなく、自作マルチエージェント脚本ツール、Web分岐アドベンチャー、キャラクター一貫性ワークフローもサポーター限定で継続提供しています。'
                : isEn
                  ? 'Beyond short films, patronage also sustains our original interactive story engines, local consistency pipelines, and soundscape tools.'
                  : '除了独立 AI 短片，赞助同样用于持续迭代我们的原创互动叙事引擎、角色一致性工作流套件与心理声景工具——看片之外，也能亲手玩、拿去用。'}
            </p>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {products.map((prod) => {
            const tierMeta = TIER_META[prod.minTier];
            return (
              <div
                key={prod.id}
                className="editorial-card flex flex-col justify-between overflow-hidden rounded-3xl"
              >
                <div>
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <img
                      src={prod.cover}
                      alt={prod.name}
                      className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="rounded-full bg-black/65 px-2.5 py-1 font-mono-archive text-[10px] text-[#f2ece1] backdrop-blur-md">
                        {prod.code} · {prod.version}
                      </span>
                    </div>
                    <div className="absolute top-3 right-3">
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-[10px] font-medium backdrop-blur-md"
                        style={getTierBadgeStyle(prod.minTier)}
                      >
                        {prod.unlocked
                          ? prod.minTier === 'free'
                            ? '公测可用'
                            : `${tierMeta.name}已解锁`
                          : `${tierMeta.name}专属`}
                      </span>
                    </div>
                    <div className="absolute inset-x-4 bottom-3 text-[11px] font-medium text-[#ebb973]">
                      {prod.status}
                    </div>
                  </div>

                  <div className="p-6">
                    <div className="font-mono-archive text-[11px] text-[var(--text-muted)]">
                      {prod.category} · {prod.enName}
                    </div>
                    <h3 className="mt-1.5 font-serif-editorial text-xl font-semibold text-[var(--text)]">
                      {prod.name}
                    </h3>
                    <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {prod.summary}
                    </p>

                    <ul className="mt-4 space-y-2">
                      {prod.features.map((f) => (
                        <li
                          key={f}
                          className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-secondary)]"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-6 pb-6">
                  <button
                    type="button"
                    onClick={() => handleAction(prod)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-medium transition-all hover:brightness-110 cursor-pointer"
                    style={
                      prod.unlocked
                        ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                        : {
                            backgroundColor: 'transparent',
                            color: 'var(--accent)',
                            border: '1px solid var(--accent-border)',
                          }
                    }
                  >
                    {prod.unlocked ? (
                      prod.actionType === 'interactive-demo' ? (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )
                    ) : (
                      <KeyRound className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {prod.unlocked ? prod.actionLabel : `成为「${tierMeta.name}」解锁此产品`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Mini Interactive Branching Fiction Demo Modal */}
      {demoOpen && demoProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => setDemoOpen(false)}
        >
          <div
            className="relative w-full max-w-2xl overflow-hidden rounded-3xl border p-6 shadow-2xl sm:p-8"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-mono-archive text-[11px] tracking-widest text-[var(--accent)] uppercase">
                  {demoProduct.code} · INTERACTIVE ENGINE PREVIEW
                </div>
                <h3 className="mt-1 font-serif-editorial text-xl font-semibold text-[var(--text)]">
                  {demoProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDemoOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border text-[var(--text-secondary)] cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              className="mt-5 rounded-2xl border p-5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="font-mono-archive text-[11px] text-[var(--accent)]">
                {activeNode.scene}
              </div>
              <p className="mt-3 text-sm leading-[1.9] text-[var(--text)]">{activeNode.text}</p>
            </div>

            {activeNode.choices.length > 0 ? (
              <div className="mt-5 space-y-2.5">
                {activeNode.choices.map((c) => {
                  const locked = c.locked && !demoProduct.fullUnlocked;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          setDemoOpen(false);
                          onJoinTier('companion');
                        } else {
                          setNodeKey(c.next);
                        }
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-xs transition-all hover:border-[var(--accent-border)] cursor-pointer"
                      style={{
                        borderColor: locked ? 'var(--accent-border)' : 'var(--border)',
                        backgroundColor: locked ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                        color: 'var(--text)',
                      }}
                    >
                      <span>{c.label}</span>
                      {locked ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[var(--accent)]">
                          <KeyRound className="h-3 w-3" />
                          <span>同行者解锁</span>
                        </span>
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-muted)]">
                  演示片段结束 · 可重置尝试另一条分支视角
                </span>
                <button
                  type="button"
                  onClick={() => setNodeKey('start')}
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium text-[var(--accent)] cursor-pointer"
                  style={{ borderColor: 'var(--accent-border)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>重新选择分支</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
