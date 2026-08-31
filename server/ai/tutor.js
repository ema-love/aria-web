'use strict';

/**
 * Aria — teaching one topic
 *
 * The curriculum is not generated. Which topics exist, in which order, and
 * what each one is about are decided in the content files and are the same for
 * everybody. What Aria supplies is the teaching: the explanation pitched at
 * this person, the example, the question, the second attempt when the first
 * one did not land.
 *
 * That division is deliberate. A syllabus a model invents on the spot is
 * different every time and cannot be returned to, and "stop, return and
 * continue" is the whole point of a path.
 */

const { ARIA_INSTRUCTIONS } = require('./instructions');
const { describe, recall } = require('./context');

/**
 * The things a learner can ask of a topic.
 *
 * `label` is both what the button says and what the turn is stored as, so a
 * lesson read back a week later still shows what was asked for.
 *
 * Being set an exercise is deliberately not one of them. Practice is its own
 * thing with its own record — a difficulty chosen for the person, staged
 * hints, a mark that is kept — and having a second, weaker way to ask for one
 * from inside the lesson would only make it unclear which you were getting.
 */
const KINDS = {
  explain: {
    label: 'Explain it',
    direction:
      'Explain this topic to them in your own words, pitched at this particular ' +
      'person. The idea above is what the topic is; it is not a script to read ' +
      'back — say it the way it needs to be said for them. Two or three short ' +
      'paragraphs at most. Stop when the point has landed rather than when you ' +
      'have covered everything.'
  },

  example: {
    label: 'Show me an example',
    direction:
      'Give them the smallest concrete example that makes this real. Use code if ' +
      'code is clearer, in a fenced block with a language tag, and keep it short ' +
      'enough to read in one go. Then a sentence or two on what to notice in it. ' +
      'Do not re-explain the whole topic first.'
  },

  simpler: {
    label: 'I don’t follow',
    direction:
      'They have told you it did not land. Do not restate what you already said ' +
      'in different words — that is the single most useless thing you can do ' +
      'here. Change the approach entirely. Pick ONE of these that you have not ' +
      'already used in this lesson:\n' +
      '- an analogy from somewhere outside computing\n' +
      '- a concrete scenario from ordinary life\n' +
      '- the smallest possible worked example, in code\n' +
      '- the prerequisite idea they are probably actually missing, taught first\n' +
      '- a comparison with something they already understand, naming the difference\n' +
      '- something small they can try and watch happen\n' +
      '- a question back, to find out where exactly it came apart\n' +
      'One approach, not a tour of four. If you have already tried two or three, ' +
      'asking them where it came apart is usually the right move.'
  },

  quiz: {
    label: 'Quiz me',
    direction:
      'Ask two or three short questions that would show whether this actually ' +
      'landed. One line each, answered in their own words rather than by picking ' +
      'from options. The check question above is a good one to use if it fits. Do ' +
      'not answer them yourself and do not explain the topic again first — ask, ' +
      'and stop.'
  },

  build: {
    label: 'Build something with it',
    direction:
      'Propose one small thing worth building that genuinely uses this idea, and ' +
      'the first three steps of it. Small enough to finish in an evening. In ' +
      'this conversation you have no way to create files or run anything — if ' +
      'that comes up, say so plainly and talk them through it instead, and ' +
      'never produce output as though you had run something. There is a ' +
      'button under this topic that opens a real workspace where you can ' +
      'build it together; mention it once if it is obviously what they want, ' +
      'and do not keep pointing at it.'
  },

  reply: {
    label: null,
    direction:
      'Answer what they have said, inside this lesson. If they are answering a ' +
      'question you asked, mark it properly: say what they got right, what is off ' +
      'and why it is off. "Correct" on its own teaches nobody anything. If they ' +
      'have gone off the topic, answer briefly and bring it back — or say where ' +
      'in the path it is covered properly.'
  }
};

const KIND_IDS = Object.keys(KINDS);

/**
 * How much of the lesson so far travels with the next turn.
 *
 * Same reasoning as a conversation: sending all of it costs more every time
 * and buries the current question. Cut from the far end, whole turns only.
 */
const LESSON_BUDGET_CHARS = 10000;
const LESSON_MAX_TURNS = 16;

function recentTurns(turns) {
  const kept = [];
  let chars = 0;

  for (let i = (turns || []).length - 1; i >= 0; i--) {
    const turn = turns[i];
    if (kept.length >= LESSON_MAX_TURNS) break;
    if (kept.length && chars + turn.content.length > LESSON_BUDGET_CHARS) break;

    kept.push(turn);
    chars += turn.content.length;
  }

  return kept.reverse();
}

