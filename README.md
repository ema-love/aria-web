# Aria

**Explore. Learn. Build.**

Aria is a technology exploration, learning and building companion — a place to
work out which part of tech is yours, understand it properly, and make something
real with it.

The front end is plain HTML, CSS and JavaScript. No framework, no bundler, no
build step: the files in this repository are the files the browser receives.
Behind it sits a small Express server and a SQLite database.

---

## Running it

**Requirements:** Node.js 18 or newer. Nothing else — `better-sqlite3` ships a
prebuilt binary for common platforms and compiles from source otherwise.

```bash
npm install
cp .env.example .env      # then edit it, see below
npm start
```

Then open <http://localhost:3000>.

The database file is created on first run; there is no separate migration step.
`npm run dev` does the same thing with `node --watch`.

### Environment

Copy `.env.example` to `.env`. It is not committed and should never be.

| Variable | What it does |
| --- | --- |
| `PORT` | Port to listen on. Defaults to `3000`. |
| `SESSION_SECRET` | Signs the session cookie. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. **Required in production** — the server refuses to start without it. In development a throwaway is generated per run, which signs everyone out on restart. |
| `NODE_ENV` | `production` turns on secure cookies, asset caching and hides internal error detail. |
| `DATABASE_PATH` | Where the SQLite file lives, relative to the project root. Defaults to `data/aria.db`. |
| `OPENAI_API_KEY` | What Aria thinks with. Read only by the server; it never reaches the browser. Without it everything else works and Chat says plainly that she cannot talk. |
| `ARIA_MODEL` | The model to use. Defaults to `gpt-4o-mini`. |
| `OPENAI_BASE_URL` | Only needed to talk to an OpenAI-compatible endpoint that is not OpenAI — a proxy, a gateway, or a local server. |

---

## Structure

```
aria-web/
│
├── index.html            Landing page
│
├── pages/
│   ├── signup.html       Create an account
│   ├── signin.html       Sign in
│   ├── onboarding.html   The five questions Aria starts with
│   ├── app.html          Application shell (Home, Chat, Explore, Learn,
│   │                     Build, Progress, Projects, Settings)
│   ├── not-found.html    Nothing at this address
│   └── error.html        Something broke on our side
│
├── css/
│   ├── reset.css         Small opinionated baseline
│   ├── fonts.css         @font-face for the two self-hosted typefaces
│   ├── variables.css     Design tokens — colour, type, space, radius, motion
│   ├── components.css    Shared pieces: buttons, fields, options, empty states
│   ├── style.css         Public site — landing, account and message screens
│   ├── onboarding.css    Onboarding layout
│   ├── app.css           Application shell — rail, top bar, views
│   ├── chat.css          The thread, the messages and the composer
│   ├── explore.css       The map, and one field close up
│   ├── learn.css         The library, a path, a topic, a lesson and practice
│   ├── progress.css      Evidence, kept apart by where it came from
│   └── build.css         The workspace: files, editor, preview, Aria
│
├── js/
│   ├── session.js        API client shared by every page
│   ├── site.js           Landing page: sticky header, scroll reveals, anchors
│   ├── auth.js           Account forms: validation and submission
│   ├── onboarding.js     The five questions, saved as they are answered
│   ├── app.js            Shell: hash router, profile, Home, Settings
│   ├── chat.js           The conversation: streaming, history, failures
│   ├── memory.js         The memory panel in Settings
│   ├── explore.js        The map, and one field close up
│   ├── learn.js          The library, paths, topics, lessons and practice
│   ├── progress.js       What has actually happened, read back
│   ├── build.js          Projects, the editor, and the sandboxed preview
│   │                     — and the Projects page and Home's carry-on card
│   └── markdown.js       A small Markdown subset, rendered as DOM
│
├── server/
│   ├── server.js         Express app, static serving, page routes, sessions
│   ├── database.js       SQLite connection and schema
│   ├── session-store.js  Sessions kept in that same database
│   ├── users.js          User and profile reads and writes
│   ├── validate.js       The option catalogue and every input check
│   ├── conversations.js  Threads and messages, always scoped to their owner
│   ├── memory.js         What she keeps beyond one conversation
│   ├── fields.js         The map of technology, assembled and checked at boot
│   ├── explore.js        Stances, visits and what they suggest
│   ├── paths.js          The curriculum, assembled and checked at boot
│   ├── learning.js       Where one person is inside it
│   ├── challenges.js     Practice: difficulty, hints, verdicts
│   ├── progress.js       One reading of everything that happened
│   ├── projects.js       Project files, changes, status, memory and history
│   ├── seeds.js          Where a project comes from, composed on the server
│   ├── content/          The field catalogue, the curriculum, challenge forms
│   ├── ai/
│   │   ├── aria.js       The model call: streaming, timeouts, failure mapping
│   │   ├── instructions.js  Who Aria is
│   │   ├── context.js    What she is told before she answers
│   │   ├── tutor.js      What she is told before she teaches
│   │   ├── challenge.js  Setting an exercise, and marking one
│   │   ├── tools.js      What she can do to a project, and who may
│   │   ├── builder.js    The orchestration loop, and planning a project
│   │   ├── notes.js      What she makes of a build turn afterwards
│   │   └── extract.js    Noticing what is worth remembering
│   ├── routes/
│   │   ├── auth.js       signup, signin, signout, me
│   │   ├── profile.js    profile, account, complete onboarding
│   │   ├── chat.js       conversations and messages
│   │   ├── memory.js     viewing, correcting and forgetting
│   │   ├── explore.js    the map, search, one field, and taking a view
│   │   ├── learn.js      the library, paths, topics, progress and lessons
│   │   ├── challenges.js setting, hinting, marking and walking through
│   │   ├── progress.js   one reading of one person's work
│   │   └── projects.js   projects, files, running output, building and seeds
│   └── middleware/
│       └── requireAuth.js
│
├── data/                 SQLite file (gitignored)
└── assets/
    ├── fonts/            Inter and Inter Tight (woff2, SIL OFL)
    ├── icons/            Wordmark and favicon
    └── images/
```

