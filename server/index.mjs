import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  MAX_DEVICES_PER_USER,
  createSessionWithDeviceLimit,
  formatMemberNo,
  generateRedeemCodesTx,
  getDb,
  getSetting,
  grantMembershipTx,
  hasAccess,
  hashPassword,
  redeemCodeTx,
  resolveEffectiveTier,
  setSetting,
  verifyPassword,
} from './db.mjs';
import {
  buildHostedCheckoutUrl,
  mapAmountToTier,
  verifyLemonSqueezySignature,
  verifyPaddleSignature,
  verifyUnifansSecret,
} from './paymentAdapter.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 3840);
const ADMIN_PIN = process.env.ADMIN_PIN || '';

const app = express();

// Preserve raw body for cryptographic webhook signature verification
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  }),
);
app.use(express.urlencoded({ extended: true }));

function getToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

function getCurrentUser(db, req) {
  const token = getToken(req);
  if (!token) return null;
  const session = db.prepare('SELECT token, user_id FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id);
  if (!user) return null;
  db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token = ?').run(
    new Date().toISOString(),
    token,
  );
  return user;
}

function isValidAdminPinReq(req) {
  if (!ADMIN_PIN) return true;
  const supplied = String(req.headers['x-admin-pin'] || req.body?.adminPin || '');
  if (!supplied) return false;
  const a = crypto.createHash('sha256').update(supplied).digest();
  const b = crypto.createHash('sha256').update(ADMIN_PIN).digest();
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res) {
  if (!isValidAdminPinReq(req)) {
    res.status(403).json({ error: '创作者工作台已启用口令锁，请输入正确的管理口令' });
    return false;
  }
  return true;
}

function computeStats(db, site, tiers) {
  const tierMap = Object.fromEntries(tiers.map((t) => [t.id, t]));
  const users = db.prepare('SELECT id, tier, expires_at FROM users').all();
  let extraMonthly = 0;
  let extraCount = 0;
  let demoDelta = 0;
  let demoCountDelta = 0;

  for (const u of users) {
    const effTier = resolveEffectiveTier(u);
    const price = tierMap[effTier]?.monthlyPrice || 0;
    if (u.id === 'u-demo-companion') {
      demoDelta = price - (tierMap.companion?.monthlyPrice || 68);
      demoCountDelta = effTier === 'free' ? -1 : 0;
    } else if (effTier !== 'free') {
      extraMonthly += price;
      extraCount += 1;
    }
  }

  const coffeeAgg = db
    .prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS total FROM coffees')
    .get();
  const activeOrdersAgg = db
    .prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_cny), 0) AS total FROM orders WHERE status = 'confirmed'")
    .get();

  const currentPledgedCny = Math.max(
    0,
    Number(site.monthlyGoal.basePledgedCny || 0) + extraMonthly + demoDelta,
  );
  const totalPatrons = Math.max(
    0,
    Number(site.monthlyGoal.basePatronCount || 0) + extraCount + demoCountDelta,
  );
  const progressPercent = Math.min(
    180,
    Math.round((currentPledgedCny / Math.max(1, Number(site.monthlyGoal.targetCny || 1))) * 100),
  );

  return {
    currentPledgedCny,
    targetCny: site.monthlyGoal.targetCny,
    progressPercent,
    totalPatrons,
    coffeeCount: Number(coffeeAgg?.cnt || 0),
    coffeeTotalCny: Number(coffeeAgg?.total || 0),
    recordedOrdersCount: Number(activeOrdersAgg?.cnt || 0),
    recordedRevenueCny: Number(activeOrdersAgg?.total || 0),
    maxDevicesPerUser: MAX_DEVICES_PER_USER,
  };
}

