import { TIER_ORDER, createWorkerSeedData } from './seedData';

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta: { changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

interface WorkerEnv {
  DB: D1Database;
  ADMIN_PIN?: string;
  MAX_DEVICES_PER_USER?: string;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  tier: string;
  billing_cycle: string;
  member_no: string | null;
  expires_at: string | null;
  joined_at: string;
  patron_message: string;
  tickets?: number;
  role: string;
  created_at: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || randomHex(16);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: 60000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return `pbkdf2:${salt}:${toHex(derived)}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length === 3 && parts[0] === 'pbkdf2') {
    const computed = await hashPassword(password, parts[1]);
    return computed === storedHash;
  }
  return false;
}

function formatMemberNo(seq: number): string {
  return `#${String(seq).padStart(4, '0')}`;
}

function resolveEffectiveTier(user: UserRow | null): string {
  if (!user || !user.tier || user.tier === 'free') return 'free';
  if (user.expires_at) {
    const exp = Date.parse(user.expires_at);
    if (Number.isFinite(exp) && exp < Date.now()) return 'free';
  }
  return user.tier;
}

function hasAccess(userTier: string, minTier: string): boolean {
  return (TIER_ORDER[userTier || 'free'] ?? 0) >= (TIER_ORDER[minTier || 'free'] ?? 0);
}

function parseDeviceLabel(ua: string): string {
  const os = /Windows/i.test(ua)
    ? 'Windows'
    : /Macintosh|Mac OS/i.test(ua)
      ? 'macOS'
      : /iPhone|iPad/i.test(ua)
        ? 'iOS'
        : /Android/i.test(ua)
          ? 'Android'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Web';
  const browser = /MicroMessenger/i.test(ua)
    ? '微信内置'
    : /Edg\//i.test(ua)
      ? 'Edge'
      : /Chrome\//i.test(ua)
        ? 'Chrome'
        : /Safari\//i.test(ua)
          ? 'Safari'
          : /Firefox\//i.test(ua)
            ? 'Firefox'
            : 'Browser';
  return `${os} · ${browser}`;
}

async function getSetting<T>(db: D1Database, key: string): Promise<T | null> {
  const row = await db
    .prepare('SELECT value_json FROM kv_settings WHERE key = ?')
    .bind(key)
    .first<{ value_json: string }>();
  return row ? (JSON.parse(row.value_json) as T) : null;
}

async function setSetting(db: D1Database, key: string, value: unknown): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO kv_settings (key, value_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
    )
    .bind(key, JSON.stringify(value), now)
    .run();
}

let seededMemo = false;

