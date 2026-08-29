'use strict';

/**
 * Aria — server
 *
 * Serves the front end and the small API behind it. There is no build step:
 * the same HTML, CSS and JavaScript files that sit in the repository are the
 * ones the browser receives.
 */

require('dotenv').config();

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');

const SqliteSessionStore = require('./session-store');
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const { requirePage, currentUser } = require('./middleware/requireAuth');
const { CATALOGUE } = require('./validate');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const PRODUCTION = process.env.NODE_ENV === 'production';

/* ------------------------------------------------------------------ *
 * Secrets
 * ------------------------------------------------------------------ */

let secret = process.env.SESSION_SECRET;

if (!secret || secret === 'replace-me-with-a-long-random-string') {
  if (PRODUCTION) {
    throw new Error('SESSION_SECRET must be set in production. See .env.example.');
  }
  // Development convenience: everyone is signed out on restart, and the
  // warning says exactly why.
  secret = crypto.randomBytes(32).toString('hex');
  console.warn('SESSION_SECRET is not set — using a throwaway secret for this run only.');
}

/* ------------------------------------------------------------------ *
 * App
 * ------------------------------------------------------------------ */

const app = express();

app.disable('x-powered-by');

// Behind a proxy in production, so `secure` cookies survive TLS termination.
if (PRODUCTION) app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// A profile patch is a handful of short strings; nothing here needs a megabyte.
app.use(express.json({ limit: '32kb' }));

app.use(
  session({
    name: 'aria.sid',
    store: new SqliteSessionStore(),
    secret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,          // never readable from JavaScript
      sameSite: 'lax',         // blocks cross-site form posts, so no CSRF token is needed
      secure: PRODUCTION,
      maxAge: 14 * 24 * 60 * 60 * 1000
    }
  })
);

/* ------------------------------------------------------------------ *
 * Static assets
 *
 * Mounted directory by directory rather than at the project root, so server/,
 * data/, node_modules/ and .env are simply not reachable over HTTP.
 * ------------------------------------------------------------------ */

const staticOptions = { maxAge: PRODUCTION ? '1h' : 0, redirect: false };

app.use('/css', express.static(path.join(ROOT, 'css'), staticOptions));
app.use('/js', express.static(path.join(ROOT, 'js'), staticOptions));
app.use(
  '/assets',
  express.static(path.join(ROOT, 'assets'), {
    ...staticOptions,
    maxAge: PRODUCTION ? '30d' : 0 // fonts and icons are content-stable
  })
);

/* ------------------------------------------------------------------ *
 * Pages
 * ------------------------------------------------------------------ */

const page = (name) => path.join(ROOT, name);

/** Where a signed-in person belongs right now. */
function homeFor(userRow) {
  return userRow.onboarding_completed ? '/pages/app.html' : '/pages/onboarding.html';
}

app.get('/', (req, res) => res.sendFile(page('index.html')));

// Signing in when you already are is just a slow way of asking for Home.
for (const name of ['signin', 'signup']) {
  app.get(`/pages/${name}.html`, (req, res) => {
    const user = currentUser(req);
    if (user) return res.redirect(homeFor(user));
    res.sendFile(page(`pages/${name}.html`));
  });
}

app.get('/pages/onboarding.html', requirePage, (req, res) => {
  res.sendFile(page('pages/onboarding.html'));
});

app.get('/pages/app.html', requirePage, (req, res) => {
  // Aria needs to know who she is talking to before the workspace means
  // anything, so an unfinished profile is sent back to onboarding.
  if (!req.user.onboarding_completed) return res.redirect('/pages/onboarding.html');
  res.sendFile(page('pages/app.html'));
});

/* ------------------------------------------------------------------ *
 * API
 * ------------------------------------------------------------------ */

/** The option catalogue. Reference data, identical for everyone. */
app.get('/api/options', (req, res) => res.json(CATALOGUE));

app.use('/api/auth', authRoutes);
app.use('/api', profileRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'No such endpoint.' });
});

/* ------------------------------------------------------------------ *
 * Failures
 * ------------------------------------------------------------------ */

app.use((req, res) => {
  res.status(404).sendFile(page('pages/not-found.html'));
});

// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity
app.use((error, req, res, next) => {
  console.error(error);

  const message = 'Something went wrong on our side. That one is not your fault.';

  if (req.path.startsWith('/api')) {
    return res.status(500).json({
      error: message,
      detail: PRODUCTION ? undefined : String(error && error.message)
    });
  }

  res.status(500).sendFile(page('pages/error.html'));
});

/* ------------------------------------------------------------------ */

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Aria is listening on http://localhost:${PORT}`);
  });
}

module.exports = { app, homeFor };
