'use strict';

/**
 * Aria — projects
 *
 * A project is a set of files, a conversation about them, and a record of
 * what changed. All of it belongs to exactly one person, and every statement
 * in this file takes a user id alongside the project id — the ownership check
 * is in the SQL rather than in a caller who might forget it.
 *
 * On where the files live: in the database, not on disk.
 *
 * That is the safety story. There is no directory to escape from, so path
 * traversal is not a filter that has to stay ahead of the next encoding
 * trick — it is a class of bug that cannot happen here. `../../etc/passwd`
 * is refused below because a project with a file called that would be
 * nonsense, not because anything terrible would happen if it existed.
 *
 * Nothing in here is ever executed by this process. Running a project means
 * assembling it in the browser and handing it to a sandboxed frame with no
 * same-origin access and no network, and that code lives in js/build.js.
 */

const { db, now } = require('./database');

/* ------------------------------------------------------------------ *
 * Limits
 *
 * Every one of these is a refusal somebody can hit, so each says what it is
 * for. Unbounded anything in a workspace people share a server for is how a
 * learning tool becomes a free file host.
 * ------------------------------------------------------------------ */

const LIMITS = {
  facts: 30,
  factLength: 300,
  activity: 60,
  taskLength: 200,
  projects: 12,        // per person
  files: 40,           // per project
  fileBytes: 100000,   // one file
  projectBytes: 600000,// all files in a project
  pathLength: 120,
  depth: 4,
  nameLength: 60,
  goalLength: 400,
  messageLength: 4000,
  events: 200          // kept per project; older ones fall off
};

const MODES = ['teach', 'with', 'for'];

/**
 * Where a project is up to.
 *
 * Six words, chosen because they are what somebody would actually say about
 * their own project — not a workflow with gates between the states. Nothing
 * enforces an order, nothing is blocked by being in one of them, and a
 * project can go from complete back to debugging on a Tuesday, because that
 * is what happens.
 */
const STATUSES = ['planning', 'building', 'debugging', 'polishing', 'complete', 'paused'];

/** What Aria may notice about a project, as opposed to about a person. */
const FACT_TYPES = [
  'architecture',  // how it is put together
  'stack',         // what it is built from
  'storage',       // where its data lives
  'decision',      // a choice made and proceeded from
  'convention',    // naming, structure, a way of doing things here
  'constraint',    // something it has to work within
  'bug',           // something known to be wrong
  'next'           // the thing after this one
];

const CONFIDENCE = ['low', 'medium', 'high'];

/** Activity worth keeping. Anything else is the conversation, not history. */
const ACTIVITY_KINDS = [
  'started',
  'file-added',
  'file-removed',
  'feature',
  'fix',
  'architecture',
  'status',
  'renamed'
];
const KINDS = ['web', 'notes'];

