// Cloudflare: sirve la webapp y su servidor. Todo el estado vive en un solo
// Durable Object, que además se despierta solo a la hora de cada aviso.
import { DurableObject } from 'cloudflare:workers';
import { createHandler } from '../core.js';
import site from './site.gen/index.js';
import { newKeys, webPush } from './webpush.js';

const BATCH = 20; // cada tanda manda como mucho 40 avisos

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== '/api') return carried(url) ?? file(url.pathname, req);
    const hub = env.HUB.get(env.HUB.idFromName('hub'));
    if (req.method === 'GET') return json({ key: await hub.key() });
    if (req.method !== 'POST') return json({ error: 'datos' }, 405);
    const text = await req.text();
    let body = null;
    if (text.length < 8000) try { body = JSON.parse(text); } catch {}
    const [status, out] = await hub.call(body, req.headers.get('CF-Connecting-IP') ?? 'x', url.origin);
    return json(out, status);
  },
};
/**
 * iPhone: el ícono de inicio abre la dirección que diga el manifiesto, así que
 * con `?c=` se entrega uno que ya lleva las respuestas de la configuración.
 */
function carried(url) {
  const c = url.searchParams.get('c');
  if (!c || !/^[a-z0-9.-]{1,60}$/.test(c)) return null;
  const f = { '/': '/index.html', '/manifest.webmanifest': '/manifest.webmanifest' }[url.pathname];
  if (!f) return null;
  const text = new TextDecoder().decode(site[f].body);
  const out = f === '/index.html' ? text.replace('/manifest.webmanifest', `/manifest.webmanifest?c=${c}`) : text.replace('"start_url": "/"', `"start_url": "/?c=${c}"`);
  return new Response(out, { headers: { 'Content-Type': site[f].type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } });
}

function file(path, req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  const f = Object.hasOwn(site, path) ? site[path] : /\.\w+$/.test(path) ? null : site['/index.html'];
  if (!f) return new Response('No existe', { status: 404 });
  const headers = { 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': f.fixed ? 'public, max-age=31536000, immutable' : 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  if (req.headers.get('If-None-Match')?.includes(f.etag)) return new Response(null, { status: 304, headers });
  return new Response(req.method === 'HEAD' ? null : f.body, { headers });
}
const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, until INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS nag (id TEXT PRIMARY KEY, at INTEGER NOT NULL)');
    this.handle = createHandler({ store: this.store(), push: (to, msg) => this.push(to, msg), wake: (id, at) => this.wake(id, at) });
  }

  store() {
    const get = (k) => this.sql.exec('SELECT v FROM kv WHERE k = ? AND until > ?', k, Date.now()).toArray()[0]?.v ?? null;
    const put = (k, v, ttl) => this.sql.exec('INSERT OR REPLACE INTO kv VALUES (?, ?, ?)', k, v, Date.now() + ttl * 1000);
    const del = (k) => this.sql.exec('DELETE FROM kv WHERE k = ?', k);
    return {
      get: async (k) => get(k),
      getdel: async (k) => { const v = get(k); del(k); return v; },
      del: async (...ks) => ks.forEach(del),
      set: async (k, v, { ttl, nx, xx }) => {
        const has = get(k) !== null;
        if ((nx && has) || (xx && !has)) return false;
        put(k, v, ttl);
        return true;
      },
      incr: async (k, ttl) => {
        const n = Number(get(k) ?? 0) + 1;
        if (n === 1) put(k, '1', ttl);
        else this.sql.exec('UPDATE kv SET v = ? WHERE k = ?', String(n), k); // la ventana no se alarga
        return n;
      },
    };
  }

  /** Llave pública para suscribirse. El par se crea la primera vez y no sale de aquí. */
  async key() { return (await this.keys()).pub; }
  async keys() {
    return this.ctx.blockConcurrencyWhile(async () => {
      let k = await this.ctx.storage.get('vapid');
      if (!k) await this.ctx.storage.put('vapid', (k = await newKeys()));
      return k;
    });
  }

  async call(body, ip, origin) {
    if (this.origin !== origin) { this.origin = origin; await this.ctx.storage.put('origin', origin); }
    return this.handle(body, ip);
  }

  async push(to, msg) {
    if (!to) return;
    if (to.startsWith('{')) {
      this.origin ??= await this.ctx.storage.get('origin');
      return webPush(JSON.parse(to), { title: msg.title, body: msg.body }, { keys: await this.keys(), contact: this.origin, testHost: this.env.TEST_PUSH_HOST });
    }
    // App instalada: servicio de Expo. El segundo mensaje, invisible, la despierta para apagar sus recordatorios.
    const msgs = [{ to, title: msg.title, body: msg.body, sound: 'default', priority: 'high', channelId: 'pareja' }];
    if (msg.wake) msgs.push({ to, data: { pareja: 'sync' }, _contentAvailable: true, priority: 'high' });
    const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msgs) });
    if (!r.ok) throw new Error(`expo ${r.status}`);
  }

  async wake(id, at) {
    if (at) this.sql.exec('INSERT OR REPLACE INTO nag VALUES (?, ?)', id, at);
    else this.sql.exec('DELETE FROM nag WHERE id = ?', id);
    await this.arm();
  }

  async arm() {
    const at = this.sql.exec('SELECT MIN(at) AS at FROM nag').one().at;
    if (at) await this.ctx.storage.setAlarm(at);
    else await this.ctx.storage.deleteAlarm();
  }

  async alarm() {
    const now = Date.now();
    const due = this.sql.exec('SELECT id, at FROM nag WHERE at <= ? ORDER BY at LIMIT ?', now, BATCH).toArray();
    await Promise.all(due.map(async ({ id, at }) => {
      try { await this.handle.tick(id, at); } catch (e) {
        console.error(e);
        this.sql.exec('UPDATE nag SET at = ? WHERE id = ? AND at = ?', Date.now() + 60000, id, at);
      }
    }));
    this.sql.exec('DELETE FROM kv WHERE until <= ?', now);
    await this.arm();
  }
}