function buildBootstrapPayload(db, user, currentToken = null) {
  const site = getSetting(db, 'site');
  const paymentConfig = getSetting(db, 'paymentConfig');
  const tiers = getSetting(db, 'tiers');
  const poll = getSetting(db, 'poll');
  const effectiveTier = resolveEffectiveTier(user);

  const ownedVolumes = user
    ? db
        .prepare(
          `SELECT volume_id AS volumeId, volume_label AS volumeLabel, source, unlocked_at AS unlockedAt
           FROM user_volumes WHERE user_id = ? ORDER BY unlocked_at DESC`,
        )
        .all(user.id)
    : [];
  const ownedVolumeSet = new Set(ownedVolumes.map((v) => v.volumeId));

  const rawWorks = db
    .prepare('SELECT data_json FROM works ORDER BY sort_order ASC, created_at DESC')
    .all();
  const works = rawWorks.map((r) => {
    const w = JSON.parse(r.data_json);
    const ownsVolume = Boolean(w.volumeId && ownedVolumeSet.has(w.volumeId));
    let unlocked = false;
    let unlockedReason = 'locked';
    if (w.minTier === 'free') {
      unlocked = true;
      unlockedReason = ownsVolume ? 'volume-owned' : 'free';
    } else if (ownsVolume) {
      unlocked = true;
      unlockedReason = 'volume-owned';
    } else if (w.accessMode === 'archive-pack') {
      unlocked = false;
      unlockedReason = 'locked';
    } else if (hasAccess(effectiveTier, w.minTier)) {
      unlocked = true;
      unlockedReason = 'subscription';
    }
    return {
      ...w,
      unlocked,
      unlockedByVolume: ownsVolume,
      unlockedReason,
      patronBonus: {
        note: w.patronBonus.note,
        downloads: w.patronBonus.downloads.map((d) => ({
          ...d,
          unlocked:
            ownsVolume ||
            (w.accessMode !== 'archive-pack' && hasAccess(effectiveTier, d.minTier)),
        })),
      },
    };
  });

  const rawProducts = db
    .prepare('SELECT data_json FROM ai_products ORDER BY sort_order ASC, created_at DESC')
    .all();
  const aiProducts = rawProducts.map((r) => {
    const p = JSON.parse(r.data_json);
    return {
      ...p,
      unlocked: hasAccess(effectiveTier, p.minTier),
      fullUnlocked: hasAccess(effectiveTier, p.fullTier || p.minTier),
    };
  });

  const rawPosts = db
    .prepare('SELECT id, data_json, likes FROM posts ORDER BY sort_order ASC, created_at DESC')
    .all();
  const commentStmt = db.prepare(
    'SELECT id, author, tier, member_no AS memberNo, date, text FROM post_comments WHERE post_id = ? ORDER BY created_at ASC',
  );
  const posts = rawPosts.map((r) => {
    const p = JSON.parse(r.data_json);
    const unlocked = hasAccess(effectiveTier, p.minTier);
    const comments = commentStmt.all(r.id);
    return {
      ...p,
      likes: Number(r.likes || 0),
      unlocked,
      content: unlocked ? p.content : p.content.slice(0, 1),
      comments,
    };
  });

  // Compute live poll tallies (base seed votes + sqlite poll_votes)
  const voteCounts = db
    .prepare('SELECT option_id, COUNT(*) AS cnt FROM poll_votes WHERE poll_id = ? GROUP BY option_id')
    .all(poll.id);
  const extraVoteMap = Object.fromEntries(voteCounts.map((v) => [v.option_id, Number(v.cnt)]));
  const pollOptions = poll.options.map((o) => ({
    ...o,
    votes: Number(o.votes || 0) + (extraVoteMap[o.id] || 0),
  }));
  const totalVotes = pollOptions.reduce((sum, o) => sum + o.votes, 0);
  const userVoteRow = user
    ? db
        .prepare('SELECT option_id FROM poll_votes WHERE poll_id = ? AND user_id = ?')
        .get(poll.id, user.id)
    : null;

  const patrons = db
    .prepare(
      'SELECT id, member_no AS memberNo, name, tier, months, since, message FROM patrons ORDER BY updated_at DESC LIMIT 24',
    )
    .all();

  const coffees = db
    .prepare(
      'SELECT id, name, amount, currency, provider, date, message FROM coffees ORDER BY created_at DESC LIMIT 12',
    )
    .all();

  let userPayload = null;
  if (user) {
    const history = db
      .prepare(
        `SELECT id, created_at AS date, provider, payment_method AS paymentMethod, label, amount_cny AS amount, status
         FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
      )
      .all(user.id)
      .map((h) => ({ ...h, date: String(h.date || '').slice(0, 10) }));

    const sessions = db
      .prepare(
        `SELECT token, device_label AS deviceLabel, created_at AS createdAt, last_seen_at AS lastSeenAt
         FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC`,
      )
      .all(user.id)
      .map((s) => ({
        sessionId: s.token.slice(0, 10),
        deviceLabel: s.deviceLabel,
        createdAt: s.createdAt,
        lastSeenAt: s.lastSeenAt,
        isCurrent: s.token === currentToken,
      }));

    userPayload = {
      id: user.id,
      name: user.name,
      email: user.email,
      tier: effectiveTier,
      rawTier: user.tier,
      billingCycle: user.billing_cycle,
      memberNo: user.member_no,
      expiresAt: user.expires_at,
      joinedAt: user.joined_at,
      patronMessage: user.patron_message || '',
      history,
      sessions,
      ownedVolumes,
      tickets: Number(user.tickets || 0),
    };
  }

  return {
    site,
    stats: computeStats(db, site, tiers),
    tiers,
    paymentConfig,
    user: userPayload,
    works,
    aiProducts,
    posts,
    poll: {
      id: poll.id,
      title: poll.title,
      subtitle: poll.subtitle,
      minTier: poll.minTier,
      canVote: Boolean(user && hasAccess(effectiveTier, poll.minTier)),
      userVote: userVoteRow?.option_id || null,
      totalVotes,
      options: pollOptions,
    },
    patrons,
    coffees,
    security: {
      adminPinRequired: Boolean(ADMIN_PIN),
      productionLocked: Boolean(ADMIN_PIN),
    },
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  res.json({
    ok: true,
    service: 'mirage-archive-patron-platform',
    database: 'node:sqlite (WAL)',
    usersCount: Number(count?.cnt || 0),
    timestamp: new Date().toISOString(),
  });
});

// Bootstrap entire state tailored to current session
app.get('/api/bootstrap', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  res.json(buildBootstrapPayload(db, user, token));
});

// Register with email + salted password
app.post('/api/auth/register', (req, res) => {
  const { email, password, name } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return res.status(400).json({ error: '请输入有效的邮箱地址' });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({ error: '密码长度需至少 6 位' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: '该邮箱已注册，请直接登录' });
  }

  const now = new Date().toISOString();
  const id = `u-${crypto.randomBytes(5).toString('hex')}`;
  const cleanName = String(name || '').trim() || cleanEmail.split('@')[0];

  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
     VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 'member', ?)`,
  ).run(id, cleanEmail, cleanName, hashPassword(cleanPassword), now.slice(0, 10), now);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const session = createSessionWithDeviceLimit(db, user.id, req.headers['user-agent']);

  res.json({
    token: session.token,
    deviceWarning: session.evicted > 0 ? `已超出 ${MAX_DEVICES_PER_USER} 台设备上限，已自动下线最早登录的设备` : null,
    bootstrap: buildBootstrapPayload(db, user, session.token),
  });
});

