'use strict';

/**
 * Aria — learning, per person
 *
 * Where somebody is inside the curriculum: what they started, where they
 * stopped, what they finished, and how solid they said it felt.
 *
 * Two rules run through all of it.
 *
 *   Finishing is not understanding. Everything here records that a topic was
 *   worked through; confidence is a separate column, it is the person's own
 *   word, and nothing in the app infers it on their behalf.
 *
 *   Suggestions carry their reason. A path is never put in front of somebody
 *   without a sentence saying why it is there.
 */

const { db, now } = require('./database');
const paths = require('./paths');
const fields = require('./fields');
const memory = require('./memory');
const explore = require('./explore');
const { CATALOGUE } = require('./validate');

const CONFIDENCE = ['shaky', 'getting-there', 'solid'];

/**
 * Option ids turned back into the words the person actually saw.
 *
 * A reason that says "it goes with Frontend, which you said interested you"
 * can be checked by the reader against their own memory. One that says "it
 * matches your profile" cannot.
 */
const LABELS = {};
for (const [key, list] of Object.entries(CATALOGUE)) {
  if (!Array.isArray(list)) continue;
  LABELS[key] = new Map(list.map((item) => [item.id, item.label]));
}

const label = (key, id) => (LABELS[key] && LABELS[key].get(id)) || id;

/** As much of one lesson as is worth keeping. Older turns fall off the end. */
const TURNS_KEPT = 40;
const TURN_MAX = 12000;

const SQL = {
  enrolments: db.prepare(
    'SELECT * FROM path_enrolments WHERE user_id = ? ORDER BY updated_at DESC'
  ),
  enrolment: db.prepare(
    'SELECT * FROM path_enrolments WHERE user_id = ? AND path_id = ?'
  ),
  enrol: db.prepare(`
    INSERT INTO path_enrolments
      (user_id, path_id, start_topic_id, current_topic_id, started_at, updated_at)
    VALUES (@user_id, @path_id, @start_topic_id, @current_topic_id, @ts, @ts)
    ON CONFLICT(user_id, path_id) DO NOTHING
  `),
  setCurrent: db.prepare(`
    UPDATE path_enrolments SET current_topic_id = ?, updated_at = ?
     WHERE user_id = ? AND path_id = ?
  `),
  setStart: db.prepare(`
    UPDATE path_enrolments SET start_topic_id = ?, updated_at = ?
     WHERE user_id = ? AND path_id = ?
  `),
  leave: db.prepare('DELETE FROM path_enrolments WHERE user_id = ? AND path_id = ?'),

  progress: db.prepare(
    'SELECT * FROM topic_progress WHERE user_id = ? AND path_id = ?'
  ),
  topic: db.prepare(
    'SELECT * FROM topic_progress WHERE user_id = ? AND path_id = ? AND topic_id = ?'
  ),
  open: db.prepare(`
    INSERT INTO topic_progress (user_id, path_id, topic_id, done, opened_at, updated_at)
    VALUES (@user_id, @path_id, @topic_id, 0, @ts, @ts)
    ON CONFLICT(user_id, path_id, topic_id) DO UPDATE SET updated_at = @ts
  `),
  mark: db.prepare(`
    UPDATE topic_progress
       SET done = @done,
           completed_at = @completed_at,
           updated_at = @ts
     WHERE user_id = @user_id AND path_id = @path_id AND topic_id = @topic_id
  `),
  confide: db.prepare(`
    UPDATE topic_progress SET confidence = @confidence, updated_at = @ts
     WHERE user_id = @user_id AND path_id = @path_id AND topic_id = @topic_id
  `),
  dropProgress: db.prepare('DELETE FROM topic_progress WHERE user_id = ? AND path_id = ?'),

  turns: db.prepare(`
    SELECT id, role, kind, content, created_at FROM lesson_turns
     WHERE user_id = ? AND path_id = ? AND topic_id = ? ORDER BY id
  `),
  addTurn: db.prepare(`
    INSERT INTO lesson_turns (user_id, path_id, topic_id, role, kind, content, created_at)
    VALUES (@user_id, @path_id, @topic_id, @role, @kind, @content, @ts)
  `),
  trimTurns: db.prepare(`
    DELETE FROM lesson_turns
     WHERE user_id = @user_id AND path_id = @path_id AND topic_id = @topic_id
       AND id NOT IN (
         SELECT id FROM lesson_turns
          WHERE user_id = @user_id AND path_id = @path_id AND topic_id = @topic_id
          ORDER BY id DESC LIMIT @keep
       )
  `),
  dropTurn: db.prepare('DELETE FROM lesson_turns WHERE id = ? AND user_id = ?'),
  dropTurns: db.prepare('DELETE FROM lesson_turns WHERE user_id = ? AND path_id = ?'),
  dropTopicTurns: db.prepare(
    'DELETE FROM lesson_turns WHERE user_id = ? AND path_id = ? AND topic_id = ?'
  )
};

