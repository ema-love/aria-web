/* ==========================================================================
   Aria — the conversation

   Loads on the first visit to Chat, not at boot: Home should not wait on a
   request it does not use.

   Replies arrive as server-sent events and are rendered as they are written.
   Everything that can fail — no model configured, a refusal upstream, a stream
   that stops halfway — is said in the thread where it happened, in words, with
   a way forward.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-chat]');
  if (!root) return;

  var api = window.Aria.api;
  var markdown = window.AriaMarkdown;

  var list = root.querySelector('[data-chat-list]');
  var emptyNote = root.querySelector('[data-chat-empty]');
  var thread = root.querySelector('[data-thread]');
  var composer = root.querySelector('[data-composer]');
  var input = root.querySelector('#composer');
  var sendButton = root.querySelector('[data-send]');
  var hint = root.querySelector('[data-composer-hint]');
  var newButton = root.querySelector('[data-new-chat]');

  var state = {
    loaded: false,
    ready: false,          // is Aria connected to a model at all
    conversations: [],
    current: null,         // { id, title }
    messages: [],
    sending: false,
    profile: null
  };

  /* ------------------------------------------------------------------ *
   * Small helpers
   * ------------------------------------------------------------------ */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  var when = window.Aria.when;

  /**
   * "Want me to turn this into a project?"
   *
   * Offered under one reply, when somebody has plainly said they want to
   * build something. It is a sentence with a button, not a modal and not a
   * banner that follows them down the thread — scrolling past it is a
   * perfectly good way to decline, and it does not ask twice.
   *
   * Accepting carries nothing but the conversation's id. Build asks the
   * server what this conversation would start as, and the server reads their
   * own words back out of their own conversation.
   */
  function buildOffer(build) {
    var offer = el('div', 'build-offer');

    offer.appendChild(
      el('p', 'build-offer__line', 'That sounds like something you could actually make.')
    );

    var take = el('button', 'btn btn--secondary btn--sm', 'Turn it into a project');
    take.type = 'button';
    take.addEventListener('click', function () {
      window.location.hash = '#/build/start/' + build.from + '/' + build.ref;
    });

    offer.appendChild(take);
    return offer;
  }

  var stuckToBottom = true;

  thread.addEventListener('scroll', function () {
    var slack = thread.scrollHeight - thread.scrollTop - thread.clientHeight;
    stuckToBottom = slack < 80;
  });

  /** Follows the answer down, unless the reader has scrolled up to re-read. */
  function keepUp(force) {
    if (!force && !stuckToBottom) return;
    thread.scrollTop = thread.scrollHeight;
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */

  function messageNode(message) {
    var article = el('article', 'msg msg--' + (message.role === 'user' ? 'user' : 'aria'));

    if (message.role !== 'user') {
      var mark = el('span', 'aria-mark msg__mark');
      mark.setAttribute('aria-hidden', 'true');
      article.appendChild(mark);
    }

    var body = el('div', 'msg__body');

    if (message.role === 'user') {
      body.textContent = message.content;
    } else {
      body.appendChild(markdown.render(message.content));
    }

    article.appendChild(body);
    return article;
  }

  /* ---- Opening a conversation ----------------------------------------
     Suggestions drawn from the profile, so the blank page is not blank.
     These are prompts the person may send, not words put in Aria's mouth. */

  function starters() {
    var profile = state.profile || {};
    var suggestions = [];

    var fieldLabel = window.AriaApp && window.AriaApp.labelOf
      ? window.AriaApp.labelOf('primary_field', profile.primary_field)
      : null;

    if (fieldLabel && profile.primary_field !== 'still-exploring') {
      suggestions.push('What does someone working in ' + fieldLabel + ' actually do all day?');
    }

    if (profile.experience === 'new' || profile.experience === 'beginner') {
      suggestions.push('I’m near the start of this. What is actually worth learning first?');
    } else if (profile.experience) {
      suggestions.push('What do people at my level usually have gaps in?');
    }

    var interests = (profile.interests || []).filter(function (id) { return id !== 'not-sure'; });
    if (interests.length > 1 && window.AriaApp && window.AriaApp.labelOf) {
      suggestions.push(
        'How are ' + window.AriaApp.labelOf('interests', interests[0]) + ' and ' +
        window.AriaApp.labelOf('interests', interests[1]) + ' actually related?'
      );
    }

    suggestions.push('I don’t know what part of tech is for me. Help me work it out.');
    suggestions.push('Something in my code isn’t working and I can’t see why.');

    return suggestions.slice(0, 3);
  }

  function renderOpener() {
    var opener = el('div', 'opener');

    var mark = el('span', 'aria-mark aria-mark--lg');
    mark.setAttribute('data-state', 'listening');
    mark.setAttribute('aria-hidden', 'true');
    opener.appendChild(mark);

    if (!state.ready) {
      opener.appendChild(el('p', 'opener__title', 'Aria can’t talk yet.'));
      opener.appendChild(el('p', 'opener__body',
        'She isn’t connected to a model on this install, so there is nothing on ' +
        'the other end of this thread. Everything else in Aria still works.'));
      thread.appendChild(opener);
      return;
    }

    opener.appendChild(el('p', 'opener__title', 'What are you working on?'));
    opener.appendChild(el('p', 'opener__body',
      'Ask her anything about technology — a concept that won’t sit still, an ' +
      'error you can’t place, or which part of this you might actually like.'));

    var box = el('div', 'opener__starters');
    starters().forEach(function (text) {
      var button = el('button', 'starter', text);
      button.type = 'button';
      button.addEventListener('click', function () {
        input.value = text;
        input.focus();
        send();
      });
      box.appendChild(button);
    });

    opener.appendChild(box);
    thread.appendChild(opener);
  }

  function renderThread() {
    thread.textContent = '';

    if (!state.messages.length) {
      renderOpener();
      return;
    }

    state.messages.forEach(function (message) {
      thread.appendChild(messageNode(message));
    });

    keepUp(true);
  }

  function renderList() {
    list.textContent = '';
    emptyNote.hidden = state.conversations.length > 0;

    state.conversations.forEach(function (conversation) {
      var button = el('button', 'chat__item');
      button.type = 'button';
      button.setAttribute('role', 'listitem');
      button.dataset.id = String(conversation.id);
      button.setAttribute(
        'aria-current',
        state.current && state.current.id === conversation.id ? 'true' : 'false'
      );

      button.appendChild(el('span', 'chat__item-title', conversation.title));
      button.appendChild(el('span', 'chat__item-when', when(conversation.updated_at)));

      button.addEventListener('click', function () { open(conversation.id); });
      list.appendChild(button);
    });
  }

  function showError(text) {
    var box = el('div', 'chat__error');
    var mark = el('span', 'chat__error-mark');
    mark.setAttribute('aria-hidden', 'true');

    box.appendChild(mark);
    box.appendChild(el('div', null, text));
    thread.appendChild(box);
    keepUp(true);

    return box;
  }

  /**
   * Hands a failed message back to the composer. Losing what somebody typed
   * because the far end had a bad moment is not acceptable, and a retry button
   * is a worse answer than simply having the words still be there.
   */
  function restore(content) {
    if (input.value.trim()) return; // they have already started something else
    input.value = content;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /* ------------------------------------------------------------------ *
   * Loading
   * ------------------------------------------------------------------ */

  function setComposerEnabled(enabled) {
    input.disabled = !enabled;
    sendButton.disabled = !enabled;
  }

  function load() {
    if (state.loaded) return Promise.resolve();
    state.loaded = true;

    return api
      .get('/api/conversations')
      .then(function (data) {
        state.conversations = data.conversations || [];
        state.ready = Boolean(data.ready);

        if (!state.ready) {
          setComposerEnabled(false);
          input.placeholder = 'Aria isn’t connected to a model yet.';
          if (hint) {
            hint.textContent =
              'Chat needs a model behind it. Everything else in Aria works without one.';
          }
          if (newButton) newButton.disabled = true;
        }

        renderList();

        if (state.conversations.length) return open(state.conversations[0].id);
        renderThread();
      })
      .catch(function (error) {
        if (error.status === 401) return;
        state.loaded = false;
        showError(error.message);
      });
  }

  function open(id) {
    return api
      .get('/api/conversations/' + id)
      .then(function (data) {
        state.current = data.conversation;
        state.messages = data.messages || [];
        renderList();
        renderThread();
        if (state.ready) input.focus();
      })
      .catch(function (error) {
        if (error.status === 401) return;
        showError(error.message);
      });
  }

  function startNew() {
    if (!state.ready) return Promise.resolve();

    // An untouched empty conversation is already a new one; making a second
    // would just litter the list.
    if (state.current && !state.messages.length) {
      input.focus();
      return Promise.resolve();
    }

    return api
      .post('/api/conversations')
      .then(function (data) {
        state.conversations.unshift(
          Object.assign({ message_count: 0 }, data.conversation)
        );
        state.current = data.conversation;
        state.messages = [];
        renderList();
        renderThread();
        input.focus();
      })
      .catch(function (error) {
        if (error.status !== 401) showError(error.message);
      });
  }

  /* ------------------------------------------------------------------ *
   * Saying something
   * ------------------------------------------------------------------ */

  /**
   * Sends a message and paints the reply as it is written.
   *
   * The stream itself is read by the shared reader in session.js — Learn
   * receives Aria the same way, and the parsing has no business existing
   * twice. Painting is throttled to a frame rather than a token: re-rendering
   * the Markdown on every chunk turns a fast stream into a parse loop, and
   * per-frame means code arriving in pieces still looks like code on the way in.
   */
  function send() {
    if (state.sending || !state.ready) return;

    var content = input.value.trim();
    if (!content) return;

    var conversation = state.current
      ? Promise.resolve()
      : startNew();

    conversation.then(function () {
      if (!state.current) return;

      state.sending = true;
      setComposerEnabled(false);
      input.value = '';
      input.style.height = '';

      // Her question goes up immediately; waiting for the server to echo it
      // makes the interface feel like it missed the click.
      if (!state.messages.length) thread.textContent = '';
      var mine = { role: 'user', content: content };
      var mineNode = messageNode(mine);
      state.messages.push(mine);
      thread.appendChild(mineNode);
      keepUp(true);

      var bubble = el('article', 'msg msg--aria msg--thinking');
      var mark = el('span', 'aria-mark msg__mark');
      mark.setAttribute('data-state', 'thinking');
      mark.setAttribute('aria-hidden', 'true');
      bubble.appendChild(mark);

      var body = el('div', 'msg__body');
      var signal = el('span', 'signal signal--live');
      signal.setAttribute('aria-hidden', 'true');
      signal.appendChild(el('span'));
      signal.appendChild(el('span'));
      signal.appendChild(el('span'));
      body.appendChild(signal);
      body.appendChild(el('span', null, 'Aria is thinking'));
      bubble.appendChild(body);
      thread.appendChild(bubble);
      keepUp(true);

      var answer = '';
      var frame = 0;
      var started = false;

      function paint() {
        frame = 0;
        body.textContent = '';
        body.appendChild(markdown.render(answer));
        var caret = el('span', 'msg__cursor');
        caret.setAttribute('aria-hidden', 'true');
        body.appendChild(caret);
        keepUp();
      }

      function onDelta(text) {
        if (!started) {
          started = true;
          bubble.classList.remove('msg--thinking');
          body.textContent = '';
        }
        answer += text;
        if (!frame) frame = requestAnimationFrame(paint);
      }

      /**
       * Calls off a queued paint. A short reply can arrive and finish inside
       * one frame, and a paint still pending when it does would repaint the
       * finished answer with the streaming caret back on the end.
       */
      function settle() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      }

      function finish() {
        state.sending = false;
        setComposerEnabled(state.ready);
        input.focus();
      }

      fetch('/api/conversations/' + state.current.id + '/messages', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ content: content })
      })
        .then(function (response) {
          if (!response.ok) {
            return response
              .json()
              .catch(function () { return {}; })
              .then(function (data) {
                throw new Error(data.error || 'Aria couldn’t take that message.');
              });
          }

          return window.Aria.receive(response, onDelta, function (name, data) {
            if (name === 'start' && data.title && state.current) {
              state.current.title = data.title;
              var row = state.conversations.filter(function (c) {
                return c.id === state.current.id;
              })[0];
              if (row) {
                row.title = data.title;
                row.updated_at = new Date().toISOString();
              }
              renderList();
            }

            if (name === 'done') {
              settle();
              answer = data.message.content;
              body.textContent = '';
              body.appendChild(markdown.render(answer));
              state.messages.push(data.message);
              // Inside the reply, not beside it: the offer is part of what she
              // said back, and the message layout puts anything else at the
              // article's own alignment rather than the text's.
              if (data.build) body.appendChild(buildOffer(data.build));
              keepUp();
            }

            if (name === 'error') {
              settle();
              if (data.partial) {
                // She got partway and it was saved, so it stays on the thread.
                body.textContent = '';
                body.appendChild(markdown.render(answer));
                state.messages.push(data.partial);
                showError(data.message);
              } else {
                // Nothing came back, and the server has taken the question off
                // the thread rather than leave it hanging. Match that here, and
                // hand the words back to the composer so nothing is lost.
                bubble.remove();
                mineNode.remove();
                state.messages.pop();
                if (!state.messages.length) renderOpener();
                restore(content);
                showError(data.message);
              }
            }
          });
        })
        .catch(function (error) {
          settle();
          bubble.remove();
          mineNode.remove();
          state.messages.pop();
          if (!state.messages.length) renderOpener();
          restore(content);
          showError(
            error.message ||
              'Aria couldn’t be reached. Check your connection and try again.'
          );
        })
        .then(finish, finish);
    });
  }

  /* ------------------------------------------------------------------ *
   * Wiring
   * ------------------------------------------------------------------ */

  composer.addEventListener('submit', function (event) {
    event.preventDefault();
    send();
  });

  input.addEventListener('keydown', function (event) {
    // Enter sends; Shift+Enter is a new line. Never let either reload.
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    send();
  });

  if (newButton) newButton.addEventListener('click', function () { startNew(); });

  /* ---- Load on the first visit, not at boot --------------------------- */

  function maybeLoad() {
    if (window.location.hash.replace(/^#\/?/, '').split('/')[0] === 'chat') load();
  }

  /* ------------------------------------------------------------------ *
   * Arriving from somewhere else
   *
   * Explore hands a question over when somebody asks about a field. It opens
   * a fresh conversation rather than appending to whatever was last open, so
   * the thread is about the thing they asked about.
   * ------------------------------------------------------------------ */

  window.AriaChat = {
    ask: function (text) {
      window.location.hash = '#/chat';

      return load()
        .then(function () {
          return state.ready ? startNew() : null;
        })
        .then(function () {
          if (!state.ready) return;
          input.value = text;
          send();
        })
        .catch(function () {
          // Chat will have said what went wrong in its own thread.
        });
    }
  };

  window.addEventListener('hashchange', maybeLoad);
  window.addEventListener('aria:profile', function (event) {
    state.profile = event.detail && event.detail.profile;
  });

  maybeLoad();
})();