---

## API

Every private route derives its user from the signed session cookie. Nothing
accepts a user id from the client — if the browser could name the user, it could
name somebody else's.

| Route | Does |
| --- | --- |
| `POST /api/auth/signup` | Create an account and sign in. |
| `POST /api/auth/signin` | Sign in. |
| `POST /api/auth/signout` | Destroy the session. |
| `GET /api/auth/me` | Who is this, if anyone. Answers `200` with a null user when nobody is signed in — public pages ask this too. |
| `GET /api/options` | The catalogue of every choice Aria offers. Reference data, identical for everyone. |
| `GET /api/profile` | The signed-in person's profile. |
| `PATCH /api/profile` | Save part or all of it. Onboarding sends one answer at a time; Settings sends the whole form. |
| `POST /api/profile/complete` | Mark onboarding finished. |
| `PATCH /api/account` | Change your name, and your sign-in address. Changing the address requires your current password. |
| `GET /api/conversations` | Your conversations, newest first, and whether Aria has a model behind her. |
| `POST /api/conversations` | Start an empty one. |
| `GET /api/conversations/:id` | One thread and its messages. |
| `POST /api/conversations/:id/messages` | Say something. The reply streams back as server-sent events. |
| `GET /api/memory` | Everything Aria remembers about you. |
| `PATCH /api/memory/:id` | Correct one. |
| `DELETE /api/memory/:id` | Forget one. |
| `DELETE /api/memory` | Forget all of it. Requires `{"confirm": true}`. |
| `GET /api/explore` | The whole map, plus where you stand on it and what is worth a closer look. |
| `GET /api/explore/search?q=` | Search across every field. |
| `GET /api/fields/:id` | One field in full. Opening it counts as a visit. |
| `PUT /api/fields/:id/stance` | Interested, exploring, not for me — or `null` to clear. |
| `GET /api/learn` | The library, what is underway, what is worth starting, and where you left off. |
| `GET /api/learn/resume` | One line for Home, and where Continue goes. |
| `GET /api/learn/search?q=` | Search the curriculum. |
| `GET /api/learn/paths/:path` | One path, your progress in it, and where Aria suggests you begin. |
| `POST /api/learn/paths/:path/start` | Begin it. Idempotent. |
| `DELETE /api/learn/paths/:path` | Leave it, and forget the work in it. |
| `GET /api/learn/paths/:path/topics/:topic` | One topic and the lesson so far. |
| `PUT /api/learn/paths/:path/topics/:topic` | Worked through or not, and how solid it felt. |
| `POST /api/learn/paths/:path/topics/:topic/ask` | Ask Aria inside the lesson. Streams back as server-sent events. |
| `DELETE /api/learn/paths/:path/topics/:topic/lesson` | Start that lesson over. |
| `GET /api/learn/paths/:path/topics/:topic/challenges` | The current challenge on a topic, and the forms this path practises. |
| `POST /api/learn/paths/:path/topics/:topic/challenges` | Set one. Optionally in a particular form. |
| `POST /api/challenges/:id/hint` | The next rung of the ladder, and only the next one. |
| `POST /api/challenges/:id/answer` | Submit an attempt and have it marked. |
| `POST /api/challenges/:id/walkthrough` | Ask to be shown. Recorded as that, not as a failure. |
| `DELETE /api/challenges/:id` | Throw away an unattempted one. A marked one stays. |
| `GET /api/progress` | Everything that has actually happened, for one person. |
| `GET /api/projects` | Your projects. |
| `POST /api/projects` | Start one. A plan sent with it becomes its files. |
| `POST /api/projects/plan` | Ask Aria what she would build. Writes nothing. |
| `GET /api/projects/:id` | One project: files, the build so far, the last run. |
| `PATCH /api/projects/:id` | Rename it, restate the goal, change how you work together, set where it is up to or what you are on. |
| `DELETE /api/projects/:id` | Remove it and everything in it. |
| `GET /api/projects/:id/file?path=` | Read one file. |
| `PUT /api/projects/:id/file` | Write one file. |
| `POST /api/projects/:id/rename` | Move a file within the project. |
| `DELETE /api/projects/:id/file?path=` | Delete a file. |
| `POST /api/projects/:id/run` | What the sandboxed frame printed, so Aria can read it. |
| `POST /api/projects/:id/message` | Ask Aria to work. Her steps stream back as they happen. |
| `POST /api/projects/:id/undo` | Put her last batch of changes back. |
| `GET /api/projects/resume` | The one project Home offers to carry on with. |
| `GET /api/projects/seed?from=&ref=` | What a topic, field or conversation would start as. Composed on the server; creates nothing. |
| `PUT /api/projects/:id/open` | Remember which file was open, so reopening puts you back. |
| `DELETE /api/projects/:id/memory/:factId` | Forget one thing Aria holds about the project. |

