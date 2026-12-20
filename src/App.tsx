import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api, getStoredAdminPin } from './lib/api';
import type { ArchiveWork, BillingCycle, BootstrapPayload, Lang, TierId } from './types/site';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ManifestoAndGoal } from './components/ManifestoAndGoal';
import { WorksArchive } from './components/WorksArchive';
import { AiProductsSection } from './components/AiProductsSection';
import { WorkScreeningModal } from './components/WorkScreeningModal';
import { JournalAndPoll } from './components/JournalAndPoll';
import { PatronageSection } from './components/PatronageSection';
import { PatronWall } from './components/PatronWall';
import { PatronageModal } from './components/PatronageModal';
import { MemberDrawer } from './components/MemberDrawer';
import { CreatorStudioModal } from './components/CreatorStudioModal';
import { LegalComplianceModal, type LegalDocTab } from './components/LegalComplianceModal';
import { TIER_META } from './lib/tiers';

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lang, setLang] = useState<Lang>('zh');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return (localStorage.getItem('mirage_theme') as 'dark' | 'light') || 'dark';
    } catch {
      return 'dark';
    }
  });

  // Modals & drawers
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null);
  const [patronageOpen, setPatronageOpen] = useState(false);
  const [patronageMode, setPatronageMode] = useState<'checkout' | 'redeem'>('checkout');
  const [patronageTier, setPatronageTier] = useState<Exclude<TierId, 'free'>>('companion');
  const [patronageCycle, setPatronageCycle] = useState<BillingCycle>('monthly');
  const [memberOpen, setMemberOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => Boolean(getStoredAdminPin()));
  const [legalTab, setLegalTab] = useState<LegalDocTab | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('mirage_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    api
      .bootstrap()
      .then((payload) => {
        setData(payload);
        document.title = `${payload.site.brandName} · ${payload.site.brandEn}`;
      })
      .catch((err) => setError(err instanceof Error ? err.message : '加载站点失败'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text-secondary)]">
        <div className="text-center">
          <div className="font-mono-archive text-xs tracking-[0.25em] text-[var(--accent)] uppercase">
            MIRAGE ARCHIVE
          </div>
          <div className="mt-2 font-serif-editorial text-lg text-[var(--text)]">
            正在点亮境象剧场放映灯...
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-6 text-center">
        <div className="max-w-md rounded-3xl border p-8" style={{ borderColor: 'var(--border)' }}>
          <h1 className="font-serif-editorial text-xl text-[var(--text)]">无法连接站点服务</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{error || '请确认服务已启动'}</p>
        </div>
      </div>
    );
  }

  const activeWork: ArchiveWork | null = selectedWorkId
    ? data.works.find((w) => w.id === selectedWorkId) || null
    : null;
  const adminPinRequired = Boolean(data.security?.adminPinRequired);
  const productionLocked = Boolean(data.security?.productionLocked);
  const allowDemoControls = !productionLocked || adminUnlocked;

  const openJoinTier = (
    tierId: Exclude<TierId, 'free'> = 'companion',
    cycle: BillingCycle = 'monthly',
  ) => {
    setPatronageMode('checkout');
    setPatronageTier(tierId);
    setPatronageCycle(cycle);
    setPatronageOpen(true);
  };

  const openRedeemModal = () => {
    setPatronageMode('redeem');
    setPatronageOpen(true);
  };

  const scrollToPatronage = () => {
    const el = document.getElementById('patronage');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div className="film-grain" aria-hidden="true" />

      <Navbar
        site={data.site}
        user={data.user}
        theme={theme}
        lang={lang}
        studioLocked={adminPinRequired && !adminUnlocked}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onChangeLang={(next) => setLang(next)}
        onOpenMember={() => setMemberOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <main>
        <HeroSection
          site={data.site}
          stats={data.stats}
          user={data.user}
          lang={lang}
          onJoinPatronage={scrollToPatronage}
          onOpenFeaturedWork={() => {
            const featured = data.works.find((w) => w.minTier === 'free') || data.works[0];
            if (featured) setSelectedWorkId(featured.id);
          }}
          onOpenRedeem={openRedeemModal}
        />

        <ManifestoAndGoal site={data.site} stats={data.stats} />

        <WorksArchive
          works={data.works}
          lang={lang}
          onSelectWork={(work) => setSelectedWorkId(work.id)}
        />

        <AiProductsSection
          products={data.aiProducts}
          lang={lang}
          onJoinTier={(tierId) => openJoinTier(tierId, 'monthly')}
          onNotify={notify}
        />

        <JournalAndPoll
          posts={data.posts}
          poll={data.poll}
          user={data.user}
          onLikePost={async (postId) => {
            const res = await api.likePost(postId);
            setData(res.bootstrap);
            notify('已点亮这篇暗房手记');
          }}
          onAddComment={async (postId, text, author) => {
            const res = await api.addComment(postId, text, author);
            setData(res.bootstrap);
            notify('留言已张贴到暗房手记');
          }}
          onVotePoll={async (optionId) => {
            try {
              const res = await api.votePoll(optionId);
              setData(res.bootstrap);
              notify('已记录你的下集反转共创投票');
            } catch (err) {
              notify(err instanceof Error ? err.message : '投票失败');
            }
          }}
          onJoinTier={(tierId) => openJoinTier(tierId, 'monthly')}
        />

        <PatronageSection
          site={data.site}
          paymentConfig={data.paymentConfig}
          tiers={data.tiers}
          user={data.user}
          lang={lang}
          onSelectTier={(tierId, cycle) => openJoinTier(tierId, cycle)}
          onOpenRedeem={openRedeemModal}
          onSendCoffee={async (payload) => {
            const res = await api.sendCoffee(payload);
            setData(res.bootstrap);
            notify(`谢谢 ${payload.name} 请剧场喝一杯 ¥${payload.amount} 的手冲咖啡！`);
          }}
          onNotify={notify}
        />

        <PatronWall
          site={data.site}
          patrons={data.patrons}
          coffees={data.coffees}
          onJoinPatronage={scrollToPatronage}
          onOpenLegal={(tab) => setLegalTab(tab)}
        />
      </main>

      <WorkScreeningModal
        work={activeWork}
        user={data.user}
        onClose={() => setSelectedWorkId(null)}
        onJoinTier={(tierId) => openJoinTier(tierId, 'monthly')}
        onOpenRedeem={openRedeemModal}
        onUnlockWithTicket={async (workId) => {
          try {
            const res = await api.unlockWorkWithTicket(workId);
            setData(res.bootstrap);
            notify(
              res.alreadyOwned
                ? `「${res.volumeLabel}」已在你的永久档案库中`
                : `已消耗 1 张放映券永久解锁「${res.volumeLabel}」（剩余 ${res.remainingTickets} 张）`,
            );
          } catch (err) {
            notify(err instanceof Error ? err.message : '放映券解锁失败');
          }
        }}
        onNotify={notify}
      />

      <PatronageModal
        open={patronageOpen}
        lang={lang}
        initialMode={patronageMode}
        initialTierId={patronageTier}
        initialBillingCycle={patronageCycle}
        tiers={data.tiers}
        paymentConfig={data.paymentConfig}
        user={data.user}
        brandName={data.site.brandName}
        allowDemoControls={allowDemoControls}
        onClose={() => setPatronageOpen(false)}
        onCheckout={async (payload) => {
          const res = await api.checkout(payload);
          if (res.bootstrap) setData(res.bootstrap);
          if (res.mode === 'confirmed') {
            notify(`已通过 ${payload.paymentMethod} 开通「${TIER_META[payload.tierId].name}」！`);
          }
          return res;
        }}
        onRedeemCode={async (payload) => {
          const res = await api.redeemCode(payload);
          setData(res.bootstrap);
          notify(
            res.receipt.grantType === 'tickets'
              ? `次卡 ${res.receipt.code} 核销成功，已充入 ${res.receipt.ticketCount || 4} 张永久放映券！`
              : res.receipt.grantType === 'volume'
                ? `月度解锁卡 ${res.receipt.code} 已核销，「${res.receipt.volumeLabel || res.receipt.volumeId}」已永久入库！`
                : `通行码 ${res.receipt.code} 核销成功，有效期已自动叠加！`,
          );
          return res.receipt;
        }}
        onOpenMemberCard={() => setMemberOpen(true)}
      />

      <MemberDrawer
        open={memberOpen}
        site={data.site}
        user={data.user}
        maxDevices={data.stats.maxDevicesPerUser}
        allowDemoControls={allowDemoControls}
        onClose={() => setMemberOpen(false)}
        onLogin={async (email, password) => {
          const res = await api.login(email, password);
          setData(res.bootstrap);
          notify(res.deviceWarning || '已安全登录会员通行证');
        }}
        onRegister={async (email, password, name) => {
          const res = await api.register(email, password, name);
          setData(res.bootstrap);
          notify('通行证账号已注册并登录');
        }}
        onLogout={async () => {
          const next = await api.logout();
          setData(next);
          notify('已退出登录，当前为普通访客视角');
        }}
        onRevokeSession={async (sessionId) => {
          const res = await api.revokeSession(sessionId);
          setData(res.bootstrap);
          notify('已下线指定设备');
        }}
        onRedeemCode={async (code) => {
          const res = await api.redeemCode({ code });
          setData(res.bootstrap);
          notify(
            res.receipt.grantType === 'tickets'
              ? `次卡 ${res.receipt.code} 核销成功，已到账 ${res.receipt.ticketCount || 4} 张永久放映券！`
              : res.receipt.grantType === 'volume'
                ? `月度解锁卡 ${res.receipt.code} 核销成功，已永久入库！`
                : `通行码 ${res.receipt.code} 核销成功（+${res.receipt.durationDays}天）`,
          );
        }}
        onSwitchDemoPersona={async (tier) => {
          const next = await api.switchDemoPersona(tier);
          setData(next);
          notify(
            tier === 'free'
              ? '已切换为「普通访客」视角'
              : `已切换为「${TIER_META[tier].name}」视角，相关剧场档案与 AI 产品已即时解锁`,
          );
        }}
        onUpdateProfile={async (payload) => {
          const res = await api.updateProfile(payload);
          setData(res.bootstrap);
          notify('鸣谢墙署名与寄语已同步更新');
        }}
        onCancelMembership={async () => {
          const res = await api.cancelMembership();
          setData(res.bootstrap);
          notify('已温和暂停赞助，随时欢迎回来');
        }}
        onOpenPatronage={() => openJoinTier('companion', 'monthly')}
        onNotify={notify}
      />

      <CreatorStudioModal
        open={adminOpen}
        site={data.site}
        works={data.works}
        paymentConfig={data.paymentConfig}
        adminPinRequired={adminPinRequired}
        adminUnlocked={adminUnlocked}
        onAdminUnlockChange={setAdminUnlocked}
        onClose={() => setAdminOpen(false)}
        onUpdateSite={async (payload) => {
          const res = await api.adminUpdateSite(payload);
          setData(res.bootstrap);
          document.title = `${res.bootstrap.site.brandName} · ${res.bootstrap.site.brandEn}`;
          notify('站点资料与月度目标已保存至 SQLite');
          setAdminOpen(false);
        }}
        onUpdatePaymentConfig={async (payload) => {
          const res = await api.adminUpdatePaymentConfig(payload);
          setData(res.bootstrap);
          notify('全球收款通道链接配置已生效');
        }}
        onCreatePost={async (payload) => {
          const res = await api.adminCreatePost(payload);
          setData(res.bootstrap);
          notify('新暗房手记已发布');
          setAdminOpen(false);
        }}
        onCreateWork={async (payload) => {
          const res = await api.adminCreateWork(payload);
          setData(res.bootstrap);
          notify('新剧场档案已上架');
          setAdminOpen(false);
        }}
        onNotify={notify}
      />

      <LegalComplianceModal
        openTab={legalTab}
        site={data.site}
        onChangeTab={(tab) => setLegalTab(tab)}
        onClose={() => setLegalTab(null)}
      />

      {toast && (
        <div
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-card) 92%, transparent)',
            borderColor: 'var(--accent-border)',
            color: 'var(--text)',
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
