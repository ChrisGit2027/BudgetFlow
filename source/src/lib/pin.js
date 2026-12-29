// PIN lock. The PIN is never stored, only a salted hash. It is a screen lock for the app on this phone.
const KEY = 'bf3-pin';
const FAILS = 'bf3-pin-fails';
const enc = new TextEncoder();
const hex = (buf) => Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');

async function hash(pin, saltHex) {
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256));
}

export const hasPin = () => !!localStorage.getItem(KEY);

export async function setPin(pin) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem(KEY, JSON.stringify({ salt, h: await hash(pin, salt) }));
  localStorage.removeItem(FAILS);
}

export function clearPin() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(FAILS);
}

// Returns { ok, wait } - wait is seconds to wait after too many wrong tries.
export async function checkPin(pin) {
  const f = JSON.parse(localStorage.getItem(FAILS) || '{"n":0,"until":0}');
  const now = Date.now();
  if (f.until > now) return { ok: false, wait: Math.ceil((f.until - now) / 1000) };
  const rec = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (!rec) return { ok: true };
  if ((await hash(pin, rec.salt)) === rec.h) {
    localStorage.removeItem(FAILS);
    return { ok: true };
  }
  const n = f.n + 1;
  const wait = n >= 5 ? Math.min(30 * 2 ** (n - 5), 900) : 0;
  localStorage.setItem(FAILS, JSON.stringify({ n, until: wait ? now + wait * 1000 : 0 }));
  return { ok: false, wait, left: Math.max(0, 5 - n) };
}
