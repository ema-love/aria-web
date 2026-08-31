'use strict';

/**
 * Aria — where a project comes from
 *
 * Exploring, learning and talking all end up somewhere: "I could build that."
 * This turns that moment into a starting point for the Build workspace, and
 * it does the turning on the server.
 *
 * That last part is the point of the file. The browser sends what it is
 * looking at — a topic id, a field id, a conversation id — and gets back a
 * sentence Aria composed from content she owns. It never sends the sentence
 * itself. If it did, the wording that steers a project's whole plan would be
 * whatever a request body happened to contain, and "carry appropriate
 * context" would mean "carry whatever you are handed".
 *
 * Everything here is read-only and every lookup is either from the catalogue,
 * which is the same for everybody, or scoped to the session's user.
 */

const fields = require('./fields');
const paths = require('./paths');
const conversations = require('./conversations');

/* ------------------------------------------------------------------ *
 * Noticing that somebody wants to build something
 * ------------------------------------------------------------------ */

/**
 * Build intent, in somebody's own words.
 *
 * Deliberately narrow. The cost of missing one is that a person clicks Build
 * themselves, which is where the button has always been; the cost of a false
 * positive is Aria offering to start a project every time anybody says the
 * word "app", which would be worse than never offering at all.
 *
 * It has to be first person and future-facing. "How would you build a parser"
 * is a question about parsers.
 */
const WANTS_TO_BUILD = [
  /\b(?:can|could|shall|should)\s+(?:we|i|you)\s+(?:build|make|create|write)\b/i,
  /\b(?:i|we)\s+(?:want|would like|'d like|wanna)\s+to\s+(?:build|make|create|write)\b/i,
  /\b(?:i|we)\s+(?:should|could)\s+(?:build|make|write)\b/i,
  /\b(?:let'?s|lets)\s+(?:build|make|create|write)\b/i,
  /\bhelp me (?:build|make|create|write)\b/i,
  /\b(?:i'?m|i am|we'?re|we are) (?:trying|going) to (?:build|make|write)\b/i
];

/** Things that look like build intent but are asking about the world. */
const NOT_REALLY = [
  /\bhow (?:do|does|would|did|can) (?:you|one|people|i)\b/i,
  /\bwhat (?:is|are|does)\b/i,
  /\bwhy (?:do|does|is|are)\b/i
];

function wantsToBuild(text) {
  const line = String(text || '').trim();
  if (line.length < 8) return false;
  if (NOT_REALLY.some((pattern) => pattern.test(line))) return false;
  return WANTS_TO_BUILD.some((pattern) => pattern.test(line));
}

/* ------------------------------------------------------------------ *
 * Seeds
 *
 * Each returns { want, origin } or null. `want` is what Build would have
 * been typed into it; `origin` is recorded against the project so it can say
 * later where it came from.
 * ------------------------------------------------------------------ */

/** Trimmed to a sentence or two: a plan is drafted from this, not a novel. */
function toWant(text) {
  const line = String(text || '').replace(/\s+/g, ' ').trim();
  if (line.length <= 300) return line;
  const cut = line.slice(0, 300);
  const stop = cut.lastIndexOf('. ');
  return (stop > 80 ? cut.slice(0, stop + 1) : cut).trim();
}

/**
 * From a conversation.
 *
 * Their own words, found again in their own conversation. The conversation is
 * resolved through conversations.find with the session's user, so a
 * conversation id belonging to somebody else is simply not there.
 */
function fromChat(userId, conversationId) {
  const id = Number(conversationId);
  if (!Number.isInteger(id) || id < 1) return null;

  const conversation = conversations.find(userId, id);
  if (!conversation) return null;

  const said = conversations.messages(conversation.id).filter((m) => m.role === 'user');

  // The most recent thing they said that was about building something. Going
  // backwards matters: a conversation can wander a long way past the idea.
  for (let i = said.length - 1; i >= 0; i--) {
    if (wantsToBuild(said[i].content)) {
      return {
        want: toWant(said[i].content),
        origin: {
          kind: 'chat',
          ref: String(conversation.id),
          label: conversation.title || 'a conversation'
        }
      };
    }
  }

  return null;
}

/**
 * From a topic.
 *
 * The want is written here rather than by a model, so that the same topic
 * always offers the same thing and somebody can come back to it. What makes
 * it specific is the topic's own name and the path it sits in.
 */
function fromLearn(pathId, topicId) {
  const found = paths.topic(String(pathId || ''), String(topicId || ''));
  if (!found) return null;

  return {
    want:
      `Something small that uses ${found.topic.name}, ` +
      `from ${found.path.name}. Small enough to finish, and built so the ` +
      `${found.topic.name.toLowerCase()} part is the part I actually have to get right.`,
    origin: {
      kind: 'learn',
      ref: `${found.path.id}/${found.topic.id}`,
      label: found.topic.name
    }
  };
}

/**
 * From a field.
 *
 * The point of this one is that reading about a field tells you what the work
 * sounds like, and an afternoon of doing a small piece of it tells you what
 * it feels like. The tagline is the catalogue's own sentence about the field.
 */
function fromExplore(fieldId) {
  const field = fields.get(String(fieldId || ''));
  if (!field) return null;

  return {
    want:
      `A small project that would show me what ${field.name} is actually like to do. ` +
      `${field.tagline} Something I could finish in an afternoon and learn something real from.`,
    origin: { kind: 'explore', ref: field.id, label: field.name }
  };
}

/** One entry point, so a route does not have to know about the three. */
function seed(userId, from, ref) {
  switch (from) {
    case 'chat':
      return fromChat(userId, ref);
    case 'learn': {
      const parts = String(ref || '').split('/');
      return parts.length === 2 ? fromLearn(parts[0], parts[1]) : null;
    }
    case 'explore':
      return fromExplore(ref);
    default:
      return null;
  }
}

/** How a project says where it came from, once it exists. */
function describeOrigin(origin) {
  if (!origin || !origin.kind) return null;

  switch (origin.kind) {
    case 'chat':
      return `Grew out of ${origin.label ? `“${origin.label}”` : 'a conversation'}.`;
    case 'learn':
      return origin.label ? `Started from ${origin.label}.` : 'Started from a topic.';
    case 'explore':
      return origin.label ? `Started from looking at ${origin.label}.` : 'Started from Explore.';
    default:
      return null;
  }
}

module.exports = { seed, wantsToBuild, fromChat, fromLearn, fromExplore, describeOrigin };
