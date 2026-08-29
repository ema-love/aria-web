'use strict';

/**
 * Aria — setting and marking practice
 *
 * Two model calls, both answered as JSON rather than streamed.
 *
 * Writing a challenge produces four things at once — the challenge, a starter
 * where one helps, a ladder of four hints and a note of what a good answer
 * contains. Generating the hints with the challenge is what makes them staged:
 * they are about *this* challenge, they are ready the instant somebody asks,
 * and they cannot drift into a different reading of the question later.
 *
 * Marking is short, and the structure is the point: a verdict the app can
 * record next to feedback a person can learn from. Streaming three sentences
 * would look busier without arriving sooner, and would leave nothing to
 * record.
 */

const aria = require('./aria');
const { ARIA_INSTRUCTIONS } = require('./instructions');
const { describe } = require('./context');
const { TYPES } = require('../content/challenge-types');

/** How hard, said as an instruction rather than as a number. */
const PITCH = {
  gentle:
    'Pitch this gently. One idea, few moving parts, and something they can ' +
    'make a start on immediately. Gentle does not mean trivial — it means ' +
    'nothing in the way of the thing being tested.',
  standard:
    'Pitch this as a fair test of whether the topic landed. Real thinking ' +
    'required, no tricks, nothing that depends on a detail they could not ' +
    'know.',
  stretch:
    'Make them work for this one. Combine this topic with something earlier ' +
    'in the path, or take it a step past where the topic stopped — but stay ' +
    'inside what the path has actually covered. Hard, not unfair.'
};

const WRITING_RULES = `You are setting one practice exercise for someone working through a topic in
a learning path.

Rules:

- It must be about THIS topic. An exercise they could answer without having
  read it is not an exercise, it is a quiz about something else.
- Never multiple choice. Never a list of options. They write their answer.
- Ask one thing. An exercise with four parts is four exercises and gets
  abandoned.
- Be specific. "Think about scope" is not an exercise. "Here is a function
  that returns undefined; say why" is.
- Where code helps, put it in "starter" rather than in the prompt, and keep it
  under twenty lines. Set "language" to its language.
- Do not give away the answer in the prompt, and do not include the answer
  anywhere except "expectation".

The four hints are a ladder, and each rung must be genuinely further down it:

1. a nudge — where to look, or which assumption to question. No content.
2. a stronger hint — name the idea involved, still without applying it.
3. a partial solution — most of the way, one step left for them.
4. the explanation — the answer, and why it is the answer.

"expectation" is a short note of what a correct answer contains, written for
whoever marks it. It is never shown to the learner.

Answer with JSON only, in this shape:
{"prompt": "...", "starter": null, "language": null, "hints": ["...", "...", "...", "..."], "expectation": "..."}`;

const MARKING_RULES = `You are marking one attempt at a practice exercise, and the marking is the
teaching. This is the part people remember.

Never answer with just "Correct." A verdict on its own teaches nobody
anything. Say what they got, and say the part that is actually interesting
about it — the reason it works, the thing it connects to, the case where it
would not.

When they are wrong, be exact about where it went wrong and why, and stop
there. Do not hand over the whole answer: they can ask for the walkthrough if
they want it. "You're close — the function is running, but you're returning
the value before the request has finished" is worth more than three paragraphs
that end in the solution.

Be fair. Mark what they actually said, not what you hoped they would say. An
answer in different words from the one you expected can still be right, and an
answer that reaches the right conclusion by wrong reasoning is not.

If they took hints, do not mention it and do not hold it against them.

Do not congratulate them for attempting it. Do not tell them they have
mastered anything — one exercise is evidence of one exercise.

verdict is one of:
- "right"  — they have it, whatever the wording
- "close"  — the shape is right and something specific is off
- "off"    — the reasoning has gone somewhere else

feedback is two to four sentences of plain prose. Markdown is available for a
short code fragment where one clarifies things. No headings, no bullet lists,
no sign-off.

Answer with JSON only:
{"verdict": "...", "feedback": "..."}`;

/** The shared briefing: who they are, and exactly where in the path this is. */
function brief({ user, profile, path, module, topic }) {
  return [
    `About the person: ${describe(user, profile)}`,
    '',
    `Path: ${path.name}. Module: ${module.name}.`,
    `Topic: ${topic.name}`,
    '',
    'What the topic covers, as the curriculum states it:',
    topic.idea,
    '',
    'The question the curriculum uses to check it landed:',
    topic.check
  ].join('\n');
}

/**
 * Writes one challenge.
 *
 * The form and the difficulty are decided before this is called — they depend
 * on what is known about the person, which is not the model's business. What
 * it is asked for is the exercise itself.
 */
