import { ShieldCheck, X } from 'lucide-react';
import type { SiteConfig } from '../types/site';

export type LegalDocTab = 'terms' | 'privacy' | 'refund' | 'content';

interface LegalComplianceModalProps {
  openTab: LegalDocTab | null;
  site: SiteConfig;
  onChangeTab: (tab: LegalDocTab) => void;
  onClose: () => void;
}

export function LegalComplianceModal({
  openTab,
  site,
  onChangeTab,
  onClose,
}: LegalComplianceModalProps) {
  if (!openTab) return null;

  const tabs: { id: LegalDocTab; label: string }[] = [
    { id: 'content', label: '原创与合规边界' },
    { id: 'terms', label: '服务条款 Terms' },
    { id: 'refund', label: '取消与退款 Refund' },
    { id: 'privacy', label: '隐私政策 Privacy' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-6 shadow-2xl sm:p-8"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--sage)]" />
            <h3 className="font-serif-editorial text-lg font-semibold text-[var(--text)]">
              {site.brandName} · 条款与合规声明（Global Compliance）
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border text-[var(--text-secondary)] cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className="rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
              style={
                openTab === t.id
                  ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-4 text-xs leading-[1.9] text-[var(--text-secondary)]">
          {openTab === 'content' && (
            <>
              <h4 className="text-sm font-semibold text-[var(--text)]">
                100% 原创虚构与合规创作声明 / Originality & SFW Policy
              </h4>
              <p>{site.complianceNote}</p>
              <p className="text-[var(--text-muted)]">{site.complianceNoteEn}</p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>全部故事围绕科幻心理悬疑、意识移形、记忆谜局与身份拟态等虚构叙事展开；</li>
                <li>所有角色均为虚构成年人物，绝不使用未经授权的真人肖像、真人声音或第三方版权 IP；</li>
                <li>严禁露骨色情（NSFW）、血腥暴力或伤害导向内容；</li>
                <li>所有由 AI 工具参与生成的影像、设定与音频均在作品页如实标注 AI-Assisted / AI-Native 属性。</li>
              </ul>
            </>
          )}

          {openTab === 'terms' && (
            <>
              <h4 className="text-sm font-semibold text-[var(--text)]">
                会员服务条款 / Terms of Membership Service
              </h4>
              <p>
                {site.brandName} ({site.brandEn}) 向赞助会员提供可明确交付的数字内容与实验工具访问权限，包括但不限于：高清导演剪辑版流媒体放映、创作者幕后手记、分镜与工作流档案下载、互动分支剧本应用以及社区共创投票权。
              </p>
              <p>
                通行证仅限本人使用：为保障创作者权益与服务器稳定，单一账号最多支持 2 台设备同时在线，严禁转卖账号或将受保护的会员档案二次分发至公开平台。
              </p>
              <p className="text-[var(--text-muted)]">
                Membership grants personal, non-transferable access to digital films, behind-the-scenes archives, workflow kits, and interactive web tools for the active billing period (up to 2 concurrent devices).
              </p>
            </>
          )}

          {openTab === 'refund' && (
            <>
              <h4 className="text-sm font-semibold text-[var(--text)]">
                随时取消与退款政策 / Cancellation & Refund Policy
              </h4>
              <p>
                <strong>随时取消（无套路）：</strong>你可以在会员中心或对应海外支付平台的账单管理页随时取消后续自动续期，取消后已付费周期内的权益仍完整保留至到期日。
              </p>
              <p>
                <strong>7 天合理退款通道：</strong>如因重复扣款、误操作或无法访问服务，请在支付后 7 天内发送订单号至{' '}
                <span className="font-mono-archive text-[var(--accent)]">{site.email}</span>，我们将在 24 小时内核实并原路退回或补发对应权益。
              </p>
              <p className="text-[var(--text-muted)]">
                You may cancel recurring patronage at any time. Duplicate charges or technical access issues are eligible for a full refund within 7 days by contacting {site.email}.
              </p>
            </>
          )}

          {openTab === 'privacy' && (
            <>
              <h4 className="text-sm font-semibold text-[var(--text)]">
                隐私与数据安全 / Privacy Policy
              </h4>
              <p>
                本站仅收集实现会员通行证所必需的最小信息：你的电子邮箱、自定署名、订阅到期状态与必要登录设备标识（用于防共享保护）。
              </p>
              <p>
                <strong>零支付卡信息留存：</strong>所有微信支付与支付宝交易均在合规第三方交易平台（微店 / 面包多 / 淘宝 / 闲鱼等）完成，本站服务器绝不触碰或存储任何银行卡号或支付密码，仅核验 12 位通行码并记录会员有效期。
              </p>
              <p className="text-[var(--text-muted)]">
                We collect only your email, display name, and membership status. All payment credentials are processed exclusively by third-party PCI-compliant payment providers.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
