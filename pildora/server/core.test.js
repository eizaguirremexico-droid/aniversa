import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandler, memoryStore } from './core.js';

const schedule = { minute: 1260, tz: 360, days: ['2027-01-01', '2027-01-02'], start: '2026-12-20', rows: 4 };
const P = 'ExponentPushToken[pareja]';
const O = 'ExponentPushToken[ella]';

function setup(fail) {
  const sent = [];
  const ctl = { fail };
  const h = createHandler({ store: memoryStore(), push: async (to, m) => { if (ctl.fail) throw new Error('caído'); sent.push([to, m.title]); } });
  return { h, sent, ctl };
}
async function pair(h) {
  const [, a] = await h({ op: 'create', name: 'Ana', push: O, schedule });
  const [s, b] = await h({ op: 'join', code: a.code.toLowerCase(), name: ' Luis ', push: P });
  assert.equal(s, 200);
  return { a, b };
}

test('conecta, avisa una sola vez por día y la pareja ve el estado', async () => {
  const { h, sent } = setup();
  const { a, b } = await pair(h);
  const taken = { day: '2027-01-01', at: 1 };
  const [, r] = await h({ op: 'sync', id: a.id, token: a.token, schedule, taken });
  await h({ op: 'sync', id: a.id, token: a.token, schedule, taken });
  assert.equal(r.partner, 'Luis');
  assert.deepEqual(sent, [[O, 'Luis ya está contigo'], [P, 'Ana ya se tomó la pastilla']]);
  const [, st] = await h({ op: 'state', id: b.id, token: b.token });
  assert.deepEqual(st.owner, { name: 'Ana', ...schedule, taken: { ...taken, verified: false, by: 'owner' } });
});

test('el código sirve una vez y uno inventado no entra', async () => {
  const { h } = setup();
  const { a } = await pair(h);
  assert.equal((await h({ op: 'join', code: a.code, name: 'Otro' }))[0], 404);
  assert.equal((await h({ op: 'join', code: 'AAAAAA', name: 'Otro' }))[0], 404);
});

test('limita los intentos de adivinar códigos', async () => {
  const { h } = setup();
  let last;
  for (let i = 0; i < 31; i++) [last] = await h({ op: 'join', code: 'AAAAAA', name: 'x' }, '1.1.1.1');
  assert.equal(last, 429);
});

test('la pareja no puede registrar por ella ni leer con otra llave', async () => {
  const { h } = setup();
  const { a, b } = await pair(h);
  assert.equal((await h({ op: 'sync', id: b.id, token: b.token, schedule }))[0], 404);
  assert.equal((await h({ op: 'state', id: b.id, token: a.token }))[0], 404);
});

test('al salir cualquiera se borra todo, también la invitación sin usar', async () => {
  for (const role of ['owner', 'partner']) {
    const { h } = setup();
    const { a, b } = await pair(h);
    await h({ op: 'leave', role, id: a.id, token: role === 'owner' ? a.token : b.token });
    assert.equal((await h({ op: 'state', id: b.id, token: b.token }))[0], 404);
    assert.equal((await h({ op: 'sync', id: a.id, token: a.token, schedule }))[0], 404);
  }
  const { h } = setup();
  const [, a] = await h({ op: 'create', name: 'Ana', schedule });
  await h({ op: 'leave', role: 'owner', id: a.id, token: a.token });
  assert.equal((await h({ op: 'join', code: a.code, name: 'Luis' }))[0], 404);
});

test('si el aviso falla, se reintenta en la siguiente sincronización', async () => {
  const { h, sent, ctl } = setup();
  const { a } = await pair(h);
  const q = { op: 'sync', id: a.id, token: a.token, schedule, taken: { day: '2027-01-01', at: 1 } };
  ctl.fail = true; assert.equal((await h(q))[0], 200);
  ctl.fail = false; await h(q);
  assert.equal(sent.at(-1)[1], 'Ana ya se tomó la pastilla');
});

