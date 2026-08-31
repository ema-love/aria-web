'use strict';

/**
 * Aria — progress
 *
 * Everything on this page is derived from work that actually happened. There
 * is no points table, no level, no percentage and no streak counter kept in a
 * column somewhere — every number here is a count of rows that exist because
 * somebody did something.
 *
 * That is a design decision rather than a shortcut. A stored score drifts from
 * the thing it claims to measure, and it invites being optimised. A count of
 * finished topics cannot lie about how many topics were finished.
 *
 * The one thing this file is careful about is not blurring three different
 * kinds of claim together:
 *
 *   what they said     — confidence they typed in themselves
 *   what they showed   — how attempts at practice were marked
 *   what Aria noticed  — readings from conversation, held lightly
 *
 * They are kept in separate lists all the way to the screen, because an
 * average of the three would be a number with no meaning at all.
 */

const { db } = require('./database');
const paths = require('./paths');
const fields = require('./fields');
const learning = require('./learning');
const challenges = require('./challenges');
const memory = require('./memory');

/** A streak below this is a coincidence, not a habit. */
const STREAK_FLOOR = 3;

const ACTIVITY_SHOWN = 24;

const SQL = {
  /*
   * One timeline out of five tables. Nothing is written specially for this —
   * the record already exists in each place, and duplicating it into an events
   * table would give it a second chance to be wrong.
   */
  activity: db.prepare(`
    SELECT 'topic' AS kind, path_id AS a, topic_id AS b, NULL AS c, completed_at AS at
      FROM topic_progress
     WHERE user_id = @user AND done = 1 AND completed_at IS NOT NULL
    UNION ALL
    SELECT 'challenge', path_id, topic_id, verdict, answered_at
      FROM challenges
     WHERE user_id = @user AND answered_at IS NOT NULL
    UNION ALL
    SELECT 'path', path_id, NULL, NULL, started_at
      FROM path_enrolments
     WHERE user_id = @user
    UNION ALL
    SELECT 'field', field_id, NULL, stance, updated_at
      FROM field_interests
     WHERE user_id = @user
    UNION ALL
    SELECT 'conversation', CAST(id AS TEXT), NULL, title, updated_at
      FROM conversations
     WHERE user_id = @user
     ORDER BY at DESC
  `),
  confidences: db.prepare(`
    SELECT path_id, topic_id, confidence, updated_at FROM topic_progress
     WHERE user_id = ? AND confidence IS NOT NULL
     ORDER BY updated_at DESC
  `),
  firstField: db.prepare(
    'SELECT field_id, stance, MIN(created_at) AS at FROM field_interests WHERE user_id = ?'
  ),
  firstPath: db.prepare(
    'SELECT path_id, MIN(started_at) AS at FROM path_enrolments WHERE user_id = ?'
  ),
  firstTopic: db.prepare(`
    SELECT path_id, topic_id, MIN(completed_at) AS at FROM topic_progress
     WHERE user_id = ? AND done = 1 AND completed_at IS NOT NULL
  `),
  firstChallenge: db.prepare(`
    SELECT path_id, topic_id, type, MIN(answered_at) AS at FROM challenges
     WHERE user_id = ? AND answered_at IS NOT NULL
  `),
  firstLanded: db.prepare(`
    SELECT path_id, topic_id, type, MIN(answered_at) AS at FROM challenges
     WHERE user_id = ? AND verdict = 'right'
  `),
  firstDebugged: db.prepare(`
    SELECT path_id, topic_id, type, MIN(answered_at) AS at FROM challenges
     WHERE user_id = ? AND verdict = 'right' AND type IN ('debug', 'fix-bug')
  `),
  conversations: db.prepare('SELECT COUNT(*) AS n FROM conversations WHERE user_id = ?'),
  stances: db.prepare('SELECT COUNT(*) AS n FROM field_interests WHERE user_id = ?')
};

/* ------------------------------------------------------------------ *
 * Naming things
 * ------------------------------------------------------------------ */

const topicName = (pathId, topicId) => {
  const found = paths.topic(pathId, topicId);
  return found ? found.topic.name : null;
};

const pathName = (pathId) => {
  const path = paths.get(pathId);
  return path ? path.name : null;
};

const fieldName = (fieldId) => {
  const field = fields.get(fieldId);
  return field ? field.name : null;
};

const VERDICT_WORDS = {
  right: 'landed it',
  close: 'came close',
  off: 'went the other way',
  walked: 'asked to be walked through it'
};

const STANCE_WORDS = {
  interested: 'Marked as interesting',
  exploring: 'Started exploring',
  'not-for-me': 'Ruled out'
};

/**
 * The timeline.
 *
 * Each entry is split into what was done and what it was done to, rather than
 * assembled into one sentence here. A title beginning with an article — "A
 * program waiting to be asked" — turns "Practised A program waiting to be
 * asked" into something nobody would say out loud, and separating the two
 * lets the page set the subject apart instead of hiding the seam.
 *
 * Rows naming content that no longer exists are dropped rather than shown as
 * an id: the curriculum is code, so a renamed topic should quietly vanish from
 * history rather than turn it into a bug report.
 */
