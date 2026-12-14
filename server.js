const express = require('express');const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const db = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.post('/api/login', (req, res) => {
  const { code } = req.body;
  db.get('SELECT * FROM users WHERE code = ?', [code], (err, row) => {
    if (err) return res.status(500).json({ error: 'db error' });
    if (!row) return res.status(401).json({ error: 'wrong code' });
    res.json({ code: row.code, name: row.name });
  });
});

app.get('/api/comments/:photoId', (req, res) => {
  db.all('SELECT * FROM comments WHERE photo_id = ? ORDER BY id DESC', [req.params.photoId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'db error' });
    res.json(rows);
  });
});

app.post('/api/comments', (req, res) => {
  const { code, photoId, text } = req.body;
  db.get('SELECT name FROM users WHERE code = ?', [code], (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'auth' });
    db.run('INSERT INTO comments (code, name, photo_id, text) VALUES (?, ?, ?, ?)',
      [code, user.name, photoId, text],
      function (err) {
        if (err) return res.status(500).json({ error: 'db error' });
        const comment = { id: this.lastID, code, name: user.name, photo_id: photoId, text };
        io.emit('new_comment', comment);
        res.json(comment);
      });
  });
});

app.get('/api/messages', (req, res) => {
  db.all('SELECT * FROM messages ORDER BY id ASC LIMIT 200', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'db error' });
    res.json(rows);
  });
});

io.on('connection', (socket) => {
  socket.on('send_message', ({ code, text }) => {
    db.get('SELECT name FROM users WHERE code = ?', [code], (err, user) => {
      if (err  !user  !text || !text.trim()) return;
      db.run('INSERT INTO messages (code, name, text) VALUES (?, ?, ?)',
        [code, user.name, text.trim()],
        function () {
          const msg = { id: this.lastID, code, name: user.name, text: text.trim() };
          io.emit('new_message', msg);
        });
    });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('Wertyy server запущен на порту ' + PORT);
});PORT});
});