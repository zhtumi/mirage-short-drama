import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createSeedData, TIER_ORDER } from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = process.env.SQLITE_PATH || path.join(DATA_DIR, 'mirage.sqlite');
export const MAX_DEVICES_PER_USER = Number(process.env.MAX_DEVICES_PER_USER || 2);

let dbInstance = null;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 32);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function formatMemberNo(seq) {
  return `#${String(seq).padStart(4, '0')}`;
}

export function resolveEffectiveTier(user) {
  if (!user || !user.tier || user.tier === 'free') return 'free';
  if (user.expires_at) {
    const exp = Date.parse(user.expires_at);
    if (Number.isFinite(exp) && exp < Date.now()) {
      return 'free';
    }
  }
  return user.tier;
}

export function hasAccess(userTier, minTier) {
  return (TIER_ORDER[userTier || 'free'] ?? 0) >= (TIER_ORDER[minTier || 'free'] ?? 0);
}

export function getDb() {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS kv_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'free',
      billing_cycle TEXT NOT NULL DEFAULT 'monthly',
      member_no TEXT UNIQUE,
      expires_at TEXT,
      joined_at TEXT NOT NULL,
      patron_message TEXT NOT NULL DEFAULT '',
      tickets INTEGER NOT NULL DEFAULT 0,
      role TEXT NOT NULL DEFAULT 'member',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      device_label TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id, created_at);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      external_id TEXT UNIQUE,
      user_id TEXT,
      email TEXT NOT NULL DEFAULT '',
      provider TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      tier_id TEXT NOT NULL,
      billing_cycle TEXT NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 30,
      amount_cny REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'CNY',
      status TEXT NOT NULL DEFAULT 'confirmed',
      label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS redeem_codes (
      code TEXT PRIMARY KEY,
      grant_type TEXT NOT NULL DEFAULT 'membership',
      tier_id TEXT NOT NULL,
      volume_id TEXT,
      volume_label TEXT,
      ticket_count INTEGER NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      redeemed_by_user_id TEXT,
      redeemed_by_email TEXT,
      redeemed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_volumes (
      user_id TEXT NOT NULL,
      volume_id TEXT NOT NULL,
      volume_label TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'redeem-card',
      code TEXT,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (user_id, volume_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS works (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_products (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL,
      likes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS post_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      author TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'free',
      member_no TEXT,
      date TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS poll_votes (
      poll_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      option_id TEXT NOT NULL,
      voted_at TEXT NOT NULL,
      PRIMARY KEY (poll_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS patrons (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      member_no TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tier TEXT NOT NULL,
      months INTEGER NOT NULL DEFAULT 1,
      since TEXT NOT NULL,
      message TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coffees (
      id TEXT PRIMARY KEY,
      order_id TEXT UNIQUE,
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'CNY',
      provider TEXT NOT NULL DEFAULT 'demo',
      date TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  dbInstance = db;
  seedIfEmpty(db);
  return db;
}

export function getSetting(db, key) {
  const row = db.prepare('SELECT value_json FROM kv_settings WHERE key = ?').get(key);
  return row ? JSON.parse(row.value_json) : null;
}

export function setSetting(db, key, value) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO kv_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
  ).run(key, JSON.stringify(value), now);
}

function seedIfEmpty(db) {
  const existing = getSetting(db, 'site');
  if (existing) return;

  const seed = createSeedData();
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    setSetting(db, 'site', seed.site);
    setSetting(db, 'paymentConfig', seed.paymentConfig);
    setSetting(db, 'tiers', seed.tiers);
    setSetting(db, 'poll', seed.poll);
    setSetting(db, 'nextMemberSeq', 683);

    // Seed demo member account (password: mirage2026)
    const demoExpires = new Date(Date.now() + 28 * 86400 * 1000).toISOString();
    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      'u-demo-companion',
      'linche@example.com',
      '林澈',
      hashPassword('mirage2026'),
      'companion',
      'monthly',
      '#0024',
      demoExpires,
      '2026-04-12',
      '《移形车站》镜子倒影慢半拍那个镜头直接封神，期待 EP.02 双线反转！',
      'member',
      now,
    );

    db.prepare(
      `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      'ORD-20261201-01',
      'EXT-DEMO-1001',
      'u-demo-companion',
      'linche@example.com',
      'unifans',
      '微信支付',
      'companion',
      'monthly',
      30,
      48,
      'CNY',
      'confirmed',
      '同行者 · 月度赞助（微信支付 / Unifans）',
      '2026-12-01T08:30:00.000Z',
    );

    // Seed works
    seed.works.forEach((w, idx) => {
      db.prepare(
        `INSERT INTO works (id, sort_order, data_json, created_at) VALUES (?, ?, ?, ?)`,
      ).run(w.id, idx, JSON.stringify(w), now);
    });

    // Seed AI products
    seed.aiProducts.forEach((p, idx) => {
      db.prepare(
        `INSERT INTO ai_products (id, sort_order, data_json, created_at) VALUES (?, ?, ?, ?)`,
      ).run(p.id, idx, JSON.stringify(p), now);
    });

    // Seed posts & comments
    seed.posts.forEach((p, idx) => {
      const { comments = [], likes = 0, ...rest } = p;
      db.prepare(
        `INSERT INTO posts (id, sort_order, data_json, likes, created_at) VALUES (?, ?, ?, ?, ?)`,
      ).run(p.id, idx, JSON.stringify(rest), likes, now);

      for (const c of comments) {
        db.prepare(
          `INSERT INTO post_comments (id, post_id, author, tier, member_no, date, text, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(c.id, p.id, c.author, c.tier, c.member_no || c.memberNo || null, c.date, c.text, now);
      }
    });

    // Seed patrons wall
    for (const pt of seed.patrons) {
      db.prepare(
        `INSERT INTO patrons (id, user_id, member_no, name, tier, months, since, message, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        pt.id,
        pt.memberNo === '#0024' ? 'u-demo-companion' : null,
        pt.memberNo,
        pt.name,
        pt.tier,
        pt.months,
        pt.since,
        pt.message,
        now,
      );
    }

    // Seed coffees
    for (const cf of seed.coffees) {
      db.prepare(
        `INSERT INTO coffees (id, order_id, name, amount, currency, provider, date, message, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(cf.id, `SEED-${cf.id}`, cf.name, cf.amount, cf.currency, cf.provider, cf.date, cf.message, now);
    }

    // Seed demo redeem codes
    for (const rc of seed.redeemCodes) {
      db.prepare(
        `INSERT INTO redeem_codes (code, tier_id, duration_days, note, status, created_at)
         VALUES (?, ?, ?, ?, 'active', ?)`,
      ).run(rc.code, rc.tierId, rc.durationDays, rc.note, now);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createSessionWithDeviceLimit(db, userId, userAgent = '') {
  const token = crypto.randomBytes(24).toString('hex');
  const now = new Date().toISOString();
  const deviceLabel = parseDeviceLabel(userAgent);

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `INSERT INTO sessions (token, user_id, device_label, user_agent, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(token, userId, deviceLabel, String(userAgent).slice(0, 220), now, now);

    // Enforce anti-sharing concurrent device cap (evict oldest sessions beyond MAX_DEVICES_PER_USER)
    const active = db
      .prepare('SELECT token FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC, created_at DESC')
      .all(userId);
    let evicted = 0;
    if (active.length > MAX_DEVICES_PER_USER) {
      const toRemove = active.slice(MAX_DEVICES_PER_USER);
      const delStmt = db.prepare('DELETE FROM sessions WHERE token = ?');
      for (const row of toRemove) {
        delStmt.run(row.token);
        evicted += 1;
      }
    }
    db.exec('COMMIT');
    return { token, deviceLabel, evicted };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function parseDeviceLabel(ua) {
  const s = String(ua || '');
  const os = /Windows/i.test(s)
    ? 'Windows'
    : /Macintosh|Mac OS/i.test(s)
      ? 'macOS'
      : /iPhone|iPad/i.test(s)
        ? 'iOS'
        : /Android/i.test(s)
          ? 'Android'
          : /Linux/i.test(s)
            ? 'Linux'
            : 'Web';
  const browser = /Edg\//i.test(s)
    ? 'Edge'
    : /Chrome\//i.test(s)
      ? 'Chrome'
      : /Safari\//i.test(s)
        ? 'Safari'
        : /Firefox\//i.test(s)
          ? 'Firefox'
          : 'Browser';
  return `${os} · ${browser}`;
}

export function grantMembershipTx(
  db,
  {
    userId,
    email,
    name,
    tierId,
    billingCycle = 'monthly',
    durationDays = 30,
    amountCny = 0,
    currency = 'CNY',
    provider = 'demo',
    paymentMethod = '演示通道',
    externalId,
    label,
    message = '',
  },
) {
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    // Idempotency check by externalId
    if (externalId) {
      const existingOrder = db
        .prepare('SELECT id, user_id, amount_cny, tier_id, created_at FROM orders WHERE external_id = ?')
        .get(externalId);
      if (existingOrder) {
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(existingOrder.user_id);
        db.exec('COMMIT');
        return {
          idempotent: true,
          orderId: existingOrder.id,
          amountCny: existingOrder.amount_cny,
          user,
        };
      }
    }

    let user = userId
      ? db.prepare('SELECT * FROM users WHERE id = ?').get(userId)
      : null;

    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!user && cleanEmail) {
      user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    }

    if (!user) {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('缺少有效的会员邮箱，无法签发通行证');
      }
      const newId = `u-${crypto.randomBytes(5).toString('hex')}`;
      const cleanName = String(name || '').trim() || cleanEmail.split('@')[0];
      db.prepare(
        `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
         VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 'member', ?)`,
      ).run(newId, cleanEmail, cleanName, hashPassword(crypto.randomBytes(12).toString('hex')), now.slice(0, 10), now);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(newId);
    }

    const updatedName = String(name || '').trim() || user.name;
    let memberNo = user.member_no;
    if (!memberNo) {
      const seq = Number(getSetting(db, 'nextMemberSeq') || 683);
      memberNo = formatMemberNo(seq);
      setSetting(db, 'nextMemberSeq', seq + 1);
    }

    // Stack expiration date if active same-or-higher tier, otherwise start from now
    const currentExpMs = user.expires_at ? Date.parse(user.expires_at) : 0;
    const baseMs = Number.isFinite(currentExpMs) && currentExpMs > Date.now() ? currentExpMs : Date.now();
    const nextExpiresAt = new Date(baseMs + Number(durationDays || 30) * 86400 * 1000).toISOString();

    // Keep higher tier if renewing unless explicitly switching
    const nextMessage = String(message || '').trim() || user.patron_message || '';

    db.prepare(
      `UPDATE users
       SET name = ?, tier = ?, billing_cycle = ?, member_no = ?, expires_at = ?, patron_message = ?
       WHERE id = ?`,
    ).run(updatedName, tierId, billingCycle, memberNo, nextExpiresAt, nextMessage, user.id);

    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    db.prepare(
      `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`,
    ).run(
      orderId,
      externalId || orderId,
      user.id,
      user.email,
      provider,
      paymentMethod,
      tierId,
      billingCycle,
      Number(durationDays || 30),
      Number(amountCny || 0),
      currency,
      label || `${tierId} · ${billingCycle}`,
      now,
    );

    // Sync Patron Wall
    const existingWall = db.prepare('SELECT * FROM patrons WHERE member_no = ?').get(memberNo);
    const defaultWallMsg =
      nextMessage ||
      existingWall?.message ||
      '很高兴加入境象剧场同行者行列，期待下一部原创悬疑短片与 AI 实验产品！';

    if (existingWall) {
      db.prepare(
        `UPDATE patrons SET name = ?, tier = ?, months = months + 1, message = ?, updated_at = ? WHERE member_no = ?`,
      ).run(updatedName, tierId, defaultWallMsg, now, memberNo);
    } else {
      db.prepare(
        `INSERT INTO patrons (id, user_id, member_no, name, tier, months, since, message, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      ).run(
        `p-${crypto.randomBytes(4).toString('hex')}`,
        user.id,
        memberNo,
        updatedName,
        tierId,
        now.slice(0, 7),
        defaultWallMsg,
        now,
      );
    }

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    db.exec('COMMIT');

    return {
      idempotent: false,
      orderId,
      amountCny: Number(amountCny || 0),
      expiresAt: nextExpiresAt,
      user: updatedUser,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function generateRedeemCodesTx(
  db,
  { grantType = 'membership', tierId = 'companion', volumeId = null, volumeLabel = null, ticketCount = 4, durationDays = 30, count = 5, note = '' },
) {
  const safeCount = Math.min(50, Math.max(1, Number(count) || 1));
  const now = new Date().toISOString();
  const created = [];

  db.exec('BEGIN IMMEDIATE');
  try {
    if (grantType === 'tickets') {
      const tc = Math.min(50, Math.max(1, Number(ticketCount) || 4));
      const stmt = db.prepare(
        `INSERT INTO redeem_codes (code, grant_type, tier_id, volume_id, volume_label, ticket_count, duration_days, note, status, created_at)
         VALUES (?, 'tickets', 'tickets', NULL, NULL, ?, 0, ?, 'active', ?)`,
      );
      for (let i = 0; i < safeCount; i++) {
        const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
        const code = `TKT-${tc}-${rand}`;
        const cleanNote = String(note || '').trim() || `随心放映次卡 · ${tc} 张通用券`;
        stmt.run(code, tc, cleanNote, now);
        created.push({
          code,
          grantType: 'tickets',
          tierId: 'tickets',
          volumeId: null,
          volumeLabel: null,
          ticketCount: tc,
          durationDays: 0,
          note: cleanNote,
          status: 'active',
          createdAt: now,
        });
      }
    } else if (grantType === 'volume') {
      const cleanVol = String(volumeId || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
      if (!cleanVol) throw new Error('请填写月份/卷册编号');
      const vLabel = String(volumeLabel || '').trim() || `${cleanVol} 月度作品卷`;
      const tag = cleanVol.replace(/^20/, '').replace(/-/g, '').toUpperCase().slice(0, 6) || 'VOL';
      const stmt = db.prepare(
        `INSERT INTO redeem_codes (code, grant_type, tier_id, volume_id, volume_label, duration_days, note, status, created_at)
         VALUES (?, 'volume', 'volume', ?, ?, 0, ?, 'active', ?)`,
      );
      for (let i = 0; i < safeCount; i++) {
        const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
        const code = `VOL-${tag}-${rand}`;
        const cleanNote = String(note || '').trim() || `月度解锁卡 · ${vLabel}`;
        stmt.run(code, cleanVol, vLabel, cleanNote, now);
        created.push({
          code,
          grantType: 'volume',
          tierId: 'volume',
          volumeId: cleanVol,
          volumeLabel: vLabel,
          durationDays: 0,
          note: cleanNote,
          status: 'active',
          createdAt: now,
        });
      }
    } else {
      const safeDays = Math.min(3650, Math.max(1, Number(durationDays) || 30));
      const prefixMap = { lightkeeper: 'LITE', companion: 'COMP', coproducer: 'PROD' };
      const prefix = prefixMap[tierId] || 'PASS';
      const stmt = db.prepare(
        `INSERT INTO redeem_codes (code, grant_type, tier_id, volume_id, volume_label, duration_days, note, status, created_at)
         VALUES (?, 'membership', ?, NULL, NULL, ?, ?, 'active', ?)`,
      );
      for (let i = 0; i < safeCount; i++) {
        const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
        const code = `APP-${prefix}-${rand}`;
        const cleanNote = String(note || '').trim() || `${prefix} ${safeDays}天通行码`;
        stmt.run(code, tierId, safeDays, cleanNote, now);
        created.push({
          code,
          grantType: 'membership',
          tierId,
          volumeId: null,
          volumeLabel: null,
          durationDays: safeDays,
          note: cleanNote,
          status: 'active',
          createdAt: now,
        });
      }
    }
    db.exec('COMMIT');
    return created;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function redeemCodeTx(db, { code, userId, email, name }) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    throw new Error('请输入 12 位通行码或月度解锁卡');
  }

  const row = db.prepare('SELECT * FROM redeem_codes WHERE code = ?').get(cleanCode);
  if (!row) {
    throw new Error('通行码或月度解锁卡不存在，请核对拼写');
  }
  if (row.status !== 'active') {
    throw new Error('该通行码/解锁卡已被兑换或已作废');
  }

  const now = new Date().toISOString();
  if (row.grant_type === 'tickets' || Number(row.ticket_count || 0) > 0) {
    let targetUser = userId ? db.prepare('SELECT * FROM users WHERE id = ?').get(userId) : null;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!targetUser && cleanEmail) {
      targetUser = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    }
    if (!targetUser) {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('请填写绑定邮箱（或先注册登录账号）后再核销');
      }
      const newId = `u-${crypto.randomBytes(5).toString('hex')}`;
      const cleanName = String(name || '').trim() || cleanEmail.split('@')[0];
      db.prepare(
        `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, tickets, role, created_at)
         VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 0, 'member', ?)`,
      ).run(newId, cleanEmail, cleanName, hashPassword(crypto.randomBytes(12).toString('hex')), now.slice(0, 10), now);
      targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(newId);
    }
    const add = Math.max(1, Number(row.ticket_count || 4));
    const orderId = `TKT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET tickets = COALESCE(tickets, 0) + ? WHERE id = ?').run(add, targetUser.id);
    db.prepare(
      `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
       VALUES (?, ?, ?, ?, 'ticket-card', '随心放映次卡', 'tickets', 'permanent', 0, 0, 'CNY', 'confirmed', ?, ?)`,
    ).run(orderId, `REDEEM-${cleanCode}`, targetUser.id, targetUser.email, `充入 ${add} 张永久放映券 (${cleanCode})`, now);
    db.prepare(
      `UPDATE redeem_codes SET status = 'redeemed', redeemed_by_user_id = ?, redeemed_by_email = ?, redeemed_at = ? WHERE code = ?`,
    ).run(targetUser.id, targetUser.email, now, cleanCode);
    const refreshed = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUser.id);
    return {
      orderId,
      code: cleanCode,
      grantType: 'tickets',
      tierId: 'lightkeeper',
      ticketCount: add,
      totalTickets: Number(refreshed.tickets || 0),
      durationDays: 0,
      expiresAt: null,
      user: refreshed,
    };
  }
  if (row.grant_type === 'volume' || row.volume_id) {
    let targetUser = userId ? db.prepare('SELECT * FROM users WHERE id = ?').get(userId) : null;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!targetUser && cleanEmail) {
      targetUser = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    }
    if (!targetUser) {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('请填写绑定邮箱（或先注册登录账号）后再核销');
      }
      const newId = `u-${crypto.randomBytes(5).toString('hex')}`;
      const cleanName = String(name || '').trim() || cleanEmail.split('@')[0];
      db.prepare(
        `INSERT INTO users (id, email, name, password_hash, tier, billing_cycle, member_no, expires_at, joined_at, patron_message, role, created_at)
         VALUES (?, ?, ?, ?, 'free', 'monthly', NULL, NULL, ?, '', 'member', ?)`,
      ).run(newId, cleanEmail, cleanName, hashPassword(crypto.randomBytes(12).toString('hex')), now.slice(0, 10), now);
      targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(newId);
    }
    const volLabel = row.volume_label || `${row.volume_id} 月度作品卷`;
    const orderId = `VOL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    db.prepare(
      `INSERT INTO user_volumes (user_id, volume_id, volume_label, source, code, unlocked_at)
       VALUES (?, ?, ?, 'unlock-card', ?, ?)
       ON CONFLICT(user_id, volume_id) DO UPDATE SET volume_label = excluded.volume_label, unlocked_at = excluded.unlocked_at`,
    ).run(targetUser.id, row.volume_id, volLabel, cleanCode, now);
    db.prepare(
      `INSERT INTO orders (id, external_id, user_id, email, provider, payment_method, tier_id, billing_cycle, duration_days, amount_cny, currency, status, label, created_at)
       VALUES (?, ?, ?, ?, 'unlock-card', '月度解锁卡', 'volume', 'permanent', 0, 0, 'CNY', 'confirmed', ?, ?)`,
    ).run(orderId, `REDEEM-${cleanCode}`, targetUser.id, targetUser.email, `永久解锁 · ${volLabel} (${cleanCode})`, now);
    db.prepare(
      `UPDATE redeem_codes SET status = 'redeemed', redeemed_by_user_id = ?, redeemed_by_email = ?, redeemed_at = ? WHERE code = ?`,
    ).run(targetUser.id, targetUser.email, now, cleanCode);
    return {
      orderId,
      code: cleanCode,
      grantType: 'volume',
      tierId: 'lightkeeper',
      volumeId: row.volume_id,
      volumeLabel: volLabel,
      durationDays: 0,
      expiresAt: null,
      user: targetUser,
    };
  }

  const result = grantMembershipTx(db, {
    userId,
    email,
    name,
    tierId: row.tier_id,
    billingCycle: row.duration_days >= 300 ? 'yearly' : row.duration_days >= 80 ? 'quarterly' : 'monthly',
    durationDays: row.duration_days,
    amountCny: 0,
    currency: 'CNY',
    provider: 'redeem-code',
    paymentMethod: '通行码核销',
    externalId: `REDEEM-${cleanCode}`,
    label: `通行码核销 · ${cleanCode} (${row.duration_days}天)`,
  });

  db.prepare(
    `UPDATE redeem_codes
     SET status = 'redeemed', redeemed_by_user_id = ?, redeemed_by_email = ?, redeemed_at = ?
     WHERE code = ?`,
  ).run(result.user.id, result.user.email, now, cleanCode);

  return {
    ...result,
    code: cleanCode,
    grantType: 'membership',
    durationDays: row.duration_days,
    tierId: row.tier_id,
  };
}
