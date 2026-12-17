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
    name: '公开放映',
    enName: 'Open Screening',
    accessLabel: '公开放映 · 免费观看',
    shortBadge: '公开',
    rank: 0,
  },
  lightkeeper: {
    name: '点灯人',
    enName: 'Lightkeeper',
    accessLabel: '点灯人档案',
    shortBadge: '点灯人+',
    rank: 1,
  },
  companion: {
    name: '同行者',
    enName: 'Companion',
    accessLabel: '同行者档案',
    shortBadge: '同行者+',
    rank: 2,
  },
  coproducer: {
    name: '联合出品人',
    enName: 'Co-Producer',
    accessLabel: '联合出品人专享',
    shortBadge: '联合出品人',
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