/* ------------------------------------------------------------------ *
 * Starting, leaving, moving
 * ------------------------------------------------------------------ */

/**
 * Starts a path, or returns the one already underway.
 *
 * Where it starts depends on what they said about their experience — and the
 * choice is recorded, because progress afterwards is measured against what
 * they took on rather than against the whole path.
 */
function start(userId, pathId, profile) {
  if (!paths.exists(pathId)) return null;

  const held = SQL.enrolment.get(userId, pathId);
  if (held) return held;

  const from = paths.suggestedStart(pathId, profile && profile.experience);
  const ts = now();

  SQL.enrol.run({
    user_id: userId,
    path_id: pathId,
    start_topic_id: from.topic_id,
    current_topic_id: from.topic_id,
    ts
  });

  return SQL.enrolment.get(userId, pathId);
}

/** Leaves a path and forgets the work in it. Only ever from an explicit ask. */
const leave = db.transaction((userId, pathId) => {
  SQL.dropTurns.run(userId, pathId);
  SQL.dropProgress.run(userId, pathId);
  return SQL.leave.run(userId, pathId).changes > 0;
});

function enrolment(userId, pathId) {
  return SQL.enrolment.get(userId, pathId) || null;
}

/**
 * Opening a topic is not the same as finishing it, so it records only that
 * they were here — and moves the bookmark, which is what makes Continue land
 * where they actually stopped.
 */
const open = db.transaction((userId, pathId, topicId) => {
  const ts = now();
  SQL.open.run({ user_id: userId, path_id: pathId, topic_id: topicId, ts });
  if (SQL.enrolment.get(userId, pathId)) SQL.setCurrent.run(topicId, ts, userId, pathId);
});

/**
 * Marks a topic done or not done, and optionally records how solid it felt.
 *
 * Finishing something earlier than where they chose to begin means they
 * decided not to skip it after all, so the plan grows backwards to include it.
 */
const mark = db.transaction((userId, pathId, topicId, changes) => {
  const ts = now();

  SQL.open.run({ user_id: userId, path_id: pathId, topic_id: topicId, ts });

  if (typeof changes.done === 'boolean') {
    SQL.mark.run({
      user_id: userId,
      path_id: pathId,
      topic_id: topicId,
      done: changes.done ? 1 : 0,
      completed_at: changes.done ? ts : null,
      ts
    });
  }

  if (changes.confidence !== undefined) {
    SQL.confide.run({
      user_id: userId,
      path_id: pathId,
      topic_id: topicId,
      confidence: CONFIDENCE.indexOf(changes.confidence) === -1 ? null : changes.confidence,
      ts
    });
  }

  const held = SQL.enrolment.get(userId, pathId);
  if (held && changes.done) {
    const order = paths.sequence(pathId);
    const at = order.findIndex((entry) => entry.topic_id === topicId);
    const startAt = order.findIndex((entry) => entry.topic_id === held.start_topic_id);
    if (at !== -1 && startAt !== -1 && at < startAt) {
      SQL.setStart.run(topicId, ts, userId, pathId);
    }
  }

  return SQL.topic.get(userId, pathId, topicId);
});

/* ------------------------------------------------------------------ *
 * Where they are
 * ------------------------------------------------------------------ */

function progressMap(userId, pathId) {
  const map = {};
  for (const row of SQL.progress.all(userId, pathId)) map[row.topic_id] = row;
  return map;
}

/**
 * A path with this person's position in it.
 *
 * `planned` is the part they took on. Topics before their starting point are
 * still there and still count when finished, but they are not owed.
 */
