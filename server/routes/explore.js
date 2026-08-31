'use strict';

/**
 * Aria — Explore routes
 *
 *   GET /api/explore              the map, plus where this person stands on it
 *   GET /api/explore/search?q=    search across the whole map
 *   GET /api/fields/:id           one field, in full
 *   PUT /api/fields/:id/stance    interested / exploring / not for me, or clear
 *
 * The map itself is the same for everyone. What is personal is the stances,
 * the visits and the suggestions, and all of those come from the session.
 */

const express = require('express');

const fields = require('../fields');
const paths = require('../paths');
const explore = require('../explore');
const users = require('../users');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

router.get('/explore', requireAuth, (req, res) => {
  res.json(explore.overview(req.user.id, users.readProfile(req.user.id)));
});

router.get('/explore/search', requireAuth, (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
  const stances = explore.stanceMap(req.user.id);

  res.json({
    query,
    results: fields
      .search(query)
      .map((field) => Object.assign({}, field, { stance: stances[field.id] || null }))
  });
});

router.get('/fields/:id', requireAuth, (req, res) => {
  const detail = fields.detail(req.params.id);
  if (!detail) return res.status(404).json({ error: 'No such field.' });

  // Opening a field's page is what counts as looking at it. Suggestions are
  // built from this, so it has to be a real read rather than a listing.
  explore.recordVisit(req.user.id, req.params.id);

  const stances = explore.stanceMap(req.user.id);

  res.json({
    field: Object.assign({}, detail, { stance: stances[detail.id] || null }),
    related: detail.related.map((near) =>
      Object.assign({}, near, { stance: stances[near.id] || null })
    ),
    // Explore answers "what is out there". Where a path leads into this field,
    // the answer to "how do I get good at it" is one click away rather than a
    // separate search.
    learn: paths.forField(req.params.id)
  });
});

router.put('/fields/:id/stance', requireAuth, (req, res) => {
  const body = req.body || {};
  const stance = body.stance === null || body.stance === undefined ? null : body.stance;

  if (stance !== null && explore.STANCES.indexOf(stance) === -1) {
    return res.status(400).json({ error: 'That is not one of the options.' });
  }

  const saved = explore.setStance(req.user.id, req.params.id, stance);
  if (!saved) return res.status(404).json({ error: 'No such field.' });

  res.json(saved);
});

module.exports = router;