async function ensureSeeded(db: D1Database): Promise<void> {
  if (seededMemo) return;
  const existing = await getSetting(db, 'site');
  if (existing) {
    seededMemo = true;
    return;
  }

  const seed = createWorkerSeedData();
  const now = new Date().toISOString();
  const demoPassHash = await hashPassword('mirage2026');
  const demoExpires = new Date(Date.now() + 28 * 86400 * 1000).toISOString();

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT OR IGNORE INTO kv_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
      )
      .bind('site', JSON.stringify(seed.site), now),
    db
      .prepare(
        `INSERT OR IGNORE INTO kv_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
      )
      .bind('paymentConfig', JSON.stringify(seed.paymentConfig), now),
    db
      .prepare(
        `INSERT OR IGNORE INTO kv_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
      )
      .bind('tiers', JSON.stringify(seed.tiers), now),
    db
      .prepare(
        `INSERT OR IGNORE INTO kv_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
      )
      .bind('poll', JSON.stringify(seed.poll), now),
    db
      .prepare(
        `INSERT OR IGNORE INTO kv_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
      )
      .bind('nextMemberSeq', JSON.stringify(215), now),
    db
      .prepare(
        `INSERT OR IGNORE INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        'u-demo-companion',
        'linche@example.com',
        '阿木',
        demoPassHash,
        'companion',
        'monthly',
        '#0024',
        demoExpires,
        '2026-07-12',
        '纯净高清版看着太爽了！下集投《附身 APP》联动《变身相机》！',
        'member',
        now,
      ),
    db
      .prepare(
        `INSERT OR IGNORE INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        'ORD-20261201-01',
        'EXT-DEMO-1001',
        'u-demo-companion',
        'linche@example.com',
        'weidian',
        '微店 12 位通行码',
        'companion',
        'monthly',
        30,
        39,
        'CNY',
        'confirmed',
        '剧场同行者 · 月度通行码',
        '2026-12-01T08:30:00.000Z',
      ),
  ];

  seed.works.forEach((w, idx) => {
    stmts.push(
      db
        .prepare(`INSERT OR IGNORE INTO works (id, sort_order, data_json, created_at) VALUES (?, ?, ?, ?)`)
        .bind(w.id, idx, JSON.stringify(w), now),
    );
  });

  seed.aiProducts.forEach((p, idx) => {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO ai_products (id, sort_order, data_json, created_at) VALUES (?, ?, ?, ?)`,
        )
        .bind(p.id, idx, JSON.stringify(p), now),
    );
  });

  seed.posts.forEach((p, idx) => {
    const { comments = [], likes = 0, ...rest } = p;
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO posts (id, sort_order, data_json, likes, created_at) VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(p.id, idx, JSON.stringify(rest), likes, now),
    );
    for (const c of comments) {
      stmts.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO post_comments (id, post_id, author, tier, member_no, date, text, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(c.id, p.id, c.author, c.tier, c.memberNo || null, c.date, c.text, now),
      );
    }
  });

  for (const pt of seed.patrons) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO patrons (id, user_id, member_no, name, tier, months, since, message, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          pt.id,
          pt.memberNo === '#0024' ? 'u-demo-companion' : null,
          pt.memberNo,
          pt.name,
          pt.tier,
          pt.months,
          pt.since,
          pt.message,
          now,
        ),
    );
  }

  for (const cf of seed.coffees) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO coffees (id, order_id, name, amount, currency, provider, date, message, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(cf.id, `SEED-${cf.id}`, cf.name, cf.amount, cf.currency, cf.provider, cf.date, cf.message, now),
    );
  }

  for (const rc of seed.redeemCodes) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO redeem_codes (code, grant_type, tier_id, volume_id, volume_label, ticket_count, duration_days, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
    )
    .bind(
      rc.code,
      rc.grantType || 'membership',
      rc.tierId || 'companion',
      rc.volumeId || null,
      rc.volumeLabel || null,
      rc.ticketCount ?? 0,
      rc.durationDays ?? 30,
      rc.note,
      now,
    ),
    );
  }

  await db.batch(stmts);
  seededMemo = true;
}

function getToken(request: Request): string | null {
  const auth = request.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

async function getCurrentUser(db: D1Database, request: Request): Promise<UserRow | null> {
  const token = getToken(request);
  if (!token) return null;
  const session = await db
    .prepare('SELECT token, user_id FROM sessions WHERE token = ?')
    .bind(token)
    .first<{ token: string; user_id: string }>();
  if (!session) return null;
  const user = await db
    .prepare('SELECT * FROM users WHERE id = ?')
    .bind(session.user_id)
    .first<UserRow>();
  if (!user) return null;
  await db
    .prepare('UPDATE sessions SET last_seen_at = ? WHERE token = ?')
    .bind(new Date().toISOString(), token)
    .run();
  return user;
}

async function createSessionWithDeviceLimit(
  db: D1Database,
  userId: string,
  userAgent: string,
  maxDevices: number,
) {
  const token = randomHex(24);
  const now = new Date().toISOString();
  const deviceLabel = parseDeviceLabel(userAgent);

  await db
    .prepare(
      `INSERT INTO sessions (token, user_id, device_label, user_agent, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(token, userId, deviceLabel, userAgent.slice(0, 220), now, now)
    .run();

  const active = await db
    .prepare('SELECT token FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC, created_at DESC')
    .bind(userId)
    .all<{ token: string }>();

  let evicted = 0;
  if (active.results.length > maxDevices) {
    const toRemove = active.results.slice(maxDevices);
    await db.batch(
      toRemove.map((row) => db.prepare('DELETE FROM sessions WHERE token = ?').bind(row.token)),
    );
    evicted = toRemove.length;
  }
  return { token, deviceLabel, evicted };
}

async function grantMembershipD1(
  db: D1Database,
  opts: {
    userId?: string;
    email?: string;
    name?: string;
    tierId: string;
    billingCycle?: string;
    durationDays?: number;
    amountCny?: number;
    currency?: string;
    provider?: string;
    paymentMethod?: string;
    externalId?: string;
    label?: string;
    message?: string;
  },
) {
  const now = new Date().toISOString();
  if (opts.externalId) {
    const existingOrder = await db
      .prepare('SELECT id, user_id, amount_cny FROM orders WHERE external_id = ?')
      .bind(opts.externalId)
      .first<{ id: string; user_id: string; amount_cny: number }>();
    if (existingOrder) {
      const u = await db
        .prepare('SELECT * FROM users WHERE id = ?')
        .bind(existingOrder.user_id)
        .first<UserRow>();
      return {
        idempotent: true,
        orderId: existingOrder.id,
        amountCny: existingOrder.amount_cny,
        expiresAt: u?.expires_at || now,
        user: u!,
      };
    }
  }

  let user: UserRow | null = opts.userId
    ? await db.prepare('SELECT * FROM users WHERE id = ?').bind(opts.userId).first<UserRow>()
    : null;

  const cleanEmail = String(opts.email || '').trim().toLowerCase();
  if (!user && cleanEmail) {
    user = await db.prepare('SELECT * FROM users WHERE email = ?').bind(cleanEmail).first<UserRow>();
  }

  if (!user) {
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('缺少有效的绑定邮箱，无法签发云端通行证');
    }
    const newId = `u-${randomHex(5)}`;
    const cleanName = String(opts.name || '').trim() || cleanEmail.split('@')[0];
    const randHash = await hashPassword(randomHex(12));
    await db
      .prepare(
        `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
         VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 'member', ?)`,
      )
      .bind(newId, cleanEmail, cleanName, randHash, now.slice(0, 10), now)
      .run();
    user = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(newId).first<UserRow>())!;
  }

  const updatedName = String(opts.name || '').trim() || user.name;
  let memberNo = user.member_no;
  if (!memberNo) {
    const seq = Number((await getSetting<number>(db, 'nextMemberSeq')) || 215);
    memberNo = formatMemberNo(seq);
    await setSetting(db, 'nextMemberSeq', seq + 1);
  }

  const currentExpMs = user.expires_at ? Date.parse(user.expires_at) : 0;
  const baseMs = Number.isFinite(currentExpMs) && currentExpMs > Date.now() ? currentExpMs : Date.now();
  const days = Number(opts.durationDays || 30);
  const nextExpiresAt = new Date(baseMs + days * 86400 * 1000).toISOString();
  const nextMessage = String(opts.message || '').trim() || user.patron_message || '';
  const billingCycle = opts.billingCycle || 'monthly';
  const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${randomHex(2).toUpperCase()}`;

  const existingWall = await db
    .prepare('SELECT message FROM patrons WHERE member_no = ?')
    .bind(memberNo)
    .first<{ message: string }>();
  const wallMsg =
    nextMessage || existingWall?.message || '支持《附身 APP》与脑洞短剧持续更新，帮 UP 主回血 AI 算力！';

  const bonusTicketsPerMonth = opts.tierId === 'coproducer' ? 2 : opts.tierId === 'companion' ? 1 : 0;
  const bonusTickets =
    bonusTicketsPerMonth > 0 ? Math.max(1, Math.round(days / 30)) * bonusTicketsPerMonth : 0;

  await db.batch([
    db
      .prepare(
        `UPDATE users SET name = ?, tier = ?, billing_cycle = ?, member_no = ?, expires_at = ?, patron_message = ?, tickets = COALESCE(tickets, 0) + ? WHERE id = ?`,
      )
      .bind(updatedName, opts.tierId, billingCycle, memberNo, nextExpiresAt, nextMessage, bonusTickets, user.id),
    db
      .prepare(
        `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`,
      )
      .bind(
        orderId,
        opts.externalId || orderId,
        user.id,
        user.email,
        opts.provider || 'weidian',
        opts.paymentMethod || '12位通行码',
        opts.tierId,
        billingCycle,
        days,
        Number(opts.amountCny || 0),
        opts.currency || 'CNY',
        opts.label || `${opts.tierId} · ${billingCycle}`,
        now,
      ),
    existingWall
      ? db
          .prepare(
            `UPDATE patrons SET name = ?, tier = ?, months = months + 1, message = ?, updated_at = ? WHERE member_no = ?`,
          )
          .bind(updatedName, opts.tierId, wallMsg, now, memberNo)
      : db
          .prepare(
            `INSERT INTO patrons (id, user_id, member_no, name, tier, months, since, message, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
          )
          .bind(
            `p-${randomHex(4)}`,
            user.id,
            memberNo,
            updatedName,
            opts.tierId,
            now.slice(0, 7),
            wallMsg,
            now,
          ),
  ]);

  const updatedUser = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first<UserRow>())!;
  return {
    idempotent: false,
    orderId,
    amountCny: Number(opts.amountCny || 0),
    expiresAt: nextExpiresAt,
    user: updatedUser,
  };
}