---

## Database

One SQLite file, with WAL and foreign keys on.

- **users** — `id`, `name`, `email`, `password_hash`, `onboarding_completed`,
  `created_at`, `updated_at`. Emails are stored lowercased, so a plain `UNIQUE`
  index gives case-insensitive accounts.
- **profiles** — one row per user: `experience`, `goals`, `interests`,
  `learning_preference`, `primary_field`, `onboarding_step`. `goals` and
  `interests` are JSON arrays rather than join tables; they are always written
  through the validator, which rejects anything outside the known option lists,
  so the column can never hold arbitrary text.
- **sessions** — `sid`, `expires_at`, `data`. Sessions live in the same file as
  everything else, so restarting the server does not sign anybody out.
- **conversations** and **messages** — one thread per conversation, one row per
  message. Every statement takes a user id alongside the conversation id, and
  the ownership check is in the SQL rather than in a caller that might forget
  it: a conversation that is not yours answers as though it never existed.
- **field_interests** and **field_visits** — where somebody stands on a field,
  and where they have been looking. Two tables rather than one because they
  answer different questions: a stance is a decision the person made, a visit
  is something that happened. Mixing them would let a stance be created by
  accident, just by reading a page.
- **memories** — what Aria keeps beyond one conversation. `normalized_key`
  names the *subject* of a memory rather than its wording, and is unique per
  person, so learning the same thing twice updates one row instead of making a
  second. `active` is a soft delete: forgetting something should be
  recoverable by the person who asked for it.
- **path_enrolments**, **topic_progress** and **lesson_turns** — the learning
  side. The curriculum itself is code, not data: which paths, modules and
  topics exist is identical for everybody and lives in the content files. What
  is stored is only what is true of one person — that they started something,
  where they are in it, how solid they said it felt, and the lesson they had.
- **challenges** — one exercise, written for one person at a difficulty chosen
  for them, so unlike the curriculum it cannot be content. Two columns never
  leave the server: `expectation` is what a good answer contains, and `hints`
  holds all four stages — four staged hints delivered together would be one
  hint. Both are stripped on the way out, and hints are served one at a time.

- **projects**, **project_files**, **project_events**, **project_changes** and
  **project_runs** — the build workspace. A project's files live in a table
  rather than on disk, which is the single most important safety decision in
  it: there is no directory to escape from, so path traversal is a class of
  bug that cannot occur rather than a filter that has to stay ahead of the next
  encoding trick. `project_changes` keeps what was there before every edit
  Aria makes, under one batch id per turn, which is what Undo puts back.
  `projects` also carries where it is up to, what was last being worked on,
  which file was open, and what it grew out of. `status_set_by` records whether
  a status was Aria's reading or the person's, and she defers to theirs.
- **project_memories** — what Aria knows about one project, and a different
  table from `memories` rather than a column on it. These facts belong to the
  project: nothing reads the table without a project id, and a project id
  cannot be obtained without its owner's session, so a project's decisions
  cannot reach an unrelated conversation. The unique key is per project, so
  learning the same thing twice updates one row.
- **project_activity** — the handful of moments worth recounting, kept apart
  from `project_events`, which holds every turn. Most build turns add nothing
  here.

There is no table of scores, streaks or points, and no events table. The
Progress page is a query across the tables above, so every number on it is a
count of rows that exist because somebody did something.

---

## Security notes

- Passwords are hashed with bcrypt at cost 12 and never leave the server in any
  form. `password_hash` is not part of any response shape.
- The session id is regenerated on sign-in, so an id planted before
  authentication cannot survive it.
- A wrong address and a wrong password give the same answer after roughly the
  same amount of work, so responses cannot be used to discover which addresses
  have accounts.
- Changing the sign-in address requires the current password. It is the one
  edit in Settings that would hand the account to somebody else in a single
  step, so a stolen session is not enough to do it. Changing your name is not
  gated, because nobody gets into an account by renaming it.
- Whether a new address is already taken is only checked once the password has
  been accepted, so a live session cannot be used to probe which addresses have
  accounts. The `UNIQUE` index on email settles a genuine race.
- The session cookie is `httpOnly` (unreadable from JavaScript), `sameSite=lax`
  (which blocks cross-site form posts, so no CSRF token is needed) and `secure`
  in production.
- Static files are mounted directory by directory rather than at the project
  root, so `server/`, `data/`, `node_modules/` and `.env` are not reachable over
  HTTP.
