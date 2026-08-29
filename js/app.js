/* ==========================================================================
   Aria — application shell

   The shell is persistent. Navigating between sections never reloads the
   page and never rebuilds the workspace: every view stays in the DOM and
   only its visibility changes, so scroll positions, typed text and any
   other in-page state survive a round trip through the rail.
   ========================================================================== */

(function () {
  'use strict';

  var app = document.querySelector('[data-app]');
  if (!app) return;

  /* ---- Routes ---------------------------------------------------------
     One entry per view. `title` is what the top bar and the browser tab
     say; the key matches both `data-view` and `data-nav`. */

  var ROUTES = {
    home:     { title: 'Home' },
    chat:     { title: 'Chat' },
    explore:  { title: 'Explore' },
    learn:    { title: 'Learn' },
    build:    { title: 'Build' },
    progress: { title: 'Progress' },
    projects: { title: 'Projects' },
    settings: { title: 'Settings' }
  };

  var DEFAULT_ROUTE = 'home';

  var views = document.querySelectorAll('[data-view]');
  var navLinks = document.querySelectorAll('[data-nav]');
  var topbarTitle = document.querySelector('[data-topbar-title]');

  /* ---- Router ---------------------------------------------------------- */

  function routeFromHash() {
    // "#/explore" -> "explore". Anything unrecognised falls back to Home.
    var name = (window.location.hash || '').replace(/^#\/?/, '').split(/[?/]/)[0];
    return Object.prototype.hasOwnProperty.call(ROUTES, name) ? name : DEFAULT_ROUTE;
  }

  function render(name, options) {
    var opts = options || {};

    views.forEach(function (view) {
      view.classList.toggle('is-active', view.dataset.view === name);
    });

    navLinks.forEach(function (link) {
      if (link.dataset.nav === name) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    var title = ROUTES[name].title;
    if (topbarTitle) topbarTitle.textContent = title;
    document.title = name === DEFAULT_ROUTE ? 'Aria' : title + ' — Aria';

    if (opts.userInitiated) {
      closeRail();
      window.scrollTo({ top: 0, behavior: 'auto' });

      // Send the keyboard and screen reader into the section that just
      // appeared, rather than leaving them back in the rail.
      var active = document.querySelector('[data-view="' + name + '"]');
      if (active) {
        active.focus({ preventScroll: true });
        active.querySelectorAll('[data-autosize]').forEach(grow);
      }
    }
  }

  function syncRoute(options) {
    render(routeFromHash(), options);
  }

  // Normalise a bare URL to an explicit route without adding a history entry.
  if (!window.location.hash) {
    if (history.replaceState) {
      history.replaceState(null, '', '#/' + DEFAULT_ROUTE);
    } else {
      window.location.hash = '#/' + DEFAULT_ROUTE;
    }
  }

  window.addEventListener('hashchange', function () {
    syncRoute({ userInitiated: true });
  });

  syncRoute({ userInitiated: false });

  /* ---- Rail drawer ----------------------------------------------------
     Off-canvas only at narrow widths; on desktop the rail is always there
     and these handlers are harmless no-ops. */

  var railToggle = document.querySelector('[data-rail-toggle]');
  var scrim = document.querySelector('[data-scrim]');

  function setRail(open) {
    app.classList.toggle('is-rail-open', open);
    if (railToggle) railToggle.setAttribute('aria-expanded', String(open));
    if (scrim) scrim.hidden = !open;
  }

  function closeRail() { setRail(false); }

  if (railToggle) {
    railToggle.addEventListener('click', function () {
      setRail(!app.classList.contains('is-rail-open'));
    });
  }

  if (scrim) scrim.addEventListener('click', closeRail);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeRail();
  });

  /* ---- Forms inside the shell -----------------------------------------
     Nothing in the workspace submits anywhere yet. Left alone, a stray
     Enter keypress would reload the page and wipe every view — so forms
     that have nowhere to go are explicitly held in place. */

  document.addEventListener('submit', function (event) {
    if (event.target.closest('[data-inert-form]')) event.preventDefault();
  });

  /* ---- Composer --------------------------------------------------------
     A hidden textarea has no layout, so scrollHeight reads 0. In that case
     the inline height is cleared and the stylesheet's min-height stands
     until the view is actually on screen. */

  var autosize = Array.prototype.slice.call(document.querySelectorAll('[data-autosize]'));

  function grow(field) {
    field.style.height = 'auto';
    var height = field.scrollHeight;
    field.style.height = height ? height + 'px' : '';
  }

  autosize.forEach(function (field) {
    field.addEventListener('input', function () { grow(field); });
    grow(field);
  });

  /* ==================================================================== *
   * Who Aria is talking to
   *
   * The shell is served only to signed-in people, so this is a fetch of
   * detail rather than a permission check — the server already refused
   * anyone who had no business here.
   * ==================================================================== */

  var api = window.Aria.api;

  window.Aria.watchSession();

  var catalogue = null;
  var account = null;
  var profile = null;
  var highlights = [];

  /* ---- Catalogue lookups ---------------------------------------------- */

  var LIST_FOR = {
    experience: 'experience',
    goals: 'goals',
    interests: 'interests',
    learning_preference: 'learningPreference',
    primary_field: 'primaryField'
  };

  function labelOf(field, id) {
    if (!catalogue || !id) return '';

    var list = catalogue[LIST_FOR[field]] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i].label;
    }
    return '';
  }

  function labelsOf(field, ids) {
    return (ids || [])
      .map(function (id) { return labelOf(field, id); })
      .filter(Boolean);
  }

  // Chat draws its opening suggestions from the same profile and the same
  // catalogue. Published here so it is fetched once, not twice.
  window.AriaApp = { labelOf: labelOf, labelsOf: labelsOf };

  function announceProfile() {
    window.dispatchEvent(
      new CustomEvent('aria:profile', { detail: { user: account, profile: profile } })
    );
  }

  /** Joins a list the way a person would say it out loud. */
  function sentenceList(items, limit) {
    var list = items.slice(0, limit || items.length);
    var extra = items.length - list.length;

    var text =
      list.length <= 1
        ? list.join('')
        : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];

    if (extra > 0) text += ', plus ' + extra + ' more';
    return text;
  }

  /* ---- Home ------------------------------------------------------------
     Personalisation here is deterministic: the same profile always produces
     the same sentence. Aria is reading back what she was told, not guessing. */

  function greetingLine() {
    var part = window.Aria.partOfDay();
    var name = window.Aria.firstName(account.name);
    return name ? 'Good ' + part + ', ' + name + '.' : 'Good ' + part + '.';
  }

  function directionSentence() {
    var direction = profile.primary_field;

    if (direction && direction !== 'still-exploring') {
      return 'You’re pointed at ' + labelOf('primary_field', direction) +
             ' right now — the rest of the map stays open anyway.';
    }

    var interests = labelsOf('interests', profile.interests).filter(function (label) {
      return label !== "I'm not sure yet";
    });

    if (interests.length) {
      return sentenceList(interests, 2) + ' caught your eye. Worth finding out ' +
             'what ' + (interests.length === 1 ? 'it is' : 'they are') + ' actually like.';
    }

    return 'You haven’t picked a direction yet, which is the least crowded ' +
           'part of the map and a perfectly good place to stand.';
  }

  function experienceSentence() {
    switch (profile.experience) {
      case 'new':
        return 'Starting from nothing is a real starting point, and a common one.';
      case 'beginner':
        return 'You’ve made a start. We build on that rather than around it.';
      case 'some':
        return 'Some of it clicks already. We’ll go after the parts that don’t.';
      case 'intermediate':
        return 'You can build things. Let’s go after the gaps you already suspect.';
      case 'advanced':
        return 'You know your way around. Tell me what you’re actually after.';
      default:
        return 'Tell me a little about where you’re starting and I’ll pitch things better.';
    }
  }

  var FACTS = [
    { field: 'experience',          term: 'Experience',    empty: 'Not said yet' },
    { field: 'goals',               term: 'Here for',      empty: 'Nothing named yet', many: true },
    { field: 'interests',           term: 'Curious about', empty: 'Nothing marked yet', many: true, limit: 5 },
    { field: 'learning_preference', term: 'Prefers',       empty: 'No preference given' },
    { field: 'primary_field',       term: 'Direction',     empty: 'Still exploring' }
  ];

  /**
   * One thing Aria is carrying over from an earlier conversation.
   *
   * Shown as her own note rather than folded into the greeting. Memory is
   * written about the person — "Is building a shift-swapping app" — and
   * splicing that into a sentence addressed to them produces exactly the
   * grammar you would expect. Presented as a note, the third person is
   * correct, and it is honest about where it came from.
   *
   * One line only. Settings is where the whole of it lives.
   */
  function renderMemoryNote() {
    var note = document.querySelector('[data-memory-note]');
    if (!note) return;

    var body = note.querySelector('[data-memory-note-text]');
    if (!highlights.length || !body) {
      note.hidden = true;
      return;
    }

    body.textContent = highlights[0].content.replace(/\.$/, '') + '.';
    note.hidden = false;
  }

  function renderHome() {
    var line = document.querySelector('[data-greeting]');
    var aside = document.querySelector('[data-greeting-aside]');
    var facts = document.querySelector('[data-profile-facts]');

    if (line) line.textContent = greetingLine();
    if (aside) aside.textContent = directionSentence() + ' ' + experienceSentence();

    renderMemoryNote();

    if (!facts) return;

    facts.textContent = '';

    FACTS.forEach(function (fact) {
      var value = fact.many
        ? sentenceList(labelsOf(fact.field, profile[fact.field]), fact.limit)
        : labelOf(fact.field, profile[fact.field]);

      var dt = document.createElement('dt');
      dt.textContent = fact.term;

      var dd = document.createElement('dd');
      dd.textContent = value || fact.empty;
      if (!value) dd.className = 'is-empty';

      facts.appendChild(dt);
      facts.appendChild(dd);
    });
  }

  function renderAccount() {
    var initials = document.querySelector('[data-initials]');
    var name = document.querySelector('[data-account-name]');
    var email = document.querySelector('[data-account-email]');

    if (initials) {
      initials.textContent = (window.Aria.firstName(account.name)[0] || 'A').toUpperCase();
    }
    if (name) name.textContent = account.name;
    if (email) {
      email.textContent = account.email;
      email.title = account.email;
    }
  }

  /* ---- Settings --------------------------------------------------------
     The same option control onboarding uses, rendered from the same
     catalogue, over a working copy that only reaches the server on Save. */

  var draft = {};
  var settingsForm = document.querySelector('[data-settings-form]');

  /** Options that mean "none of the above" and so clear everything else. */
  var EXCLUSIVE = { interests: ['not-sure'] };

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function optionButton(option) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'option' + (option.hint ? '' : ' option--chip');
    button.dataset.value = option.id;
    button.setAttribute('aria-pressed', 'false');

    var text = document.createElement('span');
    text.className = 'option__text';

    var label = document.createElement('span');
    label.className = 'option__label';
    label.textContent = option.label;
    text.appendChild(label);

    if (option.hint) {
      var hint = document.createElement('span');
      hint.className = 'option__hint';
      hint.textContent = option.hint;
      text.appendChild(hint);
    }

    var tick = document.createElement('span');
    tick.className = 'option__tick';
    tick.setAttribute('aria-hidden', 'true');

    button.appendChild(text);
    button.appendChild(tick);
    return button;
  }

  function renderOptionGroup(container) {
    var list = catalogue[container.dataset.options] || [];
    container.textContent = '';

    if (container.dataset.grouped !== 'true') {
      list.forEach(function (option) {
        container.appendChild(optionButton(option));
      });
      return;
    }

    var order = [];
    var byGroup = {};

    list.forEach(function (option) {
      var group = option.group || 'Other';
      if (!byGroup[group]) {
        byGroup[group] = [];
        order.push(group);
      }
      byGroup[group].push(option);
    });

    order.forEach(function (groupName) {
      var wrapper = document.createElement('div');
      wrapper.className = 'option-group';

      var heading = document.createElement('p');
      heading.className = 'option-group__label';
      heading.textContent = groupName;
      wrapper.appendChild(heading);

      var grid = document.createElement('div');
      grid.className = 'option-grid';
      byGroup[groupName].forEach(function (option) {
        grid.appendChild(optionButton(option));
      });

      wrapper.appendChild(grid);
      container.appendChild(wrapper);
    });
  }

  function syncOptionGroup(container) {
    var field = container.dataset.profileField;
    var value = draft[field];
    var chosen = Array.isArray(value) ? value : value ? [value] : [];

    container.querySelectorAll('.option').forEach(function (button) {
      button.setAttribute(
        'aria-pressed',
        chosen.indexOf(button.dataset.value) === -1 ? 'false' : 'true'
      );
    });
  }

  function settingsGroups() {
    return settingsForm
      ? Array.prototype.slice.call(settingsForm.querySelectorAll('[data-profile-field]'))
      : [];
  }

  function loadDraft() {
    draft = {
      experience: profile.experience || null,
      goals: (profile.goals || []).slice(),
      interests: (profile.interests || []).slice(),
      learning_preference: profile.learning_preference || null,
      primary_field: profile.primary_field || null
    };

    if (!settingsForm) return;

    settingsForm.elements.name.value = account.name;
    settingsForm.elements.email.value = account.email;
    settingsForm.elements.current_password.value = '';
    syncPasswordGate();

    settingsGroups().forEach(syncOptionGroup);
  }

  function toggleOption(container, value) {
    var field = container.dataset.profileField;

    if (container.dataset.select === 'one') {
      draft[field] = draft[field] === value ? null : value;
    } else {
      var chosen = Array.isArray(draft[field]) ? draft[field].slice() : [];
      var exclusive = EXCLUSIVE[container.dataset.options] || [];
      var at = chosen.indexOf(value);

      if (at === -1) {
        chosen = exclusive.indexOf(value) === -1
          ? chosen.filter(function (id) { return exclusive.indexOf(id) === -1; })
          : [];
        chosen.push(value);
      } else {
        chosen.splice(at, 1);
      }

      draft[field] = chosen;
    }

    syncOptionGroup(container);
  }

  function settingsStatus(message) {
    var status = document.querySelector('[data-settings-status]');
    if (!status) return;

    status.textContent = message || '';
    status.classList.toggle('is-visible', Boolean(message));
  }

  function settingsSay(message) {
    var box = document.querySelector('[data-settings-notice]');
    var text = document.querySelector('[data-settings-notice-text]');
    if (!box || !text) return;

    text.textContent = message || '';
    box.hidden = !message;
  }

  var ACCOUNT_FIELDS = ['name', 'email', 'current_password'];

  function fieldError(name, message) {
    if (!settingsForm) return;

    var field = settingsForm.querySelector('[data-field="' + name + '"]');
    if (!field) return;

    var slot = field.querySelector('[data-error]');
    var input = field.querySelector('.field__input');

    field.classList.toggle('field--invalid', Boolean(message));
    if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (slot) slot.textContent = message || '';
  }

  function clearFieldErrors() {
    ACCOUNT_FIELDS.forEach(function (name) { fieldError(name, ''); });
  }

  /**
   * The password field only exists while the address is actually different.
   * Reverting the address puts it away again, and empties it.
   */
  function syncPasswordGate() {
    if (!settingsForm) return;

    var gate = settingsForm.querySelector('[data-password-gate]');
    if (!gate) return;

    var changed = settingsForm.elements.email.value.trim().toLowerCase() !== account.email;

    gate.hidden = !changed;
    if (!changed) {
      settingsForm.elements.current_password.value = '';
      fieldError('current_password', '');
    }
  }

  if (settingsForm) {
    settingsForm.addEventListener('click', function (event) {
      var button = event.target.closest('.option');
      if (!button) return;

      var container = button.closest('[data-profile-field]');
      if (container) toggleOption(container, button.dataset.value);
    });

    settingsForm.addEventListener('input', function (event) {
      if (event.target === settingsForm.elements.email) syncPasswordGate();
    });

    settingsForm.addEventListener('submit', function (event) {
      event.preventDefault();

      var submit = settingsForm.querySelector('button[type="submit"]');
      var name = settingsForm.elements.name.value.trim();
      var email = settingsForm.elements.email.value.trim().toLowerCase();
      var password = settingsForm.elements.current_password.value;

      clearFieldErrors();
      settingsSay('');

      // Answered here first so nobody waits on a round trip for a typo; the
      // server checks all of it again regardless.
      var firstBad = null;

      if (name.length < 2) {
        fieldError('name', 'Aria needs something to call you.');
        firstBad = firstBad || settingsForm.elements.name;
      }

      if (!EMAIL.test(email)) {
        fieldError('email', 'That address is missing a piece.');
        firstBad = firstBad || settingsForm.elements.email;
      } else if (email !== account.email && !password) {
        fieldError('current_password', 'Confirm your password to change your address.');
        firstBad = firstBad || settingsForm.elements.current_password;
      }

      if (firstBad) {
        firstBad.focus();
        return;
      }

      var accountPatch = { name: name };
      if (email !== account.email) {
        accountPatch.email = email;
        accountPatch.current_password = password;
      }

      submit.disabled = true;
      settingsStatus('Saving…');

      // The account call goes first and alone: if the password is wrong, the
      // profile is left untouched rather than half-saved.
      api
        .patch('/api/account', accountPatch)
        .then(function () {
          return api.patch('/api/profile', draft);
        })
        .then(function (latest) {
          account = latest.user;
          profile = latest.profile;
          highlights = latest.highlights || [];

          renderAccount();
          renderHome();
          announceProfile();
          loadDraft();

          settingsStatus('Saved');
          setTimeout(function () { settingsStatus(''); }, 2400);
        })
        .catch(function (error) {
          settingsStatus('');

          var placed = false;
          ACCOUNT_FIELDS.forEach(function (field) {
            var message = error.errors && error.errors[field];
            if (!message) return;
            fieldError(field, message);
            if (!placed) {
              settingsForm.elements[field].focus();
              placed = true;
            }
          });

          if (!placed) settingsSay(error.message);
        })
        .then(function () {
          submit.disabled = false;
        });
    });
  }

  /* ---- Sign out --------------------------------------------------------- */

  document.addEventListener('click', function (event) {
    if (!event.target.closest('[data-signout]')) return;
    window.Aria.signOut().catch(function () {
      // Even if the request fails, the session is no use to anyone here.
      window.location.href = '/';
    });
  });

  /* ---- Start ------------------------------------------------------------ */

  Promise.all([api.get('/api/options'), api.get('/api/profile')])
    .then(function (results) {
      catalogue = results[0];
      account = results[1].user;
      profile = results[1].profile || {};
      highlights = results[1].highlights || [];

      renderAccount();
      renderHome();
      announceProfile();

      settingsGroups().forEach(renderOptionGroup);
      loadDraft();
    })
    .catch(function (error) {
      // A 401 has already sent the person to sign in; anything else is worth
      // saying out loud.
      if (error.status !== 401) settingsSay(error.message);
    });
})();
