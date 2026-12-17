import { useEffect, useState } from 'react';
import {
  Ban,
  Copy,
  CreditCard,
  FilePlus2,
  Film,
  KeyRound,
  Plus,
  Save,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  AdminOrder,
  AdminRedeemCode,
  PaymentConfig,
  SiteConfig,
  TierId,
} from '../types/site';
import { api } from '../lib/api';
import { TIER_META } from '../lib/tiers';

interface CreatorStudioModalProps {
  open: boolean;
  site: SiteConfig;
  paymentConfig: PaymentConfig;
  onClose: () => void;
  onUpdateSite: (payload: Record<string, unknown>) => Promise<void>;
  onUpdatePaymentConfig: (payload: {
    channels: Array<{ id: string; checkoutBaseUrl: string; enabled: boolean }>;
  }) => Promise<void>;
  onCreatePost: (payload: {
    title: string;
    excerpt?: string;
    body: string;
    minTier: TierId;
    tags?: string[];
  }) => Promise<void>;
  onCreateWork: (payload: {
    title: string;
    enTitle?: string;
    series: string;
    category: 'film' | 'cut' | 'process';
    duration: string;
    aspectRatio: string;
    minTier: TierId;
    summary: string;
    directorNote?: string;
    cover: string;
  }) => Promise<void>;
  onNotify: (msg: string) => void;
}

const COVER_PRESETS = [
  { label: '海岸暮色站台', url: './images/work-echoes.jpg' },
  { label: '雨夜磁带窗台', url: './images/work-soundscape.jpg' },
  { label: '黄昏过街天桥', url: './images/work-overpass.jpg' },
  { label: '暗房分镜手稿', url: './images/work-archive.jpg' },
  { label: '深夜剪辑台', url: './images/hero-studio.jpg' },
];