// Login with email + password (supports demo account linche@example.com / mirage2026)
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return res.status(400).json({ error: '请输入有效的邮箱地址' });
  }
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!user || !verifyPassword(password || '', user.password_hash)) {
    return res.status(401).json({ error: '邮箱或密码不正确（演示账号：linche@example.com / mirage2026）' });
  }

  const session = createSessionWithDeviceLimit(db, user.id, req.headers['user-agent']);
  res.json({
    token: session.token,
    deviceWarning:
      session.evicted > 0
        ? `单账号最多同时在线 ${MAX_DEVICES_PER_USER} 台设备，已自动下线最早的一台设备`
        : null,
    bootstrap: buildBootstrapPayload(db, user, session.token),
  });
});

// Instant demo persona switch (only available without ADMIN_PIN, or when unlocked with valid X-Admin-Pin)
app.post('/api/auth/demo-persona', (req, res) => {
  if (ADMIN_PIN && !isValidAdminPinReq(req)) {
    return res.status(403).json({ error: '正式站点已关闭免付费体验切换，请凭 12 位通行码激活会员' });
  }
  const { tier } = req.body || {};
  if (!['free', 'lightkeeper', 'companion', 'coproducer'].includes(tier)) {
    return res.status(400).json({ error: '无效的体验身份' });
  }

  const db = getDb();
  const currentToken = getToken(req);

  if (tier === 'free') {
    if (currentToken) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(currentToken);
    }
    return res.json({ token: null, bootstrap: buildBootstrapPayload(db, null, null) });
  }

  let user = getCurrentUser(db, req);
  if (!user) {
    user = db.prepare('SELECT * FROM users WHERE id = ?').get('u-demo-companion');
  }

  const exp = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
  let memberNo = user.member_no;
  if (!memberNo) {
    const seq = Number(getSetting(db, 'nextMemberSeq') || 683);
    memberNo = formatMemberNo(seq);
    setSetting(db, 'nextMemberSeq', seq + 1);
  }
  db.prepare('UPDATE users SET tier = ?, expires_at = ?, member_no = ? WHERE id = ?').run(
    tier,
    exp,
    memberNo,
    user.id,
  );
  user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);

  let token = currentToken;
  if (!token || !db.prepare('SELECT token FROM sessions WHERE token = ? AND user_id = ?').get(token, user.id)) {
    const s = createSessionWithDeviceLimit(db, user.id, req.headers['user-agent']);
    token = s.token;
  }

  res.json({ token, bootstrap: buildBootstrapPayload(db, user, token) });
});

app.post('/api/auth/logout', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, null, null) });
});

// Revoke another logged-in device session
app.post('/api/auth/sessions/revoke', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  if (!user) return res.status(401).json({ error: '请先登录' });

  const { sessionId } = req.body || {};
  if (!sessionId) return res.status(400).json({ error: '缺少设备会话标识' });

  const sessions = db.prepare('SELECT token FROM sessions WHERE user_id = ?').all(user.id);
  const match = sessions.find((s) => s.token.startsWith(String(sessionId)));
  if (match && match.token !== token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(match.token);
  }
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, user, token) });
});

