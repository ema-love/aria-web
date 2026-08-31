'use strict';

/**
 * Aria — practice
 *
 * A challenge belongs to one person, one topic and one moment. It is written
 * for them at a difficulty chosen from what is actually known — and then
 * stored, so coming back tomorrow finds the same challenge rather than a new
 * one they have to read from scratch.
 *
 * Three rules run through this file.
 *
 *   The answer never reaches the browser. What a good answer contains is kept
 *   server-side, and hints are handed over one at a time as they are asked
 *   for. Four staged hints delivered together are one hint.
 *
 *   Difficulty is a reading, not a rating. It moves on what somebody said
 *   about their own experience, what they said about this topic, how the last
 *   few attempts went, and what Aria has noticed them struggling with — and
 *   when it moves, it can say why.
 *
 *   A verdict is evidence of one attempt, not a measurement of ability.
 *   Nothing here averages them into a number.
 */

const { db, now } = require('./database');
const paths = require('./paths');
const memory = require('./memory');
const learning = require('./learning');
const { TYPES, TYPE_IDS } = require('./content/challenge-types');

const LEVELS = ['gentle', 'standard', 'stretch'];
const VERDICTS = ['right', 'close', 'off', 'walked'];

/** How many hints a challenge is written with, and the most anyone can take. */
const HINT_STAGES = 4;

const ANSWER_MAX = 8000;

const SQL = {
  byId: db.prepare('SELECT * FROM challenges WHERE id = ? AND user_id = ?'),
  latest: db.prepare(`
    SELECT * FROM challenges
     WHERE user_id = ? AND path_id = ? AND topic_id = ?
     ORDER BY id DESC LIMIT 1
  `),
  forTopic: db.prepare(`
    SELECT * FROM challenges
     WHERE user_id = ? AND path_id = ? AND topic_id = ?
     ORDER BY id DESC LIMIT 20
  `),
  recentOnPath: db.prepare(`
    SELECT type, difficulty, verdict, hints_taken FROM challenges
     WHERE user_id = ? AND path_id = ? AND verdict IS NOT NULL
     ORDER BY id DESC LIMIT 4
  `),
  all: db.prepare('SELECT * FROM challenges WHERE user_id = ? ORDER BY id DESC'),
  answered: db.prepare(`
    SELECT * FROM challenges WHERE user_id = ? AND verdict IS NOT NULL
     ORDER BY answered_at DESC
  `),
  create: db.prepare(`
    INSERT INTO challenges
      (user_id, path_id, topic_id, type, difficulty, pitch, prompt, starter,
       language, hints, expectation, hints_taken, created_at)
    VALUES
      (@user_id, @path_id, @topic_id, @type, @difficulty, @pitch, @prompt, @starter,
       @language, @hints, @expectation, 0, @ts)
  `),
  takeHint: db.prepare(
    'UPDATE challenges SET hints_taken = ? WHERE id = ? AND user_id = ?'
  ),
  answer: db.prepare(`
    UPDATE challenges
       SET answer = @answer, verdict = @verdict, feedback = @feedback, answered_at = @ts
     WHERE id = @id AND user_id = @user_id
  `),
  discard: db.prepare(
    'DELETE FROM challenges WHERE id = ? AND user_id = ? AND verdict IS NULL'
  ),
  countAll: db.prepare('SELECT COUNT(*) AS n FROM challenges WHERE user_id = ?')
};

/* ------------------------------------------------------------------ *
 * Difficulty
 * ------------------------------------------------------------------ */

const BASE_BY_EXPERIENCE = {
  new: 0,
  beginner: 0,
  some: 1,
  intermediate: 1,
  advanced: 2
};

/**
 * How hard to pitch this one, and why.
 *
 * Every adjustment carries a sentence, and the strongest one is shown to the
 * learner. Being told "this one is gentler because promises tripped you up
 * last time" is worth considerably more than silently getting an easier
 * question, and it is also checkable — they can disagree.
 */
