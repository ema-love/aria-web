'use strict';

/**
 * Aria — exploration, per person
 *
 * Where somebody stands on each field, where they have been looking, and what
 * that suggests might be worth a closer look.
 *
 * Suggestions are observations, never conclusions. Nobody is told what to
 * become; they are told what keeps coming up, and left to decide.
 */

const { db, now } = require('./database');
const fields = require('./fields');
const memory = require('./memory');

const STANCES = ['interested', 'exploring', 'not-for-me'];

const SQL = {
  stances: db.prepare('SELECT field_id, stance, updated_at FROM field_interests WHERE user_id = ?'),
  stance: db.prepare('SELECT stance FROM field_interests WHERE user_id = ? AND field_id = ?'),
  setStance: db.prepare(`
    INSERT INTO field_interests (user_id, field_id, stance, created_at, updated_at)
    VALUES (@user_id, @field_id, @stance, @ts, @ts)
    ON CONFLICT(user_id, field_id) DO UPDATE SET stance = @stance, updated_at = @ts
  `),
  clearStance: db.prepare('DELETE FROM field_interests WHERE user_id = ? AND field_id = ?'),
  visit: db.prepare(`
    INSERT INTO field_visits (user_id, field_id, visits, last_seen_at)
    VALUES (@user_id, @field_id, 1, @ts)
    ON CONFLICT(user_id, field_id) DO UPDATE SET visits = visits + 1, last_seen_at = @ts
  `),
  visits: db.prepare(
    'SELECT field_id, visits, last_seen_at FROM field_visits WHERE user_id = ? ORDER BY last_seen_at DESC'
  )
};

/* ------------------------------------------------------------------ *
 * Stances and visits
 * ------------------------------------------------------------------ */

function stanceMap(userId) {
  const map = {};
  for (const row of SQL.stances.all(userId)) map[row.field_id] = row.stance;
  return map;
}

function setStance(userId, fieldId, stance) {
  if (!fields.exists(fieldId)) return null;

  if (stance === null) {
    SQL.clearStance.run(userId, fieldId);
    return { field_id: fieldId, stance: null };
  }

  if (STANCES.indexOf(stance) === -1) return null;

  SQL.setStance.run({ user_id: userId, field_id: fieldId, stance, ts: now() });
  return { field_id: fieldId, stance };
}

/** Reading a field's page is a visit. Reading it again is a stronger signal. */
function recordVisit(userId, fieldId) {
  if (!fields.exists(fieldId)) return;
  SQL.visit.run({ user_id: userId, field_id: fieldId, ts: now() });
}

function visitMap(userId) {
  const map = {};
  for (const row of SQL.visits.all(userId)) map[row.field_id] = row;
  return map;
}

/* ------------------------------------------------------------------ *
 * Suggestions
 * ------------------------------------------------------------------ */

/**
 * Why a field is being suggested, in the words Aria would use.
 *
 * Every suggestion carries its reason. A recommendation whose basis cannot be
 * stated is a guess dressed as advice, and this is a field people may take
 * seriously enough to act on.
 */
function suggest(userId, profile) {
  const stances = stanceMap(userId);
  const visits = visitMap(userId);
  const scores = new Map();

  const declared = new Set(
    ((profile && profile.interests) || []).filter((id) => id !== 'not-sure')
  );

  const add = (id, points, reason) => {
    if (!fields.exists(id)) return;
    // Anything they have already taken a view on is not a suggestion. All
    // three stances are decisions, and Saved is where those live.
    if (stances[id]) return;
    // Handing somebody back the box they ticked is not a suggestion.
    if (declared.has(id)) return;

    if (!scores.has(id)) scores.set(id, { points: 0, reasons: [] });

    const row = scores.get(id);
    row.points += points;
    // Reasons are kept with their weight so the one shown is the strongest,
    // not merely the first to arrive.
    if (reason) row.reasons.push({ points, reason });
  };

  /* ---- what they said at the start ---------------------------------- */

  for (const id of declared) {
    for (const near of fields.relatedIds(id)) {
      const name = fields.get(id).name;
      add(near, 3, `It sits next to ${name}, which you said interested you`);
    }
  }

  const direction = profile && profile.primary_field;
  if (direction && direction !== 'still-exploring') {
    for (const near of fields.relatedIds(direction)) {
      add(near, 3, `People pointed at ${fields.get(direction).name} often end up here too`);
    }
  }

  /* ---- what they have actually been reading -------------------------- */

  for (const [id, row] of Object.entries(visits)) {
    // Reading something twice is a stronger signal than reading it once, but
    // it is not an unbounded one.
    const weight = Math.min(row.visits + 1, 4);
    for (const near of fields.relatedIds(id)) {
      add(near, weight, `You have been reading about ${fields.get(id).name}`);
    }
  }

  /* ---- what they said they were exploring ---------------------------- */

  for (const [id, stance] of Object.entries(stances)) {
    if (stance !== 'exploring') continue;
    for (const near of fields.relatedIds(id)) {
      add(near, 3, `You are already looking at ${fields.get(id).name}`);
    }
  }

  /* ---- what Aria has picked up in conversation ------------------------ */

  const remembered = memory.list(userId);
  for (const item of remembered) {
    if (item.confidence === 'low') continue;

    const words = item.content.toLowerCase();
    for (const field of fields.list()) {
      const name = field.name.toLowerCase();
      if (name.length > 3 && words.indexOf(name) !== -1) {
        add(
          field.id,
          item.confidence === 'high' ? 6 : 3,
          'It keeps coming up in what you tell Aria'
        );
      }
    }
  }

  return Array.from(scores.entries())
    .filter(([, row]) => row.points >= 3)
    .sort((a, b) => b[1].points - a[1].points)
    .slice(0, 6)
    .map(([id, row]) => ({
      field: fields.summary(fields.get(id)),
      // One reason, and the strongest. A list of four justifications reads
      // as a sales pitch rather than an observation.
      reason: row.reasons.sort((a, b) => b.points - a.points)[0].reason
    }));
}

/** Everything the Explore front page needs, in one request. */
function overview(userId, profile) {
  const stances = stanceMap(userId);
  const visits = SQL.visits.all(userId).slice(0, 6);

  const withStance = (stance) =>
    Object.entries(stances)
      .filter(([, value]) => value === stance)
      .map(([id]) => fields.summary(fields.get(id)))
      .filter(Boolean);

  return {
    categories: fields.CATEGORIES,
    fields: fields.list().map((field) =>
      Object.assign({}, field, { stance: stances[field.id] || null })
    ),
    saved: {
      interested: withStance('interested'),
      exploring: withStance('exploring'),
      'not-for-me': withStance('not-for-me')
    },
    recent: visits
      .map((row) => fields.summary(fields.get(row.field_id)))
      .filter(Boolean),
    suggestions: suggest(userId, profile)
  };
}

module.exports = { STANCES, stanceMap, setStance, recordVisit, suggest, overview };
