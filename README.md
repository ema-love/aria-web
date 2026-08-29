# Aria

**Explore. Learn. Build.**

Aria is a technology exploration, learning and building companion — a place to
work out which part of tech is yours, understand it properly, and make something
real with it.

This repository is the front end of that product, written in plain HTML, CSS and
JavaScript. No frameworks, no build step, no bundler, no CSS toolkit.

---

## Running it

There is nothing to install and nothing to compile. Any static file server will
do:

```bash
# from the repository root
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Opening `index.html` directly from the filesystem mostly works, but a server is
recommended so that relative paths and the web font behave exactly as they will
in production.

**Requirements:** a current version of Chrome, Safari, Firefox or Edge. No
Node.js is required to run the site.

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
│   └── app.html          Application shell (Home, Chat, Explore, Learn,
│                         Build, Progress, Projects, Settings)
│
├── css/
│   ├── reset.css         Small opinionated baseline
│   ├── fonts.css         @font-face for the two self-hosted typefaces
│   ├── variables.css     Design tokens — colour, type, space, radius, motion
│   ├── components.css    Shared pieces: buttons, fields, cards, empty states
│   ├── style.css         Public site — landing and account screens
│   └── app.css           Application shell — rail, top bar, views
│
├── js/
│   ├── site.js           Landing page: sticky header, scroll reveals, anchors
│   ├── auth.js           Account forms: in-place validation, no navigation
│   └── app.js            Shell: hash router, rail drawer, composer, greeting
│
└── assets/
    ├── fonts/            Inter and Inter Tight (woff2, SIL OFL)
    ├── icons/            Wordmark and favicon
    └── images/
```

`css/app.css` and the split of `js/` into three files are small extensions of
the structure in the product specification. Both exist for the same reason:
keeping the application shell's styles and behaviour separate from the public
site's makes each file short enough to read in one sitting.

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
slowly changes shape. Both animations stop entirely under
`prefers-reduced-motion: reduce`.

---

## Navigation and state

The application shell is a single page. Sections are addressed by hash route —
`#/home`, `#/chat`, `#/explore`, `#/learn`, `#/build`, `#/progress`,
`#/projects`, `#/settings` — and an unrecognised route falls back to Home.

Every view stays in the DOM. Navigating toggles which one is visible and nothing
else, so scroll position, typed text and any other in-page state survive moving
between sections and coming back.

Forms are held in place deliberately:

- the account forms call `preventDefault()` on submit, validate in place, and
  answer with an inline notice — the URL never changes and nothing typed is lost;
- forms inside the shell are marked `data-inert-form` and never submit, so a
  stray Enter keypress cannot reload the page.

---

## What works today

- The complete landing page, both account screens and the application shell.
- Client-side validation on the account forms.
- Hash routing, a responsive rail that becomes a drawer, keyboard navigation,
  focus management and a time-aware greeting.

## What does not work yet

Aria's conversation, accounts, onboarding, the Explore map, learning paths,
progress and the build workspace are not implemented. Nowhere in the interface
pretends otherwise — each of those areas shows an honest empty state describing
what will live there.

There is no backend and no database in this repository yet, so nothing entered
into a form is stored or sent anywhere.

---

## Accessibility

- Semantic landmarks, a skip link, and one `h1` per page.
- Visible focus rings on every interactive element, via `:focus-visible`.
- Rail state exposed through `aria-expanded` and `aria-current`; validation
  errors announced through `role="alert"` and `aria-invalid`.
- Full support for `prefers-reduced-motion: reduce`.
- Layout works from wide desktop down to narrow phone widths; desktop is the
  primary experience.