function activity(userId) {
  const rows = SQL.activity.all({ user: userId });
  const out = [];

  for (const row of rows) {
    if (!row.at) continue;

    if (row.kind === 'topic') {
      const name = topicName(row.a, row.b);
      if (!name) continue;
      out.push({
        kind: 'topic',
        at: row.at,
        action: 'Worked through',
        subject: name,
        note: null,
        where: pathName(row.a),
        href: `#/learn/${row.a}/${row.b}`
      });
    } else if (row.kind === 'challenge') {
      const name = topicName(row.a, row.b);
      if (!name) continue;
      out.push({
        kind: 'challenge',
        at: row.at,
        tone: row.c,
        action: 'Practised',
        subject: name,
        note: VERDICT_WORDS[row.c] || 'attempted it',
        where: pathName(row.a),
        href: `#/learn/${row.a}/${row.b}`
      });
    } else if (row.kind === 'path') {
      const name = pathName(row.a);
      if (!name) continue;
      out.push({
        kind: 'path',
        at: row.at,
        action: 'Started',
        subject: name,
        note: null,
        where: null,
        href: `#/learn/${row.a}`
      });
    } else if (row.kind === 'field') {
      const name = fieldName(row.a);
      if (!name) continue;
      out.push({
        kind: 'field',
        at: row.at,
        action: STANCE_WORDS[row.c] || 'Took a view on',
        subject: name,
        note: null,
        where: null,
        href: `#/explore/${row.a}`
      });
    } else if (row.kind === 'conversation') {
      out.push({
        kind: 'conversation',
        at: row.at,
        action: 'Talked about',
        subject: row.c,
        note: null,
        where: null,
        href: '#/chat'
      });
    }
  }

  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/* ------------------------------------------------------------------ *
 * Streak
 * ------------------------------------------------------------------ */

const dayOf = (iso) => String(iso).slice(0, 10);

/**
 * Consecutive days with something on them.
 *
 * Reported only past a floor, and never as a thing to protect: nobody is told
 * they are about to lose anything, and there is no counter to keep alive. It
 * is an observation about the last fortnight, not a mechanic.
 */
function streak(events) {
  const days = Array.from(new Set(events.map((event) => dayOf(event.at)))).sort();
  if (!days.length) return null;

  const asNumber = (day) => Date.parse(day + 'T00:00:00Z') / 86400000;

  let best = 1;
  let run = 1;
  let current = 1;

  for (let i = 1; i < days.length; i++) {
    run = asNumber(days[i]) - asNumber(days[i - 1]) === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }

  // A run is only "current" if it reaches today or yesterday.
  const today = Math.floor(Date.now() / 86400000);
  const last = asNumber(days[days.length - 1]);

  if (today - last > 1) {
    current = 0;
  } else {
    current = 1;
    for (let i = days.length - 1; i > 0; i--) {
      if (asNumber(days[i]) - asNumber(days[i - 1]) === 1) current++;
      else break;
    }
  }

  if (best < STREAK_FLOOR) return null;

  return { current, best, days: days.length };
}

/* ------------------------------------------------------------------ *
 * Milestones
 * ------------------------------------------------------------------ */

/**
 * Firsts, derived rather than awarded.
 *
 * Nothing is stored when they happen, so nothing can be missed by a bug in
 * the code that was supposed to notice, and nothing needs backfilling for
 * people who did the thing before the feature existed.
 *
 * Restrained on purpose: a dated line each, no badge, no confetti, and none
 * for turning up.
 */
function milestones(userId) {
  const out = [];

  const add = (kind, at, title, detail, href) => {
    if (!at) return;
    out.push({ kind, at, title, detail, href: href || null });
  };

  const field = SQL.firstField.get(userId);
  if (field && field.at) {
    add(
      'first-field',
      field.at,
      'First view taken on a field',
      fieldName(field.field_id),
      `#/explore/${field.field_id}`
    );
  }

  const path = SQL.firstPath.get(userId);
  if (path && path.at) {
    add('first-path', path.at, 'First path started', pathName(path.path_id), `#/learn/${path.path_id}`);
  }

  const topic = SQL.firstTopic.get(userId);
  if (topic && topic.at) {
    add(
      'first-topic',
      topic.at,
      'First topic worked through',
      topicName(topic.path_id, topic.topic_id),
      `#/learn/${topic.path_id}/${topic.topic_id}`
    );
  }

  const attempt = SQL.firstChallenge.get(userId);
  if (attempt && attempt.at) {
    add(
      'first-challenge',
      attempt.at,
      'First challenge attempted',
      topicName(attempt.path_id, attempt.topic_id),
      `#/learn/${attempt.path_id}/${attempt.topic_id}`
    );
  }

  const landed = SQL.firstLanded.get(userId);
  if (landed && landed.at) {
    add(
      'first-landed',
      landed.at,
      'First challenge landed',
      topicName(landed.path_id, landed.topic_id),
      `#/learn/${landed.path_id}/${landed.topic_id}`
    );
  }

  const debugged = SQL.firstDebugged.get(userId);
  if (debugged && debugged.at) {
    add(
      'first-debugged',
      debugged.at,
      'First debugging challenge solved',
      topicName(debugged.path_id, debugged.topic_id),
      `#/learn/${debugged.path_id}/${debugged.topic_id}`
    );
  }

  // A finished path has no column of its own — it is a property of the
  // progress, so it is asked for rather than remembered.
  for (const row of learning.pathSummaries(userId)) {
    if (!row.progress.finished) continue;
    add(
      'first-path-finished',
      row.progress.updated_at,
      'First path finished',
      row.path.name,
      `#/learn/${row.path.id}`
    );
  }

  return out
    .sort((a, b) => (a.at < b.at ? -1 : 1))
    .filter((item, index, list) => list.findIndex((other) => other.kind === item.kind) === index);
}

/* ------------------------------------------------------------------ *
 * The three kinds of claim
 * ------------------------------------------------------------------ */

/**
 * What they said, what they showed, and what Aria noticed — kept apart.
 *
 * The spec for this app is explicit that these must not be blurred, and it is
 * right: they are evidence of very different strength. A confidence chip is a
 * feeling on a Tuesday. Two marked challenges are two marked challenges. A
 * memory is a reading Aria might have got wrong, and it says so.
 */
function standing(userId) {
  const said = SQL.confidences.all(userId)
    .map((row) => ({
      confidence: row.confidence,
      topic: topicName(row.path_id, row.topic_id),
      path: pathName(row.path_id),
      href: `#/learn/${row.path_id}/${row.topic_id}`,
      at: row.updated_at
    }))
    .filter((row) => row.topic);

  const byTopic = new Map();

  for (const row of challenges.answered(userId)) {
    const name = topicName(row.path_id, row.topic_id);
    if (!name) continue;

    const key = row.path_id + '/' + row.topic_id;
    if (!byTopic.has(key)) {
      byTopic.set(key, {
        topic: name,
        path: pathName(row.path_id),
        href: `#/learn/${row.path_id}/${row.topic_id}`,
        attempts: 0,
        landed: 0,
        close: 0,
        at: row.answered_at
      });
    }

    const entry = byTopic.get(key);
    entry.attempts++;
    if (row.verdict === 'right') entry.landed++;
    if (row.verdict === 'close') entry.close++;
    if (row.answered_at > entry.at) entry.at = row.answered_at;
  }

  const noticed = memory
    .list(userId)
    .filter((item) => ['skill', 'struggle', 'milestone', 'interest'].indexOf(item.memory_type) !== -1)
    .map((item) => ({
      type: item.memory_type,
      content: item.content,
      confidence: item.confidence,
      at: item.updated_at
    }));

  return {
    said,
    showed: Array.from(byTopic.values()).sort((a, b) => (a.at < b.at ? 1 : -1)),
    noticed
  };
}

/* ------------------------------------------------------------------ *
 * Practice
 * ------------------------------------------------------------------ */

/**
 * How practice has gone, as counts of what happened.
 *
 * No percentage and no grade. "Four landed, two came close, one you asked to
 * be walked through" is a description; "71%" is a claim about somebody's
 * ability made out of seven data points.
 */
function practice(userId) {
  const rows = challenges.answered(userId);

  const tally = { right: 0, close: 0, off: 0, walked: 0 };
  const forms = new Map();

  for (const row of rows) {
    tally[row.verdict] = (tally[row.verdict] || 0) + 1;

    if (!forms.has(row.type)) {
      forms.set(row.type, {
        id: row.type,
        label: (challenges.TYPES[row.type] && challenges.TYPES[row.type].label) || row.type,
        attempted: 0,
        landed: 0
      });
    }

    const form = forms.get(row.type);
    form.attempted++;
    if (row.verdict === 'right') form.landed++;
  }

  return {
    attempted: rows.length,
    unfinished: challenges.count(userId) - rows.length,
    tally,
    forms: Array.from(forms.values()).sort((a, b) => b.attempted - a.attempted),
    hardest: rows.filter((row) => row.difficulty === 'stretch' && row.verdict === 'right').length
  };
}

/* ------------------------------------------------------------------ *
 * The page
 * ------------------------------------------------------------------ */

function overview(userId) {
  const events = activity(userId);
  const enrolled = learning.pathSummaries(userId);
  const practised = practice(userId);

  const topicsDone = enrolled.reduce((total, row) => total + row.progress.done, 0);

  return {
    // Counts of things that happened, not a score made out of them.
    standing: {
      paths_started: enrolled.length,
      paths_finished: enrolled.filter((row) => row.progress.finished).length,
      topics_done: topicsDone,
      challenges_attempted: practised.attempted,
      fields_marked: SQL.stances.get(userId).n,
      conversations: SQL.conversations.get(userId).n
    },
    paths: enrolled,
    practice: practised,
    evidence: standing(userId),
    milestones: milestones(userId),
    streak: streak(events),
    activity: events.slice(0, ACTIVITY_SHOWN),
    // So the page can say "nothing yet" honestly rather than rendering six
    // empty sections.
    anything: events.length > 0
  };
}

module.exports = { overview, activity, streak, milestones, standing, practice, STREAK_FLOOR };
