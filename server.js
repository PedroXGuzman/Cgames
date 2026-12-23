// Home Wi-Fi mode: serves the game and relays players to each other.
// Run `npm install` once, then `npm start`, and open the printed address on each iPad or phone.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 8080;
const MAX_PLAYERS = 4;
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
const file = name => fs.readFileSync(path.join(__dirname, name), 'utf8');

function page() {
  // same page as the artifact, pointed at this computer for the 3D library and the room
  return file('index.html')
    .replace(CDN, '/three.js')
    .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<script src="/lan.js"></script>');
}
// every game module next to this file is served by name; nothing else on the disk is reachable
const routes = {
  '/': ['text/html', page],
  '/three.js': ['text/javascript', () => fs.readFileSync(require.resolve('three').replace(/three\.cjs$/, 'three.module.min.js'))]
};
for (const name of fs.readdirSync(__dirname)) if (name.endsWith('.js') && name !== 'server.js') routes['/' + name] = ['text/javascript', () => file(name)];
// the soundtrack: the mp3 files in music/, which the devices may keep for a day
const tunes = path.join(__dirname, 'music');
if (fs.existsSync(tunes)) for (const name of fs.readdirSync(tunes)) if (name.endsWith('.mp3')) routes['/music/' + name] = ['audio/mpeg', () => fs.readFileSync(path.join(tunes, name))];
const server = http.createServer((req, res) => {
  const route = routes[req.url.split('?')[0]];
  if (!route) return res.writeHead(404).end('Not found');
  let body;
  try { body = route[1](); } catch { return res.writeHead(404).end('Not found'); }     // a file taken away since the start
  const audio = route[0].startsWith('audio/');
  res.writeHead(200, { 'content-type': route[0] + (audio ? '' : '; charset=utf-8'), 'content-length': Buffer.byteLength(body), 'cache-control': audio ? 'max-age=86400' : 'no-store' });
  res.end(body);
});

const players = new Map();   // socket -> { id, presence }
let nextId = 0;
const wss = new WebSocketServer({ server, maxPayload: 8192 });
const tell = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const others = (ws, msg) => { for (const other of players.keys()) if (other !== ws) tell(other, msg); };

wss.on('connection', ws => {
  if (players.size >= MAX_PLAYERS) return ws.close(1013, 'full');
  const me = { id: 'p' + (++nextId), presence: {} };
  players.set(ws, me);
  tell(ws, { you: me.id });
  for (const [other, p] of players) if (other !== ws) tell(ws, { id: p.id, presence: p.presence });
  others(ws, { id: me.id, presence: me.presence });
  console.log(`Player joined (${players.size} here)`);
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', data => {
    let presence;
    try { presence = JSON.parse(data); } catch { return; }
    if (!presence || typeof presence !== 'object') return;
    me.presence = presence;
    others(ws, { id: me.id, presence });
  });
  ws.on('error', () => {});
  ws.on('close', () => {
    players.delete(ws);
    others(ws, { id: me.id, left: true });
    console.log(`Player left (${players.size} here)`);
  });
});
// drop devices that locked or walked out of range
setInterval(() => {
  for (const ws of players.keys()) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 3000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('Loot Goblins is running. On each device (same Wi-Fi), open:');
  const addresses = Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal);
  for (const a of addresses) console.log(`  http://${a.address}:${PORT}`);
  if (!addresses.length) console.log(`  (no network found) http://localhost:${PORT}`);
});
