const express = require('express');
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
const row = db.prepare('SELECT * FROM users WHERE code = ?').get(code);
if (!row) return res.status(401).json({ error: 'wrong code' });
res.json({ code: row.code, name: row.name });
});
app.get('/api/comments/:photoId', (req, res) => {
const rows = db.prepare('SELECT * FROM comments WHERE photo_id = ? ORDER BY id DESC').all(req.params.photoId);
res.json(rows);
});
app.post('/api/comments', (req, res) => {
const { code, photoId, text } = req.body;
const user = db.prepare('SELECT name FROM users WHERE code = ?').get(code);
if (!user) return res.status(401).json({ error: 'auth' });
const info = db.prepare('INSERT INTO comments (code, name, photo_id, text) VALUES (?, ?, ?, ?)')
.run(code, user.name, photoId, text);
const comment = { id: info.lastInsertRowid, code, name: user.name, photo_id: photoId, text };
io.emit('new_comment', comment);
res.json(comment);
});
app.get('/api/messages', (req, res) => {
const rows = db.prepare('SELECT * FROM messages ORDER BY id ASC LIMIT 200').all();
res.json(rows);
});
io.on('connection', (socket) => {
socket.on('send_message', ({ code, text }) => {
const user = db.prepare('SELECT name FROM users WHERE code = ?').get(code);
if (!user  !text  !text.trim()) return;
const info = db.prepare('INSERT INTO messages (code, name, text) VALUES (?, ?, ?)')
  .run(code, user.name, text.trim());

const msg = { id: info.lastInsertRowid, code, name: user.name, text: text.trim() };
io.emit('new_message', msg);
});
});
const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
console.log('Wertyy server запущен на порту ' + PORT);
});