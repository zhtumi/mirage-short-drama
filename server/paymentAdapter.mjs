/**
 * Lightweight Zero-Company Global Payment Adapter
 * (Alipay + WeChat Pay + Global Cards — NO mainland China or overseas company required)
 *
 * - Paddle (MoR, personal individual OK: Alipay mobile/desktop + Desktop WeChat Pay + Cards)
 * - Unifans (Personal creator platform: Mobile/Desktop WeChat Pay & Alipay + Cards)
 * - Lemon Squeezy (MoR backup: Alipay + Apple Pay + Cards)
 * - 12-char Redeem Codes (100% gateway-independent fallback)
 */

import crypto from 'node:crypto';

export function buildHostedCheckoutUrl({ channel, tier, billingCycle, email, userId }) {
  const base = String(channel.checkoutBaseUrl || '').trim();
  if (!base) return null;

  try {
    const url = new URL(base);
    if (channel.id === 'paddle') {
      if (email) url.searchParams.set('customer_email', email);
      if (userId) url.searchParams.set('custom_user_id', userId);
      url.searchParams.set('tier_id', tier.id);
      url.searchParams.set('cycle', billingCycle);
    } else if (channel.id === 'lemonsqueezy') {
      if (email) url.searchParams.set('checkout[email]', email);
      if (userId) url.searchParams.set('checkout[custom][user_id]', userId);
      url.searchParams.set('checkout[custom][tier_id]', tier.id);
      url.searchParams.set('checkout[custom][cycle]', billingCycle);
    } else {
      if (email) url.searchParams.set('ref_email', email);
      url.searchParams.set('tier', tier.id);
      url.searchParams.set('cycle', billingCycle);
    }
    return url.toString();
  } catch {
    return base;
  }
}

/**
 * Paddle Billing Webhook Signature Verification (`Paddle-Signature: ts=...;h1=...`)
 * Official docs: signed payload is `${ts}:${rawBody}` using HMAC-SHA256.
 */
export function verifyPaddleSignature(rawBody, signatureHeader) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret) return { ok: false, reason: 'PADDLE_WEBHOOK_SECRET 未配置' };
  if (!signatureHeader) return { ok: false, reason: '缺少 Paddle-Signature 请求头' };

  const parts = Object.fromEntries(
    String(signatureHeader)
      .split(';')
      .map((kv) => kv.split('=')),
  );
  if (!parts.ts || !parts.h1) {
    return { ok: false, reason: 'Paddle-Signature 格式无效' };
  }

  const signedPayload = `${parts.ts}:${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(parts.h1).trim(), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'Paddle Webhook 签名校验失败' };
  }
  return { ok: true };
}

export function verifyLemonSqueezySignature(rawBody, signatureHeader) {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  if (!secret) return { ok: false, reason: 'LEMONSQUEEZY_WEBHOOK_SECRET 未配置' };
  if (!signatureHeader) return { ok: false, reason: '缺少 X-Signature 请求头' };

  const hmac = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(hmac, 'utf8');
  const b = Buffer.from(String(signatureHeader).trim(), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'Lemon Squeezy Webhook 签名校验失败' };
  }
  return { ok: true };
}

export function verifyUnifansSecret(providedSecret) {
  const secret = process.env.UNIFANS_WEBHOOK_SECRET;
  if (!secret) return { ok: false, reason: 'UNIFANS_WEBHOOK_SECRET 未配置' };
  if (!providedSecret || providedSecret !== secret) {
    return { ok: false, reason: 'Unifans Webhook 密钥不匹配' };
  }
  return { ok: true };
}

export function mapAmountToTier(tiers, amountCny) {
  const amt = Number(amountCny || 0);
  const sorted = [...tiers].sort((a, b) => b.monthlyPrice - a.monthlyPrice);
  for (const t of sorted) {
    if (amt >= t.monthlyPrice) return t;
  }
  return tiers[0];
}
