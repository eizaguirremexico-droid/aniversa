// Servidor de la app: conecta dos teléfonos con un código de un solo uso y, en la
// versión web, manda cada recordatorio (un navegador no puede programarlos solo).
//
// Cualquiera de los dos puede registrar la toma. Guarda lo mínimo: los nombres,
// la hora, el tipo de blíster, qué días toca, cuáles del blíster actual ya se
// tomaron y quién registró. Nunca recibe fotos ni la marca de la pastilla. Es lógica pura: el
// almacén (`store`) y el envío de avisos (`push`) se inyectan, y así corre igual en
// producción, en las pruebas y en la demostración del navegador.
//
// Cada lado escribe solo su documento (`o:` quien toma la pastilla, `p:` su
// pareja), de modo que dos peticiones simultáneas no se pisan.

const DAY = 86400;
const LINK_TTL = 90 * DAY; // sin usarse 90 días, la conexión se borra sola
const CODE_TTL = DAY;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin O/0 ni I/1/L
const DATE = /^\d{4}-\d{2}-\d{2}$/;

class Fail extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const hash = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const newCode = () => [...random(6)].map((x) => LETTERS[x % LETTERS.length]).join('');

const name = (v) => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
  if (!s) throw new Fail(400, 'nombre');
  return s;
};
/** Dirección para avisos: la de Expo (app instalada) o la suscripción de un navegador, como texto. */
const pushToken = (v) => {
  if (typeof v !== 'string' || v.length > 2000) return null;
  if (/^Expo(nent)?PushToken\[[\w-]{1,100}\]$/.test(v)) return v;
  try {
    const { endpoint, keys } = JSON.parse(v);
    if (![endpoint, keys.p256dh, keys.auth].every((x) => typeof x === 'string')) return null;
    return JSON.stringify({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });
  } catch { return null; }
};
const isWeb = (push) => !!push && push.startsWith('{');
const int = (v, min, max) => {
  if (!Number.isInteger(v) || v < min || v > max) throw new Fail(400, 'datos');
  return v;
};
const PACKS = ['21+7', '24+4', '28', '21'];
/** `old`: lo guardado, para no perder los días tomados si esta vez no vienen. */
const schedule = (v, old) => {
  if (!v || !Array.isArray(v.days) || v.days.length > 60 || !v.days.every((d) => DATE.test(d))) throw new Fail(400, 'datos');
  if (!DATE.test(v.start)) throw new Fail(400, 'datos');
  let strip = {};
  if (v.pack !== undefined) {
    const done = v.done ?? old?.done ?? [];
    if (!PACKS.includes(v.pack) || !DATE.test(v.since) || !Array.isArray(done) || done.length > 28 || !done.every((d) => DATE.test(d))) throw new Fail(400, 'datos');
    strip = { pack: v.pack, since: v.since, done };
  }
  return { ...strip, minute: int(v.minute, 0, 1439), tz: int(v.tz, -900, 900), days: v.days, start: v.start, rows: int(v.rows, 1, 4), ...(v.interval === undefined ? {} : { interval: int(v.interval, 0, 240) }) };
};
const take = (v) => {
  if (!DATE.test(v?.day)) throw new Fail(400, 'datos');
  return { day: v.day, at: int(v.at, 0, Number.MAX_SAFE_INTEGER), verified: v.verified === true };
};

/** Tomas que registró la pareja, menos las que quien toma la pastilla corrigió. */
const valid = (o, p) => (p?.takes ?? []).filter((t) => !(o.denied ?? []).includes(t.at));

/**
 * Próximo aviso después de `after`: a la hora y luego cada `interval` minutos
 * hasta medianoche, solo los días de toma que nadie ha registrado.
 * Sin `interval` (app instalada) o con 0 (aún sin configurar), solo cuenta el de la pareja.
 */