async function buildBootstrapPayload(
  db: D1Database,
  user: UserRow | null,
  currentToken: string | null,
  maxDevices: number,
  adminPinRequired: boolean,
) {
  const [site, paymentConfig, tiers, poll] = await Promise.all([
    getSetting<any>(db, 'site'),
    getSetting<any>(db, 'paymentConfig'),
    getSetting<any[]>(db, 'tiers'),
    getSetting<any>(db, 'poll'),
  ]);

  const effectiveTier = resolveEffectiveTier(user);

  const [worksRows, prodRows, postRows, commentsRows, voteRows, patronsRows, coffeesRows, usersStatsRows, coffeeAgg, orderAgg, ownedVolRows] =
    await Promise.all([
      db.prepare('SELECT data_json FROM works ORDER BY sort_order ASC, created_at DESC').all<{ data_json: string }>(),
      db.prepare('SELECT data_json FROM ai_products ORDER BY sort_order ASC, created_at DESC').all<{ data_json: string }>(),
      db.prepare('SELECT id, data_json, likes FROM posts ORDER BY sort_order ASC, created_at DESC').all<{
        id: string;
        data_json: string;
        likes: number;
      }>(),
      db.prepare('SELECT id, post_id, author, tier, member_no AS memberNo, date, text FROM post_comments ORDER BY created_at ASC').all<any>(),
      db.prepare('SELECT option_id, COUNT(*) AS cnt FROM poll_votes WHERE poll_id = ? GROUP BY option_id').bind(poll.id).all<{ option_id: string; cnt: number }>(),
      db.prepare('SELECT id, member_no AS memberNo, name, tier, months, since, message FROM patrons ORDER BY updated_at DESC LIMIT 24').all<any>(),
      db.prepare('SELECT id, name, amount, currency, provider, date, message FROM coffees ORDER BY created_at DESC LIMIT 12').all<any>(),
      db.prepare('SELECT id, tier, expires_at FROM users').all<{ id: string; tier: string; expires_at: string | null }>(),
      db.prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS total FROM coffees').first<{ cnt: number; total: number }>(),
      db.prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_cny), 0) AS total FROM orders WHERE status = 'confirmed'").first<{ cnt: number; total: number }>(),
      user
        ? db
            .prepare(
              `SELECT volume_id AS volumeId, volume_label AS volumeLabel, source, unlocked_at AS unlockedAt
               FROM user_volumes WHERE user_id = ? ORDER BY unlocked_at DESC`,
            )
            .bind(user.id)
            .all<{ volumeId: string; volumeLabel: string; source: string; unlockedAt: string }>()
        : Promise.resolve({ results: [] as Array<{ volumeId: string; volumeLabel: string; source: string; unlockedAt: string }> }),
    ]);

  const ownedVolumeSet = new Set(ownedVolRows.results.map((v) => v.volumeId));

  const tierMap = Object.fromEntries((tiers || []).map((t: any) => [t.id, t]));
  let extraMonthly = 0;
  let extraCount = 0;
  let demoDelta = 0;
  let demoCountDelta = 0;
  for (const u of usersStatsRows.results) {
    const eff = resolveEffectiveTier(u as UserRow);
    const price = tierMap[eff]?.monthlyPrice || 0;
    if (u.id === 'u-demo-companion') {
      demoDelta = price - (tierMap.companion?.monthlyPrice || 68);
      demoCountDelta = eff === 'free' ? -1 : 0;
    } else if (eff !== 'free') {
      extraMonthly += price;
      extraCount += 1;
    }
  }
  const currentPledgedCny = Math.max(0, Number(site.monthlyGoal.basePledgedCny || 0) + extraMonthly + demoDelta);
  const totalPatrons = Math.max(0, Number(site.monthlyGoal.basePatronCount || 0) + extraCount + demoCountDelta);
  const progressPercent = Math.min(180, Math.round((currentPledgedCny / Math.max(1, Number(site.monthlyGoal.targetCny || 1))) * 100));

  const works = worksRows.results.map((r) => {
    const w = JSON.parse(r.data_json);
    const ownsVolume = Boolean(w.volumeId && ownedVolumeSet.has(w.volumeId));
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
        downloads: (w.patronBonus.downloads || []).map((d: any) => ({
          ...d,
          unlocked:
            ownsVolume ||
            (w.accessMode !== 'archive-pack' && hasAccess(effectiveTier, d.minTier)),
        })),
      },
    };
  });

  const aiProducts = prodRows.results.map((r) => {
    const p = JSON.parse(r.data_json);
    return {
      ...p,
      unlocked: hasAccess(effectiveTier, p.minTier),
      fullUnlocked: hasAccess(effectiveTier, p.fullTier || p.minTier),
    };
  });

  const commentsByPost = new Map<string, any[]>();
  for (const c of commentsRows.results) {
    const list = commentsByPost.get(c.post_id) || [];
    list.push(c);
    commentsByPost.set(c.post_id, list);
  }

  const posts = postRows.results.map((r) => {
    const p = JSON.parse(r.data_json);
    const unlocked = hasAccess(effectiveTier, p.minTier);
    return {
      ...p,
      likes: Number(r.likes || 0),
      unlocked,
      content: unlocked ? p.content : p.content.slice(0, 1),
      comments: commentsByPost.get(r.id) || [],
    };
  });

  const extraVoteMap = Object.fromEntries(voteRows.results.map((v) => [v.option_id, Number(v.cnt)]));
  const pollOptions = poll.options.map((o: any) => ({
    ...o,
    votes: Number(o.votes || 0) + (extraVoteMap[o.id] || 0),
  }));
  const totalVotes = pollOptions.reduce((sum: number, o: any) => sum + o.votes, 0);
  const userVoteRow = user
    ? await db
        .prepare('SELECT option_id FROM poll_votes WHERE poll_id = ? AND user_id = ?')
        .bind(poll.id, user.id)
        .first<{ option_id: string }>()
    : null;

  let userPayload: any = null;
  if (user) {
    const [historyRows, sessionRows] = await Promise.all([
      db
        .prepare(
          `SELECT id, created_at AS date, provider, payment_method AS paymentMethod, label, amount_cny AS amount, status
           FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
        )
        .bind(user.id)
        .all<any>(),
      db
        .prepare(
          `SELECT token, device_label AS deviceLabel, created_at AS createdAt, last_seen_at AS lastSeenAt
           FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC`,
        )
        .bind(user.id)
        .all<any>(),
    ]);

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
      history: historyRows.results.map((h) => ({ ...h, date: String(h.date || '').slice(0, 10) })),
      sessions: sessionRows.results.map((s) => ({
        sessionId: String(s.token).slice(0, 10),
        deviceLabel: s.deviceLabel,
        createdAt: s.createdAt,
        lastSeenAt: s.lastSeenAt,
        isCurrent: s.token === currentToken,
      })),
      ownedVolumes: ownedVolRows.results,
      tickets: Number(user.tickets || 0),
    };
  }

  return {
    site,
    stats: {
      currentPledgedCny,
      targetCny: site.monthlyGoal.targetCny,
      progressPercent,
      totalPatrons,
      coffeeCount: Number(coffeeAgg?.cnt || 0),
      coffeeTotalCny: Number(coffeeAgg?.total || 0),
      recordedOrdersCount: Number(orderAgg?.cnt || 0),
      recordedRevenueCny: Number(orderAgg?.total || 0),
      maxDevicesPerUser: maxDevices,
    },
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
    patrons: patronsRows.results,
    coffees: coffeesRows.results,
    security: {
      adminPinRequired,
      productionLocked: adminPinRequired,
    },
  };
}

async function readJsonBody(request: Request): Promise<Record<string, any>> {
  try {
    return (await request.json()) as Record<string, any>;
  } catch {
    return {};
  }
}

async function isValidAdminPin(request: Request, env: WorkerEnv): Promise<boolean> {
  const expected = String(env.ADMIN_PIN || '');
  if (!expected) return true;
  const supplied = String(request.headers.get('x-admin-pin') || '');
  if (!supplied) return false;
  const enc = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(supplied)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  const a = new Uint8Array(aBuf);
  const b = new Uint8Array(bBuf);
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function checkAdminPin(request: Request, env: WorkerEnv): Promise<Response | null> {
  if (!(await isValidAdminPin(request, env))) {
    return json({ error: '创作者工作台已启用口令锁，请输入正确的管理口令' }, 403);
  }
  return null;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    if (!pathname.startsWith('/api/')) {
      return new Response('Not Found', { status: 404 });
    }

    const db = env.DB;
    const maxDevices = Number(env.MAX_DEVICES_PER_USER || 2);
    const adminPinRequired = Boolean(env.ADMIN_PIN);

    try {
      await ensureSeeded(db);

      if (pathname === '/api/health' && method === 'GET') {
        const cnt = await db.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>();
        return json({
          ok: true,
          runtime: 'cloudflare-workers',
          database: 'cloudflare-d1-apac',
          adminPinRequired,
          usersCount: Number(cnt?.cnt || 0),
          timestamp: new Date().toISOString(),
        });
      }

      if (pathname === '/api/bootstrap' && method === 'GET') {
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        return json(await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired));
      }

      if (pathname === '/api/auth/register' && method === 'POST') {
        const body = await readJsonBody(request);
        const cleanEmail = String(body.email || '').trim().toLowerCase();
        const cleanPass = String(body.password || '');
        if (!cleanEmail || !cleanEmail.includes('@')) {
          return json({ error: '请输入有效的邮箱地址' }, 400);
        }
        if (cleanPass.length < 6) return json({ error: '密码长度需至少 6 位' }, 400);

        const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(cleanEmail).first();
        if (existing) return json({ error: '该邮箱已注册，请直接登录' }, 409);

        const now = new Date().toISOString();
        const id = `u-${randomHex(5)}`;
        const cleanName = String(body.name || '').trim() || cleanEmail.split('@')[0];
        const passHash = await hashPassword(cleanPass);

        await db
          .prepare(
            `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
             VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 'member', ?)`,
          )
          .bind(id, cleanEmail, cleanName, passHash, now.slice(0, 10), now)
          .run();

        const user = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>())!;
        const session = await createSessionWithDeviceLimit(
          db,
          user.id,
          request.headers.get('user-agent') || '',
          maxDevices,
        );

        return json({
          token: session.token,
          deviceWarning: null,
          bootstrap: await buildBootstrapPayload(db, user, session.token, maxDevices, adminPinRequired),
        });
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJsonBody(request);
        const cleanEmail = String(body.email || '').trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
          return json({ error: '请输入有效的邮箱地址' }, 400);
        }
        const user = await db.prepare('SELECT * FROM users WHERE email = ?').bind(cleanEmail).first<UserRow>();
        if (!user || !(await verifyPassword(String(body.password || ''), user.password_hash))) {
          return json(
            {
              error: adminPinRequired
                ? '邮箱或密码不正确，请核对后重试'
                : '邮箱或密码不正确（演示账号：linche@example.com / mirage2026）',
            },
            401,
          );
        }
        const session = await createSessionWithDeviceLimit(
          db,
          user.id,
          request.headers.get('user-agent') || '',
          maxDevices,
        );
        return json({
          token: session.token,
          deviceWarning:
            session.evicted > 0
              ? `单账号最多同时在线 ${maxDevices} 台设备，已自动下线最早的一台设备`
              : null,
          bootstrap: await buildBootstrapPayload(db, user, session.token, maxDevices, adminPinRequired),
        });
      }

      if (pathname === '/api/auth/demo-persona' && method === 'POST') {
        if (adminPinRequired && !(await isValidAdminPin(request, env))) {
          return json({ error: '正式站点已关闭免付费体验切换，请凭 12 位通行码激活会员' }, 403);
        }
        const body = await readJsonBody(request);
        const tier = String(body.tier || '');
        if (!['free', 'lightkeeper', 'companion', 'coproducer'].includes(tier)) {
          return json({ error: '无效的体验身份' }, 400);
        }
        const currentToken = getToken(request);
        if (tier === 'free') {
          if (currentToken) {
            await db.prepare('DELETE FROM sessions WHERE token = ?').bind(currentToken).run();
          }
          return json({ token: null, bootstrap: await buildBootstrapPayload(db, null, null, maxDevices, adminPinRequired) });
        }

        let user = await getCurrentUser(db, request);
        if (!user) {
          user = await db.prepare('SELECT * FROM users WHERE id = ?').bind('u-demo-companion').first<UserRow>();
        }
        if (!user) return json({ error: '未找到示例账号' }, 404);

        const exp = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
        let memberNo = user.member_no;
        if (!memberNo) {
          const seq = Number((await getSetting<number>(db, 'nextMemberSeq')) || 215);
          memberNo = formatMemberNo(seq);
          await setSetting(db, 'nextMemberSeq', seq + 1);
        }
        await db
          .prepare('UPDATE users SET tier = ?, expires_at = ?, member_no = ? WHERE id = ?')
          .bind(tier, exp, memberNo, user.id)
          .run();
        user = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first<UserRow>())!;

        let token = currentToken;
        const validSess = token
          ? await db
              .prepare('SELECT token FROM sessions WHERE token = ? AND user_id = ?')
              .bind(token, user.id)
              .first()
          : null;
        if (!token || !validSess) {
          const s = await createSessionWithDeviceLimit(
            db,
            user.id,
            request.headers.get('user-agent') || '',
            maxDevices,
          );
          token = s.token;
        }
        return json({ token, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        const token = getToken(request);
        if (token) await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
        return json({ ok: true, bootstrap: await buildBootstrapPayload(db, null, null, maxDevices, adminPinRequired) });
      }

      if (pathname === '/api/auth/sessions/revoke' && method === 'POST') {
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        if (!user) return json({ error: '请先登录' }, 401);
        const body = await readJsonBody(request);
        const sessions = await db
          .prepare('SELECT token FROM sessions WHERE user_id = ?')
          .bind(user.id)
          .all<{ token: string }>();
        const match = sessions.results.find((s) => s.token.startsWith(String(body.sessionId || '')));
        if (match && match.token !== token) {
          await db.prepare('DELETE FROM sessions WHERE token = ?').bind(match.token).run();
        }
        return json({ ok: true, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
      }

      if (pathname === '/api/membership/checkout' && method === 'POST') {
        const body = await readJsonBody(request);
        const tiers = (await getSetting<any[]>(db, 'tiers')) || [];
        const paymentConfig = await getSetting<any>(db, 'paymentConfig');
        const tier = tiers.find((t) => t.id === body.tierId);
        if (!tier) return json({ error: '未找到对应的赞助方案' }, 400);

        const channel =
          paymentConfig.channels.find((c: any) => c.id === body.channelId) || paymentConfig.channels[0];
        const billingCycle =
          body.billingCycle === 'yearly'
            ? 'yearly'
            : body.billingCycle === 'quarterly'
              ? 'quarterly'
              : 'monthly';
        const durationDays =
          billingCycle === 'yearly' ? 365 : billingCycle === 'quarterly' ? 90 : 30;
        const cycleLabel =
          billingCycle === 'yearly' ? '年度' : billingCycle === 'quarterly' ? '季度' : '月度';
        const amountCny =
          billingCycle === 'yearly'
            ? tier.yearlyPrice
            : billingCycle === 'quarterly'
              ? (tier.quarterlyPrice ?? Math.round(tier.monthlyPrice * 3 * 0.92))
              : tier.monthlyPrice;

        if (!body.simulateInstant) {
          return json({
            mode: 'redirect',
            channelId: channel.id,
            channelName: channel.name,
            redirectUrl: channel.checkoutBaseUrl,
            amountCny,
            billingCycle,
            note: channel.note,
          });
        }

        if (adminPinRequired && !(await isValidAdminPin(request, env))) {
          return json({ error: '正式站点已关闭演示直通，请前往小店领取 12 位通行码后再激活' }, 403);
        }

        const token = getToken(request);
        const currentUser = await getCurrentUser(db, request);
        const cleanEmail = String(currentUser?.email || body.email || '').trim().toLowerCase();
        const result = await grantMembershipD1(db, {
          userId: currentUser?.id,
          email: cleanEmail,
          name: body.name || currentUser?.name,
          tierId: tier.id,
          billingCycle,
          durationDays,
          amountCny,
          currency: 'CNY',
          provider: channel.id,
          paymentMethod: body.paymentMethod || '微信支付',
          label: `${tier.name} · ${cycleLabel} (${channel.name})`,
          message: body.message || '',
        });

        let activeToken = token;
        if (!activeToken || !currentUser || currentUser.id !== result.user.id) {
          const s = await createSessionWithDeviceLimit(
            db,
            result.user.id,
            request.headers.get('user-agent') || '',
            maxDevices,
          );
          activeToken = s.token;
        }
        return json({
          mode: 'confirmed',
          token: activeToken,
          receipt: {
            orderId: result.orderId,
            amountCny: result.amountCny,
            expiresAt: result.expiresAt,
            provider: channel.id,
            paymentMethod: body.paymentMethod || '微信支付',
          },
          bootstrap: await buildBootstrapPayload(db, result.user, activeToken, maxDevices, adminPinRequired),
        });
      }

      if (pathname === '/api/membership/redeem' && method === 'POST') {
        const body = await readJsonBody(request);
        const cleanCode = String(body.code || '').trim().toUpperCase();
        if (!cleanCode) return json({ error: '请输入 12 位通行码或月度解锁卡' }, 400);

        const codeRow = await db
          .prepare('SELECT * FROM redeem_codes WHERE code = ?')
          .bind(cleanCode)
          .first<{
            code: string;
            grant_type?: string;
            tier_id: string;
            volume_id?: string | null;
            volume_label?: string | null;
            ticket_count?: number;
            duration_days: number;
            note?: string;
            status: string;
          }>();
        if (!codeRow) {
          return json(
            {
              error: adminPinRequired
                ? '通行码/次卡不存在，请核对拼写是否正确'
                : '通行码不存在，请核对拼写（可试 APP-COMP-2026 / TKT-4-DEMO / VOL-2611-GIFT）',
            },
            400,
          );
        }
        if (codeRow.status !== 'active') return json({ error: '该通行码/次卡已被核销或已作废' }, 400);

        const token = getToken(request);
        const currentUser = await getCurrentUser(db, request);
        const cleanEmail = String(currentUser?.email || body.email || '').trim().toLowerCase();
        if (!currentUser && (!cleanEmail || !cleanEmail.includes('@'))) {
          return json({ error: '请填写绑定邮箱（或先注册登录账号）后再核销' }, 400);
        }

        // Atomic compare-and-swap on D1 prevents double-redemption under concurrent requests
        const now = new Date().toISOString();
        const lockRes = await db
          .prepare(
            `UPDATE redeem_codes
             SET status = 'redeemed', redeemed_by_email = ?, redeemed_at = ?
             WHERE code = ? AND status = 'active'`,
          )
          .bind(cleanEmail, now, cleanCode)
          .run();
        if (!lockRes.meta?.changes || lockRes.meta.changes < 1) {
          return json({ error: '该通行码刚刚已被使用，请勿重复提交' }, 409);
        }

        const grantType =
          codeRow.grant_type === 'tickets' || Number(codeRow.ticket_count || 0) > 0
            ? 'tickets'
            : codeRow.grant_type === 'volume' || codeRow.volume_id
              ? 'volume'
              : 'membership';

        if (grantType === 'tickets') {
          let targetUser: UserRow | null = currentUser;
          if (!targetUser) {
            targetUser = await db.prepare('SELECT * FROM users WHERE email = ?').bind(cleanEmail).first<UserRow>();
          }
          if (!targetUser) {
            const newId = `u-${randomHex(5)}`;
            const cleanName = String(body.name || '').trim() || cleanEmail.split('@')[0];
            const randHash = await hashPassword(randomHex(12));
            await db
              .prepare(
                `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, tickets, role, created_at)
                 VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 0, 'member', ?)`,
              )
              .bind(newId, cleanEmail, cleanName, randHash, now.slice(0, 10), now)
              .run();
            targetUser = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(newId).first<UserRow>())!;
          }

          const addTickets = Math.max(1, Number(codeRow.ticket_count || 4));
          const orderId = `TKT-${Date.now().toString(36).toUpperCase()}-${randomHex(2).toUpperCase()}`;

          await db.batch([
            db
              .prepare('UPDATE users SET tickets = COALESCE(tickets, 0) + ? WHERE id = ?')
              .bind(addTickets, targetUser.id),
            db
              .prepare(
                `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
                 VALUES (?, ?, ?, ?, 'ticket-card', '随心放映次卡', 'tickets', 'permanent', 0, 0, 'CNY', 'confirmed', ?, ?)`,
              )
              .bind(orderId, `REDEEM-${cleanCode}`, targetUser.id, targetUser.email, `充入 ${addTickets} 张永久放映券 (${cleanCode})`, now),
            db
              .prepare('UPDATE redeem_codes SET redeemed_by_user_id = ? WHERE code = ?')
              .bind(targetUser.id, cleanCode),
          ]);

          const refreshedUser = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(targetUser.id).first<UserRow>())!;
          let activeToken = token;
          if (!activeToken || !currentUser || currentUser.id !== refreshedUser.id) {
            const s = await createSessionWithDeviceLimit(
              db,
              refreshedUser.id,
              request.headers.get('user-agent') || '',
              maxDevices,
            );
            activeToken = s.token;
          }
          return json({
            ok: true,
            token: activeToken,
            receipt: {
              orderId,
              code: cleanCode,
              grantType: 'tickets',
              tierId: 'lightkeeper',
              ticketCount: addTickets,
              totalTickets: Number(refreshedUser.tickets || 0),
              durationDays: 0,
              expiresAt: null,
            },
            bootstrap: await buildBootstrapPayload(db, refreshedUser, activeToken, maxDevices, adminPinRequired),
          });
        }

        if (grantType === 'volume' && codeRow.volume_id) {
          let targetUser: UserRow | null = currentUser;
          if (!targetUser) {
            targetUser = await db
              .prepare('SELECT * FROM users WHERE email = ?')
              .bind(cleanEmail)
              .first<UserRow>();
          }
          if (!targetUser) {
            const newId = `u-${randomHex(5)}`;
            const cleanName = String(body.name || '').trim() || cleanEmail.split('@')[0];
            const randHash = await hashPassword(randomHex(12));
            await db
              .prepare(
                `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
                 VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 'member', ?)`,
              )
              .bind(newId, cleanEmail, cleanName, randHash, now.slice(0, 10), now)
              .run();
            targetUser = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(newId).first<UserRow>())!;
          }

          const volLabel = codeRow.volume_label || `${codeRow.volume_id} 月度作品卷`;
          const orderId = `VOL-${Date.now().toString(36).toUpperCase()}-${randomHex(2).toUpperCase()}`;

          await db.batch([
            db
              .prepare(
                `INSERT INTO user_volumes (user_id, volume_id, volume_label, source, code, unlocked_at)
                 VALUES (?, ?, ?, 'unlock-card', ?, ?)
                 ON CONFLICT(user_id, volume_id) DO UPDATE SET volume_label = excluded.volume_label, unlocked_at = excluded.unlocked_at`,
              )
              .bind(targetUser.id, codeRow.volume_id, volLabel, cleanCode, now),
            db
              .prepare(
                `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
                 VALUES (?, ?, ?, ?, 'unlock-card', '月度解锁卡', 'volume', 'permanent', 0, 0, 'CNY', 'confirmed', ?, ?)`,
              )
              .bind(orderId, `REDEEM-${cleanCode}`, targetUser.id, targetUser.email, `永久解锁 · ${volLabel} (${cleanCode})`, now),
            db
              .prepare('UPDATE redeem_codes SET redeemed_by_user_id = ? WHERE code = ?')
              .bind(targetUser.id, cleanCode),
          ]);

          let activeToken = token;
          if (!activeToken || !currentUser || currentUser.id !== targetUser.id) {
            const s = await createSessionWithDeviceLimit(
              db,
              targetUser.id,
              request.headers.get('user-agent') || '',
              maxDevices,
            );
            activeToken = s.token;
          }

          return json({
            ok: true,
            token: activeToken,
            receipt: {
              orderId,
              code: cleanCode,
              grantType: 'volume',
              tierId: 'lightkeeper',
              volumeId: codeRow.volume_id,
              volumeLabel: volLabel,
              durationDays: 0,
              expiresAt: null,
            },
            bootstrap: await buildBootstrapPayload(db, targetUser, activeToken, maxDevices, adminPinRequired),
          });
        }

        const result = await grantMembershipD1(db, {
          userId: currentUser?.id,
          email: cleanEmail,
          name: body.name || currentUser?.name,
          tierId: codeRow.tier_id,
          billingCycle:
            codeRow.duration_days >= 300
              ? 'yearly'
              : codeRow.duration_days >= 80
                ? 'quarterly'
                : 'monthly',
          durationDays: codeRow.duration_days,
          amountCny: 0,
          currency: 'CNY',
          provider: 'redeem-code',
          paymentMethod: '12位通行码核销',
          externalId: `REDEEM-${cleanCode}`,
          label: `通行码核销 · ${cleanCode} (${codeRow.duration_days}天)`,
        });

        await db
          .prepare('UPDATE redeem_codes SET redeemed_by_user_id = ? WHERE code = ?')
          .bind(result.user.id, cleanCode)
          .run();

        let activeToken = token;
        if (!activeToken || !currentUser || currentUser.id !== result.user.id) {
          const s = await createSessionWithDeviceLimit(
            db,
            result.user.id,
            request.headers.get('user-agent') || '',
            maxDevices,
          );
          activeToken = s.token;
        }
        return json({
          ok: true,
          token: activeToken,
          receipt: {
            orderId: result.orderId,
            code: cleanCode,
            grantType: 'membership',
            tierId: codeRow.tier_id,
            durationDays: codeRow.duration_days,
            expiresAt: result.expiresAt,
          },
          bootstrap: await buildBootstrapPayload(db, result.user, activeToken, maxDevices, adminPinRequired),
        });
      }

      const unlockTicketMatch = pathname.match(/^\/api\/works\/([^/]+)\/unlock-with-ticket$/);
      if (unlockTicketMatch && method === 'POST') {
        const workId = decodeURIComponent(unlockTicketMatch[1]);
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        if (!user) return json({ error: '请先登录账号后再使用放映券解锁' }, 401);

        const workRow = await db.prepare('SELECT data_json FROM works WHERE id = ?').bind(workId).first<{ data_json: string }>();
        if (!workRow) return json({ error: '未找到对应的剧集或月度卷册' }, 404);
        const work = JSON.parse(workRow.data_json);
        const volumeId = String(work.volumeId || work.id);
        const volumeLabel = String(work.volumeLabel || work.title);

        const already = await db
          .prepare('SELECT volume_id FROM user_volumes WHERE user_id = ? AND volume_id = ?')
          .bind(user.id, volumeId)
          .first();
        if (already) {
          return json({
            ok: true,
            alreadyOwned: true,
            remainingTickets: Number(user.tickets || 0),
            volumeId,
            volumeLabel,
            bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired),
          });
        }

        const deduct = await db
          .prepare('UPDATE users SET tickets = COALESCE(tickets, 0) - 1 WHERE id = ? AND COALESCE(tickets, 0) >= 1')
          .bind(user.id)
          .run();
        if (!deduct.meta?.changes || deduct.meta.changes < 1) {
          return json({ error: '放映券余额不足（当前 0 张），请先核销「¥40 随心 4 次放映卡」或活动赠券' }, 400);
        }

        const now = new Date().toISOString();
        const orderId = `USE-${Date.now().toString(36).toUpperCase()}-${randomHex(2).toUpperCase()}`;
        await db.batch([
          db
            .prepare(
              `INSERT INTO user_volumes (user_id, volume_id, volume_label, source, code, unlocked_at)
               VALUES (?, ?, ?, 'ticket', ?, ?)
               ON CONFLICT(user_id, volume_id) DO NOTHING`,
            )
            .bind(user.id, volumeId, volumeLabel, orderId, now),
          db
            .prepare(
              `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
               VALUES (?, ?, ?, ?, 'ticket-use', '消耗 1 张放映券', 'tickets', 'permanent', 0, 0, 'CNY', 'confirmed', ?, ?)`,
            )
            .bind(orderId, orderId, user.id, user.email, `消耗 1 张放映券永久解锁 · ${volumeLabel}`, now),
        ]);

        const refreshed = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first<UserRow>())!;
        return json({
          ok: true,
          remainingTickets: Number(refreshed.tickets || 0),
          volumeId,
          volumeLabel,
          bootstrap: await buildBootstrapPayload(db, refreshed, token, maxDevices, adminPinRequired),
        });
      }

      if (pathname === '/api/membership/cancel' && method === 'POST') {
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        if (!user) return json({ error: '请先登录会员账号' }, 401);
        const now = new Date().toISOString();
        await db.batch([
          db.prepare("UPDATE users SET tier = 'free', expires_at = NULL WHERE id = ?").bind(user.id),
          db
            .prepare(
              `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
               VALUES (?, ?, ?, ?, 'self-service', '自助暂停', 'free', 'monthly', 0, 0, 'CNY', 'paused', '已温和暂停赞助（随时欢迎回来）', ?)`,
            )
            .bind(`CAN-${Date.now().toString(36).toUpperCase()}`, `CAN-${Date.now()}`, user.id, user.email, now),
        ]);
        const updated = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first<UserRow>())!;
        return json({ ok: true, bootstrap: await buildBootstrapPayload(db, updated, token, maxDevices, adminPinRequired) });
      }

      if (pathname === '/api/membership/profile' && method === 'PATCH') {
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        if (!user) return json({ error: '请先登录' }, 401);
        const body = await readJsonBody(request);
        const nextName = String(body.name || '').trim() || user.name;
        const nextMsg = typeof body.patronMessage === 'string' ? body.patronMessage.trim() : user.patron_message;
        const stmts: D1PreparedStatement[] = [
          db.prepare('UPDATE users SET name = ?, patron_message = ? WHERE id = ?').bind(nextName, nextMsg, user.id),
        ];
        if (user.member_no) {
          stmts.push(
            db
              .prepare('UPDATE patrons SET name = ?, message = ?, updated_at = ? WHERE member_no = ?')
              .bind(nextName, nextMsg || '支持《附身 APP》与脑洞短剧持续更新！', new Date().toISOString(), user.member_no),
          );
        }
        await db.batch(stmts);
        const updated = (await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first<UserRow>())!;
        return json({ ok: true, bootstrap: await buildBootstrapPayload(db, updated, token, maxDevices, adminPinRequired) });
      }

      if (pathname === '/api/coffee' && method === 'POST') {
        const body = await readJsonBody(request);
        const numAmount = Number(body.amount);
        if (!Number.isFinite(numAmount) || numAmount < 1 || numAmount > 9999) {
          return json({ error: '请输入 1 - 9999 元之间的金额' }, 400);
        }
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        const cleanName = String(body.name || user?.name || '').trim() || '匿名老粉';
        const cleanMsg = String(body.message || '').trim() || '帮 UP 主充一管 AI 抽卡积分，催更下一集！';
        const now = new Date().toISOString();
        const orderId = `COF-${Date.now().toString(36).toUpperCase()}-${randomHex(2).toUpperCase()}`;

        const stmts: D1PreparedStatement[] = [
          db
            .prepare(
              `INSERT INTO coffees (id, order_id, name, amount, currency, provider, date, message, created_at)
               VALUES (?, ?, ?, ?, 'CNY', 'weidian', ?, ?, ?)`,
            )
            .bind(orderId, orderId, cleanName, numAmount, now.slice(0, 10), cleanMsg, now),
        ];
        if (user) {
          stmts.push(
            db
              .prepare(
                `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
                 VALUES (?, ?, ?, ?, 'shop', '随心充算力', 'free', 'one-time', 0, ?, 'CNY', 'confirmed', '单次随心充算力 / 请喝咖啡', ?)`,
              )
              .bind(orderId, orderId, user.id, user.email, numAmount, now),
          );
        }
        await db.batch(stmts);
        return json({
          receipt: { orderId, amountCny: numAmount },
          bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired),
        });
      }

      const likeMatch = pathname.match(/^\/api\/posts\/([^/]+)\/like$/);
      if (likeMatch && method === 'POST') {
        const postId = decodeURIComponent(likeMatch[1]);
        const post = await db.prepare('SELECT id, likes FROM posts WHERE id = ?').bind(postId).first<{ id: string; likes: number }>();
        if (!post) return json({ error: '手记不存在' }, 404);
        await db.prepare('UPDATE posts SET likes = likes + 1 WHERE id = ?').bind(post.id).run();
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        return json({ likes: Number(post.likes) + 1, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
      }

      const commentMatch = pathname.match(/^\/api\/posts\/([^/]+)\/comments$/);
      if (commentMatch && method === 'POST') {
        const postId = decodeURIComponent(commentMatch[1]);
        const post = await db.prepare('SELECT id FROM posts WHERE id = ?').bind(postId).first();
        if (!post) return json({ error: '手记不存在' }, 404);
        const body = await readJsonBody(request);
        const cleanText = String(body.text || '').trim();
        if (!cleanText || cleanText.length > 500) return json({ error: '留言需在 1 - 500 字之间' }, 400);

        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        const now = new Date().toISOString();
        await db
          .prepare(
            `INSERT INTO post_comments (id, post_id, author, tier, member_no, date, text, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            `c-${randomHex(4)}`,
            postId,
            user?.name || String(body.author || '').trim() || '路过观众',
            resolveEffectiveTier(user),
            user?.member_no || null,
            now.slice(0, 10),
            cleanText,
            now,
          )
          .run();
        return json({ ok: true, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
      }

      if (pathname === '/api/poll/vote' && method === 'POST') {
        const token = getToken(request);
        const user = await getCurrentUser(db, request);
        const poll = await getSetting<any>(db, 'poll');
        const effTier = resolveEffectiveTier(user);
        if (!user || !hasAccess(effTier, poll.minTier)) {
          return json({ error: '需要「剧场同行者」及以上有效通行证才能参与下集脑洞投票' }, 403);
        }
        const body = await readJsonBody(request);
        const validOpt = poll.options.find((o: any) => o.id === body.optionId);
        if (!validOpt) return json({ error: '投票选项不存在' }, 400);

        await db
          .prepare(
            `INSERT INTO poll_votes (poll_id, user_id, option_id, voted_at)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(poll_id, user_id) DO UPDATE SET option_id = excluded.option_id, voted_at = excluded.voted_at`,
          )
          .bind(poll.id, user.id, body.optionId, new Date().toISOString())
          .run();
        return json({ ok: true, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
      }

      // Admin CMS Routes
      if (pathname.startsWith('/api/admin/')) {
        const denied = await checkAdminPin(request, env);
        if (denied) return denied;

        if (pathname === '/api/admin/verify' && method === 'POST') {
          return json({ ok: true, unlocked: true, adminPinRequired });
        }

        if (pathname === '/api/admin/overview' && method === 'GET') {
          const [codesRes, ordersRes] = await Promise.all([
            db
              .prepare(
                `SELECT code, COALESCE(grant_type, 'membership') AS grantType, tier_id AS tierId, volume_id AS volumeId, volume_label AS volumeLabel, COALESCE(ticket_count, 0) AS ticketCount, duration_days AS durationDays, note, status, created_at AS createdAt, redeemed_by_email AS redeemedByEmail, redeemed_at AS redeemedAt
                 FROM redeem_codes ORDER BY created_at DESC LIMIT 80`,
              )
              .all(),
            db
              .prepare(
                `SELECT id, email, provider, payment_method AS paymentMethod, tier_id AS tierId, duration_days AS durationDays, amount_cny AS amountCny, status, label, created_at AS createdAt
                 FROM orders ORDER BY created_at DESC LIMIT 50`,
              )
              .all(),
          ]);
          return json({ codes: codesRes.results, orders: ordersRes.results });
        }

        if (pathname === '/api/admin/site' && method === 'PATCH') {
          const body = await readJsonBody(request);
          const site = await getSetting<any>(db, 'site');
          for (const k of ['brandName', 'creatorName', 'location', 'statusBadge', 'headline', 'subheadline', 'email']) {
            if (body[k]) site[k] = String(body[k]).trim();
          }
          if (body.targetCny && Number(body.targetCny) >= 500) {
            site.monthlyGoal.targetCny = Number(body.targetCny);
          }
          await setSetting(db, 'site', site);
          const token = getToken(request);
          const user = await getCurrentUser(db, request);
          return json({ ok: true, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
        }

        if (pathname === '/api/admin/payment-config' && method === 'PATCH') {
          const body = await readJsonBody(request);
          const paymentConfig = await getSetting<any>(db, 'paymentConfig');
          if (Array.isArray(body.channels)) {
            paymentConfig.channels = paymentConfig.channels.map((existing: any) => {
              const patch = body.channels.find((c: any) => c.id === existing.id);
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
          await setSetting(db, 'paymentConfig', paymentConfig);
          const token = getToken(request);
          const user = await getCurrentUser(db, request);
          return json({ ok: true, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
        }

        if (pathname === '/api/admin/codes/generate' && method === 'POST') {
          const body = await readJsonBody(request);
          const grantType =
            body.grantType === 'tickets'
              ? 'tickets'
              : body.grantType === 'volume'
                ? 'volume'
                : 'membership';
          const safeCount = Math.min(50, Math.max(1, Number(body.count) || 5));
          const now = new Date().toISOString();

          if (grantType === 'tickets') {
            const ticketCount = Math.min(50, Math.max(1, Number(body.ticketCount) || 4));
            const note = String(body.note || '').trim() || `随心放映次卡 · ${ticketCount} 张通用券`;
            const created: any[] = [];
            const stmts: D1PreparedStatement[] = [];
            for (let i = 0; i < safeCount; i++) {
              const code = `TKT-${ticketCount}-${randomHex(3).toUpperCase().slice(0, 5)}`;
              stmts.push(
                db
                  .prepare(
                    `INSERT INTO redeem_codes (code, grant_type, tier_id, volume_id, volume_label, ticket_count, duration_days, note, status, created_at)
                     VALUES (?, 'tickets', 'tickets', NULL, NULL, ?, 0, ?, 'active', ?)`,
                  )
                  .bind(code, ticketCount, note, now),
              );
              created.push({
                code,
                grantType: 'tickets',
                tierId: 'tickets',
                volumeId: null,
                volumeLabel: null,
                ticketCount,
                durationDays: 0,
                note,
                status: 'active',
                createdAt: now,
              });
            }
            await db.batch(stmts);
            return json({ ok: true, created });
          }

          if (grantType === 'volume') {
            const rawVolId = String(body.volumeId || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
            if (!rawVolId) return json({ error: '请填写要解锁的月份/卷册编号（如 2026-11 或 s1-classic）' }, 400);
            const volLabel = String(body.volumeLabel || '').trim() || `${rawVolId} 月度作品卷`;
            const note = String(body.note || '').trim() || `月度解锁卡 · ${volLabel}`;
            const tag = rawVolId.replace(/^20/, '').replace(/-/g, '').toUpperCase().slice(0, 6) || 'VOL';
            const created: any[] = [];
            const stmts: D1PreparedStatement[] = [];
            for (let i = 0; i < safeCount; i++) {
              const code = `VOL-${tag}-${randomHex(3).toUpperCase().slice(0, 5)}`;
              stmts.push(
                db
                  .prepare(
                    `INSERT INTO redeem_codes (code, grant_type, tier_id, volume_id, volume_label, duration_days, note, status, created_at)
                     VALUES (?, 'volume', 'volume', ?, ?, 0, ?, 'active', ?)`,
                  )
                  .bind(code, rawVolId, volLabel, note, now),
              );
              created.push({
                code,
                grantType: 'volume',
                tierId: 'volume',
                volumeId: rawVolId,
                volumeLabel: volLabel,
                durationDays: 0,
                note,
                status: 'active',
                createdAt: now,
              });
            }
            await db.batch(stmts);
            return json({ ok: true, created });
          }

          const tierId = String(body.tierId || 'companion');
          if (!['lightkeeper', 'companion', 'coproducer'].includes(tierId)) {
            return json({ error: '无效的会员等级' }, 400);
          }
          const safeDays = Math.min(3650, Math.max(1, Number(body.durationDays) || 30));
          const prefixMap: Record<string, string> = { lightkeeper: 'LITE', companion: 'COMP', coproducer: 'PROD' };
          const prefix = prefixMap[tierId];
          const note = String(body.note || '').trim() || `${prefix} ${safeDays}天通行码`;

          const created: any[] = [];
          const stmts: D1PreparedStatement[] = [];
          for (let i = 0; i < safeCount; i++) {
            const code = `APP-${prefix}-${randomHex(3).toUpperCase().slice(0, 5)}`;
            stmts.push(
              db
                .prepare(
                  `INSERT INTO redeem_codes (code, grant_type, tier_id, volume_id, volume_label, duration_days, note, status, created_at)
                   VALUES (?, 'membership', ?, NULL, NULL, ?, ?, 'active', ?)`,
                )
                .bind(code, tierId, safeDays, note, now),
            );
            created.push({
              code,
              grantType: 'membership',
              tierId,
              volumeId: null,
              volumeLabel: null,
              durationDays: safeDays,
              note,
              status: 'active',
              createdAt: now,
            });
          }
          await db.batch(stmts);
          return json({ ok: true, created });
        }

        if (pathname === '/api/admin/codes/revoke' && method === 'POST') {
          const body = await readJsonBody(request);
          await db
            .prepare("UPDATE redeem_codes SET status = 'revoked' WHERE code = ? AND status = 'active'")
            .bind(String(body.code || '').trim().toUpperCase())
            .run();
          return json({ ok: true });
        }

        if (pathname === '/api/admin/posts' && method === 'POST') {
          const body = await readJsonBody(request);
          const cleanTitle = String(body.title || '').trim();
          const cleanBody = String(body.body || '').trim();
          if (!cleanTitle || !cleanBody) return json({ error: '标题与正文不能为空' }, 400);
          const paragraphs = cleanBody.split(/\n+/).map((p) => p.trim()).filter(Boolean);
          const cnt = await db.prepare('SELECT COUNT(*) AS cnt FROM posts').first<{ cnt: number }>();
          const postId = `log-${Date.now().toString(36)}`;
          const now = new Date().toISOString();
          const newPost = {
            id: postId,
            number: `LOG #${Number(cnt?.cnt || 0) + 12}`,
            title: cleanTitle,
            date: now.slice(0, 10),
            readTime: `${Math.max(2, Math.ceil(cleanBody.length / 260))} 分钟`,
            minTier: ['free', 'lightkeeper', 'companion', 'coproducer'].includes(body.minTier) ? body.minTier : 'free',
            tags: Array.isArray(body.tags) && body.tags.length ? body.tags : ['工作室动态'],
            excerpt: String(body.excerpt || '').trim() || paragraphs[0].slice(0, 96),
            content: paragraphs,
          };
          await db
            .prepare('INSERT INTO posts (id, sort_order, data_json, likes, created_at) VALUES (?, ?, ?, 1, ?)')
            .bind(postId, -Math.floor(Date.now() / 1000), JSON.stringify(newPost), now)
            .run();
          const token = getToken(request);
          const user = await getCurrentUser(db, request);
          return json({ ok: true, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
        }

        if (pathname === '/api/admin/works' && method === 'POST') {
          const body = await readJsonBody(request);
          const cleanTitle = String(body.title || '').trim();
          const cleanSummary = String(body.summary || '').trim();
          if (!cleanTitle || !cleanSummary) return json({ error: '标题与简介不能为空' }, 400);
          const site = await getSetting<any>(db, 'site');
          const cnt = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM works').first<{ cnt: number }>())?.cnt || 0);
          const code = `SERIES-${String(cnt + 1).padStart(2, '0')}`;
          const id = `${code.toLowerCase()}-${Date.now().toString(36)}`;
          const now = new Date().toISOString();
          const volumeId = String(body.volumeId || now.slice(0, 7)).trim().toLowerCase();
          const accessMode = ['free-pilot', 'monthly-window', 'early-vault', 'archive-pack'].includes(body.accessMode)
            ? body.accessMode
            : 'monthly-window';
          const volumeLabel =
            String(body.volumeLabel || '').trim() ||
            (accessMode === 'archive-pack'
              ? `${volumeId} 往期月卷`
              : accessMode === 'early-vault'
                ? `${volumeId} 超前存稿卷`
                : `${volumeId} 当月热更卷`);
          const archivePriceCny = Number(body.archivePriceCny || 49);
          const memberArchivePriceCny = Number(body.memberArchivePriceCny || 25);
          const work = {
            id,
            code,
            title: cleanTitle,
            enTitle: String(body.enTitle || '').trim() || 'New Vertical Series',
            series: body.series || 'possession',
            seriesLabel: volumeLabel,
            category: body.category || 'film',
            categoryLabel: '9:16 竖屏连载',
            year: volumeId.slice(0, 4) || String(new Date().getFullYear()),
            duration: String(body.duration || '4 集完整版').trim(),
            aspectRatio: String(body.aspectRatio || '9:16 竖屏').trim(),
            minTier: ['free', 'lightkeeper', 'companion', 'coproducer'].includes(body.minTier) ? body.minTier : 'lightkeeper',
            volumeId,
            volumeLabel,
            accessMode,
            archivePriceCny,
            memberArchivePriceCny,
            cover: body.cover || './images/work-echoes.jpg',
            summary: cleanSummary,
            directorNote: String(body.directorNote || '').trim() || cleanSummary,
            specs: ['9:16 竖屏', 'AI-Native'],
            credits: [`制作：${site.creatorName}`, '100% 虚构原创 · SFW'],
            highlights: ['通过创作者工作台新发布至 Cloudflare 剧场。'],
            streams: { cnDirect: 'Cloudflare 亚太直连高速流', globalCdn: 'Global CDN Edge' },
            patronBonus: { note: '会员已解锁纯净高清归档。', downloads: [] },
          };
          await db
            .prepare('INSERT INTO works (id, sort_order, data_json, created_at) VALUES (?, ?, ?, ?)')
            .bind(id, -Math.floor(Date.now() / 1000), JSON.stringify(work), now)
            .run();
          const token = getToken(request);
          const user = await getCurrentUser(db, request);
          return json({ ok: true, bootstrap: await buildBootstrapPayload(db, user, token, maxDevices, adminPinRequired) });
        }
      }

      return json({ error: `未知接口：${method} ${pathname}` }, 404);
    } catch (err) {
      console.error('[worker] error:', err);
      return json({ error: err instanceof Error ? err.message : '服务器内部错误' }, 500);
    }
  },
};
