export type TierId = 'free' | 'lightkeeper' | 'companion' | 'coproducer';
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';
export type Lang = 'zh' | 'en' | 'ja';

export interface SocialLink {
  label: string;
  handle: string;
  url: string;
}

export interface CostBreakdownItem {
  label: string;
  percent: number;
}

export interface GoalMilestone {
  thresholdCny: number;
  title: string;
  description: string;
}

export interface PaymentChannel {
  id: 'paddle' | 'unifans' | 'lemonsqueezy' | string;
  name: string;
  enName: string;
  region?: 'cn' | 'global';
  methods: string[];
  recommendedFor: string;
  enabled: boolean;
  checkoutBaseUrl: string;
  webhookPath: string;
  note: string;
}

export interface PaymentConfig {
  mode: string;
  domesticNotice: string;
  channels: PaymentChannel[];
}

export interface SiteConfig {
  brandName: string;
  brandEn: string;
  creatorName: string;
  creatorHandle: string;
  location: string;
  avatar: string;
  heroImage: string;
  heroCaption: string;
  statusBadge: string;
  headline: string;
  headlineEn?: string;
  headlineJa?: string;
  subheadline: string;
  subheadlineEn?: string;
  subheadlineJa?: string;
  manifestoTitle: string;
  manifestoTitleEn?: string;
  manifestoTitleJa?: string;
  manifestoBody: string[];
  complianceNote: string;
  complianceNoteEn?: string;
  complianceNoteJa?: string;
  email: string;
  supportContact: string;
  socials: SocialLink[];
  monthlyGoal: {
    targetCny: number;
    basePledgedCny: number;
    basePatronCount: number;
    costBreakdown: CostBreakdownItem[];
    milestones: GoalMilestone[];
  };
}

export interface SiteStats {
  currentPledgedCny: number;
  targetCny: number;
  progressPercent: number;
  totalPatrons: number;
  coffeeCount: number;
  coffeeTotalCny: number;
  recordedOrdersCount: number;
  recordedRevenueCny: number;
  maxDevicesPerUser: number;
}

export interface TierDefinition {
  id: Exclude<TierId, 'free'>;
  name: string;
  enName: string;
  jaName?: string;
  monthlyPrice: number;
  quarterlyPrice?: number;
  yearlyPrice: number;
  usdMonthly: number;
  usdQuarterly?: number;
  usdYearly: number;
  jpyMonthly?: number;
  jpyQuarterly?: number;
  jpyYearly?: number;
  tagline: string;
  taglineEn?: string;
  taglineJa?: string;
  recommended: boolean;
  accent: string;
  badgeText: string;
  perks: string[];
}

export interface WorkDownload {
  name: string;
  size: string;
  minTier: TierId;
  unlocked: boolean;
  routeLabel?: string;
}

export type WorkAccessMode = 'free-pilot' | 'monthly-window' | 'early-vault' | 'archive-pack';

export interface ArchiveWork {
  id: string;
  code: string;
  title: string;
  enTitle: string;
  series: 'possession' | 'hypnosis' | 'disguise' | 'pipeline';
  seriesLabel: string;
  category: 'film' | 'cut' | 'process';
  categoryLabel: string;
  year: string;
  duration: string;
  aspectRatio: string;
  minTier: TierId;
  volumeId?: string;
  volumeLabel?: string;
  accessMode?: WorkAccessMode;
  archivePriceCny?: number;
  memberArchivePriceCny?: number;
  unlocked: boolean;
  unlockedByVolume?: boolean;
  unlockedReason?: 'free' | 'volume-owned' | 'subscription' | 'locked';
  cover: string;
  summary: string;
  directorNote: string;
  specs: string[];
  credits: string[];
  highlights: string[];
  streams?: {
    cnDirect: string;
    globalCdn: string;
  };
  patronBonus: {
    note: string;
    downloads: WorkDownload[];
  };
}

export interface AiProduct {
  id: string;
  code: string;
  name: string;
  enName: string;
  version: string;
  status: string;
  minTier: TierId;
  fullTier: TierId;
  unlocked: boolean;
  fullUnlocked: boolean;
  category: string;
  cover: string;
  summary: string;
  features: string[];
  actionLabel: string;
  actionType: 'interactive-demo' | 'download';
}

export interface PostComment {
  id: string;
  author: string;
  tier: TierId;
  memberNo: string | null;
  date: string;
  text: string;
}

export interface JournalPost {
  id: string;
  number: string;
  title: string;
  date: string;
  readTime: string;
  minTier: TierId;
  unlocked: boolean;
  tags: string[];
  excerpt: string;
  content: string[];
  likes: number;
  comments: PostComment[];
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PatronPoll {
  id: string;
  title: string;
  subtitle: string;
  minTier: TierId;
  canVote: boolean;
  userVote: string | null;
  totalVotes: number;
  options: PollOption[];
}

export interface PatronWallEntry {
  id: string;
  name: string;
  memberNo: string;
  tier: Exclude<TierId, 'free'>;
  months: number;
  since: string;
  message: string;
}

export interface CoffeeEntry {
  id: string;
  name: string;
  amount: number;
  currency: string;
  provider: string;
  date: string;
  message: string;
}

export interface MemberHistoryItem {
  id: string;
  date: string;
  provider: string;
  paymentMethod: string;
  label: string;
  amount: number;
  status: string;
}

export interface ActiveSession {
  sessionId: string;
  deviceLabel: string;
  createdAt: string;
  lastSeenAt: string;
  isCurrent: boolean;
}

export interface OwnedVolume {
  volumeId: string;
  volumeLabel: string;
  source: string;
  unlockedAt: string;
}

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  tier: TierId;
  rawTier: TierId;
  billingCycle: BillingCycle;
  memberNo: string | null;
  expiresAt: string | null;
  joinedAt: string;
  patronMessage: string;
  history: MemberHistoryItem[];
  sessions: ActiveSession[];
  ownedVolumes?: OwnedVolume[];
  tickets?: number;
}

export interface SiteSecurity {
  adminPinRequired: boolean;
  productionLocked: boolean;
}

export interface BootstrapPayload {
  site: SiteConfig;
  stats: SiteStats;
  tiers: TierDefinition[];
  paymentConfig: PaymentConfig;
  user: CurrentUser | null;
  works: ArchiveWork[];
  aiProducts: AiProduct[];
  posts: JournalPost[];
  poll: PatronPoll;
  patrons: PatronWallEntry[];
  coffees: CoffeeEntry[];
  security?: SiteSecurity;
}

export interface AdminRedeemCode {
  code: string;
  grantType?: 'membership' | 'volume' | 'tickets';
  tierId: Exclude<TierId, 'free'> | 'volume' | 'tickets';
  volumeId?: string | null;
  volumeLabel?: string | null;
  ticketCount?: number;
  durationDays: number;
  note: string;
  status: 'active' | 'redeemed' | 'revoked';
  createdAt: string;
  redeemedByEmail: string | null;
  redeemedAt: string | null;
}

export interface AdminOrder {
  id: string;
  email: string;
  provider: string;
  paymentMethod: string;
  tierId: string;
  durationDays: number;
  amountCny: number;
  status: string;
  label: string;
  createdAt: string;
}