- Nothing under `/api`, and no page whose content depends on being signed in,
  may be stored: they are sent `Cache-Control: no-store`. Without it a browser
  will replay a cached `/api/profile` on a history navigation, so a signed-out
  person sees their own account looking live — and a shared cache in front of
  the app could do far worse.
- A request that arrives malformed or oversized is answered as the client error
  it is (400 or 413) rather than a 500, with no internal detail and no stack in
  the log.
- Request bodies are capped at 32 KB. Every write is validated server-side
  against the option catalogue; the browser's copy of the rules is a convenience,
  never an authority.
- Signed-out visitors to the workspace are redirected to sign in, and an
  unfinished profile is redirected to onboarding, before any page is served.

The build workspace adds a second set, and they are worth stating separately
because it is the part of the app that runs somebody's code:

- **The server never executes a project.** Not in a child process, not in a
  worker, not with a timeout around it. Web projects are assembled in the
  browser and dropped into an `<iframe sandbox="allow-scripts">` — no
  `allow-same-origin`, so the frame gets an opaque origin and cannot reach the
  page, its cookies or its storage — with a `Content-Security-Policy` inside it
  that blocks the network entirely.
- **There is no filesystem.** Files are rows keyed by project, and paths are
  checked against a narrow grammar on the way in. `../../etc/passwd` is refused
  because it is not a sensible filename, not because something terrible would
  happen if it were allowed.
- **No tool runs a command, reads an environment variable, or reaches the
  network.** The seven Aria has read and write project files and read the last
  run's output. There is nothing to sandbox because there is nothing that
  escapes.
- **Permissions are decided before the model sees them.** In Teach Me the
  writing tools are not in the list she is given, and the dispatcher refuses
  them again if one is called anyway. That is enforcement, not a request in a
  prompt.
- **She cannot overwrite a file she has not read** in the same turn. Blind
  replacement is refused with a sentence telling her to look first.
- Everything she changes is recorded with what was there before, so a person
  who is not sure about an edit can put the whole turn back in one press.
- Per-project limits on file count, file size and total size; per-person limits
  on projects; a bounded number of tool calls per turn. Project routes get a
  256 KB body limit because they carry whole files; everything else stays at
  32 KB.
- **A project's memory is reachable only through that project.** No function
  that reads it takes anything but a project id, and a project id is only ever
  obtained by resolving `(id, session user)`. There is no query in the app that
  returns one person's project facts to another, and none that carries a
  project's decisions into an unrelated conversation.
- **What a project starts from is composed on the server.** A topic, a field or
  a conversation can seed the Build box, but the browser sends only the
  reference; the sentence is written from the catalogue, or from the person's
  own words read back out of their own conversation. A conversation id that is
  not theirs resolves to nothing, exactly as it does everywhere else.

There is no confirmation link when the address changes, because Aria has no way
to send one — a pending-address flow whose email never arrives would be a worse
lie than asking for the password. When mail delivery exists, verification
belongs in front of that write, in `PATCH /api/account`.

Known gaps, for a later hardening pass: there is no rate limit on sign-in
attempts, and no password reset.

---

## Aria's brain

`server/ai/` is three small files, and the split is the point:

- **`instructions.js`** is her character, and nothing else. It is written as
  rules about what to do rather than a list of adjectives, because a model told
  it is curious will say so, whereas one told never to restate a failed
  explanation in new words will actually change approach.
- **`context.js`** decides what she is told before she answers: her
  instructions, a short prose description of the person, and as much of this
  conversation as fits. History is cut from the far end, oldest first, whole
  messages only — sending the entire thread every time costs more on every
  exchange and buries the current question under old ones.
- **`aria.js`** is the call itself, over plain `fetch`. The whole surface
  needed is chat completions with streaming, which is small enough that an SDK
  would have added more to reason about than it removed.

Replies stream. The question is saved before the model is asked, so a failure
mid-thought never loses what somebody typed. If she got partway and then
stopped, what she managed to say is kept; if she never got a word out, the
question is taken back off the thread and handed to the composer, so nothing is
lost and nothing is left hanging.

Every way this can fail — no key configured, a refusal upstream, a rate limit,
a stream that dies, an answer that comes back empty — is said in the thread
where it happened, in a sentence, with a way forward.

Conversation titles come from the first thing said in them. Naming a thread
with a model call would cost a request per conversation for a label nobody
reads twice.

## Memory

Conversation history and memory are not the same thing. History is what was
said; memory is the handful of things worth carrying into a conversation that
has not happened yet.

Three rules keep it from becoming a second transcript:

- **Most exchanges produce nothing.** Two gates stand in front of the
  extractor. A cheap one in code drops anything too short or purely about a
  subject — "What is a pointer?" says nothing about the person asking, so it
  never becomes a request at all. Then the prompt itself, which is mostly a
  list of things not to store.
- **The same fact learned twice updates one row.** Every memory carries a key
  naming its subject, unique per person, so a correction — "I actually prefer
  examples now" — replaces what was there rather than leaving Aria holding two
  contradictory facts.
- **Confidence is carried, not dropped.** A guess is marked as a guess, all the
  way from the extractor to the prompt to the panel in Settings, so it never
  hardens into a fact.

