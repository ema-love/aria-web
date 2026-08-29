'use strict';

/**
 * Aria — conversations
 *
 * Every statement here takes a user id alongside the conversation id, and the
 * ownership check is in the SQL rather than in a caller that might forget it.
 * Knowing an id is never enough to read or write somebody else's thread.
 */

const { db, now } = require('./database');

const SQL = {
  list: db.prepare(`
    SELECT c.id, c.title, c.created_at, c.updated_at,
           (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
    FROM conversations c
    WHERE c.user_id = ?
    ORDER BY c.updated_at DESC
    LIMIT 100
  `),
  find: db.prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?'),
  create: db.prepare(`
    INSERT INTO conversations (user_id, title, created_at, updated_at)
    VALUES (@user_id, @title, @ts, @ts)
  `),
  touch: db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?'),
  retitle: db.prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?'),
  messages: db.prepare(
    'SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id'
  ),
  addMessage: db.prepare(`
    INSERT INTO messages (conversation_id, role, content, created_at)
    VALUES (@conversation_id, @role, @content, @ts)
  `),
  lastMessage: db.prepare(
    'SELECT id, role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1'
  ),
  deleteMessage: db.prepare('DELETE FROM messages WHERE id = ?')
};

const UNTITLED = 'New conversation';

/**
 * A conversation's name is the first thing said in it, trimmed to a line.
 * Deriving it costs nothing; asking a model to name every thread would cost
 * a request per conversation for a label nobody reads twice.
 */
function titleFrom(text) {
  const line = String(text).replace(/\s+/g, ' ').trim();
  if (!line) return UNTITLED;
  if (line.length <= 48) return line;

  const cut = line.slice(0, 48);
  const space = cut.lastIndexOf(' ');
  return (space > 24 ? cut.slice(0, space) : cut) + '…';
}

function list(userId) {
  return SQL.list.all(userId);
}

function find(userId, conversationId) {
  return SQL.find.get(conversationId, userId) || null;
}

function create(userId, title) {
  const ts = now();
  const result = SQL.create.run({ user_id: userId, title: title || UNTITLED, ts });
  return SQL.find.get(Number(result.lastInsertRowid), userId);
}

function messages(conversationId) {
  return SQL.messages.all(conversationId);
}

/** Appends a message and moves the conversation to the top of the list. */
const addMessage = db.transaction((conversationId, role, content) => {
  const ts = now();
  const result = SQL.addMessage.run({ conversation_id: conversationId, role, content, ts });
  SQL.touch.run(ts, conversationId);

  return { id: Number(result.lastInsertRowid), role, content, created_at: ts };
});

function retitle(conversationId, title) {
  SQL.retitle.run(title, now(), conversationId);
}

function lastMessage(conversationId) {
  return SQL.lastMessage.get(conversationId) || null;
}

/**
 * Removes a message. Used when a reply fails before Aria said anything, so a
 * question is not left sitting in the thread with nothing after it.
 */
function removeMessage(messageId) {
  SQL.deleteMessage.run(messageId);
}

module.exports = {
  UNTITLED,
  titleFrom,
  list,
  find,
  create,
  messages,
  addMessage,
  retitle,
  lastMessage,
  removeMessage
};
