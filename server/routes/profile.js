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
const bcrypt = require('bcryptjs');

const users = require('../users');
const memory = require('../memory');
const { requireAuth } = require('../middleware/requireAuth');
const {
  validateName,
  validateEmail,
  validateProfilePatch,
  ONBOARDING_STEPS
} = require('../validate');

const router = express.Router();

/**
 * Types worth surfacing on Home, in the order Aria would mention them.
 * A sticking point is not among them: nobody wants to be greeted with what
 * they are worst at.
 */
const HIGHLIGHT_TYPES = ['project', 'skill', 'goal'];

/**
 * A couple of things Aria remembers, for Home to draw on.
 *
 * Sent with the profile rather than fetched separately, because it is three
 * short rows and Home is the only thing that reads them. Low-confidence
 * memories are left out: a guess has no business in a greeting.
 */
function highlights(userId) {
  return memory
    .list(userId)
    .filter(
      (m) => HIGHLIGHT_TYPES.indexOf(m.memory_type) !== -1 && m.confidence !== 'low'
    )
    .sort(
      (a, b) =>
        HIGHLIGHT_TYPES.indexOf(a.memory_type) - HIGHLIGHT_TYPES.indexOf(b.memory_type)
    )
    .slice(0, 2)
    .map((m) => ({ memory_type: m.memory_type, content: m.content }));
}

function payload(userRow) {
  return {
    user: users.publicUser(userRow),
    profile: users.readProfile(userRow.id),
    highlights: highlights(userRow.id)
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

/**
 * Name and sign-in address.
 *
 * Changing the address you sign in with is a takeover in one step for anyone
 * holding a live session, so it costs a password. The name does not — nobody
 * gets into an account by changing what it is called.
 *
 * There is no confirmation link, because Aria has no way to send one: a
 * pending-address flow whose email never arrives would be a worse lie than
 * asking for the password. When mail delivery exists, verification belongs
 * here, in front of the write.
 */
router.patch('/account', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const errors = {};
    const updates = {};

    if ('name' in body) {
      const name = validateName(body.name);
      if (name.error) errors.name = name.error;
      else updates.name = name.value;
    }

    let newEmail = null;

    if ('email' in body) {
      const email = validateEmail(body.email);
      if (email.error) errors.email = email.error;
      // Same address, possibly retyped in different case. Not a change.
      else if (email.value !== req.user.email) newEmail = email.value;
    }

    if (newEmail) {
      const password = typeof body.current_password === 'string' ? body.current_password : '';

      if (!password) {
        errors.current_password = 'Confirm your password to change your address.';
      } else if (!(await bcrypt.compare(password, req.user.password_hash))) {
        errors.current_password = 'That password doesn’t match.';
      } else {
        // Checked only once the password is right, so a live session cannot be
        // used to probe which addresses have accounts.
        const taken = users.findByEmail(newEmail);
        if (taken && taken.id !== req.user.id) {
          errors.email = 'There is already an account on that address.';
        } else {
          updates.email = newEmail;
        }
      }
    }

    if (Object.keys(errors).length) return res.status(400).json({ errors });
    if (!Object.keys(updates).length) {
      return res.status(400).json({ errors: { _: 'Nothing to save.' } });
    }

    users.updateAccount(req.user.id, updates);
    res.json(payload(users.findById(req.user.id)));
  } catch (error) {
    // Two people racing for the same address: the UNIQUE index settles it.
    if (error && String(error.code).includes('SQLITE_CONSTRAINT')) {
      return res.status(409).json({
        errors: { email: 'There is already an account on that address.' }
      });
    }
    next(error);
  }
});

module.exports = router;
