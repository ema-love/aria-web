'use strict';

/** Infrastructure — the ground everything else stands on. */

module.exports = [
  {
    id: 'cloud',
    name: 'Cloud Engineering',
    category: 'Infrastructure',
    tagline: 'Renting computers you will never see, and arranging them well.',
    what:
      'Almost nothing runs in a cupboard any more. Cloud engineers decide what a ' +
      'company rents, how the pieces connect, who can reach what, and what the bill ' +
      'looks like at the end of the month. It is design work more than plumbing: the ' +
      'wrong arrangement is expensive, fragile, or quietly insecure, and you find out later.',
    day: [
      'Describing infrastructure as code rather than clicking through a console',
      'Working out why something can’t reach something else — usually permissions',
      'Reading a bill and finding what is costing more than it should',
      'Planning for a region, a service or a machine going away'
    ],
    roles: ['Cloud Engineer', 'Cloud Architect', 'Infrastructure Engineer', 'Platform Engineer'],
    skills: [
      'One cloud properly before opinions about the others',
      'Networking: subnets, routing, and why the packet did not arrive',
      'Identity and access — the part that goes wrong quietly',
      'Infrastructure as code, so the setup is repeatable',
      'Cost: knowing what is expensive and why'
    ],
    tools: ['AWS, Azure or GCP', 'Terraform', 'Kubernetes', 'CloudWatch or similar', 'A cost explorer'],
    languages: ['YAML', 'HCL', 'Python', 'Bash'],
    overlaps: ['devops', 'sre', 'networking', 'cloud-security'],
    misconceptions: [
      {
        myth: 'The cloud means you no longer think about servers.',
        truth:
          'It means you stop racking them. Everything about how they are sized, connected and secured is still yours.'
      },
      {
        myth: 'It is cheaper by default.',
        truth:
          'It is elastic by default. Cheap is a thing you have to go and do on purpose.'
      }
    ],
    directions: ['Architecture, where the decisions get larger', 'Cloud security', 'Platform engineering, building for other engineers'],
    starters: [
      {
        title: 'Put something small on the internet',
        body: 'One tiny app, one machine, one domain, one certificate. Do it by hand once so you know what the automation is doing.'
      },
      {
        title: 'Then do it again in code',
        body: 'Tear it all down and rebuild it with Terraform. The second time is where the understanding is.'
      }
    ],
    taste: {
      title: 'Find out where a website lives',
      body: 'Infrastructure is visible from outside if you look.',
      steps: [
        'Pick any website and look up its address with a DNS lookup tool.',
        'Find out who owns that address block — a cloud provider, usually.',
        'Note how many separate hostnames the page loads from, and who runs each.'
      ]
    }
  },

  {
    id: 'devops',
    name: 'DevOps',
    category: 'Infrastructure',
    tagline: 'Shortening the distance between written and running.',
    what:
      'DevOps started as an argument: the people who wrote software and the people who ' +
      'ran it were separate, and it went badly. The work is closing that gap — making ' +
      'the path from a change on someone’s laptop to that change serving real people ' +
      'short, automatic and boring. Boring is the goal. Deployments should be the least ' +
      'exciting part of the week.',
    day: [
      'Building or unblocking the pipeline everyone else depends on',
      'Automating something that three people currently do by hand',
      'Making a build that takes eleven minutes take four',
      'Being the person who gets asked why the deploy failed'
    ],
    roles: ['DevOps Engineer', 'Build Engineer', 'Release Engineer', 'Platform Engineer'],
    skills: [
      'Continuous integration and delivery, in practice not slogan',
      'Containers, and what they actually isolate',
      'Scripting well enough to automate anything you have done twice',
      'Monitoring, so you learn about failure before your users do',
      'Patience with other people’s workflows'
    ],
    tools: ['Docker', 'GitHub Actions or GitLab CI', 'Kubernetes', 'Terraform', 'Prometheus'],
    languages: ['Bash', 'Python', 'Go', 'YAML'],
    overlaps: ['cloud', 'sre', 'backend', 'system-administration'],
    misconceptions: [
      {
        myth: 'DevOps is a job title.',
        truth:
          'It began as a way of working. It became a job title because somebody has to build the machinery, but a team can do it without a person called this.'
      },
      {
        myth: 'It is mostly YAML.',
        truth:
          'There is a lot of YAML. The skill is knowing what the pipeline should do, which is a design problem wearing configuration.'
      }
    ],
    directions: ['SRE, where reliability is the whole remit', 'Platform engineering', 'Back into development, with the operations knowledge'],
    starters: [
      {
        title: 'Automate your own deploy',
        body: 'Take any project and make a push to the main branch put it live. Once that works, you understand the shape of the whole discipline.'
      },
      {
        title: 'Containerise something',
        body: 'Take an app that runs on your machine and make it run identically in a container. Then hand it to someone else and see if it does.'
      }
    ],
    taste: {
      title: 'Time your own loop',
      body: 'The metric the whole field exists to move.',
      steps: [
        'Take any project of yours and change one visible thing.',
        'Time how long from saving the file to seeing it live somewhere real.',
        'Write down every manual step in that path. Those are the targets.'
      ]
    }
  },

  {
    id: 'sre',
    name: 'Site Reliability Engineering',
    category: 'Infrastructure',
    tagline: 'Deciding how much failure is acceptable, then holding the line.',
    what:
      'Nothing is up all the time, and pretending otherwise leads to bad decisions. ' +
      'SRE treats reliability as something you measure and budget rather than promise. ' +
      'You agree how much downtime is tolerable, spend it deliberately, and when it runs ' +
      'out, work on stability instead of features. It is engineering applied to the ' +
      'question of how well something has to work.',
    day: [
      'Watching the numbers that say whether the system is actually healthy',
      'Being on call, and occasionally being woken by it',
      'Writing the postmortem after something broke, without blaming a person',
      'Removing the cause of the alert that fires most often'
    ],
    roles: ['Site Reliability Engineer', 'Production Engineer', 'Reliability Engineer'],
    skills: [
      'Observability: metrics, logs and traces, and what each is for',
      'Incident response under pressure without heroics',
      'Capacity and load — what happens at ten times the traffic',
      'Automating away the work that repeats',
      'Writing clearly, because postmortems are the deliverable'
    ],
    tools: ['Prometheus', 'Grafana', 'PagerDuty', 'Kubernetes', 'Distributed tracing'],
    languages: ['Go', 'Python', 'Bash'],
    overlaps: ['devops', 'cloud', 'backend', 'networking'],
    misconceptions: [
      {
        myth: 'It is just operations with a better name.',
        truth:
          'The difference is the budget. SRE puts a number on acceptable failure and lets that number decide what gets worked on.'
      },
      {
        myth: 'The goal is a hundred percent uptime.',
        truth:
          'The goal is enough uptime. Chasing the last fraction costs more than it returns, and stops you shipping anything.'
      }
    ],
    directions: ['Deep into distributed systems', 'Into platform or infrastructure architecture', 'Into engineering leadership, where reliability culture is set'],
    starters: [
      {
        title: 'Monitor something you own',
        body: 'Put a dashboard on any project of yours: is it up, how fast is it, how often does it fail. Watch it for a week.'
      },
      {
        title: 'Write a postmortem',
        body: 'Next time anything of yours breaks, write what happened, why, and what would have caught it. That document is the job.'
      }
    ],
    taste: {
      title: 'Do the arithmetic on 99.9%',
      body: 'Reliability targets stop sounding abstract the moment you convert them.',
      steps: [
        'Work out how many minutes of downtime a year 99.9% allows. Then 99.99%.',
        'Think about what you would have to change to move between them.',
        'Ask whether the thing you had in mind is worth that difference.'
      ]
    }
  },

  {
    id: 'networking',
    name: 'Networking',
    category: 'Infrastructure',
    tagline: 'How two machines that have never met agree to talk.',
    what:
      'Everything else on this map assumes the network works. Networking is the field ' +
      'that makes that assumption safe. It is one of the few areas where the fundamentals ' +
      'have barely changed in decades, which means what you learn stays learned — and ' +
      'when something is inexplicably broken, the person who understands networking is ' +
      'usually the one who finds it.',
    day: [
      'Working out where a packet is being dropped, and by what',
      'Designing addressing and segmentation for somewhere that has outgrown its plan',
      'Configuring the equipment that everything else quietly depends on',
      'Explaining to a developer that it is, in fact, DNS'
    ],
    roles: ['Network Engineer', 'Network Architect', 'NOC Engineer', 'Network Security Engineer'],
    skills: [
      'TCP/IP properly — not the poster, the behaviour',
      'DNS, which is behind more outages than anything else',
      'Routing and switching',
      'Packet capture and reading what you captured',
      'Firewalls, VPNs and where the boundaries are'
    ],
    tools: ['Wireshark', 'dig and traceroute', 'Cisco or Juniper equipment', 'Nmap', 'A lab you can break'],
    languages: ['Python', 'Bash'],
    overlaps: ['cloud', 'cybersecurity', 'system-administration', 'sre'],
    misconceptions: [
      {
        myth: 'The cloud made networking irrelevant.',
        truth:
          'It moved it. Virtual private clouds, subnets and security groups are networking, and the people who understood it first had an advantage.'
      },
      {
        myth: 'It is all certifications and memorisation.',
        truth:
          'Certifications are the common route in. The actual skill is diagnostic: forming a theory about where the traffic stops and testing it.'
      }
    ],
    directions: ['Network security', 'Cloud networking', 'Deeper into architecture for large networks'],
    starters: [
      {
        title: 'Map your own home network',
        body: 'Every device, its address, what it talks to. It is smaller than you think and stranger than you expect.'
      },
      {
        title: 'Watch a page load, packet by packet',
        body: 'Open Wireshark, load one small site, and follow the conversation from DNS to the first byte of HTML.'
      }
    ],
    taste: {
      title: 'Follow a name to a machine',
      body: 'The path everything takes, made visible.',
      steps: [
        'Run a DNS lookup on a site you use, and note the address it returns.',
        'Run a traceroute to that address and count the hops.',
        'Look at where those hops are. Your request probably left the country.'
      ]
    }
  },

  {
    id: 'system-administration',
    name: 'System Administration',
    category: 'Infrastructure',
    tagline: 'Keeping the machines other people depend on in working order.',
    what:
      'Somebody has to own the servers, the accounts, the backups and the patching. ' +
      'System administration is that ownership: unglamorous, deeply practical, and the ' +
      'reason an organisation can function on a Tuesday. It is also one of the most ' +
      'common ways people arrive in technology without a computing degree.',
    day: [
      'Patching, updating, and reading release notes before you do',
      'Restoring something somebody deleted, from a backup you tested',
      'Automating a task you have now done three times',
      'Working out why a machine is slow when nothing has changed'
    ],
    roles: ['Systems Administrator', 'Linux Administrator', 'IT Engineer', 'Infrastructure Administrator'],
    skills: [
      'Linux at the command line, comfortably',
      'Users, groups and permissions',
      'Backups, and the discipline of testing restores',
      'Scripting to remove your own repetitive work',
      'Documentation, so it is not all in your head'
    ],
    tools: ['Linux', 'Ansible', 'SSH', 'systemd', 'Monitoring of some kind'],
    languages: ['Bash', 'Python', 'PowerShell'],
    overlaps: ['devops', 'networking', 'cloud', 'cybersecurity'],
    misconceptions: [
      {
        myth: 'It is a dying field.',
        truth:
          'The title moves around — DevOps, platform, infrastructure — but somebody still owns the machines. The skills transfer directly.'
      },
      {
        myth: 'It is not real engineering.',
        truth:
          'The good version is mostly automation, and the diagnostic skill it builds is worth more than most tutorials.'
      }
    ],
    directions: ['DevOps or cloud, which is often the same person a year later', 'Security operations', 'Infrastructure architecture'],
    starters: [
      {
        title: 'Run a Linux box you care about',
        body: 'A cheap virtual server. Put something on it, secure it, back it up, and keep it running for a month.'
      },
      {
        title: 'Automate the setup',
        body: 'Write the script that would rebuild that machine from nothing. Then destroy it and run the script.'
      }
    ],
    taste: {
      title: 'Find out what your own machine is doing',
      body: 'The habit the whole job is built on.',
      steps: [
        'Open a terminal and list the processes using the most memory.',
        'Pick one you do not recognise and find out what it is for.',
        'Check how much disk you have left, and where it went.'
      ]
    }
  }
];