test('la pareja registra: ella recibe el aviso una vez y la toma', async () => {
  const { h, sent } = setup();
  const { a, b } = await pair(h);
  const q = { op: 'take', id: b.id, token: b.token, taken: { day: '2027-01-01', at: 5, verified: true } };
  const [s, r] = await h(q);
  assert.equal(s, 200);
  assert.equal(r.owner.taken.by, 'partner');
  await h(q);
  assert.deepEqual(sent.slice(1), [[O, 'Luis registró tu pastilla']]);
  const [, y] = await h({ op: 'sync', id: a.id, token: a.token, schedule });
  assert.deepEqual(y.takes, [{ day: '2027-01-01', at: 5, verified: true }]);
  assert.equal((await h({ ...q, taken: { day: '2027-05-05', at: 5 } }))[0], 400);
});

test('ella corrige una toma equivocada y se puede volver a registrar', async () => {
  const { h, sent } = setup();
  const { a, b } = await pair(h);
  const q = (at) => ({ op: 'take', id: b.id, token: b.token, taken: { day: '2027-01-01', at } });
  await h(q(5));
  const [, y] = await h({ op: 'sync', id: a.id, token: a.token, schedule, deny: 5 });
  assert.deepEqual(y.takes, []);
  assert.equal((await h({ op: 'state', id: b.id, token: b.token }))[1].owner.taken, null);
  await h(q(9));
  assert.equal(sent.filter(([, t]) => t === 'Luis registró tu pastilla').length, 2);
});

const WEB = (n) => JSON.stringify({ endpoint: `https://web.push.apple.com/${n}`, keys: { p256dh: 'x', auth: 'y' } });
const HOUR = 3600000;

function clock() {
  const sent = [];
  const at = new Map();
  const gone = new Set();
  const h = createHandler({
    store: memoryStore(),
    push: async (to, m) => { if (gone.has(to)) throw Object.assign(new Error('410'), { gone: true }); sent.push([to, m.title]); },
    wake: (id, t) => { if (t) at.set(id, t); else at.delete(id); },
  });
  return { h, sent, at, gone };
}
const today = () => new Date().toISOString().slice(0, 10);
const plus = (n) => new Date(Date.now() + n * 24 * HOUR).toISOString().slice(0, 10);
const web = (o) => ({ minute: 1260, tz: 0, days: [plus(1), plus(2)], start: today(), rows: 4, interval: 5, ...o });
const KEY = { id: 'a'.repeat(32), token: 'b'.repeat(64) };

test('web: avisa a la hora, insiste cada 5 minutos y calla al registrar', async () => {
  const { h, sent, at } = clock();
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  const due = Date.parse(`${plus(1)}T21:00:00Z`);
  assert.equal(at.get(KEY.id), due);
  await h.tick(KEY.id, due, due + 400);
  assert.equal(at.get(KEY.id), due + 5 * 60000);
  await h.tick(KEY.id, at.get(KEY.id), at.get(KEY.id) + 400);
  assert.deepEqual(sent.map((x) => x[1]), ['💊 Hora de tu pastilla', '💊 Falta la foto del blíster']);
  await h({ op: 'sync', ...KEY, schedule: web(), taken: { day: plus(1), at: 1 } });
  assert.equal(at.get(KEY.id), Date.parse(`${plus(2)}T21:00:00Z`));
});

test('web: insiste hasta medianoche y no manda avisos viejos', async () => {
  const { h, sent, at } = clock();
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  const due = Date.parse(`${plus(1)}T21:00:00Z`);
  let n = 0;
  while (at.get(KEY.id) < due + 3 * HOUR) { await h.tick(KEY.id, at.get(KEY.id), at.get(KEY.id)); n++; }
  assert.equal(n, 36);
  assert.equal(at.get(KEY.id), due + 24 * HOUR);
  sent.length = 0;
  await h.tick(KEY.id, due + 24 * HOUR, due + 25 * HOUR); // el servidor despertó una hora tarde
  assert.equal(sent.length, 0);
});

