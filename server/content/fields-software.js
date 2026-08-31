'use strict';

/**
 * Software and infrastructure.
 *
 * Every field is written to answer the question people actually have — what
 * is this like to do all day — before the one job adverts answer. Where a
 * sentence could have come from a careers page, it has been rewritten.
 */

module.exports = [
  {
    id: 'software-engineering',
    name: 'Software Engineering',
    category: 'Software',
    tagline: 'Building things that keep working after you stop looking at them.',
    what:
      'Anyone can make a program run once, on their own machine, on a good day. ' +
      'Software engineering is the part that comes after: making it run for people ' +
      'you have never met, on machines you will never see, while three other people ' +
      'change it at the same time, for years. Most of the craft is in that gap.',
    day: [
      'Reading far more code than you write, most of it somebody else’s',
      'Turning a vague request into something specific enough to build',
      'Reviewing changes, and having yours picked apart in return',
      'Working out why something that has worked for eight months stopped'
    ],
    roles: ['Software Engineer', 'Senior Engineer', 'Staff Engineer', 'Engineering Manager', 'Technical Lead'],
    skills: [
      'One language well enough to stop thinking about it',
      'Breaking a large problem into pieces that fit in your head',
      'Reading unfamiliar code without panicking',
      'Version control, properly rather than superstitiously',
      'Testing, and knowing what is worth testing',
      'Explaining a technical decision to someone who was not there'
    ],
    tools: ['Git', 'An editor you have made your own', 'A debugger', 'CI pipelines', 'Issue trackers'],
    languages: ['Python', 'JavaScript', 'Java', 'Go', 'C#', 'Rust'],
    overlaps: ['backend', 'frontend', 'full-stack', 'devops'],
    misconceptions: [
      {
        myth: 'It is mostly typing code.',
        truth:
          'Typing is the fast part. The work is deciding what to type, and understanding what is already there.'
      },
      {
        myth: 'You need to be brilliant at maths.',
        truth:
          'Most of it needs care and patience more than mathematics. Some corners — graphics, cryptography, machine learning — genuinely do.'
      }
    ],
    directions: [
      'Deeper into one domain until you are the person others ask',
      'Sideways into architecture, where the decisions are larger and slower',
      'Into leading people, which is a different job wearing the same clothes'
    ],
    starters: [
      {
        title: 'A tool you will actually use',
        body:
          'Something that annoys you weekly, automated. Renaming a folder of files, checking a page for changes, totting up something you track by hand. Small enough to finish, real enough to keep.'
      },
      {
        title: 'Rebuild something that already exists',
        body:
          'A URL shortener, a to-do list, a Markdown-to-HTML converter. The point is not the idea; it is meeting every decision the original authors met.'
      }
    ],
    taste: {
      title: 'Read code you did not write',
      body:
        'Engineering is mostly comprehension. Try the part of it that nobody advertises.',
      steps: [
        'Find a small open-source project in a language you half-know.',
        'Pick one function and follow it until you understand what calls it and why.',
        'Write two sentences explaining it to somebody who has not seen the code.'
      ]
    }
  },

  {
    id: 'frontend',
    name: 'Frontend',
    category: 'Software',
    tagline: 'The part people touch, on every device you cannot test on.',
    what:
      'Everything a person sees and clicks is frontend. That sounds like decoration ' +
      'until you try it: the same page has to work on a phone on a train, a ten-year-old ' +
      'laptop, and a screen reader, for someone in a hurry who will not read your labels. ' +
      'Getting that right is harder than it looks, and getting it wrong is very visible.',
    day: [
      'Turning a design into something that holds up at every width',
      'Chasing a bug that only happens in one browser, on one machine',
      'Making something feel faster, which is not the same as making it faster',
      'Arguing, usefully, about whether a thing should be a button or a link'
    ],
    roles: ['Frontend Engineer', 'UI Engineer', 'Web Developer', 'Design Engineer', 'Accessibility Engineer'],
    skills: [
      'HTML that means what it says, which is most of accessibility',
      'CSS beyond copying snippets — layout, cascade, why it is doing that',
      'JavaScript, including the awkward parts',
      'Browser developer tools as an instrument, not a panic button',
      'Performance: what actually makes a page feel slow',
      'Reading a design and spotting what it does not say'
    ],
    tools: ['Browser DevTools', 'A framework or two', 'Figma', 'A bundler', 'Lighthouse'],
    languages: ['HTML', 'CSS', 'JavaScript', 'TypeScript'],
    overlaps: ['ui-ux', 'full-stack', 'product-design', 'mobile'],
    misconceptions: [
      {
        myth: 'It is the easy end of programming.',
        truth:
          'It is the end where the environment is least under your control. You cannot choose your users’ device, network, browser or eyesight.'
      },
      {
        myth: 'You have to be good at design.',
        truth:
          'You have to be able to read design and care when something is off by four pixels. Producing it is a different skill you can borrow.'
      }
    ],
    directions: [
      'Towards design, where the questions become what rather than how',
      'Towards full stack, once the back half stops being a mystery',
      'Deep into performance or accessibility, both of which are specialisms'
    ],
    starters: [
      {
        title: 'One page, no framework',
        body:
          'Rebuild a page you like using only HTML and CSS. No library. You will learn more about layout in an afternoon than in a month of tutorials.'
      },
      {
        title: 'Something with state',
        body:
          'A tip calculator, a filterable list, a colour picker. The moment the page has to remember something, the real questions start.'
      }
    ],
    taste: {
      title: 'Break your own page',
      body:
        'Frontend is mostly about the conditions you did not plan for.',
      steps: [
        'Open any page you have built, or any page at all.',
        'Make the window very narrow, then zoom the text to 200%.',
        'Now try to use it with the keyboard only. Note everything that fails.'
      ]
    }
  },

  {
    id: 'backend',
    name: 'Backend',
    category: 'Software',
    tagline: 'The part that remembers you, and has to be right.',
    what:
      'When you log into an app and your account is still there tomorrow, something ' +
      'behind the interface had to remember you. Backend developers spend a lot of ' +
      'time building that "behind the interface" world: where data lives, who is ' +
      'allowed to touch it, what happens when two people change the same thing at ' +
      'once, and what the system does at three in the morning when nobody is watching.',
    day: [
      'Designing how information is shaped before anything is stored',
      'Writing the endpoints other people’s code will depend on',
      'Working out why one request in a thousand is slow',
      'Deciding what happens when a thing that should not fail, fails'
    ],
    roles: ['Backend Engineer', 'API Engineer', 'Platform Engineer', 'Systems Engineer', 'Database Engineer'],
    skills: [
      'Databases: modelling, querying, and why your query is slow',
      'HTTP properly — what a status code means and when to use it',
      'Authentication and authorisation, which are not the same thing',
      'Concurrency: what breaks when two things happen at once',
      'Designing an interface somebody else has to live with',
      'Logging and metrics, so a failure is diagnosable at all'
    ],
    tools: ['PostgreSQL', 'Redis', 'Docker', 'An API client', 'A message queue'],
    languages: ['Python', 'JavaScript', 'Go', 'Java', 'Ruby', 'C#'],
    overlaps: ['software-engineering', 'devops', 'data-engineering', 'security-engineering'],
    misconceptions: [
      {
        myth: 'Nobody sees your work, so it matters less.',
        truth:
          'Nobody sees it while it works. When it does not, it is the only thing anyone can see.'
      },
      {
        myth: 'It is all just CRUD.',
        truth:
          'The straightforward parts are. The interesting part is everything that happens once the simple version stops being enough.'
      }
    ],
    directions: [
      'Into distributed systems, where the hard problems live',
      'Into platform or infrastructure work, one layer down',
      'Into data engineering, where the volume changes the questions'
    ],
    starters: [
      {
        title: 'An API with a database behind it',
        body:
          'Books, recipes, whatever. Make it create, read, update and delete. Then add a second user and watch every assumption you made quietly break.'
      },
      {
        title: 'A link shortener',
        body:
          'Deceptively small. It asks you about uniqueness, collisions, storage, redirects and abuse, all in about a hundred lines.'
      }
    ],
    taste: {
      title: 'Look at what a page actually asks for',
      body:
        'Everything you have ever loaded was a conversation you did not see.',
      steps: [
        'Open the Network tab in your browser and reload a site you use daily.',
        'Find one request that returns JSON, and read it.',
        'Work out which part of the page each piece of that data became.'
      ]
    }
  },

  {
    id: 'full-stack',
    name: 'Full Stack',
    category: 'Software',
    tagline: 'Following one feature the whole way through.',
    what:
      'Full stack means being able to follow a feature from the button somebody clicks ' +
      'to the row that changes in a database, and back. It is less about mastering both ' +
      'halves than about not being stopped by either. The advantage is speed and ' +
      'context; the cost is that depth takes longer to come.',
    day: [
      'Building a feature end to end without waiting on anyone',
      'Switching between two very different sets of problems in one afternoon',
      'Being the person who can tell where a bug actually lives',
      'Deciding which half of the system a piece of logic belongs in'
    ],
    roles: ['Full Stack Engineer', 'Product Engineer', 'Founding Engineer', 'Software Engineer'],
    skills: [
      'Enough frontend to build a real interface',
      'Enough backend to design and store data sensibly',
      'Knowing where a problem lives before you start looking',
      'Deployment, at least well enough to get your work in front of people',
      'Judgement about where complexity should sit'
    ],
    tools: ['Git', 'A database', 'A frontend framework', 'Docker', 'A hosting platform'],
    languages: ['JavaScript', 'TypeScript', 'Python', 'Ruby', 'SQL'],
    overlaps: ['frontend', 'backend', 'software-engineering', 'devops'],
    misconceptions: [
      {
        myth: 'Full stack means expert at everything.',
        truth:
          'It means competent across the path a feature takes. Nearly everyone is deeper on one side, and that is normal.'
      },
      {
        myth: 'It is the best of both worlds.',
        truth:
          'It is the widest surface. Small teams love it; if you want to go very deep on one thing, it works against you.'
      }
    ],
    directions: [
      'Settle towards whichever half you kept enjoying more',
      'Into product engineering, where the question is what to build',
      'Into founding or very small teams, where breadth is the whole point'
    ],
    starters: [
      {
        title: 'One small thing, completely',
        body:
          'A page where people sign in and save something private. Trivially small in scope, and it makes you meet every layer at once.'
      },
      {
        title: 'Put it somewhere real',
        body:
          'Take anything you have built and get it onto the internet with a domain. Deployment is where full stack stops being theoretical.'
      }
    ],
    taste: {
      title: 'Trace one click',
      body: 'The whole discipline in one exercise.',
      steps: [
        'Pick any button on a site you use — favouriting, saving, liking.',
        'With the Network tab open, click it and find the request it sent.',
        'Write down what must exist on the other end for that to work.'
      ]
    }
  },

  {
    id: 'mobile',
    name: 'Mobile Development',
    category: 'Software',
    tagline: 'Software for a device in someone’s hand, with no signal.',
    what:
      'Phones look like small computers and behave like something else entirely. The ' +
      'battery matters. The network comes and goes. The operating system can close your ' +
      'app whenever it likes, and it will. Mobile development is ordinary software ' +
      'engineering under constraints that never let up, for the device people actually use.',
    day: [
      'Building screens that survive rotation, interruption and being killed mid-task',
      'Handling the network being there, then not, then partly',
      'Working through an app store review that has opinions',
      'Testing on real devices, because the simulator lies'
    ],
    roles: ['iOS Engineer', 'Android Engineer', 'Mobile Engineer', 'Cross-platform Developer'],
    skills: [
      'One platform’s conventions, deeply — they are not interchangeable',
      'State that survives the app being closed under you',
      'Working offline, and reconciling when the connection returns',
      'Performance on hardware slower than yours',
      'Store rules, permissions, and what users will actually accept'
    ],
    tools: ['Xcode', 'Android Studio', 'TestFlight', 'Firebase', 'Real devices'],
    languages: ['Swift', 'Kotlin', 'Dart', 'JavaScript'],
    overlaps: ['frontend', 'ui-ux', 'backend', 'software-engineering'],
    misconceptions: [
      {
        myth: 'Cross-platform tools mean you only learn one thing.',
        truth:
          'They save you writing twice. They do not save you from knowing how each platform expects to behave.'
      },
      {
        myth: 'It is just web development on a smaller screen.',
        truth:
          'The lifecycle is the difference. A web page is not suspended, evicted and resumed by an operating system with its own priorities.'
      }
    ],
    directions: [
      'Deeper into one platform, where the specialist work is',
      'Towards backend, since most apps are a face on a service',
      'Into AR, games or anything else that lives on the device'
    ],
    starters: [
      {
        title: 'Something with one screen',
        body:
          'A timer, a dice roller, a unit converter. Getting one screen onto your own phone teaches you the whole toolchain.'
      },
      {
        title: 'An app that remembers',
        body:
          'Add storage that survives closing the app. That single step is where mobile starts being different.'
      }
    ],
    taste: {
      title: 'Watch an app lose the network',
      body: 'The defining constraint, in thirty seconds.',
      steps: [
        'Open an app you use often and turn on flight mode.',
        'Try to do the thing you normally do. Note exactly what it says.',
        'Turn the network back on and watch what it does with what you did.'
      ]
    }
  }
];
