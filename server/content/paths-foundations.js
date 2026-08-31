'use strict';

/**
 * Aria — learning paths: the ground floor
 *
 * Two paths that almost everything else stands on. Neither is a language.
 * Both are the sort of thing people are quietly assumed to already know, and
 * are then never taught.
 *
 * On `idea`: it is a real explanation, not a placeholder for one. Aria teaches
 * on top of it and adapts it to the person, but it has to stand on its own —
 * a topic that says nothing until a model answers is a topic that says nothing
 * when the model is down.
 */

module.exports = [
  /* ================================================================== *
   * How the Web Works
   * ================================================================== */
  {
    id: 'how-the-web-works',
    name: 'How the Web Works',
    kind: 'Foundation',
    // No code to write in this one, so nothing that asks for any.
    challenges: ['explain', 'predict', 'investigate', 'debug', 'architecture', 'match'],
    because: 'It is the ground most of the rest of the library stands on',
    tagline: 'What actually happens between typing an address and seeing a page.',
    about:
      'Most people learn to build for the web before they learn what the web is ' +
      'doing, and then spend years with a fuzzy patch in the middle of everything ' +
      'they touch. This closes the patch. No code to write — this is the mental ' +
      'model that makes the code make sense later.',
    outcome:
      'You can describe, out loud and correctly, what happens between pressing ' +
      'Enter on a URL and seeing a finished page — and you can say which part ' +
      'is broken when something breaks.',
    suits: [
      'You are starting from nothing and want the ground under you first',
      'You have written some HTML but could not say what a server is',
      'Words like DNS, HTTP and API go past you without landing'
    ],
    fields: ['frontend', 'backend', 'full-stack', 'networking'],
    interests: ['frontend', 'backend', 'full-stack', 'networking'],
    goals: ['explore-tech', 'learn-programming'],
    modules: [
      {
        id: 'the-round-trip',
        name: 'The round trip',
        depth: 'ground',
        summary: 'One request, one answer, and everything in between.',
        skippableIf: 'you can already explain what a server sends back and why',
        topics: [
          {
            id: 'client-and-server',
            name: 'Client and server',
            idea:
              'A client is whatever is asking — your browser, a phone app, another ' +
              'program. A server is a computer that sits there waiting to be asked, ' +
              'and answers. That is the whole relationship: one side asks, the other ' +
              'answers, and neither knows much about the other beyond the question ' +
              'and the reply. The words describe roles in a conversation, not two ' +
              'species of machine — the laptop you are reading this on can be both.',
            check:
              'If your browser is the client, what is the server actually doing in ' +
              'the time between your requests?',
            keywords: ['client', 'server', 'request', 'response', 'browser']
          },
          {
            id: 'what-a-request-carries',
            name: 'What a request carries',
            idea:
              'A request is a short, structured message: a method (GET, POST and a ' +
              'handful of others), a path, some headers, and sometimes a body. The ' +
              'method says what kind of thing you want done — GET means fetch me ' +
              'this, POST means here is something, do something with it. Headers are ' +
              'the small print: who is asking, what formats they can handle, which ' +
              'cookie they are carrying.',
            check:
              'Why is it a problem if a GET request changes something on the server?',
            keywords: ['http', 'get', 'post', 'headers', 'method', 'request']
          },
          {
            id: 'what-comes-back',
            name: 'What comes back',
            idea:
              'The answer has a status code, headers and usually a body. The status ' +
              'code is the summary: 200 means here it is, 404 means there is no such ' +
              'thing, 500 means the server broke while trying. The first digit is the ' +
              'category — 2 worked, 3 go elsewhere, 4 you asked wrongly, 5 we failed. ' +
              'Learn to read the first digit and half of debugging becomes triage.',
            check:
              'A page loads but the data on it is missing. Which status codes would ' +
              'you go looking for first, and where?',
            keywords: ['status', '404', '500', 'response', 'headers']
          }
        ]
      },
      {
        id: 'what-a-page-is-made-of',
        name: 'What a page is made of',
        depth: 'ground',
        summary: 'Three languages doing three different jobs.',
        skippableIf: 'you have already built a page with HTML and CSS',
        topics: [
          {
            id: 'html-structure',
            name: 'HTML is structure, not appearance',
            idea:
              'HTML says what things are: this is a heading, this is a list, this is ' +
              'a button. It is not saying how they look. The reason that separation ' +
              'is worth caring about is that everything else reads the structure — ' +
              'search engines, screen readers, your own JavaScript. A page built out ' +
              'of unlabelled boxes looks fine and is illegible to all of them.',
            check:
              'Two elements look identical on screen but one is a <button> and one is ' +
              'a styled <div>. Name three things that behave differently.',
            keywords: ['html', 'markup', 'element', 'semantic', 'structure']
          },
          {
            id: 'css-presentation',
            name: 'CSS is a set of instructions, not a drawing',
            idea:
              'You do not position things in CSS so much as describe rules and let ' +
              'the browser lay them out. That is why it feels alien at first: you are ' +
              'not drawing, you are negotiating. The layout you get is the result of ' +
              'your rules, the content, the viewport and a set of defaults you did ' +
              'not write — which is exactly why the same CSS behaves differently on ' +
              'a phone.',
            check:
              'Why can two elements with identical CSS end up different sizes?',
            keywords: ['css', 'style', 'layout', 'cascade', 'selector']
          },
          {
            id: 'javascript-behaviour',
            name: 'JavaScript is what happens next',
            idea:
              'HTML and CSS produce a page. JavaScript is what lets that page ' +
              'respond — to a click, to a typed character, to an answer arriving from ' +
              'a server. It runs in the browser, after the page has loaded, and it ' +
              'can change anything on the page while you watch. Which is also why a ' +
              'page can look right and behave wrongly.',
            check:
              'If you disabled JavaScript on a site you use, what would you expect ' +
              'to still work, and what would stop?',
            keywords: ['javascript', 'behaviour', 'dom', 'event', 'browser']
          }
        ]
      },
      {
        id: 'where-the-page-comes-from',
        name: 'Where the page comes from',
        depth: 'core',
        summary: 'Addresses, names, and who answers to them.',
        topics: [
          {
            id: 'dns',
            name: 'Names and addresses',
            idea:
              'Machines find each other by IP address — a number. People do not ' +
              'remember numbers, so DNS exists to turn a name like example.com into ' +
              'one. Your browser asks a resolver, the resolver asks its way up a ' +
              'hierarchy until something authoritative answers, and the result is ' +
              'cached at every step. That caching is why a domain change can work for ' +
              'you and not for a colleague for another hour.',
            check:
              'You point a domain at a new server and it works on your phone but not ' +
              'your laptop. What is the most likely explanation?',
            keywords: ['dns', 'domain', 'ip', 'resolver', 'cache']
          },
          {
            id: 'static-and-dynamic',
            name: 'Files on disk, or something assembled on the spot',
            idea:
              'Some responses are a file that was already sitting there — an image, a ' +
              'stylesheet. Others are built when you ask, out of a template and ' +
              'whatever the database says right now. The difference decides almost ' +
              'everything about how a site is deployed, cached and scaled, and it is ' +
              'the first question worth asking about any page you are debugging.',
            check:
              'Which parts of a social media feed page must be assembled per request, ' +
              'and which could be served as a plain file to everyone?',
            keywords: ['static', 'dynamic', 'rendering', 'template', 'cache']
          },
          {
            id: 'apis',
            name: 'When a page asks for more',
            idea:
              'Modern pages rarely arrive complete. The first response is a shell, ' +
              'and then JavaScript asks the server for the data separately — usually ' +
              'as JSON, over the same HTTP you already understand. That second ' +
              'conversation is what people mean by an API. It is not a new technology; ' +
              'it is the same round trip with a machine at both ends instead of a ' +
              'person at one.',
            check:
              'Open the network tab on a site you use, reload, and find one request ' +
              'that returns JSON rather than a page. What did it fetch?',
            keywords: ['api', 'json', 'fetch', 'ajax', 'endpoint']
          }
        ]
      },
      {
        id: 'why-things-break',
        name: 'Why things break',
        depth: 'core',
        summary: 'The failures you will meet in your first month, and where to look.',
        topics: [
          {
            id: 'reading-devtools',
            name: 'The browser will tell you',
            idea:
              'Every browser ships with the tools professionals use, and most people ' +
              'never open them. The console shows what your code said and what it ' +
              'threw. The network tab shows every request, its status and its answer. ' +
              'The elements tab shows the page as it is now, not as the file on disk ' +
              'described it. Between those three, most bugs stop being mysteries.',
            check:
              'A button does nothing when clicked. Which of the three tabs do you ' +
              'open first, and what are you hoping to see?',
            keywords: ['devtools', 'console', 'network', 'inspect', 'debug']
          },
          {
            id: 'it-works-on-my-machine',
            name: 'Cached, stale, or somebody else’s',
            idea:
              'A surprising share of "it works for me" comes down to caching. The ' +
              'browser keeps copies, so do proxies and CDNs, and each has its own idea ' +
              'of how long a thing stays fresh. Before you go hunting a logic bug, ' +
              'establish whether you and the other person are even looking at the same ' +
              'version of the file.',
            check:
              'Name two ways to be certain you are seeing the current version of a ' +
              'stylesheet rather than a cached one.',
            keywords: ['cache', 'stale', 'cdn', 'hard refresh', 'deploy']
          },
          {
            id: 'same-origin',
            name: 'Why the browser refuses things',
            idea:
              'The browser deliberately stops a page on one site from reading data ' +
              'from another. That rule is why CORS errors exist, and the error is the ' +
              'security model working rather than failing. Fixing it means the server ' +
              'being asked has to say out loud that it is happy to be read from ' +
              'elsewhere — not the page turning the check off.',
            check:
              'Why can a page load an image from another domain but not read the ' +
              'JSON at another domain?',
            keywords: ['cors', 'origin', 'security', 'browser', 'policy']
          }
        ]
      }
    ]
  },

  /* ================================================================== *
   * Git & GitHub
   * ================================================================== */
  {
    id: 'git-and-github',
    name: 'Git & GitHub',
    kind: 'Craft',
    challenges: ['explain', 'predict', 'investigate', 'debug', 'architecture', 'match'],
    because: 'It turns up in every technical job, whatever you end up doing',
    tagline: 'Version control, and the difference between the tool and the website.',
    about:
      'Git is the thing every technical job assumes you already have, and almost ' +
      'nobody is formally taught. This path is about the model underneath the ' +
      'commands — once you can see what Git is actually doing, the commands stop ' +
      'being incantations you copy off the internet at midnight.',
    outcome:
      'You can work on branches without fear, read a history, undo things without ' +
      'losing work, and collaborate through pull requests.',
    suits: [
      'You have used git commit and git push and are not sure what either did',
      'You are about to work with other people on the same code',
      'You have lost work to Git at least once and would rather not repeat it'
    ],
    fields: ['software-engineering', 'frontend', 'backend', 'full-stack', 'devops'],
    interests: ['software-engineering', 'frontend', 'backend', 'full-stack', 'devops'],
    goals: ['improve-skills', 'build-projects', 'build-portfolio'],
    modules: [
      {
        id: 'why-version-control',
        name: 'Why this exists at all',
        depth: 'ground',
        summary: 'The problem Git solves, before any commands.',
        skippableIf: 'you already commit regularly and just want the model underneath',
        topics: [
          {
            id: 'the-problem',
            name: 'What people did before',
            idea:
              'Before version control, keeping history meant final.zip, final2.zip ' +
              'and final-ACTUAL.zip, and collaborating meant emailing files around ' +
              'and hoping. Git solves two problems at once: remembering every state ' +
              'your project has been in, and letting several people change the same ' +
              'project without overwriting each other. Almost every confusing thing ' +
              'about Git is a consequence of solving the second one properly.',
            check:
              'Why is "just keep dated copies of the folder" not enough once two ' +
              'people are working on it?',
            keywords: ['version control', 'history', 'collaboration', 'backup']
          },
          {
            id: 'commits-are-snapshots',
            name: 'A commit is a snapshot with a parent',
            idea:
              'People describe commits as changes. They are closer to snapshots: a ' +
              'commit records the whole state of the project at a moment, plus a ' +
              'pointer to the commit that came before it. The diff you see is Git ' +
              'calculating the difference between two snapshots for your benefit. ' +
              'Once you hold that picture, branching and merging stop being magic.',
            check:
              'If a commit is a whole snapshot, why does a repository with a thousand ' +
              'commits not take up a thousand copies of disk space?',
            keywords: ['commit', 'snapshot', 'parent', 'hash', 'history']
          },
          {
            id: 'git-is-not-github',
            name: 'Git is not GitHub',
            idea:
              'Git is a program on your computer. It works with no internet and no ' +
              'account. GitHub is a website that hosts Git repositories and adds ' +
              'things Git has no opinion about: issues, pull requests, permissions, ' +
              'automation. GitLab and others do the same job. Related? Yes. The same ' +
              'thing? Absolutely not — and confusing them is why "push" feels like it ' +
              'ought to be "save".',
            check:
              'Name one thing Git does that GitHub knows nothing about, and one thing ' +
              'GitHub does that is not Git at all.',
            keywords: ['git', 'github', 'remote', 'hosting', 'gitlab']
          }
        ]
      },
      {
        id: 'the-three-places',
        name: 'The three places your work lives',
        depth: 'ground',
        summary: 'Working directory, staging area, repository — and why there are three.',
        topics: [
          {
            id: 'working-staging-repo',
            name: 'Working tree, index, history',
            idea:
              'Your files as you are editing them are the working tree. When you run ' +
              'git add, you are copying a version of them into the staging area — a ' +
              'draft of your next commit. git commit turns that draft into permanent ' +
              'history. The staging area is the piece people resent until the first ' +
              'time they need to commit two of five changed files and nothing else.',
            check:
              'You changed three files but only want two of them in this commit. ' +
              'Which step lets you do that, and what happens to the third?',
            keywords: ['staging', 'index', 'add', 'commit', 'working tree']
          },
          {
            id: 'status-and-diff',
            name: 'Asking Git where you are',
            idea:
              'git status answers "what is going on right now" and it answers it in ' +
              'plain words, including a suggestion of what to run next. git diff shows ' +
              'the changes you have not staged; git diff --staged shows the ones you ' +
              'have. Running status before and after every unfamiliar command is the ' +
              'single fastest way to build an accurate picture of what Git does.',
            check:
              'You run git diff after staging everything and it shows nothing. Is that ' +
              'a bug?',
            keywords: ['status', 'diff', 'staged', 'unstaged']
          },
          {
            id: 'writing-history',
            name: 'Commits other people can read',
            idea:
              'A commit message is written for the person trying to understand this ' +
              'change in eight months, who is usually you. Say what changed and why, ' +
              'in the imperative — "fix the timezone on export receipts", not ' +
              '"fixed stuff". Small commits with honest messages turn a history into ' +
              'something you can search; enormous ones called "updates" turn it into ' +
              'a wall.',
            check:
              'Rewrite this commit message so it would be useful in a year: ' +
              '"fixes + changes".',
            keywords: ['commit message', 'history', 'convention', 'atomic']
          }
        ]
      },
      {
        id: 'branching',
        name: 'Branching and merging',
        depth: 'core',
        summary: 'Working on something without breaking what already works.',
        topics: [
          {
            id: 'what-a-branch-is',
            name: 'A branch is a sticky note',
            idea:
              'A branch is not a copy of your project. It is a movable label pointing ' +
              'at one commit, and it moves forward as you commit. That is why creating ' +
              'a branch is instant and costs nothing. Switching branches changes which ' +
              'snapshot your files are showing — the other work has not gone anywhere.',
            check:
              'Why is creating a branch in Git effectively free, when duplicating the ' +
              'folder would not be?',
            keywords: ['branch', 'pointer', 'checkout', 'switch', 'head']
          },
          {
            id: 'merging',
            name: 'Bringing work back together',
            idea:
              'Merging asks Git to combine two lines of work. Most of the time it ' +
              'manages alone, because the changes touched different places. A conflict ' +
              'happens when both sides changed the same lines and Git refuses to guess ' +
              'which one you meant. A conflict is not an error — it is Git declining ' +
              'to make a decision that is yours.',
            check:
              'Two branches both add a line to the end of the same file. Will that ' +
              'always conflict?',
            keywords: ['merge', 'conflict', 'fast-forward', 'rebase']
          },
          {
            id: 'undoing',
            name: 'Undoing things without losing them',
            idea:
              'Git has several undos and they differ in what they destroy. git ' +
              'restore throws away uncommitted changes — genuinely gone. git revert ' +
              'makes a new commit that reverses an old one, keeping the record. git ' +
              'reset moves a branch label, which can leave commits looking lost though ' +
              'they usually are not: git reflog remembers where the labels have been.',
            check:
              'You pushed a bad commit to a branch other people are using. Revert or ' +
              'reset, and why?',
            keywords: ['revert', 'reset', 'restore', 'reflog', 'undo']
          }
        ]
      },
      {
        id: 'working-with-people',
        name: 'Working with other people',
        depth: 'core',
        summary: 'Remotes, pull requests, and reviews that are worth having.',
        topics: [
          {
            id: 'remotes',
            name: 'Push, pull, fetch',
            idea:
              'A remote is another copy of the repository, usually on a server. fetch ' +
              'downloads what is there without touching your work; pull fetches and ' +
              'then merges it into your branch; push sends yours up. The reason pull ' +
              'sometimes surprises people is that it is two operations wearing one ' +
              'name, and the second one can conflict.',
            check:
              'Why might you run git fetch rather than git pull before starting work ' +
              'in the morning?',
            keywords: ['remote', 'push', 'pull', 'fetch', 'origin', 'upstream']
          },
          {
            id: 'pull-requests',
            name: 'Pull requests are a conversation',
            idea:
              'A pull request proposes that one branch be merged into another, and ' +
              'gives people somewhere to discuss it before it happens. The description ' +
              'matters more than most people think: it is where you say what the ' +
              'change is for, what you decided against, and what a reviewer should ' +
              'look at hardest. A good one gets reviewed in ten minutes.',
            check:
              'What could you put in a pull request description that would save a ' +
              'reviewer the most time?',
            keywords: ['pull request', 'review', 'merge request', 'github']
          },
          {
            id: 'reviewing',
            name: 'Reading someone else’s change',
            idea:
              'Reviewing is a skill of its own and it is how you learn a codebase ' +
              'fastest. Read for correctness first, then for whether you could ' +
              'maintain it, then for style — and say which of the three you are doing, ' +
              'because "I would have named this differently" and "this will lose data" ' +
              'are not the same comment and should not sound alike.',
            check:
              'You disagree with how a colleague structured something, but it works ' +
              'and it is not dangerous. What do you do with that opinion?',
            keywords: ['code review', 'feedback', 'comments', 'collaboration']
          }
        ]
      }
    ]
  }
];