test('web: repetir el registro no lo duplica y otra llave no lo toca', async () => {
  const { h, at } = clock();
  await h({ op: 'create', ...KEY, schedule: web() });
  assert.equal((await h({ op: 'create', ...KEY, schedule: web() }))[0], 200);
  assert.equal(at.size, 1);
  assert.equal((await h({ op: 'create', id: KEY.id, token: 'c'.repeat(64), schedule: web() }))[0], 404);
});

test('web: la pareja recibe un solo recordatorio y su foto calla los avisos', async () => {
  const { h, sent, at } = clock();
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  const [, i] = await h({ op: 'invite', ...KEY, name: 'Ana' });
  const [, b] = await h({ op: 'join', code: i.code, name: 'Luis', push: WEB('el') });
  const due = Date.parse(`${plus(1)}T21:00:00Z`);
  sent.length = 0;
  await h.tick(KEY.id, due, due);
  await h.tick(KEY.id, at.get(KEY.id), at.get(KEY.id));
  assert.deepEqual(sent.filter((x) => x[0] === WEB('el')).map((x) => x[1]), ['💊 Hora de la pastilla de Ana']);
  await h({ op: 'take', id: b.id, token: b.token, taken: { day: plus(1), at: 5 } });
  assert.equal(at.get(KEY.id), due + 24 * HOUR);
});

test('web: si la pareja se va, los recordatorios de ella siguen', async () => {
  const { h, at } = clock();
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  const [, i] = await h({ op: 'invite', ...KEY, name: 'Ana' });
  const [, b] = await h({ op: 'join', code: i.code, name: 'Luis' });
  await h({ op: 'leave', role: 'partner', id: b.id, token: b.token });
  const [s, r] = await h({ op: 'sync', ...KEY, schedule: web() });
  assert.deepEqual([s, r.partner, r.code], [200, null, null]);
  assert.ok(at.get(KEY.id));
  assert.equal((await h({ op: 'state', id: b.id, token: b.token }))[0], 404);
});

test('web: olvida la dirección de quien quitó la app', async () => {
  const { h, sent, at, gone } = clock();
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  gone.add(WEB('ella'));
  await h.tick(KEY.id, at.get(KEY.id), at.get(KEY.id));
  gone.clear();
  await h.tick(KEY.id, at.get(KEY.id), at.get(KEY.id));
  assert.equal(sent.length, 0);
  assert.equal((await h({ op: 'test', ...KEY }))[0], 409);
});

test('web: la prueba llega a los dos, la pida quien la pida', async () => {
  const { h, sent } = clock();
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  assert.equal((await h({ op: 'test', role: 'owner', ...KEY }))[1].other, null);
  const [, i] = await h({ op: 'invite', ...KEY, name: 'Ana' });
  const [, b] = await h({ op: 'join', code: i.code, name: 'Luis', push: WEB('el') });
  for (const q of [{ role: 'owner', ...KEY }, { role: 'partner', id: b.id, token: b.token }]) {
    sent.length = 0;
    const [, r] = await h({ op: 'test', ...q });
    assert.equal(r.other.sent, true);
    assert.deepEqual(sent.map((x) => x[0]).sort(), [WEB('el'), WEB('ella')].sort());
  }
});

test('web: distingue un aviso enviado de uno que llegó', async () => {
  const msgs = [];
  let down = false;
  const h = createHandler({ store: memoryStore(), push: async (to, m) => { if (down) throw new Error('aviso 403'); msgs.push(m); } });
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  const ask = async () => (await h({ op: 'receipt', role: 'owner', ...KEY }))[1].me;
  assert.equal(await ask(), null);
  await h({ op: 'test', role: 'owner', ...KEY });
  assert.equal((await ask()).seen, null);
  await h({ op: 'seen', n: 'f'.repeat(24) }); // inventada
  assert.equal((await ask()).seen, null);
  await h({ op: 'seen', n: msgs[0].seen });
  assert.ok((await ask()).seen);
  down = true;
  await h({ op: 'test', role: 'owner', ...KEY });
  assert.equal((await ask()).failed, 'aviso 403');
  assert.equal((await h({ op: 'receipt', role: 'owner', id: KEY.id, token: 'x' }))[0], 404);
});

