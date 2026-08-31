'use strict';

/**
 * Aria — the map of technology
 *
 * The field catalogue, assembled from the content files and checked at boot.
 *
 * Relationships are declared once and made symmetric here: if backend says it
 * overlaps with devops, devops shows backend too. Nobody has to remember to
 * write it twice, and the map cannot end up disagreeing with itself.
 */

const SOURCES = [
  require('./content/fields-software'),
  require('./content/fields-infrastructure'),
  require('./content/fields-security'),
  require('./content/fields-data'),
  require('./content/fields-product'),
  require('./content/fields-interactive'),
  require('./content/fields-physical'),
  require('./content/fields-quality')
];

/** The order categories are shown in — roughly, most to least familiar. */
const CATEGORY_ORDER = [
  'Software',
  'Infrastructure',
  'Security',
  'Data & Intelligence',
  'Product & Experience',
  'Interactive Technology',
  'Physical Computing',
  'Quality & Communication'
];

const FIELDS = [];
const BY_ID = new Map();

for (const group of SOURCES) {
  for (const field of group) {
    if (BY_ID.has(field.id)) throw new Error(`Two fields share the id "${field.id}".`);
    BY_ID.set(field.id, field);
    FIELDS.push(field);
  }
}

/* ---- Relationships ---------------------------------------------------
   Declared one way in the content, resolved both ways here. A reference to
   a field that does not exist is a content mistake, and it is better to
   hear about it at boot than to serve a dead link. */

const RELATED = new Map(FIELDS.map((f) => [f.id, new Set()]));

for (const field of FIELDS) {
  for (const other of field.overlaps || []) {
    if (!BY_ID.has(other)) {
      throw new Error(`Field "${field.id}" overlaps with "${other}", which does not exist.`);
    }
    RELATED.get(field.id).add(other);
    RELATED.get(other).add(field.id);
  }
}

const CATEGORIES = CATEGORY_ORDER.filter((name) =>
  FIELDS.some((f) => f.category === name)
);

for (const field of FIELDS) {
  if (CATEGORIES.indexOf(field.category) === -1) {
    throw new Error(`Field "${field.id}" is in unknown category "${field.category}".`);
  }
}

/* ---- Reading ---------------------------------------------------------- */

/** The short form, for the directory. */
function summary(field) {
  return {
    id: field.id,
    name: field.name,
    category: field.category,
    tagline: field.tagline
  };
}

/** Everything, for one field's page, with its relationships resolved. */
function detail(id) {
  const field = BY_ID.get(id);
  if (!field) return null;

  return Object.assign({}, field, {
    overlaps: undefined,
    related: Array.from(RELATED.get(id)).map((other) => summary(BY_ID.get(other)))
  });
}

function list() {
  return FIELDS.map(summary);
}

function exists(id) {
  return BY_ID.has(id);
}

function get(id) {
  return BY_ID.get(id) || null;
}

function relatedIds(id) {
  return Array.from(RELATED.get(id) || []);
}

/**
 * Search indexes, built once at boot.
 *
 * Kept in three tiers rather than one blob so that a term can be weighted by
 * where it was found. "Python" ought to surface the fields people write
 * Python in, not every field whose prose happens to mention it.
 */
const lower = (parts) => parts.filter(Boolean).join(' ').toLowerCase();

const INDEX = new Map(
  FIELDS.map((field) => [
    field.id,
    {
      name: field.name.toLowerCase(),
      // Concrete nouns: languages, tools, role titles.
      concrete: lower([
        (field.languages || []).join(' '),
        (field.tools || []).join(' '),
        (field.roles || []).join(' ')
      ]),
      prose: lower([field.tagline, field.what, (field.skills || []).join(' ')])
    }
  ])
);

/**
 * Search across the whole map.
 *
 * A name match outranks a match buried in the prose, so typing "go" finds Go
 * as a language rather than every field with "going" in a sentence.
 */
function search(query) {
  const terms = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9+#/]+/)
    .filter((word) => word.length > 1);

  if (!terms.length) return list();

  // Whole words only. Without this, "rust" matches "trust" and the map
  // starts recommending Product Management to people learning systems
  // programming.
  const patterns = terms.map(
    (term) => new RegExp('(^|[^a-z0-9+#])' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9+#])')
  );

  return FIELDS.map((field) => {
    const index = INDEX.get(field.id);
    const category = field.category.toLowerCase();

    let score = 0;
    for (const pattern of patterns) {
      if (pattern.test(index.name)) score += 10;
      if (pattern.test(index.concrete)) score += 6;
      if (pattern.test(category)) score += 4;
      if (pattern.test(index.prose)) score += 1;
    }

    return { field, score };
  })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.field.name.localeCompare(b.field.name))
    .map((row) => summary(row.field));
}

module.exports = {
  CATEGORIES,
  list,
  detail,
  summary,
  search,
  exists,
  get,
  relatedIds,
  count: FIELDS.length
};
