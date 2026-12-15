const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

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

Object.keys(users).forEach(code => {
  scores[code] = { name: users[code], score: 0 };
});

app.post('/api/login', (req, res) => {
  const code = req.body.code;
  const name = users[code];
  if (!name) return res.status(401).json({ error: 'wrong code' });
  res.json({ code: code, name: name });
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
  io.emit('new_comment', comment);
  res.json(comment);
});

app.get('/api/messages', (req, res) => {
  res.json(messages);
});

io.on('connection', (socket) => {
  socket.on('send_message', ({ code, text }) => {
    const name = users[code];
    if (!name || !text || !text.trim()) return;
    const msg = { id: messages.length + 1, code, name, text: text.trim() };
    messages.push(msg);
    io.emit('new_message', msg);
  });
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

// Сброс всех очков (только Тимур)
app.post('/api/dev/reset-scores', (req, res) => {
  const { code } = req.body;
  if (code !== '2009') return res.status(403).json({ error: 'forbidden' });
  Object.keys(scores).forEach(c => {
    scores[c].score = 0;
  });
  res.json({ ok: true });
});

// Очистка чата (только Тимур)
app.post('/api/dev/clear-chat', (req, res) => {
  const { code } = req.body;
  if (code !== '2009') return res.status(403).json({ error: 'forbidden' });
  messages.length = 0;
  io.emit('chat_cleared');
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('Wertyy server запущен на порту ' + PORT);
});
