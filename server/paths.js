'use strict';

/**
 * Aria — the curriculum
 *
 * Learning paths, assembled from the content files and checked at boot.
 *
 * The shape is Path → Module → Topic. Modules carry a depth so that where a
 * person starts can depend on what they already know, and topics carry the
 * curated ground Aria teaches on top of — she adapts the explanation, she does
 * not invent the syllabus.
 *
 * Everything here is the same for everybody. What is personal lives in
 * learning.js, which is where progress and position are kept.
 */

const fields = require('./fields');
const { TYPE_IDS } = require('./content/challenge-types');
const { CATALOGUE } = require('./validate');

const SOURCES = [
  require('./content/paths-foundations'),
  require('./content/paths-languages'),
  require('./content/paths-systems'),
  require('./content/paths-design')
];

/** Modules are graded, so a path can start in different places for different people. */
const DEPTHS = ['ground', 'core', 'deeper'];

/**
 * The lowest depth worth showing someone, by how much they say they have done.
 *
 * This is a suggestion and is presented as one — the earlier modules stay open
 * and say what they assume. Someone who calls themselves advanced and then
 * discovers a gap should not have to lie to the questionnaire to get at it.
 */
const FLOOR_BY_EXPERIENCE = {
  new: 'ground',
  beginner: 'ground',
  some: 'core',
  intermediate: 'core',
  advanced: 'deeper'
};

const PATHS = [];
const BY_ID = new Map();

/* ------------------------------------------------------------------ *
 * Assembly and checking
 *
 * A dangling reference is a content mistake, and it is better to hear about
 * it at boot than to serve a broken lesson. Everything below throws.
 * ------------------------------------------------------------------ */

const INTEREST_IDS = new Set(CATALOGUE.interests.map((option) => option.id));
const GOAL_IDS = new Set(CATALOGUE.goals.map((option) => option.id));

for (const group of SOURCES) {
  for (const path of group) {
    if (BY_ID.has(path.id)) throw new Error(`Two learning paths share the id "${path.id}".`);
    BY_ID.set(path.id, path);
    PATHS.push(path);
  }
}