export function CreatorStudioModal({
  open,
  site,
  paymentConfig,
  onClose,
  onUpdateSite,
  onUpdatePaymentConfig,
  onCreatePost,
  onCreateWork,
  onNotify,
}: CreatorStudioModalProps) {
  const [tab, setTab] = useState<'site' | 'payments' | 'codes' | 'post' | 'work'>('site');
  const [saving, setSaving] = useState(false);

  // Site fields
  const [brandName, setBrandName] = useState(site.brandName);
  const [creatorName, setCreatorName] = useState(site.creatorName);
  const [location, setLocation] = useState(site.location);
  const [statusBadge, setStatusBadge] = useState(site.statusBadge);
  const [headline, setHeadline] = useState(site.headline);
  const [subheadline, setSubheadline] = useState(site.subheadline);
  const [targetCny, setTargetCny] = useState(site.monthlyGoal.targetCny);
  const [email, setEmail] = useState(site.email);

  // Payment channel URLs
  const [channelDrafts, setChannelDrafts] = useState<
    Array<{ id: string; name: string; webhookPath: string; checkoutBaseUrl: string; enabled: boolean }>
  >([]);

  // Redeem codes & orders
  const [codes, setCodes] = useState<AdminRedeemCode[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [genTier, setGenTier] = useState<Exclude<TierId, 'free'>>('companion');
  const [genDays, setGenDays] = useState(30);
  const [genCount, setGenCount] = useState(5);
  const [genNote, setGenNote] = useState('老群首批直通码');

  // New Post
  const [postTitle, setPostTitle] = useState('');
  const [postTier, setPostTier] = useState<TierId>('lightkeeper');
  const [postTags, setPostTags] = useState('创作进行时, 幕后记录');
  const [postBody, setPostBody] = useState('');

  // New Work
  const [workTitle, setWorkTitle] = useState('');
  const [workEnTitle, setWorkEnTitle] = useState('');
  const [workSeries, setWorkSeries] = useState('possession');
  const [workCategory, setWorkCategory] = useState<'film' | 'cut' | 'process'>('cut');
  const [workDuration, setWorkDuration] = useState('09:30');
  const [workRatio, setWorkRatio] = useState('2.39:1');
  const [workTier, setWorkTier] = useState<TierId>('companion');
  const [workCover, setWorkCover] = useState('./images/work-overpass.jpg');
  const [workSummary, setWorkSummary] = useState('');
  const [workNote, setWorkNote] = useState('');

  const refreshAdminOverview = async () => {
    try {
      const ov = await api.adminOverview();
      setCodes(ov.codes);
      setOrders(ov.orders);
    } catch {
      // ignore if protected
    }
  };

  useEffect(() => {
    if (open) {
      setBrandName(site.brandName);
      setCreatorName(site.creatorName);
      setLocation(site.location);
      setStatusBadge(site.statusBadge);
      setHeadline(site.headline);
      setSubheadline(site.subheadline);
      setTargetCny(site.monthlyGoal.targetCny);
      setEmail(site.email);
      setChannelDrafts(
        paymentConfig.channels.map((c) => ({
          id: c.id,
          name: c.name,
          webhookPath: c.webhookPath,
          checkoutBaseUrl: c.checkoutBaseUrl,
          enabled: c.enabled,
        })),
      );
      refreshAdminOverview();
    }
  }, [open, site, paymentConfig]);

  if (!open) return null;

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateSite({
        brandName,
        creatorName,
        location,
        statusBadge,
        headline,
        subheadline,
        targetCny,
        email,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePayments = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdatePaymentConfig({
        channels: channelDrafts.map((c) => ({
          id: c.id,
          checkoutBaseUrl: c.checkoutBaseUrl,
          enabled: c.enabled,
        })),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.adminGenerateCodes({
        tierId: genTier,
        durationDays: genDays,
        count: genCount,
        note: genNote,
      });
      await refreshAdminOverview();
      onNotify(`已成功批量生成 ${res.created.length} 个 12 位通行码`);
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeCode = async (code: string) => {
    await api.adminRevokeCode(code);
    await refreshAdminOverview();
    onNotify(`已作废通行码 ${code}`);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(`已复制通行码：${code}`);
    } catch {
      onNotify(code);
    }
  };

  const handleExportActiveCodes = async () => {
    const activeList = codes.filter((c) => c.status === 'active').map((c) => c.code);
    if (activeList.length === 0) {
      onNotify('当前没有可用的未核销通行码，请先批量生成');
      return;
    }
    const plainText = activeList.join('\n');
    try {
      await navigator.clipboard.writeText(plainText);
      onNotify(`已复制 ${activeList.length} 条纯文本卡密（一行一个，可直接粘贴进微店/面包多/闲鱼自动发货库）`);
    } catch {
      onNotify(`可用卡密：${activeList.slice(0, 3).join(', ')}...`);
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;
    setSaving(true);
    try {
      await onCreatePost({
        title: postTitle.trim(),
        body: postBody.trim(),
        minTier: postTier,
        tags: postTags
          .split(/[,，]/)
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setPostTitle('');
      setPostBody('');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workTitle.trim() || !workSummary.trim()) return;
    setSaving(true);
    try {
      await onCreateWork({
        title: workTitle.trim(),
        enTitle: workEnTitle.trim() || 'Studio Archive',
        series: workSeries,
        category: workCategory,
        duration: workDuration.trim() || '08:00',
        aspectRatio: workRatio.trim() || '2.39:1',
        minTier: workTier,
        summary: workSummary.trim(),
        directorNote: workNote.trim() || workSummary.trim(),
        cover: workCover,
      });
      setWorkTitle('');
      setWorkEnTitle('');
      setWorkSummary('');
      setWorkNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border shadow-2xl"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
            <div>
              <h3 className="font-serif-editorial text-base font-semibold text-[var(--text)]">
                创作者生产工作台（SQLite WAL 实时持久化）
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                配置全球收款通道链接、批量签发 12 位通行码、查看订单流水与发布档案
              </p>
            </div>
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
          className="flex flex-wrap gap-1.5 border-b px-6 py-3 text-xs"
          style={{ borderColor: 'var(--border)' }}
        >
          {[
            { id: 'site', label: '站点与回血目标', icon: SlidersHorizontal },
            { id: 'payments', label: '小店链接配置', icon: CreditCard },
            { id: 'codes', label: `卡密导出与订单 (${codes.length})`, icon: KeyRound },
            { id: 'post', label: '发布手记', icon: FilePlus2 },
            { id: 'work', label: '上架竖屏短剧', icon: Film },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium cursor-pointer"
                style={
                  active
                    ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {tab === 'site' && (
            <form onSubmit={handleSaveSite} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">剧场 / 站点名称</label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">创作者署名</label>
                  <input
                    type="text"
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">定位副标</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">
                    月度创作补给目标（元）
                  </label>
                  <input
                    type="number"
                    min={500}
                    value={targetCny}
                    onChange={(e) => setTargetCny(Number(e.target.value) || 5000)}
                    className="w-full rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">顶部实时制作状态</label>
                <input
                  type="text"
                  value={statusBadge}
                  onChange={(e) => setStatusBadge(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">首屏主标题</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">首屏简介</label>
                <textarea
                  rows={3}
                  value={subheadline}
                  onChange={(e) => setSubheadline(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">官方联系 / 售后邮箱</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? '保存中...' : '保存站点资料'}</span>
              </button>
            </form>
          )}

          {tab === 'payments' && (
            <form onSubmit={handleSavePayments} className="space-y-4 text-xs">
              <div
                className="rounded-2xl border p-4 leading-relaxed text-[var(--text-secondary)]"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
              >
                在这里填入你自己的个人微店 / 面包多 / 淘宝个人店 / 闲鱼商品链接；然后在「卡密导出与订单」里一键批量生成并复制纯文本卡密，粘进店铺自动发货库即可零人工运行！
              </div>

              {channelDrafts.map((ch, idx) => (
                <div
                  key={ch.id}
                  className="space-y-2.5 rounded-2xl border p-4"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--text)]">{ch.name}</span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ch.enabled}
                        onChange={(e) =>
                          setChannelDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, enabled: e.target.checked } : item,
                            ),
                          )
                        }
                      />
                      <span>启用此通道</span>
                    </label>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
                      收款跳转链接（Hosted Checkout URL）
                    </label>
                    <input
                      type="url"
                      value={ch.checkoutBaseUrl}
                      onChange={(e) =>
                        setChannelDrafts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, checkoutBaseUrl: e.target.value } : item,
                          ),
                        )
                      }
                      className="w-full rounded-xl border px-3 py-2 font-mono-archive text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                    />
                  </div>

                  <div className="flex items-center justify-between font-mono-archive text-[11px] text-[var(--text-muted)]">
                    <span>Webhook 回调端点：https://你的域名{ch.webhookPath}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(ch.webhookPath)}
                      className="text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      复制路径
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? '保存中...' : '保存收款通道配置'}</span>
              </button>
            </form>
          )}

          {tab === 'codes' && (
            <div className="space-y-6 text-xs">
              <form
                onSubmit={handleGenerateCodes}
                className="space-y-3 rounded-2xl border p-4"
                style={{ borderColor: 'var(--accent-border)', backgroundColor: 'var(--accent-soft)' }}
              >
                <div className="font-medium text-[var(--text)]">
                  批量签发 12 位同行通行码（适合跨渠道交付、老群老粉迁移与客服补发）
                </div>
                <div className="grid gap-2.5 sm:grid-cols-4">
                  <select
                    value={genTier}
                    onChange={(e) => setGenTier(e.target.value as Exclude<TierId, 'free'>)}
                    className="rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                  >
                    <option value="lightkeeper">点灯人</option>
                    <option value="companion">同行者</option>
                    <option value="coproducer">联合出品人</option>
                  </select>
                  <select
                    value={genDays}
                    onChange={(e) => setGenDays(Number(e.target.value))}
                    className="rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                  >
                    <option value={30}>30 天 (月度)</option>
                    <option value={90}>90 天 (季度)</option>
                    <option value={365}>365 天 (年度)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={genCount}
                    onChange={(e) => setGenCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                    placeholder="数量"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>生成 {genCount} 个</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={genNote}
                  onChange={(e) => setGenNote(e.target.value)}
                  placeholder="批次备注（如：Unifans 12月批次 / 老群迁移）"
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                />
              </form>

              {/* Active / Used Codes List */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--text)]">最近签发的 12 位通行码</span>
                  <button
                    type="button"
                    onClick={handleExportActiveCodes}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    style={{ borderColor: 'var(--accent-border)' }}
                  >
                    <Copy className="h-3 w-3" />
                    <span>一键复制全部可用卡密（导进小店自动发货）</span>
                  </button>
                </div>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {codes.map((c) => (
                    <div
                      key={c.code}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-archive font-semibold text-[var(--accent)]">
                          {c.code}
                        </span>
                        <span className="text-[var(--text)]">
                          {TIER_META[c.tierId].name} · {c.durationDays}天
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px]"
                          style={{
                            backgroundColor:
                              c.status === 'active' ? 'var(--sage-soft)' : 'var(--bg-subtle)',
                            color: c.status === 'active' ? 'var(--sage)' : 'var(--text-muted)',
                          }}
                        >
                          {c.status === 'active'
                            ? '可用'
                            : c.status === 'redeemed'
                              ? `已核销 (${c.redeemedByEmail || ''})`
                              : '已作废'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {c.status === 'active' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(c.code)}
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                              <span>复制</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevokeCode(c.code)}
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--terracotta)] hover:underline cursor-pointer"
                            >
                              <Ban className="h-3 w-3" />
                              <span>作废</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Orders Ledger */}
              <div>
                <div className="mb-2 font-medium text-[var(--text)]">
                  最近 SQLite 订单流水 ({orders.length})
                </div>
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between rounded-xl border px-3.5 py-2"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[var(--text)]">{o.label}</div>
                        <div className="font-mono-archive text-[10px] text-[var(--text-muted)]">
                          {o.id} · {o.email} · {o.createdAt.slice(0, 10)}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono-archive font-medium text-[var(--accent)]">
                        {o.amountCny > 0 ? `¥${o.amountCny}` : o.paymentMethod}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'post' && (
            <form onSubmit={handlePublishPost} className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">手记标题</label>
                <input
                  type="text"
                  required
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="例如：《移形车站》EP.02 反转分镜与提示词拆解"
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">可见范围</label>
                  <select
                    value={postTier}
                    onChange={(e) => setPostTier(e.target.value as TierId)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <option value="free">所有人公开阅读</option>
                    <option value="lightkeeper">点灯人及以上</option>
                    <option value="companion">同行者及以上</option>
                    <option value="coproducer">联合出品人专享</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">标签（逗号分隔）</label>
                  <input
                    type="text"
                    value={postTags}
                    onChange={(e) => setPostTags(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">正文内容</label>
                <textarea
                  rows={6}
                  required
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>{saving ? '发布中...' : '立即发布到暗房手记'}</span>
              </button>
            </form>
          )}

          {tab === 'work' && (
            <form onSubmit={handlePublishWork} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">作品标题</label>
                  <input
                    type="text"
                    required
                    value={workTitle}
                    onChange={(e) => setWorkTitle(e.target.value)}
                    placeholder="例如：镜面协议 · EP.05 粗剪"
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">英文副题</label>
                  <input
                    type="text"
                    value={workEnTitle}
                    onChange={(e) => setWorkEnTitle(e.target.value)}
                    placeholder="Mirror Protocol — Episode 05"
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">所属系列</label>
                  <select
                    value={workSeries}
                    onChange={(e) => setWorkSeries(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <option value="possession">意识移形 · 附身</option>
                    <option value="hypnosis">催眠与记忆悬疑</option>
                    <option value="disguise">拟态与身份伪装</option>
                    <option value="pipeline">AI 工作流与分镜</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">开放身份</label>
                  <select
                    value={workTier}
                    onChange={(e) => setWorkTier(e.target.value as TierId)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <option value="free">公开放映（免费）</option>
                    <option value="lightkeeper">点灯人及以上</option>
                    <option value="companion">同行者及以上</option>
                    <option value="coproducer">联合出品人专享</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">时长 / 规格</label>
                  <input
                    type="text"
                    value={workDuration}
                    onChange={(e) => setWorkDuration(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">封面剧照</label>
                  <select
                    value={workCover}
                    onChange={(e) => setWorkCover(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {COVER_PRESETS.map((c) => (
                      <option key={c.url} value={c.url}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">分类</label>
                  <select
                    value={workCategory}
                    onChange={(e) => setWorkCategory(e.target.value as 'film' | 'cut' | 'process')}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <option value="film">公开成片</option>
                    <option value="cut">导演剪辑版</option>
                    <option value="process">工作流与手记</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">画幅比例</label>
                  <input
                    type="text"
                    value={workRatio}
                    onChange={(e) => setWorkRatio(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">简介</label>
                <textarea
                  rows={2}
                  required
                  value={workSummary}
                  onChange={(e) => setWorkSummary(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[var(--text-secondary)]">导演手记</label>
                <textarea
                  rows={3}
                  value={workNote}
                  onChange={(e) => setWorkNote(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
              >
                <Film className="h-3.5 w-3.5" />
                <span>{saving ? '上架中...' : '发布至剧场档案'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
