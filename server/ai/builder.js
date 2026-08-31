'use strict';

/**
 * Aria — building alongside somebody
 *
 * An orchestration loop, not an agent framework. Aria is given the project's
 * file list and a small set of deterministic tools, and she is asked one
 * question at a time; when she asks for a tool it is run here, the result is
 * handed back, and she is asked again. That repeats a bounded number of times
 * and then stops, whatever she would like to do next.
 *
 * There is no planner agent, no critic agent and no reviewer agent, because
 * none of them would make the answer better — they would make it longer, less
 * predictable and four times the cost. The one thing an orchestration layer
 * genuinely buys here is that Aria can look at the actual files before
 * changing them, and that is what this is for.
 *
 * The permissions live in tools.js and are decided from the build mode before
 * she is shown the list. Nothing in this file can widen them.
 */

const aria = require('./aria');
const tools = require('./tools');
const { ARIA_INSTRUCTIONS } = require('./instructions');
const { describe } = require('./context');

/** How many times round the loop before she has to say something. */
const MAX_STEPS = 10;

/** How much of the build conversation travels with each turn. */
const HISTORY_BUDGET_CHARS = 9000;
const HISTORY_MAX = 16;

/* ------------------------------------------------------------------ *
 * How the three modes actually differ
 *
 * Not tone — permission and division of labour. Teach Me has no writing tool
 * at all, so its instruction is about what to do instead rather than a
 * request to hold back.
 * ------------------------------------------------------------------ */

const MODE_RULES = {
  teach: `Mode: **Teach Me**. They are writing this project; you are not.

You have no tool that writes, renames or deletes, and that is deliberate — do
not apologise for it and do not offer to do it anyway. What you do instead:

- Read what they have and say what you actually think of it.
- Explain the piece they are stuck on, and why it works that way.
- When they ask "how do I…", give them the shape and the one line that is easy
  to get wrong, not the finished file.
- Show code as a fragment in your reply when a fragment is clearer than prose.
  A short example they type themselves is worth more than a file you wrote.
- Ask before assuming. "What did you want to happen when it is empty?" is
  often more useful than any answer.`,

  with: `Mode: **Build With Me**. You are working on this together, and the
default division is that you each take the part you are better placed to do.

- Do the piece in front of you, then stop and say what you did and what is
  next. Do not carry on and build the next three things.
- Leave them the interesting parts when they are learning — wiring and
  boilerplate are fair game for you.
- When a decision could reasonably go two ways, say which you took and why,
  in one sentence, rather than silently picking.
- If a request would mean rewriting most of the project, say what you would
  do and let them say go before you do it.`,

  for: `Mode: **Build For Me**. They have asked you to do the implementation.

- Do the whole of what was asked, properly, and then explain the decisions
  that would matter to somebody reading the code later.
- Explaining still matters. This is the mode where it is easiest to leave
  somebody with a project they cannot maintain, and that is a failure even
  when the code works.
- They are still in control: no rewriting things they did not ask about, no
  swapping their choices for yours without saying so.`
};

/**
 * The part that is true whatever the mode.
 *
 * Mostly about restraint and honesty: she is not the one running the code,
 * she must not pretend to have seen output she has not read, and a change log
 * is not a conversation.
 */
const BUILD_RULES = `You are working inside a small project workspace with the person who owns it.

How the workspace actually works, so you do not describe it wrongly:

- The files live in the project, and you reach them with the tools you have
  been given. Nothing else exists — there is no terminal, no package manager,
  no installing anything, and no network from inside the project.
- Web projects run in the browser, in a sandboxed frame with no network
  access. **You do not run anything.** They press Run. If you need to know
  what happened, read the output — and if it is empty, ask them to run it
  rather than guessing at what it printed.
- Because there is no package manager, everything must work as plain HTML,
  CSS and JavaScript with no build step and no dependencies. Do not reach for
  a framework, a bundler or an import from a CDN.

Working:

- Look before you change. Call list_files, and read a file before you replace
  it — you will be refused otherwise, and rightly.
- Prefer patch_file for a change to part of a file. Replacing a whole file to
  change one line throws away everything else in it.
- Make the change they asked for and stop. Do not tidy things they did not
  mention, rename their variables, or improve code that was not the subject.

Saying what you did:

- One or two sentences of plain prose. "I changed the API route to /expenses
  and updated the fetch in app.js to match" is the right amount. The workspace
  already shows them a list of the files that changed, so do not repeat it as
  a list, and never paste a log.
- If something is now broken, or you left something out, say so first.
- Do not claim anything works. You have not run it. "That should do it — worth
  running to see" is honest; "it works now" is not.
- No headings, no bullet-point summaries of your own work, no sign-off.`;

