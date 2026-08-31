'use strict';

/**
 * Aria — option catalogue and input validation
 *
 * Every choice Aria offers is listed here once. The browser renders its chips
 * from this same catalogue (served at GET /api/options), so the two can never
 * drift, and every write is checked against it again on the server — the
 * client's copy is a convenience, never an authority.
 */

/* ------------------------------------------------------------------ *
 * Catalogue
 * ------------------------------------------------------------------ */

const EXPERIENCE = [
  { id: 'new',          label: 'Completely new',      hint: 'Never written a line of anything.' },
  { id: 'beginner',     label: 'Beginner',            hint: 'Made a start, still finding my feet.' },
  { id: 'some',         label: 'I know a few things', hint: 'Some pieces click, plenty do not.' },
  { id: 'intermediate', label: 'Intermediate',        hint: 'Comfortable building, still filling gaps.' },
  { id: 'advanced',     label: 'Advanced',            hint: 'Experienced, here for something specific.' }
];

const GOALS = [
  { id: 'explore-tech',        label: 'Explore tech' },
  { id: 'learn-programming',   label: 'Learn programming' },
  { id: 'build-projects',      label: 'Build projects' },
  { id: 'prepare-school',      label: 'Prepare for school' },
  { id: 'prepare-certs',       label: 'Prepare for certifications' },
  { id: 'improve-skills',      label: 'Improve skills' },
  { id: 'explore-career',      label: 'Explore a tech career' },
  { id: 'build-portfolio',     label: 'Build a portfolio' },
  { id: 'experiment',          label: 'Experiment' },
  { id: 'other',               label: 'Something else' }
];

/** Grouped only so a 26-item list stays scannable; the value stored is the id. */
const INTERESTS = [
  { id: 'software-engineering', label: 'Software Engineering', group: 'Software' },
  { id: 'frontend',             label: 'Frontend',             group: 'Software' },
  { id: 'backend',              label: 'Backend',              group: 'Software' },
  { id: 'full-stack',           label: 'Full Stack',           group: 'Software' },
  { id: 'mobile',               label: 'Mobile Development',   group: 'Software' },

  { id: 'cloud',                label: 'Cloud',                group: 'Infrastructure' },
  { id: 'devops',               label: 'DevOps',               group: 'Infrastructure' },
  { id: 'sre',                  label: 'SRE',                  group: 'Infrastructure' },
  { id: 'networking',           label: 'Networking',           group: 'Infrastructure' },

  { id: 'cybersecurity',        label: 'Cybersecurity',        group: 'Security' },

  { id: 'data-analytics',       label: 'Data Analytics',       group: 'Data & Intelligence' },
  { id: 'data-science',         label: 'Data Science',         group: 'Data & Intelligence' },
  { id: 'ai',                   label: 'AI',                   group: 'Data & Intelligence' },
  { id: 'machine-learning',     label: 'Machine Learning',     group: 'Data & Intelligence' },

  { id: 'ui-ux',                label: 'UI/UX',                group: 'Product & Experience' },
  { id: 'product-design',       label: 'Product Design',       group: 'Product & Experience' },

  { id: 'game-development',     label: 'Game Development',     group: 'Interactive' },
  { id: 'ar-vr',                label: 'AR/VR',                group: 'Interactive' },

  { id: 'robotics',             label: 'Robotics',             group: 'Physical Computing' },
  { id: 'embedded',             label: 'Embedded Systems',     group: 'Physical Computing' },
  { id: 'iot',                  label: 'IoT',                  group: 'Physical Computing' },
  { id: 'hardware',             label: 'Hardware',             group: 'Physical Computing' },

  { id: 'qa',                   label: 'QA',                   group: 'Quality & Communication' },
  { id: 'technical-writing',    label: 'Technical Writing',    group: 'Quality & Communication' },
  { id: 'developer-relations',  label: 'Developer Relations',  group: 'Quality & Communication' },

  { id: 'not-sure',             label: "I'm not sure yet",     group: 'Still deciding' }
];

const LEARNING_PREFERENCE = [
  { id: 'build-first',   label: 'Build first, explain while we go' },
  { id: 'explain-first', label: 'Explain first, then let me try' },
  { id: 'examples',      label: 'Show me examples' },
  { id: 'challenges',    label: 'Give me challenges' },
  { id: 'mix',           label: 'Mix everything' },
  { id: 'not-sure',      label: "I'm not sure yet" }
];

/** Primary direction is one interest, or an explicit refusal to pick one. */
const STILL_EXPLORING = 'still-exploring';