// Create hosted redirect checkout link OR run local instant simulation
app.post('/api/membership/checkout', (req, res) => {
  try {
    const {
      tierId,
      billingCycle = 'monthly',
      channelId = 'unifans',
      paymentMethod = '微信支付',
      name,
      email,
      message = '',
      simulateInstant = false,
    } = req.body || {};

    const db = getDb();
    const tiers = getSetting(db, 'tiers');
    const paymentConfig = getSetting(db, 'paymentConfig');
    const tier = tiers.find((t) => t.id === tierId);
    if (!tier) return res.status(400).json({ error: '未找到对应的赞助方案' });

    const channel =
      paymentConfig.channels.find((c) => c.id === channelId) || paymentConfig.channels[0];
    const token = getToken(req);
    const currentUser = getCurrentUser(db, req);
    const cleanEmail = String(currentUser?.email || email || '').trim().toLowerCase();
    const cleanName = String(name || currentUser?.name || '').trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: '请填写用于接收通行证与自动回调绑定的邮箱' });
    }

    const normCycle =
      billingCycle === 'yearly'
        ? 'yearly'
        : billingCycle === 'quarterly'
          ? 'quarterly'
          : 'monthly';
    const amountCny =
      normCycle === 'yearly'
        ? tier.yearlyPrice
        : normCycle === 'quarterly'
          ? (tier.quarterlyPrice ?? Math.round(tier.monthlyPrice * 3 * 0.92))
          : tier.monthlyPrice;
    const durationDays = normCycle === 'yearly' ? 365 : normCycle === 'quarterly' ? 90 : 30;
    const redirectUrl = buildHostedCheckoutUrl({
      channel,
      tier,
      billingCycle: normCycle,
      email: cleanEmail,
      userId: currentUser?.id,
    });

    if (!simulateInstant) {
      return res.json({
        mode: 'redirect',
        channelId: channel.id,
        channelName: channel.name,
        redirectUrl,
        amountCny,
        billingCycle,
        note: channel.note,
      });
    }

    if (ADMIN_PIN && !isValidAdminPinReq(req)) {
      return res.status(403).json({ error: '正式站点已关闭演示直通，请前往小店领取 12 位通行码后再激活' });
    }

    // Local demo simulation: immediately trigger the exact same atomic SQLite grant flow as a live webhook
    const result = grantMembershipTx(db, {
      userId: currentUser?.id,
      email: cleanEmail,
      name: cleanName,
      tierId: tier.id,
      billingCycle,
      durationDays,
      amountCny,
      currency: 'CNY',
      provider: channel.id,
      paymentMethod,
      label: `${tier.name} · ${billingCycle === 'yearly' ? '年度同行' : '月度同行'} (${paymentMethod} / ${channel.id})`,
      message,
    });

    let activeToken = token;
    if (!activeToken || !currentUser || currentUser.id !== result.user.id) {
      const s = createSessionWithDeviceLimit(db, result.user.id, req.headers['user-agent']);
      activeToken = s.token;
    }

    res.json({
      mode: 'confirmed',
      token: activeToken,
      receipt: {
        orderId: result.orderId,
        amountCny: result.amountCny,
        expiresAt: result.expiresAt,
        provider: channel.id,
        paymentMethod,
      },
      bootstrap: buildBootstrapPayload(db, result.user, activeToken),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || '处理赞助请求失败' });
  }
});

// Redeem a 12-char Patron Pass Code (works regardless of payment channel!)
app.post('/api/membership/redeem', (req, res) => {
  try {
    const { code, email, name } = req.body || {};
    const db = getDb();
    const token = getToken(req);
    const currentUser = getCurrentUser(db, req);

    const result = redeemCodeTx(db, {
      code,
      userId: currentUser?.id,
      email: currentUser?.email || email,
      name: name || currentUser?.name,
    });

    let activeToken = token;
    if (!activeToken || !currentUser || currentUser.id !== result.user.id) {
      const s = createSessionWithDeviceLimit(db, result.user.id, req.headers['user-agent']);
      activeToken = s.token;
    }

    res.json({
      ok: true,
      token: activeToken,
      receipt: {
        orderId: result.orderId,
        code: result.code,
        grantType: result.grantType || 'membership',
        tierId: result.tierId,
        durationDays: result.durationDays,
        expiresAt: result.expiresAt,
        volumeId: result.volumeId || null,
        volumeLabel: result.volumeLabel || null,
        ticketCount: result.ticketCount || 0,
      },
      bootstrap: buildBootstrapPayload(db, result.user, activeToken),
    });
  } catch (err) {
    res.status(400).json({ error: err.message || '通行码兑换失败' });
  }
});

