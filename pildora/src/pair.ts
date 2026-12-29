// Conexión con la pareja. Cualquiera de los dos puede registrar la toma. Del
// teléfono solo salen: nombres, hora, tipo de blíster, qué días toca, cuáles ya
// se tomaron y quién registró. Las fotos nunca se mandan.
import { createHandler, memoryStore } from '../server/core';
import { Platform } from 'react-native';
import { PACKS, type PackType, type Records, type Settings, addDays, cycleStart, dayKey, diffDays, kindOf } from './pack';

const URL = process.env.EXPO_PUBLIC_PAREJA_URL ?? '';
/** Sin servidor configurado, la función no aparece en la app. */
export const pairEnabled = !!URL;
/** Demostración: el "servidor" vive en el navegador y no manda avisos. */
export const pairDemo = URL === 'demo';

export type Taken = { day: string; at: number; verified: boolean };
export type OwnerView = { name: string; minute: number; tz: number; days: string[]; start: string; rows: number; taken: (Taken & { by: 'owner' | 'partner' }) | null;
  /** Para dibujar su blíster. Faltan si quien la toma no ha abierto la versión nueva. */
  pack?: PackType; since?: string; done?: string[] };
export type Link =
  | { role: 'owner'; id: string; token: string; name: string; /** Nulo mientras no invite a nadie (versión web). */ code: string | null; expires: number; partner: string | null; /** Ya sabe que su pareja ve el blíster completo. */ told?: boolean }
  | { role: 'partner'; id: string; token: string; owner: OwnerView };

export class PairError extends Error {}

const disk = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const local = pairDemo ? createHandler({ store: memoryStore(disk()), push: async () => {} }) : null;

async function call(op: string, body: object): Promise<any> {
  let status: number;
  let out: any;
  if (local) {
    [status, out] = await local({ op, ...body });
  } else {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 10000);
    try {
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...body }), signal: stop.signal });
      status = r.status;
      out = await r.json();
    } catch {
      throw new PairError('red');
    } finally {
      clearTimeout(t);
    }
  }
  if (status !== 200) throw new PairError(out?.error ?? 'servidor');
  return out;
}

export const pairMessage = (e: unknown) => {
  const code = e instanceof PairError ? e.message : '';
  if (code === 'codigo') return 'Ese código no existe, ya se usó o caducó. Pide uno nuevo.';
  if (code === 'propio') return 'Ese es tu propio código. Escribe el que te mandó tu pareja.';
  if (code === 'espera') return 'Fueron demasiados intentos. Espera 10 minutos.';
  if (code === 'momento') return 'Van muchas pruebas seguidas. Espera un minuto.';
  if (code === 'sin-permiso') return 'Primero activa los avisos.';
  if (code === 'red') return 'No hay conexión. Revisa tu internet e inténtalo otra vez.';
  return 'Algo falló. Inténtalo otra vez.';
};
export const isGone = (e: unknown) => e instanceof PairError && e.message === 'sin-conexion';

/** En la web el servidor manda los recordatorios, así que necesita cada cuánto insistir. */
const webApp = Platform.OS === 'web' && pairEnabled && !pairDemo;
export const apiKey = async (): Promise<string> => (await (await fetch(URL)).json()).key;

/** Registro de este navegador. Se guarda antes de llamar al servidor, para poder repetirlo sin duplicarlo. */
export const newOwner = (): Link => {
  const hex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return { role: 'owner', id: hex(16), token: hex(32), name: '', code: null, expires: 0, partner: null };
};
/** `seen`: el teléfono lo mostró. `failed`: el servicio de avisos lo rechazó. */
export type Receipt = { at: number; seen: number | null; failed: string | null } | null;
export const receipts = (l: Link): Promise<{ me: Receipt; other: Receipt }> => call('receipt', { role: l.role, id: l.id, token: l.token });
export const testPush = (l: Link): Promise<{ at: number; other: { name: string; sent: boolean } | null }> => call('test', { role: l.role, id: l.id, token: l.token });

const schedule = (s: Settings, records?: Records) => {
  const today = dayKey(new Date());
  return {
    minute: s.hour * 60 + s.minute,
    tz: new Date().getTimezoneOffset(),
    ...(webApp ? { interval: s.configured ? s.intervalMin : 0 } : {}),
    start: cycleStart(s, today),
    pack: s.pack,
    since: s.since,
    // Solo el blíster actual, sin fotos ni horas.
    ...(records ? { done: Array.from({ length: diffDays(cycleStart(s, today), today) + 1 }, (_, i) => addDays(cycleStart(s, today), i)).filter((d) => records[d]) } : {}),
    rows: Math.ceil((PACKS[s.pack].active + PACKS[s.pack].placebo) / 7),
    days: Array.from({ length: 60 }, (_, i) => addDays(today, i)).filter((d) => kindOf(s, d) !== 'rest'),
  };
};

