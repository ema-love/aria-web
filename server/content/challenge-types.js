'use strict';

/**
 * Aria — the forms a challenge can take
 *
 * Ten of them, because a field is practised the way it is worked. You do not
 * get good at networking by completing code, and you do not get good at
 * JavaScript by writing an opinion about it. Every path declares which of
 * these suit it, and the declaration is checked at boot.
 *
 * Nothing here is multiple choice. A question with four options in front of
 * it tests recognition, and recognition is the easiest thing in the world to
 * mistake for understanding.
 *
 * `direction` is what Aria is told when she writes one. `answer` decides what
 * the box looks like: prose gets a plain field, code gets a monospaced one.
 * `suits` is which difficulties the form itself can carry — "build something
 * small" is never a gentle warm-up, however gently it is worded, and "finish
 * the code" cannot be stretched into a real test of judgement.
 */

const TYPES = {
  explain: {
    id: 'explain',
    label: 'Explain it in your own words',
    answer: 'prose',
    suits: ['gentle', 'standard', 'stretch'],
    direction:
      'Ask them to explain one specific part of this topic in their own words — ' +
      'not the whole topic, and not a definition they could recite. Name the ' +
      'thing you want explained and say who they are explaining it to, because ' +
      '"explain closures" and "explain closures to someone who has just learned ' +
      'what a function is" are different exercises.'
  },

  predict: {
    id: 'predict',
    label: 'Predict what happens',
    answer: 'prose',
    suits: ['gentle', 'standard'],
    direction:
      'Give them a small, complete, self-contained thing — a snippet, a command, ' +
      'a sequence of events — and ask what it produces and why. It must have one ' +
      'defensible answer. The interesting cases are where the obvious answer is ' +
      'wrong for a reason this topic explains.'
  },

  'fix-bug': {
    id: 'fix-bug',
    label: 'Fix the bug',
    answer: 'code',
    suits: ['gentle', 'standard', 'stretch'],
    direction:
      'Give them a short piece of code that is broken in exactly one way, and ' +
      'the symptom somebody would actually report — not "there is a bug on line ' +
      '4". The bug must be one this topic is about. Put the code in `starter` ' +
      'and keep it under twenty lines.'
  },

  'complete-code': {
    id: 'complete-code',
    label: 'Finish the code',
    answer: 'code',
    suits: ['gentle', 'standard'],
    direction:
      'Give them code with one meaningful piece missing, marked clearly, and say ' +
      'what the finished thing should do. The missing piece must be the idea this ' +
      'topic teaches rather than a bit of boilerplate. Put the code in `starter`.'
  },

  'write-function': {
    id: 'write-function',
    label: 'Write it',
    answer: 'code',
    suits: ['standard', 'stretch'],
    direction:
      'Ask them to write one small function. Say what goes in, what comes out, ' +
      'and give two or three examples of both. Small enough to write in ten ' +
      'minutes. If a signature helps, put it in `starter`.'
  },

  architecture: {
    id: 'architecture',
    label: 'Make the call',
    answer: 'prose',
    suits: ['standard', 'stretch'],
    direction:
      'Put a real decision in front of them with a genuine trade-off — two ' +
      'defensible options, and enough context to choose between them. Ask which ' +
      'and why. There is no single right answer; there are answers with reasons ' +
      'and answers without.'
  },

  match: {
    id: 'match',
    label: 'Tell them apart',
    answer: 'prose',
    suits: ['gentle', 'standard'],
    direction:
      'Name two or three things from this topic that people routinely confuse, ' +
      'and ask them to say what actually separates them. Not definitions — the ' +
      'difference, and when it matters.'
  },

  'mini-project': {
    id: 'mini-project',
    label: 'Build something small',
    answer: 'prose',
    suits: ['standard', 'stretch'],
    direction:
      'Propose something small and real to build that cannot be finished without ' +
      'using this topic properly. Finishable in an evening. Say what "it works" ' +
      'looks like. They will describe what they built and what happened, so ask ' +
      'for that rather than for the code.'
  },

  investigate: {
    id: 'investigate',
    label: 'Go and find out',
    answer: 'prose',
    suits: ['gentle', 'standard'],
    direction:
      'Send them to look at something real and report back — a site in their own ' +
      'browser, a command on their own machine, a file in a project they have. ' +
      'Say exactly what to look at and what question to answer about it. Nothing ' +
      'that needs an account, a payment or anything they do not own.'
  },

  debug: {
    id: 'debug',
    label: 'Work out what is wrong',
    answer: 'prose',
    suits: ['standard', 'stretch'],
    direction:
      'Describe a system behaving badly — the symptom, and what has already been ' +
      'checked. Ask what they would look at next and what each answer would rule ' +
      'out. You are testing how they narrow it down, not whether they guess the ' +
      'cause.'
  }
};

const TYPE_IDS = Object.keys(TYPES);

module.exports = { TYPES, TYPE_IDS };