function pathProgress(userId, pathId) {
  const held = SQL.enrolment.get(userId, pathId);
  const order = paths.sequence(pathId);
  const done = progressMap(userId, pathId);

  const startAt = held
    ? Math.max(0, order.findIndex((entry) => entry.topic_id === held.start_topic_id))
    : 0;

  const finished = (id) => Boolean(done[id] && done[id].done);

  const planned = order.slice(startAt);
  const plannedDone = planned.filter((entry) => finished(entry.topic_id));

  /*
   * Where Continue goes.
   *
   * The bookmark wins whenever it points at something unfinished — including
   * a topic they have never opened, which is exactly the state a path is in
   * the moment it is started. Only once the bookmarked topic is finished does
   * this look forward for the next unfinished one.
   */
  const current = held && held.current_topic_id;
  const currentAt = current ? order.findIndex((entry) => entry.topic_id === current) : -1;

  let next = null;

  if (currentAt !== -1 && !finished(current)) {
    next = order[currentAt];
  } else {
    next =
      planned.find((entry) => order.indexOf(entry) > currentAt && !finished(entry.topic_id)) ||
      planned.find((entry) => !finished(entry.topic_id)) ||
      null;
  }

  const modules = {};
  for (const entry of order) {
    if (!modules[entry.module_id]) modules[entry.module_id] = { total: 0, done: 0 };
    modules[entry.module_id].total++;
    if (finished(entry.topic_id)) modules[entry.module_id].done++;
  }

  return {
    started: Boolean(held),
    started_at: held ? held.started_at : null,
    updated_at: held ? held.updated_at : null,
    start_topic_id: held ? held.start_topic_id : null,
    current_topic_id: current || null,
    planned_total: planned.length,
    planned_done: plannedDone.length,
    total: order.length,
    done: order.filter((entry) => finished(entry.topic_id)).length,
    finished: Boolean(held) && planned.length > 0 && plannedDone.length === planned.length,
    next: next,
    modules: modules,
    topics: done
  };
}

/**
 * What to say on Home and at the top of Learn.
 *
 * Deterministic — the same state always produces the same sentence. This is
 * Aria reading back where you stopped, not guessing at it, and it costs
 * nothing to produce.
 */
function resume(userId) {
  const held = SQL.enrolments.all(userId);
  if (!held.length) return null;

  const row = held[0];
  const path = paths.get(row.path_id);
  if (!path) return null;

  const progress = pathProgress(userId, row.path_id);
  const order = paths.sequence(row.path_id);
  const done = progress.topics;

  if (progress.finished) {
    return {
      path: paths.summary(path),
      line: `You finished ${path.name}. Worth picking the next one when you feel like it.`,
      finished: true,
      next: null
    };
  }

  // The last thing they actually completed is a better landmark than the last
  // thing they opened — "we stopped after promises" means promises landed.
  const completed = order.filter((entry) => done[entry.topic_id] && done[entry.topic_id].done);
  const last = completed.length ? completed[completed.length - 1] : null;

  // The card names the path above this line, so the line does not repeat it.
  // Topic names are used as written: lowercasing them would turn "JSON is
  // text, not an object" into something nobody would say.
  let line;
  if (last) {
    line = `Last time we stopped after ${last.name}.`;
  } else if (progress.current_topic_id) {
    const current = order.find((entry) => entry.topic_id === progress.current_topic_id);
    line = current
      ? `You were partway into ${current.name}.`
      : 'You started this one and haven’t opened anything in it yet.';
  } else {
    line = 'You started this one and haven’t opened anything in it yet.';
  }

  return {
    path: paths.summary(path),
    line: line,
    finished: false,
    next: progress.next
  };
}

/* ------------------------------------------------------------------ *
 * The lesson
 * ------------------------------------------------------------------ */

function turns(userId, pathId, topicId) {
  return SQL.turns.all(userId, pathId, topicId);
}

const addTurn = db.transaction((userId, pathId, topicId, role, kind, content) => {
  const ts = now();

  SQL.addTurn.run({
    user_id: userId,
    path_id: pathId,
    topic_id: topicId,
    role: role,
    kind: String(kind || 'reply').slice(0, 24),
    content: String(content || '').slice(0, TURN_MAX),
    ts
  });

  SQL.trimTurns.run({
    user_id: userId,
    path_id: pathId,
    topic_id: topicId,
    keep: TURNS_KEPT
  });

  return SQL.turns.all(userId, pathId, topicId).slice(-1)[0];
});

function clearLesson(userId, pathId, topicId) {
  return SQL.dropTopicTurns.run(userId, pathId, topicId).changes;
}

/**
 * Takes one turn back out.
 *
 * Used when Aria never got a word out: the request is not left sitting in the
 * lesson with nothing underneath it. Scoped by user id as well as turn id, so
 * knowing a number is not enough to edit somebody else's lesson.
 */
function clearTurn(userId, turnId) {
  return SQL.dropTurn.run(turnId, userId).changes > 0;
}

/* ------------------------------------------------------------------ *
 * What to suggest
 * ------------------------------------------------------------------ */

/**
 * Paths worth a look, each with the strongest reason it is here.
 *
 * Drawn from the same four sources Explore uses — what they said at signup,
 * where they have been reading, what they took a view on, and what Aria has
 * picked up in conversation — because those are the only things the app
 * actually knows.
 */
