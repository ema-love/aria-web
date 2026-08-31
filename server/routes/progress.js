'use strict';

/**
 * Aria — Progress route
 *
 *   GET /api/progress   what has actually happened, for one person
 *
 * One endpoint, because the page is one reading of one person's work and
 * splitting it would only let its parts disagree with each other.
 */

const express = require('express');

const progress = require('../progress');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

router.get('/progress', requireAuth, (req, res) => {
  res.json(progress.overview(req.user.id));
});

module.exports = router;
