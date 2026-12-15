const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json({ limit: '15mb' }));

const users = {
  '2009': 'Тимур',
  '1188': 'Данил',
  '7306': 'Федя',
  '2648': 'Максимка',
  '5914': 'Лёня',
  '3471': 'Аня'
};

const comments = [];
const messages = [];
const scores = {};
const photos = {};
const privateMessages = [];
const arenaPlayers = {};
const arenaBullets = [];

Object.keys(users).forEach(code => {
  scores[code] = { name: users[code], score: 0 };
});

app.post('/api/login', (req, res) => {
  const code = req.body.code;
  const name = users[code];
  if (!name) return res.status(401).json({ error: 'wrong code' });
  res.json({ code: code, name: name });
});

app.get('/api/users', (req, res) => {
  const list = Object.keys(users).map(code => ({ code, name: users[code] }));
  res.json(list);
});

app.get('/api/comments/:photoId', (req, res) => {
  const list = comments.filter(c => c.photo_id === req.params.photoId);
  res.json(list);
});

app.post('/api/comments', (req, res) => {
  const { code, photoId, text } = req.body;
  const name = users[code];
  if (!name) return res.status(401).json({ error: 'auth' });
  const comment = { id: comments.length + 1, code, name, photo_id: photoId, text };
  comments.push(comment);
  res.json(comment);
});

app.get('/api/photo/:photoId', (req, res) => {
  res.json({ photoId: req.params.photoId, data: photos[req.params.photoId] || null });
});

app.post('/api/photo/:photoId', (req, res) => {
  const { code, data } = req.body;
  if (!users[code]) return res.status(401).json({ error: 'auth' });
  if (!data) return res.status(400).json({ error: 'no data' });
  photos[req.params.photoId] = data;
  io.emit('photo_updated', { photoId: req.params.photoId, data: data });
  res.json({ ok: true });
});

app.get('/api/messages', (req, res) => {
  res.json(messages);
});

app.get('/api/private/:userCode', (req, res) => {
  const myCode = req.query.myCode;
  const otherCode = req.params.userCode;
  if (!users[myCode] || !users[otherCode]) return res.status(401).json({ error: 'auth' });
  const list = privateMessages.filter(m =>
    (m.from === myCode && m.to === otherCode) ||
    (m.from === otherCode && m.to === myCode)
  );
  res.json(list);
});

app.post('/api/private', (req, res) => {
  const { from, to, text, image } = req.body;
  if (!users[from] || !users[to]) return res.status(401).json({ error: 'auth' });
  if ((!text || !text.trim()) && !image) return res.status(400).json({ error: 'empty' });
  const msg = {
    id: privateMessages.length + 1,
    from: from,
    to: to,
    fromName: users[from],
    text: text ? text.trim() : '',
    image: image || null,
    created_at: Date.now()
  };
  privateMessages.push(msg);
  io.emit('new_private', msg);
  res.json(msg);
});

app.post('/api/score', (req, res) => {
  const { code, score } = req.body;
  if (!users[code]) return res.status(401).json({ error: 'auth' });
  if (typeof score !== 'number' || score < 0) return res.status(400).json({ error: 'bad score' });
  if (!scores[code]) scores[code] = { name: users[code], score: 0 };
  if (score > scores[code].score) scores[code].score = score;
  res.json(scores[code]);
});

app.get('/api/leaderboard', (req, res) => {
  const list = Object.values(scores).sort((a, b) => b.score - a.score);
  res.json(list);
});

app.post('/api/dev/reset-scores', (req, res) => {
  const { code } = req.body;
  if (code !== '2009') return res.status(403).json({ error: 'forbidden' });
  Object.keys(scores).forEach(c => { scores[c].score = 0; });
  res.json({ ok: true });
});

app.post('/api/dev/clear-chat', (req, res) => {
  const { code } = req.body;
  if (code !== '2009') return res.status(403).json({ error: 'forbidden' });
  messages.length = 0;
  privateMessages.length = 0;
  io.emit('chat_cleared');
  res.json({ ok: true });
});

io.on('connection', (socket) => {
  socket.on('send_message', ({ code, text }) => {
    const name = users[code];
    if (!name || !text || !text.trim()) return;
    const msg = { id: messages.length + 1, code, name, text: text.trim() };
    messages.push(msg);
    io.emit('new_message', msg);
  });

  // Арена
  socket.on('arena_join', ({ code }) => {
    const name = users[code] || 'Гость';
    arenaPlayers[socket.id] = {
      code, name,
      x: Math.random() * 600 + 100,
      y: Math.random() * 400 + 100,
      score: 0,
      color: '#' + Math.floor(Math.random() * 16777215).toString(16)
    };
  });

  socket.on('arena_move', ({ x, y }) => {
    if (arenaPlayers[socket.id]) {
      arenaPlayers[socket.id].x = x;
      arenaPlayers[socket.id].y = y;
    }
  });

  socket.on('arena_shoot', ({ x, y, vx, vy }) => {
    if (!arenaPlayers[socket.id]) return;
    arenaBullets.push({ owner: socket.id, x, y, vx, vy });
  });

  socket.on('disconnect', () => {
    delete arenaPlayers[socket.id];
  });
});

setInterval(() => {
  for (let i = arenaBullets.length - 1; i >= 0; i--) {
    const b = arenaBullets[i];
    b.x += b.vx;
    b.y += b.vy;
    for (const id in arenaPlayers) {
      const p = arenaPlayers[id];
      if (b.owner !== id && Math.hypot(b.x - p.x, b.y - p.y) < 20) {
        if (arenaPlayers[b.owner]) arenaPlayers[b.owner].score++;
        arenaBullets.splice(i, 1);
        break;
      }
    }
    if (b.x < 0 || b.x > 800 || b.y < 0 || b.y > 600) arenaBullets.splice(i, 1);
  }
  io.emit('arena_state', { players: arenaPlayers, bullets: arenaBullets });
}, 50);

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('Wertyy server запущен на порту ' + PORT);
});
