/* ==========================================================================
   Aria — public site behaviour
   Progressive enhancement only. Every page reads correctly with this file
   removed; nothing here is load-bearing.
   ========================================================================== */

(function () {
  'use strict';

  /* ---- Header hairline on scroll ------------------------------------- */

  var header = document.querySelector('[data-header]');

  if (header) {
    var syncHeader = function () {
      header.classList.toggle('is-stuck', window.scrollY > 8);
    };

    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
  }

  /* ---- Reveal on scroll ----------------------------------------------
     Sections fade up once, then the observer lets them go. If the browser
     has no IntersectionObserver, everything is simply shown immediately. */

  var revealables = document.querySelectorAll('.reveal');

  if (revealables.length) {
    if (!('IntersectionObserver' in window)) {
      revealables.forEach(function (el) { el.classList.add('is-visible'); });
    } else {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });

      revealables.forEach(function (el) { observer.observe(el); });
    }
  }

  /* ---- In-page anchors ------------------------------------------------
     Scroll smoothly and move keyboard focus with the eye, without letting
     the jump land underneath the sticky header. */

  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (!link) return;

    var id = link.getAttribute('href');
    if (id === '#' || id.length < 2) return;

    var target = document.querySelector(id);
    if (!target) return;

    event.preventDefault();

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var top = target.getBoundingClientRect().top + window.scrollY - 88;

    window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });

    // Focus without a second scroll jump.
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });

    if (history.replaceState) history.replaceState(null, '', id);
  });

  /* ---- Already signed in? ---------------------------------------------
     The landing page is public, so it renders signed-out and corrects itself
     if it turns out somebody has an account open. A visitor who does not is
     the common case and never sees anything change. */

  var headerActions = document.querySelector('[data-header-actions]');

  if (headerActions && window.Aria) {
    window.Aria.api.get('/api/auth/me').then(
      function (data) {
        if (!data || !data.user) return;

        var link = document.createElement('a');
        link.className = 'btn btn--primary';
        link.href = 'pages/' + window.Aria.homeFor(data.user);
        link.textContent = 'Open Aria';

        headerActions.textContent = '';
        headerActions.appendChild(link);
      },
      function () {
        // No server behind the page. Leave the signed-out header alone.
      }
    );
  }

  /* ---- Footer year ---------------------------------------------------- */

  var year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());
})();
