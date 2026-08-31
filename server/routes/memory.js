'use strict';

/**
 * Aria — memory routes
 *
 *   GET    /api/memory        everything she holds about you
 *   PATCH  /api/memory/:id    correct one
 *   DELETE /api/memory/:id    forget one
 *   DELETE /api/memory        forget all of it
 *
 * Memory is the most personal thing Aria keeps, so it is also the thing a
 * person most needs to be able to see and undo. Every route is scoped to the
 * session's user; nothing takes a user id.
 */

const express = require('express');

const memory = require('../memory');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

/** The shape memory takes on its way to the browser. */
function shown(row) {
  return {
    id: row.id,
    memory_type: row.memory_type,
    content: row.content,
    confidence: row.confidence,
    created_at: row.created_at,
    updated_at: row.updated_at,
    last_used_at: row.last_used_at
  };
}

router.get('/memory', requireAuth, (req, res) => {
  res.json({ memories: memory.list(req.user.id).map(shown) });
});

router.patch('/memory/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).json({ error: 'No such memory.' });
  }

  const body = req.body || {};
  if (typeof body.content !== 'string') {
    return res.status(400).json({ errors: { content: 'Nothing to save.' } });
  }

  const updated = memory.edit(req.user.id, id, body.content);

  if (!updated) {
    // Either it is not theirs, or what they typed was too thin to keep. The
    // second is worth saying; the first must not be distinguishable.
    const exists = memory.list(req.user.id).some((m) => m.id === id);
    return exists
      ? res.status(400).json({ errors: { content: 'That is too short to be worth keeping.' } })
      : res.status(404).json({ error: 'No such memory.' });
  }

  res.json({ memory: shown(updated) });
});

router.delete('/memory/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).json({ error: 'No such memory.' });
  }

  if (!memory.forgetId(req.user.id, id)) {
    return res.status(404).json({ error: 'No such memory.' });
  }

  res.json({ ok: true });
});

/**
 * Everything, permanently.
 *
 * Guarded by an explicit confirmation in the body as well as the button in
 * Settings, so a stray request cannot wipe somebody's history.
 */
router.delete('/memory', requireAuth, (req, res) => {
  const body = req.body || {};

  if (body.confirm !== true) {
    return res.status(400).json({ error: 'Clearing everything has to be confirmed.' });
  }

  res.json({ ok: true, cleared: memory.clear(req.user.id) });
});

module.exports = router;