const PRIMARY_FIELDS = [
  { id: STILL_EXPLORING, label: "I'm still exploring" }
].concat(
  INTERESTS.filter((i) => i.id !== 'not-sure').map((i) => ({ id: i.id, label: i.label }))
);

const ONBOARDING_STEPS = 5;

const CATALOGUE = {
  experience: EXPERIENCE,
  goals: GOALS,
  interests: INTERESTS,
  learningPreference: LEARNING_PREFERENCE,
  primaryField: PRIMARY_FIELDS,
  onboardingSteps: ONBOARDING_STEPS
};

const idsOf = (list) => new Set(list.map((item) => item.id));

const VALID = {
  experience: idsOf(EXPERIENCE),
  goals: idsOf(GOALS),
  interests: idsOf(INTERESTS),
  learning_preference: idsOf(LEARNING_PREFERENCE),
  primary_field: idsOf(PRIMARY_FIELDS)
};

/* ------------------------------------------------------------------ *
 * Account fields
 * ------------------------------------------------------------------ */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const NAME_MAX = 60;
const EMAIL_MAX = 254;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

function validateName(value) {
  if (typeof value !== 'string') return { error: 'Aria needs something to call you.' };

  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length < 2) return { error: 'That name is a little too short.' };
  if (name.length > NAME_MAX) return { error: `Names top out at ${NAME_MAX} characters.` };

  return { value: name };
}

function validateEmail(value) {
  if (typeof value !== 'string') return { error: 'An email address, please.' };

  const email = value.trim().toLowerCase();
  if (!email) return { error: 'An email address, please.' };
  if (email.length > EMAIL_MAX) return { error: 'That address is impossibly long.' };
  if (!EMAIL.test(email)) return { error: 'That address is missing a piece.' };

  return { value: email };
}

function validatePassword(value) {
  if (typeof value !== 'string') return { error: 'A password is required.' };
  if (value.length < PASSWORD_MIN) {
    return { error: `Eight characters minimum. Memorable beats clever.` };
  }
  if (value.length > PASSWORD_MAX) {
    return { error: 'That password is longer than anything needs to be.' };
  }

  return { value };
}

/* ------------------------------------------------------------------ *
 * Profile fields
 * ------------------------------------------------------------------ */

/** A single choice, or null to clear it. */
function validateChoice(field, value) {
  if (value === null || value === '') return { value: null };
  if (typeof value !== 'string') return { error: 'That is not one of the options.' };
  if (!VALID[field].has(value)) return { error: 'That is not one of the options.' };

  return { value };
}

/** A set of choices. Order is not meaningful, duplicates are dropped. */
function validateChoices(field, value) {
  if (!Array.isArray(value)) return { error: 'That should be a list of options.' };

  const seen = [];
  for (const item of value) {
    if (typeof item !== 'string' || !VALID[field].has(item)) {
      return { error: 'That is not one of the options.' };
    }
    if (!seen.includes(item)) seen.push(item);
  }

  return { value: seen };
}

function validateOnboardingStep(value) {
  const step = Number(value);
  if (!Number.isInteger(step) || step < 0 || step > ONBOARDING_STEPS) {
    return { error: 'That is not a step in onboarding.' };
  }

  return { value: step };
}

/**
 * Validates a partial profile update. Only the keys actually present are
 * touched, so onboarding can save one answer at a time and Settings can send
 * the whole form, through the same endpoint.
 */
function validateProfilePatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: { _: 'Nothing to save.' } };
  }

  const patch = {};
  const errors = {};

  const single = {
    experience: 'experience',
    learning_preference: 'learning_preference',
    primary_field: 'primary_field'
  };

  for (const key of Object.keys(single)) {
    if (!(key in body)) continue;
    const result = validateChoice(single[key], body[key]);
    if (result.error) errors[key] = result.error;
    else patch[key] = result.value;
  }

  for (const key of ['goals', 'interests']) {
    if (!(key in body)) continue;
    const result = validateChoices(key, body[key]);
    if (result.error) errors[key] = result.error;
    else patch[key] = result.value;
  }

  if ('onboarding_step' in body) {
    const result = validateOnboardingStep(body.onboarding_step);
    if (result.error) errors.onboarding_step = result.error;
    else patch.onboarding_step = result.value;
  }

  if (Object.keys(errors).length) return { errors };
  if (!Object.keys(patch).length) return { errors: { _: 'Nothing to save.' } };

  return { patch };
}

module.exports = {
  CATALOGUE,
  ONBOARDING_STEPS,
  STILL_EXPLORING,
  validateName,
  validateEmail,
  validatePassword,
  validateProfilePatch
};
