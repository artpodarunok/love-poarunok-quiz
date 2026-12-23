import { timingSafeEqual, createHash } from 'node:crypto';

export const MAX_BODY_BYTES = 8192;
const enums = {
  product: ['photo_canvas', 'paint_by_numbers', 'help_choose'],
  occasion: ['partner', 'family', 'friends', 'pet', 'self'],
  priority: ['quality', 'price', 'deadline', 'photo'],
  contactMethod: ['viber', 'telegram', 'phone'],
};
const fields = new Set([...Object.keys(enums), 'name', 'phone', 'consent', 'requestId']);

export class RequestError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
const invalid = () => { throw new RequestError(400, 'invalid_input'); };

export function normalizeUaPhone(value) {
  if (typeof value !== 'string' || value.length > 40 || !/^\+?[\d ()-]+$/.test(value)) invalid();
  const compact = value.replace(/[ ()-]/g, '');
  let number;
  if (/^\+380[1-9]\d{8}$/.test(compact)) number = compact;
  else if (/^380[1-9]\d{8}$/.test(compact)) number = '+' + compact;
  else if (/^0[1-9]\d{8}$/.test(compact)) number = '+38' + compact;
  else invalid();
  return number;
}

export function validateLead(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).length !== fields.size
      || Object.keys(value).some(key => !fields.has(key))) invalid();
  for (const [key, allowed] of Object.entries(enums)) if (!allowed.includes(value[key])) invalid();
  if (typeof value.name !== 'string') invalid();
  const name = value.name.normalize('NFC').trim();
  if ([...name].length < 2 || [...name].length > 80 || !/\p{L}/u.test(name)
      || !/^[\p{L}\p{M} .’'ʼ\u2010\u2011-]+$/u.test(name)) invalid();
  if (value.consent !== true) invalid();
  if (typeof value.requestId !== 'string'
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.requestId)) invalid();
  return { product: value.product, occasion: value.occasion, priority: value.priority,
    name, phone: normalizeUaPhone(value.phone), contactMethod: value.contactMethod,
    consent: true, requestId: value.requestId.toLowerCase() };
}

function checkBytes(raw) {
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) throw new RequestError(413, 'body_too_large');
}
export async function parseJson(req) {
  const ct = req.headers?.['content-type'];
  if (typeof ct !== 'string' || !/^application\/json(?:\s*;|\s*$)/i.test(ct)) {
    throw new RequestError(415, 'unsupported_media_type');
  }
  const length = req.headers?.['content-length'];
  if (length !== undefined) {
    if (typeof length !== 'string' || !/^\d+$/.test(length)) invalid();
    if (Number(length) > MAX_BODY_BYTES) throw new RequestError(413, 'body_too_large');
  }
  if (req.body !== undefined) {
    if (Buffer.isBuffer(req.body) || typeof req.body === 'string') {
      const raw = req.body.toString(); checkBytes(raw);
      try { return JSON.parse(raw); } catch { invalid(); }
    }
    let raw;
    try { raw = JSON.stringify(req.body); } catch { invalid(); }
    if (typeof raw !== 'string') invalid();
    checkBytes(raw);
    return req.body;
  }
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += b.length;
    if (size > MAX_BODY_BYTES) throw new RequestError(413, 'body_too_large');
    chunks.push(b);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { invalid(); }
}

export function isAdminAuthorized(header, token) {
  if (typeof token !== 'string' || Buffer.byteLength(token, 'utf8') < 32
      || !/^\S+$/.test(token) || typeof header !== 'string'
      || !/^Bearer \S+$/.test(header)) return false;
  const digest = String => createHash('sha256').update(String, 'utf8').digest();
  return timingSafeEqual(digest(header.slice(7)), digest(token));
}

export function jsonResponse(res, status, body) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.statusCode = status;
  res.end(JSON.stringify(body));
}

export function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed);
  jsonResponse(res, 405, { ok: false, error: 'method_not_allowed' });
}