Noticing runs *after* the reply has been sent, so it is never the reason
anybody waited, and an extractor that fails or returns nonsense costs nothing
but the noticing.

Retrieval is selective: word overlap against what was just asked, weighted by
confidence and recency, with preferences, goals and background always
travelling because they change how any answer should be written. No embeddings
and no vector store — one person has tens of memories, not millions. Asking
"what do you remember about me?" hands her all of it instead.

Settings has a **Memory** section listing everything she holds, in her own
words, with how she came by each. Any of it can be corrected in place or
forgotten, and all of it can be cleared behind a confirmation that says what
it will and will not take.

## Explore

Thirty-four fields across eight areas, written to answer the question people
actually have — what is this like to do all day — before the one job adverts
answer. Backend does not open with "backend developers build server-side
systems"; it opens with the fact that something had to remember you.

Each field carries what it is, a normal day, the roles it gets called, the
skills and tools that matter, what people get wrong about it, where people
start, where it can lead, and one small thing you can go and try in ten
minutes. No salary figures and no stereotypes about who does what.

**The map knows itself.** Relationships are declared once in the content and
made symmetric at boot: if Backend says it overlaps with DevOps, DevOps shows
Backend too. A reference to a field that does not exist throws on startup
rather than serving a dead link — which caught a mistake the first time it ran.

**Search is weighted by where a term is found.** A name match outranks a tool
match, which outranks a mention in prose, and matching is on whole words —
without that, searching "rust" recommends Product Management, because its
prose contains "trust".

**Suggestions are observations, never verdicts.** Nobody is told what to
become. Each suggestion carries the reason it is there — "You have been reading
about Networking", "It keeps coming up in what you tell Aria" — drawn from the
profile, from what they have actually opened, from what they have saved, and
from what Aria has picked up in conversation. Reasons are kept with their
weight so the one shown is the strongest rather than the first to arrive. A
suggestion whose basis cannot be stated is a guess dressed as advice, and this
is the kind of thing people act on.

Anything already decided on is left out of suggestions entirely: handing
somebody back the box they ticked is not a discovery. A field marked "not for
me" is dimmed on the map rather than hidden, because people change their minds.

**Ask Aria about this** carries the field into a new conversation, so she is
not asked cold. Where a learning path leads into a field, the field page says
where you would start learning it.

---

## Learn

Eight paths, thirty-three modules, ninety-eight topics. `Path → Module →
Topic`, and each topic offers *Explain it*, *Show me an example*, *Quiz me*,
*Give me a challenge* and *Build something with it* — plus the one that matters
most, *I don't follow*.

**The curriculum is written, not generated.** Which topics exist, in what
order, and what each one is about live in `server/content/paths-*.js` and are
identical for everybody. Aria supplies the teaching on top: the explanation
pitched at this person, the example, the question, the second attempt when the
first one did not land.

That division is deliberate, for two reasons. A syllabus a model invents on the
spot is different every time and cannot be returned to — and returning to it is
the entire point of a path. And every topic carries a real explanation of its
own, so a topic still teaches when there is no model configured at all. The
boot check refuses to start if any topic is missing one.

**Where you start depends on what you have done.** Modules are graded *ground*,
*core* or *deeper*, and somebody who says they know a few things is offered a
later starting point than somebody starting from nothing. It is offered, never
imposed: the earlier modules stay exactly where they were, each saying what the
skip assumes — "You can skip this if you have written JavaScript before". Their
answer is recorded, so progress is measured against what they took on rather
than against the whole path. Finishing a topic earlier than their starting
point moves the start back: they decided not to skip it after all.

**Adaptive means a different approach, not the same words again.** Pressing *I
don't follow* sends Aria the lesson so far along with an instruction not to
reword what she already said, and a list of genuinely different approaches to
pick from — an analogy from outside computing, the prerequisite idea they are
probably missing, something small to try and watch happen, or a question back
to find out where it came apart. She can see what she has already tried.

**Finishing is not understanding.** The tick records that somebody worked
through a topic. Confidence — shaky, getting there, solid — is a separate
column, it is their own word, and nothing in the app infers it on their behalf.
The interface says so out loud: *your word, not a score*.

**Stop, come back, carry on.** Every lesson is kept per topic, so returning to
a topic returns you to that lesson. Home and Learn both say where you stopped —
"Last time we stopped after Functions as values." — and offer Continue, which
lands on the next unfinished topic. That sentence is written by the server from
the stored position: the same state always produces the same words, because it
is Aria reading back where you stopped rather than guessing at it.

**Suggestions carry their reason**, in the same way Explore's do — drawn from
the profile, from fields already saved or read, and from what Aria has picked
up in conversation. When several paths would honestly give the same reason, the
later ones fall back to the next-best one they have rather than saying the same
sentence four times.

---

## Practice

Reading something and being able to do it are different, and practice is what
tells them apart. Every topic can set you one exercise at a time, written for
you.

