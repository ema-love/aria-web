'use strict';

/**
 * Aria — noticing what is worth remembering
 *
 * Runs after a reply has already been sent, so it is never the reason someone
 * waited. Most exchanges produce nothing, which is the intended result: a
 * memory system that keeps everything is a transcript with extra steps.
 *
 * Two gates stand in front of the model call, in this order:
 *
 *   1. A cheap one here. "What is a pointer?" says nothing about the person
 *      asking, so it never becomes a request.
 *   2. The prompt itself, which is mostly a list of things not to store.
 */

const aria = require('./aria');
const memory = require('../memory');

/**
 * "explain it to me", "show me an example" — the pronoun is grammar, not a
 * fact about the person. Removed before looking for one.
 */
const ADDRESSING = [
  /\b(explain|show|tell|give|teach|walk|remind|help|describe)\s+(me|us)\b/gi,
  /\b(explain|show|tell|give|teach|walk|remind|help|describe)\b[^.?!]{0,40}?\bto\s+(me|us)\b/gi
];

/** Long enough to carry a fact, and about themselves rather than the topic. */
function worthExtracting(text) {
  const trimmed = String(text || '').trim();
  if (trimmed.length < 20) return false;

  // An explicit instruction always goes through.
  if (/\b(remember|forget)\b/i.test(trimmed)) return true;

  // Otherwise it has to be about them. A question purely about a subject
  // tells Aria nothing worth carrying into next week.
  const stripped = ADDRESSING.reduce(function (text, pattern) {
    return text.replace(pattern, ' ');
  }, trimmed);

  return /\b(i|i'm|im|i've|ive|i'll|my|me|mine|we|we're|our)\b/i.test(stripped);
}

/** "What do you remember about me?" — a question that wants everything. */
function asksAboutMemory(text) {
  return /\b(do you (remember|know) (anything )?about me|what do you (remember|know) about me|what do you remember|remind me what you know)\b/i.test(
    String(text || '')
  );
}

const PROMPT = `You decide what is worth remembering about someone from one exchange, so
that a future conversation can start from it. You are not writing a
transcript. Most exchanges produce nothing, and returning nothing is the
correct and common answer.

Store something only if it would change how a later conversation goes.

Worth remembering:
- how they like to be taught, or work
- what they keep returning to
- a skill they have, or are actively learning
- what they are working towards
- something they are building
- a difficulty that has come up before, or clearly will again
- something they got through that was hard for them
- background that changes what advice is useful: their job, their studies,
  a constraint they are working under
- a decision they have made and are proceeding from

Never store:
- that they said hello, thanked you, or were amused
- that they asked a question, or what the question was about
- anything you inferred about their mood
- a fact about technology; you already know those
- anything they did not say — do not extend, tidy or guess at what they meant

Rules:
- content: one plain sentence about the person, in the third person.
- normalized_key: a short slug naming the SUBJECT, not the wording. Reuse an
  existing key exactly when the memory is about the same subject, so it
  updates instead of duplicating. Examples: learning-preference,
  learning-python, project-expense-tracker, struggle-async, works-as.
- confidence: "high" only when they stated it plainly, or told you to remember
  it. "medium" when they clearly implied it. "low" when it is a reasonable
  reading that might be wrong. A guess never becomes a fact.
- memory_type: one of preference, interest, skill, goal, project, struggle,
  milestone, context, decision.

If they asked you to forget something, put the matching existing key in
"forget". Only ever from an explicit request, and only keys that already exist.

If they corrected something you already hold, emit it again under the same key
with the new content; the old one is replaced.

Answer with JSON only:
{"remember": [{"memory_type": "...", "content": "...", "normalized_key": "...", "confidence": "..."}], "forget": ["existing-key"]}

Both lists may be empty. Usually they are.`;

/**
 * Looks at one exchange and returns what to change.
 * Never throws: failing to notice something is not worth failing a reply over.
 */
async function extract({ userText, ariaText, existingKeys, name }) {
  if (!aria.available()) return { remember: [], forget: [] };
  if (!worthExtracting(userText)) return { remember: [], forget: [], skipped: 'nothing personal in it' };

  const known = (existingKeys || []).slice(0, 60);

  const messages = [
    { role: 'system', content: PROMPT },
    {
      role: 'system',
      content:
        `The person is called ${name}.\n\n` +
        (known.length
          ? `Keys already held for them — reuse one exactly when the subject matches:\n${known.join('\n')}`
          : 'Nothing is held for them yet.')
    },
    {
      role: 'user',
      content:
        `They said:\n${userText}\n\n` +
        `Aria replied:\n${String(ariaText || '').slice(0, 2000)}`
    }
  ];

  let raw;
  try {
    raw = await aria.complete({ messages, json: true, maxTokens: 600, timeoutMs: 20000 });
  } catch {
    return { remember: [], forget: [], skipped: 'the model did not answer' };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { remember: [], forget: [], skipped: 'unreadable answer' };
  }

  const candidates = Array.isArray(parsed.remember) ? parsed.remember.slice(0, 6) : [];
  const forget = (Array.isArray(parsed.forget) ? parsed.forget : [])
    .slice(0, 6)
    .map(memory.normalizeKey)
    .filter(Boolean);

  return { remember: candidates, forget: forget };
}

/**
 * Extraction, applied. Returns what actually changed, which is often nothing.
 */
async function learn({ userId, name, userText, ariaText, conversationId, messageId }) {
  const held = memory.list(userId);
  const result = await extract({
    userText,
    ariaText,
    name,
    existingKeys: held.map(function (m) { return m.normalized_key; })
  });

  const changes = { created: 0, updated: 0, forgotten: 0, skipped: result.skipped || null };

  for (const key of result.forget) {
    if (memory.forgetKey(userId, key)) changes.forgotten++;
  }

  for (const candidate of result.remember) {
    const outcome = memory.remember(userId, candidate, {
      conversationId: conversationId,
      messageId: messageId
    });
    if (outcome.created) changes.created++;
    if (outcome.updated) changes.updated++;
  }

  return changes;
}

module.exports = { learn, extract, worthExtracting, asksAboutMemory, PROMPT };
