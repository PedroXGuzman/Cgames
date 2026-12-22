// Home Wi-Fi stand-in for the artifact `room`: same calls the game already uses.
(() => {
  const mine = {};
  let self = { peer: 'me', sameTab: true, isMe: true, kind: 'viewer', presence: mine };
  const others = new Map();
  let socket, open = false;
  const listeners = { peers: [], connection: [] };
  const changed = kind => listeners[kind].forEach(f => f());

  function connect() {
    socket = new WebSocket(`ws://${location.host}`);
    socket.onopen = () => { open = true; socket.send(JSON.stringify(mine)); changed('connection'); };
    socket.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.you) { self = { ...self, peer: m.you }; return; }
      const isNew = !others.has(m.id);
      if (m.left) others.delete(m.id);
      else others.set(m.id, { peer: m.id, sameTab: false, isMe: false, kind: 'viewer', presence: m.presence });
      if (m.left || isNew) changed('peers');
    };
    socket.onclose = () => { open = false; others.clear(); changed('peers'); changed('connection'); setTimeout(connect, 1000); };
  }
  connect();

  const room = {
    connected: () => open,
    peers: () => [self, ...others.values()],
    onPeers: f => { listeners.peers.push(f); queueMicrotask(f); },
    onConnection: f => { listeners.connection.push(f); queueMicrotask(f); },
    presence: async patch => {
      for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
      if (open) socket.send(JSON.stringify(mine));
    }
  };
  window.claude = { use: async name => (name === 'room' ? room : null) };
})();
