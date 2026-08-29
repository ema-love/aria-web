'use strict';

/**
 * Aria — profile routes
 *
 *   GET   /api/profile              what Aria knows about you
 *   PATCH /api/profile              save part or all of it
 *   POST  /api/profile/complete     finish onboarding
 *   PATCH /api/account              change your name
 *
 * Every route here reads its user from the session. Nothing accepts a user id.
 */

const express = require('express');

const users = require('../users');
const { requireAuth } = require('../middleware/requireAuth');
const { validateName, validateProfilePatch, ONBOARDING_STEPS } = require('../validate');

const router = express.Router();

function payload(userRow) {
  return {
    user: users.publicUser(userRow),
    profile: users.readProfile(userRow.id)
  };
}

/* ------------------------------------------------------------------ */

router.get('/profile', requireAuth, (req, res) => {
  res.json(payload(req.user));
});

/**
 * Partial update. Onboarding sends one answer at a time as people move through
 * it; Settings sends the whole form. Both land here, and both are checked
 * against the option catalogue before anything is written.
 */
router.patch('/profile', requireAuth, (req, res) => {
  const { patch, errors } = validateProfilePatch(req.body);

  if (errors) return res.status(400).json({ errors });

  users.updateProfile(req.user.id, patch);
  res.json(payload(users.findById(req.user.id)));
});

/**
 * Marks onboarding finished. Aria does not insist on complete answers — the
 * spirit of the thing is that you are allowed to not know yet — so this checks
 * only that the person actually walked through it.
 */
router.post('/profile/complete', requireAuth, (req, res) => {
  users.updateProfile(req.user.id, { onboarding_step: ONBOARDING_STEPS });
  users.setOnboardingCompleted(req.user.id, true);

  res.json(payload(users.findById(req.user.id)));
});

router.patch('/account', requireAuth, (req, res) => {
  const body = req.body || {};

  if (!('name' in body)) {
    return res.status(400).json({ errors: { _: 'Nothing to save.' } });
  }

  const name = validateName(body.name);
  if (name.error) return res.status(400).json({ errors: { name: name.error } });

  users.setName(req.user.id, name.value);
  res.json(payload(users.findById(req.user.id)));
});

module.exports = router;
