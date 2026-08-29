/* ==========================================================================
   Aria — API client

   One small wrapper around fetch, shared by every page that talks to the
   server. It exists mostly so that failures arrive in one predictable shape:
   a rejected promise carrying a status, a per-field `errors` map, and a
   sentence Aria is willing to say out loud.
   ========================================================================== */

window.Aria = (function () {
  'use strict';

  var OFFLINE =
    'Aria can’t reach the server. Check your connection and try that again.';

  function ApiError(message, status, errors) {
    var error = new Error(message);
    error.name = 'ApiError';
    error.status = status || 0;
    error.errors = errors || {};
    return error;
  }

  function request(method, path, body) {
    var options = {
      method: method,
      // Cookies are the whole authentication story, so they always go along.
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    };

    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    return fetch(path, options).then(
      function (response) {
        return response
          .json()
          .catch(function () {
            return null;
          })
          .then(function (data) {
            if (response.ok) return data;

            throw ApiError(
              (data && (data.error || (data.errors && data.errors._))) ||
                'Something went wrong. That one is probably not your fault.',
              response.status,
              data && data.errors
            );
          });
      },
      function () {
        throw ApiError(OFFLINE, 0, {});
      }
    );
  }

  var api = {
    get: function (path) {
      return request('GET', path);
    },
    post: function (path, body) {
      return request('POST', path, body);
    },
    patch: function (path, body) {
      return request('PATCH', path, body);
    }
  };

  /** Where a signed-in person belongs, given what Aria knows about them. */
  function homeFor(user) {
    return user && user.onboarding_completed
      ? 'app.html'
      : 'onboarding.html';
  }

  function signOut() {
    return api.post('/api/auth/signout').then(function () {
      window.location.href = '/';
    });
  }

  /** Formats a name for greeting: first word only, so "Maya Okonkwo" is "Maya". */
  function firstName(name) {
    if (!name) return '';
    return String(name).trim().split(/\s+/)[0];
  }

  /** Morning / afternoon / evening, from the reader's own clock. */
  function partOfDay(date) {
    var hour = (date || new Date()).getHours();
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';
    return 'evening';
  }

  return {
    api: api,
    homeFor: homeFor,
    signOut: signOut,
    firstName: firstName,
    partOfDay: partOfDay
  };
})();
