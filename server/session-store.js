'use strict';

/**
 * Aria — session store
 *
 * express-session ships with an in-memory store that empties on every restart,
 * which would sign everybody out whenever the server is redeployed. This keeps
 * sessions in the same SQLite file as everything else, so a restart is
 * invisible to anyone who was signed in.
 *
 * It is deliberately small: express-session only requires get, set and destroy.
 * touch and length are here because they are cheap and make the store honest.
 */

const session = require('express-session');
const { db } = require('./database');

const Store = session.Store;

const SQL = {
  get: db.prepare('SELECT data, expires_at FROM sessions WHERE sid = ?'),
  upsert: db.prepare(`
    INSERT INTO sessions (sid, expires_at, data) VALUES (@sid, @expires_at, @data)
    ON CONFLICT(sid) DO UPDATE SET expires_at = @expires_at, data = @data
  `),
  touch: db.prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?'),
  destroy: db.prepare('DELETE FROM sessions WHERE sid = ?'),
  clear: db.prepare('DELETE FROM sessions'),
  count: db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE expires_at > ?'),
  sweep: db.prepare('DELETE FROM sessions WHERE expires_at <= ?')
};

/** Falls back to a day if the cookie carries no expiry of its own. */
function expiryOf(sess) {
  const cookie = sess && sess.cookie;
  if (cookie && cookie.expires) return new Date(cookie.expires).getTime();
  if (cookie && cookie.maxAge) return Date.now() + cookie.maxAge;
  return Date.now() + 86400000;
}

class SqliteSessionStore extends Store {
  constructor(options = {}) {
    super(options);

    // Expired rows are only a storage concern — reads already ignore them.
    const interval = options.sweepIntervalMs || 15 * 60 * 1000;
    this.sweepTimer = setInterval(() => this.sweep(), interval);
    if (this.sweepTimer.unref) this.sweepTimer.unref();
  }

  get(sid, callback) {
    try {
      const row = SQL.get.get(sid);
      if (!row) return callback(null, null);

      if (row.expires_at <= Date.now()) {
        SQL.destroy.run(sid);
        return callback(null, null);
      }

      callback(null, JSON.parse(row.data));
    } catch (error) {
      callback(error);
    }
  }

  set(sid, sess, callback) {
    try {
      SQL.upsert.run({
        sid,
        expires_at: expiryOf(sess),
        data: JSON.stringify(sess)
      });
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  touch(sid, sess, callback) {
    try {
      SQL.touch.run(expiryOf(sess), sid);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  destroy(sid, callback) {
    try {
      SQL.destroy.run(sid);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  length(callback) {
    try {
      callback(null, SQL.count.get(Date.now()).n);
    } catch (error) {
      callback(error);
    }
  }

  clear(callback) {
    try {
      SQL.clear.run();
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  sweep() {
    try {
      SQL.sweep.run(Date.now());
    } catch {
      // A failed sweep is not worth taking the server down for; the rows are
      // already ignored on read and the next sweep will try again.
    }
  }
}

module.exports = SqliteSessionStore;