for (const path of PATHS) {
  for (const fieldId of path.fields || []) {
    if (!fields.exists(fieldId)) {
      throw new Error(`Path "${path.id}" claims field "${fieldId}", which does not exist.`);
    }
  }

  for (const id of path.interests || []) {
    if (!INTEREST_IDS.has(id)) {
      throw new Error(`Path "${path.id}" claims interest "${id}", which is not an option.`);
    }
  }

  for (const id of path.goals || []) {
    if (!GOAL_IDS.has(id)) {
      throw new Error(`Path "${path.id}" claims goal "${id}", which is not an option.`);
    }
  }

  for (const other of path.prerequisites || []) {
    if (!BY_ID.has(other)) {
      throw new Error(`Path "${path.id}" needs "${other}" first, which does not exist.`);
    }
  }

  // A path with no practice forms is a path nobody can practise, and a form
  // that does not exist would fail at the moment somebody asked for it.
  if (!path.challenges || !path.challenges.length) {
    throw new Error(`Path "${path.id}" declares no challenge forms.`);
  }

  for (const form of path.challenges) {
    if (TYPE_IDS.indexOf(form) === -1) {
      throw new Error(`Path "${path.id}" uses unknown challenge form "${form}".`);
    }
  }

  const moduleIds = new Set();
  const topicIds = new Set();

  if (!path.modules || !path.modules.length) {
    throw new Error(`Path "${path.id}" has no modules.`);
  }

  for (const unit of path.modules) {
    if (moduleIds.has(unit.id)) {
      throw new Error(`Path "${path.id}" has two modules called "${unit.id}".`);
    }
    moduleIds.add(unit.id);

    if (DEPTHS.indexOf(unit.depth) === -1) {
      throw new Error(`Module "${path.id}/${unit.id}" has unknown depth "${unit.depth}".`);
    }

    if (!unit.topics || !unit.topics.length) {
      throw new Error(`Module "${path.id}/${unit.id}" has no topics.`);
    }

    for (const topic of unit.topics) {
      if (topicIds.has(topic.id)) {
        throw new Error(`Path "${path.id}" has two topics called "${topic.id}".`);
      }
      topicIds.add(topic.id);

      // A topic with no ground of its own is a topic that says nothing when
      // the model is unreachable.
      if (!topic.idea || topic.idea.length < 80) {
        throw new Error(`Topic "${path.id}/${topic.id}" has no explanation of its own.`);
      }
      if (!topic.check) {
        throw new Error(`Topic "${path.id}/${topic.id}" has no check question.`);
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * Order
 *
 * The path read start to finish, flattened once. Everything that needs to
 * say "what comes next" reads this rather than walking the tree again.
 * ------------------------------------------------------------------ */

const SEQUENCE = new Map();

for (const path of PATHS) {
  const order = [];

  path.modules.forEach((unit, moduleIndex) => {
    unit.topics.forEach((topic) => {
      order.push({
        topic_id: topic.id,
        module_id: unit.id,
        module_name: unit.name,
        module_index: moduleIndex,
        depth: unit.depth,
        name: topic.name
      });
    });
  });

  SEQUENCE.set(path.id, order);
}

/* ------------------------------------------------------------------ *
 * Reading
 * ------------------------------------------------------------------ */

/** The short form, for a card. */
function summary(path) {
  return {
    id: path.id,
    name: path.name,
    kind: path.kind,
    tagline: path.tagline,
    modules: path.modules.length,
    topics: SEQUENCE.get(path.id).length,
    fields: (path.fields || []).slice()
  };
}

function list() {
  return PATHS.map(summary);
}

function get(id) {
  return BY_ID.get(id) || null;
}

function exists(id) {
  return BY_ID.has(id);
}

function sequence(pathId) {
  return SEQUENCE.get(pathId) || [];
}

/** The forms of practice this path is written to support. */
function challengeForms(pathId) {
  const path = get(pathId);
  return path ? (path.challenges || []).slice() : [];
}

function topicCount(pathId) {
  return sequence(pathId).length;
}

/** Everything about one path, with prerequisites and fields resolved. */
function detail(id) {
  const path = get(id);
  if (!path) return null;

  return {
    id: path.id,
    name: path.name,
    kind: path.kind,
    tagline: path.tagline,
    about: path.about,
    outcome: path.outcome,
    suits: (path.suits || []).slice(),
    fields: (path.fields || [])
      .map((fieldId) => fields.summary(fields.get(fieldId)))
      .filter(Boolean),
    prerequisites: (path.prerequisites || []).map((other) => summary(get(other))),
    modules: path.modules.map((unit) => ({
      id: unit.id,
      name: unit.name,
      depth: unit.depth,
      summary: unit.summary,
      skippable_if: unit.skippableIf || null,
      topics: unit.topics.map((topic) => ({
        id: topic.id,
        name: topic.name
      }))
    }))
  };
}

/**
 * One topic, with enough of its surroundings to be taught and navigated.
 * Returns null for a topic that is not in that path — which is also the answer
 * for a topic id somebody made up.
 */
function topic(pathId, topicId) {
  const path = get(pathId);
  if (!path) return null;

  const order = sequence(pathId);
  const at = order.findIndex((entry) => entry.topic_id === topicId);
  if (at === -1) return null;

  const unit = path.modules.find((m) => m.id === order[at].module_id);
  const found = unit.topics.find((t) => t.id === topicId);

  return {
    path: { id: path.id, name: path.name, kind: path.kind },
    module: {
      id: unit.id,
      name: unit.name,
      depth: unit.depth,
      summary: unit.summary
    },
    topic: {
      id: found.id,
      name: found.name,
      idea: found.idea,
      check: found.check,
      keywords: (found.keywords || []).slice()
    },
    position: { index: at, total: order.length },
    previous: at > 0 ? order[at - 1] : null,
    next: at < order.length - 1 ? order[at + 1] : null
  };
}

/**
 * Where this person is suggested to begin.
 *
 * Skipping is offered, never imposed: the earlier modules stay in the path and
 * say what they assume, so "I know a few things" does not quietly hide the
 * three things they turned out not to know.
 */
function suggestedStart(pathId, experience) {
  const order = sequence(pathId);
  if (!order.length) return null;

  const floor = FLOOR_BY_EXPERIENCE[experience];
  if (!floor) return order[0];

  const wanted = DEPTHS.indexOf(floor);
  const match = order.find((entry) => DEPTHS.indexOf(entry.depth) >= wanted);

  // Someone advanced looking at a path with no deeper modules still has to
  // start somewhere.
  return match || order[0];
}

/** Which modules this person is being invited to skip, and on what grounds. */
function skippable(pathId, experience) {
  const path = get(pathId);
  if (!path) return [];

  const floor = FLOOR_BY_EXPERIENCE[experience];
  if (!floor) return [];

  const wanted = DEPTHS.indexOf(floor);

  return path.modules
    .filter((unit) => DEPTHS.indexOf(unit.depth) < wanted && unit.skippableIf)
    .map((unit) => unit.id);
}

/* ------------------------------------------------------------------ *
 * Search
 *
 * Same weighting idea as the map of technology: a name match outranks a term
 * buried in a topic, and matching is on whole words so "go" does not find
 * "going".
 * ------------------------------------------------------------------ */

const lower = (parts) => parts.filter(Boolean).join(' ').toLowerCase();

const INDEX = new Map(
  PATHS.map((path) => {
    const topics = [];
    const keywords = [];

    for (const unit of path.modules) {
      topics.push(unit.name, unit.summary);
      for (const item of unit.topics) {
        topics.push(item.name);
        keywords.push((item.keywords || []).join(' '));
      }
    }

    return [
      path.id,
      {
        name: path.name.toLowerCase(),
        keywords: lower(keywords),
        topics: lower(topics),
        prose: lower([path.tagline, path.about, path.outcome])
      }
    ];
  })
);

function search(query) {
  const terms = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9+#/]+/)
    .filter((word) => word.length > 1);

  if (!terms.length) return list();

  const patterns = terms.map(
    (term) =>
      new RegExp(
        '(^|[^a-z0-9+#])' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9+#])'
      )
  );

  return PATHS.map((path) => {
    const index = INDEX.get(path.id);
    let score = 0;

    for (const pattern of patterns) {
      if (pattern.test(index.name)) score += 10;
      if (pattern.test(index.keywords)) score += 6;
      if (pattern.test(index.topics)) score += 3;
      if (pattern.test(index.prose)) score += 1;
    }

    return { path, score };
  })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.path.name.localeCompare(b.path.name))
    .map((row) => summary(row.path));
}

/** The paths that lead into a field, for the bridge from Explore. */
function forField(fieldId) {
  return PATHS.filter((path) => (path.fields || []).indexOf(fieldId) !== -1).map(summary);
}

module.exports = {
  DEPTHS,
  FLOOR_BY_EXPERIENCE,
  list,
  get,
  exists,
  detail,
  summary,
  topic,
  sequence,
  challengeForms,
  topicCount,
  suggestedStart,
  skippable,
  search,
  forField,
  count: PATHS.length
};
