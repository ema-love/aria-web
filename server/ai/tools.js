'use strict';

/**
 * Aria — what she can actually do to a project
 *
 * Seven functions. They are ordinary code in this process with their own
 * checks, and nothing the model says can widen what they do: the permission
 * for each is decided here, from the project's build mode, before the model
 * is even shown the list.
 *
 * The rules that matter:
 *
 *   In Teach Me she has no tool that writes. That is not a line in a prompt
 *   asking her nicely — the writing tools are not in the list she is given,
 *   and the dispatcher refuses them again if one is called anyway.
 *
 *   She cannot overwrite a file she has not read in this turn. That is the
 *   whole answer to "avoid blindly replacing entire projects": she has to
 *   look at what is there before she can replace it, enforced rather than
 *   requested.
 *
 *   Every write is recorded with what was there before, under one batch id
 *   per turn, so the person can put all of it back in one press.
 *
 * There is no tool that runs a host command, reads an environment variable,
 * touches the filesystem, or reaches the network. There is nothing to
 * sandbox because there is nothing that escapes.
 */

const projects = require('../projects');

/* ------------------------------------------------------------------ *
 * The catalogue
 * ------------------------------------------------------------------ */

const READING = ['list_files', 'read_file', 'read_output'];
const WRITING = ['write_file', 'patch_file', 'rename_file', 'delete_file'];

const SCHEMAS = {
  list_files: {
    description:
      'List every file in the project, with its size. Cheap — call it before assuming ' +
      'what exists.',
    parameters: { type: 'object', properties: {}, additionalProperties: false }
  },

  read_file: {
    description:
      'Read one file in full. You must read a file before you are allowed to overwrite it.',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string', description: 'Project-relative path.' } },
      required: ['path'],
      additionalProperties: false
    }
  },

  read_output: {
    description:
      'What the last run of this project printed, including errors. Empty if it has not ' +
      'been run since the last change.',
    parameters: { type: 'object', properties: {}, additionalProperties: false }
  },

  write_file: {
    description:
      'Create a file, or replace one you have already read this turn. Prefer patch_file ' +
      'for a change to part of an existing file.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        content: { type: 'string', description: 'The whole file.' }
      },
      required: ['path', 'content'],
      additionalProperties: false
    }
  },

  patch_file: {
    description:
      'Replace one exact run of text in a file with another. The find text must appear ' +
      'exactly once. Use this rather than rewriting a whole file for a small change.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        find: { type: 'string', description: 'Text to replace, exactly as it appears.' },
        replace: { type: 'string' }
      },
      required: ['path', 'find', 'replace'],
      additionalProperties: false
    }
  },

  rename_file: {
    description: 'Rename or move a file within the project.',
    parameters: {
      type: 'object',
      properties: { from: { type: 'string' }, to: { type: 'string' } },
      required: ['from', 'to'],
      additionalProperties: false
    }
  },

  delete_file: {
    description:
      'Delete a file. Only when they have asked for it or it is plainly dead. Say so in ' +
      'your reply — they can put it back, but they should not have to notice first.',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string' } },
      required: ['path'],
      additionalProperties: false
    }
  }
};

/** Which tools this mode allows. Teach Me can look but not touch. */
function allowed(mode) {
  return mode === 'teach' ? READING.slice() : READING.concat(WRITING);
}

/** The list in the shape the model expects. */
function definitions(mode) {
  return allowed(mode).map((name) => ({
    type: 'function',
    function: {
      name,
      description: SCHEMAS[name].description,
      parameters: SCHEMAS[name].parameters
    }
  }));
}

/* ------------------------------------------------------------------ *
 * Running them
 * ------------------------------------------------------------------ */

const READ_LIMIT = 60000;

/**
 * One turn's worth of tool running.
 *
 * `seen` is the memory of which files have been read this turn, and it is why
 * a blind overwrite is impossible rather than discouraged. `changed` collects
 * everything for the summary the person sees afterwards.
 */