/**
 * What a path may look like.
 *
 * Deliberately narrow: letters, digits, dot, dash, underscore, in segments
 * separated by single slashes. No leading slash, no trailing slash, no empty
 * segment, and "." and ".." are not names. Anything outside this is refused
 * with a sentence rather than sanitised into something else — quietly
 * rewriting somebody's path is how you end up with two files that look the
 * same in the tree.
 */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function checkPath(input) {
  const path = String(input == null ? '' : input).trim();

  if (!path) return { error: 'A file needs a name.' };
  if (path.length > LIMITS.pathLength) {
    return { error: `That path is longer than ${LIMITS.pathLength} characters.` };
  }
  if (path !== path.normalize('NFC')) {
    return { error: 'That path has characters Aria can’t use in a filename.' };
  }
  if (/[\\:*?"<>|\s]/.test(path)) {
    return { error: 'File names here can’t contain spaces or \\ : * ? " < > |' };
  }

  const segments = path.split('/');

  if (segments.length > LIMITS.depth) {
    return { error: `Folders can go ${LIMITS.depth} deep at most.` };
  }

  for (const segment of segments) {
    if (segment === '.' || segment === '..') {
      return { error: 'Paths here are relative to the project and can’t point outside it.' };
    }
    if (!SEGMENT.test(segment)) {
      return {
        error:
          'Names can use letters, digits, dots, dashes and underscores, and must start ' +
          'with a letter or a digit.'
      };
    }
    if (segment.length > 60) return { error: 'That is a very long name for one part of a path.' };
  }

  const last = segments[segments.length - 1];
  if (last.indexOf('.') === -1) return { error: 'Give the file an extension, so Aria knows what it is.' };

  return { path };
}

/** Which files the browser can actually assemble into a running page. */
const RUNNABLE = ['html', 'css', 'js', 'json', 'svg'];

function extensionOf(path) {
  const at = String(path).lastIndexOf('.');
  return at === -1 ? '' : path.slice(at + 1).toLowerCase();
}

/* ------------------------------------------------------------------ */

const SQL = {
  list: db.prepare(`
    SELECT p.*,
           (SELECT COUNT(*) FROM project_files f WHERE f.project_id = p.id) AS file_count,
           (SELECT a.summary FROM project_activity a
             WHERE a.project_id = p.id ORDER BY a.id DESC LIMIT 1) AS last_summary,
           (SELECT a.created_at FROM project_activity a
             WHERE a.project_id = p.id ORDER BY a.id DESC LIMIT 1) AS last_summary_at
      FROM projects p
     WHERE p.user_id = ?
     ORDER BY p.updated_at DESC
  `),
  find: db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?'),
  count: db.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ?'),
  create: db.prepare(`
    INSERT INTO projects (user_id, name, goal, kind, stack, mode, created_at, updated_at, opened_at)
    VALUES (@user_id, @name, @goal, @kind, @stack, @mode, @ts, @ts, @ts)
  `),
  update: db.prepare(`
    UPDATE projects
       SET name = @name, goal = @goal, stack = @stack, mode = @mode,
           plan = @plan, updated_at = @ts
     WHERE id = @id AND user_id = @user_id
  `),
  touch: db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?'),
  open: db.prepare('UPDATE projects SET opened_at = ? WHERE id = ? AND user_id = ?'),
  remove: db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?'),

  files: db.prepare(
    'SELECT id, path, content, created_at, updated_at FROM project_files WHERE project_id = ? ORDER BY path'
  ),
  tree: db.prepare(`
    SELECT path, LENGTH(content) AS bytes, updated_at
      FROM project_files WHERE project_id = ? ORDER BY path
  `),
  file: db.prepare('SELECT * FROM project_files WHERE project_id = ? AND path = ?'),
  fileCount: db.prepare('SELECT COUNT(*) AS n FROM project_files WHERE project_id = ?'),
  totalBytes: db.prepare(
    'SELECT COALESCE(SUM(LENGTH(content)), 0) AS n FROM project_files WHERE project_id = ?'
  ),
  addFile: db.prepare(`
    INSERT INTO project_files (project_id, path, content, created_at, updated_at)
    VALUES (@project_id, @path, @content, @ts, @ts)
  `),
  writeFile: db.prepare(
    'UPDATE project_files SET content = ?, updated_at = ? WHERE project_id = ? AND path = ?'
  ),
  renameFile: db.prepare(
    'UPDATE project_files SET path = ?, updated_at = ? WHERE project_id = ? AND path = ?'
  ),
  dropFile: db.prepare('DELETE FROM project_files WHERE project_id = ? AND path = ?'),

  events: db.prepare(
    'SELECT id, role, kind, content, work, created_at FROM project_events WHERE project_id = ? ORDER BY id'
  ),
  addEvent: db.prepare(`
    INSERT INTO project_events (project_id, role, kind, content, work, created_at)
    VALUES (@project_id, @role, @kind, @content, @work, @ts)
  `),
  trimEvents: db.prepare(`
    DELETE FROM project_events
     WHERE project_id = @project_id
       AND id NOT IN (
         SELECT id FROM project_events WHERE project_id = @project_id
          ORDER BY id DESC LIMIT @keep
       )
  `),
  dropEvent: db.prepare('DELETE FROM project_events WHERE id = ? AND project_id = ?'),

  addChange: db.prepare(`
    INSERT INTO project_changes
      (project_id, event_id, batch, action, path, from_path, before, after, created_at)
    VALUES (@project_id, @event_id, @batch, @action, @path, @from_path, @before, @after, @ts)
  `),
  changesIn: db.prepare(
    'SELECT * FROM project_changes WHERE project_id = ? AND batch = ? ORDER BY id'
  ),
  lastBatch: db.prepare(`
    SELECT batch FROM project_changes
     WHERE project_id = ? AND undone = 0 ORDER BY id DESC LIMIT 1
  `),
  markUndone: db.prepare('UPDATE project_changes SET undone = 1 WHERE project_id = ? AND batch = ?'),
  bindChanges: db.prepare(
    'UPDATE project_changes SET event_id = ? WHERE project_id = ? AND batch = ?'
  ),

  status: db.prepare(
    'UPDATE projects SET status = @status, status_set_by = @by, updated_at = @ts WHERE id = @id AND user_id = @user_id'
  ),
  task: db.prepare(
    'UPDATE projects SET task = ?, updated_at = ? WHERE id = ?'
  ),
  openPath: db.prepare('UPDATE projects SET open_path = ? WHERE id = ? AND user_id = ?'),
  origin: db.prepare(
    'UPDATE projects SET origin = @origin, origin_ref = @ref, origin_label = @label WHERE id = @id'
  ),

  facts: db.prepare(`
    SELECT id, fact_type, content, normalized_key, confidence, created_at, updated_at
      FROM project_memories
     WHERE project_id = ? AND active = 1
     ORDER BY updated_at DESC
  `),
  factByKey: db.prepare(
    'SELECT * FROM project_memories WHERE project_id = ? AND normalized_key = ?'
  ),
  factCount: db.prepare(
    'SELECT COUNT(*) AS n FROM project_memories WHERE project_id = ? AND active = 1'
  ),
  addFact: db.prepare(`
    INSERT INTO project_memories
      (project_id, fact_type, content, normalized_key, confidence, created_at, updated_at)
    VALUES (@project_id, @fact_type, @content, @normalized_key, @confidence, @ts, @ts)
  `),
  reviseFact: db.prepare(`
    UPDATE project_memories
       SET fact_type = @fact_type, content = @content, confidence = @confidence,
           updated_at = @ts, active = 1
     WHERE id = @id
  `),
  dropFactByKey: db.prepare(
    'DELETE FROM project_memories WHERE project_id = ? AND normalized_key = ?'
  ),
  dropFactById: db.prepare('DELETE FROM project_memories WHERE project_id = ? AND id = ?'),
  oldestFact: db.prepare(`
    SELECT id FROM project_memories WHERE project_id = ? AND active = 1
     ORDER BY updated_at ASC LIMIT 1
  `),

  activity: db.prepare(`
    SELECT id, kind, summary, detail, created_at
      FROM project_activity WHERE project_id = ? ORDER BY id DESC LIMIT ?
  `),
  lastActivity: db.prepare(
    'SELECT kind, summary, created_at FROM project_activity WHERE project_id = ? ORDER BY id DESC LIMIT 1'
  ),
  addActivity: db.prepare(`
    INSERT INTO project_activity (project_id, kind, summary, detail, created_at)
    VALUES (@project_id, @kind, @summary, @detail, @ts)
  `),
  trimActivity: db.prepare(`
    DELETE FROM project_activity
     WHERE project_id = @project_id
       AND id NOT IN (
         SELECT id FROM project_activity WHERE project_id = @project_id
          ORDER BY id DESC LIMIT @keep
       )
  `),

  run: db.prepare('SELECT * FROM project_runs WHERE project_id = ?'),
  saveRun: db.prepare(`
    INSERT INTO project_runs (project_id, output, errors, ran_at)
    VALUES (@project_id, @output, @errors, @ts)
    ON CONFLICT(project_id) DO UPDATE SET output = @output, errors = @errors, ran_at = @ts
  `)
};

/* ------------------------------------------------------------------ *
 * Projects
 * ------------------------------------------------------------------ */

function list(userId) {
  return SQL.list.all(userId).map(present);
}

function find(userId, id) {
  const number = Number(id);
  if (!Number.isInteger(number) || number < 1) return null;
  return SQL.find.get(number, userId) || null;
}

function present(row) {
  if (!row) return null;

  let plan = null;
  try {
    plan = row.plan ? JSON.parse(row.plan) : null;
  } catch {
    plan = null;
  }

  return {
    id: row.id,
    name: row.name,
    goal: row.goal,
    kind: row.kind,
    stack: row.stack,
    mode: row.mode,
    plan,
    status: row.status,
    status_set_by: row.status_set_by,
    task: row.task,
    open_path: row.open_path,
    origin: row.origin
      ? { kind: row.origin, ref: row.origin_ref, label: row.origin_label }
      : null,
    file_count: row.file_count,
    // Present only on the list query, where one line of history per project
    // is worth a subquery and the whole history is not.
    latest: row.last_summary
      ? { summary: row.last_summary, at: row.last_summary_at }
      : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    opened_at: row.opened_at
  };
}

function create(userId, { name, goal, kind, mode }) {
  if (SQL.count.get(userId).n >= LIMITS.projects) {
    return { error: `That is as many projects as Aria keeps for one person (${LIMITS.projects}). Finish or remove one first.` };
  }

  const cleanName = String(name || '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.nameLength);
  if (cleanName.length < 2) return { error: 'Give the project a name.' };

  const ts = now();
  const result = SQL.create.run({
    user_id: userId,
    name: cleanName,
    goal: String(goal || '').trim().slice(0, LIMITS.goalLength) || null,
    kind: KINDS.indexOf(kind) === -1 ? 'web' : kind,
    stack: null,
    mode: MODES.indexOf(mode) === -1 ? 'with' : mode,
    ts
  });

  const project = SQL.find.get(Number(result.lastInsertRowid), userId);
  note(project.id, 'started', `Started ${project.name}.`, project.goal || null);

  return { project };
}

function update(userId, id, changes) {
  const project = find(userId, id);
  if (!project) return null;

  SQL.update.run({
    id: project.id,
    user_id: userId,
    name:
      changes.name === undefined
        ? project.name
        : String(changes.name).replace(/\s+/g, ' ').trim().slice(0, LIMITS.nameLength) || project.name,
    goal:
      changes.goal === undefined
        ? project.goal
        : String(changes.goal).trim().slice(0, LIMITS.goalLength) || null,
    stack: changes.stack === undefined ? project.stack : String(changes.stack).slice(0, 200) || null,
    mode:
      changes.mode === undefined || MODES.indexOf(changes.mode) === -1
        ? project.mode
        : changes.mode,
    plan: changes.plan === undefined ? project.plan : JSON.stringify(changes.plan),
    ts: now()
  });

  const after = SQL.find.get(project.id, userId);

  // Worth a line because the name is how they will look for it later. A goal
  // reworded or a mode changed is not something anybody wants recounted.
  if (after.name !== project.name) {
    note(project.id, 'renamed', `Renamed from ${project.name} to ${after.name}.`, null);
  }

  return after;
}

function open(userId, id) {
  SQL.open.run(now(), Number(id), userId);
}

/**
 * Remembering which file was open.
 *
 * Small, and the difference between coming back to a project and coming back
 * to a file list. Silently ignored if the path is not one of the project's,
 * because it arrives from a browser and a stale tab is not an error worth
 * showing anybody.
 */
function markOpen(userId, id, path) {
  const project = find(userId, id);
  if (!project) return;

  const wanted = typeof path === 'string' && path ? path : null;
  if (wanted && !SQL.file.get(project.id, wanted)) return;

  SQL.openPath.run(wanted, project.id, userId);
}

/* ------------------------------------------------------------------ *
 * Where it is up to
 * ------------------------------------------------------------------ */

/**
 * Setting the status.
 *
 * `by` matters more than it looks. Aria proposes a status from what just
 * happened, but the moment somebody sets it themselves that is the answer,
 * and she stops overriding it — being told the project is paused and then
 * having it announce itself as building again is the kind of small
 * disagreement that makes software feel like it is not listening.
 */
function setStatus(userId, id, status, by) {
  const project = find(userId, id);
  if (!project) return null;
  if (STATUSES.indexOf(status) === -1) return null;

  // She defers to a person's own reading of their project.
  if (by === 'aria' && project.status_set_by === 'them') return project;
  if (project.status === status) return project;

  SQL.status.run({
    id: project.id,
    user_id: userId,
    status,
    by: by === 'them' ? 'them' : 'aria',
    ts: now()
  });

  note(project.id, 'status', `Moved to ${LABEL[status]}.`, null);

  return SQL.find.get(project.id, userId);
}

const LABEL = {
  planning: 'planning',
  building: 'building',
  debugging: 'debugging',
  polishing: 'polishing',
  complete: 'complete',
  paused: 'paused'
};

/** The one line answering "what was I doing?". Not history — it is replaced. */
function setTask(projectId, task) {
  const line = String(task || '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.taskLength);
  SQL.task.run(line || null, now(), Number(projectId));
  return line || null;
}

function setOrigin(projectId, origin) {
  if (!origin || !origin.kind) return;
  SQL.origin.run({
    id: Number(projectId),
    origin: String(origin.kind).slice(0, 20),
    ref: origin.ref ? String(origin.ref).slice(0, 80) : null,
    label: origin.label ? String(origin.label).slice(0, 120) : null
  });
}

/* ------------------------------------------------------------------ *
 * What Aria knows about this project
 *
 * Every function here takes a project id and nothing else can be passed in
 * its place. A project id only ever comes from find(), which requires the
 * session's user, so there is no route through this module that reads one
 * person's project facts on behalf of another.
 * ------------------------------------------------------------------ */

function normalizeKey(key) {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function facts(projectId) {
  return SQL.facts.all(Number(projectId));
}

/**
 * One thing learned about the project.
 *
 * Returns what actually changed rather than throwing, because this is called
 * from a pass that must never be the reason a build turn failed. A fact that
 * says the same thing as the one already held under that key is not an
 * update — rewriting the timestamp would make the panel reorder itself for
 * no reason anybody could see.
 */
function rememberFact(projectId, candidate) {
  const id = Number(projectId);
  const key = normalizeKey(candidate && candidate.normalized_key);
  const content = String((candidate && candidate.content) || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.factLength);

  if (!key || content.length < 4) return { skipped: true };

  const type = FACT_TYPES.indexOf(candidate.fact_type) === -1 ? 'decision' : candidate.fact_type;
  const confidence =
    CONFIDENCE.indexOf(candidate.confidence) === -1 ? 'medium' : candidate.confidence;

  const held = SQL.factByKey.get(id, key);

  if (held) {
    if (held.content === content && held.confidence === confidence && held.active) {
      return { unchanged: true };
    }
    SQL.reviseFact.run({ id: held.id, fact_type: type, content, confidence, ts: now() });
    return { updated: true };
  }

  // Full: the least recently touched fact makes room. A project that has
  // moved on from a decision made forty facts ago is the normal case.
  if (SQL.factCount.get(id).n >= LIMITS.facts) {
    const oldest = SQL.oldestFact.get(id);
    if (oldest) SQL.dropFactById.run(id, oldest.id);
  }

  SQL.addFact.run({
    project_id: id,
    fact_type: type,
    content,
    normalized_key: key,
    confidence,
    ts: now()
  });

  return { created: true };
}

function forgetFact(projectId, key) {
  return SQL.dropFactByKey.run(Number(projectId), normalizeKey(key)).changes > 0;
}

function forgetFactId(projectId, factId) {
  return SQL.dropFactById.run(Number(projectId), Number(factId)).changes > 0;
}

/* ------------------------------------------------------------------ *
 * What has happened to it
 * ------------------------------------------------------------------ */

/**
 * One line of history.
 *
 * Called from exactly two places: the mechanical moments below, where the
 * thing plainly happened, and the note-taking pass, where Aria says a
 * feature landed or a bug went. Nothing calls it per file write.
 */
function note(projectId, kind, summary, detail) {
  const line = String(summary || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!line) return null;
  if (ACTIVITY_KINDS.indexOf(kind) === -1) return null;

  // The same thing twice in a row is not history, it is a stutter. Aria can
  // land on the same summary two turns running when the second turn is about
  // the same piece of work, and "Adding a note now saves it" listed twice
  // makes the whole panel less believable. A repeat after something else
  // happened is real and is kept.
  const last = SQL.lastActivity.get(Number(projectId));
  if (last && last.kind === kind && last.summary === line) return null;

  const ts = now();
  const result = SQL.addActivity.run({
    project_id: Number(projectId),
    kind,
    summary: line,
    detail: detail ? String(detail).slice(0, 400) : null,
    ts
  });

  SQL.trimActivity.run({ project_id: Number(projectId), keep: LIMITS.activity });

  return { id: Number(result.lastInsertRowid), kind, summary: line, created_at: ts };
}

function activity(projectId, limit) {
  return SQL.activity.all(Number(projectId), Math.min(Number(limit) || LIMITS.activity, LIMITS.activity));
}

function remove(userId, id) {
  return SQL.remove.run(Number(id), userId).changes > 0;
}

/* ------------------------------------------------------------------ *
 * Files
 * ------------------------------------------------------------------ */

function tree(projectId) {
  return SQL.tree.all(projectId).map((row) => ({
    path: row.path,
    bytes: row.bytes,
    runnable: RUNNABLE.indexOf(extensionOf(row.path)) !== -1,
    updated_at: row.updated_at
  }));
}

function files(projectId) {
  return SQL.files.all(projectId);
}

function readFile(projectId, path) {
  return SQL.file.get(projectId, path) || null;
}

/** Whether another `bytes` of content would fit, in this file and overall. */
function room(projectId, path, bytes) {
  if (bytes > LIMITS.fileBytes) {
    return `That file is larger than Aria keeps (${Math.round(LIMITS.fileBytes / 1000)}KB).`;
  }

  const existing = SQL.file.get(projectId, path);
  const total = SQL.totalBytes.get(projectId).n - (existing ? existing.content.length : 0) + bytes;

  if (total > LIMITS.projectBytes) {
    return 'That would take the project over the size Aria keeps for one.';
  }
  if (!existing && SQL.fileCount.get(projectId).n >= LIMITS.files) {
    return `That is as many files as one project holds here (${LIMITS.files}).`;
  }

  return null;
}

/**
 * Creates or replaces a file, and records what was there before.
 *
 * `before` is kept whether the caller is a person or Aria, because undo has
 * to work either way — and because "what did that change" is a question
 * worth being able to answer afterwards.
 */
const writeFile = db.transaction((projectId, path, content, record) => {
  const text = String(content == null ? '' : content);
  const checked = checkPath(path);
  if (checked.error) return { error: checked.error };

  const tooBig = room(projectId, checked.path, text.length);
  if (tooBig) return { error: tooBig };

  const existing = SQL.file.get(projectId, checked.path);
  const ts = now();

  if (existing) {
    if (existing.content === text) return { unchanged: true, path: checked.path };
    SQL.writeFile.run(text, ts, projectId, checked.path);
  } else {
    SQL.addFile.run({ project_id: projectId, path: checked.path, content: text, ts });
  }

  SQL.touch.run(ts, projectId);

  if (record && record.batch) {
    SQL.addChange.run({
      project_id: projectId,
      event_id: null,
      batch: record.batch,
      action: existing ? 'update' : 'create',
      path: checked.path,
      from_path: null,
      before: existing ? existing.content : null,
      after: text,
      ts
    });
  }

  return { path: checked.path, created: !existing, updated: Boolean(existing) };
});

const renameFile = db.transaction((projectId, from, to, record) => {
  const source = checkPath(from);
  const target = checkPath(to);
  if (source.error) return { error: source.error };
  if (target.error) return { error: target.error };

  const existing = SQL.file.get(projectId, source.path);
  if (!existing) return { error: `There is no ${source.path} in this project.` };
  if (SQL.file.get(projectId, target.path)) {
    return { error: `There is already a ${target.path}.` };
  }

  const ts = now();
  SQL.renameFile.run(target.path, ts, projectId, source.path);
  SQL.touch.run(ts, projectId);

  if (record && record.batch) {
    SQL.addChange.run({
      project_id: projectId,
      event_id: null,
      batch: record.batch,
      action: 'rename',
      path: target.path,
      from_path: source.path,
      before: null,
      after: null,
      ts
    });
  }

  return { from: source.path, to: target.path };
});

const deleteFile = db.transaction((projectId, path, record) => {
  const checked = checkPath(path);
  if (checked.error) return { error: checked.error };

  const existing = SQL.file.get(projectId, checked.path);
  if (!existing) return { error: `There is no ${checked.path} in this project.` };

  const ts = now();
  SQL.dropFile.run(projectId, checked.path);
  SQL.touch.run(ts, projectId);

  if (record && record.batch) {
    SQL.addChange.run({
      project_id: projectId,
      event_id: null,
      batch: record.batch,
      action: 'delete',
      path: checked.path,
      from_path: null,
      before: existing.content,
      after: null,
      ts
    });
  }

  return { path: checked.path, deleted: true };
});

/* ------------------------------------------------------------------ *
 * The conversation, and what changed
 * ------------------------------------------------------------------ */

function events(projectId) {
  return SQL.events.all(projectId).map((row) =>
    Object.assign({}, row, { work: row.work ? safeParse(row.work) : null })
  );
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const addEvent = db.transaction((projectId, role, kind, content, work) => {
  const ts = now();

  const result = SQL.addEvent.run({
    project_id: projectId,
    role,
    kind: String(kind || 'said').slice(0, 24),
    content: String(content || '').slice(0, 20000),
    work: work ? JSON.stringify(work).slice(0, 20000) : null,
    ts
  });

  SQL.trimEvents.run({ project_id: projectId, keep: LIMITS.events });

  return {
    id: Number(result.lastInsertRowid),
    role,
    kind,
    content,
    work: work || null,
    created_at: ts
  };
});

function removeEvent(projectId, eventId) {
  return SQL.dropEvent.run(Number(eventId), projectId).changes > 0;
}

function bindChanges(projectId, batch, eventId) {
  SQL.bindChanges.run(eventId, projectId, batch);
}

function changesIn(projectId, batch) {
  return SQL.changesIn.all(projectId, batch);
}

/**
 * Puts a batch of Aria's changes back.
 *
 * Undo is what makes it safe to let her write at all: a person who can put it
 * back in one press does not have to read every edit before allowing it. The
 * batch is replayed backwards, so a create-then-rename comes apart in the
 * right order.
 */
const undo = db.transaction((projectId, batch) => {
  const changes = SQL.changesIn.all(projectId, batch);
  if (!changes.length) return { error: 'There is nothing to put back.' };

  const ts = now();

  for (let i = changes.length - 1; i >= 0; i--) {
    const change = changes[i];

    if (change.action === 'create') {
      SQL.dropFile.run(projectId, change.path);
    } else if (change.action === 'update') {
      SQL.writeFile.run(change.before == null ? '' : change.before, ts, projectId, change.path);
    } else if (change.action === 'delete') {
      const back = SQL.file.get(projectId, change.path);
      if (back) SQL.writeFile.run(change.before == null ? '' : change.before, ts, projectId, change.path);
      else {
        SQL.addFile.run({
          project_id: projectId,
          path: change.path,
          content: change.before == null ? '' : change.before,
          ts
        });
      }
    } else if (change.action === 'rename') {
      SQL.renameFile.run(change.from_path, ts, projectId, change.path);
    }
  }

  SQL.markUndone.run(projectId, batch);
  SQL.touch.run(ts, projectId);

  return { undone: changes.length };
});

function lastBatch(projectId) {
  const row = SQL.lastBatch.get(projectId);
  return row ? row.batch : null;
}

/* ------------------------------------------------------------------ *
 * Running
 * ------------------------------------------------------------------ */

const OUTPUT_MAX = 12000;

/**
 * What the sandboxed frame reported.
 *
 * Trimmed from the front, because the end of a run is where the failure is,
 * and stored per project rather than appended — the last run is the one
 * anybody is debugging.
 */
function saveRun(projectId, output, errors) {
  const text = String(output || '');

  SQL.saveRun.run({
    project_id: projectId,
    output: text.length > OUTPUT_MAX ? '…\n' + text.slice(-OUTPUT_MAX) : text,
    errors: Number(errors) || 0,
    ts: now()
  });
}

function lastRun(projectId) {
  return SQL.run.get(projectId) || null;
}

module.exports = {
  LIMITS,
  MODES,
  KINDS,
  STATUSES,
  FACT_TYPES,
  RUNNABLE,
  checkPath,
  extensionOf,
  list,
  find,
  present,
  create,
  update,
  open,
  markOpen,
  remove,
  setStatus,
  setTask,
  setOrigin,
  normalizeKey,
  facts,
  rememberFact,
  forgetFact,
  forgetFactId,
  note,
  activity,
  tree,
  files,
  readFile,
  writeFile,
  renameFile,
  deleteFile,
  events,
  addEvent,
  removeEvent,
  bindChanges,
  changesIn,
  undo,
  lastBatch,
  saveRun,
  lastRun
};
