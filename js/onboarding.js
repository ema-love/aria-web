/* ==========================================================================
   Aria — onboarding

   Five questions, one to a screen. Every answer is saved the moment it is
   given, along with how far through the person got, so closing the tab and
   coming back tomorrow picks up exactly where they stopped.

   Nothing here is compulsory. "Not sure yet" is a real answer to most of it,
   and Aria would rather have an honest gap than a guess.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-onboarding]');
  if (!root) return;

  var api = window.Aria.api;

  window.Aria.watchSession();

  var steps = Array.prototype.slice.call(root.querySelectorAll('.step'));
  var TOTAL = steps.length;

  var progress = root.querySelector('[data-progress]');
  var progressText = root.querySelector('[data-progress-text]');
  var savedFlag = root.querySelector('[data-saved]');
  var notice = root.querySelector('[data-notice]');
  var noticeText = root.querySelector('[data-notice-text]');
  var backButton = root.querySelector('[data-back]');
  var nextButton = root.querySelector('[data-next]');
  var signOutButton = root.querySelector('[data-signout]');

  /** Options that mean "none of the above" and so clear everything else. */
  var EXCLUSIVE = { interests: ['not-sure'] };

  var catalogue = null;
  var answers = {};
  var current = 1;

  /* ------------------------------------------------------------------ *
   * Saving
   * ------------------------------------------------------------------ */

  var pending = {};
  var saveTimer = null;
  var savedTimer = null;

  function showSaved() {
    if (!savedFlag) return;

    savedFlag.textContent = 'Saved';
    savedFlag.classList.add('is-visible');

    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () {
      savedFlag.classList.remove('is-visible');
    }, 1600);
  }

  function say(message) {
    if (!notice || !noticeText) return;
    noticeText.textContent = message || '';
    notice.hidden = !message;
  }

  /** Sends whatever has changed. Returns a promise so Continue can wait on it. */
  function flush() {
    clearTimeout(saveTimer);

    var patch = pending;
    pending = {};

    if (!Object.keys(patch).length) return Promise.resolve();

    return api.patch('/api/profile', patch).then(
      function () {
        say('');
        showSaved();
      },
      function (error) {
        // Put the change back so the next attempt still carries it.
        Object.keys(patch).forEach(function (key) {
          if (!(key in pending)) pending[key] = patch[key];
        });
        say(error.message);
        throw error;
      }
    );
  }

  function queue(field, value) {
    pending[field] = value;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      flush().catch(function () {});
    }, 400);
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */

  function optionButton(option, multiple) {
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

    if (multiple) button.dataset.multiple = 'true';

    return button;
  }

  function renderStep(step) {
    var container = step.querySelector('[data-options]');
    var list = catalogue[container.dataset.options] || [];
    var multiple = step.dataset.select === 'many';

    container.textContent = '';

    if (step.dataset.grouped === 'true') {
      var order = [];
      var byGroup = {};

      list.forEach(function (option) {
        var name = option.group || 'Other';
        if (!byGroup[name]) {
          byGroup[name] = [];
          order.push(name);
        }
        byGroup[name].push(option);
      });

      order.forEach(function (name) {
        var group = document.createElement('div');
        group.className = 'option-group';

        var heading = document.createElement('p');
        heading.className = 'option-group__label';
        heading.textContent = name;
        group.appendChild(heading);

        var grid = document.createElement('div');
        grid.className = 'option-grid';
        byGroup[name].forEach(function (option) {
          grid.appendChild(optionButton(option, multiple));
        });

        group.appendChild(grid);
        container.appendChild(group);
      });
      return;
    }

    list.forEach(function (option) {
      container.appendChild(optionButton(option, multiple));
    });
  }

  /** Reflects `answers` onto the buttons of one step. */
  function syncStep(step) {
    var field = step.dataset.field;
    var value = answers[field];
    var chosen = Array.isArray(value) ? value : value ? [value] : [];

    step.querySelectorAll('.option').forEach(function (button) {
      button.setAttribute(
        'aria-pressed',
        chosen.indexOf(button.dataset.value) === -1 ? 'false' : 'true'
      );
    });
  }

  function hintFor(step) {
    var field = step.dataset.field;
    var value = answers[field];
    var count = Array.isArray(value) ? value.length : value ? 1 : 0;

    if (count) return count === 1 ? '1 chosen' : count + ' chosen';
    return 'Skip this one if nothing fits.';
  }

  function showStep(number, options) {
    current = Math.min(Math.max(number, 1), TOTAL);

    steps.forEach(function (step) {
      step.classList.toggle('is-active', Number(step.dataset.step) === current);
    });

    var active = steps[current - 1];
    syncStep(active);

    if (progress) {
      progress.style.setProperty('--progress', (current / TOTAL) * 100 + '%');
    }
    if (progressText) {
      progressText.textContent = 'Step ' + current + ' of ' + TOTAL;
    }

    if (backButton) backButton.hidden = current === 1;
    if (nextButton) nextButton.textContent = current === TOTAL ? 'Finish' : 'Continue';

    var hint = root.querySelector('[data-hint]');
    if (hint) hint.textContent = hintFor(active);

    if (options && options.focus) {
      active.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  /* ------------------------------------------------------------------ *
   * Answering
   * ------------------------------------------------------------------ */

  function toggle(step, value) {
    var field = step.dataset.field;
    var key = step.querySelector('[data-options]').dataset.options;

    if (step.dataset.select === 'one') {
      // Choosing the same answer twice clears it — nothing is compulsory.
      answers[field] = answers[field] === value ? null : value;
    } else {
      var chosen = Array.isArray(answers[field]) ? answers[field].slice() : [];
      var exclusive = EXCLUSIVE[key] || [];
      var at = chosen.indexOf(value);

      if (at === -1) {
        chosen = exclusive.indexOf(value) === -1
          ? chosen.filter(function (id) { return exclusive.indexOf(id) === -1; })
          : [];
        chosen.push(value);
      } else {
        chosen.splice(at, 1);
      }

      answers[field] = chosen;
    }

    syncStep(step);

    var hint = root.querySelector('[data-hint]');
    if (hint) hint.textContent = hintFor(step);

    queue(field, answers[field]);
  }

  root.addEventListener('click', function (event) {
    var button = event.target.closest('.option');
    if (!button) return;

    var step = button.closest('.step');
    if (step) toggle(step, button.dataset.value);
  });

  if (backButton) {
    backButton.addEventListener('click', function () {
      showStep(current - 1, { focus: true });
      queue('onboarding_step', current - 1);
    });
  }

  if (nextButton) {
    nextButton.addEventListener('click', function () {
      if (current < TOTAL) {
        var next = current + 1;
        queue('onboarding_step', next - 1);
        showStep(next, { focus: true });
        return;
      }

      nextButton.disabled = true;
      nextButton.textContent = 'One moment…';

      flush()
        .catch(function () {})
        .then(function () {
          return api.post('/api/profile/complete');
        })
        .then(function () {
          window.location.href = 'app.html';
        })
        .catch(function (error) {
          nextButton.disabled = false;
          nextButton.textContent = 'Finish';
          say(error.message);
        });
    });
  }

  if (signOutButton) {
    signOutButton.addEventListener('click', function () {
      window.Aria.signOut().catch(function (error) {
        say(error.message);
      });
    });
  }

  // An answer given a moment before closing the tab is still an answer.
  // keepalive lets the request outlive the page; sendBeacon cannot, because
  // it only ever sends POST and this endpoint is a PATCH.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') return;
    if (!Object.keys(pending).length) return;

    var patch = pending;
    pending = {};
    clearTimeout(saveTimer);

    fetch('/api/profile', {
      method: 'PATCH',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    }).catch(function () {
      Object.keys(patch).forEach(function (key) {
        if (!(key in pending)) pending[key] = patch[key];
      });
    });
  });

  /* ------------------------------------------------------------------ *
   * Start
   * ------------------------------------------------------------------ */

  Promise.all([api.get('/api/options'), api.get('/api/profile')])
    .then(function (results) {
      catalogue = results[0];
      var profile = results[1].profile || {};

      answers = {
        experience: profile.experience || null,
        goals: profile.goals || [],
        interests: profile.interests || [],
        learning_preference: profile.learning_preference || null,
        primary_field: profile.primary_field || null
      };

      steps.forEach(renderStep);

      // onboarding_step counts completed steps, so resume on the next one.
      showStep((profile.onboarding_step || 0) + 1);
    })
    .catch(function (error) {
      say(error.message);
      steps.forEach(function (step) {
        step.classList.remove('is-active');
      });
    });
})();
