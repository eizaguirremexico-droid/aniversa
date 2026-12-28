// Servicios reales: Redis por HTTP (Upstash) y avisos por Expo.

export function redisStore(url, token) {
  const run = async (...cmd) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) });
    if (!r.ok) throw new Error(`redis ${r.status}`);
    return (await r.json()).result;
  };
  return {
    get: (k) => run('GET', k),
    getdel: (k) => run('GETDEL', k),
    del: async (...ks) => { await run('DEL', ...ks); },
    set: async (k, v, { ttl, nx, xx }) => (await run('SET', k, v, 'EX', String(ttl), ...(nx ? ['NX'] : xx ? ['XX'] : []))) === 'OK',
    incr: async (k, ttl) => {
      const n = await run('INCR', k);
      if (n === 1) await run('EXPIRE', k, String(ttl));
      return n;
    },
  };
}

export async function expoPush(token, { title, body, wake }) {
  if (!token) return;
  const msgs = [{ to: token, title, body, sound: 'default', priority: 'high', channelId: 'pareja' }];
  // Aviso invisible: despierta la app para que apague sus recordatorios de hoy.
  if (wake) msgs.push({ to: token, data: { pareja: 'sync' }, _contentAvailable: true, priority: 'high' });
  const r = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(msgs),
  });
  if (!r.ok) throw new Error(`expo ${r.status}`);
}
