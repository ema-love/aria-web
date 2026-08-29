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

  /* ---- Time-aware greeting --------------------------------------------
     Read from the browser clock. Once Aria knows a name it goes here too. */

  var greeting = document.querySelector('[data-greeting]');

  if (greeting) {
    var hour = new Date().getHours();
    var part = 'evening';

    if (hour < 12) part = 'morning';
    else if (hour < 18) part = 'afternoon';

    greeting.textContent = 'Good ' + part + '.';
  }
})();
