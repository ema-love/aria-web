'use strict';

/** Product and experience — deciding what gets built, and how it feels. */

module.exports = [
  {
    id: 'ui-ux',
    name: 'UI/UX Design',
    category: 'Product & Experience',
    tagline: 'Two jobs sharing one abbreviation.',
    what:
      'UX is about whether the thing makes sense: what someone is trying to do, what ' +
      'stops them, and whether the flow matches how they actually think. UI is about ' +
      'whether it is legible, consistent and pleasant to use. Many people do both, but ' +
      'they draw on different instincts, and it is worth knowing which one you keep ' +
      'reaching for.',
    day: [
      'Watching someone use the thing and resisting the urge to help them',
      'Redrawing a flow after finding out what people actually do',
      'Making decisions about hierarchy, spacing and type that nobody will consciously notice',
      'Explaining why the shortest path is not the fewest screens'
    ],
    roles: ['Product Designer', 'UX Designer', 'UI Designer', 'UX Researcher', 'Interaction Designer'],
    skills: [
      'Talking to people without leading them',
      'Typography, layout, colour and contrast — the craft is real',
      'Prototyping fast enough to test an idea before committing',
      'Design systems, so a hundred screens stay coherent',
      'Accessibility as a design constraint, not a checklist afterwards'
    ],
    tools: ['Figma', 'A prototyping tool', 'Interview notes', 'A design system', 'Analytics'],
    languages: ['HTML and CSS help more than people admit'],
    overlaps: ['frontend', 'product-design', 'product-management', 'developer-experience'],
    misconceptions: [
      {
        myth: 'It is about making things look nice.',
        truth:
          'Looking right is part of it. Most of the value is in noticing that the flow is wrong before it is built.'
      },
      {
        myth: 'You have to be able to draw.',
        truth:
          'You have to be able to think clearly about structure and communicate it. Illustration is a separate talent.'
      }
    ],
    directions: ['Product management', 'Design systems or design engineering', 'Research as a specialism'],
    starters: [
      {
        title: 'Redesign something that annoys you',
        body: 'A form you hate filling in. Work out what it is actually asking for, and redraw it. Then ask someone to try both.'
      },
      {
        title: 'Watch one person use something',
        body: 'Anything. Say nothing, take notes. It is uncomfortable and it teaches more than a book.'
      }
    ],
    taste: {
      title: 'Find the step that loses people',
      body: 'The core skill, on something you already use.',
      steps: [
        'Pick a task on a site you use — cancelling something, changing a setting.',
        'Do it, counting every screen and decision.',
        'Find the one step where a reasonable person would give up.'
      ]
    }
  },

  {
    id: 'product-design',
    name: 'Product Design',
    category: 'Product & Experience',
    tagline: 'Designing the whole of a thing, not just its screens.',
    what:
      'Product design takes in the problem as well as the pixels: who this is for, what ' +
      'they are really trying to do, what should exist at all, and only then what it ' +
      'looks like. It sits between design, research and product management, and the ' +
      'people who are good at it are usually the ones most willing to argue that the ' +
      'requested feature is the wrong answer.',
    day: [
      'Working out what problem is actually being solved',
      'Sketching several directions before committing to one',
      'Testing an idea with people before it is expensive',
      'Working with engineers on what is achievable this quarter'
    ],
    roles: ['Product Designer', 'Senior Product Designer', 'Design Lead', 'Principal Designer'],
    skills: [
      'Framing a problem before designing a solution',
      'Interaction and visual craft',
      'Research, at least enough to run a decent session',
      'Systems thinking — one screen affects the others',
      'Influence without authority, which is most of the job'
    ],
    tools: ['Figma', 'Research tooling', 'Analytics', 'A design system'],
    languages: [],
    overlaps: ['ui-ux', 'product-management', 'frontend', 'developer-experience'],
    misconceptions: [
      {
        myth: 'Designers decide what gets built.',
        truth:
          'Designers argue for what should get built. The decision is usually shared, and persuasion is a core skill rather than an inconvenience.'
      },
      {
        myth: 'It is a creative job in the artistic sense.',
        truth:
          'It is creative in the sense that constraints have to be resolved. Most days are closer to problem-solving than to expression.'
      }
    ],
    directions: ['Design leadership', 'Product management', 'Specialising in research or systems'],
    starters: [
      {
        title: 'Design something end to end',
        body: 'Pick a small real problem — for a friend, a club, yourself. Research it, sketch, prototype, test with one person, revise.'
      },
      {
        title: 'Keep a critique habit',
        body: 'Once a week, write two paragraphs on something you used: what worked, what did not, what you would change.'
      }
    ],
    taste: {
      title: 'Ask what it is for',
      body: 'The question that separates design from decoration.',
      steps: [
        'Pick a feature in an app you use often.',
        'Write down what the company wants from it, and what you want from it.',
        'Where those differ, look at how the design resolved it. Somebody chose.'
      ]
    }
  },

  {
    id: 'product-management',
    name: 'Product Management',
    category: 'Product & Experience',
    tagline: 'Deciding what to build, and defending the decision.',
    what:
      'A product manager owns the question of what is worth building next and why. It ' +
      'is not a management job in the reporting sense — usually nobody reports to you — ' +
      'and that is the difficulty: you are accountable for the outcome and have to get ' +
      'there through argument, evidence and trust. The best ones say no far more often ' +
      'than yes.',
    day: [
      'Deciding what does not get built this quarter',
      'Talking to customers, then to engineers, then reconciling the two',
      'Writing things down clearly enough that a team can act on them',
      'Looking at whether the last thing you shipped actually worked'
    ],
    roles: ['Product Manager', 'Technical Product Manager', 'Group Product Manager', 'Product Owner'],
    skills: [
      'Writing — the primary tool of the job',
      'Enough technical understanding to have a real conversation',
      'Data literacy, to tell a signal from a story',
      'Prioritisation, which mostly means disappointing people well',
      'User research, or at least the habit of talking to them'
    ],
    tools: ['A document editor', 'Analytics', 'A roadmap of some kind', 'Interview notes'],
    languages: ['SQL is unreasonably useful'],
    overlaps: ['product-design', 'data-analytics', 'ui-ux', 'developer-experience'],
    misconceptions: [
      {
        myth: 'The product manager is the boss of the team.',
        truth:
          'They usually have no authority over anyone on it. Everything happens by persuasion, which is why writing and evidence matter so much.'
      },
      {
        myth: 'It is a route out of engineering when you tire of code.',
        truth:
          'It is a different job with different pressures. Some engineers love it; some miss the part where the work is finishable.'
      }
    ],
    directions: ['Deeper product leadership', 'Back into engineering or design with better context', 'Founding something'],
    starters: [
      {
        title: 'Write a one-page proposal',
        body: 'For any change to a product you use: the problem, who has it, what you would do, how you would know it worked. One page, no more.'
      },
      {
        title: 'Interview five people',
        body: 'About any problem you think exists. You will find out whether it does, which is the entire discipline in one exercise.'
      }
    ],
    taste: {
      title: 'Kill a feature',
      body: 'Prioritisation is mostly subtraction.',
      steps: [
        'List five features of a product you use daily.',
        'Choose the one you would remove, and write why.',
        'Now write the case the person who built it would make against you.'
      ]
    }
  },

  {
    id: 'developer-experience',
    name: 'Developer Experience',
    category: 'Product & Experience',
    tagline: 'Your users are engineers, and they are hard to please.',
    what:
      'Developer experience is product work where the customer is another developer: ' +
      'the SDK, the CLI, the documentation, the local setup, the error message that ' +
      'either explains the problem or wastes an afternoon. It rewards taste and empathy, ' +
      'and the feedback is unusually direct because your users can read your source.',
    day: [
      'Removing a step from a setup that currently takes nine',
      'Rewriting an error message so it says what to do',
      'Designing an interface other engineers will live inside',
      'Watching someone use your tool for the first time'
    ],
    roles: ['Developer Experience Engineer', 'Platform Engineer', 'DX Designer', 'Tooling Engineer'],
    skills: [
      'Software engineering, since you are building the tools',
      'API and interface design',
      'Technical writing — documentation is part of the product',
      'Empathy for the person on their first day',
      'Measuring friction rather than guessing at it'
    ],
    tools: ['Whatever your engineers use', 'Docs tooling', 'CI', 'Telemetry on the tooling itself'],
    languages: ['Depends entirely on your audience'],
    overlaps: ['developer-relations', 'technical-writing', 'product-design', 'devops'],
    misconceptions: [
      {
        myth: 'It is documentation with a nicer title.',
        truth:
          'Documentation is part of it. So are the CLI, the defaults, the error messages and how long the first run takes.'
      },
      {
        myth: 'Engineers do not care about experience.',
        truth:
          'They care intensely and complain precisely. That is an advantage: the feedback is specific.'
      }
    ],
    directions: ['Platform engineering', 'Developer relations', 'Product management for technical products'],
    starters: [
      {
        title: 'Fix a first-run experience',
        body: 'Take any project of yours and get it from clone to running in one command. Time it before and after.'
      },
      {
        title: 'Improve one error message',
        body: 'Find a confusing error in an open-source project and open a pull request that makes it say what to do.'
      }
    ],
    taste: {
      title: 'Time a getting-started guide',
      body: 'The number the field exists to reduce.',
      steps: [
        'Pick a tool you have never used and follow its quickstart.',
        'Time it, and note every point where you had to guess.',
        'Those points are the backlog.'
      ]
    }
  }
];
