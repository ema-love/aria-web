/* ==========================================================================
   Aria — a small Markdown subset

   Aria writes prose with the occasional code block, list or emphasised term,
   so her replies need rendering rather than printing. This handles exactly
   that much and nothing more.

   It builds DOM nodes and never touches innerHTML, so the output cannot
   contain markup the model did not intend — the escaping is structural rather
   than a filter that has to be kept ahead of attacks.

   It also has to cope with half a document: while a reply is streaming, the
   last fence or list is usually unfinished, and an unclosed block is treated
   as running to the end so code still looks like code as it arrives.
   ========================================================================== */

window.AriaMarkdown = (function () {
  'use strict';

  var FENCE = /^```(\w[\w+-]*)?\s*$/;
  var HEADING = /^(#{3,4})\s+(.*)$/;
  var BULLET = /^[-*]\s+(.+)$/;
  var NUMBER = /^\d{1,3}[.)]\s+(.+)$/;

  // Code first, so asterisks inside a span are left alone.
  var INLINE = /(`[^`\n]+`)|(\*\*(?:[^*\n]|\*(?!\*))+\*\*)|(\*[^*\n]+\*)/g;

  /**
   * Inline emphasis and code, appended into `parent` as real nodes.
   *
   * Published below as renderInline, because prose that is one line rather
   * than a document — a lesson topic, a check question — still says
   * `list.map` in backticks and should still say it in code.
   */
  function inline(parent, text) {
    var at = 0;
    var match;

    INLINE.lastIndex = 0;

    while ((match = INLINE.exec(text)) !== null) {
      if (match.index > at) {
        parent.appendChild(document.createTextNode(text.slice(at, match.index)));
      }

      var token = match[0];
      var node;

      if (token[0] === '`') {
        node = document.createElement('code');
        node.textContent = token.slice(1, -1);
      } else if (token.slice(0, 2) === '**') {
        node = document.createElement('strong');
        node.textContent = token.slice(2, -2);
      } else {
        node = document.createElement('em');
        node.textContent = token.slice(1, -1);
      }

      parent.appendChild(node);
      at = match.index + token.length;
    }

    if (at < text.length) {
      parent.appendChild(document.createTextNode(text.slice(at)));
    }
  }

  function codeBlock(lines, language) {
    var pre = document.createElement('pre');
    var code = document.createElement('code');

    if (language) code.dataset.language = language;
    code.textContent = lines.join('\n');

    pre.appendChild(code);
    return pre;
  }

  function listBlock(items, ordered) {
    var list = document.createElement(ordered ? 'ol' : 'ul');

    items.forEach(function (item) {
      var li = document.createElement('li');
      inline(li, item);
      list.appendChild(li);
    });

    return list;
  }

  function paragraph(lines) {
    var p = document.createElement('p');
    // A single newline inside a paragraph is a wrap, not a break.
    inline(p, lines.join(' '));
    return p;
  }

  function render(text) {
    var fragment = document.createDocumentFragment();
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');

    var i = 0;

    while (i < lines.length) {
      var line = lines[i];

      // Fenced code — runs to the closing fence, or to the end if there is
      // not one yet.
      var fence = line.match(FENCE);
      if (fence) {
        var body = [];
        i++;
        while (i < lines.length && !FENCE.test(lines[i])) {
          body.push(lines[i]);
          i++;
        }
        i++; // step over the closing fence, if it arrived
        fragment.appendChild(codeBlock(body, fence[1] || ''));
        continue;
      }

      if (!line.trim()) {
        i++;
        continue;
      }

      var heading = line.match(HEADING);
      if (heading) {
        var h = document.createElement(heading[1].length === 3 ? 'h3' : 'h4');
        inline(h, heading[2]);
        fragment.appendChild(h);
        i++;
        continue;
      }

      if (BULLET.test(line) || NUMBER.test(line)) {
        var ordered = NUMBER.test(line);
        var pattern = ordered ? NUMBER : BULLET;
        var items = [];

        while (i < lines.length && pattern.test(lines[i])) {
          items.push(lines[i].match(pattern)[1]);
          i++;
        }

        fragment.appendChild(listBlock(items, ordered));
        continue;
      }

      var block = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !FENCE.test(lines[i]) &&
        !HEADING.test(lines[i]) &&
        !BULLET.test(lines[i]) &&
        !NUMBER.test(lines[i])
      ) {
        block.push(lines[i]);
        i++;
      }

      fragment.appendChild(paragraph(block));
    }

    return fragment;
  }

  /** The same inline pass, as a fragment, with no block structure around it. */
  function renderInline(text) {
    var fragment = document.createDocumentFragment();
    inline(fragment, String(text == null ? '' : text));
    return fragment;
  }

  return { render: render, renderInline: renderInline };
})();