// Spend 1 permanent screening ticket to permanently unlock a locked monthly volume
app.post('/api/works/:id/unlock-with-ticket', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  if (!user) return res.status(401).json({ error: '请先登录后再使用放映券' });

  const row = db.prepare('SELECT data_json FROM works WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: '未找到该作品月卷' });
  const work = JSON.parse(row.data_json);
  const volumeId = work.volumeId || work.id;
  const volumeLabel = work.volumeLabel || work.title;

  const existing = db
    .prepare('SELECT volume_id FROM user_volumes WHERE user_id = ? AND volume_id = ?')
    .get(user.id, volumeId);
  if (existing) {
    return res.json({
      ok: true,
      alreadyUnlocked: true,
      remainingTickets: Number(user.tickets || 0),
      bootstrap: buildBootstrapPayload(db, user, token),
    });
  }

  const dec = db
    .prepare('UPDATE users SET tickets = COALESCE(tickets, 0) - 1 WHERE id = ? AND COALESCE(tickets, 0) >= 1')
    .run(user.id);
  if (!dec.changes) {
    return res.status(400).json({ error: '放映券余额不足（请兑换 ¥40 随心 4 次卡或升级大会员/出品人获取赠券）' });
  }

  const now = new Date().toISOString();
  const orderId = `TKU-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  db.prepare(
    `INSERT OR IGNORE INTO user_volumes (user_id, volume_id, volume_label, source, code, unlocked_at)
     VALUES (?, ?, ?, 'ticket-unlock', ?, ?)`,
  ).run(user.id, volumeId, volumeLabel, orderId, now);
  db.prepare(
    `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
     VALUES (?, ?, ?, ?, 'ticket', '放映券自选解锁', 'free', 'one-time', 0, 0, 'CNY', 'confirmed', ?, ?)`,
  ).run(orderId, orderId, user.id, user.email, `消耗 1 张放映券 · 永久解锁「${volumeLabel}」`, now);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({
    ok: true,
    volumeId,
    volumeLabel,
    remainingTickets: Number(updated?.tickets || 0),
    bootstrap: buildBootstrapPayload(db, updated, token),
  });
});

// Pause / cancel membership cleanly
app.post('/api/membership/cancel', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  if (!user) return res.status(401).json({ error: '请先登录会员账号' });

  const now = new Date().toISOString();
  db.prepare("UPDATE users SET tier = 'free', expires_at = NULL WHERE id = ?").run(user.id);
  db.prepare(
    `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
     VALUES (?, ?, ?, ?, 'self-service', '自助暂停', 'free', 'monthly', 0, 0, 'CNY', 'paused', '已温和暂停赞助（随时欢迎回来）', ?)`,
  ).run(`CAN-${Date.now().toString(36).toUpperCase()}`, `CAN-${Date.now()}`, user.id, user.email, now);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, updated, token) });
});

// Update display name & patron wall message
app.patch('/api/membership/profile', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  if (!user) return res.status(401).json({ error: '请先登录' });

  const { name, patronMessage } = req.body || {};
  const nextName = String(name || '').trim() || user.name;
  const nextMsg = typeof patronMessage === 'string' ? patronMessage.trim() : user.patron_message;

  db.prepare('UPDATE users SET name = ?, patron_message = ? WHERE id = ?').run(
    nextName,
    nextMsg,
    user.id,
  );
  if (user.member_no) {
    db.prepare('UPDATE patrons SET name = ?, message = ?, updated_at = ? WHERE member_no = ?').run(
      nextName,
      nextMsg || '支持独立原创 AI 影像创作。',
      new Date().toISOString(),
      user.member_no,
    );
  }
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, updated, token) });
});

// =========================================================================
// Live Global Payment Webhooks (Idempotent SQLite fulfillment)
// =========================================================================

// 1. Lemon Squeezy Webhook (Alipay + Apple Pay + Global Cards MoR)
app.post('/api/webhooks/lemonsqueezy', (req, res) => {
  const check = verifyLemonSqueezySignature(req.rawBody || '', req.headers['x-signature']);
  if (!check.ok) return res.status(401).json({ error: check.reason });

  try {
    const db = getDb();
    const tiers = getSetting(db, 'tiers');
    const eventName = req.body?.meta?.event_name;
    const custom = req.body?.meta?.custom_data || {};
    const attrs = req.body?.data?.attributes || {};

    if (!['order_created', 'subscription_payment_success'].includes(eventName)) {
      return res.json({ ok: true, ignored: eventName });
    }

    const email = attrs.user_email || custom.email;
    const tier =
      tiers.find((t) => t.id === custom.tier_id) ||
      mapAmountToTier(tiers, Number(attrs.total || 0) / 100);
    const billingCycle = custom.cycle === 'yearly' ? 'yearly' : 'monthly';
    const externalId = `LS-${req.body?.data?.id || Date.now()}`;

    const result = grantMembershipTx(db, {
      userId: custom.user_id,
      email,
      name: attrs.user_name,
      tierId: tier.id,
      billingCycle,
      durationDays: billingCycle === 'yearly' ? 365 : 30,
      amountCny: billingCycle === 'yearly' ? tier.yearlyPrice : tier.monthlyPrice,
      currency: attrs.currency || 'USD',
      provider: 'lemonsqueezy',
      paymentMethod: 'Lemon Squeezy (支付宝/国际卡)',
      externalId,
      label: `${tier.name} · Lemon Squeezy 自动回调开通`,
    });
    res.json({ ok: true, orderId: result.orderId, idempotent: result.idempotent });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Paddle Billing Webhook (Alipay mobile/desktop + Desktop WeChat Pay deferred capture)
// Per Paddle docs: wait for `transaction.completed` before fulfilling WeChat Pay orders.
app.post('/api/webhooks/paddle', (req, res) => {
  const check = verifyPaddleSignature(req.rawBody || '', req.headers['paddle-signature']);
  if (!check.ok) return res.status(401).json({ error: check.reason });

  try {
    const db = getDb();
    const tiers = getSetting(db, 'tiers');
    const eventType = req.body?.event_type;
    if (eventType !== 'transaction.completed') {
      return res.json({ ok: true, ignored: eventType });
    }

    const tx = req.body?.data || {};
    const custom = tx.custom_data || {};
    const email = custom.email || tx.customer?.email || tx.billing_details?.email;
    const totalMinor = Number(tx.details?.totals?.total || 0);
    const amountCny = tx.currency_code === 'CNY' ? totalMinor / 100 : Math.round((totalMinor / 100) * 7.2);
    const tier =
      tiers.find((t) => t.id === custom.tier_id) || mapAmountToTier(tiers, amountCny);
    const billingCycle = custom.cycle === 'yearly' ? 'yearly' : 'monthly';
    const methodType = tx.payments?.[0]?.method_details?.type || 'paddle';
    const paymentMethodLabel =
      methodType === 'wechat_pay'
        ? '微信支付 (Paddle)'
        : methodType === 'alipay'
          ? '支付宝 (Paddle)'
          : `Paddle (${methodType})`;

    const result = grantMembershipTx(db, {
      userId: custom.user_id,
      email,
      name: custom.name,
      tierId: tier.id,
      billingCycle,
      durationDays: billingCycle === 'yearly' ? 365 : 30,
      amountCny: billingCycle === 'yearly' ? tier.yearlyPrice : tier.monthlyPrice,
      currency: tx.currency_code || 'CNY',
      provider: 'paddle',
      paymentMethod: paymentMethodLabel,
      externalId: `PAD-${tx.id || Date.now()}`,
      label: `${tier.name} · ${paymentMethodLabel} 自动到账开通`,
    });
    res.json({ ok: true, orderId: result.orderId, idempotent: result.idempotent });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Unifans Webhook (WeChat Pay + Alipay + Cards)
app.post('/api/webhooks/unifans', (req, res) => {
  const check = verifyUnifansSecret(req.headers['x-unifans-secret'] || req.body?.secret);
  if (!check.ok) return res.status(401).json({ error: check.reason });

  try {
    const db = getDb();
    const tiers = getSetting(db, 'tiers');
    const { orderId, email, name, tierId, billingCycle = 'monthly', amountCny = 48, paymentMethod = '微信/支付宝' } =
      req.body || {};
    const tier = tiers.find((t) => t.id === tierId) || mapAmountToTier(tiers, amountCny);
    const result = grantMembershipTx(db, {
      email,
      name,
      tierId: tier.id,
      billingCycle,
      durationDays: billingCycle === 'yearly' ? 365 : 30,
      amountCny,
      currency: 'CNY',
      provider: 'unifans',
      paymentMethod,
      externalId: `UNI-${orderId || Date.now()}`,
      label: `${tier.name} · Unifans 自动回调开通`,
    });
    res.json({ ok: true, orderId: result.orderId, idempotent: result.idempotent });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// One-time coffee appreciation
app.post('/api/coffee', (req, res) => {
  const { name, amount, message, provider = 'unifans' } = req.body || {};
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount < 1 || numAmount > 9999) {
    return res.status(400).json({ error: '请输入 1 - 9999 元之间的金额' });
  }

  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  const cleanName = String(name || user?.name || '').trim() || '匿名同行者';
  const cleanMsg = String(message || '').trim() || '请剧场团队喝一杯手冲咖啡，保持好节奏。';
  const now = new Date().toISOString();
  const orderId = `COF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  db.prepare(
    `INSERT INTO coffees (id, order_id, name, amount, currency, provider, date, message, created_at)
     VALUES (?, ?, ?, ?, 'CNY', ?, ?, ?, ?)`,
  ).run(orderId, orderId, cleanName, numAmount, provider, now.slice(0, 10), cleanMsg, now);

  if (user) {
    db.prepare(
      `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
       VALUES (?, ?, ?, ?, ?, '随心请喝咖啡', 'free', 'one-time', 0, ?, 'CNY', 'confirmed', '单次请喝手冲咖啡', ?)`,
    ).run(orderId, orderId, user.id, user.email, provider, numAmount, now);
  }

  res.json({
    receipt: { orderId, amountCny: numAmount },
    bootstrap: buildBootstrapPayload(db, user, token),
  });
});

