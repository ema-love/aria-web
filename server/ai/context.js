'use strict';

/**
 * Aria — context assembly
 *
 * Decides what Aria is told before she answers: who she is, who she is talking
 * to, and as much of this conversation as is worth carrying.
 *
 * The budget matters. Sending the whole thread every time costs more on every
 * exchange and buries the current question under old ones. So history is cut
 * from the far end, oldest first, and only whole messages are kept.
 */

const { ARIA_INSTRUCTIONS } = require('./instructions');
const { CATALOGUE } = require('../validate');

/** Roughly four characters to a token; this only has to be the right order. */
const HISTORY_BUDGET_CHARS = 12000;
const HISTORY_MAX_MESSAGES = 24;

const LABELS = {};
for (const [key, list] of Object.entries(CATALOGUE)) {
  if (!Array.isArray(list)) continue;
  LABELS[key] = new Map(list.map((item) => [item.id, item.label]));
}

const label = (key, id) => (id && LABELS[key] ? LABELS[key].get(id) : null) || null;
const labels = (key, ids) => (ids || []).map((id) => label(key, id)).filter(Boolean);

/**
 * What Aria knows about the person, in prose rather than a dump of fields.
 *
 * Deliberately short. She is being told enough to pitch correctly, not handed
 * a dossier to read back — nobody wants to be greeted with their own profile.
 */
function describe(user, profile) {
  const lines = [];
  const p = profile || {};

  lines.push(`Their name is ${user.name}. Use it rarely and naturally, the way a person would.`);

  const experience = label('experience', p.experience);
  if (experience) {
    lines.push(`They describe their experience as: ${experience}.`);
  } else {
    lines.push('They have not said how much experience they have. Find out by asking or by how they talk, not by assuming.');
  }

  const goals = labels('goals', p.goals);
  if (goals.length) lines.push(`What they came for: ${goals.join(', ')}.`);

  const interests = labels('interests', p.interests).filter((l) => l !== "I'm not sure yet");
  if (interests.length) {
    lines.push(`Fields they marked as interesting: ${interests.join(', ')}.`);
  } else {
    lines.push('They have not marked any field as interesting yet.');
  }

  const preference = label('learningPreference', p.learning_preference);
  if (preference && preference !== "I'm not sure yet") {
    lines.push(`How they say they learn best: ${preference}. Respect it — if they want to build first, do not bury them in theory before the exercise.`);
  }

  const direction = label('primaryField', p.primary_field);
  if (direction && p.primary_field !== 'still-exploring') {
    lines.push(`The direction they are currently pointed in: ${direction}.`);
  } else {
    lines.push('They have not settled on a direction, which is fine and worth treating as fine.');
  }

  lines.push(
    'This came from a short questionnaire when they signed up, so treat it as a starting posture, not a fact about them. What they say in conversation always wins.'
  );

  return lines.join('\n');
}

/**
 * Trims history to the budget, keeping the most recent whole messages.
 * Returns them back in chronological order.
 */
function recent(messages) {
  const kept = [];
  let chars = 0;

  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    const size = message.content.length;

    if (kept.length >= HISTORY_MAX_MESSAGES) break;
    if (kept.length && chars + size > HISTORY_BUDGET_CHARS) break;

    kept.push(message);
    chars += size;
  }

  return kept.reverse();
}

const CONFIDENCE_WORDS = {
  high: 'they said this plainly',
  medium: 'strongly implied',
  low: 'a reading that may be wrong'
};

/**
 * What Aria remembers, with how sure she is of each.
 *
 * The confidence is carried through rather than dropped, so she can hold
 * something lightly instead of stating a guess back as a fact.
 */
function recall(memories) {
  if (!memories || !memories.length) return null;

  const lines = memories.map(
    (m) => `- ${m.content} (${CONFIDENCE_WORDS[m.confidence] || 'uncertain'})`
  );

  return (
    'What you remember about them from earlier conversations. These are not ' +
    'from this conversation, so bring one up only when it is actually useful, ' +
    'and never recite the list back at them. Anything marked as uncertain is ' +
    'yours to check, not to assert:\n\n' +
    lines.join('\n')
  );
}

/**
 * The full request payload: instructions, who they are, what she remembers,
 * then the conversation. `history` must already include the message being
 * answered.
 */
function build({ user, profile, history, memories }) {
  const messages = [
    { role: 'system', content: ARIA_INSTRUCTIONS },
    { role: 'system', content: `About the person you are talking to:\n\n${describe(user, profile)}` }
  ];

  const remembered = recall(memories);
  if (remembered) messages.push({ role: 'system', content: remembered });

  return messages.concat(recent(history).map((m) => ({ role: m.role, content: m.content })));
}

module.exports = {
  build,
  describe,
  recall,
  recent,
  HISTORY_BUDGET_CHARS,
  HISTORY_MAX_MESSAGES
};
