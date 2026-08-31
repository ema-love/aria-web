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

/*
 * Learning.
 *
 * The curriculum itself is code, not data: paths, modules and topics live in
 * the content files and are identical for everyone. What is stored here is
 * only what is true of one person — that they started something, where they
 * are in it, and what they said about how solidly it landed.
 *
 * start_topic_id is what turns a suggestion into a plan. Somebody who says
 * they know a few things is offered a later starting point, and progress is
 * then measured against what they actually took on rather than against the
 * whole path. Completing an earlier topic moves the start back: they decided
 * not to skip it after all, so it counts.
 */
CREATE TABLE IF NOT EXISTS path_enrolments (
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  path_id          TEXT    NOT NULL,
  start_topic_id   TEXT    NOT NULL,
  current_topic_id TEXT,
  started_at       TEXT    NOT NULL,
  updated_at       TEXT    NOT NULL,
  PRIMARY KEY (user_id, path_id)
);

CREATE INDEX IF NOT EXISTS idx_enrolments_recent
  ON path_enrolments (user_id, updated_at DESC);

/*
 * Confidence is what the person said, not what Aria measured. Finishing a
 * topic and understanding it are different claims, and only one of them is
 * ours to make.
 */
CREATE TABLE IF NOT EXISTS topic_progress (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  path_id      TEXT    NOT NULL,
  topic_id     TEXT    NOT NULL,
  done         INTEGER NOT NULL DEFAULT 0,
  confidence   TEXT    CHECK (confidence IN ('shaky', 'getting-there', 'solid')),
  opened_at    TEXT    NOT NULL,
  updated_at   TEXT    NOT NULL,
  completed_at TEXT,
  PRIMARY KEY (user_id, path_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_topic_progress_path
  ON topic_progress (user_id, path_id);

/*
 * The lesson itself. Kept per topic rather than in one long thread, so
 * returning to a topic returns you to that lesson and nothing else — and so
 * that Aria can see she has already explained this once and is being asked
 * for a different approach rather than a rewording.
 */
CREATE TABLE IF NOT EXISTS lesson_turns (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  path_id    TEXT    NOT NULL,
  topic_id   TEXT    NOT NULL,
  role       TEXT    NOT NULL CHECK (role IN ('user', 'assistant')),
  kind       TEXT    NOT NULL,
  content    TEXT    NOT NULL,
  created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lesson_turns
  ON lesson_turns (user_id, path_id, topic_id, id);

/*
 * Practice.
 *
 * A challenge is written for one person, on one topic, at a difficulty chosen
 * from what is known about them — so unlike the curriculum it cannot be
 * content, and it is stored rather than regenerated: coming back to a
 * half-finished challenge should find the same one.
 *
 * Two columns never leave the server. "expectation" is what a good answer
 * contains, which is the answer; "hints" holds all four stages, and shipping
 * four staged hints to the browser at once would make them one hint. Both are
 * stripped on the way out, and hints are served one at a time as they are
 * asked for.
 */
CREATE TABLE IF NOT EXISTS challenges (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  path_id     TEXT    NOT NULL,
  topic_id    TEXT    NOT NULL,
  type        TEXT    NOT NULL,
  difficulty  TEXT    NOT NULL CHECK (difficulty IN ('gentle', 'standard', 'stretch')),
  pitch       TEXT,
  prompt      TEXT    NOT NULL,
  starter     TEXT,
  language    TEXT,
  hints       TEXT    NOT NULL DEFAULT '[]',
  expectation TEXT,
  hints_taken INTEGER NOT NULL DEFAULT 0,
  answer      TEXT,
  verdict     TEXT    CHECK (verdict IN ('right', 'close', 'off', 'walked')),
  feedback    TEXT,
  created_at  TEXT    NOT NULL,
  answered_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_challenges_recent
  ON challenges (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_challenges_topic
  ON challenges (user_id, path_id, topic_id, id);

/*
 * Building.
 *
 * A project's files live in this table rather than on disk, and that is the
 * single most important safety decision in the whole build workspace. There
 * is no directory to escape from, so path traversal is not a filter that has
 * to stay ahead of "..%2f" — it is a category of bug that cannot occur. A
 * path here is a string in a column, checked against a grammar because a sane
 * tree is worth having, not because something terrible happens otherwise.
 *
 * Nothing in this table is ever executed by the server. Web projects are run
 * by assembling them in the browser and dropping them into a sandboxed frame
 * with no same-origin access and no network, which is the only execution
 * story here.
 */
CREATE TABLE IF NOT EXISTS projects (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT    NOT NULL,
  goal        TEXT,
  kind        TEXT    NOT NULL DEFAULT 'web',
  stack       TEXT,
  mode        TEXT    NOT NULL DEFAULT 'with'
                      CHECK (mode IN ('teach', 'with', 'for')),
  plan        TEXT,
  -- Where it is up to, in the person's terms rather than a workflow engine's.
  -- Aria proposes it from what actually happened; they can always say
  -- otherwise, and what they say stands until they change it again.
  status      TEXT    NOT NULL DEFAULT 'planning'
                      CHECK (status IN ('planning', 'building', 'debugging',
                                        'polishing', 'complete', 'paused')),
  status_set_by TEXT  NOT NULL DEFAULT 'aria' CHECK (status_set_by IN ('aria', 'them')),
  -- The one line answering "what was I doing?" when they come back to it.
  task        TEXT,
  -- The file that was open when they left, so reopening puts them back.
  open_path   TEXT,
  -- What this grew out of: a conversation, a topic, a field, or nothing.
  origin      TEXT,
  origin_ref  TEXT,
  origin_label TEXT,
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL,
  opened_at   TEXT
);

CREATE INDEX IF NOT EXISTS idx_projects_user
  ON projects (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS project_files (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  path       TEXT    NOT NULL,
  content    TEXT    NOT NULL DEFAULT '',
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL,
  UNIQUE (project_id, path)
);

/*
 * The build conversation, kept with the project rather than in Chat: coming
 * back to a project should come back to "we were fixing the login route",
 * and that context belongs to the project, not to a thread somewhere else.
 */
CREATE TABLE IF NOT EXISTS project_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  role       TEXT    NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  kind       TEXT    NOT NULL,
  content    TEXT    NOT NULL,
  -- What she did in that turn: the steps, the files that changed, and the
  -- batch id Undo uses. Stored with the reply so that reopening the project
  -- shows the same account of it as watching it happen did.
  work       TEXT,
  created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_project_events
  ON project_events (project_id, id);

/*
 * Every file change Aria makes, with what was there before it.
 *
 * Two jobs. It is what lets the workspace say "I changed the API route and
 * updated the request to match" instead of dumping a log — and it is what
 * makes her work undoable in one press, which is the real answer to "avoid
 * blindly replacing entire projects".
 */
CREATE TABLE IF NOT EXISTS project_changes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  event_id   INTEGER REFERENCES project_events(id) ON DELETE SET NULL,
  batch      TEXT    NOT NULL,
  action     TEXT    NOT NULL
                     CHECK (action IN ('create', 'update', 'rename', 'delete')),
  path       TEXT    NOT NULL,
  from_path  TEXT,
  before     TEXT,
  after      TEXT,
  undone     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_project_changes
  ON project_changes (project_id, id DESC);

/*
 * What came out of the last run, posted back by the sandboxed frame.
 *
 * Stored so Aria can be asked to look at it, which is the difference between
 * "something is wrong" and "the console says undefined is not a function on
 * line 12". She reads it through a tool rather than having it stuffed into
 * every prompt.
 */
CREATE TABLE IF NOT EXISTS project_runs (
  project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  output     TEXT    NOT NULL DEFAULT '',
  errors     INTEGER NOT NULL DEFAULT 0,
  ran_at     TEXT    NOT NULL
);

/*
 * What Aria knows about one project.
 *
 * Deliberately a different table from the personal one, not a column on
 * it. A
 * project's facts — that its storage is localStorage, that the date format
 * was settled on early, that the totals row is still wrong — belong to the
 * project and nowhere else. Carrying them into an unrelated conversation
 * would be Aria talking about somebody's expense tracker while they asked
 * about something else, and there is no query here that can do it: nothing
 * reads this table without a project id, and no project is reachable without
 * its owner's session.
 *
 * The unique key is what makes learning the same thing twice an update
 * rather than a second row, and it is enforced by the schema rather than by
 * whatever noticed it getting the key right.
 */
CREATE TABLE IF NOT EXISTS project_memories (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id     INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  fact_type      TEXT    NOT NULL,
  content        TEXT    NOT NULL,
  normalized_key TEXT    NOT NULL,
  confidence     TEXT    NOT NULL DEFAULT 'medium'
                         CHECK (confidence IN ('low', 'medium', 'high')),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL,
  active         INTEGER NOT NULL DEFAULT 1,
  UNIQUE (project_id, normalized_key)
);

CREATE INDEX IF NOT EXISTS idx_project_memories
  ON project_memories (project_id, active, updated_at DESC);

/*
 * What has happened to a project that was worth happening.
 *
 * Not the build conversation — that is project_events, and it holds every
 * turn. This holds the handful of moments somebody would actually recount:
 * it started, a file appeared, a feature landed, a bug that had been there a
 * while went away, the shape of it changed. Most build turns produce nothing
 * here, which is the point; a history that records everything is the
 * conversation again with worse formatting.
 */
CREATE TABLE IF NOT EXISTS project_activity (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind       TEXT    NOT NULL,
  summary    TEXT    NOT NULL,
  detail     TEXT,
  created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_project_activity
  ON project_activity (project_id, id DESC);

CREATE TABLE IF NOT EXISTS sessions (
  sid        TEXT    PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  data       TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);
`;

db.exec(SCHEMA);

/*
 * Columns added to tables that already exist.
 *
 * CREATE TABLE IF NOT EXISTS does nothing to a table that is already there,
 * so a database made by an earlier version keeps its old shape and the first
 * query naming a new column fails. Adding them here means upgrading does not
 * cost anybody the projects they had.
 *
 * Deliberately only additive. Anything that needed a column removed, a type
 * changed or data moved would want a real migration with a version number
 * against it, and inventing half of one here would be worse than not having
 * it: this handles exactly the case it claims to.
 */
const ADDED = [
  ['projects', 'status', "TEXT NOT NULL DEFAULT 'planning'"],
  ['projects', 'status_set_by', "TEXT NOT NULL DEFAULT 'aria'"],
  ['projects', 'task', 'TEXT'],
  ['projects', 'open_path', 'TEXT'],
  ['projects', 'origin', 'TEXT'],
  ['projects', 'origin_ref', 'TEXT'],
  ['projects', 'origin_label', 'TEXT'],
  ['project_events', 'work', 'TEXT']
];

for (const [table, column, type] of ADDED) {
  const has = db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
  // A CHECK constraint cannot be added this way, so the columns arrive
  // without one. The values still only ever come from the lists in
  // projects.js, which is where every write is validated anyway.
  if (!has) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}

/** ISO timestamp, used for every created_at / updated_at in the app. */
function now() {
  return new Date().toISOString();
}

module.exports = { db, now, file: FILE };
