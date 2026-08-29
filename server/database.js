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

/*
 * Conversations belong to exactly one person. Every read in the app joins on
 * user_id as well as the conversation id, so knowing an id is never enough to
 * see somebody else's thread — the cascade keeps the messages with them.
 */
CREATE TABLE IF NOT EXISTS conversations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_conversations_user
  ON conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role            TEXT    NOT NULL CHECK (role IN ('user', 'assistant')),
  content         TEXT    NOT NULL,
  created_at      TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation
  ON messages (conversation_id, id);

/*
 * What Aria knows about someone beyond the conversation she is in.
 *
 * normalized_key is the whole duplicate story: it names the subject of the
 * memory rather than its wording, so "prefers building first" and "likes to
 * build before being told why" collide on one row and the second updates the
 * first. UNIQUE across (user_id, normalized_key) makes that a database
 * guarantee rather than something the extractor has to get right every time.
 *
 * active is a soft delete. Forgetting something should be recoverable by the
 * person who asked for it, not by a restore from backup.
 */
CREATE TABLE IF NOT EXISTS memories (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id                INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  memory_type            TEXT    NOT NULL,
  content                TEXT    NOT NULL,
  normalized_key         TEXT    NOT NULL,
  confidence             TEXT    NOT NULL DEFAULT 'medium'
                                 CHECK (confidence IN ('low', 'medium', 'high')),
  source_conversation_id INTEGER REFERENCES conversations(id) ON DELETE SET NULL,
  source_message_id      INTEGER REFERENCES messages(id) ON DELETE SET NULL,
  created_at             TEXT    NOT NULL,
  updated_at             TEXT    NOT NULL,
  last_used_at           TEXT,
  active                 INTEGER NOT NULL DEFAULT 1
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_memories_key
  ON memories (user_id, normalized_key);

CREATE INDEX IF NOT EXISTS idx_memories_active
  ON memories (user_id, active, updated_at DESC);

/*
 * Where somebody stands on a field, and where they have been looking.
 *
 * Two tables rather than one because they answer different questions: a
 * stance is a decision the person made, a visit is something that happened.
 * Mixing them would mean a stance could be created by accident, just by
 * reading a page.
 */
CREATE TABLE IF NOT EXISTS field_interests (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_id   TEXT    NOT NULL,
  stance     TEXT    NOT NULL CHECK (stance IN ('interested', 'exploring', 'not-for-me')),
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL,
  PRIMARY KEY (user_id, field_id)
);

CREATE TABLE IF NOT EXISTS field_visits (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_id     TEXT    NOT NULL,
  visits       INTEGER NOT NULL DEFAULT 0,
  last_seen_at TEXT    NOT NULL,
  PRIMARY KEY (user_id, field_id)
);

CREATE INDEX IF NOT EXISTS idx_field_visits_recent
  ON field_visits (user_id, last_seen_at DESC);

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
