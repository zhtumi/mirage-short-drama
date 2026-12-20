import type {
  AdminOrder,
  AdminRedeemCode,
  BillingCycle,
  BootstrapPayload,
  CurrentUser,
  TierId,
} from '../types/site';

const STATIC_STORAGE_KEY = 'mirage_drama_static_db_v4';

const TIER_RANK: Record<TierId, number> = {
  free: 0,
  lightkeeper: 1,
  companion: 2,
  coproducer: 3,
};

function hasAccess(userTier: TierId, minTier: TierId): boolean {
  return TIER_RANK[userTier] >= TIER_RANK[minTier];
}

interface StaticDbState {
  bootstrap: Omit<BootstrapPayload, 'user'>;
  currentUser: CurrentUser | null;
  codes: AdminRedeemCode[];
  orders: AdminOrder[];
  nextSeq: number;
  pollUserVote: string | null;
}

function createInitialStaticState(): StaticDbState {
  const now = new Date().toISOString();
  const base: Omit<BootstrapPayload, 'user'> = {
    site: {
      brandName: '境象脑洞剧场',
      brandEn: 'MIRAGE SHORT DRAMA',
      creatorName: '零号制作人',
      creatorHandle: '@mirage.ai',
      location: '中 / 英 / 日三语原创 AI 脑洞短剧 & 工具工坊 · 全球直连',
      avatar: './images/creator-avatar.jpg',
      heroImage: './images/hero-studio.jpg',
      heroCaption: '中/英/日三语连载 · 每集 ~8 分钟精品正片 · 2026-12 热更卷 & 随心放映次卡上线',
      statusBadge: '按月归档 · 每月 4 集 (8 分钟精品) · 支持 ¥30 当月追更 或 ¥40 随心 4 次自选卡',
      headline: '原创脑洞 AI 剧情短剧，中英日三语连载，按月追更或随心次卡任选。',
      headlineEn: 'Original AI Sci-Fi & Body-Swap Dramas in CN / EN / JP — Subscribe Monthly or Pick Any Episode with Tickets.',
      headlineJa: '完全オリジナルAI異能・入れ替わり短編ドラマ（中・英・日3言語対応）。月額見放題も回数券も自由に選択。',
      subheadline:
        'B 站 / YouTube 公域放高能精剪试映切片；站内支持两种灵活方式：① 当月订阅 ¥30 畅看当期 4 集完整正片（折 ¥7.5/集最划算，休刊绝不扣费）；② ¥40 随心 4 次放映卡永不过期，只挑自己戳中的集数永久解锁！海外观众支持 UniFans 全球直通。',
      subheadlineEn:
        'Highlights stream on Bilibili & YouTube; unlock full 8-minute masters here via Monthly Pass ($5/mo for 4 live episodes) or a never-expiring 4-Ticket Pass ($6 to pick any 4 episodes). Global supporters checkout smoothly via UniFans.',
      subheadlineJa:
        'YouTube・Bilibiliでハイライトを公開中。本サイトでは「当月4話見放題の月額パス（¥750）」または「有効期限なし・好きな4話を永久アンロックできる4回鑑賞券（¥900）」から選べます。海外決済はUniFansに対応。',
      manifestoTitle: '为什么做成「当月订阅 + 随心放映次卡 + 中英日全球直连」？',
      manifestoTitleEn: 'Why Monthly Pass + Flex Ticket Pass + Global Trilingual Access?',
      manifestoTitleJa: 'なぜ「月額パス＋回数券＋3言語グローバル配信」なのか？',
      manifestoBody: [
        '做一集 8 分钟、角色与声线高度统一的电影感 AI 短剧，算力之外最大的硬成本其实是全职编导、分镜、配音与逐帧审修的大量心血。我们把作品按月度卷清晰归档，当月跟更 ¥30 看 4 集（折 ¥7.5/集）永远最划算。',
        '但我们也理解每位观众的口味偏好：如果你刚好只喜欢某几集设定，不想盲开当月全包，直接领一张「¥40 随心 4 次放映卡」，永不过期，全站任选 4 集/卷一键永久解锁入库，绝不花冤枉钱；休刊也不存在自动扣费。',
        '所有成片均同步推出中 / 英 / 日三语配音与字幕（国内走微信/支付宝个人小店发码，海外直连 UniFans 全球结算），坚持 100% 虚构原创、成年角色设定与严格非露骨（SFW）奇幻脑洞爽剧路线。',
      ],
      complianceNote:
        '原创与合规边界声明：本站全部 AI 短剧、剧本设定与工具均为 100% 虚构原创；出场人物均为设定明确的成年虚构角色；严格坚持非露骨（SFW）、非血腥暴力、无侵权第三方 IP，并清晰标注 AI 辅助生成属性。',
      complianceNoteEn:
        'Originality & SFW Policy: All short dramas, lore, and AI tools are 100% original fiction featuring adult fictional characters only, strictly SFW, non-graphic, and clearly labeled as AI-assisted.',
      complianceNoteJa:
        '創作・コンプライアンス方針：当サイトの全ドラマ・脚本・AIツールは100%オリジナルフィクションであり、登場人物は全員成人設定・完全SFW（非露骨・非暴力）・AI生成明記を徹底しています。',
      email: 'studio@mirage-drama.example',
      supportContact: '会员通行码补发 / 售后反馈：studio@mirage-drama.example（24小时内响应）',
      socials: [
        { label: 'Bilibili', handle: '@附身APP剧场', url: 'https://bilibili.com' },
        { label: '抖音', handle: '脑洞AI剧场', url: 'https://douyin.com' },
        { label: '小红书', handle: 'AI短剧工坊', url: 'https://xiaohongshu.com' },
        { label: 'YouTube', handle: 'Mirage AI Drama', url: 'https://youtube.com' },
      ],
      monthlyGoal: {
        targetCny: 10000,
        basePledgedCny: 7160,
        basePatronCount: 162,
        costBreakdown: [
          { label: '全职编导 / 剪辑 / 三语配音创作人力保障', percent: 50 },
          { label: 'AI 视频模型算力、会员与特惠波动缓冲', percent: 20 },
          { label: '海外直连独立站托管与全球视频流量', percent: 15 },
          { label: '多智能体剧本工具与互动剧场持续研发', percent: 15 },
        ],
        milestones: [
          {
            thresholdCny: 3000,
            title: '100% 覆盖 AI 视频算力与服务器硬成本',
            description: '稳住每月 4 集（每集 ~8 分钟）720P 精品连载基础算力与海外直连流量。',
          },
          {
            thresholdCny: 6000,
            title: '常备 5–6 集存稿池 · 开启中英日三语同步配音',
            description: '为大会员稳保提前 2 集、超前出品稳保最多 4 集存稿，同步覆盖 B 站与 YouTube 三语更新。',
          },
          {
            thresholdCny: 10000,
            title: '全职独立工作室保障达标 · 每月加更互动番外',
            description: '实现全职安心稳更，每月额外加更互动分支结局或跨系列脑洞联动特别篇。',
          },
          {
            thresholdCny: 15000,
            title: '持续升级「多智能体剧本管理器」与多题材矩阵',
            description: '把自研剧本引擎打包成免配置一键安装包回馈核心会员，并拓展更多奇幻脑洞新系列。',
          },
        ],
      },
    },
    stats: {
      currentPledgedCny: 7160,
      targetCny: 10000,
      progressPercent: 72,
      totalPatrons: 162,
      coffeeCount: 3,
      coffeeTotalCny: 115,
      recordedOrdersCount: 1,
      recordedRevenueCny: 68,
      maxDevicesPerUser: 2,
    },
    paymentConfig: {
      mode: 'shop-code',
      domesticNotice:
        '国内观众走微信 / 支付宝个人小店（微店 / 面包多 / 闲鱼）自动发 12 位通行码/放映次卡；海外及日本观众支持 UniFans 全球直通（USD / JPY / 国际卡），核销后全站 Cloudflare 亚太节点秒开。',
      channels: [
        {
          id: 'weidian',
          region: 'cn',
          name: '微店自动发码（国内微信支付首选）',
          enName: 'Weidian Auto-Code (WeChat Pay · CN)',
          methods: ['微信支付', '手机秒付', '自动发会员码 / ¥40 次卡'],
          recommendedFor: '国内微信用户最顺手 · 付完 1 秒自动发码',
          enabled: true,
          checkoutBaseUrl: 'https://weidian.com/',
          webhookPath: '/api/membership/redeem',
          note: '拍下月卡 / 季卡或「¥40 随心 4 次放映卡」后自动弹出 12 位码，复制回本站第 2 步粘贴即可云端解锁。',
        },
        {
          id: 'mianbaoduo',
          region: 'cn',
          name: '面包多 / 淘宝小店（国内微信 + 支付宝）',
          enName: 'Mianbaoduo / Taobao (Alipay & WeChat · CN)',
          methods: ['支付宝', '微信支付', '自动发货卡密'],
          recommendedFor: '国内支付宝用户首选 · 免审核免折腾',
          enabled: true,
          checkoutBaseUrl: 'https://mianbaoduo.com/',
          webhookPath: '/api/membership/redeem',
          note: '手机端直接唤起支付宝或微信付款，自动弹出 12 位会员码 / 放映次卡码，随时可叠加余额与有效期。',
        },
        {
          id: 'unifans',
          region: 'global',
          name: 'UniFans 全球海外通道（English / 日本語 / Global）',
          enName: 'UniFans Global Patronage (USD / JPY / Cards)',
          methods: ['Visa / Mastercard', 'USD / JPY 结算', '海外专属通道'],
          recommendedFor: 'YouTube 海外 & 日本观众首选 · 全球卡直付',
          enabled: true,
          checkoutBaseUrl: 'https://www.unifans.io/',
          webhookPath: '/api/membership/redeem',
          note: '海外及日本观众通过 UniFans 赞助对应档位或次卡后，查收站内发出的 12 位通行码回到本站即可跨设备解锁中/英/日三语全片。',
        },
        {
          id: 'xianyu',
          region: 'cn',
          name: '闲鱼官方小店（老粉熟悉通道）',
          enName: 'Xianyu Direct Pass (CN)',
          methods: ['支付宝', '老粉直通通道'],
          recommendedFor: '国内老粉常用入口 · 拍下自动发通行码',
          enabled: true,
          checkoutBaseUrl: 'https://www.goofish.com/',
          webhookPath: '/api/membership/redeem',
          note: '沿用老粉最熟悉的入口，拍后拿到 12 位码回到本站即可统一追更看全集或充入放映券。',
        },
      ],
    },
    tiers: [
      {
        id: 'lightkeeper',
        name: '月度会员',
        enName: 'Monthly Member',
        jaName: '月額メンバー',
        monthlyPrice: 30,
        quarterlyPrice: 85,
        yearlyPrice: 298,
        usdMonthly: 5,
        usdQuarterly: 13,
        usdYearly: 45,
        jpyMonthly: 750,
        jpyQuarterly: 1980,
        jpyYearly: 6800,
        tagline: '当期追更最划算：畅看当月 4 集 8 分钟完整正片（折 ¥7.5/集）+ 往期月卷 5 折',
        taglineEn: 'Best value for live viewing: all 4 monthly 8-min episodes + 50% off past archive volumes.',
        taglineJa: '当月更新の8分本編4話が見放題（最もお得）＋過去巻50%OFF会員特典。',
        recommended: false,
        accent: 'stone',
        badgeText: '当月追更最划算',
        perks: [
          '同步畅看当期在更月卷（本月 4 集 ~8 分钟纯净高清正片，含中/英/日三语音轨）',
          '补买任意往期月卷（原价 ¥49）或第 1 季典藏卷（原价 ¥128）享会员 5 折专享价',
          '专属编号数字会员卡（2 台设备防共享）+ 网站鸣谢墙署名',
          '支持 30 天月卡 / 90 天季卡灵活续期，无自动扣费，休刊绝不白扣钱',
        ],
      },
      {
        id: 'companion',
        name: '剧场大会员',
        enName: 'Grand Patron',
        jaName: 'シアター上級会員',
        monthlyPrice: 68,
        quarterlyPrice: 188,
        yearlyPrice: 680,
        usdMonthly: 10,
        usdQuarterly: 28,
        usdYearly: 98,
        jpyMonthly: 1500,
        jpyQuarterly: 4200,
        jpyYearly: 14800,
        tagline: '主推档位：提前看下月 2 集 + 每月白送 1 张通用放映券 + 废片原图与投票',
        taglineEn: 'Watch 2 episodes ahead + 1 bonus permanent Self-Pick Ticket/mo + outtakes & twist polls.',
        taglineJa: '来月分2話の先行視聴＋毎月1枚の自由選択鑑賞券（永久）＋NG集＆ストーリー投票権。',
        recommended: true,
        accent: 'amber',
        badgeText: '提前看 2 集 · 送自选券',
        perks: [
          '包含「月度会员」当期热更全部权益（中/英/日三语高清完整版）',
          '抢先提前看下月存稿卷前 2 集正片（快人两周追更）',
          '每月自动赠送 1 张通用永久放映券（季卡一次性到账 3 张），可自选解锁任意往期卷册',
          '解锁每集幕后 NG 废片、角色定妆原图、反转投票权与互动剧场隐藏结局',
        ],
      },
      {
        id: 'coproducer',
        name: '超前出品会员',
        enName: 'Executive Patron',
        jaName: '先行パトロン会員',
        monthlyPrice: 98,
        quarterlyPrice: 268,
        yearlyPrice: 980,
        usdMonthly: 15,
        usdQuarterly: 39,
        usdYearly: 142,
        jpyMonthly: 2200,
        jpyQuarterly: 5900,
        jpyYearly: 21800,
        tagline: '超前解锁下月存稿（最多 4 集）+ 每月白送 2 张放映券 + 脑洞提案 + AI 剧本工具',
        taglineEn: 'Up to 4 next-month vault episodes + 2 bonus permanent Tickets/mo + story pitches & AI script tools.',
        taglineJa: '来月ストック最大4話先行＋毎月2枚の永久鑑賞券＋アイデア提案権＋自作AI脚本ツール。',
        recommended: false,
        accent: 'terracotta',
        badgeText: '提前看 4 集 · 含 AI 工具',
        perks: [
          '包含「剧场大会员」全部权益（废片、投票与互动隐藏结局）',
          '超前解锁存稿放映室：抢先看下月最多 4 集未公开新剧库存（常备存稿稳保提前 ≥2 集）',
          '每月自动赠送 2 张通用永久放映券（季卡一次性到账 6 张，轻松补齐往期喜欢月份）',
          '每月可提交 1 个原创成年 SFW 脑洞 / 换身设定提案进入制作候选池',
          '免费解锁自研「多智能体剧本管理器」更新包与 AI 短剧角色锁脸工作流套件（单买 ¥199）',
        ],
      },
    ],
    works: [
      {
        id: 'arc-01',
        code: 'SERIES-01',
        title: '《附身 APP》连载合集 · EP.01 - 27',
        enTitle: 'Possession App — 9:16 Vertical Series',
        series: 'possession',
        seriesLabel: '附身 APP · 竖屏连载',
        category: 'film',
        categoryLabel: '9:16 竖屏连载 · 公开+完整版',
        year: '2026',
        duration: '已更 27 集',
        aspectRatio: '9:16 竖屏',
        minTier: 'free',
        unlocked: true,
        cover: './images/work-echoes.jpg',
        summary:
          '一部装在手机里的神秘 App，轻轻一点就能与目标互换视角体验对方的人生——从海边假日替身拍照到林博士的分体危机，27 集脑洞连环反转！',
        directorNote:
          '本站招牌连载系列！公开发布版（如 EP.01-05、EP.16 外放版）永久免费直连观看；成为「算力点灯人」及以上即可一键解锁全 27 集纯净高清无遮挡完整版与离线合集包。',
        specs: ['9:16 手机竖屏原生', '已连载 27 集', 'AI-Native 爽剧'],
        credits: ['编导 / AI 制作：零号制作人', '100% 虚构脑洞 · 严格 SFW'],
        highlights: [
          'EP.05 海边假日：替身体验海滨拍摄的爆笑身份反差与手机 App 界面特写',
          'EP.13-17 高能中篇：纯净高清完整版，补全公域被剪掉的反转衔接段',
          'EP.20-27 幕后升级：林博士分体实验上线，世界观正式串联',
        ],
        streams: {
          cnDirect: '国内直连竖屏高速节点 · 1080P/4K',
          globalCdn: 'Global CDN Edge · 9:16 Vertical',
        },
        patronBonus: {
          note: '公开集永久免费看；成为点灯人及以上即可解锁全 27 集纯净完整版与打包收藏链接。',
          downloads: [
            {
              name: '附身APP_EP01-27_纯净高清完整合集.zip',
              size: '3.4 GB',
              minTier: 'lightkeeper',
              unlocked: false,
              routeLabel: '高速网盘 / 会员直链',
            },
            {
              name: '《附身APP》27集分场剧本与提示词复盘笔记.pdf',
              size: '42 MB',
              minTier: 'companion',
              unlocked: false,
              routeLabel: '同行者专属',
            },
          ],
        },
      },
      {
        id: 'arc-02',
        code: 'SERIES-02',
        title: '《变身相机》漫展奇遇系列',
        enTitle: 'Morph Camera — Cosplay & Twist Anthology',
        series: 'disguise',
        seriesLabel: '变身相机 · 脑洞伪装',
        category: 'cut',
        categoryLabel: '纯净高清完整版',
        year: '2026',
        duration: '06:40 · 多结局',
        aspectRatio: '9:16 竖屏',
        minTier: 'lightkeeper',
        unlocked: false,
        cover: './images/work-overpass.jpg',
        summary:
          '漫展后台捡到一台老式变身相机，快门按下后不仅能瞬间复刻造型与声线，还引发了一场真假难辨的后台乌龙与身份逆袭！',
        directorNote:
          '公域抖音/B站版为过审节奏裁掉了不少细节；这里收录完整流畅的纯净高清版，包含原创造型切换演示与幕后“这种视频是怎么制作出来的”彩蛋解析。',
        specs: ['9:16 竖屏高清', '含制作花絮彩蛋', '原创国风造型'],
        credits: ['制作 / 剪辑：零号制作人', 'AI 生成标注 · 严格 SFW'],
        highlights: [
          '漫展后台按下快门瞬间的白光特效与无缝转场',
          '真假 Coser 同框对话的演技反差名场面',
          '片尾附带本片即梦/AI 工作流幕后制作揭秘',
        ],
        streams: {
          cnDirect: '国内直连节点 · 纯净高清版',
          globalCdn: 'Global CDN Edge',
        },
        patronBonus: {
          note: '点灯人及以上已解锁《变身相机》纯净完整版与花絮。',
          downloads: [
            {
              name: '变身相机_纯净无水印完整版.mp4',
              size: '126 MB',
              minTier: 'lightkeeper',
              unlocked: false,
              routeLabel: '高速直下',
            },
          ],
        },
      },
      {
        id: 'arc-03',
        code: 'SERIES-03',
        title: '《现实改变笔记》&《邪记》脑洞反转合集',
        enTitle: 'Reality Note & Mirage Chronicles',
        series: 'hypnosis',
        seriesLabel: '催眠与规则改写',
        category: 'cut',
        categoryLabel: '同行者抢先合集',
        year: '2026',
        duration: '合集 18:20',
        aspectRatio: '9:16 竖屏',
        minTier: 'companion',
        unlocked: false,
        cover: './images/work-soundscape.jpg',
        summary:
          '写下一句荒诞设定就能改写周围人的认知？收录《现实改变笔记》《影子附身术的各种用法》《握手附身》《邪记 1-8》全系列强反转短片。',
        directorNote:
          '纯正的快节奏 B 级脑洞爽片合集！所有爽点聚焦在“规则漏洞利用、身份错位喜剧、反派被反杀打脸”，零拖沓、集集有钩子。',
        specs: ['8 部短片合集', '强反转快节奏', '无广告纯净版'],
        credits: ['编导 / 后期：零号制作人', '同行者抢先看'],
        highlights: [
          '《影子附身术的各种用法》：脑洞大开的踩影子接管视角玩法',
          '《握手附身》与《液体变身》：一镜到底变形视觉实验',
          '《邪记 1-8》上下合集：连贯长线反转一气呵成看完',
        ],
        streams: {
          cnDirect: '国内直连合集高速流',
          globalCdn: 'Global CDN Edge',
        },
        patronBonus: {
          note: '同行者及以上已完整解锁合集在线观看与打包下载。',
          downloads: [
            {
              name: '现实改变笔记_邪记_脑洞合集_1080P.zip',
              size: '1.8 GB',
              minTier: 'companion',
              unlocked: false,
              routeLabel: '高速打包直下',
            },
          ],
        },
      },
      {
        id: 'arc-04',
        code: 'SERIES-04',
        title: '《液态特工》& 未公开脑洞废片大合集',
        enTitle: 'Liquid Agent & Unreleased Outtakes',
        series: 'pipeline',
        seriesLabel: '未公开试作与花絮',
        category: 'process',
        categoryLabel: '出品人内部档案',
        year: '2026',
        duration: '22:15 幕后大合集',
        aspectRatio: '9:16 / 16:9',
        minTier: 'coproducer',
        unlocked: false,
        cover: './images/work-archive.jpg',
        summary:
          '收录《液态特工》《史莱姆附身实验》《分魂片段》以及 40 分钟从未公开发布的 AI 抽卡神级反转废片与爆笑翻车花絮。',
        directorNote:
          '每一部成片背后其实都有 5 倍以上的 AI 抽卡素材和被砍掉的脑洞支线。把这些压箱底的未公开试作和声线测试打包回馈给深度支持算力的联合出品人。',
        specs: ['未公开试作合集', '含角色声线样本', '附抽卡避坑复盘'],
        credits: ['整理：零号制作人', '联合出品人专属回馈'],
        highlights: [
          '《液态特工》与《分魂片段》早期视觉风格对照测试',
          '爆笑 AI 抽卡翻车合集：那些差点毁掉整集的离谱生成画面',
          '如何把 30% 成功率的抽卡素材剪成丝滑连贯短剧的剪辑心法',
        ],
        streams: {
          cnDirect: '联合出品人专属高速节点',
          globalCdn: 'Global CDN Edge',
        },
        patronBonus: {
          note: '感谢深度托举算力！全部未公开废片合集与工程笔记已为你解锁。',
          downloads: [
            {
              name: 'Unreleased_Outtakes_LiquidAgent_Pack.zip',
              size: '2.2 GB',
              minTier: 'coproducer',
              unlocked: false,
              routeLabel: '联合出品人直链',
            },
          ],
        },
      },
    ],
    aiProducts: [
      {
        id: 'prod-script-agent',
        code: 'TOOL-01',
        name: '多智能体剧本管理器（自研 AI 写作工具）',
        enName: 'Multi-Agent Story & Script Manager',
        version: 'v1.0 本地开源架构',
        status: '同行者可下载本地包',
        minTier: 'companion',
        fullTier: 'companion',
        unlocked: false,
        fullUnlocked: false,
        category: '自研 AI 软件产品',
        cover: './images/work-archive.jpg',
        summary:
          '我用来写长篇连载与短剧脚本的自研工具：WorldAgent + 多角色独立 CharacterAgent + DirectorAgent 时间轴调度，彻底解决 AI 写长剧本人物失忆和人设崩塌。',
        features: [
          '每个角色拥有独立人设边界、能力限制与分层长短期记忆',
          '支持时间轴回滚重写，轻松测试不同附身/反转分支剧情',
          'React + FastAPI + SQLite 本地运行，自带你的 API Key 即可开写',
        ],
        actionLabel: '获取本地安装包与文档',
        actionType: 'download',
      },
      {
        id: 'prod-branch',
        code: 'TOOL-02',
        name: '《附身 APP》网页互动分支剧场',
        enName: 'Possession App — Interactive Web Story',
        version: 'v0.9 公测可玩',
        status: '第 1 幕免费试玩 · 同行者解锁全结局',
        minTier: 'free',
        fullTier: 'companion',
        unlocked: true,
        fullUnlocked: false,
        category: 'AI 互动脑洞小游戏',
        cover: './images/work-echoes.jpg',
        summary:
          '直接把《附身 APP》做成网页互动分支剧情：由你亲自点击手机上的「附身」按钮，在不同场景切换身份视角，触发 6 种意想不到的爆笑与悬疑反转结局！',
        features: [
          '手机/电脑浏览器即开即玩，免下载免梯子',
          '第 1 幕所有人免费体验，同行者解锁隐藏幕后真结局',
          '随主线剧集同步追加新互动章节',
        ],
        actionLabel: '立即点开互动试玩',
        actionType: 'interactive-demo',
      },
      {
        id: 'prod-pipeline',
        code: 'TOOL-03',
        name: 'AI 竖屏短剧一致性与声线制作套件',
        enName: 'Vertical AI Drama Consistency & Voice Kit',
        version: 'v2.0 实战笔记',
        status: '同行者 & 出品人共享',
        minTier: 'companion',
        fullTier: 'coproducer',
        unlocked: false,
        fullUnlocked: false,
        category: 'AI 短剧工作流',
        cover: './images/work-soundscape.jpg',
        summary:
          '整理自 27 集《附身 APP》实战经验：如何在即梦/视频模型里稳住主角脸、快速换装不变形、搭配多角色声线以及省掉一半抽卡积分的实战模板。',
        features: [
          '实测可用的分镜拆解模板与角色一致性提示词规范',
          '省积分技巧：单集控制抽卡成本的实战复盘清单',
          '持续同步最新视频模型参数经验',
        ],
        actionLabel: '下载工作流与实战模板',
        actionType: 'download',
      },
    ],
    posts: [
      {
        id: 'log-14',
        number: 'LOG #14',
        title: '做了 27 集《附身 APP》后，我建了这个小站：主要是回血 AI 抽卡成本',
        date: '2026-12-17',
        readTime: '3 分钟',
        minTier: 'free',
        unlocked: true,
        tags: ['建站说明', '成本透明'],
        excerpt:
          '跟老粉们交个底：做一集高一致性的 AI 竖屏短剧，视频模型抽卡积分和算力真的像流水一样烧。建这个会员小站，目标很实在——每月回血 ¥10,000 成本，就能安心一直更下去。',
        content: [
          '很多从 B 站、抖音和闲鱼一路追过来的老粉都知道，《附身 APP》不知不觉已经做到 27 集了，中间还做了《变身相机》《现实改变笔记》《邪记》好几个脑洞系列。',
          '实话实说，AI 生成看着酷，但真要做到人物不崩脸、动作连贯、配音贴脸，每一集背后烧掉的抽卡积分、会员算力和剪辑时间都是一笔不小的硬成本。靠纯公域流量分成根本 cover 不住。',
          '所以我搭了这个独立小站：公开版继续在各大平台免费发；如果你喜欢看这些脑洞反转短剧，想帮我分担点 AI 算力钱，可以通过微信/支付宝小店领一张 12 位同行通行码，回来 1 秒解锁全系列纯净高清完整版、抢先看新集、玩互动剧场，还能拿走我自研的「多智能体剧本管理器」和制作工作流！',
          '目标定在每月 ¥10,000 回血成本，不画大饼、不搞焦虑促销，感谢每一位帮我充算力的同行者！',
        ],
        likes: 164,
        comments: [
          {
            id: 'c-1',
            author: '阿木',
            tier: 'companion',
            memberNo: '#0024',
            date: '2026-12-17',
            text: '从第 2 集一路追到第 27 集！终于有个统一追更的地方了，39 块帮 UP 主充点抽卡积分太值了！',
          },
          {
            id: 'c-2',
            author: '周明远',
            tier: 'coproducer',
            memberNo: '#0009',
            date: '2026-12-17',
            text: '顺便夸一下那个多智能体剧本管理器，拿来写我自己的脑洞大纲真的不崩人设，催更第 28 集！',
          },
        ],
      },
      {
        id: 'log-13',
        number: 'LOG #13',
        title: '实测复盘：做一集 3 分钟《附身 APP》要烧多少积分，怎么省掉一半废片？',
        date: '2026-12-10',
        readTime: '5 分钟',
        minTier: 'lightkeeper',
        unlocked: false,
        tags: ['AI 成本复盘', '制作技巧'],
        excerpt:
          '拆解我最近 5 集的真实抽卡账单：为什么前期硬抽浪费了 60% 积分，以及改用「定妆三视图 + 镜头分段锚定」后的省钱实战经验。',
        content: [
          '最开始做前几集的时候，我经常为了一个 4 秒钟的换身份微表情抽卡十几二十次，一集下来光视频模型积分就烧掉好几百块。',
          '后来摸索出一套省钱管线：第一，先用高一致性静态图把主角定妆和场景光影彻底锁死，绝不靠视频模型自己瞎猜服装细节；第二，把「附身切换」的瞬间拆成“手持 App 特写 + 眼神微滞 0.5 秒 + 换人后的反差动作”三个短镜头，每个镜头只做一个单一动作，出片成功率直接从 25% 提到 75%！',
          '完整提示词模板和分镜表格已经放进 TOOL-03 套件包，同行者可以直接下载复用。',
        ],
        likes: 98,
        comments: [],
      },
      {
        id: 'log-12',
        number: 'LOG #12',
        title: '【同行者抢先】《附身 APP》EP.28 脑洞大纲与两个爆笑反转方案',
        date: '2026-12-04',
        readTime: '4 分钟',
        minTier: 'companion',
        unlocked: false,
        tags: ['EP.28 抢先看', '剧本草稿'],
        excerpt:
          '第 28 集打算把《变身相机》和《附身 APP》做一次联动！提前公开两版反转大纲，欢迎在右侧投票选出下周先拍哪一版。',
        content: [
          '好多老粉留言想看《变身相机》和《附身 APP》联动——如果两台外挂神器在同一个漫展现场撞车，两个互相以为自己拿了主角剧本的人同时按下按钮，到底谁附了谁？',
          '目前写了两版节奏完全不同的大纲：A 版走爆笑乌龙互换反杀，B 版接回林博士的幕后分体主线悬疑。大家直接在右侧共创投票里点一下，票数最高的那版下周立刻进制作！',
        ],
        likes: 87,
        comments: [],
      },
    ],
    poll: {
      id: 'poll-2026-12',
      title: '《附身 APP》EP.28 下一集你想先看哪个脑洞反转？',
      subtitle: '同行者与联合出品人可投票 · 票数最高方案下周直接进制作',
      minTier: 'companion',
      canVote: false,
      userVote: null,
      totalVotes: 356,
      options: [
        {
          id: 'opt-crossover',
          label: '梦幻联动：《附身 APP》撞上《变身相机》，两位玩家互相顶替身份极限拉扯',
          votes: 146,
        },
        {
          id: 'opt-boss',
          label: '职场纯爽反杀：实习生意外附身傲慢总监，24 小时反手整顿黑心项目组',
          votes: 118,
        },
        {
          id: 'opt-doctor',
          label: '林博士主线推进：揭秘分体系统隐藏 BUG，原主角反向接管幕后大佬权限',
          votes: 92,
        },
      ],
    },
    patrons: [
      {
        id: 'p-1',
        memberNo: '#0009',
        name: '周明远',
        tier: 'coproducer',
        months: 8,
        since: '2026-05',
        message: '从前几集一路追过来，帮你分担点算力积分，把《附身 APP》做到 100 集！',
      },
      {
        id: 'p-2',
        memberNo: '#0024',
        name: '阿木',
        tier: 'companion',
        months: 6,
        since: '2026-07',
        message: '纯净高清版看着太爽了！下集投《附身 APP》联动《变身相机》！',
      },
      {
        id: 'p-3',
        memberNo: '#0056',
        name: '沈南星',
        tier: 'companion',
        months: 5,
        since: '2026-08',
        message: '多智能体剧本管理器很好用，39 块顺便看全集脑洞爽剧太超值了。',
      },
      {
        id: 'p-4',
        memberNo: '#0108',
        name: '小满',
        tier: 'lightkeeper',
        months: 4,
        since: '2026-09',
        message: '微店拿通行码回来一秒激活很方便，继续稳定周更加油！',
      },
      {
        id: 'p-5',
        memberNo: '#0159',
        name: '陈序',
        tier: 'companion',
        months: 3,
        since: '2026-10',
        message: '《现实改变笔记》和《邪记》一口气刷完，就爱这种快节奏脑洞反转！',
      },
      {
        id: 'p-6',
        memberNo: '#0214',
        name: '程砚',
        tier: 'lightkeeper',
        months: 1,
        since: '2026-12',
        message: '从 B 站找过来的，给 UP 主充点抽卡算力，期待第 28 集！',
      },
    ],
    coffees: [
      {
        id: 'cf-1',
        name: '白鸦',
        amount: 30,
        currency: 'CNY',
        provider: 'weidian',
        date: '2026-12-16',
        message: '给 UP 主充 30 块即梦积分，坐等第 28 集！',
      },
      {
        id: 'cf-2',
        name: '晚风',
        amount: 19,
        currency: 'CNY',
        provider: 'mianbaoduo',
        date: '2026-12-14',
        message: '变身相机那集转场太丝滑了，请喝杯咖啡！',
      },
      {
        id: 'cf-3',
        name: '北辰',
        amount: 66,
        currency: 'CNY',
        provider: 'xianyu',
        date: '2026-12-12',
        message: '老粉打卡回血算力，一直更新一直支持！',
      },
    ],
  };

  return {
    bootstrap: base,
    currentUser: null,
    codes: [
      {
        code: 'APP-LITE-2026',
        tierId: 'lightkeeper',
        durationDays: 30,
        note: '体验测试码 · 算力点灯人 30天',
        status: 'active',
        createdAt: now,
        redeemedByEmail: null,
        redeemedAt: null,
      },
      {
        code: 'APP-COMP-2026',
        tierId: 'companion',
        durationDays: 30,
        note: '体验测试码 · 剧场同行者 30天',
        status: 'active',
        createdAt: now,
        redeemedByEmail: null,
        redeemedAt: null,
      },
      {
        code: 'APP-PROD-2026',
        tierId: 'coproducer',
        durationDays: 90,
        note: '体验测试码 · 联合出品赞助 90天',
        status: 'active',
        createdAt: now,
        redeemedByEmail: null,
        redeemedAt: null,
      },
    ],
    orders: [
      {
        id: 'ORD-DEMO-01',
        email: 'linche@example.com',
        provider: 'weidian',
        paymentMethod: '微店 12 位通行码',
        tierId: 'companion',
        durationDays: 30,
        amountCny: 39,
        status: 'confirmed',
        label: '剧场同行者 · 月度通行码',
        createdAt: now,
      },
    ],
    nextSeq: 215,
    pollUserVote: null,
  };
}

