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

  /**
   * A session can end while a tab is still open — it expires, or somebody
   * signs out in another window. Left alone, every action from then on fails
   * with the same message and the page is quietly dead. One refusal from the
   * server is enough to know: send them to sign in.
   *
   * `replace` rather than `href`, so Back does not return to the dead page.
   *
   * The /api/auth routes are exempt, and the distinction matters: they are
   * about starting or ending a session, never about consuming one. A 401 from
   * signin is a wrong password, and reloading the page over it would wipe the
   * form and the error along with it.
   */
  var redirecting = false;

  function endsSession(path) {
    return String(path).indexOf('/api/auth/') !== 0;
  }

  function sessionEnded() {
    if (redirecting) return;
    redirecting = true;
    window.location.replace('/pages/signin.html');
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

            if (response.status === 401 && endsSession(path)) sessionEnded();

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
    },
    put: function (path, body) {
      return request('PUT', path, body);
    },
    del: function (path, body) {
      return request('DELETE', path, body);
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

  /**
   * Arms the checks a page behind a sign-in needs.
   *
   * A page restored from the back/forward cache is a snapshot of a moment that
   * may be over: the browser hands back the whole live DOM, greeting and all,
   * without asking the server anything. Someone who has just been signed out
   * can press Back and see what looks like a working workspace. So on a
   * restore — and only on a restore, `persisted` says which — ask who is
   * signed in before letting the page stand.
   */
  function watchSession() {
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;

      // The cache preserves the whole JS context, this guard included. The
      // page is live again, so a redirect it started before must not still
      // count as in flight.
      redirecting = false;

      api.get('/api/auth/me').then(
        function (data) {
          if (!data || !data.user) sessionEnded();
        },
        function () {
          // Unreachable server. Leave the page alone rather than throwing
          // somebody out over a dropped connection.
        }
      );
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
    watchSession: watchSession,
    firstName: firstName,
    partOfDay: partOfDay
  };
})();
