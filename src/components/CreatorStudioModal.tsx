import { useEffect, useState } from 'react';
import {
  Ban,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FilePlus2,
  Film,
  KeyRound,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
  X,
} from 'lucide-react';
import type {
  AdminOrder,
  AdminRedeemCode,
  ArchiveWork,
  PaymentConfig,
  SiteConfig,
  TierId,
  WorkAccessMode,
} from '../types/site';
import { ApiError, api, setStoredAdminPin } from '../lib/api';
import { TIER_META } from '../lib/tiers';

interface CreatorStudioModalProps {
  open: boolean;
  site: SiteConfig;
  works: ArchiveWork[];
  paymentConfig: PaymentConfig;
  adminPinRequired: boolean;
  adminUnlocked: boolean;
  onAdminUnlockChange: (unlocked: boolean) => void;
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
    volumeId?: string;
    volumeLabel?: string;
    accessMode?: WorkAccessMode;
    archivePriceCny?: number;
    memberArchivePriceCny?: number;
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
  works,
  paymentConfig,
  adminPinRequired,
  adminUnlocked,
  onAdminUnlockChange,
  onClose,
  onUpdateSite,
  onUpdatePaymentConfig,
  onCreatePost,
  onCreateWork,
  onNotify,
}: CreatorStudioModalProps) {
  const [tab, setTab] = useState<'site' | 'payments' | 'codes' | 'post' | 'work'>('site');
  const [saving, setSaving] = useState(false);

  // Admin PIN lock state
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState('');
  const isLocked = adminPinRequired && !adminUnlocked;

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
  const [genGrantType, setGenGrantType] = useState<'membership' | 'tickets' | 'volume'>('membership');
  const [genTier, setGenTier] = useState<Exclude<TierId, 'free'>>('companion');
  const [genDays, setGenDays] = useState(30);
  const [genTicketCount, setGenTicketCount] = useState(4);
  const [genVolumeId, setGenVolumeId] = useState('2026-11');
  const [genVolumeLabel, setGenVolumeLabel] = useState('2026年11月卷 (4集完整版)');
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
  const [workDuration, setWorkDuration] = useState('当月 4 集完整版');
  const [workRatio, setWorkRatio] = useState('9:16 竖屏');
  const [workTier, setWorkTier] = useState<TierId>('lightkeeper');
  const [workVolumeId, setWorkVolumeId] = useState('2027-02');
  const [workAccessMode, setWorkAccessMode] = useState<WorkAccessMode>('monthly-window');
  const [workArchivePrice, setWorkArchivePrice] = useState(49);
  const [workMemberPrice, setWorkMemberPrice] = useState(25);
  const [workCover, setWorkCover] = useState('./images/work-overpass.jpg');
  const [workSummary, setWorkSummary] = useState('');
  const [workNote, setWorkNote] = useState('');

  const knownVolumes = works
    .filter((w) => w.volumeId)
    .map((w) => ({ id: w.volumeId!, label: w.volumeLabel || w.title }));

  const handleAdminError = (err: unknown, fallback: string) => {
    if (err instanceof ApiError && err.status === 403) {
      setStoredAdminPin(null);
      onAdminUnlockChange(false);
      setPinError(err.message || '管理口令已失效，请重新输入');
      return;
    }
    onNotify(err instanceof Error ? err.message : fallback);
  };

  const refreshAdminOverview = async () => {
    try {
      const ov = await api.adminOverview();
      setCodes(ov.codes);
      setOrders(ov.orders);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setStoredAdminPin(null);
        onAdminUnlockChange(false);
        setPinError('请先输入管理口令解锁创作者工作台');
      }
    }
  };

  const handleUnlockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    setPinError('');
    setPinBusy(true);
    try {
      await api.adminVerifyPin(pinInput.trim());
      setPinInput('');
      onAdminUnlockChange(true);
      onNotify('创作者工作台已解锁（关闭当前标签页后将自动重新上锁）');
      await refreshAdminOverview();
    } catch (err) {
      setPinError(err instanceof Error ? err.message : '管理口令不正确，请重试');
    } finally {
      setPinBusy(false);
    }
  };

  const handleLockNow = () => {
    setStoredAdminPin(null);
    onAdminUnlockChange(false);
    setCodes([]);
    setOrders([]);
    setPinInput('');
    setPinError('');
    onNotify('已手动锁定创作者工作台');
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
      setPinError('');
      if (!adminPinRequired || adminUnlocked) {
        refreshAdminOverview();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, site, paymentConfig, adminPinRequired, adminUnlocked]);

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
    } catch (err) {
      handleAdminError(err, '保存站点资料失败');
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
    } catch (err) {
      handleAdminError(err, '保存小店链接配置失败');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res =
        genGrantType === 'tickets'
          ? await api.adminGenerateCodes({
              grantType: 'tickets',
              ticketCount: genTicketCount,
              count: genCount,
              note: genNote,
            })
          : genGrantType === 'volume'
            ? await api.adminGenerateCodes({
                grantType: 'volume',
                volumeId: genVolumeId.trim(),
                volumeLabel: genVolumeLabel.trim() || `${genVolumeId.trim()} 月度作品卷`,
                count: genCount,
                note: genNote,
              })
            : await api.adminGenerateCodes({
                grantType: 'membership',
                tierId: genTier,
                durationDays: genDays,
                count: genCount,
                note: genNote,
              });
      await refreshAdminOverview();
      onNotify(
        genGrantType === 'tickets'
          ? `已成功批量生成 ${res.created.length} 张「${genTicketCount} 次放映卡」卡密`
          : genGrantType === 'volume'
            ? `已成功批量生成 ${res.created.length} 张「${genVolumeId}」月度永久解锁卡`
            : `已成功批量生成 ${res.created.length} 个 12 位会员通行码`,
      );
    } catch (err) {
      handleAdminError(err, '生成通行码失败');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeCode = async (code: string) => {
    try {
      await api.adminRevokeCode(code);
      await refreshAdminOverview();
      onNotify(`已作废通行码 ${code}`);
    } catch (err) {
      handleAdminError(err, '作废通行码失败');
    }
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
    } catch (err) {
      handleAdminError(err, '发布手记失败');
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
        duration: workDuration.trim() || '当月 4 集完整版',
        aspectRatio: workRatio.trim() || '9:16 竖屏',
        minTier: workTier,
        volumeId: workVolumeId.trim() || undefined,
        volumeLabel: workVolumeId.trim() ? `${workVolumeId.trim()} 月度作品卷` : undefined,
        accessMode: workAccessMode,
        archivePriceCny: workArchivePrice,
        memberArchivePriceCny: workMemberPrice,
        summary: workSummary.trim(),
        directorNote: workNote.trim() || workSummary.trim(),
        cover: workCover,
      });
      setWorkTitle('');
      setWorkEnTitle('');
      setWorkSummary('');
      setWorkNote('');
    } catch (err) {
      handleAdminError(err, '上架短剧失败');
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
            {isLocked ? (
              <Lock className="h-4 w-4 text-[var(--accent)]" />
            ) : (
              <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
            )}
            <div>
              <h3 className="font-serif-editorial text-base font-semibold text-[var(--text)]">
                创作者生产工作台（云端 D1 / SQLite 实时持久化）
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isLocked
                  ? '已启用服务端管理口令校验 · 仅限站长本人解锁操作'
                  : '配置小店发卡链接、批量签发 12 位通行码、查看订单流水与发布档案'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {adminPinRequired && adminUnlocked && (
              <button
                type="button"
                onClick={handleLockNow}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium text-[var(--sage)] hover:bg-[var(--sage-soft)] cursor-pointer"
                style={{ borderColor: 'color-mix(in srgb, var(--sage) 40%, transparent)' }}
                title="立即清除本次会话解锁状态并上锁"
              >
                <Unlock className="h-3 w-3" />
                <span>已解锁 · 锁定</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isLocked ? (
          <div className="mx-auto max-w-md px-6 py-10">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              <Lock className="h-5 w-5" />
            </div>
            <h4 className="mt-4 text-center font-serif-editorial text-xl font-semibold text-[var(--text)]">
              输入站长管理口令以解锁工作台
            </h4>
            <p className="mt-2 text-center text-xs leading-relaxed text-[var(--text-secondary)]">
              所有发卡、改配置、发布短剧及订单查看接口均在 Cloudflare 服务端强制校验{' '}
              <code className="font-mono-archive text-[var(--accent)]">ADMIN_PIN</code>{' '}
              密钥，访客无法绕过前端访问。
            </p>

            <form onSubmit={handleUnlockPin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs text-[var(--text-secondary)]">
                  管理员口令（ADMIN_PIN）
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    required
                    autoFocus
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="请输入你的工作台管理口令"
                    className="w-full rounded-xl border py-2.5 pr-10 pl-3.5 font-mono-archive text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    aria-label={showPin ? '隐藏口令' : '显示口令'}
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {pinError && (
                <div className="rounded-xl bg-red-500/15 px-3.5 py-2 text-xs text-red-400">
                  {pinError}
                </div>
              )}

              <button
                type="submit"
                disabled={pinBusy || !pinInput.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-medium cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
              >
                <Unlock className="h-4 w-4" />
                <span>{pinBusy ? '校验中...' : '解锁创作者工作台'}</span>
              </button>

              <div className="flex items-start gap-2 rounded-xl border p-3 text-[11px] leading-relaxed text-[var(--text-muted)]" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}>
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sage)]" />
                <span>
                  解锁凭证仅暂存于当前标签页的 sessionStorage，关闭标签页或点击顶部「锁定」后自动清除。
                </span>
              </div>
            </form>
          </div>
        ) : (
          <>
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium text-[var(--text)]">
                    批量签发 12 位通行码 / 月度永久解锁卡（支持活动促销赠卡）
                  </div>
                  <div
                    className="inline-flex rounded-full border p-0.5 text-[11px]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setGenGrantType('membership');
                        setGenNote('月/季会员自动发货批次');
                      }}
                      className="rounded-full px-3 py-1 font-medium cursor-pointer"
                      style={
                        genGrantType === 'membership'
                          ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      会员码
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGenGrantType('tickets');
                        setGenTicketCount(4);
                        setGenNote('¥40 随心 4 次放映卡批次');
                      }}
                      className="rounded-full px-3 py-1 font-medium cursor-pointer"
                      style={
                        genGrantType === 'tickets'
                          ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      随心次卡 / 赠券
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGenGrantType('volume');
                        setGenNote('指定月卷解锁卡 / 促销赠卡');
                      }}
                      className="rounded-full px-3 py-1 font-medium cursor-pointer"
                      style={
                        genGrantType === 'volume'
                          ? { backgroundColor: 'var(--accent)', color: '#14110e' }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      指定月卷卡
                    </button>
                  </div>
                </div>

                {genGrantType === 'tickets' ? (
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <select
                      value={genTicketCount}
                      onChange={(e) => setGenTicketCount(Number(e.target.value))}
                      className="rounded-xl border px-3 py-2 text-[var(--text)] outline-none sm:col-span-2"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                    >
                      <option value={4}>4 张放映券（¥40 随心 4 次卡）</option>
                      <option value={1}>1 张放映券（群活动免费赠券 / 休刊补偿）</option>
                      <option value={2}>2 张放映券（拉新/抽奖赠券）</option>
                      <option value={10}>10 张放映券（¥88 补番 10 次卡）</option>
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
                      <span>发 {genCount} 张次卡</span>
                    </button>
                  </div>
                ) : genGrantType === 'membership' ? (
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <select
                      value={genTier}
                      onChange={(e) => setGenTier(e.target.value as Exclude<TierId, 'free'>)}
                      className="rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                    >
                      <option value="lightkeeper">月度会员 (¥30)</option>
                      <option value="companion">剧场大会员 (¥68 · 提前2集)</option>
                      <option value="coproducer">超前出品会员 (¥98 · 提前存稿)</option>
                    </select>
                    <select
                      value={genDays}
                      onChange={(e) => setGenDays(Number(e.target.value))}
                      className="rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                    >
                      <option value={30}>30 天 (月卡)</option>
                      <option value={90}>90 天 (季卡)</option>
                      <option value={365}>365 天 (年卡)</option>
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
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[var(--text-secondary)]">快速选卷：</span>
                      {knownVolumes.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setGenVolumeId(v.id);
                            setGenVolumeLabel(v.label);
                          }}
                          className="rounded-full border px-2.5 py-0.5 font-mono-archive cursor-pointer"
                          style={
                            genVolumeId === v.id
                              ? {
                                  borderColor: 'var(--accent-border)',
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--accent)',
                                }
                              : { borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                          }
                        >
                          {v.id}
                        </button>
                      ))}
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-4">
                      <input
                        type="text"
                        required
                        value={genVolumeId}
                        onChange={(e) => setGenVolumeId(e.target.value)}
                        placeholder="月份ID 如 2026-11"
                        className="rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                      />
                      <input
                        type="text"
                        value={genVolumeLabel}
                        onChange={(e) => setGenVolumeLabel(e.target.value)}
                        placeholder="卷册名 如 2026年11月卷"
                        className="rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}
                      />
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
                        <span>发 {genCount} 张月卷卡</span>
                      </button>
                    </div>
                  </div>
                )}

                <input
                  type="text"
                  value={genNote}
                  onChange={(e) => setGenNote(e.target.value)}
                  placeholder="批次备注（如：双旦促销赠卡 / 往期月卷补票 / 休刊补偿赠卡）"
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
                          {c.grantType === 'tickets' || c.tierId === 'tickets'
                            ? `随心次卡 · +${c.ticketCount || 4} 张永久放映券`
                            : c.grantType === 'volume' || c.tierId === 'volume'
                              ? `永久月卷 · ${c.volumeLabel || c.volumeId}`
                              : `${TIER_META[c.tierId].name} · ${c.durationDays}天`}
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
                    <option value="lightkeeper">月度会员及以上</option>
                    <option value="companion">剧场大会员及以上</option>
                    <option value="coproducer">超前出品专享</option>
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

              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">归属月卷 ID</label>
                  <input
                    type="text"
                    value={workVolumeId}
                    onChange={(e) => setWorkVolumeId(e.target.value)}
                    placeholder="如 2027-02"
                    className="w-full rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">月卷模式</label>
                  <select
                    value={workAccessMode}
                    onChange={(e) => setWorkAccessMode(e.target.value as WorkAccessMode)}
                    className="w-full rounded-xl border px-3 py-2 text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <option value="monthly-window">当月热更 (会员畅看)</option>
                    <option value="early-vault">超前存稿 (提前看)</option>
                    <option value="archive-pack">往期归档 (需解锁卡)</option>
                    <option value="free-pilot">免费试看</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">单买原价 (¥)</label>
                  <input
                    type="number"
                    min={0}
                    value={workArchivePrice}
                    onChange={(e) => setWorkArchivePrice(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[var(--text-secondary)]">会员专享价 (¥)</label>
                  <input
                    type="number"
                    min={0}
                    value={workMemberPrice}
                    onChange={(e) => setWorkMemberPrice(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border px-3 py-2 font-mono-archive text-[var(--text)] outline-none"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
                  />
                </div>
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
          </>
        )}
      </div>
    </div>
  );
}
