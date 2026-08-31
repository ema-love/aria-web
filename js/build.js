/* ==========================================================================
   Aria — Build

   Three areas: what is in the project, what you are looking at, and Aria.
   Addressed by hash — #/build is what you have, #/build/4 is one project
   open.

   The important part of this file is how a project runs. It is assembled
   here, in the browser, and dropped into an iframe with `sandbox="allow-scripts"`
   and nothing else — no allow-same-origin, so the frame gets an opaque origin
   and cannot reach this page's DOM, cookies or storage — plus a content
   policy inside it that blocks the network entirely. The server never
   executes a line of anybody's project, and there is nothing for it to
   execute: the files are rows in a table.

   What comes back out is the console, over postMessage, and that is what
   makes debugging together possible: Aria can be asked to read what the last
   run actually printed instead of guessing at it.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-build]');
  if (!root) return;

  var api = window.Aria.api;
  var markdown = window.AriaMarkdown;

  var library = root.querySelector('[data-build-library]');
  var space = root.querySelector('[data-build-space]');
  var wantInput = root.querySelector('#build-want');
  var planButton = root.querySelector('[data-build-plan]');
  var proposalBox = root.querySelector('[data-build-proposal]');
  var noteLine = root.querySelector('[data-build-note]');

  /**
   * Where a project is up to, in words somebody would use about their own.
   *
   * The server has the same six and refuses anything else; this list is what
   * they are called on screen. Nothing here is a gate — a project moves
   * between them freely, and back.
   */
  var STATUSES = [
    { id: 'planning',  label: 'Planning' },
    { id: 'building',  label: 'Building' },
    { id: 'debugging', label: 'Debugging' },
    { id: 'polishing', label: 'Polishing' },
    { id: 'complete',  label: 'Complete' },
    { id: 'paused',    label: 'Paused' }
  ];

  function statusLabel(id) {
    for (var i = 0; i < STATUSES.length; i++) {
      if (STATUSES[i].id === id) return STATUSES[i].label;
    }
    return 'Planning';
  }

  var MODES = [
    {
      id: 'teach',
      label: 'Teach me',
      note: 'You write it. Aria reads, explains and reviews — she has no way to change your files in this mode.'
    },
    {
      id: 'with',
      label: 'With me',
      note: 'You each take a piece. She does one thing at a time and says what she did.'
    },
    {
      id: 'for',
      label: 'For me',
      note: 'She does the implementing and explains the decisions worth knowing about.'
    }
  ];

  var state = {
    ready: true,
    projects: [],
    project: null,
    files: [],
    events: [],
    limits: null,
    undoable: null,
    open: null,
    contents: {},
    tab: 'editor',
    dirty: false,
    saving: false,
    sending: false,
    touched: {},
    console: [],
    errors: 0,
    // What Aria holds about the open project, and what has happened to it.
    memory: [],
    activity: [],
    cameFrom: null,
    // What she noticed after each of her turns, kept against the turn it
    // followed. It is not stored with the event on the server — the facts
    // and the history are the real record, and this is only the line that
    // says she wrote them down — so it belongs here, keyed by event id, and
    // it has to survive a re-render.
    noted: {},
    // Which of the three side panels is showing. The build conversation is
    // the one that matters, so it is what a project opens on.
    aside: 'build',
    // Where a not-yet-created project came from, when Build was arrived at
    // from a topic, a field or a conversation. Composed by the server; the
    // browser only ever holds the reference back to it.
    seed: null
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(className, text) {
    var node = el('button', className, text);
    node.type = 'button';
    return node;
  }

  function go(hash) { window.location.hash = hash; }

  function say(where, message) {
    var existing = where.querySelector('[data-build-error]');
    if (existing) existing.remove();

    var note = el('p', 'lesson__error', message);
    note.setAttribute('data-build-error', '');
    note.setAttribute('role', 'alert');
    where.appendChild(note);
  }

  /* ================================================================== *
   * What you have, and starting something
   * ================================================================== */

  function projectCard(project, onOpen) {
    var card = button('path-card', null);

    var top = el('span', 'path-card__top');
    top.appendChild(el('span', 'path-card__kind', project.kind === 'web' ? 'Web project' : 'Notes'));
    top.appendChild(el('span', 'status status--' + project.status, statusLabel(project.status)));
    card.appendChild(top);

    card.appendChild(el('span', 'path-card__name', project.name));

    if (project.goal) card.appendChild(el('span', 'path-card__tagline', project.goal));

    card.appendChild(
      el(
        'span',
        'path-card__meta',
        (project.file_count === 1 ? '1 file' : project.file_count + ' files') +
          ' · ' + window.Aria.when(project.updated_at)
      )
    );

    card.addEventListener('click', function () { onOpen(project); });
    return card;
  }

  function renderLibrary() {
    var block = root.querySelector('[data-build-mine]');
    var list = root.querySelector('[data-build-list]');

    list.textContent = '';
    block.hidden = !state.projects.length;

    state.projects.forEach(function (project) {
      list.appendChild(projectCard(project, function () { go('#/build/' + project.id); }));
    });

    if (!state.ready && noteLine) {
      noteLine.textContent =
        'Aria isn’t connected to a model on this install, so she can’t plan or build ' +
        'with you. You can still open a project and edit it yourself.';
      if (planButton) planButton.disabled = true;
      if (wantInput) wantInput.disabled = true;
    }
  }

  function loadLibrary() {
    return api
      .get('/api/projects')
      .then(function (data) {
        state.ready = data.ready !== false;
        state.projects = data.projects || [];
        state.limits = data.limits;
        renderLibrary();
        showLibrary();
      })
      .catch(function (error) {
        if (error.status !== 401) say(library, error.message);
        showLibrary();
      });
  }

  function showLibrary() {
    space.hidden = true;
    space.textContent = '';
    library.hidden = false;
  }

  function showSpace() {
    library.hidden = true;
    space.hidden = false;
  }

  /* ---- Aria's proposal ------------------------------------------------- */

  function renderProposal(plan) {
    proposalBox.textContent = '';

    var card = el('div', 'proposal');
    card.appendChild(el('p', 'proposal__name', plan.name));
    if (plan.goal) card.appendChild(el('p', 'proposal__goal', plan.goal));
    if (plan.stack) card.appendChild(el('p', 'proposal__stack', plan.stack));

    var grid = el('div', 'proposal__grid');

    if (plan.files.length) {
      var files = el('div');
      files.appendChild(el('p', 'proposal__label', 'Files'));
      var fileList = el('ul', 'proposal__list');
      plan.files.forEach(function (file) {
        var item = el('li');
        item.appendChild(el('code', null, file.path));
        if (file.purpose) item.appendChild(el('span', 'proposal__purpose', ' — ' + file.purpose));
        fileList.appendChild(item);
      });
      files.appendChild(fileList);
      grid.appendChild(files);
    }

    if (plan.steps.length) {
      var steps = el('div');
      steps.appendChild(el('p', 'proposal__label', 'In this order'));
      var stepList = el('ul', 'proposal__list');
      plan.steps.forEach(function (step) { stepList.appendChild(el('li', null, step)); });
      steps.appendChild(stepList);
      grid.appendChild(steps);
    }

    card.appendChild(grid);

    // Anything she simplified or could not fit. Worth reading before agreeing.
    if (plan.note) card.appendChild(el('p', 'proposal__note', plan.note));

    var actions = el('div', 'proposal__actions');

    var start = button('btn btn--primary', 'Start it');
    start.addEventListener('click', function () {
      start.disabled = true;
      start.textContent = 'Setting it up…';

      api
        .post('/api/projects', {
          name: plan.name,
          goal: plan.goal,
          kind: 'web',
          mode: 'with',
          plan: plan,
          from: state.seed ? state.seed.from : undefined,
          ref: state.seed ? state.seed.ref : undefined
        })
        .then(function (data) {
          proposalBox.textContent = '';
          if (wantInput) wantInput.value = '';
          state.seed = null;
          go('#/build/' + data.project.id);
        })
        .catch(function (error) {
          start.disabled = false;
          start.textContent = 'Start it';
          if (error.status !== 401) say(proposalBox, error.message);
        });
    });
    actions.appendChild(start);

    var again = button('btn btn--secondary', 'Think again');
    again.addEventListener('click', function () { draftPlan(); });
    actions.appendChild(again);

    var drop = button('btn btn--ghost btn--sm', 'Leave it');
    drop.addEventListener('click', function () { proposalBox.textContent = ''; });
    actions.appendChild(drop);

    card.appendChild(actions);
    proposalBox.appendChild(card);
  }

  function draftPlan() {
    var want = wantInput ? wantInput.value.trim() : '';
    if (!want) {
      wantInput.focus();
      return;
    }

    planButton.disabled = true;
    planButton.textContent = 'Aria is thinking…';
    proposalBox.textContent = '';

    api
      .post('/api/projects/plan', { want: want })
      .then(function (data) { renderProposal(data.plan); })
      .catch(function (error) {
        if (error.status !== 401) say(proposalBox, error.message);
      })
      .then(function () {
        planButton.disabled = false;
        planButton.textContent = 'Think it through';
      });
  }

  if (planButton) planButton.addEventListener('click', draftPlan);
  if (wantInput) {
    wantInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        draftPlan();
      }
    });
  }

  /* ================================================================== *
   * Running a project
   *
   * Assembled here and handed to a frame that has no same-origin access and
   * no network. The server is not involved and never sees a running page.
   * ================================================================== */

  var CSP =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
    "img-src data:; font-src data:; connect-src 'none'; form-action 'none'";

  /* Captures what the project prints and hands it out through the one channel
     a sandboxed frame has. Everything is wrapped, because a project that
     throws is exactly the project somebody needs help with. */
  var SHIM = [
    '(function(){',
    '  function show(value){',
    '    if (typeof value === "string") return value;',
    '    if (value instanceof Error) return value.name + ": " + value.message;',
    '    try { return JSON.stringify(value); } catch (e) { return String(value); }',
    '  }',
    '  function post(kind, text){',
    '    try { parent.postMessage({ aria: "run", kind: kind, text: text }, "*"); } catch (e) {}',
    '  }',
    '  ["log","info","warn","error"].forEach(function(kind){',
    '    var original = console[kind];',
    '    console[kind] = function(){',
    '      post(kind, Array.prototype.map.call(arguments, show).join(" "));',
    '      if (original) try { original.apply(console, arguments); } catch (e) {}',
    '    };',
    '  });',
    '  window.addEventListener("error", function(e){',
    '    post("error", e.message + (e.lineno ? " (line " + e.lineno + ")" : ""));',
    '  });',
    '  window.addEventListener("unhandledrejection", function(e){',
    '    post("error", "Unhandled rejection: " + show(e.reason));',
    '  });',
    '})();'
  ].join('\n');

  /** A reference to another file in this project, or null if it points away. */
  function localPath(value) {
    var href = String(value || '').trim();
    if (!href) return null;
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return null; // http:, data:, mailto:
    if (href.indexOf('//') === 0) return null;
    if (href.charAt(0) === '/' || href.charAt(0) === '#') return null;

    return href.replace(/^\.\//, '').split(/[?#]/)[0];
  }

  /**
   * The project as one document.
   *
   * Parsed with DOMParser rather than picked apart with regular expressions —
   * this is HTML somebody else wrote, and a real parser is the only thing
   * that reads it the way the browser will.
   */
  function assemble(files) {
    if (files['index.html'] === undefined) return null;

    var doc = new DOMParser().parseFromString(files['index.html'], 'text/html');
    var head = doc.head;

    var policy = doc.createElement('meta');
    policy.setAttribute('http-equiv', 'Content-Security-Policy');
    policy.setAttribute('content', CSP);
    head.insertBefore(policy, head.firstChild);

    var shim = doc.createElement('script');
    shim.textContent = SHIM;
    head.insertBefore(shim, policy.nextSibling);

    Array.prototype.slice.call(doc.querySelectorAll('link[rel~="stylesheet"][href]')).forEach(
      function (link) {
        var path = localPath(link.getAttribute('href'));
        if (path === null || files[path] === undefined) return;

        var style = doc.createElement('style');
        style.textContent = files[path];
        link.parentNode.replaceChild(style, link);
      }
    );

    Array.prototype.slice.call(doc.querySelectorAll('script[src]')).forEach(function (node) {
      var path = localPath(node.getAttribute('src'));
      if (path === null || files[path] === undefined) return;

      var script = doc.createElement('script');
      if (node.type) script.type = node.type;
      script.textContent = files[path];
      node.parentNode.replaceChild(script, node);
    });

    // Images have to become data URIs: the policy blocks everything else, and
    // there is no server to fetch them from anyway.
    Array.prototype.slice.call(doc.querySelectorAll('img[src]')).forEach(function (node) {
      var path = localPath(node.getAttribute('src'));
      if (path === null || files[path] === undefined) return;
      if (!/\.svg$/i.test(path)) return;

      node.setAttribute(
        'src',
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(files[path])
      );
    });

    return '<!doctype html>\n' + doc.documentElement.outerHTML;
  }

  /* ---- Listening to the frame ---------------------------------------- */

  var frame = null;
  var reportTimer = null;

  window.addEventListener('message', function (event) {
    if (!frame || event.source !== frame.contentWindow) return;

    var payload = event.data;
    if (!payload || payload.aria !== 'run') return;

    state.console.push({ kind: payload.kind, text: String(payload.text || '') });
    if (payload.kind === 'error') state.errors++;

    if (state.console.length > 200) state.console = state.console.slice(-200);
    paintConsole();

    // Sent up once the run has gone quiet, so Aria can be asked what it said.
    clearTimeout(reportTimer);
    reportTimer = setTimeout(reportRun, 900);
  });

  function reportRun() {
    if (!state.project) return;

    var output = state.console
      .map(function (line) { return line.kind.toUpperCase() + ': ' + line.text; })
      .join('\n');

    api
      .post('/api/projects/' + state.project.id + '/run', {
        output: output,
        errors: state.errors
      })
      .catch(function () {
        // Not being able to file the output is not worth interrupting anybody
        // over; the console is on screen either way.
      });
  }

  function paintConsole() {
    var box = space.querySelector('[data-console]');
    if (!box) return;

    box.textContent = '';
    state.console.forEach(function (line) {
      var row = el('div', 'console__line console__line--' + line.kind);
      row.appendChild(el('span', 'console__kind', line.kind));
      row.appendChild(el('span', null, line.text));
      box.appendChild(row);
    });
    box.scrollTop = box.scrollHeight;
  }

  /* ================================================================== *
   * The workspace
   * ================================================================== */

  /**
   * The status, and changing it.
   *
   * A menu rather than a set of buttons, because six of anything in a narrow
   * rail is a wall. Aria proposes one from what actually happened; choosing
   * one here says it is theirs, and she stops proposing after that — being
   * told a project is paused and having it announce itself as building again
   * is software not listening.
   */
  function statusControl() {
    var row = el('div', 'rail-status');

    // One control, not a badge beside a menu that says the same word. It
    // wears the status colour itself, so the rail reads the same way the
    // cards do while still being the thing you change it with.
    var picker = el('select', 'rail-status__pick status status--' + state.project.status);
    picker.setAttribute('aria-label', 'Where this project is up to');

    STATUSES.forEach(function (status) {
      var option = el('option', null, status.label);
      option.value = status.id;
      if (status.id === state.project.status) option.selected = true;
      picker.appendChild(option);
    });

    picker.addEventListener('change', function () {
      var wanted = picker.value;
      picker.disabled = true;

      api
        .patch('/api/projects/' + state.project.id, { status: wanted })
        .then(function (data) {
          state.project = data.project;
          state.activity = data.activity || state.activity;
          renderSpace();
        })
        .catch(function (error) {
          picker.disabled = false;
          picker.value = state.project.status;
          if (error.status !== 401) say(row, error.message);
        });
    });

    row.appendChild(picker);
    return row;
  }

  function fileRail() {
    var panel = el('aside', 'space__panel');

    var head = el('div', 'rail-project');
    var back = button('rail-project__back', null);
    back.appendChild(el('span', null, '←'));
    back.appendChild(el('span', null, 'All projects'));
    back.addEventListener('click', function () { go('#/build'); });
    head.appendChild(back);

    head.appendChild(el('p', 'rail-project__name', state.project.name));
    if (state.project.goal) head.appendChild(el('p', 'rail-project__goal', state.project.goal));

    head.appendChild(statusControl());

    // Her record of what was being done. The one line that answers "what was
    // I in the middle of?" three weeks later.
    if (state.project.task) {
      var task = el('p', 'rail-project__task');
      task.appendChild(el('span', 'rail-project__task-label', 'Last on: '));
      task.appendChild(el('span', null, state.project.task));
      head.appendChild(task);
    }

    if (state.cameFrom) head.appendChild(el('p', 'rail-project__origin', state.cameFrom));

    panel.appendChild(head);

    var bar = el('div', 'space__head');
    bar.appendChild(el('p', 'space__title', 'Files'));

    var add = button('btn btn--ghost btn--sm', 'New');
    bar.appendChild(add);
    panel.appendChild(bar);

    var body = el('div', 'space__body');
    add.addEventListener('click', function () { newFile(body); });
    var list = el('div', 'files');

    if (!state.files.length) {
      list.appendChild(
        el('p', 'files__empty', 'No files yet. Add one, or ask Aria to make a start.')
      );
    }

    state.files.forEach(function (file) {
      var row = button(
        'file' + (state.touched[file.path] ? ' file--touched' : ''),
        null
      );
      row.setAttribute('aria-current', String(file.path === state.open));
      row.appendChild(el('span', 'file__name', file.path));
      row.appendChild(el('span', 'file__bytes', String(file.bytes)));
      row.addEventListener('click', function () { openFile(file.path); });
      list.appendChild(row);
    });

    body.appendChild(list);
    panel.appendChild(body);

    if (state.open) {
      var foot = el('div', 'space__foot');

      var rename = button('btn btn--ghost btn--sm', 'Rename');
      rename.addEventListener('click', function () { renameOpen(foot); });
      foot.appendChild(rename);

      var drop = button('btn btn--ghost btn--sm', 'Delete');
      drop.addEventListener('click', function () { deleteOpen(foot); });
      foot.appendChild(drop);

      panel.appendChild(foot);
    }

    return panel;
  }

  /**
   * A one-field question, asked in place.
   *
   * Not window.prompt: a browser dialog cannot be styled, cannot show the
   * server's refusal next to the box that caused it, and stops the rest of
   * the page dead while it is open.
   */
  function askForName(where, options) {
    var existing = where.querySelector('[data-inline]');
    if (existing) existing.remove();

    var box = el('div', 'build-note');
    box.setAttribute('data-inline', '');

    var form = el('form', 'build-composer');
    var input = el('input');
    input.type = 'text';
    input.className = 'field__input';
    input.value = options.value || '';
    input.placeholder = options.placeholder || '';
    input.setAttribute('aria-label', options.label);
    input.spellcheck = false;

    var go_ = el('button', 'btn btn--primary btn--sm', options.action);
    go_.type = 'submit';

    form.appendChild(input);
    form.appendChild(go_);

    box.appendChild(el('p', null, options.label));
    box.appendChild(form);

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var value = input.value.trim();
      if (!value) return;

      go_.disabled = true;

      options
        .onSubmit(value)
        .then(function () { box.remove(); })
        .catch(function (error) {
          go_.disabled = false;
          if (error.status !== 401) say(box, error.message);
        });
    });

    where.appendChild(box);
    input.focus();
    input.select();
  }

  function newFile(where) {
    askForName(where, {
      label: 'New file',
      placeholder: 'app.js, or parts/list.js',
      action: 'Create',
      onSubmit: function (path) {
        return api
          .put('/api/projects/' + state.project.id + '/file', { path: path, content: '' })
          .then(function (data) {
            state.files = data.files;
            state.contents[data.path] = '';
            state.open = data.path;
            state.tab = 'editor';
            renderSpace();
          });
      }
    });
  }

  function renameOpen(where) {
    var from = state.open;

    askForName(where, {
      label: 'Rename ' + from + ' to',
      value: from,
      action: 'Rename',
      onSubmit: function (to) {
        if (to === from) return Promise.resolve();

        return api
          .post('/api/projects/' + state.project.id + '/rename', { from: from, to: to })
          .then(function (data) {
            state.contents[data.to] = state.contents[data.from];
            delete state.contents[data.from];
            state.files = data.files;
            state.open = data.to;
            renderSpace();
          });
      }
    });
  }

  /** Deleting is asked about rather than done, and asked about in place. */
  function deleteOpen(foot) {
    if (foot.querySelector('[data-confirm]')) return;

    var box = el('div', 'build-note');
    box.setAttribute('data-confirm', '');
    box.appendChild(el('p', null, 'Delete ' + state.open + '? This one does not come back.'));

    var row = el('div', 'practice__row');

    var yes = button('btn btn--primary btn--sm', 'Delete it');
    yes.addEventListener('click', function () {
      api
        .del('/api/projects/' + state.project.id + '/file?path=' + encodeURIComponent(state.open))
        .then(function (data) {
          delete state.contents[state.open];
          state.files = data.files;
          state.open = state.files.length ? state.files[0].path : null;
          renderSpace();
          if (state.open) openFile(state.open);
        })
        .catch(function (error) {
          if (error.status !== 401) say(foot, error.message);
        });
    });

    var no = button('btn btn--ghost btn--sm', 'Keep it');
    no.addEventListener('click', function () { box.remove(); });

    row.appendChild(yes);
    row.appendChild(no);
    box.appendChild(row);
    foot.appendChild(box);
  }

  /* ---- The middle: editor or preview ---------------------------------- */

  var editorArea = null;
  var saveTimer = null;

  function gutterFor(text) {
    var lines = String(text).split('\n').length;
    var out = [];
    for (var i = 1; i <= lines; i++) out.push(i);
    return out.join('\n');
  }

  function markSaved(word) {
    var badge = space.querySelector('[data-saved]');
    if (badge) badge.textContent = word;
  }

  function saveOpen() {
    if (!state.open || !editorArea) return Promise.resolve();

    var path = state.open;
    var content = editorArea.value;

    if (state.contents[path] === content) return Promise.resolve();

    state.saving = true;
    markSaved('Saving…');

    return api
      .put('/api/projects/' + state.project.id + '/file', { path: path, content: content })
      .then(function (data) {
        state.contents[path] = content;
        state.files = data.files;
        state.dirty = false;
        state.saving = false;
        markSaved('Saved');
        paintRailBytes();
      })
      .catch(function (error) {
        state.saving = false;
        markSaved('Not saved');
        if (error.status !== 401) say(space, error.message);
      });
  }

  /** Only the sizes change on a save, so the whole rail does not need rebuilding. */
  function paintRailBytes() {
    var rows = space.querySelectorAll('.file');
    Array.prototype.forEach.call(rows, function (row, index) {
      var file = state.files[index];
      if (file) row.querySelector('.file__bytes').textContent = String(file.bytes);
    });
  }

  function editorPanel() {
    var panel = el('div', 'space__panel space--main');

    var head = el('div', 'space__head');

    var tabs = el('div', 'tabs');
    [
      { id: 'editor', label: state.open || 'Editor' },
      { id: 'preview', label: 'Preview' }
    ].forEach(function (tab) {
      var node = button('tab', tab.label);
      node.setAttribute('aria-selected', String(state.tab === tab.id));
      node.addEventListener('click', function () {
        if (state.tab === tab.id) return;
        saveOpen().then(function () {
          state.tab = tab.id;
          renderSpace();
        });
      });
      tabs.appendChild(node);
    });

    head.appendChild(tabs);
    head.appendChild(el('span', 'space__title', ''));

    if (state.tab === 'editor') {
      var saved = el('span', 'saved', '');
      saved.setAttribute('data-saved', '');
      head.appendChild(saved);
    } else {
      var run = button('btn btn--primary btn--sm', 'Run');
      run.addEventListener('click', function () { runProject(); });
      head.appendChild(run);

      var stop = button('btn btn--ghost btn--sm', 'Stop');
      stop.addEventListener('click', function () { stopProject(); });
      head.appendChild(stop);
    }

    panel.appendChild(head);

    if (state.tab === 'preview') {
      panel.appendChild(previewBody());
    } else if (!state.open) {
      panel.appendChild(
        el(
          'div',
          'editor__empty',
          'Pick a file on the left, or ask Aria to make a start on one.'
        )
      );
    } else {
      var editor = el('div', 'editor');
      var gutter = el('div', 'editor__gutter');

      editorArea = el('textarea', 'editor__area');
      editorArea.spellcheck = false;
      editorArea.setAttribute('aria-label', 'Editing ' + state.open);
      editorArea.value = state.contents[state.open] == null ? '' : state.contents[state.open];
      gutter.textContent = gutterFor(editorArea.value);

      editorArea.addEventListener('input', function () {
        gutter.textContent = gutterFor(editorArea.value);
        state.dirty = true;
        markSaved('');
        clearTimeout(saveTimer);
        saveTimer = setTimeout(saveOpen, 900);
      });

      editorArea.addEventListener('scroll', function () {
        gutter.scrollTop = editorArea.scrollTop;
      });

      editorArea.addEventListener('keydown', function (event) {
        if (event.key === 'Tab') {
          event.preventDefault();
          var at = editorArea.selectionStart;
          var end = editorArea.selectionEnd;
          editorArea.value =
            editorArea.value.slice(0, at) + '  ' + editorArea.value.slice(end);
          editorArea.selectionStart = editorArea.selectionEnd = at + 2;
          editorArea.dispatchEvent(new Event('input'));
        }

        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          clearTimeout(saveTimer);
          saveOpen();
        }
      });

      editor.appendChild(gutter);
      editor.appendChild(editorArea);
      panel.appendChild(editor);
    }

    var out = el('div', 'console');
    out.setAttribute('data-console', '');
    panel.appendChild(out);

    return panel;
  }

  function previewBody() {
    var box = el('div', 'preview');

    if (state.contents['index.html'] === undefined) {
      box.appendChild(
        el(
          'div',
          'preview__idle',
          'A web project runs from index.html, and this one hasn’t got one yet.'
        )
      );
    } else {
      var idle = el('div', 'preview__idle');
      idle.setAttribute('data-preview-slot', '');
      idle.appendChild(el('p', null, 'Press Run to open it.'));
      idle.appendChild(
        el('p', null, 'It runs here in the page, not on a server, so nothing is published.')
      );
      box.appendChild(idle);
    }

    box.appendChild(
      el(
        'p',
        'preview__fence',
        'The preview runs in a sandboxed frame: no access to your account, and no ' +
          'network from inside it. Anything it prints appears below and Aria can read it.'
      )
    );

    return box;
  }

  function runProject() {
    var document_ = assemble(state.contents);
    if (!document_) return;

    stopProject();

    state.console = [];
    state.errors = 0;
    paintConsole();

    var slot = space.querySelector('[data-preview-slot]');
    if (!slot) return;

    frame = document.createElement('iframe');
    frame.className = 'preview__frame';
    frame.title = 'Preview of ' + state.project.name;
    // allow-scripts and nothing else: an opaque origin, so the frame cannot
    // reach this page, its cookies or its storage.
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('srcdoc', document_);

    slot.replaceWith(frame);
  }

  function stopProject() {
    if (!frame) return;

    var slot = el('div', 'preview__idle');
    slot.setAttribute('data-preview-slot', '');
    slot.appendChild(el('p', null, 'Stopped. Press Run to start it again.'));

    frame.replaceWith(slot);
    frame = null;
  }

  /* ---- Aria's panel ---------------------------------------------------- */

  function modeRow() {
    var row = el('div', 'modes');

    MODES.forEach(function (mode) {
      var node = button('mode', mode.label);
      node.setAttribute('aria-pressed', String(state.project.mode === mode.id));
      node.addEventListener('click', function () {
        if (state.project.mode === mode.id) return;

        api
          .patch('/api/projects/' + state.project.id, { mode: mode.id })
          .then(function (data) {
            state.project = data.project;
            renderSpace();
          })
          .catch(function (error) {
            if (error.status !== 401) say(space, error.message);
          });
      });
      row.appendChild(node);
    });

    return row;
  }

  function stepList(steps) {
    var box = el('div', 'steps');

    steps.forEach(function (step) {
      var wrote = ['write_file', 'patch_file', 'rename_file', 'delete_file'].indexOf(step.name) !== -1;
      var row = el(
        'div',
        'step' + (step.failed ? ' step--failed' : wrote ? ' step--wrote' : '')
      );
      row.appendChild(el('span', 'step__mark'));
      row.appendChild(el('span', null, step.note));
      box.appendChild(row);
    });

    return box;
  }

  function eventNode(event) {
    // Something the workspace did rather than something either of you said —
    // an undo, most often. Its own class, because it is not a mode note and
    // sharing one would mean it changed whenever that did.
    if (event.role === 'system') {
      return el('p', 'build-system', event.content);
    }

    var article = el('article', 'msg msg--' + (event.role === 'user' ? 'user' : 'aria'));

    if (event.role !== 'user') {
      var mark = el('span', 'aria-mark msg__mark');
      mark.setAttribute('aria-hidden', 'true');
      article.appendChild(mark);
    }

    var body = el('div', 'msg__body');

    if (event.role === 'user') body.textContent = event.content;
    else {
      var work = event.work || {};
      if (work.steps && work.steps.length) body.appendChild(stepList(work.steps));
      body.appendChild(markdown.render(event.content));
      if (work.changed && work.changed.length) body.appendChild(changedRow(work.changed));

      var noted = state.noted[event.id];
      if (noted) body.appendChild(notedLine(noted));
    }

    article.appendChild(body);
    return article;
  }

  /* ---- What she knows about this project ------------------------------- */

  var FACT_LABEL = {
    architecture: 'Structure',
    stack: 'Built from',
    storage: 'Data',
    decision: 'Decided',
    convention: 'Convention',
    constraint: 'Constraint',
    bug: 'Known fault',
    next: 'Next'
  };

  /**
   * The project's own memory, shown plainly.
   *
   * This is a different thing from what Aria remembers about the person, and
   * it is kept in a different place for the same reason it is shown in a
   * different place: it belongs to this project. Anything she has wrong can
   * be removed here, which matters more than it looks — a wrong fact about a
   * project is worse than a missing one, because the next thing she builds
   * sits on top of it.
   */
  function knowsBody() {
    var body = el('div', 'space__body');

    if (!state.memory.length) {
      body.appendChild(
        el(
          'p',
          'build-note',
          'Nothing yet. As you work on this together she picks up the things that ' +
            'stay true about it — where the data lives, what was decided, what is ' +
            'still broken — so they do not have to be explained twice.'
        )
      );
      return body;
    }

    var list = el('div', 'knows');

    state.memory.forEach(function (fact) {
      var row = el('div', 'knows__row');

      var head = el('div', 'knows__head');
      head.appendChild(el('span', 'knows__label', FACT_LABEL[fact.fact_type] || 'Noted'));

      // A guess is never shown as a fact.
      if (fact.confidence === 'low') {
        head.appendChild(el('span', 'knows__hedge', 'not certain'));
      }

      var drop = button('knows__forget', 'Forget');
      drop.setAttribute('aria-label', 'Forget: ' + fact.content);
      drop.addEventListener('click', function () {
        drop.disabled = true;
        api
          .del('/api/projects/' + state.project.id + '/memory/' + fact.id)
          .then(function (data) {
            state.memory = data.memory;
            renderSpace();
          })
          .catch(function (error) {
            drop.disabled = false;
            if (error.status !== 401) say(row, error.message);
          });
      });
      head.appendChild(drop);

      row.appendChild(head);
      row.appendChild(el('p', 'knows__content', fact.content));
      list.appendChild(row);
    });

    body.appendChild(list);
    return body;
  }

  /* ---- What has happened to it ----------------------------------------- */

  var ACTIVITY_MARK = {
    started: '●',
    'file-added': '+',
    'file-removed': '−',
    feature: '✓',
    fix: '✓',
    architecture: '◆',
    status: '→',
    renamed: '✎'
  };

  /**
   * The project's history.
   *
   * Deliberately short. It holds the handful of moments somebody would
   * actually recount — it started, a file appeared, a feature landed, a bug
   * went — and not every turn of the conversation, which is in the Build tab
   * where it belongs. A history that records everything is the conversation
   * again with worse formatting.
   */
  function historyBody() {
    var body = el('div', 'space__body');

    if (!state.activity.length) {
      body.appendChild(el('p', 'build-note', 'Nothing has happened to it yet.'));
      return body;
    }

    var list = el('ol', 'history');

    state.activity.forEach(function (item) {
      var row = el('li', 'history__row history__row--' + item.kind);
      row.appendChild(el('span', 'history__mark', ACTIVITY_MARK[item.kind] || '·'));

      var text = el('div', 'history__body');
      text.appendChild(el('p', 'history__what', item.summary));
      text.appendChild(el('p', 'history__when', window.Aria.when(item.created_at)));
      row.appendChild(text);

      list.appendChild(row);
    });

    body.appendChild(list);
    return body;
  }

  function ariaPanel() {
    var panel = el('aside', 'space__panel');

    var head = el('div', 'space__head');

    var asides = el('div', 'tabs');
    [
      { id: 'build', label: 'Aria' },
      { id: 'knows', label: 'Knows' },
      { id: 'history', label: 'History' }
    ].forEach(function (tab) {
      var node = button('tab', tab.label);
      node.setAttribute('aria-selected', String(state.aside === tab.id));
      node.addEventListener('click', function () {
        if (state.aside === tab.id) return;
        state.aside = tab.id;
        renderSpace();
      });
      asides.appendChild(node);
    });

    head.appendChild(asides);

    if (state.aside !== 'build') {
      panel.appendChild(head);
      panel.appendChild(state.aside === 'knows' ? knowsBody() : historyBody());
      return panel;
    }

    if (state.undoable) {
      var undo = button('btn btn--ghost btn--sm', 'Undo her last changes');
      undo.addEventListener('click', function () {
        undo.disabled = true;
        api
          .post('/api/projects/' + state.project.id + '/undo', {})
          .then(function (data) {
            state.files = data.files;
            state.events = data.events;
            state.undoable = data.undoable;
            state.touched = {};
            return refreshContents();
          })
          .then(renderSpace)
          .catch(function (error) {
            undo.disabled = false;
            if (error.status !== 401) say(panel, error.message);
          });
      });
      head.appendChild(undo);
    }

    panel.appendChild(head);
    panel.appendChild(modeRow());

    var note = MODES.filter(function (mode) { return mode.id === state.project.mode; })[0];
    panel.appendChild(el('p', 'mode__note', note ? note.note : ''));

    var body = el('div', 'space__body');
    var log = el('div', 'build-log');
    log.setAttribute('data-build-log', '');

    if (!state.events.length) {
      log.appendChild(
        el(
          'p',
          'build-note',
          state.ready
            ? 'Tell her what you want next. She can read your files and change them — ' +
              'and everything she changes can be put back in one press.'
            : 'Aria isn’t connected to a model on this install, so she can’t work on ' +
              'this with you. The editor and the preview are yours either way.'
        )
      );
    }

    state.events.forEach(function (event) { log.appendChild(eventNode(event)); });

    body.appendChild(log);
    panel.appendChild(body);

    var foot = el('div', 'space__foot');
    var form = el('form', 'build-composer');

    var input = el('textarea');
    input.rows = 2;
    input.placeholder = state.ready ? 'What next?' : 'Aria can’t work on this right now.';
    input.disabled = !state.ready || state.sending;
    input.setAttribute('aria-label', 'Ask Aria to do something in this project');

    var send = el('button', 'btn btn--primary btn--sm', 'Send');
    send.type = 'submit';
    send.disabled = !state.ready || state.sending;

    form.appendChild(input);
    form.appendChild(send);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      ask(text, log, panel);
    });

    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit'));
      }
    });

    foot.appendChild(form);
    panel.appendChild(foot);

    return panel;
  }

  /* ---- Asking her to do something -------------------------------------- */

  function ask(text, log, panel) {
    if (state.sending) return;
    state.sending = true;

    // Save what is in the editor first: she is about to read these files, and
    // reading a version the person can see but the server cannot would make
    // her wrong for no reason.
    clearTimeout(saveTimer);

    var mine = eventNode({ role: 'user', content: text });
    log.appendChild(mine);

    var hers = el('article', 'msg msg--aria msg--thinking');
    var mark = el('span', 'aria-mark msg__mark');
    mark.setAttribute('data-state', 'thinking');
    mark.setAttribute('aria-hidden', 'true');
    hers.appendChild(mark);

    var body = el('div', 'msg__body');
    var steps = el('div', 'steps');
    var thinking = el('span', null, 'Working…');
    body.appendChild(steps);
    body.appendChild(thinking);
    hers.appendChild(body);
    log.appendChild(hers);
    hers.scrollIntoView({ block: 'nearest' });

    var controls = panel.querySelectorAll('.build-composer textarea, .build-composer button');
    Array.prototype.forEach.call(controls, function (node) { node.disabled = true; });

    saveOpen()
      .then(function () {
        return window.Aria.stream('/api/projects/' + state.project.id + '/message', {
          content: text,
          open: state.open
        });
      })
      .then(function (response) {
        return window.Aria.receive(
          response,
          function () {},
          function (name, payload) {
            if (name === 'step') {
              var step = payload.step;
              var wrote =
                ['write_file', 'patch_file', 'rename_file', 'delete_file'].indexOf(step.name) !== -1;
              var row = el(
                'div',
                'step' + (step.failed ? ' step--failed' : wrote ? ' step--wrote' : '')
              );
              row.appendChild(el('span', 'step__mark'));
              row.appendChild(el('span', null, step.note));
              steps.appendChild(row);
              hers.scrollIntoView({ block: 'nearest' });
            }

            if (name === 'done') {
              hers.classList.remove('msg--thinking');
              thinking.remove();
              body.appendChild(markdown.render(payload.event.content));

              state.events.push(payload.event);
              state.files = payload.files;
              state.touched = {};
              (payload.changed || []).forEach(function (change) {
                state.touched[change.path] = change.action;
              });

              if (payload.changed && payload.changed.length) {
                state.undoable = payload.batch;
                body.appendChild(changedRow(payload.changed));
              }

              // Her edits are now the truth; whatever the editor is showing
              // is not.
              refreshContents().then(function () {
                renderSpace();
                var fresh = space.querySelector('[data-build-log]');
                if (fresh) fresh.scrollIntoView({ block: 'end' });
              });
            }

            // Her reply is already on the screen. This is what she made of
            // her own turn afterwards — what is now true about the project,
            // where it is up to, and anything worth recounting later.
            if (name === 'noted') {
              state.project = payload.project;
              state.memory = payload.memory || state.memory;
              state.activity = payload.activity || state.activity;

              // Kept against the turn it followed rather than appended to the
              // bubble: `done` has already queued a re-render, and anything
              // put straight into the DOM here would be attached to a node
              // that is about to be thrown away.
              var last = state.events[state.events.length - 1];
              if (last && (payload.learned || payload.moment)) {
                state.noted[last.id] = { learned: payload.learned, moment: payload.moment };
              }

              renderSpace();
              var noted = space.querySelector('[data-build-log]');
              if (noted) noted.scrollIntoView({ block: 'end' });
            }

            if (name === 'error') {
              hers.remove();
              mine.remove();
              state.files = payload.files || state.files;
              say(panel, payload.message);
            }
          }
        );
      })
      .catch(function (error) {
        hers.remove();
        mine.remove();
        if (error.status !== 401) say(panel, error.message);
      })
      .then(function () {
        state.sending = false;
        Array.prototype.forEach.call(controls, function (node) { node.disabled = !state.ready; });
      });
  }

  /**
   * What she made of her own turn.
   *
   * Said out loud rather than by silently rearranging a panel somebody may
   * not be looking at, and only when something actually changed — a turn
   * that taught her nothing says nothing.
   */
  function notedLine(noted) {
    var parts = [];

    if (noted.learned) {
      parts.push(
        noted.learned === 1
          ? 'Noted one thing about the project.'
          : 'Noted ' + noted.learned + ' things about the project.'
      );
    }
    if (noted.moment) parts.push(noted.moment.summary);

    var line = el('p', 'build-noted', parts.join(' '));
    line.appendChild(el('span', 'build-noted__where', ' — see Knows'));
    return line;
  }

  function changedRow(changed) {
    var row = el('div', 'changed');
    row.appendChild(el('span', null, changed.length === 1 ? 'Changed' : 'Changed ' + changed.length + ' files:'));
    changed.forEach(function (change) {
      row.appendChild(el('span', 'changed__file', change.path));
    });
    return row;
  }

  /* ---- Loading --------------------------------------------------------- */

  /** Pulls down every file's contents, which the preview needs anyway. */
  function refreshContents() {
    var wanted = state.files.map(function (file) { return file.path; });

    return Promise.all(
      wanted.map(function (path) {
        return api
          .get('/api/projects/' + state.project.id + '/file?path=' + encodeURIComponent(path))
          .then(function (data) { return data; })
          .catch(function () { return null; });
      })
    ).then(function (results) {
      var next = {};
      results.forEach(function (file) {
        if (file) next[file.path] = file.content;
      });
      state.contents = next;

      if (state.open && next[state.open] === undefined) state.open = null;
      if (!state.open && wanted.length) {
        state.open = wanted.indexOf('index.html') !== -1 ? 'index.html' : wanted[0];
      }
    });
  }

  function openFile(path) {
    if (path === state.open) return;

    saveOpen().then(function () {
      state.open = path;
      state.tab = 'editor';
      renderSpace();
      if (editorArea) editorArea.focus();

      // So that reopening the project reopens the file. Deliberately not
      // awaited and deliberately silent: it is a convenience, and a failed
      // one should never interrupt somebody who is already typing.
      api.put('/api/projects/' + state.project.id + '/open', { path: path }).catch(function () {});
    });
  }

  function renderSpace() {
    space.textContent = '';
    editorArea = null;

    var grid = el('div', 'space');
    grid.appendChild(fileRail());
    grid.appendChild(editorPanel());
    grid.appendChild(ariaPanel());

    space.appendChild(grid);
    showSpace();
    paintConsole();

    var log = space.querySelector('[data-build-log]');
    if (log && log.parentNode) log.parentNode.scrollTop = log.parentNode.scrollHeight;
  }

  function loadProject(id) {
    space.textContent = '';
    space.appendChild(el('p', 'learn__loading', 'Opening…'));
    showSpace();

    return api
      .get('/api/projects/' + encodeURIComponent(id))
      .then(function (data) {
        state.ready = data.ready !== false;
        state.project = data.project;
        state.files = data.files;
        state.events = data.events;
        state.limits = data.limits;
        state.undoable = data.undoable;
        state.memory = data.memory || [];
        state.activity = data.activity || [];
        state.cameFrom = data.came_from || null;
        state.touched = {};
        state.tab = 'editor';
        state.aside = 'build';
        // Back to the file they were last in. Coming back to a project and
        // being handed a file list is coming back to a directory.
        state.open =
          data.project.open_path &&
          (data.files || []).some(function (file) { return file.path === data.project.open_path; })
            ? data.project.open_path
            : null;
        state.console = [];
        state.errors = 0;

        return refreshContents();
      })
      .then(renderSpace)
      .catch(function (error) {
        if (error.status === 401) return;
        space.textContent = '';
        var back = button('rail-project__back', null);
        back.appendChild(el('span', null, '←'));
        back.appendChild(el('span', null, 'All projects'));
        back.addEventListener('click', function () { go('#/build'); });
        space.appendChild(back);
        space.appendChild(el('p', 'learn__loading', error.message));
      });
  }

  /* ================================================================== *
   * The Projects page
   *
   * The same list, read-only, so that a section in the rail is never a lie
   * about what exists.
   * ================================================================== */

  var projectsBox = document.querySelector('[data-projects-list]');
  var projectsEmpty = document.querySelector('[data-projects-empty]');
  var projectsLoading = document.querySelector('[data-projects-loading]');

  /**
   * One project, in full.
   *
   * Everything on this card is something that exists: a status somebody or
   * Aria set, a task she recorded, a line of history that happened, a file
   * count. There is no progress bar, because there is no number that could
   * honestly go in one — a project is not a percentage — and no assignee,
   * priority or due date, because this is somebody's own workshop and not a
   * ticketing system.
   */
  function fullCard(project) {
    var card = button('project-card', null);

    var top = el('div', 'project-card__top');
    top.appendChild(el('span', 'status status--' + project.status, statusLabel(project.status)));
    top.appendChild(
      el(
        'span',
        'project-card__edited',
        'Edited ' + window.Aria.when(project.updated_at)
      )
    );
    card.appendChild(top);

    card.appendChild(el('p', 'project-card__name', project.name));
    if (project.goal) card.appendChild(el('p', 'project-card__goal', project.goal));

    // What they were in the middle of. The line that makes coming back
    // possible rather than a re-read of the whole thing.
    if (project.task) {
      var task = el('p', 'project-card__task');
      task.appendChild(el('span', 'project-card__task-label', 'Last time: '));
      task.appendChild(el('span', null, project.task));
      card.appendChild(task);
    }

    var foot = el('div', 'project-card__foot');

    if (project.stack) foot.appendChild(el('span', 'project-card__stack', project.stack));

    foot.appendChild(
      el(
        'span',
        'project-card__files',
        project.file_count === 1 ? '1 file' : project.file_count + ' files'
      )
    );

    card.appendChild(foot);

    if (project.latest) {
      card.appendChild(
        el('p', 'project-card__latest', project.latest.summary + ' · ' + window.Aria.when(project.latest.at))
      );
    }

    card.addEventListener('click', function () { go('#/build/' + project.id); });
    return card;
  }

  function renderProjectsPage() {
    if (!projectsBox) return;

    projectsLoading.hidden = true;
    projectsBox.textContent = '';
    projectsBox.hidden = !state.projects.length;
    projectsEmpty.hidden = state.projects.length > 0;

    state.projects.forEach(function (project) {
      projectsBox.appendChild(fullCard(project));
    });
  }

  /* ================================================================== *
   * Arriving from somewhere else
   *
   * A topic, a field or a conversation can send somebody here having already
   * decided to build something. What they get is the box filled in and a plan
   * already being drafted — not a project. Nothing has been created and
   * nothing is written until they read the plan and say yes.
   *
   * The sentence in the box is written by the server from the thing they were
   * actually looking at. This only ever carries the reference.
   * ================================================================== */

  function startFrom(from, ref) {
    stopProject();
    state.project = null;
    state.seed = null;
    showLibrary();

    loadLibrary();

    api
      .get('/api/projects/seed?from=' + encodeURIComponent(from) + '&ref=' + encodeURIComponent(ref))
      .then(function (data) {
        // The topic was renamed, the conversation deleted, the field retired.
        // Build opens the way it always does and nobody is told off.
        if (!data.seed) return;

        state.seed = { from: data.seed.from, ref: data.seed.ref };

        if (wantInput) {
          wantInput.value = data.seed.want;
          wantInput.focus();
          wantInput.setSelectionRange(wantInput.value.length, wantInput.value.length);
        }

        draftPlan();
      })
      .catch(function () {
        // Same as above: an idea that did not survive the trip is not an
        // error worth a message on an otherwise working page.
      });
  }

  /* ================================================================== *
   * Carrying on with something
   *
   * Home's other half. Not a duplicate of the Projects page — one project,
   * the one they would most likely open, with the line saying what they were
   * in the middle of. A project marked complete or paused is not offered:
   * suggesting somebody resume something they have just declared finished is
   * the software insisting it knows better.
   * ================================================================== */

  var buildingSlot = document.querySelector('[data-home-building]');

  function buildingCard(resume) {
    var card = el('aside', 'resume resume--build');

    var body = el('div', 'resume__body');

    var where = el('p', 'resume__where');
    where.appendChild(el('span', null, resume.project.name));
    where.appendChild(
      el('span', 'status status--' + resume.project.status, statusLabel(resume.project.status))
    );
    body.appendChild(where);

    body.appendChild(el('p', 'resume__line', resume.line));
    card.appendChild(body);

    var actions = el('div', 'resume__actions');

    var carryOn = button('btn btn--primary', 'Continue building');
    carryOn.addEventListener('click', function () { go('#/build/' + resume.project.id); });
    actions.appendChild(carryOn);

    var all = button('btn btn--secondary', 'All projects');
    all.addEventListener('click', function () { go('#/projects'); });
    actions.appendChild(all);

    card.appendChild(actions);
    return card;
  }

  function loadBuilding() {
    if (!buildingSlot) return;

    api
      .get('/api/projects/resume')
      .then(function (data) {
        buildingSlot.textContent = '';
        if (data.resume) buildingSlot.appendChild(buildingCard(data.resume));
        window.Aria.homeOffers('build', Boolean(data.resume));
      })
      .catch(function () {
        // Home is perfectly usable without it, and a failed extra is not
        // worth an error message on somebody's greeting.
        window.Aria.homeOffers('build', false);
      });
  }

  /* ================================================================== *
   * Routing
   * ================================================================== */

  function route() {
    var parts = window.location.hash.replace(/^#\/?/, '').split('/');

    // Coming back to Home: what it offers may have moved on since it loaded.
    if (parts[0] === '' || parts[0] === 'home') {
      loadBuilding();
      return;
    }

    if (parts[0] === 'projects') {
      api
        .get('/api/projects')
        .then(function (data) {
          state.projects = data.projects || [];
          renderProjectsPage();
        })
        .catch(function () {
          if (projectsLoading) projectsLoading.hidden = true;
        });
      return;
    }

    if (parts[0] !== 'build') return;

    // #/build/start/learn/how-the-web-works/client-and-server — the reference
    // keeps its own slashes, so it is everything after the source.
    if (parts[1] === 'start' && parts[2]) {
      startFrom(parts[2], parts.slice(3).join('/'));
      return;
    }

    if (parts[1]) loadProject(parts[1]);
    else {
      stopProject();
      state.project = null;
      loadLibrary();
    }
  }

  window.addEventListener('hashchange', route);
  route();
  loadBuilding();
})();
