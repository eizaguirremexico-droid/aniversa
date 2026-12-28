// Función de Vercel. Variables: UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN.
import { createHandler } from '../core.js';
import { expoPush, redisStore } from '../services.js';

const handle = createHandler({
  store: redisStore(process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN),
  push: expoPush,
});

export async function POST(req) {
  const text = await req.text();
  let body = null;
  if (text.length < 8000) try { body = JSON.parse(text); } catch {}
  const [status, out] = await handle(body, req.headers.get('x-real-ip') ?? 'x');
  return Response.json(out, { status, headers: { 'Cache-Control': 'no-store' } });
}