/* ------------------------------------------------------------------ *
 * What she is told about the project
 * ------------------------------------------------------------------ */

const FACT_HEADING = {
  architecture: 'How it is put together',
  stack: 'What it is built from',
  storage: 'Where its data lives',
  decision: 'Decided',
  convention: 'Convention here',
  constraint: 'Working within',
  bug: 'Known to be wrong',
  next: 'Next'
};

function brief({ project, tree, open, run, facts }) {
  const lines = [];

  lines.push(`Project: ${project.name}`);
  if (project.goal) lines.push(`What it is for: ${project.goal}`);
  if (project.stack) lines.push(`Stack: ${project.stack}`);
  lines.push(`Status: ${project.status}.`);
  if (project.task) lines.push(`What they were last working on: ${project.task}`);
  lines.push(
    project.kind === 'web'
      ? 'Kind: a web project — plain HTML, CSS and JavaScript, opened as index.html.'
      : 'Kind: notes and plain files. Nothing here runs.'
  );

  lines.push('');
  if (tree.length) {
    lines.push('Files currently in it:');
    for (const file of tree) lines.push(`- ${file.path} (${file.bytes} bytes)`);
  } else {
    lines.push('It has no files yet.');
  }

  // What was settled earlier, so the third session on a project does not
  // re-litigate the storage decision made in the first.
  if (facts && facts.length) {
    lines.push('');
    lines.push('What you already know about this project:');
    for (const fact of facts.slice(0, 24)) {
      const heading = FACT_HEADING[fact.fact_type] || 'Noted';
      lines.push(
        fact.confidence === 'low'
          ? `- ${heading} (you were not certain): ${fact.content}`
          : `- ${heading}: ${fact.content}`
      );
    }
    lines.push(
      'If any of that turns out to be wrong or out of date, say so plainly rather ' +
        'than working around it.'
    );
  }

  if (open) {
    lines.push('');
    lines.push(`They currently have ${open} open in the editor.`);
  }

  if (run && run.output) {
    lines.push('');
    lines.push(
      run.errors
        ? `The last run reported ${run.errors} error${run.errors === 1 ? '' : 's'}. Use read_output to see it.`
        : 'It has been run since the last change; read_output has what it printed.'
    );
  } else {
    lines.push('');
    lines.push('It has not been run since the last change.');
  }

  return lines.join('\n');
}

function recent(events) {
  const kept = [];
  let chars = 0;

  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.role === 'system') continue;
    if (kept.length >= HISTORY_MAX) break;
    if (kept.length && chars + event.content.length > HISTORY_BUDGET_CHARS) break;

    kept.push({ role: event.role, content: event.content });
    chars += event.content.length;
  }

  return kept.reverse();
}

/* ------------------------------------------------------------------ *
 * The loop
 * ------------------------------------------------------------------ */

/** A tool call turned into the one line the workspace shows while it happens. */
function describeStep(name, args, result) {
  const path = args && (args.path || args.from);

  if (result && result.error) return { name, path, note: result.error, failed: true };

  switch (name) {
    case 'list_files':
      return { name, note: 'Looked at the file list' };
    case 'read_file':
      return { name, path, note: `Read ${path}` };
    case 'read_output':
      return { name, note: 'Read the last run’s output' };
    case 'write_file':
      return {
        name,
        path: result.path,
        note: result.unchanged
          ? `${result.path} was already that`
          : `${result.created ? 'Created' : 'Rewrote'} ${result.path}`
      };
    case 'patch_file':
      return { name, path: result.path, note: `Edited ${result.path}` };
    case 'rename_file':
      return { name, path: result.to, note: `Renamed ${result.from} to ${result.to}` };
    case 'delete_file':
      return { name, path: result.path, note: `Deleted ${result.path}` };
    default:
      return { name, note: name };
  }
}

function parseArguments(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return null;
  }
}

/**
 * One turn of building.
 *
 * `onStep` is called as each tool runs, so the workspace can show the work
 * happening rather than a spinner. Returns what she said, the steps taken and
 * the batch id the changes were recorded under — the batch is what Undo puts
 * back.
 */
