'use strict';

/**
 * Aria — keeping track of a project
 *
 * Runs after a build turn has already been sent, so it is never the reason
 * anybody waited, and it never throws: failing to notice something is not
 * worth failing a turn over. Same shape as extract.js, and deliberately so —
 * this is the same idea applied to a project instead of a person.
 *
 * The important difference is where it writes. Personal memory travels into
 * every conversation; project memory travels into one project and nowhere
 * else. That separation is the whole reason this file exists rather than a
 * `project_id` column on the other table: the storage in projects.js cannot
 * be read without a project id, and a project id cannot be got without its
 * owner's session, so "Aria mentions your expense tracker while you are
 * asking about something unrelated" is not a bug to be avoided here — there
 * is no code path that does it.
 *
 * Four things come back, and all four are usually small or empty:
 *
 *   facts    — what is now true about the project that was not obvious
 *   status   — where it is up to, if that plainly moved
 *   task     — the one line answering "what was I doing?"
 *   activity — a moment worth recounting, which most turns do not produce
 */

const aria = require('./aria');
const projects = require('../projects');

const PROMPT = `You are keeping notes on one software project, so that somebody returning
to it in a fortnight — and you, working on it again — start from what is
already known instead of rereading everything.

You have just seen one turn of work on it. Say what it changed about the
project, if anything. Most turns change very little, and returning almost
nothing is the normal, correct answer.

FACTS — durable things about THIS PROJECT.

Worth keeping:
- how it is put together, and a structural choice that was made
- what it is built from
- where its data lives, and under what name
- a convention being followed: naming, file layout, a way of doing things here
- a constraint it has to work within
- something known to be wrong that has not been fixed yet
- a decision taken that later work will proceed from

Never keep:
- what a file contains; the files are right there and are read directly
- anything about the person — how they like to be taught, what they are
  learning, what they do. That belongs somewhere else entirely and must not
  be written here
- a restatement of what just happened; that is the turn, not a fact
- general knowledge about a language or a technique
- anything neither of you actually said or did

Each fact:
- "content": one plain sentence about the project.
- "normalized_key": a short slug naming the SUBJECT, not the wording. Reuse a
  key you were given exactly when it is about the same subject, so the fact
  updates instead of duplicating. Examples: storage, date-format,
  totals-bug, module-layout.
- "fact_type": one of architecture, stack, storage, decision, convention,
  constraint, bug, next.
- "confidence": "high" when it was stated or plainly done. "medium" when it
  is clearly implied. "low" when it is a reasonable reading that might be
  wrong.

If something you were given is no longer true — a bug that was fixed, a
decision that was reversed — put its key in "forget". Only keys you were
actually given.

STATUS — one of planning, building, debugging, polishing, complete, paused,
or null. Use null unless it plainly moved: chasing a specific bug is
debugging, writing new behaviour is building, tidying something that already
works is polishing. Do not nudge it every turn.

TASK — one short line, in their terms, saying what is being worked on right
now. "Getting expenses to survive a reload" rather than "Implementing
persistence layer". Null if it is genuinely unclear.

ACTIVITY — a moment somebody would actually recount later. A feature that now
works, a real bug that went away, a change in the shape of the project. Not
"edited a file", not "answered a question", not a rewording of the reply.
Most turns produce an empty list. At most one item.
- "kind": one of feature, fix, architecture.
- "summary": one short line in the past tense.

Answer with JSON only:
{"facts": [{"fact_type": "...", "content": "...", "normalized_key": "...", "confidence": "..."}],
 "forget": ["existing-key"],
 "status": null,
 "task": null,
 "activity": []}`;

/**
 * Whether the turn could plausibly have changed anything.
 *
 * A turn where Aria read two files and answered a question about one of them
 * has nothing durable in it, and asking a model to confirm that costs a call
 * every time somebody says "what does this do?".
 */
function worthNoting({ changed, message, said }) {
  if (changed && changed.length) return true;

  const text = `${message || ''} ${said || ''}`;

  // A decision, a constraint or a known fault can be settled in conversation
  // without a file changing, and those are exactly the facts worth holding.
  return /\b(decide|decided|decision|instead|let'?s use|we'?ll use|going to use|stick with|store|storing|stored|bug|broken|doesn'?t work|does not work|fails|failing|next|then we|convention|call it|name it|rename)\b/i.test(
    text
  );
}