function loadState(): StaticDbState {
  try {
    const raw = localStorage.getItem(STATIC_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StaticDbState;
  } catch {
    // ignore
  }
  const fresh = createInitialStaticState();
  saveState(fresh);
  return fresh;
}

function saveState(state: StaticDbState) {
  try {
    localStorage.setItem(STATIC_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function buildPayload(state: StaticDbState): BootstrapPayload {
  const userTier: TierId = state.currentUser?.tier || 'free';
  const totalVotes = state.bootstrap.poll.options.reduce((s, o) => s + o.votes, 0);
  const progressPercent = Math.min(
    180,
    Math.round(
      (state.bootstrap.stats.currentPledgedCny /
        Math.max(1, state.bootstrap.site.monthlyGoal.targetCny)) *
        100,
    ),
  );

  return {
    ...state.bootstrap,
    stats: {
      ...state.bootstrap.stats,
      targetCny: state.bootstrap.site.monthlyGoal.targetCny,
      progressPercent,
    },
    user: state.currentUser,
    works: state.bootstrap.works.map((w) => {
      const ownsVolume = Boolean(
        w.volumeId && state.currentUser?.ownedVolumes?.some((v) => v.volumeId === w.volumeId),
      );
      let unlocked = false;
      let unlockedReason: 'free' | 'volume-owned' | 'subscription' | 'locked' = 'locked';
      if (w.minTier === 'free') {
        unlocked = true;
        unlockedReason = ownsVolume ? 'volume-owned' : 'free';
      } else if (ownsVolume) {
        unlocked = true;
        unlockedReason = 'volume-owned';
      } else if (w.accessMode === 'archive-pack') {
        unlocked = false;
        unlockedReason = 'locked';
      } else if (hasAccess(userTier, w.minTier)) {
        unlocked = true;
        unlockedReason = 'subscription';
      }
      return {
        ...w,
        unlocked,
        unlockedByVolume: ownsVolume,
        unlockedReason,
        patronBonus: {
          ...w.patronBonus,
          downloads: w.patronBonus.downloads.map((d) => ({
            ...d,
            unlocked:
              ownsVolume ||
              (w.accessMode !== 'archive-pack' && hasAccess(userTier, d.minTier)),
          })),
        },
      };
    }),
    aiProducts: state.bootstrap.aiProducts.map((p) => ({
      ...p,
      unlocked: hasAccess(userTier, p.minTier),
      fullUnlocked: hasAccess(userTier, p.fullTier),
    })),
    posts: state.bootstrap.posts.map((p) => {
      const unlocked = hasAccess(userTier, p.minTier);
      return {
        ...p,
        unlocked,
        content: unlocked ? p.content : p.content.slice(0, 1),
      };
    }),
    poll: {
      ...state.bootstrap.poll,
      canVote: Boolean(state.currentUser && hasAccess(userTier, state.bootstrap.poll.minTier)),
      userVote: state.pollUserVote,
      totalVotes,
    },
  };
}

function ensureUser(state: StaticDbState, email?: string, name?: string): CurrentUser {
  if (state.currentUser) {
    if (name?.trim()) state.currentUser.name = name.trim();
    return state.currentUser;
  }
  const cleanEmail = (email || 'patron@mirage-drama.example').trim().toLowerCase();
  const now = new Date().toISOString();
  state.currentUser = {
    id: `u-${Date.now().toString(36)}`,
    name: name?.trim() || cleanEmail.split('@')[0],
    email: cleanEmail,
    tier: 'free',
    rawTier: 'free',
    billingCycle: 'monthly',
    memberNo: null,
    expiresAt: null,
    joinedAt: now.slice(0, 10),
    patronMessage: '',
    history: [],
    sessions: [
      {
        sessionId: 'local-browser',
        deviceLabel: '当前浏览器设备',
        createdAt: now,
        lastSeenAt: now,
        isCurrent: true,
      },
    ],
  };
  return state.currentUser;
}

export const staticEngine = {
  bootstrap: async (): Promise<BootstrapPayload> => buildPayload(loadState()),

  register: async (email: string, _password: string, name?: string) => {
    const state = loadState();
    state.currentUser = null;
    ensureUser(state, email, name);
    saveState(state);
    return { token: 'static', deviceWarning: null, bootstrap: buildPayload(state) };
  },

  login: async (email: string, _password: string) => {
    const state = loadState();
    const clean = email.trim().toLowerCase();
    if (clean === 'linche@example.com') {
      const now = new Date().toISOString();
      state.currentUser = {
        id: 'u-demo',
        name: '阿木',
        email: clean,
        tier: 'companion',
        rawTier: 'companion',
        billingCycle: 'monthly',
        memberNo: '#0024',
        expiresAt: new Date(Date.now() + 28 * 86400 * 1000).toISOString(),
        joinedAt: '2026-07-12',
        patronMessage: '纯净高清版看着太爽了！',
        history: [
          {
            id: 'ORD-DEMO-01',
            date: now.slice(0, 10),
            provider: 'weidian',
            paymentMethod: '微店 12 位通行码',
            label: '剧场同行者 · 月度通行码',
            amount: 39,
            status: 'confirmed',
          },
        ],
        sessions: [
          {
            sessionId: 'local-browser',
            deviceLabel: '当前浏览器设备',
            createdAt: now,
            lastSeenAt: now,
            isCurrent: true,
          },
        ],
      };
    } else {
      state.currentUser = null;
      ensureUser(state, clean);
    }
    saveState(state);
    return { token: 'static', deviceWarning: null, bootstrap: buildPayload(state) };
  },

  switchDemoPersona: async (tier: TierId) => {
    const state = loadState();
    if (tier === 'free') {
      state.currentUser = null;
      saveState(state);
      return buildPayload(state);
    }
    const u = ensureUser(state, 'linche@example.com', '阿木');
    u.tier = tier;
    u.rawTier = tier;
    u.memberNo = u.memberNo || '#0024';
    u.expiresAt = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    saveState(state);
    return buildPayload(state);
  },

  logout: async () => {
    const state = loadState();
    state.currentUser = null;
    saveState(state);
    return buildPayload(state);
  },

  revokeSession: async () => ({ ok: true, bootstrap: buildPayload(loadState()) }),

  checkout: async (payload: {
    tierId: Exclude<TierId, 'free'>;
    billingCycle: BillingCycle;
    channelId: string;
    paymentMethod: string;
    name?: string;
    email?: string;
    message?: string;
    simulateInstant: boolean;
  }) => {
    const state = loadState();
    const tier = state.bootstrap.tiers.find((t) => t.id === payload.tierId) || state.bootstrap.tiers[1];
    const channel =
      state.bootstrap.paymentConfig.channels.find((c) => c.id === payload.channelId) ||
      state.bootstrap.paymentConfig.channels[0];
    const amountCny =
      payload.billingCycle === 'yearly'
        ? tier.yearlyPrice
        : payload.billingCycle === 'quarterly'
          ? (tier.quarterlyPrice ?? Math.round(tier.monthlyPrice * 3 * 0.92))
          : tier.monthlyPrice;

    if (!payload.simulateInstant) {
      return {
        mode: 'redirect' as const,
        redirectUrl: channel.checkoutBaseUrl,
        channelName: channel.name,
        note: channel.note,
      };
    }

    const u = ensureUser(state, payload.email, payload.name);
    const days =
      payload.billingCycle === 'yearly' ? 365 : payload.billingCycle === 'quarterly' ? 90 : 30;
    const cycleLabel =
      payload.billingCycle === 'yearly' ? '年度' : payload.billingCycle === 'quarterly' ? '季度' : '月度';
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + days * 86400 * 1000).toISOString();
    if (!u.memberNo) u.memberNo = `#${String(state.nextSeq++).padStart(4, '0')}`;
    u.tier = tier.id;
    u.rawTier = tier.id;
    u.billingCycle = payload.billingCycle;
    u.expiresAt = expiresAt;
    if (payload.message) u.patronMessage = payload.message;

    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
    u.history.unshift({
      id: orderId,
      date: now.slice(0, 10),
      provider: channel.id,
      paymentMethod: payload.paymentMethod,
      label: `${tier.name} · ${cycleLabel} (${channel.name})`,
      amount: amountCny,
      status: 'confirmed',
    });

    state.orders.unshift({
      id: orderId,
      email: u.email,
      provider: channel.id,
      paymentMethod: payload.paymentMethod,
      tierId: tier.id,
      durationDays: days,
      amountCny,
      status: 'confirmed',
      label: `${tier.name} · 演示开通`,
      createdAt: now,
    });
    state.bootstrap.stats.currentPledgedCny += tier.monthlyPrice;
    state.bootstrap.stats.totalPatrons += 1;
    state.bootstrap.patrons.unshift({
      id: `p-${Date.now()}`,
      name: u.name,
      memberNo: u.memberNo,
      tier: tier.id,
      months: 1,
      since: now.slice(0, 7),
      message: payload.message || `加入「${tier.name}」，支持《附身 APP》持续更新！`,
    });

    saveState(state);
    return {
      mode: 'confirmed' as const,
      token: 'static',
      receipt: { orderId, amountCny, expiresAt, provider: channel.id, paymentMethod: payload.paymentMethod },
      bootstrap: buildPayload(state),
    };
  },

  redeemCode: async (payload: { code: string; email?: string; name?: string }) => {
    const state = loadState();
    const clean = payload.code.trim().toUpperCase();
    const match = state.codes.find((c) => c.code === clean);
    if (!match) throw new Error('通行码不存在，请核对拼写（可点 APP-COMP-2026 体验）');
    if (match.status !== 'active') throw new Error('该通行码已被兑换或已作废');

    const u = ensureUser(state, payload.email, payload.name);
    const now = new Date().toISOString();

    if (match.grantType === 'tickets' && Number(match.ticketCount || 0) > 0) {
      const add = Number(match.ticketCount || 4);
      u.tickets = Number(u.tickets || 0) + add;
      match.status = 'redeemed';
      match.redeemedByEmail = u.email;
      match.redeemedAt = now;
      const orderId = `TKT-${Date.now().toString(36).toUpperCase()}`;
      u.history.unshift({
        id: orderId,
        date: now.slice(0, 10),
        provider: 'ticket-card',
        paymentMethod: '随心放映次卡',
        label: `充入 ${add} 张永久放映券 (${clean})`,
        amount: 0,
        status: 'confirmed',
      });
      saveState(state);
      return {
        ok: true,
        token: 'static',
        receipt: {
          orderId,
          code: clean,
          grantType: 'tickets' as const,
          tierId: 'lightkeeper' as const,
          ticketCount: add,
          totalTickets: u.tickets,
          durationDays: 0,
          expiresAt: null,
        },
        bootstrap: buildPayload(state),
      };
    }

    if (match.grantType === 'volume' && match.volumeId) {
      if (!u.ownedVolumes) u.ownedVolumes = [];
      const volLabel = match.volumeLabel || `${match.volumeId} 月度作品卷`;
      if (!u.ownedVolumes.some((v) => v.volumeId === match.volumeId)) {
        u.ownedVolumes.unshift({
          volumeId: match.volumeId,
          volumeLabel: volLabel,
          source: 'unlock-card',
          unlockedAt: now,
        });
      }
      match.status = 'redeemed';
      match.redeemedByEmail = u.email;
      match.redeemedAt = now;
      const orderId = `VOL-${Date.now().toString(36).toUpperCase()}`;
      u.history.unshift({
        id: orderId,
        date: now.slice(0, 10),
        provider: 'unlock-card',
        paymentMethod: '月度解锁卡',
        label: `永久解锁 · ${volLabel} (${clean})`,
        amount: 0,
        status: 'confirmed',
      });
      saveState(state);
      return {
        ok: true,
        token: 'static',
        receipt: {
          orderId,
          code: clean,
          grantType: 'volume' as const,
          tierId: 'lightkeeper' as const,
          volumeId: match.volumeId,
          volumeLabel: volLabel,
          durationDays: 0,
          expiresAt: null,
        },
        bootstrap: buildPayload(state),
      };
    }

    const baseMs = u.expiresAt && Date.parse(u.expiresAt) > Date.now() ? Date.parse(u.expiresAt) : Date.now();
    const expiresAt = new Date(baseMs + match.durationDays * 86400 * 1000).toISOString();
    if (!u.memberNo) u.memberNo = `#${String(state.nextSeq++).padStart(4, '0')}`;
    const safeTier: Exclude<TierId, 'free'> =
      match.tierId === 'volume' || match.tierId === 'tickets' ? 'companion' : match.tierId;
    u.tier = safeTier;
    u.rawTier = safeTier;
    u.expiresAt = expiresAt;
    const bonusPerMo = safeTier === 'coproducer' ? 2 : safeTier === 'companion' ? 1 : 0;
    if (bonusPerMo > 0) {
      u.tickets = Number(u.tickets || 0) + Math.max(1, Math.round(match.durationDays / 30)) * bonusPerMo;
    }

    match.status = 'redeemed';
    match.redeemedByEmail = u.email;
    match.redeemedAt = now;

    const orderId = `RED-${Date.now().toString(36).toUpperCase()}`;
    u.history.unshift({
      id: orderId,
      date: now.slice(0, 10),
      provider: 'redeem-code',
      paymentMethod: '12位通行码核销',
      label: `通行码核销 · ${clean} (${match.durationDays}天)`,
      amount: 0,
      status: 'confirmed',
    });
    state.orders.unshift({
      id: orderId,
      email: u.email,
      provider: 'redeem-code',
      paymentMethod: '12位通行码',
      tierId: safeTier,
      durationDays: match.durationDays,
      amountCny: 0,
      status: 'confirmed',
      label: `通行码核销 · ${clean}`,
      createdAt: now,
    });

    const tierObj = state.bootstrap.tiers.find((t) => t.id === safeTier);
    if (tierObj) {
      state.bootstrap.stats.currentPledgedCny += tierObj.monthlyPrice;
      state.bootstrap.stats.totalPatrons += 1;
    }

    saveState(state);
    return {
      ok: true,
      token: 'static',
      receipt: {
        orderId,
        code: clean,
        grantType: 'membership' as const,
        tierId: safeTier,
        durationDays: match.durationDays,
        expiresAt,
      },
      bootstrap: buildPayload(state),
    };
  },

  unlockWorkWithTicket: async (workId: string) => {
    const state = loadState();
    const u = state.currentUser;
    if (!u) throw new Error('请先登录账号后再使用放映券解锁');
    const work = state.bootstrap.works.find((w) => w.id === workId);
    if (!work) throw new Error('未找到对应剧集或卷册');
    const volumeId = work.volumeId || work.id;
    const volumeLabel = work.volumeLabel || work.title;
    if (!u.ownedVolumes) u.ownedVolumes = [];
    if (u.ownedVolumes.some((v) => v.volumeId === volumeId)) {
      return {
        ok: true,
        alreadyOwned: true,
        remainingTickets: Number(u.tickets || 0),
        volumeId,
        volumeLabel,
        bootstrap: buildPayload(state),
      };
    }
    if (Number(u.tickets || 0) < 1) {
      throw new Error('放映券余额不足（当前 0 张），请先核销「¥40 随心 4 次放映卡」');
    }
    u.tickets = Number(u.tickets || 0) - 1;
    const now = new Date().toISOString();
    u.ownedVolumes.unshift({
      volumeId,
      volumeLabel,
      source: 'ticket',
      unlockedAt: now,
    });
    u.history.unshift({
      id: `USE-${Date.now().toString(36).toUpperCase()}`,
      date: now.slice(0, 10),
      provider: 'ticket-use',
      paymentMethod: '消耗 1 张放映券',
      label: `消耗 1 张放映券永久解锁 · ${volumeLabel}`,
      amount: 0,
      status: 'confirmed',
    });
    saveState(state);
    return {
      ok: true,
      remainingTickets: u.tickets,
      volumeId,
      volumeLabel,
      bootstrap: buildPayload(state),
    };
  },

  cancelMembership: async () => {
    const state = loadState();
    if (state.currentUser) {
      state.currentUser.tier = 'free';
      state.currentUser.rawTier = 'free';
      state.currentUser.expiresAt = null;
    }
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },

  updateProfile: async (payload: { name?: string; patronMessage?: string }) => {
    const state = loadState();
    if (state.currentUser) {
      if (payload.name?.trim()) state.currentUser.name = payload.name.trim();
      if (typeof payload.patronMessage === 'string') {
        state.currentUser.patronMessage = payload.patronMessage.trim();
      }
    }
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },

  sendCoffee: async (payload: { name: string; amount: number; message: string }) => {
    const state = loadState();
    const id = `COF-${Date.now().toString(36).toUpperCase()}`;
    state.bootstrap.coffees.unshift({
      id,
      name: payload.name,
      amount: payload.amount,
      currency: 'CNY',
      provider: 'shop',
      date: new Date().toISOString().slice(0, 10),
      message: payload.message,
    });
    state.bootstrap.stats.coffeeCount += 1;
    state.bootstrap.stats.coffeeTotalCny += payload.amount;
    saveState(state);
    return { receipt: { orderId: id, amountCny: payload.amount }, bootstrap: buildPayload(state) };
  },

  likePost: async (postId: string) => {
    const state = loadState();
    const post = state.bootstrap.posts.find((p) => p.id === postId);
    if (post) post.likes += 1;
    saveState(state);
    return { likes: post?.likes || 0, bootstrap: buildPayload(state) };
  },

  addComment: async (postId: string, text: string, author?: string) => {
    const state = loadState();
    const post = state.bootstrap.posts.find((p) => p.id === postId);
    if (post) {
      post.comments.push({
        id: `c-${Date.now()}`,
        author: state.currentUser?.name || author || '路过观众',
        tier: state.currentUser?.tier || 'free',
        memberNo: state.currentUser?.memberNo || null,
        date: new Date().toISOString().slice(0, 10),
        text,
      });
    }
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },

  votePoll: async (optionId: string) => {
    const state = loadState();
    const userTier: TierId = state.currentUser?.tier || 'free';
    if (!state.currentUser || !hasAccess(userTier, state.bootstrap.poll.minTier)) {
      throw new Error('需要「剧场同行者」及以上身份才能投票');
    }
    if (state.pollUserVote && state.pollUserVote !== optionId) {
      const prev = state.bootstrap.poll.options.find((o) => o.id === state.pollUserVote);
      if (prev && prev.votes > 0) prev.votes -= 1;
    }
    if (state.pollUserVote !== optionId) {
      const next = state.bootstrap.poll.options.find((o) => o.id === optionId);
      if (next) next.votes += 1;
      state.pollUserVote = optionId;
    }
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },

  adminVerifyPin: async () => ({ ok: true, unlocked: true, adminPinRequired: false }),

  adminOverview: async () => {
    const state = loadState();
    return { codes: state.codes, orders: state.orders };
  },

  adminUpdateSite: async (payload: Record<string, unknown>) => {
    const state = loadState();
    const s = state.bootstrap.site;
    if (typeof payload.brandName === 'string') s.brandName = payload.brandName;
    if (typeof payload.creatorName === 'string') s.creatorName = payload.creatorName;
    if (typeof payload.location === 'string') s.location = payload.location;
    if (typeof payload.statusBadge === 'string') s.statusBadge = payload.statusBadge;
    if (typeof payload.headline === 'string') s.headline = payload.headline;
    if (typeof payload.subheadline === 'string') s.subheadline = payload.subheadline;
    if (typeof payload.email === 'string') s.email = payload.email;
    if (typeof payload.targetCny === 'number' && payload.targetCny >= 500) {
      s.monthlyGoal.targetCny = payload.targetCny;
    }
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },

  adminUpdatePaymentConfig: async (payload: {
    channels?: Array<{ id: string; checkoutBaseUrl: string; enabled: boolean }>;
  }) => {
    const state = loadState();
    if (payload.channels) {
      state.bootstrap.paymentConfig.channels = state.bootstrap.paymentConfig.channels.map((ch) => {
        const patch = payload.channels?.find((p) => p.id === ch.id);
        return patch ? { ...ch, checkoutBaseUrl: patch.checkoutBaseUrl, enabled: patch.enabled } : ch;
      });
    }
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },

  adminGenerateCodes: async (payload: {
    grantType?: 'membership' | 'volume' | 'tickets';
    tierId?: Exclude<TierId, 'free'>;
    volumeId?: string;
    volumeLabel?: string;
    ticketCount?: number;
    durationDays?: number;
    count: number;
    note?: string;
  }) => {
    const state = loadState();
    const now = new Date().toISOString();
    const created: AdminRedeemCode[] = [];
    if (payload.grantType === 'tickets') {
      const tc = Math.min(50, Math.max(1, Number(payload.ticketCount) || 4));
      for (let i = 0; i < Math.min(50, Math.max(1, payload.count)); i++) {
        const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
        const item: AdminRedeemCode = {
          code: `TKT-${tc}-${rand}`,
          grantType: 'tickets',
          tierId: 'tickets',
          volumeId: null,
          volumeLabel: null,
          ticketCount: tc,
          durationDays: 0,
          note: payload.note || `随心放映次卡 · ${tc} 张通用券`,
          status: 'active',
          createdAt: now,
          redeemedByEmail: null,
          redeemedAt: null,
        };
        state.codes.unshift(item);
        created.push(item);
      }
    } else if (payload.grantType === 'volume') {
      const volId = (payload.volumeId || '2026-11').trim().toLowerCase();
      const volLabel = payload.volumeLabel || `${volId} 月度作品卷`;
      const tag = volId.replace(/^20/, '').replace(/-/g, '').toUpperCase().slice(0, 6) || 'VOL';
      for (let i = 0; i < Math.min(50, Math.max(1, payload.count)); i++) {
        const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
        const item: AdminRedeemCode = {
          code: `VOL-${tag}-${rand}`,
          grantType: 'volume',
          tierId: 'volume',
          volumeId: volId,
          volumeLabel: volLabel,
          durationDays: 0,
          note: payload.note || `月度解锁卡 · ${volLabel}`,
          status: 'active',
          createdAt: now,
          redeemedByEmail: null,
          redeemedAt: null,
        };
        state.codes.unshift(item);
        created.push(item);
      }
    } else {
      const safeTier = payload.tierId || 'companion';
      const safeDays = payload.durationDays || 30;
      const prefixMap = { lightkeeper: 'LITE', companion: 'COMP', coproducer: 'PROD' };
      const prefix = prefixMap[safeTier];
      for (let i = 0; i < Math.min(50, Math.max(1, payload.count)); i++) {
        const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
        const item: AdminRedeemCode = {
          code: `APP-${prefix}-${rand}`,
          grantType: 'membership',
          tierId: safeTier,
          volumeId: null,
          volumeLabel: null,
          durationDays: safeDays,
          note: payload.note || `${prefix} ${safeDays}天卡密`,
          status: 'active',
          createdAt: now,
          redeemedByEmail: null,
          redeemedAt: null,
        };
        state.codes.unshift(item);
        created.push(item);
      }
    }
    saveState(state);
    return { ok: true, created };
  },

  adminRevokeCode: async (code: string) => {
    const state = loadState();
    const match = state.codes.find((c) => c.code === code);
    if (match && match.status === 'active') match.status = 'revoked';
    saveState(state);
    return { ok: true };
  },

  adminCreatePost: async (payload: {
    title: string;
    body: string;
    minTier: TierId;
    tags?: string[];
  }) => {
    const state = loadState();
    const paras = payload.body.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    state.bootstrap.posts.unshift({
      id: `log-${Date.now()}`,
      number: `LOG #${state.bootstrap.posts.length + 12}`,
      title: payload.title,
      date: new Date().toISOString().slice(0, 10),
      readTime: '3 分钟',
      minTier: payload.minTier,
      unlocked: true,
      tags: payload.tags?.length ? payload.tags : ['工作室动态'],
      excerpt: paras[0]?.slice(0, 96) || payload.title,
      content: paras,
      likes: 1,
      comments: [],
    });
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },

  adminCreateWork: async (payload: {
    title: string;
    enTitle?: string;
    series?: string;
    category: 'film' | 'cut' | 'process';
    duration: string;
    aspectRatio: string;
    minTier: TierId;
    volumeId?: string;
    volumeLabel?: string;
    accessMode?: 'free-pilot' | 'monthly-window' | 'early-vault' | 'archive-pack';
    archivePriceCny?: number;
    memberArchivePriceCny?: number;
    summary: string;
    directorNote?: string;
    cover: string;
  }) => {
    const state = loadState();
    const code = `SERIES-${String(state.bootstrap.works.length + 1).padStart(2, '0')}`;
    const volumeId = payload.volumeId || new Date().toISOString().slice(0, 7);
    const accessMode = payload.accessMode || 'monthly-window';
    const volumeLabel = payload.volumeLabel || `${volumeId} 月度作品卷`;
    state.bootstrap.works.unshift({
      id: `${code.toLowerCase()}-${Date.now()}`,
      code,
      title: payload.title,
      enTitle: payload.enTitle || 'New Vertical Series',
      series: (payload.series as 'possession' | 'hypnosis' | 'disguise' | 'pipeline') || 'possession',
      seriesLabel: volumeLabel,
      category: payload.category,
      categoryLabel: '9:16 竖屏',
      year: volumeId.slice(0, 4) || String(new Date().getFullYear()),
      duration: payload.duration,
      aspectRatio: payload.aspectRatio,
      minTier: payload.minTier,
      volumeId,
      volumeLabel,
      accessMode,
      archivePriceCny: payload.archivePriceCny ?? 49,
      memberArchivePriceCny: payload.memberArchivePriceCny ?? 25,
      unlocked: true,
      cover: payload.cover,
      summary: payload.summary,
      directorNote: payload.directorNote || payload.summary,
      specs: ['9:16 竖屏', 'AI-Native'],
      credits: [`制作：${state.bootstrap.site.creatorName}`],
      highlights: ['由创作者工作台新发布至剧场。'],
      patronBonus: { note: '会员已解锁高清完整归档。', downloads: [] },
    });
    saveState(state);
    return { ok: true, bootstrap: buildPayload(state) };
  },
};
