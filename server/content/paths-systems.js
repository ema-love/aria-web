'use strict';

/**
 * Aria — learning paths: systems
 *
 * Backend, networks and security. Three fields that overlap heavily in
 * practice and are usually taught as if they did not.
 */

module.exports = [
  /* ================================================================== *
   * Backend Foundations
   * ================================================================== */
  {
    id: 'backend-foundations',
    name: 'Backend Foundations',
    kind: 'Field',
    challenges: [
      'explain',
      'architecture',
      'fix-bug',
      'write-function',
      'debug',
      'investigate',
      'mini-project'
    ],
    because: 'Everything with a login and a database behind it is built on this',
    tagline: 'The part of an application that remembers things.',
    about:
      'Backend work is the part nobody sees and everybody notices when it is ' +
      'wrong. This path is about the decisions rather than a framework: what a ' +
      'server is doing, how to design something other programs can use, where ' +
      'data lives, and how you know who is asking.',
    outcome:
      'You can design and reason about a small web service — its endpoints, its ' +
      'data, its failure modes and how it decides who somebody is.',
    suits: [
      'You can build a page and want to know what it is talking to',
      'You are drawn to logic and data more than to interface work',
      'You have used an API and want to build one'
    ],
    fields: ['backend', 'full-stack', 'software-engineering', 'cloud', 'devops'],
    interests: ['backend', 'full-stack', 'software-engineering', 'cloud'],
    goals: ['build-projects', 'improve-skills', 'explore-career'],
    prerequisites: ['how-the-web-works'],
    modules: [
      {
        id: 'what-a-server-is',
        name: 'What a server actually is',
        depth: 'ground',
        summary: 'A program in a loop, and what it does with each request.',
        skippableIf: 'you have already written a route handler in any framework',
        topics: [
          {
            id: 'the-loop',
            name: 'A program waiting to be asked',
            idea:
              'A web server is a program that starts up, listens on a port, and then ' +
              'sits in a loop handling requests until somebody stops it. It has no ' +
              'memory of you between requests unless it deliberately keeps one. Every ' +
              'confusing thing about sessions, cookies and state follows from that ' +
              'sentence.',
            check:
              'If HTTP is stateless, how does a site know you are still signed in on ' +
              'your second page?',
            keywords: ['server', 'port', 'listen', 'stateless', 'process']
          },
          {
            id: 'routing',
            name: 'Routing',
            idea:
              'A route matches a method and a path to a piece of code: GET /orders ' +
              'lists them, POST /orders creates one, GET /orders/42 fetches one. That ' +
              'mapping is the public shape of your service, and it is much harder to ' +
              'change later than it is to get roughly right now.',
            check:
              'Design the four routes you would need for a to-do list, using methods ' +
              'rather than verbs in the path.',
            keywords: ['route', 'endpoint', 'path', 'method', 'handler']
          },
          {
            id: 'request-response-cycle',
            name: 'What a handler owes the caller',
            idea:
              'Every handler ends in exactly one response, with a status that is ' +
              'honest about what happened. Returning 200 with an error message inside ' +
              'is a small lie that costs somebody an afternoon later. Validate the ' +
              'input, do the work, answer with the right code — and answer once.',
            check:
              'Somebody asks for a record that does not exist. Which status, and what ' +
              'is in the body?',
            keywords: ['response', 'status', 'validation', 'handler', 'json']
          }
        ]
      },
      {
        id: 'designing-an-api',
        name: 'Designing an API',
        depth: 'core',
        summary: 'The contract other people have to live with.',
        topics: [
          {
            id: 'resources',
            name: 'Nouns, not verbs',
            idea:
              'An API is easier to learn when the paths name things and the methods ' +
              'name actions: /invoices/12/lines rather than /getInvoiceLines. The ' +
              'discipline is not decoration — it means a reader who knows one ' +
              'endpoint can guess the rest, which is the whole point of a convention.',
            check:
              'Rewrite /createUser, /deleteUserById and /getAllUsers as resource ' +
              'routes.',
            keywords: ['rest', 'resource', 'design', 'convention', 'url']
          },
          {
            id: 'errors',
            name: 'Failing usefully',
            idea:
              'Your errors are part of your API. A caller needs to know whether to ' +
              'fix the request, retry it, or give up — that is roughly what 4xx, 429 ' +
              'and 5xx are saying. Include a message a developer can act on, and ' +
              'never include a stack trace: it tells an attacker about your ' +
              'internals and tells a caller nothing.',
            check:
              'What should a validation failure return, and what should it contain ' +
              'that a generic 400 does not?',
            keywords: ['error', 'status', '400', '500', 'message', 'validation']
          },
          {
            id: 'versioning',
            name: 'Changing something people depend on',
            idea:
              'Once something else calls your API, you cannot quietly change it. ' +
              'Adding a field is usually safe; removing one, renaming one or changing ' +
              'a type is not. The options are versioning, a deprecation period, or ' +
              'breaking somebody — and the third happens most often by accident.',
            check:
              'You need to rename a field. Describe a change that never breaks an ' +
              'existing caller.',
            keywords: ['versioning', 'breaking change', 'deprecation', 'contract']
          }
        ]
      },
      {
        id: 'storing-things',
        name: 'Storing things',
        depth: 'core',
        summary: 'Databases, schemas, and the questions you will ask later.',
        topics: [
          {
            id: 'why-a-database',
            name: 'Why not just files',
            idea:
              'A database gives you three things files do not: querying without ' +
              'reading everything, guarantees when two things happen at once, and ' +
              'rules the data cannot violate. You can build without one until roughly ' +
              'the moment two people use your app simultaneously.',
            check:
              'Two requests read a balance of 100 and both subtract 30. What does a ' +
              'database do about that which a file does not?',
            keywords: ['database', 'transaction', 'concurrency', 'query', 'storage']
          },
          {
            id: 'schema',
            name: 'Designing a schema',
            idea:
              'A schema is a set of promises about your data: this column is a date, ' +
              'this one cannot be empty, this row must point at a real user. Put those ' +
              'promises in the database rather than in the code that happens to write ' +
              'to it, because the database is the only thing every writer has to go ' +
              'through.',
            check:
              'Why is a NOT NULL constraint more reliable than a check in your ' +
              'application code?',
            keywords: ['schema', 'table', 'column', 'constraint', 'foreign key']
          },
          {
            id: 'relationships',
            name: 'Relationships and joins',
            idea:
              'Data is stored split apart — users here, orders there — and put back ' +
              'together on the way out with a join. Getting that split right is most ' +
              'of database design. The classic mistake is duplicating a value into two ' +
              'tables for convenience and then having to keep both correct forever.',
            check:
              'Where should a customer’s email live if orders also display it, and ' +
              'what breaks if you copy it into the order?',
            keywords: ['join', 'relation', 'normalisation', 'index', 'query']
          }
        ]
      },
      {
        id: 'who-is-asking',
        name: 'Who is asking',
        depth: 'deeper',
        summary: 'Identity, permission, and the mistakes that make the news.',
        topics: [
          {
            id: 'authn-vs-authz',
            name: 'Authentication is not authorisation',
            idea:
              'Authentication answers who you are. Authorisation answers what you are ' +
              'allowed to do. They are separate, and conflating them is how an app ' +
              'ends up letting a signed-in stranger read your invoice — the check for ' +
              '"are you logged in" passed, and nobody wrote the check for "is this ' +
              'yours".',
            check:
              'A signed-in user requests /orders/91, which belongs to someone else. ' +
              'Which check catches that, and where does it belong?',
            keywords: ['authentication', 'authorisation', 'permission', 'ownership']
          },
          {
            id: 'passwords-and-sessions',
            name: 'Passwords and sessions',
            idea:
              'Never store a password. Store a slow, salted hash of it, so a stolen ' +
              'database is not a stolen list of logins. A session is what you get ' +
              'afterwards: a random identifier in a cookie that the server can look ' +
              'up. The cookie should be HttpOnly, so scripts cannot read it, and ' +
              'Secure in production.',
            check:
              'Why is a fast hash like SHA-256 the wrong tool for passwords when it ' +
              'is the right tool elsewhere?',
            keywords: ['password', 'hash', 'bcrypt', 'session', 'cookie', 'salt']
          },
          {
            id: 'never-trust-the-client',
            name: 'Never trust the client',
            idea:
              'Anything the browser sends can be edited: form fields, hidden inputs, ' +
              'headers, the request body, an id in a URL. Client-side validation is a ' +
              'courtesy to honest users. The server has to check everything again, ' +
              'and has to work out who you are from something you could not have ' +
              'forged rather than from something you sent.',
            check:
              'Your form sends a user_id along with the update. What is wrong with ' +
              'that, and what should the server use instead?',
            keywords: ['validation', 'trust', 'input', 'security', 'server-side']
          }
        ]
      }
    ]
  },

  /* ================================================================== *
   * Networking Basics
   * ================================================================== */
  {
    id: 'networking-basics',
    name: 'Networking Basics',
    kind: 'Field',
    // Diagnosis rather than code: this is a field you practise by working out
    // which hop is lying to you.
    challenges: ['explain', 'predict', 'investigate', 'debug', 'architecture', 'match'],
    because: 'It is the layer under almost everything else, and the one people skip',
    tagline: 'How two machines that have never met exchange anything at all.',
    about:
      'Networking is the layer under almost everything else, and the one people ' +
      'skip. It pays for itself the first time something is slow and you can say ' +
      'which hop is slow rather than shrugging at it.',
    outcome:
      'You can explain how a packet gets from one machine to another, and ' +
      'diagnose where a connection is failing rather than guessing.',
    suits: [
      'You are heading towards cloud, DevOps, SRE or security',
      'You want to stop treating "the network" as a black box',
      'Something is slow and you would like to know which part'
    ],
    fields: ['networking', 'cloud', 'devops', 'sre', 'system-administration', 'cybersecurity'],
    interests: ['networking', 'cloud', 'devops', 'sre', 'cybersecurity'],
    goals: ['explore-career', 'improve-skills', 'prepare-certs'],
    modules: [
      {
        id: 'finding-each-other',
        name: 'How machines find each other',
        depth: 'ground',
        summary: 'Addresses, ports, and what a connection is.',
        skippableIf: 'IP addresses and ports are already familiar ground',
        topics: [
          {
            id: 'ip-addresses',
            name: 'Addresses',
            idea:
              'Every machine on a network has an IP address, and most of them are ' +
              'private — your laptop’s 192.168.x.x is meaningful only inside your ' +
              'house. Your router translates between that and the single public ' +
              'address your provider gave you, which is why devices can reach out but ' +
              'nothing outside can reach in uninvited.',
            check:
              'Why can two houses both have a device at 192.168.1.5 without a ' +
              'collision?',
            keywords: ['ip', 'address', 'nat', 'private', 'subnet', 'ipv6']
          },
          {
            id: 'ports',
            name: 'Ports',
            idea:
              'An address gets you to the machine; a port gets you to the program. ' +
              '80 and 443 are web traffic by convention, 22 is SSH, 5432 is Postgres. ' +
              'Only one program can listen on a port at a time, which is the entire ' +
              'explanation for "address already in use".',
            check:
              'Your server says the port is in use but you closed the terminal. What ' +
              'is going on?',
            keywords: ['port', 'listen', 'socket', 'service', 'bind']
          },
          {
            id: 'tcp-vs-udp',
            name: 'Reliable, or fast',
            idea:
              'TCP sets up a connection, numbers everything, and resends what got ' +
              'lost — so what arrives is complete and in order, at the cost of ' +
              'waiting. UDP just sends and does not look back. Video calls prefer UDP ' +
              'because a re-sent frame from two seconds ago is worse than a missing ' +
              'one.',
            check:
              'Would you choose TCP or UDP for a multiplayer game’s position updates, ' +
              'and for its chat?',
            keywords: ['tcp', 'udp', 'packet', 'handshake', 'reliable']
          }
        ]
      },
      {
        id: 'the-layers',
        name: 'The layers',
        depth: 'core',
        summary: 'Why the stack is drawn as layers, and what that buys.',
        topics: [
          {
            id: 'why-layers',
            name: 'Each layer lies to the one above',
            idea:
              'Layering means each level solves one problem and presents a simpler ' +
              'world upward. HTTP believes it has a reliable stream; TCP is ' +
              'maintaining that illusion over IP, which loses packets; IP believes it ' +
              'has a link, which is radio or copper doing its best. The value is that ' +
              'you can change Wi-Fi for Ethernet and nothing above notices.',
            check:
              'Which layer is responsible for a page half-loading and then stalling?',
            keywords: ['osi', 'layer', 'stack', 'abstraction', 'protocol']
          },
          {
            id: 'encapsulation',
            name: 'Packets inside packets',
            idea:
              'Your data is wrapped by each layer on the way down and unwrapped on ' +
              'the way up, like envelopes inside envelopes. When you read a capture ' +
              'in Wireshark, you are looking at those envelopes — and knowing which ' +
              'header belongs to which layer is most of what makes a capture readable.',
            check:
              'In a captured packet, which header tells you the destination machine ' +
              'and which tells you the destination program?',
            keywords: ['packet', 'header', 'encapsulation', 'wireshark', 'frame']
          },
          {
            id: 'tls',
            name: 'What the padlock means',
            idea:
              'TLS gives you two things: the conversation is encrypted, and the other ' +
              'end proved it owns the name you asked for. It says nothing about ' +
              'whether the site is honest — a phishing page can hold a perfectly ' +
              'valid certificate. Certificate errors are usually an expiry, a clock, ' +
              'or a name that does not match.',
            check:
              'A certificate error says the name does not match. What are two ' +
              'innocent causes?',
            keywords: ['tls', 'ssl', 'https', 'certificate', 'encryption']
          }
        ]
      },
      {
        id: 'naming-and-routing',
        name: 'Naming and routing',
        depth: 'core',
        summary: 'How traffic gets across the world without anyone planning the route.',
        topics: [
          {
            id: 'dns-deeper',
            name: 'DNS as a system',
            idea:
              'DNS is a distributed database with caching at every level, and record ' +
              'types for different jobs: A for an address, CNAME for an alias, MX for ' +
              'mail, TXT for proving you own the domain. The TTL on a record is a ' +
              'promise about how long a stale answer may circulate — which is why you ' +
              'lower it before a migration, not during.',
            check:
              'You are moving a site tomorrow. What do you change to DNS today?',
            keywords: ['dns', 'ttl', 'record', 'cname', 'propagation']
          },
          {
            id: 'routing',
            name: 'Routers and hops',
            idea:
              'No machine knows the whole path. Each router knows only which ' +
              'neighbour is a step closer, and traffic is passed along one hop at a ' +
              'time. traceroute makes that visible, and a slow hop in the middle of ' +
              'someone else’s network is a genuinely common answer to "why is this ' +
              'slow" — and one you cannot fix.',
            check:
              'traceroute shows a 200ms jump at hop 7 of 12. What does that tell you, ' +
              'and what does it not?',
            keywords: ['router', 'route', 'hop', 'traceroute', 'gateway', 'bgp']
          },
          {
            id: 'firewalls',
            name: 'What is allowed through',
            idea:
              'A firewall decides which traffic may pass, usually by address, port ' +
              'and direction. The default worth having is deny-everything, then open ' +
              'what you need. Most "the server is down" incidents where the server is ' +
              'plainly running are a rule somewhere in the middle.',
            check:
              'Your service works from the machine itself but not from another. Name ' +
              'three places you would check.',
            keywords: ['firewall', 'rules', 'security group', 'block', 'allow']
          }
        ]
      },
      {
        id: 'diagnosing',
        name: 'When the network is the problem',
        depth: 'deeper',
        summary: 'Narrowing it down instead of guessing.',
        topics: [
          {
            id: 'tools',
            name: 'The tools, in order',
            idea:
              'Work outward. ping says the machine answers. traceroute says where the ' +
              'path goes. dig says what the name resolves to. curl -v says what the ' +
              'service actually replied. Running them in that order turns "the ' +
              'internet is broken" into one specific failing step.',
            check:
              'A colleague says "the API is down". Which of those four do you run ' +
              'first, and what does each possible answer rule out?',
            keywords: ['ping', 'traceroute', 'dig', 'curl', 'netstat', 'debug']
          },
          {
            id: 'latency',
            name: 'Latency, bandwidth, and which one hurts',
            idea:
              'Bandwidth is how much fits down the pipe; latency is how long one ' +
              'round trip takes. Most sluggish applications are latency problems, and ' +
              'more bandwidth does nothing for them. A page making forty sequential ' +
              'requests over a 100ms link is four seconds slow before it has computed ' +
              'anything.',
            check:
              'Why does a video stream tolerate 300ms of latency when a database query ' +
              'loop does not?',
            keywords: ['latency', 'bandwidth', 'round trip', 'performance', 'throughput']
          }
        ]
      }
    ]
  },

  /* ================================================================== *
   * Intro to Cybersecurity
   * ================================================================== */
  {
    id: 'intro-to-cybersecurity',
    name: 'Intro to Cybersecurity',
    kind: 'Field',
    challenges: [
      'explain',
      'investigate',
      'debug',
      'architecture',
      'match',
      'fix-bug',
      'mini-project'
    ],
    because: 'Worth knowing how things get broken into even if you never do it for a living',
    tagline: 'How systems actually get broken into, and what stops it.',
    about:
      'Security is far less about hooded figures than the films suggest and far ' +
      'more about ordinary mistakes at scale. This path covers the way real ' +
      'attacks work, the defences that matter, and the professional and legal ' +
      'lines around doing any of it — which are not optional.',
    outcome:
      'You can reason about how a system might be attacked, name the common ' +
      'classes of vulnerability and how each is prevented, and know where the ' +
      'legal boundaries sit.',
    suits: [
      'The security side of technology is what caught your attention',
      'You build things and would like them not to be broken into',
      'You are considering security as a career and want the real version'
    ],
    fields: [
      'cybersecurity',
      'security-engineering',
      'application-security',
      'soc',
      'penetration-testing',
      'cloud-security'
    ],
    interests: ['cybersecurity'],
    goals: ['explore-career', 'improve-skills', 'prepare-certs'],
    modules: [
      {
        id: 'thinking-about-security',
        name: 'Thinking about security',
        depth: 'ground',
        summary: 'The posture, before any technique.',
        skippableIf: 'threat modelling and CIA are already familiar',
        topics: [
          {
            id: 'threat-modelling',
            name: 'What are you protecting, and from whom',
            idea:
              'Security is not a level you reach, it is a set of trade-offs against ' +
              'a particular threat. A student project and a hospital have different ' +
              'answers. Threat modelling is four honest questions: what is valuable ' +
              'here, who would want it, how might they get it, and what would it cost ' +
              'to stop them.',
            check:
              'Threat-model your own laptop. What is genuinely valuable on it, and to ' +
              'whom?',
            keywords: ['threat model', 'risk', 'attack surface', 'asset', 'adversary']
          },
          {
            id: 'cia',
            name: 'Confidentiality, integrity, availability',
            idea:
              'Three properties, and attacks usually target one. Confidentiality is ' +
              'nobody seeing what they should not; integrity is nobody changing it; ' +
              'availability is it still being there when you need it. Naming which one ' +
              'an incident hit sharpens the whole conversation — ransomware, for ' +
              'instance, hits all three.',
            check:
              'A defaced homepage: which of the three was breached, and which were ' +
              'probably not?',
            keywords: ['cia', 'confidentiality', 'integrity', 'availability']
          },
          {
            id: 'humans',
            name: 'The person is the way in',
            idea:
              'Most breaches do not start with a clever exploit. They start with ' +
              'somebody being convinced to type a password into the wrong page, or ' +
              'reusing one that leaked elsewhere. Phishing works because it exploits ' +
              'ordinary trust under time pressure, not because the victims are ' +
              'careless.',
            check:
              'What makes a phishing email convincing? Name three specifics beyond ' +
              '"it looks official".',
            keywords: ['phishing', 'social engineering', 'password', 'mfa', 'human']
          }
        ]
      },
      {
        id: 'common-attacks',
        name: 'The attacks you will actually meet',
        depth: 'core',
        summary: 'A handful of classes that account for most of it.',
        topics: [
          {
            id: 'injection',
            name: 'Injection',
            idea:
              'Injection happens when data gets treated as instructions. SQL ' +
              'injection is the famous case: a name field containing a quote and a ' +
              'fragment of SQL becomes part of the query. The fix is not filtering ' +
              'bad words — it is never building the command out of the data in the ' +
              'first place. Parameterised queries keep the two apart by construction.',
            check:
              'Why does escaping quotes fail as a defence where parameterised queries ' +
              'succeed?',
            keywords: ['sql injection', 'injection', 'parameterised', 'sanitise']
          },
          {
            id: 'xss',
            name: 'Cross-site scripting',
            idea:
              'If a site puts user-supplied text into a page without escaping it, ' +
              'that text can be script, and it runs with all the trust of the site — ' +
              'including access to the session. The defence is to treat text as text: ' +
              'set it as content rather than as markup, and never build HTML by ' +
              'joining strings.',
            check:
              'Why is inserting a comment with textContent safe where innerHTML is ' +
              'not?',
            keywords: ['xss', 'script', 'escape', 'innerhtml', 'sanitise', 'csp']
          },
          {
            id: 'broken-access-control',
            name: 'Broken access control',
            idea:
              'The most common serious flaw in web applications is also the dullest: ' +
              'the app checks that you are signed in and forgets to check that the ' +
              'thing you asked for is yours. Changing 91 to 92 in a URL should not ' +
              'work, and depressingly often does.',
            check:
              'Where does the ownership check belong, and why is hiding the link not ' +
              'a defence?',
            keywords: ['access control', 'idor', 'authorisation', 'ownership']
          },
          {
            id: 'secrets',
            name: 'Secrets in the open',
            idea:
              'API keys committed to Git, credentials in a frontend bundle, an ' +
              'exposed .env — this is a large share of real incidents, and automated ' +
              'scanners find them within minutes of a push. Anything a browser can ' +
              'download is public, whatever it is called.',
            check:
              'A key was committed and then removed in the next commit. Is it safe?',
            keywords: ['secrets', 'api key', 'credentials', 'env', 'leak']
          }
        ]
      },
      {
        id: 'defending',
        name: 'Defending things',
        depth: 'core',
        summary: 'What actually reduces risk, in rough order of value.',
        topics: [
          {
            id: 'least-privilege',
            name: 'Least privilege',
            idea:
              'Give every account, service and key the smallest set of permissions ' +
              'that lets it do its job. It does not prevent a breach; it decides how ' +
              'far one gets. Most catastrophic incidents are an ordinary compromise ' +
              'of something that had far more access than it needed.',
            check:
              'A reporting script needs to read the orders table. What should its ' +
              'database account be allowed to do?',
            keywords: ['least privilege', 'permission', 'role', 'blast radius']
          },
          {
            id: 'defence-in-depth',
            name: 'Layers, because one will fail',
            idea:
              'Assume any single control fails, and ask what happens next. Input ' +
              'validation and parameterised queries and a limited database account ' +
              'and logging. That is not redundancy for its own sake — it is the ' +
              'difference between an incident and a breach.',
            check:
              'Name three independent things that would each have blocked a SQL ' +
              'injection.',
            keywords: ['defence in depth', 'layers', 'controls', 'redundancy']
          },
          {
            id: 'patching-and-monitoring',
            name: 'Updates and noticing',
            idea:
              'Two unglamorous practices do more than most: keeping dependencies ' +
              'current, and logging enough to know when something happened. The ' +
              'average breach is discovered long after it started, usually by someone ' +
              'outside. Logs you never read are still the difference between ' +
              'reconstructing an incident and guessing at it.',
            check:
              'What would you need in your logs to answer "which accounts did they ' +
              'reach"?',
            keywords: ['patching', 'dependencies', 'logging', 'monitoring', 'detection']
          }
        ]
      },
      {
        id: 'the-work',
        name: 'The work, and the line',
        depth: 'core',
        summary: 'What security people actually do, and what is not yours to test.',
        topics: [
          {
            id: 'the-roles',
            name: 'The jobs behind the word',
            idea:
              '"Cybersecurity" is a dozen distinct jobs. A SOC analyst investigates ' +
              'alerts on a rota. A penetration tester is hired to break in and write ' +
              'it up. An application security engineer works alongside developers. ' +
              'Governance and compliance work is largely writing and auditing. They ' +
              'call for very different temperaments.',
            check:
              'Which of those would suit someone who likes deep focus on one problem, ' +
              'and which someone who likes constant variety?',
            keywords: ['soc', 'pentest', 'appsec', 'blue team', 'red team', 'career']
          },
          {
            id: 'authorisation-to-test',
            name: 'Permission is the whole difference',
            idea:
              'The techniques are the same; the authorisation is what separates a ' +
              'professional from a criminal offence. Testing systems you do not own ' +
              'and have not been given written permission to test is illegal in most ' +
              'countries, including scanning. Practise on deliberately vulnerable ' +
              'targets built for it, or on machines you own.',
            check:
              'You notice a flaw on a site you use. What is the responsible next step, ' +
              'and what must you not do?',
            keywords: ['legal', 'authorisation', 'ethics', 'disclosure', 'scope']
          },
          {
            id: 'practising-safely',
            name: 'Where to practise',
            idea:
              'There is a whole ecosystem built for legal practice: intentionally ' +
              'vulnerable applications you run locally, CTF competitions, and hosted ' +
              'labs designed to be attacked. They are also how most people in the ' +
              'field learned, so this is the normal route rather than a training-wheels ' +
              'version of one.',
            check:
              'Set up one deliberately vulnerable application locally and find one ' +
              'flaw in it. Which class from earlier was it?',
            keywords: ['ctf', 'lab', 'practice', 'vulnerable', 'training']
          }
        ]
      }
    ]
  }
];
