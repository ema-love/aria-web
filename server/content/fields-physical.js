'use strict';

/** Physical computing — software with consequences you can touch. */

module.exports = [
  {
    id: 'robotics',
    name: 'Robotics',
    category: 'Physical Computing',
    tagline: 'Code that moves things, in a world that will not cooperate.',
    what:
      'A robot has to perceive a world that is noisy, decide something, and act — and ' +
      'the world does not pause while it thinks. Sensors lie slightly, motors do not go ' +
      'exactly where told, and floors are uneven. Robotics is the discipline of getting ' +
      'reliable behaviour out of unreliable parts, which is why it is as much engineering ' +
      'judgement as programming.',
    day: [
      'Working out whether the fault is in the code, the sensor or the mounting',
      'Tuning until the movement is smooth rather than nearly smooth',
      'Simulating first, then discovering reality disagrees',
      'Working with mechanical and electrical engineers, who think in other units'
    ],
    roles: ['Robotics Engineer', 'Controls Engineer', 'Perception Engineer', 'Automation Engineer'],
    skills: [
      'C++ and Python, both',
      'Control theory — the mathematics of steady behaviour',
      'Sensors, and what each one is bad at',
      'Kinematics and coordinate frames',
      'Debugging across software and hardware at once'
    ],
    tools: ['ROS', 'A simulator like Gazebo', 'An oscilloscope', 'CAD', '3D printing'],
    languages: ['C++', 'Python'],
    overlaps: ['embedded', 'machine-learning', 'hardware', 'iot'],
    misconceptions: [
      {
        myth: 'It is mostly artificial intelligence now.',
        truth:
          'Learning is used, increasingly. The reliable core is still control, perception geometry and a great deal of careful engineering.'
      },
      {
        myth: 'You need a lab and a budget.',
        truth:
          'A hobby kit and a simulator will teach you the fundamentals. The expensive parts come later.'
      }
    ],
    directions: ['Perception and computer vision', 'Controls as a specialism', 'Industrial automation, where the jobs are'],
    starters: [
      {
        title: 'Make something move and stop where you meant',
        body: 'A motor, a sensor, a microcontroller. Getting it to stop precisely is the whole field in miniature.'
      },
      {
        title: 'Work in simulation',
        body: 'ROS with a simulator costs nothing and teaches the architecture before you own hardware.'
      }
    ],
    taste: {
      title: 'Find out how bad a sensor is',
      body: 'Every robotics problem starts here.',
      steps: [
        'Use any sensor you have — your phone’s accelerometer will do.',
        'Hold it perfectly still and watch the readings.',
        'They are moving. Everything in robotics is about coping with that.'
      ]
    }
  },

  {
    id: 'embedded',
    name: 'Embedded Systems',
    category: 'Physical Computing',
    tagline: 'Software on a chip with no room to be careless.',
    what:
      'Embedded software runs on the processors inside everything that is not a ' +
      'computer: the washing machine, the car, the insulin pump. There is no operating ' +
      'system to catch you, memory is measured in kilobytes, and the device may need to ' +
      'run for years without being touched. It is the closest most programmers get to ' +
      'the metal, and the discipline is exacting.',
    day: [
      'Reading a datasheet properly, which is a skill in itself',
      'Debugging with an oscilloscope when the code offers no clues',
      'Fitting a feature into memory that is already nearly full',
      'Thinking hard about power, because the battery has to last'
    ],
    roles: ['Embedded Engineer', 'Firmware Engineer', 'Systems Engineer', 'IoT Engineer'],
    skills: [
      'C, and often assembly',
      'Reading schematics and datasheets',
      'Interrupts, timers and real-time behaviour',
      'Memory discipline — there is no garbage collector coming',
      'Instrumented debugging when printf is not available'
    ],
    tools: ['An oscilloscope', 'Logic analyser', 'JTAG debugger', 'Development boards'],
    languages: ['C', 'C++', 'Rust', 'Assembly'],
    overlaps: ['robotics', 'iot', 'hardware', 'system-administration'],
    misconceptions: [
      {
        myth: 'It is outdated because it uses C.',
        truth:
          'It uses C because C maps to the hardware. The constraints are real, and the field is growing rather than shrinking.'
      },
      {
        myth: 'It is niche.',
        truth:
          'Vastly more processors ship in embedded devices than in computers and phones combined. It is simply less visible.'
      }
    ],
    directions: ['Real-time and safety-critical systems', 'Hardware design', 'Automotive, medical or aerospace as an industry'],
    starters: [
      {
        title: 'Blink an LED, then do something real',
        body: 'An Arduino or an ESP32. Once the light blinks, make it respond to a sensor and do something useful.'
      },
      {
        title: 'Read a datasheet cover to cover',
        body: 'Pick one component you are using. It is dull, and it is the actual professional skill.'
      }
    ],
    taste: {
      title: 'Count the computers around you',
      body: 'Where this field actually lives.',
      steps: [
        'Look around the room and count devices with a processor inside.',
        'Include the ones that are not obviously computers.',
        'Somebody wrote the firmware for every one of them.'
      ]
    }
  },

  {
    id: 'iot',
    name: 'Internet of Things',
    category: 'Physical Computing',
    tagline: 'Thousands of small devices, most of them somewhere awkward.',
    what:
      'IoT is what happens when embedded devices need to talk to the internet, and then ' +
      'there are fifty thousand of them. Individually simple; collectively a genuine ' +
      'systems problem. How do you update firmware on a device in a field? How do you ' +
      'know one has stopped reporting rather than having nothing to report? How do you ' +
      'keep the whole fleet from becoming somebody’s botnet?',
    day: [
      'Working on the boundary between a device and a backend',
      'Making something work over a connection that is intermittent by design',
      'Planning updates for devices you cannot physically reach',
      'Worrying about security, because this is where it is most often neglected'
    ],
    roles: ['IoT Engineer', 'Embedded Systems Engineer', 'IoT Architect', 'Connected Products Engineer'],
    skills: [
      'Embedded development for the device end',
      'Networking, and protocols built for constrained links',
      'Cloud services for the fleet end',
      'Power budgeting, when there is a battery',
      'Security, seriously — these devices are a standing target'
    ],
    tools: ['MQTT', 'ESP32 and similar', 'A cloud IoT service', 'A logic analyser'],
    languages: ['C', 'C++', 'Python', 'JavaScript'],
    overlaps: ['embedded', 'cloud', 'networking', 'hardware'],
    misconceptions: [
      {
        myth: 'It is embedded work with wifi added.',
        truth:
          'Connecting one device is that. Operating a fleet is a distributed systems problem with hardware attached.'
      },
      {
        myth: 'Security can come later.',
        truth:
          'These devices have a long life, no screen and often no easy update path. Late is usually never.'
      }
    ],
    directions: ['Embedded, going deeper', 'Cloud and platform for connected devices', 'Industrial IoT, where the money is'],
    starters: [
      {
        title: 'Get one sensor onto the internet',
        body: 'Temperature, light, anything. Publish it, store it, chart it. The whole architecture in one weekend.'
      },
      {
        title: 'Then make it survive',
        body: 'Unplug the wifi. Make the device cope, buffer, and reconcile when it comes back.'
      }
    ],
    taste: {
      title: 'Find the connected things you own',
      body: 'Most people have more than they think.',
      steps: [
        'List every device in your home that connects to the internet.',
        'For each, ask when it last received a software update.',
        'For most of them, you will not know. That is the field’s central problem.'
      ]
    }
  },

  {
    id: 'hardware',
    name: 'Hardware Engineering',
    category: 'Physical Computing',
    tagline: 'Designing the thing the software runs on.',
    what:
      'Hardware engineering is where the physical object gets designed: the board, the ' +
      'components, the power, the way heat leaves. The feedback loop is slow and ' +
      'expensive — a mistake found after manufacturing costs real money — so the culture ' +
      'is careful in a way software often is not. It is also deeply satisfying in a way ' +
      'nothing on a screen quite matches.',
    day: [
      'Designing or reviewing a schematic and the board layout',
      'Choosing components against cost, availability and specification',
      'Bringing up a new board and finding out what you got wrong',
      'Testing against conditions the product will actually meet'
    ],
    roles: ['Hardware Engineer', 'Electronics Engineer', 'PCB Designer', 'Test Engineer'],
    skills: [
      'Circuit theory and real electronics',
      'Schematic capture and PCB layout',
      'Signal integrity and power design',
      'Testing and measurement instruments',
      'Design for manufacture, which is its own discipline'
    ],
    tools: ['KiCad or Altium', 'Oscilloscope', 'Multimeter', 'Soldering equipment', 'A bench supply'],
    languages: ['Verilog or VHDL, in some corners', 'C for the firmware next to it'],
    overlaps: ['embedded', 'iot', 'robotics', 'system-administration'],
    misconceptions: [
      {
        myth: 'It needs a degree in electronic engineering.',
        truth:
          'Formal roles usually do. But hobbyist boards, open tooling and cheap fabrication have made the entry route far more real than it was.'
      },
      {
        myth: 'It is separate from software.',
        truth:
          'Nearly every board has firmware on it. The people who can move between the two are the ones everyone wants.'
      }
    ],
    directions: ['Firmware and embedded', 'Specialising in RF, power or high speed', 'Product engineering and manufacturing'],
    starters: [
      {
        title: 'Design one small board',
        body: 'KiCad is free and fabrication is cheap. Design something simple, order five, and find out what you got wrong.'
      },
      {
        title: 'Take something apart',
        body: 'Any dead device. Identify the components and work out what each one is doing.'
      }
    ],
    taste: {
      title: 'Look inside something',
      body: 'The most direct introduction there is.',
      steps: [
        'Open a device you no longer need — a broken charger, an old router.',
        'Find the processor, the power supply and the connectors.',
        'Look up one component by the number printed on it.'
      ]
    }
  }
];
