/* ==========================================================================
   Aria — Explore

   The map of technology, and one field seen close up. Two views in one
   section, addressed by hash: #/explore is the map, #/explore/backend is a
   field. That keeps the back button meaningful without a second page.

   Loads on the first visit, and reloads its personal parts afterwards —
   stances and visits change while you are inside it.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-explore]');
  if (!root) return;

  var api = window.Aria.api;

  var mapBox = root.querySelector('[data-explore-map]');
  var detailBox = root.querySelector('[data-field-detail]');
  var searchForm = root.querySelector('[data-explore-search]');
  var searchInput = root.querySelector('#explore-q');
  var clearButton = root.querySelector('[data-explore-clear]');
  var filterBox = root.querySelector('[data-explore-filters]');
  var countLine = root.querySelector('[data-explore-count]');
  var grid = root.querySelector('[data-field-grid]');
  var noneState = root.querySelector('[data-explore-none]');

  var STANCE_LABELS = {
    interested: 'Interested',
    exploring: 'Exploring',
    'not-for-me': 'Not for me'
  };

  var state = {
    loaded: false,
    fields: [],
    categories: [],
    filter: null,
    query: '',
    results: null   // null when not searching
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

  /* ------------------------------------------------------------------ *
   * The map
   * ------------------------------------------------------------------ */

  function fieldCard(field) {
    var card = el('button', 'field-card');
    card.type = 'button';
    card.dataset.field = field.id;
    if (field.stance === 'not-for-me') card.classList.add('field-card--not-for-me');

    card.appendChild(el('span', 'field-card__category', field.category));
    card.appendChild(el('span', 'field-card__name', field.name));
    card.appendChild(el('span', 'field-card__tagline', field.tagline));

    if (field.stance) {
      card.appendChild(
        el('span', 'field-card__stance field-card__stance--' + field.stance,
           STANCE_LABELS[field.stance])
      );
    }

    card.addEventListener('click', function () { go('#/explore/' + field.id); });
    return card;
  }

  function renderGrid() {
    var showing = state.results !== null
      ? state.results
      : state.filter
        ? state.fields.filter(function (f) { return f.category === state.filter; })
        : state.fields;

    grid.textContent = '';
    showing.forEach(function (field) { grid.appendChild(fieldCard(field)); });

    noneState.hidden = showing.length > 0;
    grid.hidden = showing.length === 0;

    if (countLine) {
      countLine.textContent = state.results !== null
        ? showing.length === 1
          ? 'One field matches “' + state.query + '”.'
          : showing.length + ' fields match “' + state.query + '”.'
        : showing.length + ' fields' + (state.filter ? ' in ' + state.filter : ' across eight areas');
    }
  }

  function renderFilters() {
    filterBox.textContent = '';

    var all = el('button', 'filter', 'Everything');
    all.type = 'button';
    all.setAttribute('aria-pressed', String(state.filter === null));
    all.addEventListener('click', function () {
      state.filter = null;
      renderFilters();
      renderGrid();
    });
    filterBox.appendChild(all);

    state.categories.forEach(function (name) {
      var button = el('button', 'filter', name);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(state.filter === name));
      button.addEventListener('click', function () {
        state.filter = state.filter === name ? null : name;
        renderFilters();
        renderGrid();
      });
      filterBox.appendChild(button);
    });
  }

  function renderSuggestions(suggestions) {
    var block = root.querySelector('[data-explore-suggestions]');
    var list = root.querySelector('[data-suggestion-list]');

    list.textContent = '';
    block.hidden = !suggestions.length;

    suggestions.forEach(function (item) {
      var card = el('button', 'suggestion');
      card.type = 'button';
      card.appendChild(el('span', 'suggestion__name', item.field.name));
      // The reason is the whole point: a suggestion Aria cannot justify is
      // a guess, and this is the kind of thing people act on.
      card.appendChild(el('span', 'suggestion__reason', item.reason));
      card.addEventListener('click', function () { go('#/explore/' + item.field.id); });
      list.appendChild(card);
    });
  }

  function chip(field) {
    var button = el('button', 'chip', field.name);
    button.type = 'button';
    button.addEventListener('click', function () { go('#/explore/' + field.id); });
    return button;
  }

  function renderRecent(recent) {
    var block = root.querySelector('[data-explore-recent]');
    var list = root.querySelector('[data-recent-list]');

    list.textContent = '';
    block.hidden = !recent.length;
    recent.forEach(function (field) { list.appendChild(chip(field)); });
  }

  function renderSaved(saved) {
    var block = root.querySelector('[data-explore-saved]');
    var list = root.querySelector('[data-saved-list]');

    list.textContent = '';
    var any = false;

    ['interested', 'exploring', 'not-for-me'].forEach(function (stance) {
      var group = saved[stance] || [];
      if (!group.length) return;
      any = true;

      var wrap = el('div', 'saved-group');
      wrap.appendChild(el('p', 'saved-group__label', STANCE_LABELS[stance]));

      var row = el('div', 'chip-row');
      group.forEach(function (field) { row.appendChild(chip(field)); });
      wrap.appendChild(row);
      list.appendChild(wrap);
    });

    block.hidden = !any;
  }

  /* ------------------------------------------------------------------ *
   * One field
   * ------------------------------------------------------------------ */

  function section(title, node) {
    var wrap = el('section', 'field__section');
    wrap.appendChild(el('h3', 'field__section-title', title));
    wrap.appendChild(node);
    return wrap;
  }

  function bulletList(items) {
    var list = el('ul', 'field__list');
    items.forEach(function (item) { list.appendChild(el('li', null, item)); });
    return list;
  }

  function tagList(items) {
    var row = el('div', 'field__tags');
    items.forEach(function (item) { row.appendChild(el('span', 'field__tag', item)); });
    return row;
  }

  function stanceControls(field) {
    var row = el('div', 'field__stances');
    row.appendChild(el('span', 'field__stances-label', 'Where do you stand?'));

    ['interested', 'exploring', 'not-for-me'].forEach(function (stance) {
      var button = el('button', 'filter', STANCE_LABELS[stance]);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(field.stance === stance));

      button.addEventListener('click', function () {
        // Pressing the stance you already hold clears it. Nothing here is
        // a commitment.
        var next = field.stance === stance ? null : stance;

        api
          .put('/api/fields/' + field.id + '/stance', { stance: next })
          .then(function () {
            field.stance = next;
            Array.prototype.forEach.call(row.querySelectorAll('.filter'), function (other, index) {
              var name = ['interested', 'exploring', 'not-for-me'][index];
              other.setAttribute('aria-pressed', String(next === name));
            });
            // The map behind this page is now out of date.
            state.loaded = false;
          })
          .catch(function (error) {
            if (error.status !== 401) console.warn(error.message);
          });
      });

      row.appendChild(button);
    });

    return row;
  }

  function renderField(data) {
    var field = data.field;

    detailBox.textContent = '';

    var back = el('button', 'field__back');
    back.type = 'button';
    back.appendChild(el('span', null, '←'));
    back.appendChild(el('span', null, 'All fields'));
    back.addEventListener('click', function () { go('#/explore'); });
    detailBox.appendChild(back);

    var head = el('div', 'field__head');
    head.appendChild(el('p', 'eyebrow eyebrow--muted', field.category));
    head.appendChild(el('h2', 'field__name', field.name));
    head.appendChild(el('p', 'field__tagline', field.tagline));
    head.appendChild(el('p', 'field__what', field.what));

    var actions = el('div', 'field__actions');

    var ask = el('button', 'btn btn--primary', 'Ask Aria about this');
    ask.type = 'button';
    ask.addEventListener('click', function () {
      // The field carries into the conversation, so she is not asked cold.
      var question =
        'I have been reading about ' + field.name + '. ' +
        'What does someone in it actually do all day, and would it suit me?';

      if (window.AriaChat && window.AriaChat.ask) window.AriaChat.ask(question);
      else go('#/chat');
    });
    actions.appendChild(ask);

    // Reading about a field tells you what it sounds like. An afternoon of
    // doing a small piece of it tells you what it feels like, which is the
    // question Explore is actually for.
    var tryIt = el('button', 'btn btn--secondary', 'Try it with a small project');
    tryIt.type = 'button';
    tryIt.addEventListener('click', function () {
      go('#/build/start/explore/' + field.id);
    });
    actions.appendChild(tryIt);

    head.appendChild(actions);
    head.appendChild(stanceControls(field));
    detailBox.appendChild(head);

    if (field.day && field.day.length) {
      detailBox.appendChild(section('A normal day', bulletList(field.day)));
    }

    var columns = el('div', 'field__columns');
    if (field.roles && field.roles.length) {
      var roles = el('div');
      roles.appendChild(el('p', 'saved-group__label', 'Roles it is called'));
      roles.appendChild(tagList(field.roles));
      columns.appendChild(roles);
    }
    if (field.tools && field.tools.length) {
      var tools = el('div');
      tools.appendChild(el('p', 'saved-group__label', 'Tools'));
      tools.appendChild(tagList(field.tools));
      columns.appendChild(tools);
    }
    if (field.languages && field.languages.length) {
      var langs = el('div');
      langs.appendChild(el('p', 'saved-group__label', 'Languages'));
      langs.appendChild(tagList(field.languages));
      columns.appendChild(langs);
    }
    if (columns.children.length) {
      detailBox.appendChild(section('What it is made of', columns));
    }

    if (field.skills && field.skills.length) {
      detailBox.appendChild(section('What is actually worth learning', bulletList(field.skills)));
    }

    if (field.misconceptions && field.misconceptions.length) {
      var myths = el('div', 'field__cards');
      field.misconceptions.forEach(function (item) {
        var card = el('div', 'field__myth');
        card.appendChild(el('p', 'field__myth-claim', item.myth));
        card.appendChild(el('p', 'field__myth-truth', item.truth));
        myths.appendChild(card);
      });
      detailBox.appendChild(section('What people get wrong about it', myths));
    }

    if (field.starters && field.starters.length) {
      var starters = el('div', 'field__cards');
      field.starters.forEach(function (item) {
        var card = el('div', 'field__card');
        card.appendChild(el('p', 'field__card-title', item.title));
        card.appendChild(el('p', 'field__card-body', item.body));
        starters.appendChild(card);
      });
      detailBox.appendChild(section('Where people start', starters));
    }

    if (field.taste) {
      var taste = el('div', 'field__taste');
      taste.appendChild(el('p', 'field__taste-title', field.taste.title));
      taste.appendChild(el('p', 'field__taste-body', field.taste.body));

      var steps = el('ol', 'field__taste-steps');
      (field.taste.steps || []).forEach(function (step) {
        steps.appendChild(el('li', null, step));
      });
      taste.appendChild(steps);
      detailBox.appendChild(section('Try a little of it', taste));
    }

    if (field.directions && field.directions.length) {
      detailBox.appendChild(section('Where it can lead', bulletList(field.directions)));
    }

    // Explore answers what is out there. Where a path leads into this field,
    // the answer to "so how do I get good at it" belongs here rather than
    // behind a search in another section.
    if (data.learn && data.learn.length) {
      var learn = el('div', 'field__cards');

      data.learn.forEach(function (path) {
        var card = el('button', 'field__card');
        card.type = 'button';
        card.style.textAlign = 'left';
        card.appendChild(el('p', 'field__card-title', path.name));
        card.appendChild(el('p', 'field__card-body', path.tagline));
        card.appendChild(
          el('p', 'field__card-body', path.modules + ' modules · ' + path.topics + ' topics')
        );
        card.addEventListener('click', function () {
          window.location.hash = '#/learn/' + path.id;
        });
        learn.appendChild(card);
      });

      detailBox.appendChild(section('Where you would start learning it', learn));
    }

    if (data.related && data.related.length) {
      var row = el('div', 'chip-row');
      data.related.forEach(function (near) { row.appendChild(chip(near)); });
      detailBox.appendChild(section('What it sits next to', row));
    }
  }

  /* ------------------------------------------------------------------ *
   * Loading and routing
   * ------------------------------------------------------------------ */

  function showMap() {
    detailBox.hidden = true;
    detailBox.textContent = '';
    mapBox.hidden = false;
  }

  function showDetail() {
    mapBox.hidden = true;
    detailBox.hidden = false;
  }

  function loadMap() {
    if (state.loaded) {
      showMap();
      return Promise.resolve();
    }

    return api
      .get('/api/explore')
      .then(function (data) {
        state.loaded = true;
        state.fields = data.fields || [];
        state.categories = data.categories || [];

        renderFilters();
        renderGrid();
        renderSuggestions(data.suggestions || []);
        renderRecent(data.recent || []);
        renderSaved(data.saved || {});
        showMap();
      })
      .catch(function (error) {
        if (error.status !== 401) {
          grid.textContent = '';
          grid.appendChild(el('p', 'explore__loading', error.message));
          showMap();
        }
      });
  }

  function loadField(id) {
    detailBox.textContent = '';
    detailBox.appendChild(el('p', 'explore__loading', 'Opening…'));
    showDetail();

    return api
      .get('/api/fields/' + encodeURIComponent(id))
      .then(function (data) {
        renderField(data);
        // Reading a field counts as a visit, so the map's suggestions have
        // moved on since it was last built.
        state.loaded = false;
        root.scrollIntoView({ block: 'start' });
        window.scrollTo({ top: 0, behavior: 'auto' });
      })
      .catch(function (error) {
        if (error.status === 401) return;
        detailBox.textContent = '';
        detailBox.appendChild(el('p', 'explore__loading', error.message));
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
      .get('/api/explore/search?q=' + encodeURIComponent(query))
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

  /* ---- Routing ---------------------------------------------------------- */

  function route() {
    var parts = window.location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] !== 'explore') return;

    if (parts[1]) loadField(parts[1]);
    else loadMap();
  }

  window.addEventListener('hashchange', route);
  route();
})();
