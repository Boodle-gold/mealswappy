const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'mealbood.db');

const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── Create tables ──────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    net_id        TEXT    NOT NULL UNIQUE,
    email         TEXT    NOT NULL UNIQUE,
    name          TEXT    NOT NULL,
    eating_club   TEXT,                         -- NULL means dining-plan student
    password_hash TEXT    NOT NULL,
    verified      INTEGER NOT NULL DEFAULT 0,   -- 0 = false, 1 = true
    verification_code TEXT,
    verification_expires TEXT,                  -- ISO-8601 timestamp
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token      TEXT    NOT NULL UNIQUE,
    expires_at TEXT    NOT NULL,                -- ISO-8601 timestamp
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS swaps (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    creator_id       INTEGER NOT NULL REFERENCES users(id),
    acceptor_id      INTEGER REFERENCES users(id),
    creator_location TEXT    NOT NULL,
    acceptor_location TEXT,
    status           TEXT    NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','open','accepted','completed','cancelled')),
    qr_token         TEXT    UNIQUE,
    created_at       TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scan_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    swap_id    INTEGER NOT NULL REFERENCES swaps(id),
    scanner_id INTEGER NOT NULL REFERENCES scanners(id),
    location   TEXT    NOT NULL,
    scanned_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scanners (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    location      TEXT    NOT NULL UNIQUE,
    username      TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_swaps_status ON swaps(status);
  CREATE INDEX IF NOT EXISTS idx_swaps_creator ON swaps(creator_id);
  CREATE INDEX IF NOT EXISTS idx_swaps_acceptor ON swaps(acceptor_id);
  CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(token);
  CREATE INDEX IF NOT EXISTS idx_scan_events_swap ON scan_events(swap_id);
`);

module.exports = db;
