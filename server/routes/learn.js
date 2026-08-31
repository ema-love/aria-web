'use strict';

/**
 * Aria — Learn routes
 *
 *   GET    /api/learn                              the library, and where you are in it
 *   GET    /api/learn/resume                       one line for Home, and where Continue goes
 *   GET    /api/learn/search?q=                    search the curriculum
 *   GET    /api/learn/paths/:path                  one path, with this person's progress
 *   POST   /api/learn/paths/:path/start            begin it
 *   DELETE /api/learn/paths/:path                  leave it, and forget the work in it
 *   GET    /api/learn/paths/:path/topics/:topic    one topic and the lesson so far
 *   PUT    /api/learn/paths/:path/topics/:topic    done / not done, and how solid it felt
 *   POST   /api/learn/paths/:path/topics/:topic/ask   ask Aria, streamed
 *   DELETE /api/learn/paths/:path/topics/:topic/lesson   start the lesson over
 *
 * The curriculum is identical for everybody and needs no ownership check.
 * Everything personal — enrolments, progress, lessons — is keyed on the
 * session's user id and never on anything the browser sent.
 */

const express = require('express');

const paths = require('../paths');
const learning = require('../learning');
const users = require('../users');
const memory = require('../memory');
const aria = require('../ai/aria');
const tutor = require('../ai/tutor');
const extract = require('../ai/extract');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

const REPLY_MAX = 4000;

/** Resolves a topic within a path, or ends the request. Null means it ended. */
function locate(req, res) {
  const found = paths.topic(req.params.path, req.params.topic);
  if (!found) {
    res.status(404).json({ error: 'There is no such topic in that path.' });
    return null;
  }
  return found;
}

/* ------------------------------------------------------------------ *
 * The library
 * ------------------------------------------------------------------ */

router.get('/learn', requireAuth, (req, res) => {
  const profile = users.readProfile(req.user.id);

  res.json(
    Object.assign(learning.overview(req.user.id, profile), {
      // Said up front, so Learn can be honest about the interactive parts
      // before anybody presses anything.
      ready: aria.available()
    })
  );
});

router.get('/learn/resume', requireAuth, (req, res) => {
  res.json({ resume: learning.resume(req.user.id) });
});

router.get('/learn/search', requireAuth, (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
  res.json({ query, results: paths.search(query) });
});

/* ------------------------------------------------------------------ *
 * One path
 * ------------------------------------------------------------------ */

router.get('/learn/paths/:path', requireAuth, (req, res) => {
  const detail = paths.detail(req.params.path);
  if (!detail) return res.status(404).json({ error: 'No such path.' });

  const profile = users.readProfile(req.user.id);
  const suggested = paths.suggestedStart(req.params.path, profile && profile.experience);

  res.json({
    path: detail,
    progress: learning.pathProgress(req.user.id, req.params.path),
    // Where Aria would suggest beginning, and which modules that skips past.
    // Both are offered, never imposed — the earlier modules stay in the path.
    suggested_start: suggested,
    skippable: paths.skippable(req.params.path, profile && profile.experience),
    ready: aria.available()
  });
});

router.post('/learn/paths/:path/start', requireAuth, (req, res) => {
  const profile = users.readProfile(req.user.id);
  const started = learning.start(req.user.id, req.params.path, profile);

  if (!started) return res.status(404).json({ error: 'No such path.' });

  res.status(201).json({
    progress: learning.pathProgress(req.user.id, req.params.path)
  });
});

router.delete('/learn/paths/:path', requireAuth, (req, res) => {
  if (!paths.exists(req.params.path)) {
    return res.status(404).json({ error: 'No such path.' });
  }

  learning.leave(req.user.id, req.params.path);
  res.json({ left: req.params.path });
});

/* ------------------------------------------------------------------ *
 * One topic
 * ------------------------------------------------------------------ */

router.get('/learn/paths/:path/topics/:topic', requireAuth, (req, res) => {
  const found = locate(req, res);
  if (!found) return;

  const held = learning.enrolment(req.user.id, req.params.path);

  // Reading a topic is allowed before starting the path — you should be able
  // to see what you would be signing up for. Only the interactive parts and
  // the progress require having started.
  if (held) learning.open(req.user.id, req.params.path, req.params.topic);

  const progress = learning.pathProgress(req.user.id, req.params.path);

  res.json({
    path: found.path,
    module: found.module,
    topic: found.topic,
    position: found.position,
    previous: found.previous,
    next: found.next,
    started: Boolean(held),
    progress: progress.topics[req.params.topic] || null,
    path_progress: {
      planned_done: progress.planned_done,
      planned_total: progress.planned_total,
      finished: progress.finished
    },
    lesson: held ? learning.turns(req.user.id, req.params.path, req.params.topic) : [],
    ready: aria.available()
  });
});

router.put('/learn/paths/:path/topics/:topic', requireAuth, (req, res) => {
  const found = locate(req, res);
  if (!found) return;

  // Shape first, state second. Whether the request is well formed does not
  // depend on where this person is in the path, and answering a nonsense
  // confidence with "start the path first" sends whoever wrote it hunting in
  // the wrong place.
  const body = req.body || {};
  const changes = {};

  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') {
      return res.status(400).json({ error: 'Done is either true or false.' });
    }
    changes.done = body.done;
  }

  if (body.confidence !== undefined) {
    if (body.confidence !== null && learning.CONFIDENCE.indexOf(body.confidence) === -1) {
      return res.status(400).json({ error: 'That is not one of the options.' });
    }
    changes.confidence = body.confidence === null ? null : body.confidence;
  }

  if (!Object.keys(changes).length) {
    return res.status(400).json({ error: 'There was nothing to change.' });
  }

  if (!learning.enrolment(req.user.id, req.params.path)) {
    return res.status(409).json({ error: 'Start the path before keeping progress in it.' });
  }

  const saved = learning.mark(req.user.id, req.params.path, req.params.topic, changes);

  res.json({
    progress: saved,
    path_progress: learning.pathProgress(req.user.id, req.params.path)
  });
});