async function write({ user, profile, path, module, topic, type, difficulty, avoid }) {
  const form = TYPES[type];
  if (!form) throw new aria.AriaError('request', 'Aria doesn’t set that kind of exercise.');

  const previously = (avoid || [])
    .slice(0, 3)
    .map((text, index) => `${index + 1}. ${String(text).slice(0, 300)}`);

  const messages = [
    { role: 'system', content: ARIA_INSTRUCTIONS },
    { role: 'system', content: WRITING_RULES },
    { role: 'system', content: brief({ user, profile, path, module, topic }) },
    { role: 'system', content: `The form this one takes:\n\n${form.direction}` },
    { role: 'system', content: PITCH[difficulty] || PITCH.standard }
  ];

  if (previously.length) {
    messages.push({
      role: 'system',
      content:
        'They have already been set these on this topic. Do not repeat them or ' +
        'reword them:\n' + previously.join('\n')
    });
  }

  messages.push({ role: 'user', content: 'Set it.' });

  const raw = await aria.complete({ messages, json: true, maxTokens: 1200, timeoutMs: 40000 });

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new aria.AriaError(
      'upstream',
      'Aria couldn’t put that exercise together. Worth trying again in a moment.'
    );
  }

  const prompt = String(parsed.prompt || '').trim();
  if (!prompt) {
    throw new aria.AriaError(
      'upstream',
      'Aria couldn’t put that exercise together. Worth trying again in a moment.'
    );
  }

  const hints = (Array.isArray(parsed.hints) ? parsed.hints : [])
    .map((hint) => String(hint || '').trim())
    .filter(Boolean);

  return {
    type,
    difficulty,
    prompt,
    starter: parsed.starter ? String(parsed.starter) : null,
    language: parsed.language ? String(parsed.language).slice(0, 24) : null,
    hints,
    expectation: parsed.expectation ? String(parsed.expectation) : null
  };
}

/** Marks an attempt: a verdict for the record, and feedback for the person. */
async function mark({ user, profile, path, module, topic, challenge, answer }) {
  const form = TYPES[challenge.type];

  const messages = [
    { role: 'system', content: ARIA_INSTRUCTIONS },
    { role: 'system', content: MARKING_RULES },
    { role: 'system', content: brief({ user, profile, path, module, topic }) },
    {
      role: 'system',
      content: [
        `The exercise you set (${(form && form.label) || challenge.type}):`,
        challenge.prompt,
        challenge.starter ? `\nWith this to work from:\n${challenge.starter}` : '',
        challenge.expectation
          ? `\nWhat a correct answer contains — your note, not theirs:\n${challenge.expectation}`
          : ''
      ]
        .filter(Boolean)
        .join('\n')
    },
    { role: 'user', content: String(answer) }
  ];

  const raw = await aria.complete({ messages, json: true, maxTokens: 700, timeoutMs: 40000 });

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new aria.AriaError(
      'upstream',
      'Aria read your answer but couldn’t get her thoughts back in order. Try sending it again.'
    );
  }

  const feedback = String(parsed.feedback || '').trim();
  if (!feedback) {
    throw new aria.AriaError(
      'upstream',
      'Aria didn’t manage to say anything useful about that one. Try sending it again.'
    );
  }

  const verdict = String(parsed.verdict || '').toLowerCase();

  return {
    verdict: ['right', 'close', 'off'].indexOf(verdict) === -1 ? 'close' : verdict,
    feedback
  };
}

/**
 * The whole thing, explained, once they have asked for it.
 *
 * Prose rather than JSON: there is nothing to record here beyond the fact that
 * they asked, and that is recorded by the caller.
 */
async function walkthrough({ user, profile, path, module, topic, challenge }) {
  const messages = [
    { role: 'system', content: ARIA_INSTRUCTIONS },
    {
      role: 'system',
      content:
        'They have asked you to walk them through an exercise they could not ' +
        'get. Do it properly and without any edge to it — they asked, which is ' +
        'the right thing to do when stuck. Work through the reasoning in the ' +
        'order somebody would actually think it, arrive at the answer, and say ' +
        'the one thing worth remembering from it. A few short paragraphs. Do ' +
        'not tell them it was easy, do not tell them they were nearly there ' +
        'unless they were, and do not end with encouragement.'
    },
    { role: 'system', content: brief({ user, profile, path, module, topic }) },
    {
      role: 'system',
      content: [
        'The exercise:',
        challenge.prompt,
        challenge.starter ? `\nWith this to work from:\n${challenge.starter}` : '',
        challenge.expectation ? `\nWhat a correct answer contains:\n${challenge.expectation}` : '',
        challenge.answer ? `\nWhat they tried:\n${challenge.answer}` : '\nThey did not attempt it.'
      ]
        .filter(Boolean)
        .join('\n')
    },
    { role: 'user', content: 'Walk me through it.' }
  ];

  const text = await aria.complete({ messages, maxTokens: 900, timeoutMs: 40000 });
  const trimmed = String(text || '').trim();

  if (!trimmed) {
    throw new aria.AriaError(
      'empty',
      'Aria didn’t manage to get that out. Try asking again.'
    );
  }

  return trimmed;
}

module.exports = { write, mark, walkthrough, PITCH, WRITING_RULES, MARKING_RULES };
