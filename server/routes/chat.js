'use strict';

/**
 * Aria — chat routes
 *
 *   GET    /api/conversations              the list, newest first
 *   POST   /api/conversations              start an empty one
 *   GET    /api/conversations/:id          one thread and its messages
 *   POST   /api/conversations/:id/messages say something, and stream the reply
 *
 * Every route resolves the conversation by (id, session user). A conversation
 * that is not yours does not exist as far as these are concerned.
 */

const express = require('express');

const conversations = require('../conversations');
const users = require('../users');
const memory = require('../memory');
const aria = require('../ai/aria');
const extract = require('../ai/extract');
const seeds = require('../seeds');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

const MESSAGE_MAX = 8000;

/**
 * Looks over a finished exchange for anything worth carrying forward.
 *
 * Deliberately not awaited: the reply has already been sent, and whether Aria
 * noticed something is not the caller's business. Errors stop here.
 */
function remember(user, question, answer, conversationId, messageId) {
  extract
    .learn({
      userId: user.id,
      name: user.name,
      userText: question,
      ariaText: answer,
      conversationId: conversationId,
      messageId: messageId
    })
    .catch(function (error) {
      console.error('memory extraction failed:', error && error.message);
    });
}

/** Resolves the conversation or ends the request. Returns null when it ended. */
function owned(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    res.status(404).json({ error: 'No such conversation.' });
    return null;
  }

  const conversation = conversations.find(req.user.id, id);

  // Deliberately the same answer as a conversation that was never there, so
  // the response cannot be used to find out what other people have.
  if (!conversation) {
    res.status(404).json({ error: 'No such conversation.' });
    return null;
  }

  return conversation;
}

/* ------------------------------------------------------------------ */

router.get('/conversations', requireAuth, (req, res) => {
  res.json({
    conversations: conversations.list(req.user.id),
    // Said once, up front, so Chat can be honest before anybody types.
    ready: aria.available()
  });
});

router.post('/conversations', requireAuth, (req, res) => {
  res.status(201).json({ conversation: conversations.create(req.user.id) });
});

router.get('/conversations/:id', requireAuth, (req, res) => {
  const conversation = owned(req, res);
  if (!conversation) return;

  res.json({
    conversation,
    messages: conversations.messages(conversation.id)
  });
});

/**
 * Says something to Aria and streams her reply back as she writes it.
 *
 * The answer is server-sent events rather than JSON, because a reply that
 * appears a word at a time is worth a great deal more than one that appears
 * ten seconds later all at once.
 *
 * Order matters here. The question is saved before Aria is asked, so a failure
 * mid-thought never loses what someone typed — and if she never got a word
 * out, the question is taken back off the thread so it isn't left hanging.
 */
router.post('/conversations/:id/messages', requireAuth, async (req, res) => {
  const conversation = owned(req, res);
  if (!conversation) return;

  const body = req.body || {};
  const content = typeof body.content === 'string' ? body.content.trim() : '';

  if (!content) {
    return res.status(400).json({ error: 'There was nothing in that message.' });
  }
  if (content.length > MESSAGE_MAX) {
    return res.status(400).json({
      error: `That is longer than Aria can take in one message (${MESSAGE_MAX} characters).`
    });
  }

  const question = conversations.addMessage(conversation.id, 'user', content);

  // The first thing said in a thread becomes its name.
  let title = conversation.title;
  if (title === conversations.UNTITLED) {
    title = conversations.titleFrom(content);
    conversations.retitle(conversation.id, title);
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    // Tells any reverse proxy in front of us not to sit on the stream.
    'X-Accel-Buffering': 'no'
  });

  const send = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  send('start', { message: question, title });

  // If the browser goes away mid-answer, stop paying for the rest of it.
  const abort = new AbortController();
  res.on('close', () => abort.abort());

  const profile = users.readProfile(req.user.id);
  const history = conversations.messages(conversation.id);

  // "What do you remember about me?" wants everything; anything else wants
  // only the part that bears on what was asked.
  const memories = memory.retrieve(req.user.id, content, {
    all: extract.asksAboutMemory(content)
  });

  let answer = '';

  try {
    for await (const delta of aria.stream({
      user: req.user,
      profile,
      history,
      memories,
      signal: abort.signal
    })) {
      answer += delta;
      send('delta', { text: delta });
    }

    if (!answer.trim()) {
      throw new aria.AriaError('empty', 'Aria didn’t manage to say anything that time. Try again.');
    }

    const saved = conversations.addMessage(conversation.id, 'assistant', answer);

    send('done', {
      message: saved,
      // Somebody said they wanted to build something. Chat offers to make it
      // a project rather than leaving them to find Build and retype the idea.
      // It is an offer attached to one reply, not a state anything enters:
      // ignoring it costs nothing and it does not come back.
      build: seeds.wantsToBuild(content) ? { from: 'chat', ref: String(conversation.id) } : null
    });

    // Noticing happens after the answer has gone, so it is never the reason
    // anybody waited, and a failure to notice never costs a reply.
    remember(req.user, content, answer, conversation.id, saved.id);
  } catch (error) {
    if (answer.trim()) {
      // She got partway. Keep what she said rather than throwing it away.
      const saved = conversations.addMessage(conversation.id, 'assistant', answer);
      send('error', {
        message: 'Aria stopped partway through that answer.',
        code: error && error.code,
        partial: saved
      });
    } else {
      // Nothing came back, so the question does not stay on the thread alone.
      conversations.removeMessage(question.id);
      send('error', {
        message:
          (error && error.message) || 'Something went wrong while Aria was thinking.',
        code: (error && error.code) || 'unknown',
        retry: content
      });

      if (!error || error.name !== 'AriaError') console.error(error);
    }
  } finally {
    res.end();
  }
});

module.exports = router;