export const nextNag = (o, p, after) => {
  const { days, minute, tz, interval } = o.schedule;
  const step = (interval ?? 0) * 60000;
  if (!step && !isWeb(p?.push)) return null;
  for (const day of days) {
    const start = Date.parse(`${day}T00:00:00Z`) + tz * 60000;
    if (start + 1440 * 60000 <= after || o.taken?.day === day || valid(o, p).some((t) => t.day === day)) continue;
    const due = start + minute * 60000;
    const n = after < due ? 0 : step ? Math.floor((after - due) / step) + 1 : -1;
    const at = due + n * step;
    if (n >= 0 && at < start + 1440 * 60000) return { at, n, day };
  }
  return null;
};

/** `wake(id, cuándo)`: pide que se llame a `tick` a esa hora; `null` lo cancela. */
export function createHandler({ store, push, wake = () => {} }) {
  const read = async (k) => { const v = await store.get(k); return v ? JSON.parse(v) : null; };
  const write = (k, v, opt = {}) => store.set(k, JSON.stringify(v), { ttl: LINK_TTL, ...opt });

  const auth = async (side, b) => {
    if (typeof b.id !== 'string' || !/^[0-9a-f]{32}$/.test(b.id) || typeof b.token !== 'string') throw new Fail(400, 'datos');
    const doc = await read(`${side}:${b.id}`);
    if (!doc || doc.hash !== (await hash(b.token))) throw new Fail(404, 'sin-conexion');
    return doc;
  };

  /** Lo que ve la pareja. Si los dos registraron el mismo día, manda quien la toma. */
  const view = (o, p) => {
    const mine = valid(o, p).at(-1);
    const taken = mine && !(o.taken && o.taken.day >= mine.day) ? { ...mine, by: 'partner' } : o.taken ? { ...o.taken, by: 'owner' } : null;
    // El blíster de la pareja: lo que registró cualquiera de los dos.
    const s = o.schedule;
    const done = s.pack && [...new Set([...s.done, ...valid(o, p).map((t) => t.day), ...(o.taken ? [o.taken.day] : [])])].sort();
    return { name: o.name, ...s, ...(done ? { done } : {}), taken };
  };

  /**
   * Manda un aviso y anota si salió. El navegador que lo muestra lo confirma con
   * `seen`, así se distingue "enviado" de "llegó". La app instalada no confirma.
   */
  const send = async (side, id, to, msg) => {
    if (!isWeb(to)) return push(to, msg);
    const n = hex(random(12));
    const note = { n, at: Date.now(), seen: null, failed: null };
    const save = (x) => store.set(`s:${side}:${id}`, JSON.stringify(x), { ttl: 2 * DAY });
    await store.set(`a:${n}`, `${side}:${id}`, { ttl: DAY });
    await save(note);
    try { await push(to, { ...msg, seen: n }); } catch (e) { await save({ ...note, failed: String(e?.message ?? e) }); throw e; }
  };
  const receipt = async (side, id) => {
    const r = await read(`s:${side}:${id}`);
    return r && { at: r.at, seen: r.seen, failed: r.failed };
  };

  /** Avisa al otro una sola vez por día, lo registre quien lo registre. Si falla, se reintenta. */
  const notifyTaken = async (id, day, side, to, msg) => {
    const once = `t:${id}:${day}`;
    if (!(await store.set(once, '1', { ttl: 3 * DAY, nx: true }))) return;
    try { await send(side, id, to, { ...msg, wake: true, ttl: 3600 }); } catch (e) { if (!e?.gone) await store.del(once); }
  };

  const offer = async (id, doc) => {
    let code;
    do code = newCode(); while (!(await store.set(`c:${code}`, id, { ttl: CODE_TTL, nx: true })));
    await write(`o:${id}`, { ...doc, code });
    return { code, expires: Date.now() + CODE_TTL * 1000 };
  };

  const ops = {
    /** Quien toma la pastilla crea la invitación. */
    async create(b, ip) {
      await limit(`create:${ip}`, 100); // muchos celulares comparten dirección
      // El navegador elige su llave antes de llamar: si se pierde la respuesta,
      // repetir no deja un registro huérfano mandando avisos.
      const own = b.id !== undefined;
      if (own && !(/^[0-9a-f]{32}$/.test(b.id) && /^[0-9a-f]{64}$/.test(b.token))) throw new Fail(400, 'datos');
      const id = own ? b.id : hex(random(16));
      const token = own ? b.token : hex(random(32));
      if (own && (await store.get(`x:${id}`))) throw new Fail(404, 'sin-conexion');
      if (own && (await read(`o:${id}`))) await auth('o', b);
      const doc = { hash: await hash(token), name: b.name == null ? null : name(b.name), push: pushToken(b.push), schedule: schedule(b.schedule), taken: null, code: null };
      await write(`o:${id}`, doc);
      if (!doc.name) return { id, token, code: null, expires: 0 };
      return { id, token, ...(await offer(id, doc)) };
    },

    /** Quien ya está registrado (versión web) pide un código para su pareja. */
    async invite(b, ip) {
      await limit(`create:${ip}`, 100); // muchos celulares comparten dirección
      const o = await auth('o', b);
      if (o.code) await store.del(`c:${o.code}`);
      return offer(b.id, { ...o, name: name(b.name) });
    },

    /** La pareja entra con el código, que se gasta al usarse. */
    async join(b, ip) {
      await limit(`join:${ip}`, 30);
      const who = name(b.name);
      const old = b.quit ? await auth('o', b.quit) : null;
      const code = String(b.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (old && old.code === code) throw new Fail(409, 'propio');
      const id = code.length === 6 ? await store.getdel(`c:${code}`) : null;
      const owner = id && (await read(`o:${id}`));
      if (!owner) throw new Fail(404, 'codigo');
      const token = hex(random(32));
      await write(`p:${id}`, { hash: await hash(token), name: who, push: pushToken(b.push) });
      if (old) {
        // Cambia de rol: su registro anterior y sus recordatorios se borran aquí
        // mismo. La marca evita que una petición atrasada lo vuelva a crear.
        await store.set(`x:${b.quit.id}`, '1', { ttl: DAY });
        await store.del(`o:${b.quit.id}`, `p:${b.quit.id}`, ...(old.code ? [`c:${old.code}`] : []));
        await plan(b.quit.id);
      }
      await send('o', id, owner.push, { title: `${who} ya está contigo`, body: 'Le avisaré a la hora de tu pastilla y cuando la registres.' }).catch(() => {});
      return { id, token, owner: view(owner, null) };
    },

    /**
     * Quien toma la pastilla manda su estado al abrir la app y al registrar.
     * Se puede repetir sin problema: solo avisa una vez por día.
     */
    async sync(b) {
      const o = await auth('o', b);
      let taken = o.taken;
      if (b.taken) taken = take(b.taken);
      const denied = b.deny == null ? (o.denied ?? []) : [...(o.denied ?? []), int(b.deny, 0, Number.MAX_SAFE_INTEGER)].slice(-10);
      const next = { ...o, denied, push: pushToken(b.push) ?? o.push, schedule: schedule(b.schedule, o.schedule), taken };
      await write(`o:${b.id}`, next, { xx: true }); // si ya se cortó, no la revive
      const p = await read(`p:${b.id}`);
      if (p) await write(`p:${b.id}`, p, { xx: true }); // renueva su caducidad
      if (p && b.deny != null) {
        const wrong = (p.takes ?? []).find((t) => t.at === b.deny);
        if (wrong) await store.del(`t:${b.id}:${wrong.day}`);
      }
      if (p && b.taken) await notifyTaken(b.id, taken.day, 'p', p.push, { title: `${o.name} ya se tomó la pastilla`, body: 'Registrada con foto. Hoy ya no hay pendientes.' });
      return { partner: p ? p.name : null, code: next.code ?? null, takes: valid(next, p) };
    },

    /** La pareja consulta cómo va el día. */
    async state(b) {
      const p = await auth('p', b);
      const o = await read(`o:${b.id}`);
      if (!o) throw new Fail(404, 'sin-conexion');
      const token = pushToken(b.push);
      if (token && token !== p.push) await write(`p:${b.id}`, { ...p, push: token }, { xx: true });
      return { owner: view(o, p) };
    },

    /** La pareja registra la toma con su propia foto, revisada en su teléfono. */
    async take(b) {
      const p = await auth('p', b);
      const o = await read(`o:${b.id}`);
      if (!o) throw new Fail(404, 'sin-conexion');
      const t = take(b.taken);
      if (!o.schedule.days.includes(t.day)) throw new Fail(400, 'dia');
      const next = { ...p, takes: [...(p.takes ?? []).filter((x) => x.day !== t.day), t].slice(-30) };
      await write(`p:${b.id}`, next, { xx: true });
      await notifyTaken(b.id, t.day, 'o', o.push, { title: `${p.name} registró tu pastilla`, body: 'Si no fue así, abre la app y corrígelo.' });
      return { owner: view(o, next) };
    },

    /** Cualquiera de los dos corta la conexión y se borra todo. No avisa al otro. */
    async leave(b) {
      const side = b.role === 'owner' ? 'o' : 'p';
      await auth(side, b);
      const o = await read(`o:${b.id}`);
      await store.del(`p:${b.id}`, ...(o?.code ? [`c:${o.code}`] : []));
      // En la versión web el registro también lleva los recordatorios: siguen.
      if (o && o.schedule.interval !== undefined) await write(`o:${b.id}`, { ...o, name: null, code: null });
      else await store.del(`o:${b.id}`);
      return {};
    },

    /** Aviso de prueba para quien lo pide y, si están conectados, también para el otro. */
    async test(b) {
      const mine = b.role === 'partner' ? 'p' : 'o';
      const me = await auth(mine, b);
      const other = await read(`${mine === 'p' ? 'o' : 'p'}:${b.id}`);
      await limit(`test:${mine}:${b.id}`, 15, 60, 'momento'); // cada quien su cuenta: las pruebas de uno no bloquean al otro
      if (!me.push) throw new Fail(409, 'sin-permiso');
      const at = Date.now();
      try { await send(mine, b.id, me.push, { title: '💊 Prueba', body: 'Así se verán tus recordatorios.' }); } catch { throw new Fail(502, 'aviso'); }
      if (!other) return { at, other: null };
      let sent = !!other.push;
      if (sent) await send(mine === 'p' ? 'o' : 'p', b.id, other.push, { title: `💊 Prueba de ${me.name}`, body: 'Están conectados y los avisos te llegan bien.' }).catch(() => { sent = false; });
      return { at, other: { name: other.name, sent } };
    },

    /** Un teléfono confirma que mostró el aviso. La clave viene cifrada dentro del aviso. */
    async seen(b) {
      const k = /^[0-9a-f]{24}$/.test(b.n) ? await store.getdel(`a:${b.n}`) : null;
      const r = k && (await read(`s:${k}`));
      if (r?.n === b.n) await store.set(`s:${k}`, JSON.stringify({ ...r, seen: Date.now() }), { ttl: 2 * DAY });
      return {};
    },

    /** Cómo le fue al último aviso de cada teléfono. */
    async receipt(b) {
      const mine = b.role === 'partner' ? 'p' : 'o';
      await auth(mine, b);
      return { me: await receipt(mine, b.id), other: await receipt(mine === 'p' ? 'o' : 'p', b.id) };
    },
  };

  const limit = async (k, max, ttl = 600, code = 'espera') => {
    if ((await store.incr(`r:${k}`, ttl)) > max) throw new Fail(429, code);
  };

  const plan = async (id, now = Date.now()) => {
    const o = await read(`o:${id}`);
    const next = o && nextNag(o, await read(`p:${id}`), now);
    await wake(id, next ? next.at : null);
  };

  /** Manda el aviso que tocaba en `at` y pide el siguiente. */
  const tick = async (id, at, now = Date.now()) => {
    const o = await read(`o:${id}`);
    const p = await read(`p:${id}`);
    const nag = o && nextNag(o, p, at - 1);
    if (nag && nag.at === at && now - at < 600000) {
      const jobs = [];
      const ttl = Math.max(10, o.schedule.interval ?? 0) * 60; // si el teléfono no tiene señal, espera hasta el siguiente
      if (o.schedule.interval && o.push) jobs.push(['o', o.push, nag.n === 0
        ? { ttl, title: '💊 Hora de tu pastilla', body: 'Tómala y sube la foto del blíster para apagar los recordatorios.' }
        : { ttl, title: '💊 Falta la foto del blíster', body: `Recordatorio ${nag.n + 1}: no voy a parar hasta que subas la foto.` }]);
      if (nag.n === 0 && isWeb(p?.push)) jobs.push(['p', p.push, { ttl: 3600, title: `💊 Hora de la pastilla de ${o.name}`, body: 'Recuérdaselo o toma tú la foto del blíster.' }]);
      await Promise.all(jobs.map(async ([side, to, msg]) => {
        try { await send(side, id, to, msg); } catch (e) {
          // Quitó la app o el permiso: esa dirección ya no existe. Otro fallo se cubre con el siguiente aviso.
          const doc = e?.gone && (await read(`${side}:${id}`));
          if (doc && doc.push === to) await write(`${side}:${id}`, { ...doc, push: null }, { xx: true });
        }
      }));
    }
    await plan(id, Math.max(now, at));
  };

  /** `body`: petición ya leída. Devuelve [estado HTTP, respuesta]. */
  const handle = async (body, ip = 'x') => {
    try {
      const op = body && Object.hasOwn(ops, body.op) ? ops[body.op] : null;
      if (!op) throw new Fail(400, 'datos');
      const out = await op(body, ip);
      if (!['test', 'seen', 'receipt'].includes(body.op)) await plan(out.id ?? body.id);
      return [200, out];
    } catch (e) {
      if (e instanceof Fail) return [e.status, { error: e.code }];
      console.error(e);
      return [500, { error: 'servidor' }];
    }
  };
  return Object.assign(handle, { tick });
}

/** Almacén en memoria, o sobre cualquier objeto tipo localStorage. */
export function memoryStore(raw) {
  const m = new Map();
  const io = raw ?? { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  const get = (k) => {
    const s = io.getItem(`pareja:${k}`);
    if (!s) return null;
    const { v, until } = JSON.parse(s);
    if (until < Date.now()) { io.removeItem(`pareja:${k}`); return null; }
    return v;
  };
  const put = (k, v, ttl) => io.setItem(`pareja:${k}`, JSON.stringify({ v, until: Date.now() + ttl * 1000 }));
  return {
    get: async (k) => get(k),
    getdel: async (k) => { const v = get(k); io.removeItem(`pareja:${k}`); return v; },
    del: async (...ks) => ks.forEach((k) => io.removeItem(`pareja:${k}`)),
    set: async (k, v, { ttl, nx, xx }) => {
      const has = get(k) !== null;
      if ((nx && has) || (xx && !has)) return false;
      put(k, v, ttl);
      return true;
    },
    incr: async (k, ttl) => {
      const old = get(k) === null ? null : JSON.parse(io.getItem(`pareja:${k}`));
      const n = Number(old?.v ?? 0) + 1;
      put(k, String(n), old ? (old.until - Date.now()) / 1000 : ttl); // la ventana no se alarga
      return n;
    },
  };
}
