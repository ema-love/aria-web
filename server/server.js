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
const chatRoutes = require('./routes/chat');
const memoryRoutes = require('./routes/memory');
const exploreRoutes = require('./routes/explore');
const learnRoutes = require('./routes/learn');
const challengeRoutes = require('./routes/challenges');
const progressRoutes = require('./routes/progress');
const projectRoutes = require('./routes/projects');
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

/*
 * Two body limits, because two very different things arrive.
 *
 * The build workspace sends whole project files, which projects.js caps at
 * 100KB, so those routes need room for that plus the JSON around it. Nothing
 * else in the app sends more than a handful of short strings, and giving a
 * profile patch a quarter-megabyte budget would be handing out a bigger
 * target for no reason.
 *
 * The wider parser is mounted first and only on that path; the general one
 * then sees a body already parsed and leaves it alone.
 */
app.use('/api/projects', express.json({ limit: '256kb' }));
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

/**
 * CSS and JS carry no fingerprint in the filename, so they are served with
 * ETag revalidation rather than a long max-age: one cheap conditional request
 * per file, and never a stale stylesheet against new markup. Fonts and icons
 * are content-stable and can be cached hard.
 */
const revalidate = { maxAge: 0, redirect: false };

app.use('/css', express.static(path.join(ROOT, 'css'), revalidate));
app.use('/js', express.static(path.join(ROOT, 'js'), revalidate));
app.use(
  '/assets',
  express.static(path.join(ROOT, 'assets'), {
    redirect: false,
    maxAge: PRODUCTION ? '30d' : 0,
    immutable: PRODUCTION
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

/**
 * Which of these a person may see depends on whether they are signed in, so
 * none of them may be stored either — a cached copy would be served straight
 * back on a history navigation, past the checks below.
 */
const privatePage = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

// Signing in when you already are is just a slow way of asking for Home.
for (const name of ['signin', 'signup']) {
  app.get(`/pages/${name}.html`, privatePage, (req, res) => {
    const user = currentUser(req);
    if (user) return res.redirect(homeFor(user));
    res.sendFile(page(`pages/${name}.html`));
  });
}

app.get('/pages/onboarding.html', privatePage, requirePage, (req, res) => {
  res.sendFile(page('pages/onboarding.html'));
});

app.get('/pages/app.html', privatePage, requirePage, (req, res) => {
  // Aria needs to know who she is talking to before the workspace means
  // anything, so an unfinished profile is sent back to onboarding.
  if (!req.user.onboarding_completed) return res.redirect('/pages/onboarding.html');
  res.sendFile(page('pages/app.html'));
});

/* ------------------------------------------------------------------ *
 * API
 * ------------------------------------------------------------------ */

/**
 * Nothing under /api may be stored.
 *
 * These responses carry one person's name, address and profile, and they are
 * distinguished only by a cookie. Without this the browser is free to keep
 * them — and it does: a back navigation will happily replay a cached
 * /api/profile, so a signed-out person sees their own account looking live.
 * Any shared cache in front of the app could do far worse.
 */
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

/** The option catalogue. Reference data, identical for everyone. */
app.get('/api/options', (req, res) => res.json(CATALOGUE));

app.use('/api/auth', authRoutes);
app.use('/api', profileRoutes);
app.use('/api', chatRoutes);
app.use('/api', memoryRoutes);
app.use('/api', exploreRoutes);
app.use('/api', learnRoutes);
app.use('/api', challengeRoutes);
app.use('/api', progressRoutes);
app.use('/api', projectRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'No such endpoint.' });
});

/* ------------------------------------------------------------------ *
 * Failures
 * ------------------------------------------------------------------ */

app.use((req, res) => {
  res.status(404).sendFile(page('pages/not-found.html'));
});

/** What to say about a request that arrived broken, rather than a fault here. */
function clientMessage(error) {
  if (error && error.type === 'entity.too.large') {
    return 'That was more than Aria can take in one go.';
  }
  if (error && error.type === 'entity.parse.failed') {
    return 'That request didn’t arrive in one piece.';
  }
  return 'Aria couldn’t make sense of that request.';
}

// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity
app.use((error, req, res, next) => {
  const status = Number(error && (error.status || error.statusCode)) || 500;

  // A malformed or oversized body is the caller's mistake. Answering it with a
  // 500 blames the wrong side, and logging a stack for it buries the failures
  // that actually matter.
  if (status >= 400 && status < 500) {
    if (req.path.startsWith('/api')) {
      return res.status(status).json({ error: clientMessage(error) });
    }
    return res.status(status).sendFile(page('pages/not-found.html'));
  }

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
