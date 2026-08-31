'use strict';

/**
 * Aria — authentication guards
 *
 * The current user is derived from the signed session cookie and nothing else.
 * No route reads a user id from a request body, a query string or a header:
 * if the browser could name the user, it could name somebody else's.
 */

const users = require('../users');

/** Resolves the session's user, or null. Also clears sessions whose user is gone. */
function currentUser(req) {
  const id = req.session && req.session.userId;
  if (!id) return null;

  const row = users.findById(id);
  if (!row) {
    // The account was deleted underneath a live session.
    req.session.userId = null;
    return null;
  }

  return row;
}

/** For /api routes: answers with 401 rather than a redirect. */
function requireAuth(req, res, next) {
  const user = currentUser(req);

  if (!user) {
    return res.status(401).json({ error: 'You need to be signed in for that.' });
  }

  req.user = user;
  next();
}

/** For pages: sends people to sign in instead of showing an empty shell. */
function requirePage(req, res, next) {
  const user = currentUser(req);

  if (!user) return res.redirect('/pages/signin.html');

  req.user = user;
  next();
}

module.exports = { requireAuth, requirePage, currentUser };