// Like a journal post
app.post('/api/posts/:id/like', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  const post = db.prepare('SELECT id, likes FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: '日志不存在' });

  db.prepare('UPDATE posts SET likes = likes + 1 WHERE id = ?').run(post.id);
  res.json({ likes: Number(post.likes) + 1, bootstrap: buildBootstrapPayload(db, user, token) });
});

// Comment on a journal post
app.post('/api/posts/:id/comments', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: '日志不存在' });

  const { text, author } = req.body || {};
  const cleanText = String(text || '').trim();
  if (!cleanText || cleanText.length > 500) {
    return res.status(400).json({ error: '留言内容需在 1 - 500 字之间' });
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO post_comments (id, post_id, author, tier, member_no, date, text, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    `c-${crypto.randomBytes(4).toString('hex')}`,
    post.id,
    user?.name || String(author || '').trim() || '路过观众',
    resolveEffectiveTier(user),
    user?.member_no || null,
    now.slice(0, 10),
    cleanText,
    now,
  );

  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, user, token) });
});

// Vote in story-twist co-creation poll
app.post('/api/poll/vote', (req, res) => {
  const db = getDb();
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  const poll = getSetting(db, 'poll');
  const effTier = resolveEffectiveTier(user);

  if (!user || !hasAccess(effTier, poll.minTier)) {
    return res.status(403).json({ error: '需要「同行者」及以上有效会员身份才能参与下集剧情投票' });
  }

  const { optionId } = req.body || {};
  const validOpt = poll.options.find((o) => o.id === optionId);
  if (!validOpt) return res.status(400).json({ error: '投票选项不存在' });

  db.prepare(
    `INSERT INTO poll_votes (poll_id, user_id, option_id, voted_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(poll_id, user_id) DO UPDATE SET option_id = excluded.option_id, voted_at = excluded.voted_at`,
  ).run(poll.id, user.id, optionId, new Date().toISOString());

  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, user, token) });
});