/** One short line per changed file, so she is not guessing at what moved. */
function changeLines(changed) {
  return (changed || [])
    .slice(0, 12)
    .map((change) => {
      if (change.action === 'delete') return `- deleted ${change.path}`;
      if (change.action === 'rename') return `- renamed ${change.from} to ${change.path}`;
      if (change.action === 'create') return `- added ${change.path}`;
      return `- changed ${change.path}`;
    })
    .join('\n');
}

/**
 * Looks at one build turn and returns what to change. Never throws.
 */
async function read({ project, held, message, said, changed, tree }) {
  if (!aria.available()) return null;
  if (!worthNoting({ changed, message, said })) return { skipped: 'nothing durable in it' };

  const keys = (held || []).slice(0, 40).map((fact) => `${fact.normalized_key}: ${fact.content}`);

  const messages = [
    { role: 'system', content: PROMPT },
    {
      role: 'system',
      content:
        `The project is called ${project.name}.` +
        (project.goal ? ` It is for: ${project.goal}.` : '') +
        `\nIts status is currently ${project.status}.` +
        (project.task ? `\nThe task recorded against it is: ${project.task}` : '') +
        '\n\n' +
        (keys.length
          ? `Already known about it — reuse a key exactly when the subject matches:\n${keys.join('\n')}`
          : 'Nothing is known about it yet.') +
        (tree && tree.length
          ? `\n\nIts files: ${tree.map((f) => f.path).join(', ')}`
          : '')
    },
    {
      role: 'user',
      content:
        `They said:\n${String(message || '').slice(0, 2000)}\n\n` +
        `Aria replied:\n${String(said || '').slice(0, 2000)}\n\n` +
        (changed && changed.length
          ? `Files that changed this turn:\n${changeLines(changed)}`
          : 'No files changed this turn.')
    }
  ];

  let raw;
  try {
    raw = await aria.complete({ messages, json: true, maxTokens: 700, timeoutMs: 20000 });
  } catch {
    return { skipped: 'the model did not answer' };
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : { skipped: 'unreadable answer' };
  } catch {
    return { skipped: 'unreadable answer' };
  }
}

/**
 * The pass, applied.
 *
 * Returns what actually changed, which is often nothing at all. Every write
 * goes through projects.js, so the length limits, the type lists and the
 * unique key all still apply to whatever came back — nothing here trusts the
 * shape of the answer.
 */
async function keep({ userId, project, message, said, changed, tree }) {
  const held = projects.facts(project.id);

  let result;
  try {
    result = await read({ project, held, message, said, changed, tree });
  } catch {
    return null;
  }

  if (!result || result.skipped) return { skipped: (result && result.skipped) || 'unavailable' };

  const kept = { learned: 0, revised: 0, forgotten: 0, status: null, task: null, activity: null };

  for (const key of (Array.isArray(result.forget) ? result.forget : []).slice(0, 6)) {
    if (projects.forgetFact(project.id, key)) kept.forgotten++;
  }

  for (const candidate of (Array.isArray(result.facts) ? result.facts : []).slice(0, 6)) {
    if (!candidate || typeof candidate !== 'object') continue;
    const outcome = projects.rememberFact(project.id, candidate);
    if (outcome.created) kept.learned++;
    if (outcome.updated) kept.revised++;
  }

  if (typeof result.task === 'string' && result.task.trim()) {
    kept.task = projects.setTask(project.id, result.task);
  }

  // setStatus refuses on her behalf when the person has set it themselves,
  // so nothing here needs to check that — and nothing here could get it
  // wrong in a way that overrides them.
  if (typeof result.status === 'string' && projects.STATUSES.indexOf(result.status) !== -1) {
    const after = projects.setStatus(userId, project.id, result.status, 'aria');
    if (after && after.status === result.status && project.status !== result.status) {
      kept.status = result.status;
    }
  }

  const moments = Array.isArray(result.activity) ? result.activity.slice(0, 1) : [];
  for (const moment of moments) {
    if (!moment || typeof moment !== 'object') continue;
    const kind = ['feature', 'fix', 'architecture'].indexOf(moment.kind) === -1 ? null : moment.kind;
    if (!kind) continue;
    kept.activity = projects.note(project.id, kind, moment.summary, null);
  }

  return kept;
}

module.exports = { keep, read, worthNoting, PROMPT };
