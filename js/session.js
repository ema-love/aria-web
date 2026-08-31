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

  /**
   * Reads a server-sent event stream to the end.
   *
   * Aria answers in two places now — a conversation and a lesson — and both
   * arrive the same way: `delta` events carrying text as she writes it, and
   * named events around them. The parsing is identical, so it lives here
   * rather than twice.
   *
   * onDelta gets each piece of text. onEvent gets everything else, by name.
   */
  function receive(response, onDelta, onEvent) {
    var reader = response.body.getReader();
    var decoder = new TextDecoder();
    var buffer = '';

    function pump() {
      return reader.read().then(function (result) {
        if (result.done) return;

        buffer += decoder.decode(result.value, { stream: true });

        var split;
        while ((split = buffer.indexOf('\n\n')) !== -1) {
          var block = buffer.slice(0, split);
          buffer = buffer.slice(split + 2);

          var name = 'message';
          var payload = '';

          block.split('\n').forEach(function (line) {
            if (line.indexOf('event:') === 0) name = line.slice(6).trim();
            else if (line.indexOf('data:') === 0) payload += line.slice(5).trim();
          });

          if (!payload) continue;

          var parsed;
          try {
            parsed = JSON.parse(payload);
          } catch {
            continue;
          }

          if (name === 'delta') onDelta(parsed.text);
          else onEvent(name, parsed);
        }

        return pump();
      });
    }

    return pump();
  }

  /**
   * Opens a streaming POST and hands the response back.
   *
   * A non-2xx never streams — it is an ordinary JSON refusal — so it is turned
   * into the same rejected promise shape everything else here produces.
   */
  function stream(path, body) {
    return fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body)
    }).then(
      function (response) {
        if (response.ok) return response;

        if (response.status === 401 && endsSession(path)) sessionEnded();

        return response
          .json()
          .catch(function () {
            return null;
          })
          .then(function (data) {
            throw ApiError(
              (data && data.error) || 'Aria couldn’t take that.',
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

  /**
   * "just now", "14 minutes ago", "3 days ago" — no library needed.
   *
   * Shared, because Chat, Learn and Progress all show when something happened
   * and three copies of the same arithmetic would eventually disagree.
   */
  function when(iso) {
    var then = new Date(iso).getTime();
    if (!then) return '';

    var seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
    if (seconds < 60) return 'just now';

    var minutes = Math.round(seconds / 60);
    if (minutes < 60) return minutes + (minutes === 1 ? ' minute ago' : ' minutes ago');

    var hours = Math.round(minutes / 60);
    if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');

    var days = Math.round(hours / 24);
    if (days < 30) return days + (days === 1 ? ' day ago' : ' days ago');

    return new Date(iso).toLocaleDateString();
  }

  /** A plain short date, for things where "when" matters less than "which day". */
  function dateOf(iso) {
    var at = new Date(iso);
    if (isNaN(at.getTime())) return '';
    return at.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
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

  /* ------------------------------------------------------------------ *
   * Home's "where you left off"
   *
   * More than one part of the app can fill it — a path underway, a project
   * being built — and each is loaded by its own file, at its own moment.
   * Neither can decide on its own whether the empty note should show,
   * because neither knows what the other found.
   *
   * So each says what it has, and the note is decided here, once. Without
   * this the two race: whichever answered last wins, and the empty note
   * sits under a card telling somebody there is nothing in progress.
   * ------------------------------------------------------------------ */

  var homeSources = {};

  function homeOffers(key, has) {
    homeSources[key] = Boolean(has);

    var empty = document.querySelector('[data-home-resume-empty]');
    if (!empty) return;

    empty.hidden = Object.keys(homeSources).some(function (name) {
      return homeSources[name];
    });
  }

  return {
    api: api,
    receive: receive,
    stream: stream,
    homeFor: homeFor,
    homeOffers: homeOffers,
    signOut: signOut,
    watchSession: watchSession,
    when: when,
    dateOf: dateOf,
    firstName: firstName,
    partOfDay: partOfDay
  };
})();
