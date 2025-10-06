const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'app.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function migrate() {
  db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('PASSENGER','CSE')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS trains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    source TEXT NOT NULL,
    destination TEXT NOT NULL,
    scheduled_departure TEXT NOT NULL,
    scheduled_arrival TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pnr TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    train_id INTEGER NOT NULL,
    fare_amount REAL NOT NULL,
    status TEXT NOT NULL,
    travel_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(train_id) REFERENCES trains(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS train_status_updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    train_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    delay_minutes INTEGER,
    message TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(train_id) REFERENCES trains(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS concerns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    booking_id INTEGER,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    priority TEXT NOT NULL CHECK(priority IN ('LOW','MEDIUM','HIGH')) DEFAULT 'LOW',
    status TEXT NOT NULL CHECK(status IN ('OPEN','IN_PROGRESS','RESOLVED','REJECTED')) DEFAULT 'OPEN',
    assigned_cse_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
    FOREIGN KEY(assigned_cse_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS concern_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    concern_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(concern_id) REFERENCES concerns(id) ON DELETE CASCADE,
    FOREIGN KEY(sender_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS refunds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    concern_id INTEGER NOT NULL,
    booking_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('REQUESTED','APPROVED','REJECTED','PROCESSED')) DEFAULT 'REQUESTED',
    processed_at TEXT,
    reference TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(concern_id) REFERENCES concerns(id) ON DELETE CASCADE,
    FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    train_id INTEGER,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(train_id) REFERENCES trains(id) ON DELETE SET NULL
  );
  `);
}

function seed() {
  // Seed a CSE user if none exists
  const cse = db.prepare("SELECT id FROM users WHERE role = 'CSE' LIMIT 1").get();
  if (!cse) {
    const passwordHash = bcrypt.hashSync('password123', 10);
    db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)')
      .run('Customer Service Exec', 'cse@example.com', passwordHash, 'CSE');
  }

  // Seed a passenger
  const passenger = db.prepare("SELECT id FROM users WHERE email = ?").get('passenger@example.com');
  let passengerId;
  if (!passenger) {
    const passwordHash = bcrypt.hashSync('password123', 10);
    const info = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)')
      .run('Demo Passenger', 'passenger@example.com', passwordHash, 'PASSENGER');
    passengerId = info.lastInsertRowid;
  } else {
    passengerId = passenger.id;
  }

  // Seed trains
  const trainsCount = db.prepare('SELECT COUNT(1) AS c FROM trains').get().c;
  if (trainsCount === 0) {
    const trains = [
      ['12001', 'Shatabdi Express', 'City A', 'City B', '08:00', '12:00'],
      ['12002', 'Rajdhani Express', 'City B', 'City C', '14:00', '20:00']
    ];
    const stmt = db.prepare('INSERT INTO trains (number, name, source, destination, scheduled_departure, scheduled_arrival) VALUES (?,?,?,?,?,?)');
    for (const t of trains) stmt.run(...t);
  }

  // Seed a booking for the passenger
  const anyBooking = db.prepare('SELECT id FROM bookings WHERE user_id = ? LIMIT 1').get(passengerId);
  if (!anyBooking) {
    const train = db.prepare('SELECT id FROM trains WHERE number = ?').get('12001');
    const pnr = 'PNR' + Math.random().toString(36).slice(2, 8).toUpperCase();
    db.prepare('INSERT INTO bookings (pnr, user_id, train_id, fare_amount, status, travel_date) VALUES (?,?,?,?,?,?)')
      .run(pnr, passengerId, train.id, 123.45, 'CONFIRMED', new Date().toISOString().slice(0,10));
  }

  // Seed train status update if none
  const anyStatus = db.prepare('SELECT id FROM train_status_updates LIMIT 1').get();
  if (!anyStatus) {
    const t = db.prepare('SELECT id FROM trains WHERE number = ?').get('12001');
    db.prepare('INSERT INTO train_status_updates (train_id, status, delay_minutes, message) VALUES (?,?,?,?)')
      .run(t.id, 'ON_TIME', 0, 'On schedule');
  }
}

migrate();
seed();

module.exports = db;
