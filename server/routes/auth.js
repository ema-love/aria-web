'use strict';

/**
 * Aria — authentication routes
 *
 *   POST /api/auth/signup
 *   POST /api/auth/signin
 *   POST /api/auth/signout
 *   GET  /api/auth/me
 */

const express = require('express');
const bcrypt = require('bcryptjs');

const users = require('../users');
const { currentUser } = require('../middleware/requireAuth');
const { validateName, validateEmail, validatePassword } = require('../validate');

const router = express.Router();

const BCRYPT_ROUNDS = 12;

/**
 * Starts a fresh session for a user.
 *
 * The session id is regenerated on every sign-in so a value planted before
 * authentication cannot survive it — otherwise an attacker who fixes a
 * visitor's session id would be signed in as them the moment they log in.
 */
function establishSession(req, userId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.userId = userId;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

/** The payload every authenticated response returns. */
function sessionPayload(userRow) {
  return {
    user: users.publicUser(userRow),
    profile: users.readProfile(userRow.id)
  };
}

/* ------------------------------------------------------------------ */

router.post('/signup', async (req, res, next) => {
  try {
    const body = req.body || {};

    const name = validateName(body.name);
    const email = validateEmail(body.email);
    const password = validatePassword(body.password);

    const errors = {};
    if (name.error) errors.name = name.error;
    if (email.error) errors.email = email.error;
    if (password.error) errors.password = password.error;

    if (Object.keys(errors).length) {
      return res.status(400).json({ errors });
    }

    if (users.findByEmail(email.value)) {
      return res.status(409).json({
        errors: { email: 'There is already an account on that address.' }
      });
    }

    const password_hash = await bcrypt.hash(password.value, BCRYPT_ROUNDS);
    const id = users.createUser({ name: name.value, email: email.value, password_hash });

    await establishSession(req, id);

    res.status(201).json(sessionPayload(users.findById(id)));
  } catch (error) {
    next(error);
  }
});

router.post('/signin', async (req, res, next) => {
  try {
    const body = req.body || {};

    const email = validateEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';

    // A wrong address and a wrong password get the same answer, so the
    // response cannot be used to work out which addresses have accounts.
    const generic = { errors: { _: 'That email and password do not match an account.' } };

    if (email.error || !password) return res.status(401).json(generic);

    const row = users.findByEmail(email.value);

    // Hash against a dummy value when the account does not exist, so the
    // request takes about as long either way.
    const hash = row ? row.password_hash : '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
    const matches = await bcrypt.compare(password, hash);

    if (!row || !matches) return res.status(401).json(generic);

    await establishSession(req, row.id);

    res.json(sessionPayload(row));
  } catch (error) {
    next(error);
  }
});

router.post('/signout', (req, res, next) => {
  if (!req.session) return res.json({ ok: true });

  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('aria.sid');
    res.json({ ok: true });
  });
});

/**
 * Who is this, if anyone.
 *
 * Answers 200 with a null user rather than 401, because public pages ask this
 * too and "nobody is signed in" is a perfectly good answer rather than a
 * failure. Everything that actually returns private data still refuses outright.
 */
router.get('/me', (req, res) => {
  const user = currentUser(req);
  res.json(user ? sessionPayload(user) : { user: null, profile: null });
});

module.exports = router;