**Ten forms, and a field is practised the way it is worked.** Explain it in
your own words, predict what happens, fix the bug, finish the code, write it,
make the call, tell two things apart, build something small, go and find out,
work out what is wrong. Each path declares which suit it — a networking topic
is never asked to complete code, and UI/UX is never asked to predict output —
and the declaration is checked at boot. **Nothing is multiple choice.** Four
options in front of a question tests recognition, and recognition is the
easiest thing in the world to mistake for understanding.

**Difficulty is a reading, and it says so.** It moves on what somebody said
about their experience, what they said about this topic, how the last few
attempts went, and what Aria has noticed them struggling with. When it moves,
the challenge carries the sentence explaining why — *"You said this one still
feels shaky, so this is pitched gently."* And when nothing moved it, it says
nothing, including when a reading pushed past the floor or the ceiling: an
explanation has to be true of the result, not of the intention. The form has to
carry the difficulty too — "build something small" is never a gentle warm-up,
however gently it is worded.

**Hints are a ladder, and only one rung is ever in the page.** Four are written
with the challenge, which is what makes them staged: they are about *this*
exercise, they are ready instantly, and they cannot drift into a different
reading of the question later. But they live on the server and are handed over
one at a time as they are asked for — a nudge, a stronger hint, most of the way
there, then the explanation. Four staged hints delivered together are one hint.
What a good answer contains never leaves the server at all.

**Marking teaches.** Aria is told, in as many words, never to answer with just
"Correct" — say what they got and the part that is actually interesting about
it; when they are wrong be exact about where and why and stop there. She marks
what was actually said rather than what she hoped for, and she is told not to
mention hints or hold them against anybody.

**Asking to be shown is not failing.** Once the ladder is spent there is no
fifth nudge, because a fifth nudge would be a pretence — there is a
walkthrough, and it is recorded as its own outcome rather than as a wrong
answer. A progress page that treats asking for help as a mistake teaches people
not to ask.

---

## Progress

Every number on this page is a count of rows that exist because somebody did
something. There is no score, no level, no percentage, no points and no stored
streak counter — nothing that can drift from the thing it claims to measure, and
nothing worth optimising.

**Three kinds of claim, kept apart all the way to the screen:**

| | Where it comes from |
| --- | --- |
| **What you said** | Confidence typed in by the person. Theirs to change at any time. |
| **What you showed** | How attempts at practice were actually marked. Evidence of the attempts, not a measure of the person. |
| **What Aria noticed** | Readings from conversation, held as lightly as they were formed. |

Three columns, three headings, three explanations of where the evidence came
from. They are never merged and never averaged, because a figure blending a
feeling on a Tuesday with two marked exercises and a guess would mean nothing at
all — and the spec for this app is explicit that they must not be blurred.

**Practice is reported as what happened.** "Four landed, two came close, one you
asked to be walked through" describes seven events; "71%" is a claim about
somebody's ability made out of seven data points.

**Firsts are derived, not awarded.** Nothing is written when a milestone
happens, so nothing can be missed by a bug in the code meant to notice it and
nothing needs backfilling for people who did the thing before the feature
existed. They are shown as a date and a line — no badge, no confetti, and none
for turning up. A streak is reported only past three days, and never as
something to protect: nobody is told they are about to lose anything.

**Recent activity is one query across five tables.** The record already exists
in each place; duplicating it into an events table would only give it a second
chance to be wrong.

---

## Build

A workspace with the three areas a workspace needs — what is in the project,
what you are looking at, and Aria — built out of the same cream, type and
corners as the rest of the app rather than as a copy of an IDE.

**Starting something.** You say what you want to build; Aria comes back with a
proposal — a name, a goal in your words, what it is made from, the files with
one line each on what lives in them, and the order to do them in, plus anything
she had to simplify. Nothing exists until you agree. Agreeing writes the files,
each holding a comment saying what it is for and nothing else: a file full of
invented code nobody asked for is worse than an empty one.

**Three ways of working, and they differ by permission rather than by tone.**

| | |
| --- | --- |
| **Teach me** | You write it. She has no tool that writes — not a request in a prompt, the tools are not in the list she is given, and the dispatcher refuses them again if one is called anyway. |
| **With me** | The default. You each take a piece; she does one thing and says what she did. |
| **For me** | She does the implementing and explains the decisions that would matter to somebody reading the code later. |

**An orchestration loop, not an agent framework.** She is given the file list
and seven deterministic tools — list, read, read the last run's output, write,
patch, rename, delete — and asked one question at a time; when she asks for a
tool it runs here and the result goes back. There is no planner agent, no
critic agent and no reviewer agent, because none of them would make the answer
better: they would make it longer, less predictable and several times the cost.
The one thing the loop genuinely buys is that she can look at the actual files
before changing them.

**She cannot overwrite a file she has not read this turn.** That is the whole
answer to "avoid blindly replacing entire projects": enforced rather than
requested, with a refusal that tells her to look first. `patch_file` replaces
one exact run of text and refuses when it appears twice, because an ambiguous
edit is a wrong edit.

**Her work is undoable in one press.** Every change is recorded with what was
there before, under one batch per turn. That is what makes it reasonable to let
her write at all: somebody who can put it back does not have to read every edit
before allowing it. The workspace shows her steps as they happen, names the
files that changed, and leaves the explaining to her prose — one or two
sentences, not a log.

