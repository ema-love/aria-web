/* ==========================================================================
   Aria — Progress

   Everything here is a reading of work that happened. There is no score, no
   level and no percentage, and the three kinds of claim the page makes are
   kept visibly apart:

     what you said     — confidence typed in by the person
     what you showed   — how attempts at practice were marked
     what Aria noticed — readings from conversation, held lightly

   Averaging those together would produce a number with no meaning, so they
   sit in three separate columns with three separate headings that say where
   each came from.

   Reloads on every visit, because it is a picture of a moment and the moment
   moves whenever anything else in the app is used.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-progress]');
  if (!root) return;

  var api = window.Aria.api;

  var loading = root.querySelector('[data-progress-loading]');
  var emptyState = root.querySelector('[data-progress-empty]');
  var body = root.querySelector('[data-progress-body]');

  var VERDICT_WORDS = {
    right: 'landed',
    close: 'came close',
    off: 'went the other way',
    walked: 'walked through'
  };

  var CONFIDENCE_WORDS = {
    shaky: 'Still shaky',
    'getting-there': 'Getting there',
    solid: 'Solid'
  };

  var MEMORY_WORDS = {
    skill: 'Skill',
    struggle: 'Sticking point',
    milestone: 'Got through',
    interest: 'Keeps coming back to'
  };

  var HELD = {
    high: 'said plainly',
    medium: 'strongly implied',
    low: 'a reading that may be wrong'
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function link(className, text, href) {
    var node = el('a', className, text);
    node.href = href;
    return node;
  }

  function section(title, note) {
    var wrap = el('section', 'prog__block');
    wrap.appendChild(el('p', 'section-label', title));
    if (note) wrap.appendChild(el('p', 'prog__note', note));
    return wrap;
  }

  /** Joins a count and its noun without the "1 items" problem. */
  function count(n, one, many) {
    return n + ' ' + (n === 1 ? one : many);
  }

  /* ------------------------------------------------------------------ *
   * What has happened, in numbers that are counts of real things
   * ------------------------------------------------------------------ */

  var FACTS = [
    { key: 'paths_started', one: 'path started', many: 'paths started' },
    { key: 'topics_done', one: 'topic worked through', many: 'topics worked through' },
    { key: 'challenges_attempted', one: 'challenge attempted', many: 'challenges attempted' },
    { key: 'fields_marked', one: 'field you took a view on', many: 'fields you took a view on' },
    { key: 'conversations', one: 'conversation', many: 'conversations' }
  ];

  function facts(standing) {
    var grid = el('div', 'facts');

    FACTS.forEach(function (fact) {
      var value = standing[fact.key] || 0;
      if (!value) return;

      var tile = el('div', 'fact');
      tile.appendChild(el('span', 'fact__number', String(value)));
      tile.appendChild(el('span', 'fact__label', value === 1 ? fact.one : fact.many));
      grid.appendChild(tile);
    });

    return grid;
  }

  /* ------------------------------------------------------------------ *
   * Paths
   * ------------------------------------------------------------------ */

  function meter(done, total) {
    var bar = el('span', 'meter');
    var fill = el('span', 'meter__fill' + (total && done >= total ? ' meter__fill--done' : ''));
    fill.style.width = (total ? Math.round((done / total) * 100) : 0) + '%';
    bar.appendChild(fill);
    return bar;
  }

  function pathRows(paths) {
    var list = el('div', 'prog__paths');

    paths.forEach(function (row) {
      var card = link('prog__path', null, '#/learn/' + row.path.id);

      var head = el('div', 'prog__path-head');
      head.appendChild(el('span', 'prog__path-name', row.path.name));
      head.appendChild(
        el(
          'span',
          'prog__path-count',
          row.progress.planned_done + ' of ' + row.progress.planned_total
        )
      );
      card.appendChild(head);

      card.appendChild(meter(row.progress.planned_done, row.progress.planned_total));

      if (row.progress.finished) {
        card.appendChild(el('span', 'prog__path-where', 'Finished'));
      } else if (row.progress.next) {
        card.appendChild(el('span', 'prog__path-where', 'Next: ' + row.progress.next.name));
      }

      list.appendChild(card);
    });

    return list;
  }

  /* ------------------------------------------------------------------ *
   * Practice
   * ------------------------------------------------------------------ */

  /**
   * How practice has gone, said as what happened.
   *
   * "Four landed, two came close, one you asked to be walked through" is a
   * description of seven events. A percentage would be a claim about somebody
   * made out of seven events, which is a different and much weaker thing.
   */
  function practice(data) {
    var wrap = el('div');

    var tally = el('div', 'tally');
    ['right', 'close', 'off', 'walked'].forEach(function (verdict) {
      var n = data.tally[verdict] || 0;
      if (!n) return;

      var pill = el('span', 'tally__item tally__item--' + verdict);
      pill.appendChild(el('span', 'tally__n', String(n)));
      pill.appendChild(el('span', null, VERDICT_WORDS[verdict]));
      tally.appendChild(pill);
    });
    wrap.appendChild(tally);

    if (data.forms.length) {
      var forms = el('ul', 'prog__forms');
      data.forms.forEach(function (form) {
        var item = el('li', null);
        item.appendChild(el('span', 'prog__form-name', form.label));
        item.appendChild(
          el(
            'span',
            'prog__form-count',
            count(form.attempted, 'attempt', 'attempts') +
              (form.landed ? ', ' + form.landed + ' landed' : '')
          )
        );
        forms.appendChild(item);
      });
      wrap.appendChild(forms);
    }

    if (data.unfinished) {
      wrap.appendChild(
        el(
          'p',
          'prog__note',
          count(data.unfinished, 'challenge is', 'challenges are') +
            ' still open — they are waiting on the topic you left them on.'
        )
      );
    }

    return wrap;
  }

  /* ------------------------------------------------------------------ *
   * The three kinds of claim
   * ------------------------------------------------------------------ */

  function column(title, note, rows) {
    var box = el('div', 'claim');
    box.appendChild(el('p', 'claim__title', title));
    box.appendChild(el('p', 'claim__note', note));

    if (!rows.length) {
      box.appendChild(el('p', 'claim__empty', 'Nothing here yet.'));
      return box;
    }

    var list = el('div', 'claim__list');
    rows.forEach(function (row) { list.appendChild(row); });
    box.appendChild(list);
    return box;
  }

  function evidence(data) {
    var grid = el('div', 'claims');

    grid.appendChild(
      column(
        'What you said',
        'Your own word on how solidly a topic landed. Yours to change at any time.',
        data.said.slice(0, 8).map(function (row) {
          var item = link('claim__row', null, row.href);
          item.appendChild(el('span', 'claim__what', row.topic));
          item.appendChild(
            el('span', 'claim__tag claim__tag--' + row.confidence, CONFIDENCE_WORDS[row.confidence])
          );
          return item;
        })
      )
    );

    grid.appendChild(
      column(
        'What you showed',
        'How practice on a topic was actually marked. Evidence of the attempts, not a measure of you.',
        data.showed.slice(0, 8).map(function (row) {
          var item = link('claim__row', null, row.href);
          item.appendChild(el('span', 'claim__what', row.topic));
          item.appendChild(
            el(
              'span',
              'claim__tag',
              row.landed
                ? row.landed + ' of ' + row.attempts + ' landed'
                : count(row.attempts, 'attempt', 'attempts')
            )
          );
          return item;
        })
      )
    );

    grid.appendChild(
      column(
        'What Aria noticed',
        'Picked up in conversation, and held as lightly as it was formed. Correct any of it in Settings.',
        data.noticed.slice(0, 8).map(function (row) {
          var item = el('div', 'claim__row');
          var text = el('span', 'claim__what', row.content);
          item.appendChild(text);
          item.appendChild(
            el('span', 'claim__tag claim__tag--held', MEMORY_WORDS[row.type] || row.type)
          );
          item.title = HELD[row.confidence] || '';
          return item;
        })
      )
    );

    return grid;
  }

  /* ------------------------------------------------------------------ *
   * Milestones and activity
   * ------------------------------------------------------------------ */

  function milestones(list) {
    var wrap = el('ol', 'stones');

    list.forEach(function (stone) {
      var item = el('li', 'stone');
      item.appendChild(el('span', 'stone__when', window.Aria.dateOf(stone.at)));

      var text = el('span', 'stone__body');
      text.appendChild(el('span', 'stone__title', stone.title));
      if (stone.detail) text.appendChild(el('span', 'stone__detail', stone.detail));
      item.appendChild(text);

      wrap.appendChild(item);
    });

    return wrap;
  }

  function activity(events) {
    var wrap = el('div', 'timeline');

    events.forEach(function (event) {
      var row = link('event event--' + event.kind, null, event.href);
      if (event.tone) row.classList.add('event--' + event.tone);

      row.appendChild(el('span', 'event__dot'));

      var text = el('span', 'event__body');

      var line = el('span', 'event__text');
      line.appendChild(el('span', 'event__action', event.action + ' '));
      line.appendChild(el('span', 'event__subject', event.subject));
      if (event.note) line.appendChild(el('span', 'event__action', ' — ' + event.note));
      text.appendChild(line);

      var meta = [event.where, window.Aria.when(event.at)].filter(Boolean).join(' · ');
      if (meta) text.appendChild(el('span', 'event__meta', meta));

      row.appendChild(text);
      wrap.appendChild(row);
    });

    return wrap;
  }

  /* ------------------------------------------------------------------ *
   * The page
   * ------------------------------------------------------------------ */

  function render(data) {
    body.textContent = '';

    if (!data.anything) {
      emptyState.hidden = false;
      body.hidden = true;
      return;
    }

    emptyState.hidden = true;
    body.hidden = false;

    body.appendChild(facts(data.standing));

    // Said once, plainly, and never as a thing to protect. Nobody is told they
    // are about to lose a streak, because that is a mechanic rather than an
    // observation.
    if (data.streak) {
      body.appendChild(
        el(
          'p',
          'streak',
          data.streak.current >= 3
            ? 'You have been at this ' + data.streak.current + ' days running.'
            : 'Your longest run so far is ' + data.streak.best + ' days.'
        )
      );
    }

    if (data.paths.length) {
      var pathBlock = section('Learning paths');
      pathBlock.appendChild(pathRows(data.paths));
      body.appendChild(pathBlock);
    }

    if (data.practice.attempted || data.practice.unfinished) {
      var practiceBlock = section('Practice');
      practiceBlock.appendChild(practice(data.practice));
      body.appendChild(practiceBlock);
    }

    var claims = section(
      'Where you stand',
      'Three different kinds of evidence, kept apart on purpose. They are not the same claim and they do not average.'
    );
    claims.appendChild(evidence(data.evidence));
    body.appendChild(claims);

    if (data.milestones.length) {
      var stones = section('Firsts');
      stones.appendChild(milestones(data.milestones));
      body.appendChild(stones);
    }

    if (data.activity.length) {
      var recent = section('Recently');
      recent.appendChild(activity(data.activity));
      body.appendChild(recent);
    }
  }

  var loaded = false;

  function load() {
    loading.hidden = false;

    return api
      .get('/api/progress')
      .then(function (data) {
        loaded = true;
        loading.hidden = true;
        render(data);
      })
      .catch(function (error) {
        loading.hidden = true;
        if (error.status === 401) return;
        body.hidden = false;
        emptyState.hidden = true;
        body.textContent = '';
        body.appendChild(el('p', 'learn__loading', error.message));
      });
  }

  /* Reloaded on every visit rather than cached: this page is a picture of a
     moment, and finishing a topic in Learn changes the moment. */
  function route() {
    var name = (window.location.hash || '').replace(/^#\/?/, '').split(/[?/]/)[0];
    if (name !== 'progress') return;
    load();
  }

  window.addEventListener('hashchange', route);
  route();

  // Nothing outside reads this, but a page that has never loaded and a page
  // that loaded and found nothing are different states, and the flag keeps
  // them apart if that ever matters.
  window.AriaProgress = { reload: load, get loaded() { return loaded; } };
})();
