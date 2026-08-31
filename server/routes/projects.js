'use strict';

/**
 * Aria — project routes
 *
 *   GET    /api/projects                 your projects
 *   POST   /api/projects                 start one
 *   POST   /api/projects/plan            ask Aria what she would build
 *   GET    /api/projects/:id             one project, its files and the build so far
 *   PATCH  /api/projects/:id             rename it, restate the goal, change mode
 *   DELETE /api/projects/:id             remove it and everything in it
 *   GET    /api/projects/:id/file?path=  read one file
 *   PUT    /api/projects/:id/file        write one file
 *   POST   /api/projects/:id/rename      move a file
 *   DELETE /api/projects/:id/file?path=  delete a file
 *   POST   /api/projects/:id/run         what the sandboxed frame reported
 *   POST   /api/projects/:id/message     ask Aria; her steps stream back
 *   POST   /api/projects/:id/undo        put her last batch of changes back
 *   GET    /api/projects/seed            what a topic, field or conversation
 *                                        would start as
 *   PUT    /api/projects/:id/open        remember which file was open
 *   DELETE /api/projects/:id/memory/:factId  forget one thing about it
 *
 * Every route resolves the project by (id, session user). A project that is
 * not yours does not exist as far as these are concerned, and no route takes
 * a user id from anywhere but the session.
 */

const express = require('express');

const projects = require('../projects');
const users = require('../users');
const seeds = require('../seeds');
const aria = require('../ai/aria');
const builder = require('../ai/builder');
const notes = require('../ai/notes');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

/** Resolves a project of this person's, or ends the request. */
function owned(req, res) {
  const project = projects.find(req.user.id, req.params.id);

  if (!project) {
    res.status(404).json({ error: 'No such project.' });
    return null;
  }
  return project;
}

function saySomethingWentWrong(res, error, fallback) {
  if (error && error.name === 'AriaError') {
    const status = error.code === 'unavailable' ? 503 : 502;
    return res.status(status).json({ error: error.message, code: error.code });
  }

  console.error(error);
  return res.status(500).json({ error: fallback });
}

/** The whole workspace payload for one project. */
function workspace(project) {
  const presented = projects.present(project);

  return {
    project: presented,
    files: projects.tree(project.id),
    events: projects.events(project.id),
    run: projects.lastRun(project.id),
    undoable: projects.lastBatch(project.id),
    // Everything needed to put somebody back where they were: what she knows
    // about it, what has happened to it, and which file was open.
    memory: projects.facts(project.id),
    activity: projects.activity(project.id),
    came_from: seeds.describeOrigin(presented.origin),
    statuses: projects.STATUSES,
    limits: projects.LIMITS,
    ready: aria.available()
  };
}

/* ------------------------------------------------------------------ *
 * Projects
 * ------------------------------------------------------------------ */

router.get('/projects', requireAuth, (req, res) => {
  res.json({
    projects: projects.list(req.user.id),
    limits: projects.LIMITS,
    ready: aria.available()
  });
});

router.post('/projects', requireAuth, (req, res) => {
  const body = req.body || {};
  const made = projects.create(req.user.id, {
    name: body.name,
    goal: body.goal,
    kind: body.kind,
    mode: body.mode
  });

  if (made.error) return res.status(400).json({ error: made.error });

  // Where it came from is re-derived here from the reference the browser was
  // looking at, never taken from the request as text. A stale or invented
  // reference simply produces a project with no origin, which is fine.
  if (body.from) {
    const found = seeds.seed(req.user.id, String(body.from), body.ref);
    if (found) projects.setOrigin(made.project.id, found.origin);
  }

  // A plan Aria drafted travels with the project, and its files are written
  // now: agreeing to a plan is agreeing to the files in it.
  if (body.plan && typeof body.plan === 'object') {
    const plan = body.plan;
    projects.update(req.user.id, made.project.id, { stack: plan.stack, plan });

    for (const file of (plan.files || []).slice(0, projects.LIMITS.files)) {
      const path = String((file && file.path) || '');
      if (!path) continue;

      // Scaffolding writes a comment saying what the file is for and nothing
      // else. A file full of invented code nobody asked for is worse than an
      // empty one, and the first message is where the building starts.
      projects.writeFile(made.project.id, path, placeholder(path, file.purpose), null);
    }
  }

  res.status(201).json(workspace(projects.find(req.user.id, made.project.id)));
});