// =========================================================================
// Creator Studio CMS & Operations Routes
// =========================================================================

app.post('/api/admin/verify', (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json({ ok: true, unlocked: true, adminPinRequired: Boolean(ADMIN_PIN) });
});

app.get('/api/admin/overview', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const db = getDb();
  const codes = db
    .prepare(
      `SELECT code, COALESCE(grant_type, 'membership') AS grantType, tier_id AS tierId, volume_id AS volumeId, volume_label AS volumeLabel, COALESCE(ticket_count, 0) AS ticketCount, duration_days AS durationDays, note, status, created_at AS createdAt, redeemed_by_email AS redeemedByEmail, redeemed_at AS redeemedAt
       FROM redeem_codes ORDER BY created_at DESC LIMIT 60`,
    )
    .all();
  const orders = db
    .prepare(
      `SELECT id, email, provider, payment_method AS paymentMethod, tier_id AS tierId, duration_days AS durationDays, amount_cny AS amountCny, status, label, created_at AS createdAt
       FROM orders ORDER BY created_at DESC LIMIT 40`,
    )
    .all();
  res.json({ codes, orders });
});

app.patch('/api/admin/site', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const db = getDb();
  const site = getSetting(db, 'site');
  const {
    brandName,
    creatorName,
    location,
    statusBadge,
    headline,
    subheadline,
    targetCny,
    email,
  } = req.body || {};

  if (brandName) site.brandName = String(brandName).trim();
  if (creatorName) site.creatorName = String(creatorName).trim();
  if (location) site.location = String(location).trim();
  if (statusBadge) site.statusBadge = String(statusBadge).trim();
  if (headline) site.headline = String(headline).trim();
  if (subheadline) site.subheadline = String(subheadline).trim();
  if (email) site.email = String(email).trim();
  if (targetCny && Number(targetCny) >= 500) site.monthlyGoal.targetCny = Number(targetCny);

  setSetting(db, 'site', site);
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, user, token) });
});

app.patch('/api/admin/payment-config', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const db = getDb();
  const paymentConfig = getSetting(db, 'paymentConfig');
  const { channels, domesticNotice } = req.body || {};
  if (Array.isArray(channels)) {
    paymentConfig.channels = paymentConfig.channels.map((existing) => {
      const patch = channels.find((c) => c.id === existing.id);
      if (!patch) return existing;
      return {
        ...existing,
        checkoutBaseUrl:
          typeof patch.checkoutBaseUrl === 'string'
            ? patch.checkoutBaseUrl.trim()
            : existing.checkoutBaseUrl,
        enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
      };
    });
  }
  if (typeof domesticNotice === 'string' && domesticNotice.trim()) {
    paymentConfig.domesticNotice = domesticNotice.trim();
  }
  setSetting(db, 'paymentConfig', paymentConfig);
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, user, token) });
});

app.post('/api/admin/codes/generate', (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const db = getDb();
    const {
      grantType = 'membership',
      tierId = 'companion',
      volumeId = null,
      volumeLabel = null,
      ticketCount = 4,
      durationDays = 30,
      count = 5,
      note = '',
    } = req.body || {};
    if (grantType !== 'volume' && grantType !== 'tickets' && !['lightkeeper', 'companion', 'coproducer'].includes(tierId)) {
      return res.status(400).json({ error: '无效的会员等级' });
    }
    const created = generateRedeemCodesTx(db, {
      grantType,
      tierId,
      volumeId,
      volumeLabel,
      ticketCount,
      durationDays,
      count,
      note,
    });
    res.json({ ok: true, created });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/codes/revoke', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const db = getDb();
  const { code } = req.body || {};
  db.prepare("UPDATE redeem_codes SET status = 'revoked' WHERE code = ? AND status = 'active'").run(
    String(code || '').trim().toUpperCase(),
  );
  res.json({ ok: true });
});