router.delete('/learn/paths/:path/topics/:topic/lesson', requireAuth, (req, res) => {
  const found = locate(req, res);
  if (!found) return;

  learning.clearLesson(req.user.id, req.params.path, req.params.topic);
  res.json({ cleared: true });
});

/* ------------------------------------------------------------------ *
 * Asking Aria, inside a lesson
 * ------------------------------------------------------------------ */

/**
 * What the memory extractor is shown for a turn that was a button rather than
 * a sentence.
 *
 * Pressing "I don't follow" on a named topic is a real statement about the
 * person, and one of the most useful things Aria can carry forward — it is
 * exactly the recurring struggle memory exists for. So it is written out as
 * what they said, with the subject they said it about, and nothing more is
 * invented on their behalf.
 */
function extractable(kind, text, topic) {
  if (kind === 'reply') return text;
  if (kind === 'simpler') return `I don’t follow the explanation of ${topic.name}.`;
  return null;
}

router.post('/learn/paths/:path/topics/:topic/ask', requireAuth, async (req, res) => {
  const found = locate(req, res);
  if (!found) return;

  // Shape first, state second: an action Aria does not have is not an action
  // whether or not the path has been started, and saying so plainly is more
  // use to whoever sent it than "start the path first".
  const body = req.body || {};
  const kind = typeof body.kind === 'string' ? body.kind : 'reply';

  if (!tutor.isKind(kind)) {
    return res.status(400).json({ error: 'Aria doesn’t have that as an option.' });
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';

  if (kind === 'reply') {
    if (!text) return res.status(400).json({ error: 'There was nothing in that.' });
    if (text.length > REPLY_MAX) {
      return res.status(400).json({
        error: `That is longer than Aria can take in one go (${REPLY_MAX} characters).`
      });
    }
  }

  const held = learning.enrolment(req.user.id, req.params.path);
  if (!held) {
    return res.status(409).json({ error: 'Start the path before working through it with Aria.' });
  }

  // Opening the topic is recorded before anything can fail, so the bookmark
  // is right even if the answer never arrives.
  learning.open(req.user.id, req.params.path, req.params.topic);

  const asked = tutor.asked(kind, text);
  const question = learning.addTurn(
    req.user.id,
    req.params.path,
    req.params.topic,
    'user',
    kind,
    asked
  );

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  const send = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  send('start', { turn: question });

  const abort = new AbortController();
  res.on('close', () => abort.abort());

  const profile = users.readProfile(req.user.id);
  const progress = learning.pathProgress(req.user.id, req.params.path);

  // The lesson is about a subject, so recall is asked for what bears on that
  // subject rather than on the button they pressed.
  const memories = memory.retrieve(
    req.user.id,
    [found.topic.name, (found.topic.keywords || []).join(' '), text].join(' '),
    { limit: 6 }
  );

  // Everything before this turn. The turn just written is the question, and
  // it is added as the last message by the tutor rather than twice here.
  const before = learning
    .turns(req.user.id, req.params.path, req.params.topic)
    .filter((turn) => turn.id !== question.id);

  const messages = tutor.build({
    user: req.user,
    profile,
    memories,
    path: found.path,
    module: found.module,
    topic: found.topic,
    position: found.position,
    done: progress.done,
    skipped: held.start_topic_id !== paths.sequence(req.params.path)[0].topic_id,
    turns: before,
    kind,
    text
  });

  let answer = '';

  try {
    for await (const delta of aria.stream({ messages, signal: abort.signal })) {
      answer += delta;
      send('delta', { text: delta });
    }

    if (!answer.trim()) {
      throw new aria.AriaError('empty', 'Aria didn’t manage to say anything that time. Try again.');
    }

    const saved = learning.addTurn(
      req.user.id,
      req.params.path,
      req.params.topic,
      'assistant',
      kind,
      answer
    );

    send('done', { turn: saved });

    // Noticing happens after the answer has gone, and never delays it.
    const noticed = extractable(kind, text, found.topic);
    if (noticed) {
      extract
        .learn({
          userId: req.user.id,
          name: req.user.name,
          userText: noticed,
          ariaText: answer
        })
        .catch((error) => console.error('memory extraction failed:', error && error.message));
    }
  } catch (error) {
    if (answer.trim()) {
      const saved = learning.addTurn(
        req.user.id,
        req.params.path,
        req.params.topic,
        'assistant',
        kind,
        answer
      );
      send('error', {
        message: 'Aria stopped partway through that.',
        code: error && error.code,
        partial: saved
      });
    } else {
      // Nothing came back, so the request does not stay in the lesson on its
      // own with no answer under it.
      learning.clearTurn(req.user.id, question.id);
      send('error', {
        message: (error && error.message) || 'Something went wrong while Aria was thinking.',
        code: (error && error.code) || 'unknown',
        retry: { kind, text }
      });

      if (!error || error.name !== 'AriaError') console.error(error);
    }
  } finally {
    res.end();
  }
});

module.exports = router;