function suggest(userId, profile) {
  const held = new Set(SQL.enrolments.all(userId).map((row) => row.path_id));
  const scores = new Map();

  const add = (pathId, points, reason) => {
    if (!paths.exists(pathId) || held.has(pathId)) return;
    if (!scores.has(pathId)) scores.set(pathId, { points: 0, reasons: [] });

    const row = scores.get(pathId);
    row.points += points;
    if (reason) row.reasons.push({ points, reason });
  };

  const p = profile || {};
  const interests = (p.interests || []).filter((id) => id !== 'not-sure');

  for (const path of paths.list()) {
    const full = paths.get(path.id);

    // A reason of last resort, carrying no weight of its own: it never gets a
    // path suggested, it only stops four suggestions from repeating the same
    // sentence when the person's profile supports only one or two.
    if (full.because) add(path.id, 0, full.because);

    for (const id of interests) {
      if ((full.interests || []).indexOf(id) !== -1) {
        add(path.id, 4, `It goes with ${label('interests', id)}, which you said interested you`);
      }
    }

    for (const id of p.goals || []) {
      if ((full.goals || []).indexOf(id) !== -1) {
        add(
          path.id,
          2,
          `You came here to ${String(label('goals', id)).toLowerCase()}, and this is one way in`
        );
      }
    }

    if (p.primary_field && p.primary_field !== 'still-exploring') {
      if ((full.fields || []).indexOf(p.primary_field) !== -1) {
        add(
          path.id,
          5,
          `Groundwork for ${label('primaryField', p.primary_field)}, where you are pointed`
        );
      }
    }
  }

  /* ---- where they have actually been looking ------------------------- */

  const stances = explore.stanceMap(userId);
  for (const [fieldId, stance] of Object.entries(stances)) {
    if (stance === 'not-for-me') continue;

    const field = fields.get(fieldId);
    if (!field) continue;

    for (const path of paths.forField(fieldId)) {
      add(
        path.id,
        stance === 'interested' ? 4 : 3,
        stance === 'interested'
          ? `You marked ${field.name} as interesting, and this leads into it`
          : `You are already exploring ${field.name}, and this leads into it`
      );
    }
  }

  /* ---- what Aria has picked up ---------------------------------------- */

  for (const item of memory.list(userId)) {
    if (item.confidence === 'low') continue;

    const words = item.content.toLowerCase();
    for (const path of paths.list()) {
      const name = path.name.toLowerCase();
      const first = name.split(' ')[0];

      if (words.indexOf(name) !== -1 || (first.length > 4 && words.indexOf(first) !== -1)) {
        add(path.id, item.confidence === 'high' ? 6 : 3, 'It keeps coming up in what you tell Aria');
      }
    }
  }

  // Four suggestions that all say the same sentence read as a template rather
  // than as observations, and the strongest reason for one path is very often
  // the strongest reason for its neighbours. So a reason already used gives
  // way to the next-best one this path has — still true, just not a chorus.
  const used = new Set();

  return Array.from(scores.entries())
    .filter(([, row]) => row.points >= 3)
    .sort((a, b) => b[1].points - a[1].points)
    .slice(0, 4)
    .map(([id, row]) => {
      const ranked = row.reasons.slice().sort((a, b) => b.points - a.points);
      const fresh = ranked.find((entry) => !used.has(entry.reason));
      const chosen = (fresh || ranked[0]).reason;

      used.add(chosen);

      return { path: paths.summary(paths.get(id)), reason: chosen };
    });
}

/**
 * Every path this person has started, with where they are in it.
 *
 * Learn shows it as what is underway; Progress counts it. One reading, so the
 * two can never disagree about how far along something is.
 */
function pathSummaries(userId) {
  return SQL.enrolments
    .all(userId)
    .map((row) => {
      const path = paths.get(row.path_id);
      if (!path) return null;
      return {
        path: paths.summary(path),
        progress: pathProgress(userId, row.path_id)
      };
    })
    .filter(Boolean);
}

/** Everything the Learn front page needs, in one request. */
function overview(userId, profile) {
  return {
    resume: resume(userId),
    underway: pathSummaries(userId),
    suggestions: suggest(userId, profile),
    // The whole library, including what is already underway or suggested
    // above. Somebody who wants to browse should not have to work out which
    // shelf a path was filed on, and search has to reach all of it.
    catalogue: paths.list()
  };
}

module.exports = {
  CONFIDENCE,
  start,
  leave,
  enrolment,
  open,
  mark,
  progressMap,
  pathProgress,
  pathSummaries,
  resume,
  turns,
  addTurn,
  clearLesson,
  clearTurn,
  suggest,
  overview
};
