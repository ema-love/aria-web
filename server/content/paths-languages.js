'use strict';

/**
 * Aria — learning paths: languages
 *
 * Two languages people are most often pointed at first, taught as ideas rather
 * than as syntax tours. Syntax is looked up; the ideas are what you carry into
 * the next language.
 */

module.exports = [
  /* ================================================================== *
   * JavaScript Fundamentals
   * ================================================================== */
  {
    id: 'javascript-fundamentals',
    name: 'JavaScript Fundamentals',
    kind: 'Language',
    challenges: [
      'explain',
      'predict',
      'fix-bug',
      'complete-code',
      'write-function',
      'debug',
      'mini-project'
    ],
    because: 'It is the one language that runs everywhere a browser does',
    tagline: 'The language of the browser, taught as ideas rather than syntax.',
    about:
      'JavaScript is the only language that runs in every browser on earth, which ' +
      'is why it turns up everywhere. It also has some genuinely strange corners, ' +
      'and being told about them early saves a great deal of confusion later. ' +
      'This path stays on the parts that are actually load-bearing.',
    outcome:
      'You can read most JavaScript you meet, write functions and data ' +
      'transformations with confidence, and reason about code that waits for ' +
      'something instead of guessing at it.',
    suits: [
      'You want to build things that run in a browser',
      'You have copied JavaScript before without quite following it',
      'You keep hitting "undefined" and want to know why rather than around it'
    ],
    fields: ['frontend', 'backend', 'full-stack', 'mobile', 'software-engineering'],
    interests: ['frontend', 'backend', 'full-stack', 'mobile', 'software-engineering'],
    goals: ['learn-programming', 'build-projects', 'improve-skills'],
    prerequisites: ['how-the-web-works'],
    modules: [
      {
        id: 'values',
        name: 'Values and variables',
        depth: 'ground',
        summary: 'What the language is actually moving around.',
        skippableIf: 'you have written JavaScript before and let vs const is old news',
        topics: [
          {
            id: 'variables',
            name: 'Names for things',
            idea:
              'A variable is a name pointing at a value. const means the name will ' +
              'not be pointed at anything else; it does not mean the value cannot ' +
              'change, which is why a const array can still have things pushed into ' +
              'it. Use const by default and let when you genuinely reassign — not as ' +
              'a style rule but because it tells the next reader which names move.',
            check:
              'Why is `const list = []; list.push(1)` allowed, when `const x = 1; ' +
              'x = 2` is not?',
            keywords: ['variable', 'const', 'let', 'assignment', 'scope']
          },
          {
            id: 'types',
            name: 'The handful of types',
            idea:
              'JavaScript has strings, numbers, booleans, null, undefined, symbols ' +
              'and bigints — and then objects, which everything else is. Arrays are ' +
              'objects. Functions are objects. The distinction that matters in ' +
              'practice: primitives are copied when you pass them around, objects are ' +
              'shared, so changing one inside a function changes it outside too.',
            check:
              'A function takes an object, changes a property on it, and returns ' +
              'nothing. Does the caller see the change?',
            keywords: ['type', 'string', 'number', 'object', 'primitive', 'reference']
          },
          {
            id: 'undefined-and-null',
            name: 'undefined, null, and the comparisons',
            idea:
              'undefined means nobody ever put a value here. null means somebody ' +
              'deliberately put nothing here. The distinction is real and worth ' +
              'keeping. Compare with === rather than ==, because == converts types ' +
              'before comparing and produces results nobody wants to defend in a code ' +
              'review.',
            check:
              'Predict the result of `0 == ""`, `0 === ""` and `null == undefined`, ' +
              'then check.',
            keywords: ['undefined', 'null', 'equality', 'coercion', 'truthy']
          }
        ]
      },
      {
        id: 'control-flow',
        name: 'Decisions and repetition',
        depth: 'ground',
        summary: 'Branching, looping, and the shapes people actually use.',
        skippableIf: 'if statements and loops are already automatic for you',
        topics: [
          {
            id: 'conditionals',
            name: 'Branching, and what counts as true',
            idea:
              'if takes anything, not just a boolean, and converts it. Empty strings, ' +
              '0, null, undefined and NaN are falsy; everything else — including "0" ' +
              'and [] — is truthy. That is the source of a whole genre of bug, and ' +
              'the reason `if (count)` and `if (count !== undefined)` are different ' +
              'questions.',
            check:
              'A quantity of zero is valid in your app. What goes wrong with ' +
              '`if (quantity) { … }` and how would you write it instead?',
            keywords: ['if', 'else', 'truthy', 'falsy', 'ternary', 'condition']
          },
          {
            id: 'loops',
            name: 'Doing something to every item',
            idea:
              'You will write far more for…of and array methods than classic for ' +
              'loops. map produces a new array of the same length, filter produces a ' +
              'shorter one, reduce produces a single value. Reaching for the one that ' +
              'matches your intent makes the code say what you meant, which a bare ' +
              'index loop never does.',
            check:
              'You have a list of orders and want the total value. map, filter or ' +
              'reduce — and why not the other two?',
            keywords: ['loop', 'for', 'map', 'filter', 'reduce', 'iterate']
          }
        ]
      },
      {
        id: 'functions',
        name: 'Functions',
        depth: 'core',
        summary: 'The unit everything else is built out of.',
        topics: [
          {
            id: 'defining-functions',
            name: 'Functions as values',
            idea:
              'A function in JavaScript is a value: you can store it in a variable, ' +
              'pass it to another function, and return it from one. That is why ' +
              'callbacks exist and why array methods take a function as an argument. ' +
              'Arrow functions are mostly a shorter spelling, with one real ' +
              'difference: they do not bring their own `this`.',
            check:
              'Why can you write `list.map(double)` as well as ' +
              '`list.map(n => n * 2)`?',
            keywords: ['function', 'arrow', 'callback', 'parameter', 'return']
          },
          {
            id: 'scope-and-closures',
            name: 'Scope, and functions that remember',
            idea:
              'A function can see the variables around where it was written. When it ' +
              'outlives that place — returned, or handed to a timer — it keeps hold ' +
              'of them anyway. That is a closure, and it is not an advanced trick: it ' +
              'is what makes a click handler still know which item it belongs to ten ' +
              'minutes after the page loaded.',
            check:
              'Three buttons made in a loop all report the last index. What has ' +
              'happened, and what changes it?',
            keywords: ['scope', 'closure', 'block', 'hoisting', 'lexical']
          },
          {
            id: 'pure-functions',
            name: 'Functions you can trust',
            idea:
              'A function that only reads its arguments and only returns a value is ' +
              'trivially testable and impossible to surprise you. One that also ' +
              'writes to a global, mutates its input or talks to the network is not. ' +
              'You need both kinds, but keeping the two separate — decide here, act ' +
              'there — is most of what people mean by clean code.',
            check:
              'Take a function that fetches data and formats it, and split it in two. ' +
              'Which half is now easy to test?',
            keywords: ['pure', 'side effect', 'mutation', 'testable', 'refactor']
          }
        ]
      },
      {
        id: 'data-shapes',
        name: 'Objects, arrays and the shape of data',
        depth: 'core',
        summary: 'Modelling something real without tying yourself in knots.',
        topics: [
          {
            id: 'objects',
            name: 'Objects as records',
            idea:
              'An object groups related values under names. Most of the data you ' +
              'handle — a user, an order, a setting — is naturally a record like ' +
              'that, and most of the code you write is turning one shape of record ' +
              'into another. Destructuring and spread exist to make that reshaping ' +
              'short enough to read.',
            check:
              'Write one line that produces a copy of a user object with the email ' +
              'changed and everything else intact.',
            keywords: ['object', 'property', 'destructuring', 'spread', 'record']
          },
          {
            id: 'arrays-of-objects',
            name: 'Lists of records',
            idea:
              'Almost every real screen is a list of records being filtered, sorted ' +
              'and mapped into something displayable. Chaining filter then map then ' +
              'sort reads top to bottom in the order it happens, which is a large ' +
              'part of why it is preferred to one loop doing all three.',
            check:
              'From a list of orders, produce the names of the three largest, ' +
              'biggest first.',
            keywords: ['array', 'sort', 'chain', 'list', 'transform']
          },
          {
            id: 'json',
            name: 'JSON is text, not an object',
            idea:
              'JSON is a text format that happens to look like JavaScript. Anything ' +
              'crossing a wire or being written to a file has been turned into text, ' +
              'and JSON.parse turns it back. Functions, undefined and dates do not ' +
              'survive the trip — a date comes back as a string, which is where a ' +
              'good number of "it worked locally" bugs are born.',
            check:
              'Why does a Date come out of JSON.parse as a string, and what do you ' +
              'do about it?',
            keywords: ['json', 'parse', 'stringify', 'serialise', 'api']
          }
        ]
      },
      {
        id: 'async',
        name: 'Code that waits',
        depth: 'deeper',
        summary: 'Promises, async/await, and why order stops being obvious.',
        topics: [
          {
            id: 'why-async',
            name: 'Why waiting is special',
            idea:
              'JavaScript runs one thing at a time. If it stopped and waited for a ' +
              'network request, the page would freeze — so slow work is started, set ' +
              'aside, and picked up when it finishes. Everything strange about async ' +
              'follows from that one design decision, including why your console.log ' +
              'prints in an order you did not expect.',
            check:
              'Why would a synchronous, blocking network call be unacceptable in a ' +
              'browser but tolerable in a small script?',
            keywords: ['async', 'event loop', 'blocking', 'single threaded']
          },
          {
            id: 'promises',
            name: 'A promise is a receipt',
            idea:
              'A promise is an object that represents a value you do not have yet. It ' +
              'will either settle with a result or fail with a reason, exactly once. ' +
              '.then queues what to do when it succeeds, .catch when it does not. The ' +
              'receipt itself arrives immediately — which is why logging the promise ' +
              'shows you a promise, not your data.',
            check:
              'What does `console.log(fetch(url))` print, and why is it not the ' +
              'response?',
            keywords: ['promise', 'then', 'catch', 'resolve', 'reject']
          },
          {
            id: 'async-await',
            name: 'async and await',
            idea:
              'await pauses inside an async function until a promise settles, so the ' +
              'code reads top to bottom again. It has not become synchronous — the ' +
              'rest of the program carries on. Errors come back as ordinary ' +
              'exceptions, so try/catch works, and an await you forgot to write is ' +
              'one of the quietest bugs in the language.',
            check:
              'What is the difference between returning a promise and awaiting it ' +
              'inside a try/catch?',
            keywords: ['async', 'await', 'try', 'catch', 'error handling']
          }
        ]
      }
    ]
  },

  /* ================================================================== *
   * Python Foundations
   * ================================================================== */
  {
    id: 'python-foundations',
    name: 'Python Foundations',
    kind: 'Language',
    challenges: [
      'explain',
      'predict',
      'fix-bug',
      'complete-code',
      'write-function',
      'debug',
      'mini-project'
    ],
    because: 'It is the shortest route from nothing to something that runs',
    tagline: 'A language that gets out of the way, and where that leads.',
    about:
      'Python reads close enough to English that beginners can get somewhere on ' +
      'day one, and it is also what most data, scripting and machine learning work ' +
      'is written in. This path takes it seriously as a first language rather than ' +
      'a toy one.',
    outcome:
      'You can write a script that reads real data, does something useful with ' +
      'it, handles the ways it goes wrong, and can be run by somebody else.',
    suits: [
      'You want a first language and have no strong reason to pick another',
      'You are pointed at data, analysis or machine learning',
      'You have something repetitive to automate'
    ],
    fields: [
      'data-analytics',
      'data-science',
      'machine-learning',
      'ai',
      'backend',
      'embedded'
    ],
    interests: ['data-analytics', 'data-science', 'machine-learning', 'ai', 'backend'],
    goals: ['learn-programming', 'build-projects', 'prepare-school'],
    modules: [
      {
        id: 'talking-to-python',
        name: 'Talking to Python',
        depth: 'ground',
        summary: 'Values, names, and getting something to happen.',
        skippableIf: 'you have written Python scripts before',
        topics: [
          {
            id: 'names-and-values',
            name: 'Names and values',
            idea:
              'Python has no declaration step: a name exists once you assign to it. ' +
              'Types are attached to values rather than names, so a name can point at ' +
              'a number now and a string later. That flexibility is pleasant early ' +
              'and is exactly what type hints later exist to tame.',
            check:
              'What happens if you use a name before assigning to it, and how is that ' +
              'error worded?',
            keywords: ['variable', 'assignment', 'type', 'dynamic', 'name']
          },
          {
            id: 'indentation',
            name: 'Indentation is the syntax',
            idea:
              'Where other languages use braces, Python uses indentation, and it is ' +
              'not a style preference — it is how the parser knows what belongs to ' +
              'what. This is why mixing tabs and spaces breaks things in ways that ' +
              'are invisible on screen, and why every editor is set to four spaces.',
            check:
              'What does an IndentationError usually mean has happened, in practice?',
            keywords: ['indentation', 'block', 'whitespace', 'syntax', 'colon']
          },
          {
            id: 'strings-and-formatting',
            name: 'Strings and f-strings',
            idea:
              'Strings are everywhere in scripting: reading them, cleaning them, ' +
              'printing them. f-strings — f"there are {count} rows" — are the modern ' +
              'way to build one out of values, and they are readable enough that ' +
              'concatenation with + should feel like a step backwards.',
            check:
              'Build a line reading "Maya has 3 unread messages" from a name variable ' +
              'and a count variable.',
            keywords: ['string', 'f-string', 'format', 'print', 'concatenate']
          }
        ]
      },
      {
        id: 'collections',
        name: 'Collections',
        depth: 'core',
        summary: 'Lists, dictionaries, and choosing between them.',
        topics: [
          {
            id: 'lists',
            name: 'Lists and slicing',
            idea:
              'A list is an ordered, changeable sequence, and slicing — items[1:4] — ' +
              'is how you take part of one. Slices produce a new list rather than a ' +
              'view, and the end index is not included, which trips up everybody ' +
              'exactly once.',
            check:
              'Given a list of ten items, what does items[-3:] give you and why is ' +
              'that useful?',
            keywords: ['list', 'slice', 'index', 'append', 'sequence']
          },
          {
            id: 'dicts',
            name: 'Dictionaries',
            idea:
              'A dictionary maps keys to values and is the workhorse of Python. Any ' +
              'time you catch yourself keeping two parallel lists in step, you wanted ' +
              'a dictionary. Looking up a missing key raises rather than returning ' +
              'nothing, and .get() is the version that hands you a default instead.',
            check:
              'When would you want a KeyError rather than a quiet default from .get()?',
            keywords: ['dict', 'dictionary', 'key', 'value', 'lookup', 'get']
          },
          {
            id: 'comprehensions',
            name: 'Comprehensions',
            idea:
              'A comprehension builds a list from another sequence in one expression: ' +
              '[row.name for row in rows if row.active]. It is the Python equivalent ' +
              'of map and filter, and idiomatic to the point that a three-line loop ' +
              'that only appends will read as a comprehension somebody forgot to ' +
              'write. Stop nesting them past two levels.',
            check:
              'Rewrite a loop that builds a list of squared even numbers as a single ' +
              'comprehension.',
            keywords: ['comprehension', 'list', 'filter', 'generator', 'idiomatic']
          }
        ]
      },
      {
        id: 'structure',
        name: 'Functions and structure',
        depth: 'core',
        summary: 'Turning a script into something you can maintain.',
        topics: [
          {
            id: 'functions',
            name: 'Functions and default arguments',
            idea:
              'Functions in Python take positional and keyword arguments, and can ' +
              'have defaults. One sharp edge worth knowing on day one: a default ' +
              'value is evaluated once, when the function is defined, so a mutable ' +
              'default like [] is shared between every call that uses it.',
            check:
              'Why is `def add(item, into=[])` a bug, and what is the usual fix?',
            keywords: ['function', 'def', 'argument', 'default', 'keyword']
          },
          {
            id: 'modules',
            name: 'Modules and imports',
            idea:
              'Every Python file is a module, and importing one runs it. That is why ' +
              'the `if __name__ == "__main__":` line exists — it separates "things ' +
              'this file defines" from "what this file does when run directly", so ' +
              'importing your script does not execute it.',
            check:
              'What happens if a module you import prints something at the top level?',
            keywords: ['module', 'import', 'package', 'main', 'namespace']
          },
          {
            id: 'environments',
            name: 'Virtual environments',
            idea:
              'Installing libraries globally means two projects eventually need two ' +
              'versions of the same thing, and one of them loses. A virtual ' +
              'environment gives each project its own set. It is a small ritual at ' +
              'the start of a project and it prevents an entire category of ' +
              'unexplainable breakage.',
            check:
              'Your code works and a colleague gets ImportError on the same repo. ' +
              'What do you ask them first?',
            keywords: ['venv', 'pip', 'dependency', 'requirements', 'environment']
          }
        ]
      },
      {
        id: 'the-outside-world',
        name: 'Files, data and things going wrong',
        depth: 'deeper',
        summary: 'The point where a script becomes useful.',
        topics: [
          {
            id: 'files',
            name: 'Reading and writing files',
            idea:
              'Open a file with `with open(path) as f:` so it is closed even if ' +
              'something throws. Text files have an encoding, and assuming the wrong ' +
              'one is why names with accents come out as mojibake — say ' +
              'encoding="utf-8" and mean it.',
            check:
              'What does the `with` form protect you from that a plain open() and ' +
              'close() does not?',
            keywords: ['file', 'open', 'with', 'encoding', 'read', 'write']
          },
          {
            id: 'csv-and-json',
            name: 'Structured data',
            idea:
              'Most real input is CSV or JSON. The standard library reads both, and ' +
              'the interesting work is never the parsing — it is the missing fields, ' +
              'the inconsistent dates and the row where somebody typed "N/A" into a ' +
              'number column. Expect to spend more time on that than on the analysis.',
            check:
              'A numeric column contains "", "N/A" and "12". What is your policy for ' +
              'each, and where do you write it down?',
            keywords: ['csv', 'json', 'parse', 'data', 'clean']
          },
          {
            id: 'exceptions',
            name: 'Errors on purpose',
            idea:
              'Python signals failure by raising. Catch only what you can actually ' +
              'handle: a bare `except:` swallows typos, keyboard interrupts and the ' +
              'bug you were about to find. Letting an exception escape with a good ' +
              'message is often the more honest choice than continuing with data you ' +
              'do not trust.',
            check:
              'Name a case where catching an exception is wrong and crashing is the ' +
              'better behaviour.',
            keywords: ['exception', 'try', 'except', 'raise', 'error']
          }
        ]
      }
    ]
  }
];
