// Servidor de "pareja": conecta dos teléfonos con un código de un solo uso.
//
// Cualquiera de los dos puede registrar la toma. Guarda lo mínimo: los nombres,
// la hora, qué días toca, la posición en el blíster y quién registró. Nunca
// recibe fotos ni la marca de la pastilla. Es lógica pura: el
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
const pushToken = (v) => (typeof v === 'string' && /^Expo(nent)?PushToken\[[\w-]{1,100}\]$/.test(v) ? v : null);
const int = (v, min, max) => {
  if (!Number.isInteger(v) || v < min || v > max) throw new Fail(400, 'datos');
  return v;
};
const schedule = (v) => {
  if (!v || !Array.isArray(v.days) || v.days.length > 60 || !v.days.every((d) => DATE.test(d))) throw new Fail(400, 'datos');
  if (!DATE.test(v.start)) throw new Fail(400, 'datos');
  return { minute: int(v.minute, 0, 1439), tz: int(v.tz, -900, 900), days: v.days, start: v.start, rows: int(v.rows, 1, 4) };
};
const take = (v) => {
  if (!DATE.test(v?.day)) throw new Fail(400, 'datos');
  return { day: v.day, at: int(v.at, 0, Number.MAX_SAFE_INTEGER), verified: v.verified === true };
};

/** Tomas que registró la pareja, menos las que quien toma la pastilla corrigió. */
const valid = (o, p) => (p?.takes ?? []).filter((t) => !(o.denied ?? []).includes(t.at));

export function createHandler({ store, push }) {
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
    return { name: o.name, ...o.schedule, taken };
  };

  /** Avisa al otro una sola vez por día, lo registre quien lo registre. Si falla, se reintenta. */
  const notifyTaken = async (id, day, to, msg) => {
    const once = `t:${id}:${day}`;
    if (!(await store.set(once, '1', { ttl: 3 * DAY, nx: true }))) return;
    try { await push(to, { ...msg, wake: true }); } catch { await store.del(once); }
  };

  const ops = {
    /** Quien toma la pastilla crea la invitación. */
    async create(b, ip) {
      await limit(`create:${ip}`, 20);
      const id = hex(random(16));
      const token = hex(random(32));
      const doc = { hash: await hash(token), name: name(b.name), push: pushToken(b.push), schedule: schedule(b.schedule), taken: null };
      let code;
      do code = newCode(); while (!(await store.set(`c:${code}`, id, { ttl: CODE_TTL, nx: true })));
      await write(`o:${id}`, { ...doc, code });
      return { id, token, code, expires: Date.now() + CODE_TTL * 1000 };
    },

    /** La pareja entra con el código, que se gasta al usarse. */
    async join(b, ip) {
      await limit(`join:${ip}`, 10);
      const who = name(b.name);
      const code = String(b.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const id = code.length === 6 ? await store.getdel(`c:${code}`) : null;
      const owner = id && (await read(`o:${id}`));
      if (!owner) throw new Fail(404, 'codigo');
      const token = hex(random(32));
      await write(`p:${id}`, { hash: await hash(token), name: who, push: pushToken(b.push) });
      await push(owner.push, { title: `${who} ya está contigo`, body: 'Le avisaré a la hora de tu pastilla y cuando la registres.' }).catch(() => {});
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
      const next = { ...o, denied, push: pushToken(b.push) ?? o.push, schedule: schedule(b.schedule), taken };
      await write(`o:${b.id}`, next, { xx: true }); // si ya se cortó, no la revive
      const p = await read(`p:${b.id}`);
      if (p) await write(`p:${b.id}`, p, { xx: true }); // renueva su caducidad
      if (p && b.deny != null) {
        const wrong = (p.takes ?? []).find((t) => t.at === b.deny);
        if (wrong) await store.del(`t:${b.id}:${wrong.day}`);
      }
      if (p && b.taken) await notifyTaken(b.id, taken.day, p.push, { title: `${o.name} ya se tomó la pastilla`, body: 'Registrada con foto. Hoy ya no hay pendientes.' });
      return { partner: p ? p.name : null, takes: valid(next, p) };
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
      await notifyTaken(b.id, t.day, o.push, { title: `${p.name} registró tu pastilla`, body: 'Si no fue así, abre la app y corrígelo.' });
      return { owner: view(o, next) };
    },

    /** Cualquiera de los dos corta la conexión y se borra todo. No avisa al otro. */
    async leave(b) {
      const side = b.role === 'owner' ? 'o' : 'p';
      await auth(side, b);
      const o = await read(`o:${b.id}`);
      await store.del(`o:${b.id}`, `p:${b.id}`, ...(o ? [`c:${o.code}`] : []));
      return {};
    },
  };

  const limit = async (k, max) => {
    if ((await store.incr(`r:${k}`, 600)) > max) throw new Fail(429, 'espera');
  };

  /** `body`: petición ya leída. Devuelve [estado HTTP, respuesta]. */
  return async function handle(body, ip = 'x') {
    try {
      const op = body && Object.hasOwn(ops, body.op) ? ops[body.op] : null;
      if (!op) throw new Fail(400, 'datos');
      return [200, await op(body, ip)];
    } catch (e) {
      if (e instanceof Fail) return [e.status, { error: e.code }];
      console.error(e);
      return [500, { error: 'servidor' }];
    }
  };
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
    incr: async (k, ttl) => { const n = Number(get(k) ?? 0) + 1; put(k, String(n), ttl); return n; },
  };
}