### Running it

Web projects run **in the browser, in a sandboxed frame**. The files are
assembled into one document here — parsed with `DOMParser` rather than picked
apart with regular expressions, because it is HTML somebody else wrote — and
handed to an `<iframe sandbox="allow-scripts">`. No `allow-same-origin`, so the
frame has an opaque origin and cannot reach the page, its cookies or its
storage; and a `Content-Security-Policy` inside it blocks the network entirely.
The interface says so where you can read it rather than burying it.

**The server never executes a project.** Not in a child process, not in a
worker, not with a timeout around it. There is nothing for it to execute: the
files are rows in a table.

What the project prints comes back out over `postMessage` — console output and
uncaught errors — and is filed with the project so that Aria can be asked to
read it. That is the difference between "something is wrong" and "the console
says `nope` is not defined on line 25", and it is what makes debugging together
possible. She reads it through a tool rather than having it stuffed into every
prompt, and she is told plainly that **she does not run anything** — if the
output is empty she asks you to run it rather than guessing at what it said.

The honest limit: this covers plain HTML, CSS and JavaScript with no build step
and no dependencies. A project in another stack can be created, edited and read
by Aria, but Aria will not pretend to run it.

---

## Projects

A Build session is a conversation with files attached. A project is what that
becomes when you close the tab and come back a fortnight later, and the
difference between the two is entirely in what survives.

**Where it is up to.** Six words — planning, building, debugging, polishing,
complete, paused — chosen because they are what somebody would say about their
own project. Nothing is a gate: nothing is blocked by being in one of them, and
a project can go from complete back to debugging on a Tuesday, because that is
what happens. Aria proposes one from what actually just happened; the moment you
set it yourself that is the answer, and she stops proposing. Being told a
project is paused and having it announce itself as building again is software
not listening, and it is prevented in the storage layer rather than in a prompt.

**What you were in the middle of.** One line — "Getting notes to survive a
reload" — recorded by Aria at the end of a turn and shown on the card, in the
rail and on Home. It is the whole reason coming back to a project is possible
rather than a re-read of everything.

**What she knows about the project.** A separate table from what she knows about
the person, and separate for the same reason it is shown in a separate panel:
these facts belong to this project. Where the data lives, what was decided, the
convention being followed, what is known to be wrong, what is next. They travel
into every build turn in that project, so a decision settled in the first session
is not taken again from scratch in the third — and they travel nowhere else.

Two things make that last part structural rather than careful. Nothing reads the
table without a project id, and a project id cannot be obtained without its
owner's session. So "Aria mentions your expense tracker while you are asking
about something unrelated" is not a bug being avoided; there is no code path
that does it. Anything she has wrong can be removed in one press, which matters
more than it looks: a wrong fact about a project is worse than a missing one,
because the next thing she builds sits on top of it.

**A guess is never shown as a fact.** Confidence is carried from the note-taking
pass through to the panel, and a low-confidence fact is marked as uncertain both
on screen and in what she is told at the start of the next turn.

**What has happened to it.** The handful of moments somebody would actually
recount — it started, a file appeared, a feature landed, a bug went, the shape
changed, the status moved — and not the turn-by-turn account, which is the build
conversation and is already there. Most build turns produce nothing here. A
history that records everything is the conversation again with worse formatting.

The mechanical moments are recorded where they plainly happen. The judged ones —
a feature working, a real bug going away — come from Aria's note-taking pass,
which runs **after her reply has been sent**, never throws, and is gated so that
a turn where she read two files and answered a question does not cost a model
call at all.

**Coming back.** Opening a project restores its files, its build conversation,
the last run's output, what she knows, what has happened, and the file you had
open. That last one is small and is the difference between coming back to a
project and coming back to a directory listing.

**No project-management clutter.** No progress bar, because there is no number
that could honestly go in one. No assignee, priority, due date or sprint,
because this is somebody's own workshop. Every number on a project card is a
count of rows that exist because somebody did something.

### Everything leads into building

Explore, Learn and Chat are not separate products that happen to share a rail.

| From | What it offers |
| --- | --- |
| **Chat** | When somebody plainly says they want to build something, the reply carries an offer to turn it into a project. Attached to that one reply — not a banner that follows them down the thread, and it does not ask twice. |
| **Learn** | A finished topic offers a small build using it. An offer, not a step: the path is complete without it. |
| **Explore** | A field offers a small project in it. Reading about a field tells you what it sounds like; an afternoon of doing a piece of it tells you what it feels like, which is the question Explore is for. |

All three carry a reference and nothing else — a topic id, a field id, a
conversation id. **The sentence Build opens with is composed on the server** from
the thing they were looking at: the catalogue's own words for a field or topic,
and for a conversation, their own words read back out of their own conversation.
If the browser sent the sentence, the wording that steers a whole project's plan
would be whatever a request body happened to contain, and "carry appropriate
context" would mean "carry whatever you are handed".

Accepting still creates nothing. It fills in the box and drafts a plan; the plan
is read, argued with or dropped, exactly as if it had been typed.

