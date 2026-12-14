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
  '1111': 'Я',
  '2222': 'Данил',
  '3333': 'Федя',
  '4444': 'Максимка',
  '5555': 'Лёня'
};

const comments = [];
const messages = [];

app.post('/api/login', (req, res) => {
  const code = req.body.code;
  const name = users[code];
  if (!name) {
    return res.status(401).json({ error: 'wrong code' });
  }
  res.json({ code: code, name: name });
});

app.get('/api/comments/:photoId', (req, res) => {
  const photoId = req.params.photoId;
  const list = comments.filter(function (c) { return c.photo_id === photoId; });
  res.json(list);
});

app.post('/api/comments', (req, res) => {
  const code = req.body.code;
  const photoId = req.body.photoId;
  const text = req.body.text;
  const name = users[code];
  if (!name) {
    return res.status(401).json({ error: 'auth' });
  }
  const comment = { id: comments.length + 1, code: code, name: name, photo_id: photoId, text: text };
  comments.push(comment);
  io.emit('new_comment', comment);
  res.json(comment);
});

app.get('/api/messages', (req, res) => {
  res.json(messages);
});

io.on('connection', (socket) => {
  socket.on('send_message', (data) => {
    const code = data.code;
    const text = data.text;
    const name = users[code];
    if (!name || !text || !text.trim()) {
      return;
    }
    const msg = { id: messages.length + 1, code: code, name: name, text: text.trim() };
    messages.push(msg);
    io.emit('new_message', msg);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('Wertyy server запущен на порту ' + PORT);
});
