/* ==========================================================================
   Aria — account forms

   Validation runs in the browser so nobody is told about a typo by a round
   trip, and again on the server, which is the copy that counts. Submission is
   always intercepted: the page never reloads and never discards what somebody
   typed, whether the answer is a field error or a real account.
   ========================================================================== */

(function () {
  'use strict';

  var form = document.querySelector('[data-auth-form]');
  if (!form) return;

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* ---- Local rules -----------------------------------------------------
     Each returns an empty string when the value is acceptable, or the
     sentence Aria should say when it is not. The server has its own copy;
     these exist to answer faster, not to be trusted. */

  var rules = {
    name: function (value) {
      if (!value.trim()) return 'Aria needs something to call you.';
      if (value.trim().length < 2) return 'A little more than that, ideally.';
      return '';
    },
    email: function (value) {
      if (!value.trim()) return 'An email address, please.';
      if (!EMAIL.test(value.trim())) return 'That address is missing a piece.';
      return '';
    },
    password: function (value) {
      if (!value) return 'A password is required.';
      if (value.length < 8) return 'Eight characters minimum. Memorable beats clever.';
      return '';
    },
    confirm: function (value, input) {
      var other = input.form.querySelector('#' + input.dataset.match);
      if (!value) return 'Type it once more.';
      if (other && value !== other.value) return 'These two don’t match.';
      return '';
    }
  };

  var inputs = Array.prototype.slice.call(form.querySelectorAll('[data-validate]'));
  var submit = form.querySelector('button[type="submit"]');
  var submitLabel = submit ? submit.textContent : '';
  var notice = form.querySelector('[data-auth-notice]');
  var noticeText = form.querySelector('[data-auth-notice-text]');
  var mode = form.dataset.authForm === 'signup' ? 'signup' : 'signin';

  function fieldOf(input) {
    return input.closest('[data-field]');
  }

  function showError(input, message) {
    var field = fieldOf(input);
    if (!field) return;

    var slot = field.querySelector('[data-error]');
    field.classList.toggle('field--invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (slot) slot.textContent = message;
  }

  function validate(input) {
    var rule = rules[input.dataset.validate];
    return rule ? rule(input.value, input) : '';
  }

  function say(message) {
    if (!notice || !noticeText) return;
    noticeText.textContent = message;
    notice.hidden = !message;
  }

  function busy(isBusy) {
    if (!submit) return;
    submit.disabled = isBusy;
    submit.textContent = isBusy ? 'One moment…' : submitLabel;
  }

  /** Puts server-side field errors onto the fields they belong to. */
  function applyServerErrors(errors) {
    var handled = false;

    inputs.forEach(function (input) {
      var message = errors[input.name];
      if (message) {
        showError(input, message);
        if (!handled) {
          input.focus();
          handled = true;
        }
      }
    });

    return handled;
  }

  inputs.forEach(function (input) {
    // Check on the way out, so nobody is corrected mid-word.
    input.addEventListener('blur', function () {
      showError(input, validate(input));
    });

    // Once a field is flagged, clear the flag as soon as it is fixed.
    input.addEventListener('input', function () {
      var field = fieldOf(input);
      if (field && field.classList.contains('field--invalid')) {
        showError(input, validate(input));
      }
    });
  });

  form.addEventListener('submit', function (event) {
    // Non-negotiable: the page does not reload and the URL does not change.
    event.preventDefault();

    var firstInvalid = null;

    inputs.forEach(function (input) {
      var message = validate(input);
      showError(input, message);
      if (message && !firstInvalid) firstInvalid = input;
    });

    if (firstInvalid) {
      say('');
      firstInvalid.focus();
      return;
    }

    var payload = { email: form.email.value.trim(), password: form.password.value };
    if (mode === 'signup') payload.name = form.name.value.trim();

    say('');
    busy(true);

    window.Aria.api
      .post('/api/auth/' + mode, payload)
      .then(function (data) {
        // Straight into onboarding for a new account, or back to wherever
        // an existing one left off.
        window.location.href = window.Aria.homeFor(data.user);
      })
      .catch(function (error) {
        busy(false);

        var placed = applyServerErrors(error.errors || {});
        if (!placed) say(error.message);
      });
  });
})();