function pitch(userId, pathId, topicId, profile, topic) {
  let level = BASE_BY_EXPERIENCE[profile && profile.experience];
  if (level === undefined) level = 1;

  const moves = [];

  /* ---- what they said about this topic ------------------------------- */

  const held = learning.progressMap(userId, pathId)[topicId];

  if (held && held.confidence === 'shaky') {
    level -= 1;
    moves.push({
      delta: -1,
      weight: 3,
      reason: 'You said this one still feels shaky, so this is pitched gently.'
    });
  } else if (held && held.confidence === 'solid') {
    level += 1;
    moves.push({
      delta: 1,
      weight: 2,
      reason: 'You said this one felt solid, so this is a harder one.'
    });
  }

  /* ---- how the last few went ----------------------------------------- */

  const recent = SQL.recentOnPath.all(userId, pathId).slice(0, 3);

  if (recent.length >= 2) {
    const missed = recent.filter((row) => row.verdict === 'off' || row.verdict === 'walked');
    const clean = recent.filter((row) => row.verdict === 'right' && row.hints_taken === 0);

    if (missed.length >= 2) {
      level -= 1;
      moves.push({
        delta: -1,
        weight: 4,
        reason: 'The last couple were rough going, so this one steps back a little.'
      });
    } else if (clean.length >= 2) {
      level += 1;
      moves.push({
        delta: 1,
        weight: 4,
        reason: 'You have been getting these without hints, so this one asks more.'
      });
    }
  }

  /* ---- what Aria has noticed ------------------------------------------ */

  const words = new Set(
    [topic.name, (topic.keywords || []).join(' ')]
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9+#]+/)
      .filter((word) => word.length > 3)
  );

  const struggles = memory
    .list(userId)
    .filter((item) => item.memory_type === 'struggle' && item.confidence !== 'low');

  for (const item of struggles) {
    const hit = item.content
      .toLowerCase()
      .split(/[^a-z0-9+#]+/)
      .some((word) => words.has(word));

    if (hit) {
      level -= 1;
      moves.push({
        delta: -1,
        weight: 5,
        reason: 'This is an area you have said trips you up, so it starts easier.'
      });
      break;
    }
  }

  const clamp = (n) => Math.max(0, Math.min(LEVELS.length - 1, n));

  const at = clamp(level);
  const from = clamp(BASE_BY_EXPERIENCE[profile && profile.experience] ?? 1);
  const shift = at - from;

  /*
   * The explanation has to be true of the result, not of the intention.
   *
   * Two things can cancel out, and a reading can push below gentle or above
   * stretch, where there is nowhere further to go. In either case the
   * difficulty did not actually move, and saying "this one steps back a
   * little" over a question pitched exactly where it would have been anyway
   * is a small lie that a learner can catch. So a reason is only given when
   * the level changed, and only from a move that pushed the way it changed.
   */
  const explains = moves
    .filter((move) => (shift < 0 ? move.delta < 0 : move.delta > 0))
    .sort((a, b) => b.weight - a.weight)[0];

  return {
    difficulty: LEVELS[at],
    reason: shift !== 0 && explains ? explains.reason : null
  };
}

/**
 * Which form to set.
 *
 * Drawn from the forms the path declares — a networking topic is never asked
 * to complete code — and avoiding whatever was used last on this topic, so
 * practising twice is practising two different things.
 */
function chooseType(userId, pathId, topicId, options) {
  const declared = paths.challengeForms(pathId).filter((id) => TYPES[id]);
  if (!declared.length) return null;

  // A form the learner asked for outright wins, whatever else would fit.
  const wanted = options && options.type;
  if (wanted && declared.indexOf(wanted) !== -1) return wanted;

  // The form has to be able to carry the difficulty. "Build something small"
  // is not a gentle first exercise however gently it is written, and asking a
  // beginner to spend an evening on one is how people stop.
  const difficulty = (options && options.difficulty) || 'standard';
  const fitting = declared.filter((id) => TYPES[id].suits.indexOf(difficulty) !== -1);
  const available = fitting.length ? fitting : declared;

  const past = SQL.forTopic.all(userId, pathId, topicId).map((row) => row.type);
  const fresh = available.filter((id) => past.indexOf(id) === -1);
  const pool = fresh.length ? fresh : available.filter((id) => id !== past[0]);
  const from = pool.length ? pool : available;

  return from[Math.floor(Math.random() * from.length)];
}

/* ------------------------------------------------------------------ *
 * Reading and writing
 * ------------------------------------------------------------------ */

/**
 * What the browser is allowed to see.
 *
 * `expectation` is the answer and never leaves. `hints` is trimmed to what has
 * actually been asked for — the rest of the ladder stays here.
 */
function present(row) {
  if (!row) return null;

  let hints = [];
  try {
    hints = JSON.parse(row.hints);
  } catch {
    hints = [];
  }

  return {
    id: row.id,
    path_id: row.path_id,
    topic_id: row.topic_id,
    type: row.type,
    type_label: (TYPES[row.type] && TYPES[row.type].label) || row.type,
    answer_as: (TYPES[row.type] && TYPES[row.type].answer) || 'prose',
    difficulty: row.difficulty,
    pitch: row.pitch,
    prompt: row.prompt,
    starter: row.starter,
    language: row.language,
    hints: hints.slice(0, row.hints_taken),
    hints_taken: row.hints_taken,
    hints_left: Math.max(0, Math.min(hints.length, HINT_STAGES) - row.hints_taken),
    answer: row.answer,
    verdict: row.verdict,
    feedback: row.feedback,
    created_at: row.created_at,
    answered_at: row.answered_at
  };
}

function find(userId, id) {
  const number = Number(id);
  if (!Number.isInteger(number) || number < 1) return null;
  return SQL.byId.get(number, userId) || null;
}

function latest(userId, pathId, topicId) {
  return SQL.latest.get(userId, pathId, topicId) || null;
}

function forTopic(userId, pathId, topicId) {
  return SQL.forTopic.all(userId, pathId, topicId);
}

/** Stores a freshly written challenge. Returns it in the form the browser gets. */
function create(userId, pathId, topicId, written) {
  const hints = (written.hints || []).slice(0, HINT_STAGES).map((hint) => String(hint));

  const result = SQL.create.run({
    user_id: userId,
    path_id: pathId,
    topic_id: topicId,
    type: written.type,
    difficulty: LEVELS.indexOf(written.difficulty) === -1 ? 'standard' : written.difficulty,
    pitch: written.pitch || null,
    prompt: written.prompt,
    starter: written.starter || null,
    language: written.language || null,
    hints: JSON.stringify(hints),
    expectation: written.expectation || null,
    ts: now()
  });

  return SQL.byId.get(Number(result.lastInsertRowid), userId);
}

/**
 * Hands over the next hint, and only the next one.
 *
 * Returns null when the ladder is finished — at which point the walkthrough is
 * the honest next step rather than a fifth nudge.
 */
function takeHint(userId, id) {
  const row = find(userId, id);
  if (!row) return null;

  let hints = [];
  try {
    hints = JSON.parse(row.hints);
  } catch {
    hints = [];
  }

  const available = Math.min(hints.length, HINT_STAGES);
  if (row.hints_taken >= available) return { row, hint: null, exhausted: true };

  SQL.takeHint.run(row.hints_taken + 1, row.id, userId);

  return {
    row: SQL.byId.get(row.id, userId),
    hint: hints[row.hints_taken],
    exhausted: row.hints_taken + 1 >= available
  };
}

function record(userId, id, answer, marked) {
  const verdict = VERDICTS.indexOf(marked.verdict) === -1 ? 'close' : marked.verdict;

  SQL.answer.run({
    id: Number(id),
    user_id: userId,
    answer: String(answer || '').slice(0, ANSWER_MAX),
    verdict,
    feedback: String(marked.feedback || ''),
    ts: now()
  });

  return SQL.byId.get(Number(id), userId);
}

/** Throws an unanswered challenge away. An answered one is a record and stays. */
function discard(userId, id) {
  return SQL.discard.run(Number(id), userId).changes > 0;
}

function all(userId) {
  return SQL.all.all(userId);
}

function answered(userId) {
  return SQL.answered.all(userId);
}

function count(userId) {
  return SQL.countAll.get(userId).n;
}

module.exports = {
  TYPES,
  TYPE_IDS,
  LEVELS,
  VERDICTS,
  HINT_STAGES,
  ANSWER_MAX,
  pitch,
  chooseType,
  present,
  find,
  latest,
  forTopic,
  create,
  takeHint,
  record,
  discard,
  all,
  answered,
  count
};
