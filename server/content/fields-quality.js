'use strict';

/** Quality and communication — the fields that make the rest usable. */

module.exports = [
  {
    id: 'qa',
    name: 'QA & Testing',
    category: 'Quality & Communication',
    tagline: 'Being the person who asks what happens if.',
    what:
      'Testing is not clicking through a feature to see if it works. It is a way of ' +
      'thinking: what did the person who built this assume, and what happens when that ' +
      'assumption is false? Good testers find the case nobody considered, and modern QA ' +
      'is as much about building the automation that catches regressions as about ' +
      'exploring by hand.',
    day: [
      'Exploring a new feature specifically looking for where it gives way',
      'Writing and maintaining automated tests that mean something',
      'Reproducing a bug precisely enough that somebody can fix it',
      'Arguing about whether a thing is a bug or a decision'
    ],
    roles: ['QA Engineer', 'Test Automation Engineer', 'SDET', 'Quality Engineer'],
    skills: [
      'Adversarial thinking — where would this break',
      'Programming, for automation',
      'Test design: knowing what is worth testing and what is not',
      'Writing a bug report that saves the developer an hour',
      'Enough diplomacy to be the bearer of bad news repeatedly'
    ],
    tools: ['Playwright or Cypress', 'A test runner', 'CI', 'A bug tracker'],
    languages: ['JavaScript', 'Python', 'Java'],
    overlaps: ['software-engineering', 'application-security', 'devops', 'product-management'],
    misconceptions: [
      {
        myth: 'It is a stepping stone to development.',
        truth:
          'It can be. It is also a career with its own depth, and good test engineers are harder to find than average developers.'
      },
      {
        myth: 'Automation replaces testers.',
        truth:
          'Automation catches what you already thought of. Finding what you did not is a human activity, and it is the valuable half.'
      }
    ],
    directions: ['Test automation and tooling engineering', 'Security testing', 'Into development, with unusually good instincts'],
    starters: [
      {
        title: 'Try to break something you built',
        body: 'Empty inputs, enormous inputs, the wrong type, two clicks at once, the back button at the worst moment.'
      },
      {
        title: 'Automate one journey',
        body: 'Pick a flow on any site and write a test that walks through it. Then make it run on every change.'
      }
    ],
    taste: {
      title: 'Attack a form',
      body: 'Ten minutes that show whether you have the instinct.',
      steps: [
        'Find any form and submit it empty.',
        'Now put a thousand characters in a name field, and an emoji in a phone number.',
        'Write down each response. The gaps are what testers live in.'
      ]
    }
  },

  {
    id: 'technical-writing',
    name: 'Technical Writing',
    category: 'Quality & Communication',
    tagline: 'Understanding something well enough to make it obvious.',
    what:
      'Technical writing is not transcription. To document something properly you have ' +
      'to understand it better than the person who built it, because they know what they ' +
      'meant and the reader does not. The good version of this job is a research job with ' +
      'writing at the end, and it is one of the most reliable ways into technology for ' +
      'people who arrive from the humanities.',
    day: [
      'Working out how something actually behaves, not how it is described',
      'Rewriting until the shortest correct version is left',
      'Testing your own instructions by following them exactly',
      'Asking the questions everyone else assumed were too basic'
    ],
    roles: ['Technical Writer', 'Documentation Engineer', 'Content Designer', 'Developer Documentation Lead'],
    skills: [
      'Writing plainly, which is much harder than writing impressively',
      'Enough technical depth to use what you are documenting',
      'Structuring information so it can be found, not just read',
      'Docs-as-code workflows — Git, Markdown, review',
      'Interviewing engineers patiently'
    ],
    tools: ['Markdown', 'Git', 'A static site generator', 'Screenshot and diagram tools'],
    languages: ['Enough of whichever language your readers use'],
    overlaps: ['developer-relations', 'developer-experience', 'ui-ux', 'qa'],
    misconceptions: [
      {
        myth: 'It is for people who cannot code.',
        truth:
          'The best technical writers can run, break and read the thing they document. Many write code daily.'
      },
      {
        myth: 'Nobody reads documentation.',
        truth:
          'People read documentation constantly, at the exact moment they are stuck. They just do not read it front to back.'
      }
    ],
    directions: ['Developer relations', 'Content design or information architecture', 'Developer experience'],
    starters: [
      {
        title: 'Document something undocumented',
        body: 'Find an open-source project with a thin README and improve it. Maintainers are usually delighted.'
      },
      {
        title: 'Write the guide you needed',
        body: 'Think of the last thing you struggled to learn and write the explanation that would have saved you.'
      }
    ],
    taste: {
      title: 'Follow instructions exactly',
      body: 'The test every good writer runs on their own work.',
      steps: [
        'Find a getting-started guide for something you have not used.',
        'Follow it literally, doing nothing it does not tell you to do.',
        'Note every point where you had to know something it did not say.'
      ]
    }
  },

  {
    id: 'developer-relations',
    name: 'Developer Relations',
    category: 'Quality & Communication',
    tagline: 'Standing between a product and the people who use it, honestly.',
    what:
      'Developer relations is part teaching, part building, part representing developers ' +
      'to the company that employs you. The good version is a two-way job: you explain ' +
      'the product outward, and you carry back what people actually struggle with. The ' +
      'bad version is marketing with a keyboard, and developers can tell the difference ' +
      'immediately.',
    day: [
      'Building a demo that is genuinely useful rather than merely impressive',
      'Writing, speaking, or answering questions in public',
      'Feeding real friction back to the people who can fix it',
      'Being publicly wrong sometimes, and handling it well'
    ],
    roles: ['Developer Advocate', 'Developer Relations Engineer', 'Community Manager', 'Technical Evangelist'],
    skills: [
      'Real technical ability — you have to build the thing you talk about',
      'Speaking and writing for an audience that dislikes being sold to',
      'Listening, and carrying criticism home intact',
      'Community-building, which is slow and mostly unglamorous',
      'Comfort with a public profile'
    ],
    tools: ['Whatever your product is built with', 'A blog', 'Video and slides', 'Community platforms'],
    languages: ['Whatever your developers use'],
    overlaps: ['technical-writing', 'developer-experience', 'product-management', 'software-engineering'],
    misconceptions: [
      {
        myth: 'It is a marketing job.',
        truth:
          'It sits near marketing and is judged partly on reach. But an advocate who oversells burns the credibility that makes them useful.'
      },
      {
        myth: 'You need to be an extrovert with a following.',
        truth:
          'A lot of the highest-value work is written, asynchronous and quiet. Conference stages are the visible fraction.'
      }
    ],
    directions: ['Developer experience or product', 'Back into engineering, with unusual breadth', 'Education and course-building'],
    starters: [
      {
        title: 'Explain something in public',
        body: 'A blog post, a thread, a short video about something you just learned. Do it while you still remember being confused.'
      },
      {
        title: 'Answer questions where they are asked',
        body: 'Help people in a community for a tool you use. It is the core of the job, without the title.'
      }
    ],
    taste: {
      title: 'Teach the thing you just learned',
      body: 'The whole job, at the smallest scale.',
      steps: [
        'Take something you understood in the last month.',
        'Explain it in writing to somebody who has not met it, in under 300 words.',
        'Give it to one person and watch where they frown.'
      ]
    }
  }
];
