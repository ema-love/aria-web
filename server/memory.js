'use strict';

/**
 * Aria — what she remembers
 *
 * Conversation history and memory are not the same thing. History is what was
 * said; memory is the handful of things worth carrying into a conversation
 * that has not happened yet.
 *
 * The rules that keep it from becoming a log:
 *
 *   - Every memory has a normalized_key naming its subject. Writing is an
 *     upsert on that key, so the same fact learned twice updates one row
 *     rather than making a second.
 *   - Nothing is stored as certain unless it was actually stated. Confidence
 *     is carried through and shown, so a guess never hardens into a fact.
 *   - Retrieval is selective. Sending everything Aria knows on every request
 *     costs more each time and buries the relevant part.
 */

const { db, now } = require('./database');

/** The kinds of thing worth keeping. Anything else is not a memory. */
const TYPES = [
  'preference', // how they like to be taught or to work
  'interest',   // what they keep coming back to
  'skill',      // what they can do, or are in the middle of learning
  'goal',       // what they are working towards
  'project',    // something they are building
  'struggle',   // a difficulty that has come up more than once
  'milestone',  // something they got through
  'context',    // background that changes what advice is useful
  'decision'    // a choice they have made and are working from
];

const CONFIDENCE = ['low', 'medium', 'high'];

/** Types that shape every answer, so they travel regardless of the subject. */
const ALWAYS_RELEVANT = ['preference', 'goal', 'context'];

const CONTENT_MAX = 400;
const KEY_MAX = 120;
const PER_USER_MAX = 200;

const SQL = {
  active: db.prepare(
    'SELECT * FROM memories WHERE user_id = ? AND active = 1 ORDER BY updated_at DESC'
  ),
  byKey: db.prepare('SELECT * FROM memories WHERE user_id = ? AND normalized_key = ?'),
  byId: db.prepare('SELECT * FROM memories WHERE id = ? AND user_id = ?'),
  insert: db.prepare(`
    INSERT INTO memories
      (user_id, memory_type, content, normalized_key, confidence,
       source_conversation_id, source_message_id, created_at, updated_at, active)
    VALUES
      (@user_id, @memory_type, @content, @normalized_key, @confidence,
       @source_conversation_id, @source_message_id, @ts, @ts, 1)
  `),
  update: db.prepare(`
    UPDATE memories
       SET memory_type = @memory_type,
           content = @content,
           confidence = @confidence,
           source_conversation_id = @source_conversation_id,
           source_message_id = @source_message_id,
           updated_at = @ts,
           active = 1
     WHERE id = @id
  `),
  edit: db.prepare(
    'UPDATE memories SET content = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  ),
  deactivate: db.prepare(
    'UPDATE memories SET active = 0, updated_at = ? WHERE id = ? AND user_id = ?'
  ),
  deactivateKey: db.prepare(
    'UPDATE memories SET active = 0, updated_at = ? WHERE user_id = ? AND normalized_key = ?'
  ),
  clear: db.prepare('DELETE FROM memories WHERE user_id = ?'),
  count: db.prepare('SELECT COUNT(*) AS n FROM memories WHERE user_id = ? AND active = 1'),
  touch: db.prepare('UPDATE memories SET last_used_at = ? WHERE id IN (SELECT value FROM json_each(?))')
};

/* ------------------------------------------------------------------ *
 * Writing
 * ------------------------------------------------------------------ */

/** A stable, comparable name for what a memory is *about*. */
function normalizeKey(key) {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, KEY_MAX);
}

function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, CONTENT_MAX);
}

/**
 * Checks a candidate before it is allowed to become a memory.
 * Returns the memory to write, or a reason it was refused.
 */
function vet(candidate) {
  if (!candidate || typeof candidate !== 'object') return { reason: 'not an object' };

  const type = String(candidate.memory_type || '').toLowerCase();
  if (TYPES.indexOf(type) === -1) return { reason: 'unknown type: ' + type };

  const content = clean(candidate.content);
  if (content.length < 8) return { reason: 'too thin to be worth keeping' };

  const key = normalizeKey(candidate.normalized_key);
  if (!key) return { reason: 'no subject' };

  const confidence = String(candidate.confidence || 'medium').toLowerCase();

  return {
    memory: {
      memory_type: type,
      content: content,
      normalized_key: key,
      confidence: CONFIDENCE.indexOf(confidence) === -1 ? 'medium' : confidence
    }
  };
}

/**
 * Writes a memory, or updates the one already covering the same subject.
 *
 * Being told the same thing again does not create a second row, and being
 * told something different about the same subject replaces it — which is what
 * makes "I actually prefer examples now" work rather than leaving Aria holding
 * two contradictory facts.
 */