/** A new file's opening line: what it is for, in the right comment syntax. */
function placeholder(path, purpose) {
  const note = String(purpose || '').replace(/\s+/g, ' ').trim();
  if (!note) return '';

  const extension = projects.extensionOf(path);

  if (extension === 'html') {
    return `<!-- ${note} -->\n`;
  }
  if (extension === 'css' || extension === 'js') {
    return `/* ${note} */\n`;
  }
  if (extension === 'md' || extension === 'txt') {
    return `${note}\n`;
  }
  return '';
}

router.post('/projects/plan', requireAuth, async (req, res) => {
  const body = req.body || {};
  const want = typeof body.want === 'string' ? body.want.trim() : '';

  if (want.length < 4) {
    return res.status(400).json({ error: 'Say a little about what you want to build.' });
  }
  if (want.length > projects.LIMITS.goalLength) {
    return res.status(400).json({ error: 'A sentence or two is plenty to start from.' });
  }

  try {
    const drafted = await builder.plan({
      user: req.user,
      profile: users.readProfile(req.user.id),
      want
    });

    res.json({ plan: drafted });
  } catch (error) {
    saySomethingWentWrong(res, error, 'Aria couldn’t get a plan together. Try again in a moment.');
  }
});

router.get('/projects/seed', requireAuth, (req, res) => {
  const from = typeof req.query.from === 'string' ? req.query.from : '';
  const ref = typeof req.query.ref === 'string' ? req.query.ref : '';

  const found = seeds.seed(req.user.id, from, ref);

  // Not an error. A topic that no longer exists, or a conversation that was
  // deleted, means Build opens the way it always did.
  if (!found) return res.json({ seed: null });

  res.json({ seed: { want: found.want, from, ref, label: found.origin.label } });
});

/**
 * The one project Home offers to carry on with.
 *
 * The most recently touched one that is not finished and not deliberately
 * paused — offering to resume something somebody has just marked complete is
 * the software insisting it knows better.
 */
router.get('/projects/resume', requireAuth, (req, res) => {
  const open = projects
    .list(req.user.id)
    .filter((project) => project.status !== 'complete' && project.status !== 'paused');

  if (!open.length) return res.json({ resume: null });

  const project = open[0];

  res.json({
    resume: {
      project,
      // Her own record of what was being done, when there is one. Otherwise
      // the honest version rather than an invented sentence.
      line: project.task
        ? `Last time: ${project.task}.`
        : project.latest
          ? project.latest.summary
          : 'Not much in it yet.'
    }
  });
});

/**
 * What a topic, a field or a conversation would start as.
 *
 * The browser says what it is looking at; the sentence comes back from here.
 * Nothing is created — this only fills in the box on the Build page, so that
 * somebody can read it, change it, or decide against it.
 */
router.get('/projects/:id', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  projects.open(req.user.id, project.id);
  res.json(workspace(project));
});

router.patch('/projects/:id', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const body = req.body || {};

  if (body.mode !== undefined && projects.MODES.indexOf(body.mode) === -1) {
    return res.status(400).json({ error: 'That is not one of the ways of working.' });
  }
  if (body.status !== undefined && projects.STATUSES.indexOf(body.status) === -1) {
    return res.status(400).json({ error: 'That is not one of the states a project can be in.' });
  }
  if (body.task !== undefined && typeof body.task !== 'string') {
    return res.status(400).json({ error: 'A task is a line of text.' });
  }

  const changes = {};
  for (const field of ['name', 'goal', 'mode']) {
    if (body[field] !== undefined) changes[field] = body[field];
  }

  const touchesStatus = body.status !== undefined;
  const touchesTask = body.task !== undefined;

  if (!Object.keys(changes).length && !touchesStatus && !touchesTask) {
    return res.status(400).json({ error: 'There was nothing to change.' });
  }

  if (Object.keys(changes).length) projects.update(req.user.id, project.id, changes);

  // Set by them, not by her — which is recorded, and is why she stops
  // proposing one afterwards.
  if (touchesStatus) projects.setStatus(req.user.id, project.id, body.status, 'them');
  if (touchesTask) projects.setTask(project.id, body.task);

  res.json({
    project: projects.present(projects.find(req.user.id, project.id)),
    activity: projects.activity(project.id)
  });
});

