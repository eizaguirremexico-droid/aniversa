// Avisos a navegadores (Web Push): cifrado RFC 8291 y firma VAPID, sin dependencias.
const enc = new TextEncoder();
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hkdf = async (salt, ikm, info, len) => {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
};
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', namedCurve: 'P-256' };

/** Solo se escribe a los servicios de avisos de los navegadores, nunca a una dirección cualquiera. */
const HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

export async function newKeys() {
  const k = await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify']);
  return { pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) };
}

export async function encrypt({ p256dh, auth }, text) {
  const ua = unb64(p256dh);
  const mine = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirs = await crypto.subtle.importKey('raw', ua, EC, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256));
  const ikm = await hkdf(unb64(auth), shared, join(enc.encode('WebPush: info\0'), ua, pub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}

async function vapid(keys, origin, sub) {
  const part = (o) => b64(enc.encode(JSON.stringify(o)));
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub })}`;
  const k = await crypto.subtle.importKey('jwk', keys.jwk, SIGN, false, ['sign']);
  return `vapid t=${head}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(head)))}, k=${keys.pub}`;
}

export async function webPush(sub, msg, { keys, contact, testHost }) {
  const url = new URL(sub.endpoint);
  if (!(url.protocol === 'https:' && HOSTS.test(url.hostname)) && url.host !== testHost) throw Object.assign(new Error('destino'), { gone: true });
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: await vapid(keys, url.origin, contact), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(msg.ttl ?? 600), Urgency: 'high' },
    body: await encrypt(sub.keys, JSON.stringify({ title: msg.title, body: msg.body, seen: msg.seen })),
  });
  if (r.ok) return;
  console.error('aviso', url.hostname, r.status, (await r.text()).slice(0, 200));
  throw Object.assign(new Error(`aviso ${r.status}`), { gone: r.status === 404 || r.status === 410 });
}
