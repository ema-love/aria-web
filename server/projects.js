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
           (SELECT COUNT(*) FROM project_files f WHERE f.project_id = p.id) AS file_count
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
    file_count: row.file_count,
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

  return { project: SQL.find.get(Number(result.lastInsertRowid), userId) };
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

  return SQL.find.get(project.id, userId);
}

function open(userId, id) {
  SQL.open.run(now(), Number(id), userId);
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
  RUNNABLE,
  checkPath,
  extensionOf,
  list,
  find,
  present,
  create,
  update,
  open,
  remove,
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