/**
 * Which file was open.
 *
 * Sent as they switch files rather than as they type, and deliberately its
 * own tiny endpoint: it is not a change to the project and should not travel
 * with one, or bump anything that means "last edited".
 */
router.put('/projects/:id/open', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const body = req.body || {};
  projects.markOpen(req.user.id, project.id, typeof body.path === 'string' ? body.path : null);

  res.json({ ok: true });
});

/**
 * Forgetting one thing Aria holds about the project.
 *
 * The same right that exists over personal memory. Something she got wrong
 * about a project is worse than something she never noticed, because the
 * next turn is built on top of it.
 */
router.delete('/projects/:id/memory/:factId', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const gone = projects.forgetFactId(project.id, req.params.factId);
  if (!gone) return res.status(404).json({ error: 'She isn’t holding that.' });

  res.json({ memory: projects.facts(project.id) });
});

router.delete('/projects/:id', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  projects.remove(req.user.id, project.id);
  res.json({ removed: project.id });
});

/* ------------------------------------------------------------------ *
 * Files
 *
 * Paths travel in the query string or the body rather than in the URL path,
 * so nothing has to be re-decoded out of a route pattern. They are checked
 * against the grammar in projects.js on the way in either way.
 * ------------------------------------------------------------------ */

router.get('/projects/:id/file', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const path = typeof req.query.path === 'string' ? req.query.path : '';
  const file = projects.readFile(project.id, path);

  if (!file) return res.status(404).json({ error: 'No such file in this project.' });

  res.json({ path: file.path, content: file.content, updated_at: file.updated_at });
});

router.put('/projects/:id/file', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const body = req.body || {};
  if (typeof body.content !== 'string') {
    return res.status(400).json({ error: 'A file needs its contents.' });
  }

  // The person's own edits are not recorded as a change batch: Undo is for
  // putting Aria's work back, and folding their typing into it would make it
  // unclear whose change was being undone.
  const result = projects.writeFile(project.id, body.path, body.content, null);
  if (result.error) return res.status(400).json({ error: result.error });

  // A file appearing is worth a line of history. Saving one for the ninth
  // time is not, which is why this is on `created` and not on the write.
  if (result.created) projects.note(project.id, 'file-added', `Added ${result.path}.`, null);

  res.json({
    path: result.path,
    files: projects.tree(project.id),
    activity: projects.activity(project.id)
  });
});

router.post('/projects/:id/rename', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const body = req.body || {};
  const result = projects.renameFile(project.id, body.from, body.to, null);

  if (result.error) return res.status(400).json({ error: result.error });

  res.json({ from: result.from, to: result.to, files: projects.tree(project.id) });
});

router.delete('/projects/:id/file', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const path = typeof req.query.path === 'string' ? req.query.path : '';
  const result = projects.deleteFile(project.id, path, null);

  if (result.error) return res.status(404).json({ error: result.error });

  projects.note(project.id, 'file-removed', `Removed ${result.path}.`, null);

  res.json({
    deleted: result.path,
    files: projects.tree(project.id),
    activity: projects.activity(project.id)
  });
});

/* ------------------------------------------------------------------ *
 * Running
 *
 * The server does not run anything. This is the sandboxed frame reporting
 * what it printed, so that Aria can be asked to look at it.
 * ------------------------------------------------------------------ */

router.post('/projects/:id/run', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const body = req.body || {};
  projects.saveRun(project.id, body.output, body.errors);

  res.json({ run: projects.lastRun(project.id) });
});

/* ------------------------------------------------------------------ *
 * Working with her
 * ------------------------------------------------------------------ */

