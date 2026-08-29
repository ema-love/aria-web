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
 */
async function* stream({ user, profile, history, signal }) {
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
          messages: build({ user, profile, history })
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

module.exports = { stream, available, model, AriaError };