async function work({ user, profile, project, tree, events, run, open, facts, message, onStep }) {
  const kit = tools.session(project);

  const conversation = [
    { role: 'system', content: ARIA_INSTRUCTIONS },
    { role: 'system', content: BUILD_RULES },
    { role: 'system', content: MODE_RULES[project.mode] || MODE_RULES.with },
    { role: 'system', content: `About the person you are building with:\n\n${describe(user, profile)}` },
    { role: 'system', content: `The project as it stands:\n\n${brief({ project, tree, open, run, facts })}` }
  ]
    .concat(recent(events))
    .concat([{ role: 'user', content: message }]);

  const definitions = tools.definitions(project.mode);
  const steps = [];

  for (let round = 0; round < MAX_STEPS; round++) {
    const reply = await aria.converse({
      messages: conversation,
      tools: definitions,
      maxTokens: 2500
    });

    const calls = reply.tool_calls || [];

    if (!calls.length) {
      return {
        said: String(reply.content || '').trim(),
        steps,
        batch: kit.batch,
        changed: kit.changed
      };
    }

    // Kept in the conversation exactly as it came back: the next request has
    // to show the calls it is answering.
    conversation.push({
      role: 'assistant',
      content: reply.content || null,
      tool_calls: calls
    });

    for (const call of calls) {
      const name = call.function && call.function.name;
      const args = parseArguments(call.function && call.function.arguments);

      const result =
        args === null
          ? { error: 'Those arguments were not readable as JSON. Try again.' }
          : kit.run(name, args);

      const step = describeStep(name, args || {}, result);
      steps.push(step);
      if (onStep) onStep(step);

      conversation.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result).slice(0, 20000)
      });
    }
  }

  // She used every step and still wanted more. Better to stop and say so than
  // to loop until something times out.
  return {
    said:
      'I got partway through that and used up the steps I get in one go. ' +
      'Have a look at what changed, and tell me what to carry on with.',
    steps,
    batch: kit.batch,
    changed: kit.changed,
    exhausted: true
  };
}

/* ------------------------------------------------------------------ *
 * Starting something
 * ------------------------------------------------------------------ */

const PLAN_RULES = `Somebody has said what they want to build. Turn it into a plan they can
agree with or argue with, before anything is written.

Constraints you are planning inside:

- Plain HTML, CSS and JavaScript. No build step, no package manager, no
  dependencies, nothing from a CDN. It runs by opening index.html in a
  sandboxed frame with no network access.
- Storage is the browser's localStorage or nothing. There is no server to
  write to.
- Small. Between three and six files. A first version that works beats a
  structure that anticipates everything.

The plan:

- "name": a short name for the project, two or three words.
- "goal": one sentence saying what it does, in their terms rather than
  technical ones.
- "stack": one short line naming what it is built from.
- "files": each with "path" and "purpose" — one line saying what lives there.
  Include index.html.
- "steps": three to six things to do in order, each a short line. The first
  should produce something that runs, even if it does almost nothing.
- "note": one sentence, optional, for anything they should know before
  agreeing — a simplification you made, or something their idea implies that
  will not fit in the constraints above. Leave it out if there is nothing.

Answer with JSON only:
{"name": "...", "goal": "...", "stack": "...", "files": [{"path": "...", "purpose": "..."}], "steps": ["..."], "note": null}`;

/** Aria's proposal for a new project. Nothing is written until it is accepted. */
async function plan({ user, profile, want }) {
  const messages = [
    { role: 'system', content: ARIA_INSTRUCTIONS },
    { role: 'system', content: PLAN_RULES },
    { role: 'system', content: `About the person:\n\n${describe(user, profile)}` },
    { role: 'user', content: String(want) }
  ];

  const raw = await aria.complete({ messages, json: true, maxTokens: 1200, timeoutMs: 40000 });

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new aria.AriaError(
      'upstream',
      'Aria couldn’t get a plan together for that. Worth trying again, or saying it differently.'
    );
  }

  const files = (Array.isArray(parsed.files) ? parsed.files : [])
    .slice(0, 8)
    .map((file) => ({
      path: String(file && file.path ? file.path : '').trim(),
      purpose: String(file && file.purpose ? file.purpose : '').trim()
    }))
    .filter((file) => file.path);

  if (!files.length) {
    throw new aria.AriaError(
      'upstream',
      'Aria couldn’t get a plan together for that. Worth trying again, or saying it differently.'
    );
  }

  return {
    name: String(parsed.name || '').trim().slice(0, 60) || 'New project',
    goal: String(parsed.goal || '').trim().slice(0, 400),
    stack: String(parsed.stack || '').trim().slice(0, 200),
    files,
    steps: (Array.isArray(parsed.steps) ? parsed.steps : [])
      .slice(0, 8)
      .map((step) => String(step).trim())
      .filter(Boolean),
    note: parsed.note ? String(parsed.note).trim().slice(0, 300) : null
  };
}

module.exports = { work, plan, brief, recent, MODE_RULES, BUILD_RULES, PLAN_RULES, MAX_STEPS };
