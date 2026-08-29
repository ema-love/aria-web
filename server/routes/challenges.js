'use strict';

/**
 * Aria — practice routes
 *
 *   POST   /api/learn/paths/:path/topics/:topic/challenges   set one
 *   GET    /api/learn/paths/:path/topics/:topic/challenges   the current one
 *   POST   /api/challenges/:id/hint                          the next rung only
 *   POST   /api/challenges/:id/answer                        submit, and get marked
 *   POST   /api/challenges/:id/walkthrough                   ask to be shown
 *   DELETE /api/challenges/:id                               throw an unattempted one away
 *
 * Every challenge is resolved by (id, session user). A challenge that is not
 * yours does not exist as far as these are concerned — and what a good answer
 * contains, along with every hint that has not been asked for, never leaves
 * this process.
 */

const express = require('express');

const paths = require('../paths');
const learning = require('../learning');
const challenges = require('../challenges');
const users = require('../users');
const aria = require('../ai/aria');
const challenge = require('../ai/challenge');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

/** Resolves a topic within a path, or ends the request. Null means it ended. */
function locate(req, res, pathId, topicId) {
  const found = paths.topic(pathId, topicId);
  if (!found) {
    res.status(404).json({ error: 'There is no such topic in that path.' });
    return null;
  }
  return found;
}

/** Resolves a challenge of this person's, or ends the request. */
function owned(req, res) {
  const row = challenges.find(req.user.id, req.params.id);

  // Deliberately the same answer as one that never existed, so the response
  // cannot be used to find out what other people have been set.
  if (!row) {
    res.status(404).json({ error: 'No such challenge.' });
    return null;
  }
  return row;
}

/** Turns an AriaError into the sentence she is willing to say about it. */
function saySomethingWentWrong(res, error, fallback) {
  if (error && error.name === 'AriaError') {
    const status = error.code === 'unavailable' ? 503 : 502;
    return res.status(status).json({ error: error.message, code: error.code });
  }

  console.error(error);
  return res.status(500).json({ error: fallback });
}

/* ------------------------------------------------------------------ *
 * Setting one
 * ------------------------------------------------------------------ */

router.get('/learn/paths/:path/topics/:topic/challenges', requireAuth, (req, res) => {
  const found = locate(req, res, req.params.path, req.params.topic);
  if (!found) return;

  const history = challenges.forTopic(req.user.id, req.params.path, req.params.topic);

  res.json({
    challenge: challenges.present(history[0] || null),
    // How many have been attempted here, so the panel can say "another one"
    // rather than pretending this is the first.
    attempted: history.filter((row) => row.verdict).length,
    forms: paths.challengeForms(req.params.path).map((id) => ({
      id,
      label: challenges.TYPES[id].label
    })),
    ready: aria.available()
  });
});

router.post('/learn/paths/:path/topics/:topic/challenges', requireAuth, async (req, res) => {
  const found = locate(req, res, req.params.path, req.params.topic);
  if (!found) return;

  const body = req.body || {};
  const wanted = typeof body.type === 'string' ? body.type : null;

  if (wanted && paths.challengeForms(req.params.path).indexOf(wanted) === -1) {
    return res.status(400).json({ error: 'That isn’t one of the forms this path practises.' });
  }

  if (!learning.enrolment(req.user.id, req.params.path)) {
    return res.status(409).json({ error: 'Start the path before practising it.' });
  }

  const profile = users.readProfile(req.user.id);

  // Difficulty first: it decides which forms can carry this one.
  const { difficulty, reason } = challenges.pitch(
    req.user.id,
    req.params.path,
    req.params.topic,
    profile,
    found.topic
  );

  const type = challenges.chooseType(req.user.id, req.params.path, req.params.topic, {
    type: wanted,
    difficulty
  });
  if (!type) return res.status(409).json({ error: 'This path has nothing to practise yet.' });

  try {
    const written = await challenge.write({
      user: req.user,
      profile,
      path: found.path,
      module: found.module,
      topic: found.topic,
      type,
      difficulty,
      // So practising twice is practising two different things.
      avoid: challenges
        .forTopic(req.user.id, req.params.path, req.params.topic)
        .map((row) => row.prompt)
    });

    const saved = challenges.create(req.user.id, req.params.path, req.params.topic, {
      ...written,
      // Why it is pitched where it is. Only set when something actually moved
      // it — announcing "this is standard because you said you were standard"
      // is noise.
      pitch: reason
    });

    // Opening practice on a topic is still working on it, so the bookmark
    // moves with it.
    learning.open(req.user.id, req.params.path, req.params.topic);

    res.status(201).json({ challenge: challenges.present(saved) });
  } catch (error) {
    saySomethingWentWrong(res, error, 'Aria couldn’t set that one. Try again in a moment.');
  }
});