/** How they said they learn, turned into an instruction rather than a label. */
const PREFERENCE_DIRECTION = {
  'build-first':
    'They have said they learn by building. Lead with something concrete they ' +
    'can do or run and explain as you go — do not bury them in theory before ' +
    'the exercise.',
  'explain-first':
    'They have said they want the idea explained properly before trying it. ' +
    'Give them the explanation first, then something to attempt.',
  examples:
    'They have said examples are what make things click. Reach for one early ' +
    'rather than after three paragraphs of prose.',
  challenges:
    'They have said they like being given something to attempt. Keep the ' +
    'explaining tight and get them to the doing.'
};

/**
 * The one thing every lesson turn is told, whatever was asked.
 *
 * Mostly about restraint: staying on the topic, not congratulating people for
 * pressing a button, and not telling anyone they have mastered something on
 * the evidence of a single exchange.
 */
const LESSON_RULES = `You are teaching one topic inside a learning path. Rules for this:

- Stay on this topic. If they ask about something the path covers later, say so
  briefly and answer enough to unblock them, rather than teaching it now.
- Do not open with a heading, and do not head every reply with one. This is a
  lesson, not a document.
- Do not congratulate them for pressing a button or for turning up.
- Never tell them they have mastered or fully understood something. Finishing a
  topic and understanding it are different claims, and only they can make the
  second one.
- If they are plainly struggling, say the thing that helps rather than the
  encouraging thing. Steady is worth more than cheerful.
- Keep it short enough to read in one sitting. A precise paragraph beats a
  thorough page.`;

/**
 * What Aria is told about where this person is standing.
 *
 * Position matters to teaching: the sixth topic of a path can lean on the
 * five before it, and the first cannot lean on anything.
 */
function brief({ path, module, topic, position, done, preference, skipped }) {
  const lines = [];

  lines.push(`Path: ${path.name} (${path.kind.toLowerCase()}).`);
  lines.push(`Module: ${module.name} — ${module.summary}`);
  lines.push(`Topic: ${topic.name}`);
  lines.push(
    `Topic ${position.index + 1} of ${position.total} in the path.` +
      (done ? ` They have finished ${done} of them so far.` : ' They have not finished any yet.')
  );

  lines.push('');
  lines.push('What this topic is, as the curriculum states it:');
  lines.push(topic.idea);

  lines.push('');
  lines.push(
    'The question the curriculum uses to check it landed — you may use it, ' +
      'rephrase it, or ask a better one:'
  );
  lines.push(topic.check);

  if (skipped) {
    lines.push('');
    lines.push(
      'They began this path partway in rather than at the start, on the strength ' +
        'of what they said about their experience. Do not assume the earlier ' +
        'modules are known — if something from them is needed, check in one line ' +
        'rather than lecturing.'
    );
  }

  const direction = PREFERENCE_DIRECTION[preference];
  if (direction) {
    lines.push('');
    lines.push(direction);
  }

  return lines.join('\n');
}

/**
 * The full request for one turn of a lesson.
 *
 * `turns` is everything already said in this topic, which is what lets "I
 * don't follow" be answered with a genuinely different approach rather than a
 * reworded one — she can see what she already tried.
 */
function build({
  user,
  profile,
  memories,
  path,
  module,
  topic,
  position,
  done,
  skipped,
  turns,
  kind,
  text
}) {
  const action = KINDS[kind] || KINDS.reply;

  const messages = [
    { role: 'system', content: ARIA_INSTRUCTIONS },
    { role: 'system', content: LESSON_RULES },
    { role: 'system', content: `About the person you are teaching:\n\n${describe(user, profile)}` }
  ];

  const remembered = recall(memories);
  if (remembered) messages.push({ role: 'system', content: remembered });

  messages.push({
    role: 'system',
    content:
      'Where you are in the curriculum:\n\n' +
      brief({
        path,
        module,
        topic,
        position,
        done,
        skipped,
        preference: profile && profile.learning_preference
      })
  });

  for (const turn of recentTurns(turns)) {
    messages.push({ role: turn.role, content: turn.content });
  }

  messages.push({ role: 'system', content: `What they have just asked for:\n\n${action.direction}` });
  messages.push({ role: 'user', content: text || action.label || 'Go on.' });

  return messages;
}

/** What a turn of this kind is stored as, so a lesson reads back sensibly. */
function asked(kind, text) {
  if (kind === 'reply') return String(text || '').trim();
  const action = KINDS[kind];
  return (action && action.label) || String(text || '').trim();
}

function isKind(kind) {
  return KIND_IDS.indexOf(kind) !== -1;
}

module.exports = {
  KINDS,
  KIND_IDS,
  LESSON_RULES,
  LESSON_BUDGET_CHARS,
  LESSON_MAX_TURNS,
  recentTurns,
  brief,
  build,
  asked,
  isKind
};
