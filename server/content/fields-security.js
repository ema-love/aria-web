'use strict';

/** Security — six distinct jobs that get called one word. */

module.exports = [
  {
    id: 'cybersecurity',
    name: 'Cybersecurity',
    category: 'Security',
    tagline: 'The umbrella. Underneath it, a dozen different jobs.',
    what:
      '"Cybersecurity" is not one job, and the first useful thing to know is which part ' +
      'of it you mean. Defending a network, breaking into one on purpose, writing secure ' +
      'code, responding at two in the morning, and arguing about policy are all called ' +
      'this, and they suit very different people. Start here, then go one level down.',
    day: [
      'Depends entirely on which branch — see the fields next to this one',
      'Almost always: reading about something that broke somewhere else',
      'Explaining a risk to someone who would rather ship the feature',
      'Choosing which of forty possible problems is actually worth fixing'
    ],
    roles: ['Security Analyst', 'Security Engineer', 'Penetration Tester', 'Incident Responder', 'Security Architect'],
    skills: [
      'How systems work — you cannot secure what you do not understand',
      'Networking and operating systems, non-negotiably',
      'Threat modelling: what would actually go wrong, and who would do it',
      'Reading logs and noticing what does not fit',
      'Writing and speaking, because most of the job is persuasion'
    ],
    tools: ['Wireshark', 'Burp Suite', 'A SIEM', 'Nmap', 'A lab you own'],
    languages: ['Python', 'Bash', 'PowerShell', 'SQL'],
    overlaps: ['networking', 'system-administration', 'penetration-testing', 'soc'],
    misconceptions: [
      {
        myth: 'It is mostly hacking.',
        truth:
          'Offensive work is a minority of the field and usually needs the defensive knowledge first. Most security jobs are about defence, process and evidence.'
      },
      {
        myth: 'You start in security.',
        truth:
          'Most people arrive from IT support, networking, system administration or development. It is a second field more often than a first.'
      }
    ],
    directions: [
      'Down into a specialism: application, cloud, offensive, operations',
      'Towards architecture, where you design the defences rather than run them',
      'Towards governance and risk, which is a different kind of work'
    ],
    starters: [
      {
        title: 'Secure something you built',
        body: 'Take any app of yours and try to break it. Weak passwords, missing checks, data you can reach that you should not.'
      },
      {
        title: 'Learn the fundamentals first',
        body: 'A month on networking and Linux will do more for a security career than a month on security tools.'
      }
    ],
    taste: {
      title: 'Read a real breach report',
      body: 'The field is best understood through what actually happened.',
      steps: [
        'Find a published post-incident report from a company you have heard of.',
        'Find the first mistake in the chain — it is usually mundane.',
        'Ask what would have had to be true for it to stop there.'
      ]
    }
  },

  {
    id: 'security-engineering',
    name: 'Security Engineering',
    category: 'Security',
    tagline: 'Building the defences, not just recommending them.',
    what:
      'Security engineers are engineers first. Rather than writing a report saying a ' +
      'system should be safer, they build the thing that makes it safer: the ' +
      'authentication service, the secret management, the guardrails other teams cannot ' +
      'accidentally step over. The measure of the job is how much bad practice becomes ' +
      'impossible rather than merely discouraged.',
    day: [
      'Building tooling that makes the secure path the easy path',
      'Reviewing a design before it is built, when changing it is still cheap',
      'Rolling out something that hardens everything at once',
      'Working out how to fix a class of bug rather than one instance'
    ],
    roles: ['Security Engineer', 'Product Security Engineer', 'Infrastructure Security Engineer'],
    skills: [
      'Real software engineering — this is a building job',
      'Cryptography at the level of using it correctly, not inventing it',
      'Identity, authentication and authorisation',
      'Threat modelling systems that do not exist yet',
      'Working with teams who did not ask for your help'
    ],
    tools: ['A secrets manager', 'SAST and dependency scanners', 'Identity providers', 'Git'],
    languages: ['Go', 'Python', 'Rust', 'Java'],
    overlaps: ['cybersecurity', 'backend', 'application-security', 'cloud-security'],
    misconceptions: [
      {
        myth: 'It is the same as being a security analyst.',
        truth:
          'An analyst investigates what happened. An engineer builds so that it cannot, or so that it is caught automatically.'
      },
      {
        myth: 'You need to be a cryptographer.',
        truth:
          'You need to know which library to use and how to use it correctly. Writing your own is the classic mistake.'
      }
    ],
    directions: ['Security architecture', 'Deep specialism in identity or cryptography', 'Back into platform engineering'],
    starters: [
      {
        title: 'Implement authentication properly, once',
        body: 'Hashing, sessions, expiry, and what happens when somebody signs out on another device. Doing it once teaches you what to look for forever.'
      },
      {
        title: 'Add a guardrail',
        body: 'Put a dependency scanner in a project and fix what it finds. Then make it fail the build.'
      }
    ],
    taste: {
      title: 'Look at how a site handles your password',
      body: 'Most of security engineering is visible in that one flow.',
      steps: [
        'Sign up somewhere and check whether the reset email contains your password.',
        'See whether it offers two-factor, and what kinds.',
        'Sign in on another browser and see whether the first session survives.'
      ]
    }
  },

  {
    id: 'application-security',
    name: 'Application Security',
    category: 'Security',
    tagline: 'Finding the flaws in the code before somebody else does.',
    what:
      'Every application is a set of assumptions about what users will send it. ' +
      'Application security is the discipline of finding where those assumptions are ' +
      'wrong. It sits closest to development of any security field: you read code, you ' +
      'review designs, and you spend a lot of time explaining to engineers why the ' +
      'thing they just built has a problem.',
    day: [
      'Reviewing code and designs for the flaw nobody meant to leave',
      'Triaging what a scanner found — most of it is noise',
      'Testing an application the way an attacker would',
      'Teaching developers, which is most of the leverage'
    ],
    roles: ['Application Security Engineer', 'AppSec Analyst', 'Product Security Engineer'],
    skills: [
      'Reading code in whatever language the team writes',
      'The common flaw classes, and why each keeps happening',
      'Web protocols in detail',
      'Turning a finding into something a developer can act on',
      'Judgement about severity — not everything is critical'
    ],
    tools: ['Burp Suite', 'SAST and DAST scanners', 'OWASP references', 'A deliberately vulnerable app'],
    languages: ['JavaScript', 'Python', 'Java', 'PHP', 'SQL'],
    overlaps: ['security-engineering', 'backend', 'penetration-testing', 'qa'],
    misconceptions: [
      {
        myth: 'A scanner does the job.',
        truth:
          'A scanner finds the known and the shallow. The interesting flaws are logic errors that only make sense if you understand what the app is for.'
      },
      {
        myth: 'You need to be a developer first.',
        truth:
          'It helps enormously, and most people in it can code. You do not need to have shipped a product, but you do need to read code without flinching.'
      }
    ],
    directions: ['Offensive testing', 'Security engineering, building the fixes', 'Security architecture'],
    starters: [
      {
        title: 'Break a deliberately broken app',
        body: 'Juice Shop or DVWA. They exist to be attacked, and working through one teaches the flaw classes properly.'
      },
      {
        title: 'Review your own old code',
        body: 'Go back to something you wrote a year ago and look for where you trusted the input. You will find some.'
      }
    ],
    taste: {
      title: 'Change a value you were not meant to',
      body: 'The simplest flaw class, and still one of the most common.',
      steps: [
        'On a site you own, find a request that includes an id in the URL.',
        'Change the id to somebody else’s and see what comes back.',
        'If it worked, you have just found the flaw that has leaked more data than any other.'
      ]
    }
  },

  {
    id: 'cloud-security',
    name: 'Cloud Security',
    category: 'Security',
    tagline: 'Where a single wrong setting exposes everything.',
    what:
      'Cloud platforms make it trivial to build something, and equally trivial to leave ' +
      'it open to the internet. Most cloud breaches are not clever attacks; they are a ' +
      'permission set too broadly, a storage bucket left public, a key committed to a ' +
      'repository. Cloud security is the work of making those mistakes hard to make and ' +
      'quick to notice.',
    day: [
      'Auditing permissions that have grown more generous than anyone intended',
      'Finding resources exposed to the internet that should not be',
      'Building policy that prevents the mistake rather than reporting it',
      'Working out who has access to what, which is harder than it sounds'
    ],
    roles: ['Cloud Security Engineer', 'Cloud Security Architect', 'DevSecOps Engineer'],
    skills: [
      'One cloud platform in depth, especially its identity model',
      'Least privilege, in practice rather than as a slogan',
      'Infrastructure as code, so policy can be enforced',
      'Logging and detection in a cloud environment',
      'Key and secret management'
    ],
    tools: ['Cloud-native security tooling', 'Terraform', 'Policy-as-code frameworks', 'CloudTrail or equivalent'],
    languages: ['Python', 'HCL', 'YAML', 'Bash'],
    overlaps: ['cloud', 'security-engineering', 'devops', 'cybersecurity'],
    misconceptions: [
      {
        myth: 'The cloud provider handles security.',
        truth:
          'They secure the platform. What you put on it, and who can reach it, is entirely yours. That split is the source of most incidents.'
      },
      {
        myth: 'It is a separate world from ordinary security.',
        truth:
          'The principles are the same. The controls, the blast radius and the speed at which a mistake propagates are not.'
      }
    ],
    directions: ['Security architecture', 'Platform engineering with a security remit', 'Detection engineering'],
    starters: [
      {
        title: 'Lock down something you deployed',
        body: 'Take any cloud resource you own and reduce its permissions until it only just still works. Note what breaks on the way.'
      },
      {
        title: 'Scan your own account',
        body: 'Run a free posture tool against a personal cloud account. It will find things.'
      }
    ],
    taste: {
      title: 'Ask what a key can do',
      body: 'The question behind most cloud incidents.',
      steps: [
        'Think of any API key or token you currently have somewhere.',
        'Write down exactly what someone could do with it if they had it.',
        'Ask whether it needs to be able to do all of that.'
      ]
    }
  },

  {
    id: 'soc',
    name: 'Security Operations',
    category: 'Security',
    tagline: 'Watching, deciding, and being the one who is awake.',
    what:
      'A security operations centre is where alerts arrive and somebody decides whether ' +
      'each one matters. Most do not. The skill is triage under volume: recognising the ' +
      'shape of something real among hundreds of things that merely look unusual, and ' +
      'knowing what to do in the first ten minutes when one turns out to be real.',
    day: [
      'Working an alert queue and deciding what is worth escalating',
      'Investigating: what happened, when, and what else it touched',
      'Tuning the detections that keep crying wolf',
      'Handing over cleanly to whoever has the next shift'
    ],
    roles: ['SOC Analyst', 'Incident Responder', 'Detection Engineer', 'Threat Hunter'],
    skills: [
      'Reading logs fluently across systems',
      'Knowing normal well enough to spot abnormal',
      'Incident process — containment before curiosity',
      'Writing up what happened while it is still fresh',
      'Staying methodical when it is genuinely bad'
    ],
    tools: ['A SIEM', 'EDR tooling', 'Threat intelligence feeds', 'Ticketing'],
    languages: ['Python', 'SQL', 'KQL or SPL', 'Bash'],
    overlaps: ['cybersecurity', 'networking', 'system-administration', 'penetration-testing'],
    misconceptions: [
      {
        myth: 'It is a dead-end first job.',
        truth:
          'It is one of the fastest ways to see how attacks actually work at volume. Many strong security engineers came through it.'
      },
      {
        myth: 'It is constant excitement.',
        truth:
          'It is long stretches of routine, punctuated. The routine is where the skill is built.'
      }
    ],
    directions: ['Detection engineering', 'Incident response and forensics', 'Threat hunting or intelligence'],
    starters: [
      {
        title: 'Collect your own logs',
        body: 'Point one machine’s logs somewhere you can search them. Then look at what a normal day looks like.'
      },
      {
        title: 'Work a public dataset',
        body: 'There are published attack datasets designed for practice. Find the intrusion in one.'
      }
    ],
    taste: {
      title: 'Read your own sign-in history',
      body: 'Triage, on a dataset of one.',
      steps: [
        'Open the security or login history on an account you own.',
        'Look at every entry: device, place, time. Can you account for each?',
        'Decide what you would need to see before you would call one suspicious.'
      ]
    }
  },

  {
    id: 'penetration-testing',
    name: 'Penetration Testing',
    category: 'Security',
    tagline: 'Being paid, in writing, to break in.',
    what:
      'Penetration testers attack systems on purpose, with permission, and write down ' +
      'how they got in. The permission is the whole difference, and it is a legal one — ' +
      'scope is agreed in advance and staying inside it is the profession. The romantic ' +
      'part is real but small; the job is mostly methodical enumeration and then a very ' +
      'clear report.',
    day: [
      'Enumerating a target patiently — most of the work is here',
      'Chaining several small weaknesses into one real problem',
      'Writing the report, which is the actual deliverable',
      'Explaining findings to people who have to fix them'
    ],
    roles: ['Penetration Tester', 'Red Team Operator', 'Security Consultant', 'Bug Bounty Hunter'],
    skills: [
      'Networking and operating systems, deeply',
      'Web application flaws and how to find them by hand',
      'Scripting, because the tooling never quite fits',
      'Methodology — the discipline of not skipping steps',
      'Report writing, seriously; it is what clients pay for'
    ],
    tools: ['Burp Suite', 'Nmap', 'Metasploit', 'A home lab', 'Your own notes'],
    languages: ['Python', 'Bash', 'PowerShell', 'JavaScript'],
    overlaps: ['cybersecurity', 'application-security', 'networking', 'soc'],
    misconceptions: [
      {
        myth: 'It is the most exciting job in security.',
        truth:
          'The good moments are excellent. Around them is enumeration, note-taking and a long report with a deadline.'
      },
      {
        myth: 'You can practise on whatever you like.',
        truth:
          'Testing systems you do not own or have written permission for is a crime in most countries. Labs and bounty programmes exist precisely so you do not have to.'
      }
    ],
    directions: ['Red teaming, which is longer and quieter', 'Application security', 'Independent consulting or research'],
    starters: [
      {
        title: 'Use a legal playground',
        body: 'HackTheBox, TryHackMe, or a vulnerable VM on your own machine. Built for this, and nobody gets arrested.'
      },
      {
        title: 'Read other people’s reports',
        body: 'Public bug bounty write-ups show the reasoning, which is the part that is hard to teach.'
      }
    ],
    taste: {
      title: 'Enumerate something you own',
      body: 'The unglamorous first hour of every engagement.',
      steps: [
        'On your own network, scan one machine you control for open ports.',
        'For each one, find out what is listening and what version it is.',
        'Look up whether that version has known issues. That is the whole method, in miniature.'
      ]
    }
  }
];