function session(project) {
  const batch = `b${project.id}-${Date.now().toString(36)}`;
  const seen = new Set();
  const changed = [];
  const permitted = new Set(allowed(project.mode));

  /** Every result is an object, so a refusal reads like an answer, not a crash. */
  const run = (name, args) => {
    if (!permitted.has(name)) {
      return {
        error:
          project.mode === 'teach'
            ? 'Not in Teach Me. In this mode you read, explain and review — they do the writing.'
            : 'That is not something you can do here.'
      };
    }

    const input = args && typeof args === 'object' ? args : {};

    switch (name) {
      case 'list_files': {
        const files = projects.tree(project.id);
        return files.length
          ? { files: files.map((file) => ({ path: file.path, bytes: file.bytes })) }
          : { files: [], note: 'The project is empty.' };
      }

      case 'read_file': {
        const file = projects.readFile(project.id, String(input.path || ''));
        if (!file) return { error: `There is no ${input.path} in this project.` };

        seen.add(file.path);
        return {
          path: file.path,
          content:
            file.content.length > READ_LIMIT
              ? file.content.slice(0, READ_LIMIT) + '\n… (truncated)'
              : file.content
        };
      }

      case 'read_output': {
        const last = projects.lastRun(project.id);
        if (!last || !last.output) {
          return { output: '', note: 'It has not been run yet, or nothing was printed.' };
        }
        return { output: last.output, errors: last.errors, ran_at: last.ran_at };
      }

      case 'write_file': {
        const path = String(input.path || '');
        const existing = projects.readFile(project.id, path);

        // The guard that makes blind replacement impossible rather than
        // merely discouraged.
        if (existing && !seen.has(existing.path)) {
          return {
            error:
              `${existing.path} already exists and you have not read it this turn. ` +
              'Read it first, then either patch it or replace it knowing what was there.'
          };
        }

        const result = projects.writeFile(project.id, path, input.content, { batch });
        if (result.error) return result;

        seen.add(result.path);
        if (!result.unchanged) {
          changed.push({ action: result.created ? 'create' : 'update', path: result.path });
        }

        return result.unchanged
          ? { path: result.path, unchanged: true }
          : { path: result.path, created: result.created, bytes: String(input.content || '').length };
      }

      case 'patch_file': {
        const path = String(input.path || '');
        const file = projects.readFile(project.id, path);
        if (!file) return { error: `There is no ${path} in this project.` };

        const find = String(input.find == null ? '' : input.find);
        if (!find) return { error: 'patch_file needs the text to replace.' };

        const first = file.content.indexOf(find);
        if (first === -1) {
          return { error: 'That text is not in the file. Read it again and match it exactly.' };
        }
        if (file.content.indexOf(find, first + find.length) !== -1) {
          return {
            error:
              'That text appears more than once, so the edit would be ambiguous. Include ' +
              'enough surrounding lines to make it unique.'
          };
        }

        const next =
          file.content.slice(0, first) +
          String(input.replace == null ? '' : input.replace) +
          file.content.slice(first + find.length);

        // A patch is a read: she matched exact text out of it.
        seen.add(file.path);

        const result = projects.writeFile(project.id, file.path, next, { batch });
        if (result.error) return result;

        changed.push({ action: 'update', path: file.path });
        return { path: file.path, patched: true };
      }

      case 'rename_file': {
        const result = projects.renameFile(
          project.id,
          String(input.from || ''),
          String(input.to || ''),
          { batch }
        );
        if (result.error) return result;

        seen.delete(result.from);
        changed.push({ action: 'rename', path: result.to, from: result.from });
        return result;
      }

      case 'delete_file': {
        const result = projects.deleteFile(project.id, String(input.path || ''), { batch });
        if (result.error) return result;

        seen.delete(result.path);
        changed.push({ action: 'delete', path: result.path });
        return result;
      }

      default:
        return { error: 'Aria does not have that tool.' };
    }
  };

  return {
    batch,
    changed,
    run,
    touched: () => changed.length > 0
  };
}

module.exports = { SCHEMAS, READING, WRITING, allowed, definitions, session };
