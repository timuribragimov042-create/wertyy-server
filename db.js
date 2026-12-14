const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./wertyy.db');
db.serialize(() => {
db.run(CREATE TABLE IF NOT EXISTS users ( code TEXT PRIMARY KEY, name TEXT NOT NULL ));
db.run(CREATE TABLE IF NOT EXISTS comments ( id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, name TEXT NOT NULL, photo_id TEXT NOT NULL, text TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP ));
db.run(CREATE TABLE IF NOT EXISTS messages ( id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP ));
const users = [
['1111', 'Я'],
['2222', 'Данил'],
['3333', 'Федя'],
['4444', 'Максимка'],
['5555', 'Лёня']
];
const stmt = db.prepare('INSERT OR IGNORE INTO users (code, name) VALUES (?, ?)');
users.forEach(u => stmt.run(u));
stmt.finalize();
});
module.exports = db;