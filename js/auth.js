/* ==========================================================================
   Aria — account form behaviour

   These forms have no account behind them yet, so the one thing they must
   absolutely never do is navigate, reload or discard what somebody typed.
   Submission is intercepted, validated in place, and answered honestly.
   ========================================================================== */

(function () {
  'use strict';

  var forms = document.querySelectorAll('[data-auth-form]');
  if (!forms.length) return;

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* ---- Validation rules ------------------------------------------------
     Each returns an empty string when the value is acceptable, or the
     sentence Aria should say when it is not. */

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
    if (!rule) return '';
    return rule(input.value, input);
  }

  forms.forEach(function (form) {
    var inputs = Array.prototype.slice.call(form.querySelectorAll('[data-validate]'));
    var notice = form.querySelector('[data-auth-notice]');
    var noticeText = form.querySelector('[data-auth-notice-text]');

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
        if (notice) notice.hidden = true;
        firstInvalid.focus();
        return;
      }

      if (notice && noticeText) {
        noticeText.textContent =
          'Everything here checks out. Aria can’t open accounts yet, so nothing ' +
          'was sent anywhere — your details are still only on this page.';
        notice.hidden = false;
      }
    });
  });
})();
