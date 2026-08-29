'use strict';

/**
 * Aria — the model call
 *
 * One endpoint, spoken to over plain fetch. The whole surface we need is
 * chat completions with streaming, which is small enough that an SDK would add
 * more to reason about than it removed.
 *
 * Nothing here ever reaches the browser: the key is read from the environment
 * in this process and used in this process.
 */

const { build } = require('./context');

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'gpt-4o-mini';

/** Give up if the first token is this slow, or if the stream stalls this long. */
const IDLE_TIMEOUT_MS = 45000;
/** And never hold a request open longer than this, however chatty. */
const HARD_TIMEOUT_MS = 120000;

/**
 * A failure with something Aria is willing to say out loud.
 * `code` is for us; `message` is for the person waiting.
 */
class AriaError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'AriaError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

const config = () => ({
  key: (process.env.OPENAI_API_KEY || '').trim(),
  model: (process.env.ARIA_MODEL || '').trim() || DEFAULT_MODEL,
  baseUrl: ((process.env.OPENAI_BASE_URL || '').trim() || DEFAULT_BASE_URL).replace(/\/+$/, '')
});

/** Whether Aria can think at all. Chat says so plainly when she cannot. */
function available() {
  return Boolean(config().key);
}

function model() {
  return config().model;
}

/** Turns an upstream status into something worth reading. */
function describeFailure(status, body) {
  if (status === 401 || status === 403) {
    return new AriaError(
      'credentials',
      'Aria’s connection to her model was refused. That is a configuration problem on this end, not something you did.',
      body
    );
  }
  if (status === 429) {
    return new AriaError(
      'rate_limited',
      'Aria is being asked more than she is allowed to answer right now. Give it a moment and try again.',
      body
    );
  }
  if (status === 400 || status === 404) {
    return new AriaError(
      'request',
      'Aria couldn’t make that request of her model. That one is on this end.',
      body
    );
  }
  return new AriaError(
    'upstream',
    'Aria’s model didn’t answer. Worth trying again in a moment.',
    body
  );
}

/**
 * Streams Aria's reply as it is written, yielding text as it arrives.
 *
 * Two clocks: one that gives up if nothing has arrived for a while, and a hard
 * ceiling so a stream that never ends cannot hold a connection open forever.
 *
 * Callers either hand over a conversation and let context.build assemble it,
 * or pass `messages` already assembled. A lesson is not a chat thread — it has
 * a curriculum behind it and a different set of instructions — so it builds
 * its own and passes it in.
 */
async function* stream({ user, profile, history, memories, messages, signal }) {
  const { key, model: name, baseUrl } = config();

  if (!key) {
    throw new AriaError(
      'unavailable',
      'Aria isn’t connected to a model yet, so she can’t answer. Everything else still works.'
    );
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal) signal.addEventListener('abort', abort, { once: true });

  let idleTimer = null;
  const resetIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(abort, IDLE_TIMEOUT_MS);
  };
  const hardTimer = setTimeout(abort, HARD_TIMEOUT_MS);

  resetIdle();

  try {
    let response;

    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`
        },
        body: JSON.stringify({
          model: name,
          stream: true,
          messages: messages || build({ user, profile, history, memories })
        })
      });
    } catch (error) {
      throw new AriaError(
        'network',
        'Aria couldn’t reach her model. That usually means the connection, not you.',
        error
      );
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw describeFailure(response.status, body.slice(0, 500));
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      resetIdle();
      buffer += decoder.decode(value, { stream: true });

      // Server-sent events: one event per blank-line-separated block.
      let split;
      while ((split = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, split);
        buffer = buffer.slice(split + 2);

        for (const line of block.split('\n')) {
          if (!line.startsWith('data:')) continue;

          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;

          let parsed;
          try {
            parsed = JSON.parse(payload);
          } catch {
            continue; // a partial frame; the next read completes it
          }

          const delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta;
          if (delta && typeof delta.content === 'string' && delta.content) {
            yield delta.content;
          }
        }
      }
    }
  } catch (error) {
    if (error instanceof AriaError) throw error;

    if (error && error.name === 'AbortError') {
      throw new AriaError(
        'timeout',
        'Aria took too long to answer and the attempt was stopped. Try asking again.',
        error
      );
    }

    throw new AriaError('unknown', 'Something went wrong while Aria was thinking.', error);
  } finally {
    clearTimeout(idleTimer);
    clearTimeout(hardTimer);
    if (signal) signal.removeEventListener('abort', abort);
  }
}

/**
 * One request, one answer, no streaming.
 *
 * The shared body of everything below: the reply may be prose, a JSON
 * structure, or a request to run tools, and which of those it is depends
 * entirely on what the caller asked for.
 */
async function ask({ messages, json, tools, maxTokens, timeoutMs }) {
  const { key, model: name, baseUrl } = config();

  if (!key) throw new AriaError('unavailable', 'Aria isn’t connected to a model.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || 20000);

  try {
    const body = {
      model: name,
      stream: false,
      messages: messages
    };

    if (maxTokens) body.max_tokens = maxTokens;
    if (json) body.response_format = { type: 'json_object' };
    if (tools && tools.length) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw describeFailure(response.status, text.slice(0, 500));
    }

    const data = await response.json();
    const choice = data.choices && data.choices[0];

    return (choice && choice.message) || { role: 'assistant', content: '' };
  } catch (error) {
    if (error instanceof AriaError) throw error;
    if (error && error.name === 'AbortError') {
      throw new AriaError('timeout', 'That took too long.', error);
    }
    throw new AriaError('unknown', 'Something went wrong.', error);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One answer, whole, as text.
 *
 * Used where the result is a structure rather than something a person reads
 * as it arrives — memory extraction, setting and marking practice. Held to a
 * shorter clock than a conversation, because nobody is watching it arrive and
 * it must never become the slowest thing in a request.
 */
async function complete({ messages, json, maxTokens, timeoutMs }) {
  const message = await ask({ messages, json, maxTokens, timeoutMs });
  return (message && message.content) || '';
}

/**
 * One turn that may ask for tools instead of answering.
 *
 * Returns the whole assistant message, because the interesting part is
 * sometimes `tool_calls` rather than `content`. The caller runs the tools —
 * they are ordinary functions in this process with their own permission
 * checks, and nothing the model says is allowed to widen what they can do.
 */
async function converse({ messages, tools, maxTokens, timeoutMs }) {
  return ask({ messages, tools, maxTokens, timeoutMs: timeoutMs || 60000 });
}

module.exports = { stream, complete, converse, available, model, AriaError };
