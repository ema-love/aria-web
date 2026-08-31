'use strict';

/** Interactive technology — software you are inside rather than in front of. */

module.exports = [
  {
    id: 'game-development',
    name: 'Game Development',
    category: 'Interactive Technology',
    tagline: 'Software judged on whether it is any fun.',
    what:
      'A game has to run sixty times a second, hold a fictional world in memory, and be ' +
      'enjoyable — and the last one cannot be verified by a test. That combination makes ' +
      'game development technically demanding and creatively unusual: you can build ' +
      'exactly what was specified and still be wrong, because it turned out not to be fun.',
    day: [
      'Building a mechanic, playing it, discovering it is dull, changing it',
      'Chasing performance, because a frame budget is unforgiving',
      'Working closely with artists and designers who think differently from you',
      'Playtesting, and watching people do things you never considered'
    ],
    roles: ['Gameplay Programmer', 'Engine Programmer', 'Technical Artist', 'Game Designer', 'Tools Programmer'],
    skills: [
      'Programming with real performance constraints',
      'Mathematics — vectors, matrices, trigonometry, genuinely used',
      'An engine, deeply',
      'Iteration: being willing to throw away work that is not fun',
      'Working inside a team of very different specialists'
    ],
    tools: ['Unity', 'Unreal', 'Godot', 'Blender', 'A profiler'],
    languages: ['C#', 'C++', 'GDScript', 'Lua'],
    overlaps: ['ar-vr', 'software-engineering', 'mobile', 'robotics'],
    misconceptions: [
      {
        myth: 'Working on games is like playing them.',
        truth:
          'You will play the same thirty seconds four hundred times. Loving games is not the same as loving making them, and it is worth finding out which you have.'
      },
      {
        myth: 'You need to build an engine.',
        truth:
          'Almost nobody does now. Engine work is a specialism; most developers build inside one.'
      }
    ],
    directions: ['Engine or graphics programming', 'Technical art', 'Simulation and visualisation outside games entirely'],
    starters: [
      {
        title: 'Finish something tiny',
        body: 'One mechanic, one screen, ten seconds of play. Finishing is the rarest skill in this field and the one that gets you hired.'
      },
      {
        title: 'Take part in a game jam',
        body: 'A weekend, a theme, a deadline. You will learn more about scope than in a year of planning.'
      }
    ],
    taste: {
      title: 'Take one mechanic apart',
      body: 'Design is easier to see once you stop playing.',
      steps: [
        'Pick a game you know well and choose one small action — a jump, a reload.',
        'Write down everything that happens when you do it: timing, sound, feedback.',
        'Ask which of those you would notice if it were removed.'
      ]
    }
  },

  {
    id: 'ar-vr',
    name: 'AR / VR',
    category: 'Interactive Technology',
    tagline: 'Interfaces with no screen edge, where mistakes make people ill.',
    what:
      'When the display is strapped to somebody’s face, latency stops being a ' +
      'performance metric and becomes a physical symptom. Augmented and virtual reality ' +
      'take the hardest parts of graphics, interaction design and human factors and make ' +
      'them mandatory. The field is still young enough that a lot of the conventions ' +
      'have not been decided.',
    day: [
      'Holding a frame budget that cannot slip without consequences',
      'Designing interactions with no keyboard, mouse or screen edge',
      'Testing on hardware, repeatedly, because nothing else tells you',
      'Solving problems nobody has an established pattern for yet'
    ],
    roles: ['XR Developer', 'AR Engineer', 'VR Interaction Designer', 'Spatial Computing Engineer'],
    skills: [
      'Real-time 3D and an engine to build it in',
      '3D mathematics, unavoidably',
      'Performance under a strict, physically-enforced budget',
      'Interaction design for hands, gaze and space',
      'Comfort and accessibility — some people cannot use what you build'
    ],
    tools: ['Unity or Unreal', 'A headset', 'Blender', 'Platform SDKs'],
    languages: ['C#', 'C++', 'Swift'],
    overlaps: ['game-development', 'ui-ux', 'robotics', 'mobile'],
    misconceptions: [
      {
        myth: 'It is only for games.',
        truth:
          'Training, surgery, industrial maintenance and design review are where a lot of the working budgets are.'
      },
      {
        myth: 'It is a solved interface problem now.',
        truth:
          'Nothing here is settled. That is the risk and the appeal in equal measure.'
      }
    ],
    directions: ['Graphics or engine work', 'Spatial interaction design', 'Simulation and training as an industry'],
    starters: [
      {
        title: 'Build one 3D scene you can walk around',
        body: 'Even in a browser. Getting the camera and movement right teaches the fundamentals.'
      },
      {
        title: 'Try phone-based AR',
        body: 'Place one object in a real room and make it stay there. The tracking problem becomes concrete immediately.'
      }
    ],
    taste: {
      title: 'Notice a frame of delay',
      body: 'Why latency is the whole discipline.',
      steps: [
        'Move your hand in front of you and watch it. There is no delay.',
        'Now watch yourself on a video call, and move again.',
        'That gap, strapped to your eyes, is what makes people ill.'
      ]
    }
  }
];