/* ------------------------------------------------------------------ *
 * Working on one
 * ------------------------------------------------------------------ */

/**
 * One rung of the ladder.
 *
 * The hints exist already — they were written with the challenge — so this is
 * a read rather than another trip to the model, and it is instant. What it is
 * not is a way to fetch all four: each call hands over exactly one more.
 */
router.post('/challenges/:id/hint', requireAuth, (req, res) => {
  const row = owned(req, res);
  if (!row) return;

  if (row.verdict) {
    return res.status(409).json({ error: 'That one is already marked.' });
  }

  const taken = challenges.takeHint(req.user.id, row.id);
  if (!taken) return res.status(404).json({ error: 'No such challenge.' });

  if (!taken.hint) {
    return res.status(409).json({
      error: 'That is every hint Aria has for this one. She can walk you through it instead.'
    });
  }

  res.json({ hint: taken.hint, challenge: challenges.present(taken.row) });
});

router.post('/challenges/:id/answer', requireAuth, async (req, res) => {
  const row = owned(req, res);
  if (!row) return;

  const body = req.body || {};
  const answer = typeof body.answer === 'string' ? body.answer.trim() : '';

  if (!answer) return res.status(400).json({ error: 'There was nothing in that.' });
  if (answer.length > challenges.ANSWER_MAX) {
    return res.status(400).json({
      error: `That is longer than Aria can take in one go (${challenges.ANSWER_MAX} characters).`
    });
  }

  if (row.verdict) {
    return res.status(409).json({ error: 'That one has already been marked.' });
  }

  const found = paths.topic(row.path_id, row.topic_id);
  if (!found) return res.status(404).json({ error: 'No such challenge.' });

  const profile = users.readProfile(req.user.id);

  try {
    const marked = await challenge.mark({
      user: req.user,
      profile,
      path: found.path,
      module: found.module,
      topic: found.topic,
      challenge: row,
      answer
    });

    const saved = challenges.record(req.user.id, row.id, answer, marked);
    learning.open(req.user.id, row.path_id, row.topic_id);

    res.json({ challenge: challenges.present(saved) });
  } catch (error) {
    saySomethingWentWrong(
      res,
      error,
      'Aria couldn’t mark that one. Your answer is still here — try sending it again.'
    );
  }
});

/**
 * Being shown the answer.
 *
 * Recorded as its own verdict rather than as a failure. Asking to be walked
 * through something you are stuck on is the correct move, and a progress page
 * that treats it as a mistake teaches people not to ask.
 */
router.post('/challenges/:id/walkthrough', requireAuth, async (req, res) => {
  const row = owned(req, res);
  if (!row) return;

  if (row.verdict) {
    return res.status(409).json({ error: 'That one is already marked.' });
  }

  const found = paths.topic(row.path_id, row.topic_id);
  if (!found) return res.status(404).json({ error: 'No such challenge.' });

  const profile = users.readProfile(req.user.id);

  try {
    const text = await challenge.walkthrough({
      user: req.user,
      profile,
      path: found.path,
      module: found.module,
      topic: found.topic,
      challenge: row
    });

    const saved = challenges.record(req.user.id, row.id, row.answer || '', {
      verdict: 'walked',
      feedback: text
    });

    res.json({ challenge: challenges.present(saved) });
  } catch (error) {
    saySomethingWentWrong(res, error, 'Aria couldn’t get that one out. Try asking again.');
  }
});

router.delete('/challenges/:id', requireAuth, (req, res) => {
  const row = owned(req, res);
  if (!row) return;

  // An attempted challenge is a record of something that happened, and the
  // Progress page is built out of those. Only an untouched one can be binned.
  if (!challenges.discard(req.user.id, row.id)) {
    return res.status(409).json({ error: 'That one has been marked, so it stays.' });
  }

  res.json({ discarded: row.id });
});

module.exports = router;
