// Servidor local para pruebas: guarda en memoria e imprime los avisos.
import { createServer } from 'node:http';
import { createHandler, memoryStore } from './core.js';

const handle = createHandler({ store: memoryStore(), push: async (to, m) => console.log('AVISO', to, '|', m.title, '|', m.body) });
const port = Number(process.env.PORT ?? 8390);

createServer(async (req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type' };
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  let text = '';
  for await (const c of req) text += c;
  let body = null;
  try { body = JSON.parse(text); } catch {}
  const [status, out] = await handle(body, req.socket.remoteAddress);
  res.writeHead(status, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify(out));
}).listen(port, () => console.log(`http://localhost:${port}`));