A reference that no longer resolves — a deleted conversation, a retired field —
opens Build the way it always opens, with no error and nobody told off.

---

## Design system

All visual decisions live in `css/variables.css`. Nothing downstream hard-codes
a colour, radius or duration.

| Token | Value | Used for |
| --- | --- | --- |
| `--cream` | `#F1EDE3` | the page itself |
| `--surface` | `#FAF8F2` | cards on cream |
| `--ink` | `#161613` | headlines, dark sections, primary buttons |
| `--lime` | `#D4FA5C` | Explore, and Aria's own mark |
| `--mint` | `#B8E7D1` | Learn |
| `--coral` | `#F5644F` | Build |
| `--blue` | `#4A5CF5` | links, focus rings, Aria's signals |

Type is one grotesque family in two optical sizes — Inter Tight for display,
Inter for reading. Both are self-hosted as variable woff2 rather than linked
from a CDN, so the pages have no external runtime dependency at all and the
approved typography always renders. A system fallback stack is still declared,
so the layout holds even if a font file fails to load.

The three accents each belong to one pillar and are used as flat blocks. There
are no gradients, glows or glass surfaces anywhere in the stylesheet.

### Aria's presence

Aria is represented by a soft lime tile, not a robot and not a sparkle. The same
mark carries her state: `data-state="listening"` breathes, `data-state="thinking"`
slowly changes shape. Both stop entirely under `prefers-reduced-motion: reduce`.

---

## Navigation and state

The application shell is a single page. Sections are addressed by hash route —
`#/home`, `#/chat`, `#/explore`, `#/learn`, `#/build`, `#/progress`,
`#/projects`, `#/settings` — and an unrecognised route falls back to Home.

Every view stays in the DOM. Navigating toggles which one is visible and nothing
else, so scroll position, typed text and any other in-page state survive moving
between sections and coming back.

Forms are held in place deliberately: they call `preventDefault()`, validate,
submit over `fetch`, and answer in place. The page never reloads and nothing
typed is lost, whether the answer is a field error or a new account.

---

## What works today

- The landing page, both account screens and the application shell.
- Real accounts: sign up, sign in, sign out, sessions that survive a restart.
- Onboarding, saved answer by answer — leaving halfway through and coming back
  tomorrow resumes on the same question.
- A Home that greets you by name and reads your profile back to you, and a
  Settings page where every part of it can be changed — including the address
  you sign in with, behind your password.
- Real conversations with Aria, streamed as she writes, saved per person and
  picked up where you left them. She is told who she is talking to, so the same
  question gets a different answer for a beginner than for someone experienced.
- Memory that outlives a conversation, with a panel in Settings where every
  piece of it can be read, corrected, forgotten or cleared.
- Explore: thirty-four fields of technology, searchable, connected to each
  other, with somewhere to stand on each and a route straight into a
  conversation about any of them.
- Learn: eight structured paths built from ninety-eight written topics, started
  at a point that depends on your experience, taught by Aria in whichever way
  makes them land, and resumable — stop mid-path, close the tab, sign back in
  tomorrow and Home tells you where you stopped.
- Practice: exercises written for you in whichever of ten forms suits the topic,
  at a difficulty that moves with what you have shown and says why, with hints
  that arrive one rung at a time and marking that teaches instead of scoring.
- Progress: what you actually did, with what you said about yourself, what you
  showed, and what Aria noticed kept in three separate columns.
- Build: real projects with real files, planned with Aria before anything is
  written, edited by either of you, run in a sandboxed frame whose output she
  can read, and undoable in one press.
- Projects that persist: where each one is up to, what you were in the middle
  of, what Aria knows about *that project* and nowhere else, and the handful of
  things that have actually happened to it. Reopening restores the files, the
  conversation, the last run and the file you had open.
- Explore, Learn and Chat all lead into building. A field offers a project in
  it, a finished topic offers a small build using it, and saying you want to
  build something gets an offer to turn it into one — each opening Build with a
  sentence composed on the server from what you were actually looking at.

## What does not work yet

Build runs plain HTML, CSS and JavaScript. Anything else can be written and
read and discussed, and Aria says plainly that she cannot run it rather than
pretending. There is no package manager, no terminal and no network from
inside a project, and she is told all three so she does not describe the
workspace wrongly.

Learn's *Build something with it* lesson is still a conversation rather than a
workspace: inside a lesson Aria has no tools, and she says so rather than
producing output as though she had run something. The route into a real
workspace is the offer at the end of the topic, which opens Build with the
topic already written into it.

Aria carries what she has noticed about you between conversations, but not the
transcripts themselves: she can know you are learning Python without being able
to quote the exchange where you said so.

---

## Accessibility

- Semantic landmarks, a skip link, and one `h1` per page.
- Visible focus rings on every interactive element, via `:focus-visible`.
- Rail state exposed through `aria-expanded` and `aria-current`; option controls
  through `aria-pressed`; validation errors through `role="alert"` and
  `aria-invalid`; save confirmations through `aria-live`.
- Full support for `prefers-reduced-motion: reduce`.
- Layout works from wide desktop down to narrow phone widths; desktop is the
  primary experience.