export async function invite(name: string, s: Settings, push: string | null, link: Link | null): Promise<Link> {
  if (webApp) {
    const l = link?.role === 'owner' ? link : (newOwner() as Owner);
    await enroll(l, s, push);
    return { ...l, told: true, name: name.trim(), ...(await call('invite', { id: l.id, token: l.token, name })) };
  }
  const r = await call('create', { name, push, schedule: schedule(s) });
  return { role: 'owner', name: name.trim(), partner: null, told: true, ...r };
}

/** `own`: registro que se deja al pasar de principal a acompañante. */
export async function join(code: string, name: string, push: string | null, own?: Link | null): Promise<Link> {
  const quit = own?.role === 'owner' ? { id: own.id, token: own.token } : undefined;
  // Si el servidor no conoce el registro anterior, no hay nada que dejar.
  const r = await call('join', { code, name, push, quit }).catch((e) => {
    if (!quit || !isGone(e)) throw e;
    return call('join', { code, name, push });
  });
  return { role: 'partner', ...r };
}

type Owner = Extract<Link, { role: 'owner' }>;
type Partner = Extract<Link, { role: 'partner' }>;

/** Da de alta este navegador si el servidor no lo conoce. */
async function enroll(l: Owner, s: Settings, push: string | null) {
  try { return await call('sync', { id: l.id, token: l.token, push, schedule: schedule(s), taken: null }); } catch (e) {
    if (!isGone(e)) throw e;
    await call('create', { id: l.id, token: l.token, push, schedule: schedule(s) });
  }
}

/** Manda cómo va el día. Se repite al abrir la app, así que un fallo de red se corrige solo. */
export async function syncOwner(l: Owner, s: Settings, records: Records, push: string | null, deny?: number): Promise<{ link: Link; records: Records }> {
  const day = dayKey(new Date());
  const rec = records[day];
  const send = () => call('sync', { id: l.id, token: l.token, push, schedule: schedule(s, records), deny, taken: rec && !rec.by ? { day, at: rec.at, verified: !!rec.verified } : null });
  const { partner, code, takes } = await send().catch(async (e) => {
    if (!webApp || !isGone(e)) throw e;
    await enroll(l, s, push);
    return send();
  });
  return { link: { ...l, partner, code: code ?? null }, records: merge(s, records, partner, takes) };
}

/** Suma las tomas que registró la pareja y quita las suyas que ya no valen. Devuelve el mismo objeto si nada cambió. */
function merge(s: Settings, records: Records, partner: string | null, takes: Taken[]): Records {
  let out = records;
  for (const t of takes) {
    if (out[t.day] || diffDays(s.since, t.day) < 0) continue;
    out = { ...out, [t.day]: { at: t.at, due: s.hour * 60 + s.minute, verified: t.verified, by: partner ?? 'Tu pareja' } };
  }
  return out;
}

/** La pareja registra la toma. Necesita red: si falla, no se da por registrada. */
export async function takeFor(l: Partner, verified: boolean): Promise<Link> {
  const now = new Date();
  const { owner } = await call('take', { id: l.id, token: l.token, taken: { day: ownerDay(l.owner, now), at: now.getTime(), verified } });
  return { ...l, owner };
}

export async function fetchOwner(l: Partner, push: string | null): Promise<Link> {
  const { owner } = await call('state', { id: l.id, token: l.token, push });
  return { ...l, owner };
}

/** Corta la conexión. En la web, quien toma la pastilla conserva sus recordatorios. */
export async function leave(l: Link): Promise<Link | null> {
  try {
    await call('leave', { role: l.role, id: l.id, token: l.token });
  } catch (e) {
    if (!isGone(e)) throw e;
  }
  return webApp && l.role === 'owner' ? { ...l, name: '', code: null, expires: 0, partner: null } : null;
}

/** Su blíster, en la misma forma que usa quien la toma, para dibujarlo igual. */
export const ownerPack = (o: OwnerView): { settings: Settings; records: Records } | null => {
  if (!o.pack || !o.since || !o.done) return null;
  return {
    settings: { configured: true, hour: Math.floor(o.minute / 60), minute: o.minute % 60, intervalMin: 5, pack: o.pack, packStart: o.start, since: o.since },
    records: Object.fromEntries(o.done.map((d) => [d, { at: 0 }])),
  };
};

/** Día de hoy y hora de la pastilla según el teléfono de quien la toma. */
export const ownerDay = (o: OwnerView, now: Date) => new Date(now.getTime() - o.tz * 60000).toISOString().slice(0, 10);
/** Casilla del blíster que toca ese día (0 = primera). */
export const ownerCell = (o: OwnerView, day: string) => ((diffDays(o.start, day) % 28) + 28) % 28;
export const dueAt = (o: OwnerView, day: string) => Date.parse(`${day}T00:00:00Z`) + (o.minute + o.tz) * 60000;