router.post('/projects/:id/message', requireAuth, async (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const body = req.body || {};
  const message = typeof body.content === 'string' ? body.content.trim() : '';

  if (!message) return res.status(400).json({ error: 'There was nothing in that message.' });
  if (message.length > projects.LIMITS.messageLength) {
    return res.status(400).json({
      error: `That is longer than Aria can take in one go (${projects.LIMITS.messageLength} characters).`
    });
  }

  const open = typeof body.open === 'string' ? body.open : null;

  // Saved before she is asked, so a failure never loses what somebody typed.
  const asked = projects.addEvent(project.id, 'user', 'said', message, null);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  const send = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  send('start', { event: asked });

  try {
    const done = await builder.work({
      user: req.user,
      profile: users.readProfile(req.user.id),
      project,
      tree: projects.tree(project.id),
      events: projects.events(project.id).filter((event) => event.id !== asked.id),
      run: projects.lastRun(project.id),
      // What she already knows about this project, so a decision settled two
      // sessions ago is not taken again from scratch.
      facts: projects.facts(project.id),
      open,
      message,
      // Each tool as it runs, so the workspace shows the work rather than a
      // spinner. These are the same steps stored with the reply afterwards.
      onStep: (step) => send('step', { step })
    });

    const said =
      done.said ||
      (done.changed.length
        ? 'Done — have a look at what changed.'
        : 'I had a look but did not change anything.');

    // The whole account of the turn travels with the reply, so reopening the
    // project shows the same steps and the same list of files that watching it
    // happen did.
    const saved = projects.addEvent(project.id, 'assistant', 'built', said, {
      steps: done.steps,
      changed: done.changed,
      batch: done.changed.length ? done.batch : null
    });

    if (done.changed.length) projects.bindChanges(project.id, done.batch, saved.id);

    send('done', {
      event: saved,
      changed: done.changed,
      batch: done.changed.length ? done.batch : null,
      files: projects.tree(project.id),
      exhausted: Boolean(done.exhausted)
    });

    // Her reply is already on the screen by now. What follows is Aria taking
    // notes on her own work — what is now true about the project, where it is
    // up to, and whether anything happened that is worth recounting later.
    // It cannot fail the turn: the reply is sent, and `keep` never throws.
    const kept = await notes.keep({
      userId: req.user.id,
      project: projects.find(req.user.id, project.id),
      message,
      said,
      changed: done.changed,
      tree: projects.tree(project.id)
    });

    if (kept && !kept.skipped) {
      send('noted', {
        project: projects.present(projects.find(req.user.id, project.id)),
        memory: projects.facts(project.id),
        activity: projects.activity(project.id),
        // So the workspace can say what she noticed rather than silently
        // rearranging a panel while somebody is reading it.
        learned: kept.learned + kept.revised,
        forgotten: kept.forgotten,
        moment: kept.activity || null
      });
    }
  } catch (error) {
    // Nothing came back, so the question does not sit in the build log on its
    // own with no answer under it.
    projects.removeEvent(project.id, asked.id);

    send('error', {
      message:
        (error && error.name === 'AriaError' && error.message) ||
        'Something went wrong while Aria was working.',
      code: (error && error.code) || 'unknown',
      retry: message,
      // She may have got partway before failing, and those files really did
      // change — the tree goes back either way.
      files: projects.tree(project.id)
    });

    if (!error || error.name !== 'AriaError') console.error(error);
  } finally {
    res.end();
  }
});

/**
 * Putting her last batch of changes back.
 *
 * This is what makes it reasonable to let her write at all: somebody who can
 * undo it in one press does not have to read every edit before allowing it.
 */
router.post('/projects/:id/undo', requireAuth, (req, res) => {
  const project = owned(req, res);
  if (!project) return;

  const body = req.body || {};
  const batch = typeof body.batch === 'string' && body.batch
    ? body.batch
    : projects.lastBatch(project.id);

  if (!batch) return res.status(409).json({ error: 'There is nothing of Aria’s to put back.' });

  const result = projects.undo(project.id, batch);
  if (result.error) return res.status(409).json({ error: result.error });

  projects.addEvent(
    project.id,
    'system',
    'undone',
    `Put back ${result.undone} file change${result.undone === 1 ? '' : 's'}.`,
    null
  );

  res.json({
    undone: result.undone,
    files: projects.tree(project.id),
    events: projects.events(project.id),
    undoable: projects.lastBatch(project.id)
  });
});

module.exports = router;
