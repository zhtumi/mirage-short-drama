import type { TierId } from '../types/site';

export const TIER_META: Record<
  TierId,
  {
    name: string;
    enName: string;
    accessLabel: string;
    shortBadge: string;
    rank: number;
  }
> = {
  free: {
    name: '公开试映',
    enName: 'Open Preview',
    accessLabel: '公开试映 · 免费观看',
    shortBadge: '免费试映',
    rank: 0,
  },
  lightkeeper: {
    name: '月度会员',
    enName: 'Monthly Member',
    accessLabel: '月度会员完整版',
    shortBadge: '月度会员+',
    rank: 1,
  },
  companion: {
    name: '剧场大会员',
    enName: 'Grand Patron',
    accessLabel: '大会员抢先看',
    shortBadge: '大会员+',
    rank: 2,
  },
  coproducer: {
    name: '超前出品',
    enName: 'Co-Producer',
    accessLabel: '超前出品存稿库',
    shortBadge: '超前出品',
    rank: 3,
  },
};

export function getTierBadgeStyle(tier: TierId): React.CSSProperties {
  switch (tier) {
    case 'coproducer':
      return {
        backgroundColor: 'var(--terracotta-soft)',
        color: 'var(--terracotta)',
        borderColor: 'color-mix(in srgb, var(--terracotta) 35%, transparent)',
      };
    case 'companion':
      return {
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--accent)',
        borderColor: 'var(--accent-border)',
      };
    case 'lightkeeper':
      return {
        backgroundColor: 'var(--bg-subtle)',
        color: 'var(--text)',
        borderColor: 'var(--border-strong)',
      };
    default:
      return {
        backgroundColor: 'var(--sage-soft)',
        color: 'var(--sage)',
        borderColor: 'color-mix(in srgb, var(--sage) 32%, transparent)',
      };
  }
}
