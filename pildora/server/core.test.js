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
  for (let i = 0; i < 11; i++) [last] = await h({ op: 'join', code: 'AAAAAA', name: 'x' }, '1.1.1.1');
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

test('rechaza datos raros', async () => {
  const { h } = setup();
  for (const b of [null, {}, { op: 'constructor' }, { op: 'create', name: '', schedule }, { op: 'create', name: 'A', schedule: { ...schedule, minute: 9999 } }]) assert.equal((await h(b))[0], 400);
});
