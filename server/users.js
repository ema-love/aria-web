'use strict';

/**
 * Aria — user and profile records
 *
 * The read/write helpers shared by the auth and profile routes. Kept in one
 * place mainly so the shape Aria sends to the browser is defined exactly once:
 * a password hash has no business leaving this file.
 */

const { db, now } = require('./database');

const SQL = {
  byId: db.prepare('SELECT * FROM users WHERE id = ?'),
  byEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
  insertUser: db.prepare(`
    INSERT INTO users (name, email, password_hash, onboarding_completed, created_at, updated_at)
    VALUES (@name, @email, @password_hash, 0, @ts, @ts)
  `),
  insertProfile: db.prepare(`
    INSERT INTO profiles (user_id, created_at, updated_at) VALUES (?, ?, ?)
  `),
  profile: db.prepare('SELECT * FROM profiles WHERE user_id = ?'),
  setName: db.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?'),
  setEmail: db.prepare('UPDATE users SET email = ?, updated_at = ? WHERE id = ?'),
  setNameAndEmail: db.prepare(
    'UPDATE users SET name = ?, email = ?, updated_at = ? WHERE id = ?'
  ),
  setOnboarded: db.prepare('UPDATE users SET onboarding_completed = ?, updated_at = ? WHERE id = ?')
};

/**
 * Creates the account and its (empty) profile together. Wrapped in a
 * transaction so a half-made user can never exist.
 */
const createUser = db.transaction(({ name, email, password_hash }) => {
  const ts = now();
  const result = SQL.insertUser.run({ name, email, password_hash, ts });
  SQL.insertProfile.run(result.lastInsertRowid, ts, ts);
  return Number(result.lastInsertRowid);
});

function findById(id) {
  return SQL.byId.get(id);
}

function findByEmail(email) {
  return SQL.byEmail.get(email);
}

/**
 * Reads a profile row and unpacks its JSON columns. Rows written before a
 * column existed, or hand-edited ones, degrade to empty lists rather than
 * throwing on a malformed parse.
 */
function readProfile(userId) {
  const row = SQL.profile.get(userId);
  if (!row) return null;

  const list = (value) => {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  return {
    experience: row.experience,
    goals: list(row.goals),
    interests: list(row.interests),
    learning_preference: row.learning_preference,
    primary_field: row.primary_field,
    onboarding_step: row.onboarding_step
  };
}

/** Applies an already-validated patch. Unknown keys cannot reach here. */
function updateProfile(userId, patch) {
  const columns = [];
  const values = {};

  for (const [key, value] of Object.entries(patch)) {
    columns.push(`${key} = @${key}`);
    values[key] = Array.isArray(value) ? JSON.stringify(value) : value;
  }

  if (!columns.length) return readProfile(userId);

  values.user_id = userId;
  values.updated_at = now();

  db.prepare(
    `UPDATE profiles SET ${columns.join(', ')}, updated_at = @updated_at WHERE user_id = @user_id`
  ).run(values);

  return readProfile(userId);
}

/**
 * Writes whichever of name and email were given.
 *
 * The caller has already validated both and confirmed the password behind an
 * address change; this only decides which statement to run. The UNIQUE index
 * on email is the real guard against two accounts on one address — the check
 * in the route closes the window politely, this closes it properly.
 */
function updateAccount(userId, { name, email }) {
  const ts = now();

  if (name !== undefined && email !== undefined) SQL.setNameAndEmail.run(name, email, ts, userId);
  else if (name !== undefined) SQL.setName.run(name, ts, userId);
  else if (email !== undefined) SQL.setEmail.run(email, ts, userId);
}

function setOnboardingCompleted(userId, completed) {
  SQL.setOnboarded.run(completed ? 1 : 0, now(), userId);
}

/** The only user shape that ever reaches the browser. */
function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    onboarding_completed: Boolean(row.onboarding_completed),
    created_at: row.created_at
  };
}

module.exports = {
  createUser,
  findById,
  findByEmail,
  readProfile,
  updateProfile,
  updateAccount,
  setOnboardingCompleted,
  publicUser
};