app.post('/api/admin/posts', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const db = getDb();
  const { title, excerpt, body, minTier = 'free', tags = [] } = req.body || {};
  const cleanTitle = String(title || '').trim();
  const cleanBody = String(body || '').trim();
  if (!cleanTitle || !cleanBody) return res.status(400).json({ error: '标题与正文不能为空' });

  const paragraphs = cleanBody
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM posts').get();
  const postId = `log-${Date.now().toString(36)}`;
  const now = new Date().toISOString();
  const newPost = {
    id: postId,
    number: `LOG #${Number(countRow?.cnt || 0) + 12}`,
    title: cleanTitle,
    date: now.slice(0, 10),
    readTime: `${Math.max(2, Math.ceil(cleanBody.length / 260))} 分钟`,
    minTier: ['free', 'lightkeeper', 'companion', 'coproducer'].includes(minTier) ? minTier : 'free',
    tags: Array.isArray(tags) && tags.length ? tags : ['工作室札记'],
    excerpt: String(excerpt || '').trim() || paragraphs[0].slice(0, 96),
    content: paragraphs,
  };

  db.prepare('INSERT INTO posts (id, sort_order, data_json, likes, created_at) VALUES (?, ?, ?, 1, ?)').run(
    postId,
    -Math.floor(Date.now() / 1000),
    JSON.stringify(newPost),
    now,
  );
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, user, token) });
});

app.post('/api/admin/works', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const db = getDb();
  const site = getSetting(db, 'site');
  const {
    title,
    enTitle = 'New Archive Entry',
    series = 'possession',
    category = 'film',
    duration = '08:00',
    aspectRatio = '2.39:1',
    minTier = 'free',
    summary,
    directorNote,
    cover = '/images/work-echoes.jpg',
  } = req.body || {};

  const cleanTitle = String(title || '').trim();
  const cleanSummary = String(summary || '').trim();
  if (!cleanTitle || !cleanSummary) return res.status(400).json({ error: '标题与简介不能为空' });

  const seriesMap = {
    possession: '意识移形 · 附身剧场',
    hypnosis: '催眠与记忆悬疑',
    disguise: '拟态与身份伪装剧场',
    pipeline: 'AI 制作工作流与分镜',
  };
  const catMap = { film: '公开成片', cut: '导演剪辑版', process: '工作流与手记' };
  const cnt = Number(db.prepare('SELECT COUNT(*) AS cnt FROM works').get()?.cnt || 0);
  const code = `ARC-${String(cnt + 1).padStart(2, '0')}`;
  const id = `${code.toLowerCase()}-${Date.now().toString(36)}`;
  const now = new Date().toISOString();

  const work = {
    id,
    code,
    title: cleanTitle,
    enTitle: String(enTitle || '').trim() || 'Studio Archive',
    series,
    seriesLabel: seriesMap[series] || '原创剧场',
    category,
    categoryLabel: catMap[category] || '作品档案',
    year: String(new Date().getFullYear()),
    duration: String(duration || '08:00').trim(),
    aspectRatio: String(aspectRatio || '2.39:1').trim(),
    minTier: ['free', 'lightkeeper', 'companion', 'coproducer'].includes(minTier) ? minTier : 'free',
    cover,
    summary: cleanSummary,
    directorNote: String(directorNote || '').trim() || cleanSummary,
    specs: ['AI-Native 4K', '双线直连'],
    credits: [`编导 / 制作：${site.creatorName}`, '100% 原创虚构 · SFW'],
    highlights: ['通过创作者工作台新发布至境象放映室档案。'],
    streams: {
      cnDirect: '国内香港高速节点 · HLS 4K',
      globalCdn: 'Global Cloudflare R2 Edge',
    },
    patronBonus: {
      note: '对应赞助身份已开放完整归档与高码率双通道下载。',
      downloads: [
        {
          name: `${code}_Master_Archive.zip`,
          size: '640 MB',
          minTier: minTier === 'free' ? 'lightkeeper' : minTier,
          routeLabel: '国内直连 / Global R2',
        },
      ],
    },
  };

  db.prepare('INSERT INTO works (id, sort_order, data_json, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    -Math.floor(Date.now() / 1000),
    JSON.stringify(work),
    now,
  );
  const token = getToken(req);
  const user = getCurrentUser(db, req);
  res.json({ ok: true, bootstrap: buildBootstrapPayload(db, user, token) });
});

// Serve production frontend (never cache index.html so deploys take effect immediately)
if (fs.existsSync(DIST_DIR)) {
  app.use(
    '/assets',
    express.static(path.join(DIST_DIR, 'assets'), { maxAge: '30d', immutable: true }),
  );
  app.use(
    express.static(DIST_DIR, {
      index: false,
      maxAge: '1d',
    }),
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Initialize SQLite on startup
getDb();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[mirage-archive] Server listening on http://127.0.0.1:${PORT} (SQLite WAL ready)`);
});