test('web: las pruebas de uno no bloquean las del otro', async () => {
  const { h } = clock();
  await h({ op: 'create', ...KEY, push: WEB('ella'), schedule: web() });
  const [, i] = await h({ op: 'invite', ...KEY, name: 'Ana' });
  const [, b] = await h({ op: 'join', code: i.code, name: 'Luis', push: WEB('el') });
  let last;
  for (let n = 0; n < 16; n++) last = await h({ op: 'test', role: 'owner', ...KEY });
  assert.equal(last[1].error, 'momento');
  assert.equal((await h({ op: 'test', role: 'partner', id: b.id, token: b.token }))[0], 200);
});

test('la pareja ve el blíster completo, con lo que registró cada quien', async () => {
  const { h } = setup();
  const { a, b } = await pair(h);
  const strip = { ...schedule, pack: '21+7', since: '2026-12-25' };
  const own = (x) => h({ op: 'sync', id: a.id, token: a.token, ...x });
  const seen = async () => (await h({ op: 'state', id: b.id, token: b.token }))[1].owner;
  assert.equal((await seen()).done, undefined); // app de ella sin actualizar
  await own({ schedule: { ...strip, done: ['2026-12-30', '2026-12-31'] } });
  await h({ op: 'take', id: b.id, token: b.token, taken: { day: '2027-01-01', at: 7 } });
  assert.deepEqual((await seen()).done, ['2026-12-30', '2026-12-31', '2027-01-01']);
  await own({ schedule: strip }); // sin la lista, no se pierde
  assert.equal((await seen()).done.length, 3);
  await own({ schedule: strip, deny: 7 });
  assert.deepEqual((await seen()).done, ['2026-12-30', '2026-12-31']);
  assert.equal((await own({ schedule: { ...strip, pack: 'x' } }))[0], 400);
  assert.equal((await own({ schedule: { ...strip, done: ['x'] } }))[0], 400);
});

test('web: pasar de principal a acompañante apaga sus recordatorios', async () => {
  const { h, at } = clock();
  const ANA = { id: 'd'.repeat(32), token: 'e'.repeat(64) };
  await h({ op: 'create', ...KEY, push: WEB('el'), schedule: web() });
  const [, mine] = await h({ op: 'invite', ...KEY, name: 'Luis' });
  await h({ op: 'create', ...ANA, push: WEB('ella'), schedule: web() });
  const [, i] = await h({ op: 'invite', ...ANA, name: 'Ana' });
  assert.equal((await h({ op: 'join', code: mine.code, name: 'Luis', quit: KEY }))[1].error, 'propio');
  assert.equal((await h({ op: 'join', code: 'AAAAAA', name: 'Luis', quit: KEY }))[0], 404);
  assert.ok(at.get(KEY.id)); // con un código malo no pierde nada
  assert.equal((await h({ op: 'join', code: i.code, name: 'Luis', push: WEB('el'), quit: KEY }))[0], 200);
  assert.deepEqual([...at.keys()], [ANA.id]);
  assert.equal((await h({ op: 'create', ...KEY, schedule: web() }))[0], 404); // petición atrasada
  assert.equal((await h({ op: 'join', code: mine.code, name: 'Otro' }))[0], 404);
});

test('la espera por intentos no se alarga al insistir', async () => {
  const s = memoryStore();
  await s.incr('k', 0.2);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(await s.incr('k', 0.2), 2);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(await s.incr('k', 0.2), 1);
});

test('rechaza datos raros', async () => {
  const { h } = setup();
  for (const b of [null, {}, { op: 'constructor' }, { op: 'create', name: '', schedule }, { op: 'create', name: 'A', schedule: { ...schedule, minute: 9999 } }]) assert.equal((await h(b))[0], 400);
});
