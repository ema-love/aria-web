'use strict';

/**
 * Aria — database
 *
 * One SQLite file, opened once and shared by the whole process. better-sqlite3
 * is synchronous, which suits an app of this size: there is no connection pool
 * to reason about and no callback ordering to get wrong.
 */

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const ROOT = path.join(__dirname, '..');
const FILE = path.resolve(ROOT, process.env.DATABASE_PATH || 'data/aria.db');

fs.mkdirSync(path.dirname(FILE), { recursive: true });

const db = new Database(FILE);

// WAL keeps reads from blocking writes. Foreign keys are off by default in
// SQLite and have to be asked for on every connection.
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/**
 * Schema.
 *
 * Emails are stored already lowercased so a plain UNIQUE index gives
 * case-insensitive accounts without depending on a collation that only
 * understands ASCII.
 *
 * `goals` and `interests` are JSON arrays rather than join tables. They are
 * always written through the validator, which rejects anything outside the
 * known option lists, so the column can never hold arbitrary text — and
 * SQLite's json_each() can still query inside them when Explore needs to.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  name                 TEXT    NOT NULL,
  email                TEXT    NOT NULL UNIQUE,
  password_hash        TEXT    NOT NULL,
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  created_at           TEXT    NOT NULL,
  updated_at           TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id             INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  experience          TEXT,
  goals               TEXT    NOT NULL DEFAULT '[]',
  interests           TEXT    NOT NULL DEFAULT '[]',
  learning_preference TEXT,
  primary_field       TEXT,
  onboarding_step     INTEGER NOT NULL DEFAULT 0,
  created_at          TEXT    NOT NULL,
  updated_at          TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  sid        TEXT    PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  data       TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);
`;

db.exec(SCHEMA);

/** ISO timestamp, used for every created_at / updated_at in the app. */
function now() {
  return new Date().toISOString();
}

module.exports = { db, now, file: FILE };
