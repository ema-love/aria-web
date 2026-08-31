/* ==========================================================================
   Aria — the memory panel

   Memory is the most personal thing Aria keeps, so it is also the thing a
   person most needs to be able to see, correct and take away. Everything she
   holds is listed here in her own words, with how sure she is of each, and
   nothing is hidden behind a summary.

   Loads on the first visit to Settings, not at boot.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-memory]');
  if (!root) return;

  var api = window.Aria.api;

  var loading = root.querySelector('[data-memory-loading]');
  var emptyState = root.querySelector('[data-memory-empty]');
  var listBox = root.querySelector('[data-memory-list]');
  var foot = root.querySelector('[data-memory-foot]');
  var countLine = root.querySelector('[data-memory-count]');
  var clearButton = root.querySelector('[data-memory-clear]');
  var confirmBox = root.querySelector('[data-memory-confirm]');
  var confirmYes = root.querySelector('[data-memory-clear-yes]');
  var confirmNo = root.querySelector('[data-memory-clear-no]');
  var notice = root.querySelector('[data-memory-notice]');
  var noticeText = root.querySelector('[data-memory-notice-text]');

  var inFlight = false;
  var memories = [];

  /** How Aria came by each of these, said plainly rather than as a number. */
  var CONFIDENCE = {
    high: 'You told her this',
    medium: 'Drawn from what you said',
    low: 'A guess she may have wrong'
  };

  var TYPE_LABELS = {
    preference: 'How you learn',
    interest: 'Interest',
    skill: 'Skill',
    goal: 'Goal',
    project: 'Project',
    struggle: 'Sticking point',
    milestone: 'Milestone',
    context: 'Background',
    decision: 'Decision'
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function say(message) {
    if (!notice || !noticeText) return;
    noticeText.textContent = message || '';
    notice.hidden = !message;
  }

  function row(item) {
    var card = el('div', 'memory__item');
    card.setAttribute('role', 'listitem');
    card.dataset.id = String(item.id);

    var head = el('div', 'memory__item-head');
    head.appendChild(el('span', 'memory__type', TYPE_LABELS[item.memory_type] || item.memory_type));
    head.appendChild(
      el('span', 'memory__confidence memory__confidence--' + item.confidence,
         CONFIDENCE[item.confidence] || item.confidence)
    );
    card.appendChild(head);

    var text = el('p', 'memory__content', item.content);
    card.appendChild(text);

    var actions = el('div', 'memory__actions');

    var editButton = el('button', 'memory__action', 'Correct');
    editButton.type = 'button';

    var forgetButton = el('button', 'memory__action memory__action--forget', 'Forget');
    forgetButton.type = 'button';

    actions.appendChild(editButton);
    actions.appendChild(forgetButton);
    card.appendChild(actions);

    /* ---- correcting ---------------------------------------------------
       In place, on the memory itself. Aria wrote a sentence about you; if
       she got it slightly wrong, the fix should be to change the sentence. */

    editButton.addEventListener('click', function () {
      if (card.querySelector('textarea')) return;

      var field = document.createElement('textarea');
      field.className = 'field__input memory__edit';
      field.value = item.content;
      field.rows = 2;
      field.setAttribute('aria-label', 'Correct this memory');

      var save = el('button', 'btn btn--primary btn--sm', 'Save');
      save.type = 'button';
      var cancel = el('button', 'btn btn--ghost btn--sm', 'Cancel');
      cancel.type = 'button';

      var bar = el('div', 'memory__edit-actions');
      bar.appendChild(save);
      bar.appendChild(cancel);

      text.hidden = true;
      actions.hidden = true;
      card.appendChild(field);
      card.appendChild(bar);
      field.focus();

      function close() {
        field.remove();
        bar.remove();
        text.hidden = false;
        actions.hidden = false;
      }

      cancel.addEventListener('click', close);

      save.addEventListener('click', function () {
        var content = field.value.trim();
        if (content === item.content) return close();

        save.disabled = true;
        say('');

        api
          .patch('/api/memory/' + item.id, { content: content })
          .then(function (data) {
            item.content = data.memory.content;
            text.textContent = item.content;
            close();
          })
          .catch(function (error) {
            save.disabled = false;
            if (error.status !== 401) {
              say((error.errors && error.errors.content) || error.message);
            }
          });
      });
    });

    /* ---- forgetting ---------------------------------------------------- */

    forgetButton.addEventListener('click', function () {
      forgetButton.disabled = true;
      say('');

      api
        .del('/api/memory/' + item.id)
        .then(function () {
          memories = memories.filter(function (m) { return m.id !== item.id; });
          card.remove();
          paint();
        })
        .catch(function (error) {
          forgetButton.disabled = false;
          if (error.status !== 401) say(error.message);
        });
    });

    return card;
  }

  function paint() {
    if (loading) loading.hidden = true;

    var any = memories.length > 0;
    emptyState.hidden = any;
    foot.hidden = !any;

    if (countLine) {
      countLine.textContent = any
        ? memories.length === 1
          ? 'One thing remembered.'
          : memories.length + ' things remembered.'
        : '';
    }
  }

  function render() {
    listBox.textContent = '';
    memories.forEach(function (item) { listBox.appendChild(row(item)); });
    paint();
  }

  /* ---- forget everything ---------------------------------------------
     Behind a confirmation, because it cannot be undone. */

  if (clearButton) {
    clearButton.addEventListener('click', function () {
      confirmBox.hidden = false;
      clearButton.hidden = true;
      confirmYes.focus();
    });
  }

  if (confirmNo) {
    confirmNo.addEventListener('click', function () {
      confirmBox.hidden = true;
      clearButton.hidden = false;
      clearButton.focus();
    });
  }

  if (confirmYes) {
    confirmYes.addEventListener('click', function () {
      confirmYes.disabled = true;
      say('');

      api
        .del('/api/memory', { confirm: true })
        .then(function () {
          memories = [];
          confirmBox.hidden = true;
          clearButton.hidden = false;
          confirmYes.disabled = false;
          render();
        })
        .catch(function (error) {
          confirmYes.disabled = false;
          if (error.status !== 401) say(error.message);
        });
    });
  }

  /* ---- load on every visit to Settings ---------------------------------
     Not once. Memory changes while you are in Chat, and a panel that had
     loaded an empty list an hour ago would still be showing it. It is one
     small request, and being current matters more here than saving it. */

  function load() {
    if (inFlight) return;
    inFlight = true;

    api
      .get('/api/memory')
      .then(function (data) {
        memories = data.memories || [];
        render();
      })
      .catch(function (error) {
        if (loading) loading.hidden = true;
        if (error.status !== 401) say(error.message);
      })
      .then(function () {
        inFlight = false;
      });
  }

  function maybeLoad() {
    if (window.location.hash.replace(/^#\/?/, '').split('/')[0] === 'settings') load();
  }

  window.addEventListener('hashchange', maybeLoad);
  maybeLoad();
})();
