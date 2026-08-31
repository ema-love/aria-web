/* ==========================================================================
   Aria — Learn

   Three views in one section, addressed by hash:

     #/learn                     the library
     #/learn/backend-foundations one path
     #/learn/backend-foundations/routing   one topic, and the lesson in it

   The curriculum is fixed and comes from the server. What changes is where
   this person is inside it, which is why almost everything reloads on arrival
   rather than being cached — you can finish a topic and come straight back.

   This file also owns the "where you left off" card on Home, because it is the
   same state and it should never be able to disagree with itself.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-learn]');
  if (!root) return;

  var api = window.Aria.api;
  var markdown = window.AriaMarkdown;

  var libraryBox = root.querySelector('[data-learn-library]');
  var pathBox = root.querySelector('[data-path-detail]');
  var topicBox = root.querySelector('[data-topic-detail]');

  var searchForm = root.querySelector('[data-learn-search]');
  var searchInput = root.querySelector('#learn-q');
  var clearButton = root.querySelector('[data-learn-clear]');
  var grid = root.querySelector('[data-path-grid]');
  var countLine = root.querySelector('[data-learn-count]');
  var noneState = root.querySelector('[data-learn-none]');

  /* The five things you can ask of a topic, plus the one that matters most:
     saying it did not land. The ids match the server's. */
  /* What you can ask of a topic in the lesson. Practice is not one of them:
     it has its own panel below, its own difficulty and its own record. */
  var ACTIONS = [
    { kind: 'explain', label: 'Explain it' },
    { kind: 'example', label: 'Show me an example' },
    { kind: 'quiz', label: 'Quiz me' },
    { kind: 'build', label: 'Build something with it' }
  ];

  var LEVEL_WORDS = { gentle: 'Gentle', standard: 'Standard', stretch: 'Stretch' };

  /* The rungs of the hint ladder, named for what each one actually is. */
  var HINT_LABELS = [
    'Give me a nudge',
    'A stronger hint',
    'Most of the way there',
    'The whole explanation'
  ];

  var VERDICT_WORDS = {
    right: 'Landed',
    close: 'Close',
    off: 'Not this time',
    walked: 'Walked through'
  };

  var CONFIDENCE = [
    { id: 'shaky', label: 'Still shaky' },
    { id: 'getting-there', label: 'Getting there' },
    { id: 'solid', label: 'Solid' }
  ];

  var state = {
    loaded: false,
    ready: true,
    paths: [],
    underway: [],
    suggestions: [],
    resume: null,
    query: '',
    results: null, // null when not searching
    asking: false,
    resumeStale: true
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function go(hash) {
    window.location.hash = hash;
  }

  function button(className, text) {
    var node = el('button', className, text);
    node.type = 'button';
    return node;
  }

  /** A bar and a count. Never a percentage, and never a score. */
  function meter(done, total, className) {
    var bar = el('span', 'meter');
    var fill = el('span', 'meter__fill' + (done >= total && total ? ' meter__fill--done' : ''));
    fill.style.width = (total ? Math.round((done / total) * 100) : 0) + '%';
    bar.appendChild(fill);

    var wrap = el('div', className || null);
    wrap.appendChild(bar);
    wrap.appendChild(
      el(
        'p',
        'progress-line',
        done >= total && total
          ? 'All ' + total + ' worked through'
          : done + ' of ' + total + ' worked through'
      )
    );
    return wrap;
  }

  /* ================================================================== *
   * Where you left off
   *
   * Rendered in two places from one payload. The sentence itself is written
   * by the server, deterministically — this is Aria reading back where you
   * stopped, not guessing at it.
   * ================================================================== */

  function resumeCard(resume) {
    var card = el('aside', 'resume');

    var body = el('div', 'resume__body');
    body.appendChild(el('p', 'resume__where', resume.path.name));
    body.appendChild(el('p', 'resume__line', resume.line));

    if (resume.next) {
      body.appendChild(
        el('p', 'resume__next', 'Next up: ' + resume.next.name + ' — ' + resume.next.module_name + '.')
      );
    }

    card.appendChild(body);

    var actions = el('div', 'resume__actions');

    if (resume.next) {
      var carryOn = button('btn btn--primary', 'Continue');
      carryOn.addEventListener('click', function () {
        go('#/learn/' + resume.path.id + '/' + resume.next.topic_id);
      });
      actions.appendChild(carryOn);
    }

    var open = button('btn btn--secondary', resume.finished ? 'Look at the library' : 'Open the path');
    open.addEventListener('click', function () {
      go(resume.finished ? '#/learn' : '#/learn/' + resume.path.id);
    });
    actions.appendChild(open);

    card.appendChild(actions);
    return card;
  }

  var homeSlot = document.querySelector('[data-home-resume-card]');

  function paintResume() {
    var block = root.querySelector('[data-learn-resume-block]');
    var slot = root.querySelector('[data-learn-resume]');

    if (slot) {
      slot.textContent = '';
      if (state.resume) slot.appendChild(resumeCard(state.resume));
    }
    if (block) block.hidden = !state.resume;

    if (homeSlot) {
      homeSlot.textContent = '';
      if (state.resume) homeSlot.appendChild(resumeCard(state.resume));
    }
    // Build can also have something to offer here, so whether the empty note
    // shows is not this file's decision to make alone.
    window.Aria.homeOffers('learn', Boolean(state.resume));
  }

  function loadResume(force) {
    if (!state.resumeStale && !force) return Promise.resolve();

    return api
      .get('/api/learn/resume')
      .then(function (data) {
        state.resume = data.resume || null;
        state.resumeStale = false;
        paintResume();
      })
      .catch(function () {
        // Home is perfectly usable without it; a failed extra is not worth an
        // error message on somebody's greeting.
      });
  }

  /** Anything that moves progress makes the card, the library and Home stale. */
  function progressChanged() {
    state.loaded = false;
    state.resumeStale = true;
  }

  /* ================================================================== *
   * The library
   * ================================================================== */

  function startedIds() {
    var ids = {};
    state.underway.forEach(function (row) { ids[row.path.id] = row.progress; });
    return ids;
  }

  function pathCard(path, progress) {
    var card = button('path-card', null);
    card.dataset.path = path.id;

    card.appendChild(el('span', 'path-card__kind', path.kind));
    card.appendChild(el('span', 'path-card__name', path.name));
    card.appendChild(el('span', 'path-card__tagline', path.tagline));

    if (progress && progress.started) {
      card.appendChild(meter(progress.planned_done, progress.planned_total, 'path-card__meta'));
    } else {
      card.appendChild(
        el(
          'span',
          'path-card__meta',
          path.modules + ' modules · ' + path.topics + ' topics'
        )
      );
    }

    card.addEventListener('click', function () { go('#/learn/' + path.id); });
    return card;
  }

  function renderGrid() {
    var showing = state.results !== null ? state.results : state.paths;
    var started = startedIds();

    grid.textContent = '';
    showing.forEach(function (path) {
      grid.appendChild(pathCard(path, started[path.id]));
    });

    noneState.hidden = showing.length > 0;
    grid.hidden = showing.length === 0;

    if (countLine) {
      countLine.textContent =
        state.results !== null
          ? showing.length === 1
            ? 'One path matches “' + state.query + '”.'
            : showing.length + ' paths match “' + state.query + '”.'
          : showing.length + ' paths, taken properly rather than skimmed';
    }
  }

  function renderUnderway() {
    var block = root.querySelector('[data-learn-underway]');
    var list = root.querySelector('[data-underway-list]');

    list.textContent = '';
    block.hidden = !state.underway.length;

    state.underway.forEach(function (row) {
      list.appendChild(pathCard(row.path, row.progress));
    });
  }

  function renderSuggestions() {
    var block = root.querySelector('[data-learn-suggestions]');
    var list = root.querySelector('[data-learn-suggestion-list]');

    list.textContent = '';
    block.hidden = !state.suggestions.length;

    state.suggestions.forEach(function (item) {
      var card = button('suggestion', null);
      card.appendChild(el('span', 'suggestion__name', item.path.name));
      // The reason is the point. A suggestion Aria cannot justify is a guess.
      card.appendChild(el('span', 'suggestion__reason', item.reason));
      card.addEventListener('click', function () { go('#/learn/' + item.path.id); });
      list.appendChild(card);
    });
  }

  function showLibrary() {
    pathBox.hidden = true;
    pathBox.textContent = '';
    topicBox.hidden = true;
    topicBox.textContent = '';
    libraryBox.hidden = false;
  }

  function showPanel(panel) {
    libraryBox.hidden = true;
    if (panel === pathBox) { topicBox.hidden = true; topicBox.textContent = ''; }
    if (panel === topicBox) { pathBox.hidden = true; pathBox.textContent = ''; }
    panel.hidden = false;
  }

  function loadLibrary() {
    if (state.loaded) {
      showLibrary();
      return Promise.resolve();
    }

    return api
      .get('/api/learn')
      .then(function (data) {
        state.loaded = true;
        state.ready = data.ready !== false;
        state.paths = data.catalogue || [];
        state.underway = data.underway || [];
        state.suggestions = data.suggestions || [];
        state.resume = data.resume || null;
        state.resumeStale = false;

        renderUnderway();
        renderSuggestions();
        renderGrid();
        paintResume();
        showLibrary();
      })
      .catch(function (error) {
        if (error.status === 401) return;
        grid.textContent = '';
        grid.appendChild(el('p', 'learn__loading', error.message));
        showLibrary();
      });
  }

  /* ---- Search ---------------------------------------------------------- */

  var searchTimer = null;

  function runSearch(query) {
    state.query = query;

    if (!query.trim()) {
      state.results = null;
      clearButton.hidden = true;
      renderGrid();
      return;
    }

    clearButton.hidden = false;

    api
      .get('/api/learn/search?q=' + encodeURIComponent(query))
      .then(function (data) {
        // A slower answer for an older query must not overwrite a newer one.
        if (data.query !== state.query) return;
        state.results = data.results || [];
        renderGrid();
      })
      .catch(function (error) {
        if (error.status !== 401) console.warn(error.message);
      });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      clearTimeout(searchTimer);
      var value = searchInput.value;
      searchTimer = setTimeout(function () { runSearch(value); }, 180);
    });
  }

  if (searchForm) {
    searchForm.addEventListener('submit', function (event) {
      event.preventDefault();
      clearTimeout(searchTimer);
      runSearch(searchInput.value);
    });
  }

  if (clearButton) {
    clearButton.addEventListener('click', function () {
      searchInput.value = '';
      runSearch('');
      searchInput.focus();
    });
  }

  /* ================================================================== *
   * One path
   * ================================================================== */

  function backLink(text, hash) {
    var back = button('field__back', null);
    back.appendChild(el('span', null, '←'));
    back.appendChild(el('span', null, text));
    back.addEventListener('click', function () { go(hash); });
    return back;
  }

  function topicRow(pathId, topic, progress) {
    var done = Boolean(progress && progress.done);
    var row = button('topic-row' + (done ? ' topic-row--done' : ''), null);

    var tick = el('span', 'topic-row__tick', '✓');
    tick.setAttribute('aria-hidden', 'true');
    row.appendChild(tick);

    row.appendChild(el('span', 'topic-row__name', topic.name));

    if (progress && progress.confidence) {
      var word = CONFIDENCE.filter(function (c) { return c.id === progress.confidence; })[0];
      if (word) row.appendChild(el('span', 'depth depth--core', word.label));
    }

    row.setAttribute('aria-label', topic.name + (done ? ' — worked through' : ''));
    row.addEventListener('click', function () { go('#/learn/' + pathId + '/' + topic.id); });
    return row;
  }

  function renderPath(data) {
    var path = data.path;
    var progress = data.progress;

    pathBox.textContent = '';
    pathBox.appendChild(backLink('All paths', '#/learn'));

    var head = el('div', 'path__head');
    head.appendChild(el('p', 'eyebrow eyebrow--muted', path.kind));
    head.appendChild(el('h2', 'path__name', path.name));
    head.appendChild(el('p', 'path__tagline', path.tagline));
    head.appendChild(el('p', 'path__about', path.about));

    var outcome = el('div', 'path__outcome');
    outcome.appendChild(el('p', 'path__outcome-label', 'What you can do at the end'));
    outcome.appendChild(el('p', 'path__outcome-body', path.outcome));
    head.appendChild(outcome);

    /* ---- Start, or carry on ------------------------------------------ */

    var actions = el('div', 'path__actions');

    if (!progress.started) {
      var begin = button('btn btn--primary', 'Start this path');
      begin.addEventListener('click', function () {
        begin.disabled = true;
        api
          .post('/api/learn/paths/' + path.id + '/start')
          .then(function () {
            progressChanged();
            return loadPath(path.id);
          })
          .catch(function (error) {
            begin.disabled = false;
            if (error.status !== 401) say(pathBox, error.message);
          });
      });
      actions.appendChild(begin);
    } else if (progress.next) {
      var carryOn = button('btn btn--primary', progress.planned_done ? 'Continue' : 'Begin');
      carryOn.addEventListener('click', function () {
        go('#/learn/' + path.id + '/' + progress.next.topic_id);
      });
      actions.appendChild(carryOn);
    }

    if (progress.started) {
      var quit = button('btn btn--ghost btn--sm', 'Leave this path');
      quit.addEventListener('click', function () { confirmLeave(path, quit); });
      actions.appendChild(quit);

      actions.appendChild(meter(progress.planned_done, progress.planned_total, 'path__state'));
    }

    head.appendChild(actions);

    /* ---- Who it is for, and what sits under it ------------------------ */

    if (path.suits && path.suits.length) {
      var suits = el('ul', 'field__list');
      path.suits.forEach(function (line) { suits.appendChild(el('li', null, line)); });
      var suitsBox = el('div', 'field__section');
      suitsBox.appendChild(el('h3', 'field__section-title', 'Who this is for'));
      suitsBox.appendChild(suits);
      head.appendChild(suitsBox);
    }

    if (path.prerequisites && path.prerequisites.length) {
      var names = path.prerequisites.map(function (p) { return p.name; }).join(' and ');
      var note = el(
        'p',
        'path__note',
        names + ' sits underneath this one. Not required — but if any of it turns ' +
          'out to be missing, that is where it lives.'
      );
      head.appendChild(note);
    }

    pathBox.appendChild(head);

    /* ---- Modules ------------------------------------------------------ */

    var body = el('div');
    var suggested = data.suggested_start;
    var skippable = data.skippable || [];
    var markerDrawn = false;

    path.modules.forEach(function (unit) {
      // Only worth marking a starting point they have not yet acted on.
      if (
        !progress.started &&
        !markerDrawn &&
        suggested &&
        suggested.module_id === unit.id &&
        skippable.length
      ) {
        markerDrawn = true;
        body.appendChild(el('p', 'start-here', 'Aria suggests starting here'));
      }

      var block = el('section', 'module');

      var head2 = el('div', 'module__head');
      head2.appendChild(el('h3', 'module__name', unit.name));
      head2.appendChild(el('span', 'depth depth--' + unit.depth, unit.depth));

      var counts = progress.modules[unit.id] || { done: 0, total: unit.topics.length };
      head2.appendChild(el('span', 'module__count', counts.done + ' / ' + counts.total));
      block.appendChild(head2);

      block.appendChild(el('p', 'module__summary', unit.summary));

      // The skip is offered with the assumption it rests on stated out loud,
      // so it can be turned down by somebody who knows it does not hold.
      if (unit.skippable_if && skippable.indexOf(unit.id) !== -1) {
        block.appendChild(
          el('p', 'module__skip', 'You can skip this if ' + unit.skippable_if + '.')
        );
      }

      var topics = el('div', 'module__topics');
      unit.topics.forEach(function (topic) {
        topics.appendChild(topicRow(path.id, topic, progress.topics[topic.id]));
      });
      block.appendChild(topics);

      body.appendChild(block);
    });

    pathBox.appendChild(body);

    if (path.fields && path.fields.length) {
      var row = el('div', 'chip-row');
      path.fields.forEach(function (field) {
        var chip = button('chip', field.name);
        chip.addEventListener('click', function () { go('#/explore/' + field.id); });
        row.appendChild(chip);
      });

      var where = el('section', 'field__section');
      where.appendChild(el('h3', 'field__section-title', 'Where it leads'));
      where.appendChild(row);
      pathBox.appendChild(where);
    }
  }

  /** Leaving forgets the work in a path, so it is asked about rather than done. */
  function confirmLeave(path, trigger) {
    var box = el('div', 'lesson__note');
    box.appendChild(
      el(
        'p',
        null,
        'Leaving ' + path.name + ' removes what you have worked through in it and ' +
          'the lessons inside it. The path itself will still be here.'
      )
    );

    var row = el('div', 'close-out__row');

    var yes = button('btn btn--primary btn--sm', 'Yes, leave it');
    yes.addEventListener('click', function () {
      yes.disabled = true;
      api
        .del('/api/learn/paths/' + path.id)
        .then(function () {
          progressChanged();
          return loadResume(true).then(function () { return loadPath(path.id); });
        })
        .catch(function (error) {
          yes.disabled = false;
          if (error.status !== 401) say(pathBox, error.message);
        });
    });

    var no = button('btn btn--ghost btn--sm', 'Keep it');
    no.addEventListener('click', function () { box.remove(); trigger.focus(); });

    row.appendChild(yes);
    row.appendChild(no);
    box.appendChild(row);

    trigger.parentNode.insertBefore(box, trigger.nextSibling);
  }

  function say(where, message) {
    var existing = where.querySelector('[data-learn-error]');
    if (existing) existing.remove();

    var note = el('p', 'lesson__error', message);
    note.setAttribute('data-learn-error', '');
    note.setAttribute('role', 'alert');
    where.appendChild(note);
  }

  function loadPath(id) {
    pathBox.textContent = '';
    pathBox.appendChild(el('p', 'learn__loading', 'Opening…'));
    showPanel(pathBox);

    return api
      .get('/api/learn/paths/' + encodeURIComponent(id))
      .then(function (data) {
        state.ready = data.ready !== false;
        renderPath(data);
        window.scrollTo({ top: 0, behavior: 'auto' });
      })
      .catch(function (error) {
        if (error.status === 401) return;
        pathBox.textContent = '';
        pathBox.appendChild(backLink('All paths', '#/learn'));
        pathBox.appendChild(el('p', 'learn__loading', error.message));
      });
  }

  /* ================================================================== *
   * One topic, and the lesson in it
   * ================================================================== */

  function turnNode(turn) {
    var article = el('article', 'msg msg--' + (turn.role === 'user' ? 'user' : 'aria'));

    if (turn.role !== 'user') {
      var mark = el('span', 'aria-mark msg__mark');
      mark.setAttribute('aria-hidden', 'true');
      article.appendChild(mark);
    }

    var body = el('div', 'msg__body');
    if (turn.role === 'user') body.textContent = turn.content;
    else body.appendChild(markdown.render(turn.content));

    article.appendChild(body);
    return article;
  }

  function renderTopic(data, practice) {
    var pathId = data.path.id;
    var topic = data.topic;

    topicBox.textContent = '';
    topicBox.appendChild(backLink(data.path.name, '#/learn/' + pathId));

    var head = el('div', 'topic__head');

    var where = el('p', 'topic__where');
    where.appendChild(el('span', null, data.module.name));
    where.appendChild(el('span', 'depth depth--' + data.module.depth, data.module.depth));
    where.appendChild(
      el('span', null, 'Topic ' + (data.position.index + 1) + ' of ' + data.position.total)
    );
    head.appendChild(where);

    head.appendChild(el('h2', 'topic__name', topic.name));

    // The curated ground. Present whether or not Aria can be reached, and put
    // through the inline pass so `code` in it reads as code rather than as
    // stray backticks.
    var idea = el('p', 'topic__idea');
    idea.appendChild(markdown.renderInline(topic.idea));
    head.appendChild(idea);
    topicBox.appendChild(head);

    topicBox.appendChild(lessonSection(data));
    topicBox.appendChild(practiceSection(data, practice));
    topicBox.appendChild(closeOut(data));
    topicBox.appendChild(footer(data));
  }

  /* ------------------------------------------------------------------ *
   * Practice
   *
   * Reading something and being able to do it are different, and this is the
   * part that tells them apart. One challenge at a time, written for this
   * person at a difficulty chosen from what is known about them, with hints
   * that arrive one rung at a time and a mark that teaches rather than
   * scores.
   * ------------------------------------------------------------------ */

  function practiceSection(data, practice) {
    var pathId = data.path.id;
    var topicId = data.topic.id;
    var state7 = practice || { challenge: null, attempted: 0, forms: [] };

    var section = el('section', 'practice');
    section.appendChild(el('p', 'lesson__label', 'Practise it'));

    if (!data.started) {
      section.appendChild(
        el(
          'p',
          'lesson__note',
          'Practice keeps a record, so it waits until you have started the path.'
        )
      );
      return section;
    }

    if (!state.ready) {
      section.appendChild(
        el(
          'p',
          'lesson__note',
          'Challenges are written for you as you go, so they need a model behind ' +
            'them. The question above is the one to try in the meantime.'
        )
      );
      return section;
    }

    var body = el('div');
    section.appendChild(body);

    /* ---- Asking for one ------------------------------------------------ */

    function setOne(form, trigger) {
      trigger.disabled = true;
      var was = trigger.textContent;
      trigger.textContent = 'Aria is writing one…';

      api
        .post(
          '/api/learn/paths/' + encodeURIComponent(pathId) +
            '/topics/' + encodeURIComponent(topicId) + '/challenges',
          form ? { type: form } : {}
        )
        .then(function (payload) {
          state7.challenge = payload.challenge;
          progressChanged();
          paint();
        })
        .catch(function (error) {
          trigger.disabled = false;
          trigger.textContent = was;
          if (error.status !== 401) say(section, error.message);
        });
    }

    function opener() {
      var box = el('div', 'practice__opener');

      box.appendChild(
        el(
          'p',
          'practice__invite',
          state7.attempted
            ? 'Another one, on the same topic and pitched at where you are now.'
            : 'Reading it and being able to do it are different things. Aria will ' +
              'set you something, in whichever form suits this topic.'
        )
      );

      var row = el('div', 'practice__row');

      var ask = button('btn btn--primary', state7.attempted ? 'Set me another' : 'Set me a challenge');
      ask.addEventListener('click', function () { setOne(null, ask); });
      row.appendChild(ask);

      // Asking for a particular form is allowed — sometimes you know you want
      // to write the thing rather than talk about it.
      if ((state7.forms || []).length > 1) {
        var pick = el('select', 'practice__pick');
        pick.setAttribute('aria-label', 'A particular kind of challenge');

        var any = el('option', null, 'Aria picks the kind');
        any.value = '';
        pick.appendChild(any);

        state7.forms.forEach(function (form) {
          var option = el('option', null, form.label);
          option.value = form.id;
          pick.appendChild(option);
        });

        pick.addEventListener('change', function () {
          if (pick.value) setOne(pick.value, ask);
        });

        row.appendChild(pick);
      }

      box.appendChild(row);
      return box;
    }

    /* ---- The challenge itself ------------------------------------------ */

    function hintList(challenge) {
      var wrap = el('div', 'hints');

      (challenge.hints || []).forEach(function (hint, index) {
        var row = el('div', 'hint');
        row.appendChild(el('span', 'hint__step', String(index + 1)));

        var text = el('div', 'hint__text');
        text.appendChild(markdown.renderInline(hint));
        row.appendChild(text);

        wrap.appendChild(row);
      });

      return wrap;
    }

    function card(challenge) {
      var article = el('article', 'challenge');

      var head = el('div', 'challenge__head');
      head.appendChild(el('span', 'challenge__form', challenge.type_label));
      head.appendChild(
        el(
          'span',
          'level level--' + challenge.difficulty,
          LEVEL_WORDS[challenge.difficulty] || challenge.difficulty
        )
      );
      article.appendChild(head);

      // Why it is pitched where it is. Only present when something actually
      // moved it, and worth saying out loud when it did — a silently easier
      // question teaches nobody anything about themselves.
      if (challenge.pitch) {
        article.appendChild(el('p', 'challenge__pitch', challenge.pitch));
      }

      var prompt = el('div', 'challenge__prompt');
      prompt.appendChild(markdown.render(challenge.prompt));
      article.appendChild(prompt);

      if (challenge.starter) {
        var pre = el('pre', 'challenge__starter');
        var code = el('code', null, challenge.starter);
        if (challenge.language) code.dataset.language = challenge.language;
        pre.appendChild(code);
        article.appendChild(pre);
      }

      if ((challenge.hints || []).length) article.appendChild(hintList(challenge));

      if (challenge.verdict) {
        article.appendChild(marked(challenge));
        return article;
      }

      article.appendChild(working(challenge));
      return article;
    }

    /** The part you interact with while it is still open. */
    function working(challenge) {
      var box = el('div', 'challenge__work');

      var form = el('form', 'challenge__answer');
      var input = el('textarea', 'lesson__input' + (challenge.answer_as === 'code' ? ' is-code' : ''));
      input.rows = challenge.answer_as === 'code' ? 6 : 4;
      input.placeholder =
        challenge.answer_as === 'code' ? 'Your code…' : 'Your answer, in your own words…';
      input.setAttribute('aria-label', 'Your answer');

      var send = el('button', 'btn btn--primary', 'Send it');
      send.type = 'submit';

      form.appendChild(input);

      var row = el('div', 'practice__row');
      row.appendChild(send);

      // One rung at a time, and the label says which rung it is — so nobody
      // presses "hint" expecting a nudge and gets the answer.
      if (challenge.hints_left > 0) {
        var nudge = button('filter', HINT_LABELS[challenge.hints_taken] || 'Another hint');
        nudge.addEventListener('click', function () {
          nudge.disabled = true;
          api
            .post('/api/challenges/' + challenge.id + '/hint')
            .then(function (payload) {
              state7.challenge = payload.challenge;
              paint();
            })
            .catch(function (error) {
              nudge.disabled = false;
              if (error.status !== 401) say(section, error.message);
            });
        });
        row.appendChild(nudge);
      }

      // Offered once the ladder is spent, because a fifth nudge would be a
      // pretence. Asking to be shown is the right move when stuck, and it is
      // recorded as that rather than as a failure.
      var show = button('btn btn--ghost btn--sm', 'Walk me through it');
      show.addEventListener('click', function () {
        show.disabled = true;
        show.textContent = 'Aria is writing…';
        api
          .post('/api/challenges/' + challenge.id + '/walkthrough')
          .then(function (payload) {
            state7.challenge = payload.challenge;
            progressChanged();
            paint();
          })
          .catch(function (error) {
            show.disabled = false;
            show.textContent = 'Walk me through it';
            if (error.status !== 401) say(section, error.message);
          });
      });
      row.appendChild(show);
      form.appendChild(row);

      // Swapping an untouched challenge for another is allowed — the form set
      // may simply not be the one they wanted to practise today. Only ever an
      // unmarked one: an attempt that has been marked is a record.
      var swap = button('practice__swap', 'Set me a different one instead');
      swap.addEventListener('click', function () {
        swap.disabled = true;
        api
          .del('/api/challenges/' + challenge.id)
          .then(function () {
            state7.challenge = null;
            setOne(null, swap);
          })
          .catch(function (error) {
            swap.disabled = false;
            if (error.status !== 401) say(section, error.message);
          });
      });
      form.appendChild(swap);

      form.addEventListener('submit', function (event) {
        event.preventDefault();

        var answer = input.value.trim();
        if (!answer) return;

        send.disabled = true;
        input.disabled = true;
        send.textContent = 'Aria is reading it…';

        api
          .post('/api/challenges/' + challenge.id + '/answer', { answer: answer })
          .then(function (payload) {
            state7.challenge = payload.challenge;
            progressChanged();
            paint();
          })
          .catch(function (error) {
            send.disabled = false;
            input.disabled = false;
            send.textContent = 'Send it';
            if (error.status !== 401) say(section, error.message);
          });
      });

      box.appendChild(form);
      return box;
    }

    /** What it looks like once it has been marked. */
    function marked(challenge) {
      var box = el('div', 'verdict verdict--' + challenge.verdict);

      if (challenge.answer) {
        var mine = el('div', 'verdict__mine');
        mine.appendChild(el('p', 'verdict__mine-label', 'What you said'));
        mine.appendChild(el('p', 'verdict__mine-text', challenge.answer));
        box.appendChild(mine);
      }

      box.appendChild(
        el('p', 'verdict__word', VERDICT_WORDS[challenge.verdict] || challenge.verdict)
      );

      var feedback = el('div', 'msg__body verdict__body');
      feedback.appendChild(markdown.render(challenge.feedback || ''));
      box.appendChild(feedback);

      var after = el('div', 'practice__row');
      var again = button('btn btn--secondary btn--sm', 'Another one');
      again.addEventListener('click', function () { setOne(null, again); });
      after.appendChild(again);
      box.appendChild(after);

      return box;
    }

    function paint() {
      body.textContent = '';
      var existing = section.querySelector('[data-learn-error]');
      if (existing) existing.remove();

      body.appendChild(state7.challenge ? card(state7.challenge) : opener());
    }

    paint();
    return section;
  }

  /** The five actions, the thread, and the box for saying something back. */
  function lessonSection(data) {
    var pathId = data.path.id;
    var topicId = data.topic.id;

    var section = el('section', 'lesson');
    section.appendChild(el('p', 'lesson__label', 'Work through it with Aria'));

    // Said before anything else and in both states below, because the answer
    // to "why can't I press these" should not depend on where you are.
    if (!state.ready) {
      section.appendChild(
        el(
          'p',
          'lesson__note',
          'Aria isn’t connected to a model on this install, so she can’t take you ' +
            'through this one. The topic above and the question below still stand.'
        )
      );
    }

    if (!data.started) {
      var note = el('div', 'lesson__note');
      note.appendChild(
        el(
          'p',
          null,
          state.ready
            ? 'You are reading this one from outside. Start the path and Aria will ' +
              'work through it with you — and remember where you got to.'
            : 'You are reading this one from outside. Starting the path still keeps ' +
              'your place in it, whatever else is unavailable.'
        )
      );

      var start = button('btn btn--primary btn--sm', 'Start the path');
      start.style.marginTop = '0.75rem';
      start.addEventListener('click', function () {
        start.disabled = true;
        api
          .post('/api/learn/paths/' + pathId + '/start')
          .then(function () {
            progressChanged();
            return loadTopic(pathId, topicId);
          })
          .catch(function (error) {
            start.disabled = false;
            if (error.status !== 401) say(section, error.message);
          });
      });

      note.appendChild(start);
      section.appendChild(note);
      return section;
    }

    var thread = el('div', 'lesson__thread');
    (data.lesson || []).forEach(function (turn) { thread.appendChild(turnNode(turn)); });

    var actions = el('div', 'lesson__actions');
    var lost = button('filter', 'I don’t follow');
    var composer = el('form', 'lesson__composer');
    var input = el('textarea', 'lesson__input');
    input.rows = 1;
    input.placeholder = 'Answer her, or ask about this topic…';
    input.setAttribute('aria-label', 'Say something about this topic');

    var send = el('button', 'btn btn--primary', 'Send');
    send.type = 'submit';

    /* ---- Asking ------------------------------------------------------- */

    // "I don't follow" is about something specific she said, so it stays out of
    // reach until she has said it. Tracked here rather than read off the DOM,
    // because the busy toggle below rewrites every button's disabled state.
    var answered = (data.lesson || []).some(function (turn) {
      return turn.role === 'assistant';
    });

    function setBusy(busy) {
      state.asking = busy;
      input.disabled = busy || !state.ready;
      send.disabled = busy || !state.ready;
      Array.prototype.forEach.call(actions.querySelectorAll('button'), function (node) {
        node.disabled = busy || !state.ready || (node === lost && !answered);
      });
    }

    function ask(kind, text) {
      if (state.asking || !state.ready) return;

      var mine = turnNode({
        role: 'user',
        content: kind === 'reply' ? text : actionLabel(kind)
      });
      thread.appendChild(mine);

      var hers = el('article', 'msg msg--aria msg--thinking');
      var mark = el('span', 'aria-mark msg__mark');
      mark.setAttribute('data-state', 'thinking');
      mark.setAttribute('aria-hidden', 'true');
      hers.appendChild(mark);

      var body = el('div', 'msg__body', 'Thinking…');
      hers.appendChild(body);
      thread.appendChild(hers);
      hers.scrollIntoView({ block: 'nearest' });

      setBusy(true);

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
      }

      function onDelta(piece) {
        if (!started) {
          started = true;
          hers.classList.remove('msg--thinking');
          body.textContent = '';
        }
        answer += piece;
        if (!frame) frame = requestAnimationFrame(paint);
      }

      /**
       * The last frame has to be called off, not merely overwritten.
       *
       * A whole reply can arrive and finish inside one frame, and a paint
       * still queued when it does would repaint the finished answer with the
       * streaming caret back on the end of it.
       */
      function settle() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      }

      window.Aria
        .stream('/api/learn/paths/' + pathId + '/topics/' + topicId + '/ask', {
          kind: kind,
          text: text || ''
        })
        .then(function (response) {
          return window.Aria.receive(response, onDelta, function (name, payload) {
            if (name === 'done') {
              settle();
              body.textContent = '';
              body.appendChild(markdown.render(payload.turn.content));
              // She has now said something there is a point in not following.
              answered = true;
              lost.title = '';
              // The lesson has moved on, so the path behind it has too.
              progressChanged();
            }

            if (name === 'error') {
              settle();
              if (payload.partial) {
                body.textContent = '';
                body.appendChild(markdown.render(answer));
                say(section, payload.message);
              } else {
                // The server has taken the request back out of the lesson
                // rather than leave it hanging with no answer under it.
                hers.remove();
                mine.remove();
                if (kind === 'reply') input.value = text;
                say(section, payload.message);
              }
            }
          });
        })
        .catch(function (error) {
          settle();
          hers.remove();
          mine.remove();
          if (kind === 'reply') input.value = text;
          if (error.status !== 401) say(section, error.message);
        })
        .then(function () {
          setBusy(false);
          if (state.ready) input.focus();
        });
    }

    ACTIONS.forEach(function (action) {
      var node = button('filter', action.label);
      node.addEventListener('click', function () { ask(action.kind, ''); });
      actions.appendChild(node);
    });

    lost.addEventListener('click', function () { ask('simpler', ''); });
    if (!answered) lost.title = 'Ask her something first.';
    actions.appendChild(lost);

    section.appendChild(actions);
    section.appendChild(thread);

    composer.addEventListener('submit', function (event) {
      event.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      input.style.height = '';
      ask('reply', text);
    });

    input.addEventListener('input', function () {
      input.style.height = 'auto';
      var height = input.scrollHeight;
      input.style.height = height ? height + 'px' : '';
    });

    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        composer.requestSubmit ? composer.requestSubmit() : composer.dispatchEvent(new Event('submit'));
      }
    });

    composer.appendChild(input);
    composer.appendChild(send);
    section.appendChild(composer);

    if ((data.lesson || []).length) {
      var reset = button('btn btn--ghost btn--sm', 'Start this lesson over');
      reset.style.marginTop = 'var(--s-4)';
      reset.addEventListener('click', function () {
        reset.disabled = true;
        api
          .del('/api/learn/paths/' + pathId + '/topics/' + topicId + '/lesson')
          .then(function () { return loadTopic(pathId, topicId); })
          .catch(function (error) {
            reset.disabled = false;
            if (error.status !== 401) say(section, error.message);
          });
      });
      section.appendChild(reset);
    }

    setBusy(false);
    return section;
  }

  function actionLabel(kind) {
    if (kind === 'simpler') return 'I don’t follow';
    var found = ACTIONS.filter(function (a) { return a.kind === kind; })[0];
    return found ? found.label : kind;
  }

  /**
   * The check question, the tick, and the confidence row.
   *
   * Deliberately three separate things. The question is the curriculum's, the
   * tick is a fact about what they did, and the confidence is their own word
   * about how it landed — none of the three is evidence for either of the
   * others, and the copy says so.
   */
  function closeOut(data) {
    var pathId = data.path.id;
    var topicId = data.topic.id;
    var progress = data.progress || {};

    var box = el('section', 'close-out');

    var check = el('p', 'close-out__check');
    check.appendChild(el('strong', null, 'Check yourself: '));
    check.appendChild(markdown.renderInline(data.topic.check));
    box.appendChild(check);

    if (!data.started) return box;

    var row = el('div', 'close-out__row');

    var tick = button('filter', progress.done ? '✓ Worked through' : 'Mark as worked through');
    tick.setAttribute('aria-pressed', String(Boolean(progress.done)));
    tick.addEventListener('click', function () {
      tick.disabled = true;
      api
        .put('/api/learn/paths/' + pathId + '/topics/' + topicId, { done: !progress.done })
        .then(function () {
          progressChanged();
          return loadResume(true).then(function () { return loadTopic(pathId, topicId); });
        })
        .catch(function (error) {
          tick.disabled = false;
          if (error.status !== 401) say(box, error.message);
        });
    });
    row.appendChild(tick);

    row.appendChild(el('span', 'close-out__label', 'How solid does it feel?'));

    CONFIDENCE.forEach(function (level) {
      var node = button('filter', level.label);
      node.setAttribute('aria-pressed', String(progress.confidence === level.id));
      node.addEventListener('click', function () {
        // Pressing the one you already hold clears it. None of this is a grade.
        var next = progress.confidence === level.id ? null : level.id;
        api
          .put('/api/learn/paths/' + pathId + '/topics/' + topicId, { confidence: next })
          .then(function () {
            progressChanged();
            return loadTopic(pathId, topicId);
          })
          .catch(function (error) {
            if (error.status !== 401) say(box, error.message);
          });
      });
      row.appendChild(node);
    });

    box.appendChild(row);
    box.appendChild(
      el(
        'p',
        'close-out__aside',
        'Your word, not a score. Aria uses it to decide what to come back to, and ' +
          'nothing else reads it.'
      )
    );

    box.appendChild(buildOffer(data));

    return box;
  }

  /**
   * Doing something with it.
   *
   * A topic is understood twice: once reading it, and once when something you
   * built with it did not work and you found out why. This is the second one,
   * and it is an offer rather than a step — the path is complete without it.
   *
   * The link carries the path and topic and nothing else. What Build opens
   * with is composed on the server from the topic itself.
   */
  function buildOffer(data) {
    var offer = el('div', 'close-out__build');

    offer.appendChild(
      el(
        'p',
        'close-out__build-line',
        'The version of this you remember in a month is the one you had to use.'
      )
    );

    var take = button('btn btn--secondary btn--sm', 'Build something small with it');
    take.addEventListener('click', function () {
      go('#/build/start/learn/' + data.path.id + '/' + data.topic.id);
    });

    offer.appendChild(take);
    return offer;
  }

  function footer(data) {
    var pathId = data.path.id;
    var foot = el('div', 'topic__foot');

    if (data.previous) {
      var back = button('topic__step', '← ' + data.previous.name);
      back.addEventListener('click', function () {
        go('#/learn/' + pathId + '/' + data.previous.topic_id);
      });
      foot.appendChild(back);
    } else {
      foot.appendChild(el('span'));
    }

    if (data.next) {
      var next = button('topic__step topic__step--next', 'Next: ' + data.next.name + ' →');
      next.addEventListener('click', function () {
        go('#/learn/' + pathId + '/' + data.next.topic_id);
      });
      foot.appendChild(next);
    } else {
      var done = button('topic__step topic__step--next', 'Back to the path →');
      done.addEventListener('click', function () { go('#/learn/' + pathId); });
      foot.appendChild(done);
    }

    return foot;
  }

  function loadTopic(pathId, topicId) {
    topicBox.textContent = '';
    topicBox.appendChild(el('p', 'learn__loading', 'Opening…'));
    showPanel(topicBox);

    var at =
      '/api/learn/paths/' + encodeURIComponent(pathId) +
      '/topics/' + encodeURIComponent(topicId);

    // The topic and the practice on it are two reads and one screen, so they
    // go together rather than one after the other.
    return Promise.all([
      api.get(at),
      api.get(at + '/challenges').catch(function () {
        return { challenge: null, attempted: 0, forms: [] };
      })
    ])
      .then(function (both) {
        var data = both[0];
        state.ready = data.ready !== false;
        renderTopic(data, both[1]);
        // Opening a topic moves the bookmark, so Home is out of date.
        state.resumeStale = true;
        window.scrollTo({ top: 0, behavior: 'auto' });
      })
      .catch(function (error) {
        if (error.status === 401) return;
        topicBox.textContent = '';
        topicBox.appendChild(backLink('The path', '#/learn/' + pathId));
        topicBox.appendChild(el('p', 'learn__loading', error.message));
      });
  }

  /* ================================================================== *
   * Routing
   * ================================================================== */

  function route() {
    var parts = window.location.hash.replace(/^#\/?/, '').split('/');

    if (parts[0] === 'home') {
      loadResume(false);
      return;
    }

    if (parts[0] !== 'learn') return;

    if (parts[1] && parts[2]) loadTopic(parts[1], parts[2]);
    else if (parts[1]) loadPath(parts[1]);
    else loadLibrary();
  }

  window.addEventListener('hashchange', route);

  // Home is the landing route, and its card should be there on arrival rather
  // than after a visit to Learn.
  loadResume(true);
  route();
})();