const remember = db.transaction((userId, candidate, source) => {
  const vetted = vet(candidate);
  if (vetted.reason) return { skipped: vetted.reason };

  const memory = vetted.memory;
  const existing = SQL.byKey.get(userId, memory.normalized_key);
  const ts = now();

  const fields = {
    user_id: userId,
    memory_type: memory.memory_type,
    content: memory.content,
    normalized_key: memory.normalized_key,
    confidence: memory.confidence,
    source_conversation_id: (source && source.conversationId) || null,
    source_message_id: (source && source.messageId) || null,
    ts
  };

  if (existing) {
    // Nothing new was learned; leave the row and its history alone.
    if (existing.content === memory.content && existing.active === 1
        && existing.confidence === memory.confidence) {
      return { unchanged: true, id: existing.id };
    }

    SQL.update.run(Object.assign({ id: existing.id }, fields));
    return { updated: true, id: existing.id };
  }

  if (SQL.count.get(userId).n >= PER_USER_MAX) {
    return { skipped: 'that is as much as Aria keeps for one person' };
  }

  const result = SQL.insert.run(fields);
  return { created: true, id: Number(result.lastInsertRowid) };
});

/* ------------------------------------------------------------------ *
 * Reading
 * ------------------------------------------------------------------ */

function list(userId) {
  return SQL.active.all(userId);
}

const STOP = new Set(
  ('a an and are as at be but by can do does for from had has have how i if in into is it its me my ' +
   'not of on or so that the their them then there these they this to was what when where which who ' +
   'why will with would you your about just like some more much very really want need know').split(' ')
);

function terms(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter(function (word) { return word.length > 2 && !STOP.has(word); });
}

/**
 * Picks the memories worth carrying into this particular exchange.
 *
 * No embeddings and no vector store: one person has tens of memories, not
 * millions, and word overlap plus confidence and recency picks the right ones
 * without another service to run. Preferences, goals and background always
 * travel, because they change how an answer should be written whatever it is
 * about.
 */
function retrieve(userId, text, options) {
  const limit = (options && options.limit) || 8;
  const all = list(userId);
  if (!all.length) return [];

  // "What do you remember about me?" wants the lot, not a relevant slice.
  if (options && options.all) return all.slice(0, 60);

  const wanted = new Set(terms(text));
  const weight = { high: 1.4, medium: 1, low: 0.6 };
  const newest = Math.max.apply(null, all.map(function (m) { return Date.parse(m.updated_at) || 0; }));

  const scored = all.map(function (memory) {
    const words = new Set(terms(memory.content + ' ' + memory.normalized_key));
    let overlap = 0;
    wanted.forEach(function (word) { if (words.has(word)) overlap++; });

    // Recent things are likelier to still be true.
    const age = newest - (Date.parse(memory.updated_at) || 0);
    const freshness = 1 / (1 + age / (1000 * 60 * 60 * 24 * 30));

    const always = ALWAYS_RELEVANT.indexOf(memory.memory_type) !== -1 ? 1.2 : 0;

    return {
      memory: memory,
      score: (overlap * 2 + always + freshness) * weight[memory.confidence]
    };
  });

  const picked = scored
    .filter(function (row) { return row.score > 0.5; })
    .sort(function (a, b) { return b.score - a.score; })
    .slice(0, limit)
    .map(function (row) { return row.memory; });

  if (picked.length) {
    // Noted so a memory that is never useful can be seen not to be.
    try {
      SQL.touch.run(now(), JSON.stringify(picked.map(function (m) { return m.id; })));
    } catch {
      // Not worth failing a reply over.
    }
  }

  return picked;
}

/* ------------------------------------------------------------------ *
 * Forgetting and correcting
 * ------------------------------------------------------------------ */

function forgetKey(userId, key) {
  const normalized = normalizeKey(key);
  if (!normalized) return false;

  const result = SQL.deactivateKey.run(now(), userId, normalized);
  return result.changes > 0;
}

function forgetId(userId, id) {
  return SQL.deactivate.run(now(), id, userId).changes > 0;
}

function edit(userId, id, content) {
  const text = clean(content);
  if (text.length < 8) return null;

  SQL.edit.run(text, now(), id, userId);
  return SQL.byId.get(id, userId);
}

/** Removes everything, for good. Only ever from an explicit ask. */
function clear(userId) {
  return SQL.clear.run(userId).changes;
}

function count(userId) {
  return SQL.count.get(userId).n;
}

module.exports = {
  TYPES,
  CONFIDENCE,
  normalizeKey,
  vet,
  remember,
  list,
  retrieve,
  forgetKey,
  forgetId,
  edit,
  clear,
  count
};
