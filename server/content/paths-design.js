'use strict';

/**
 * Aria — learning paths: design
 *
 * The one path here is deliberately not about a tool. People arrive at UI/UX
 * expecting to be taught Figma and leave surprised that the job is research,
 * structure and argument, with the drawing at the end.
 */

module.exports = [
  {
    id: 'ui-ux-fundamentals',
    name: 'UI/UX Fundamentals',
    kind: 'Field',
    // Judgement and critique. "Predict the output" means nothing here.
    challenges: ['explain', 'architecture', 'investigate', 'match', 'mini-project'],
    because: 'It is the half of building things that engineers most often skip',
    tagline: 'Designing something that works before designing something that looks good.',
    about:
      'Two different jobs share this name. UX is deciding what should exist and ' +
      'in what order; UI is what it looks and feels like to use. Both are ' +
      'craft, both are learnable, and neither is really about knowing a tool. ' +
      'This path takes the decisions in the order a real project takes them.',
    outcome:
      'You can take a vague request, work out what the person actually needs, ' +
      'structure it, design an interface for it, and defend the decisions with ' +
      'something better than taste.',
    suits: [
      'You care how things feel to use and want to know why some feel wrong',
      'You build interfaces and want to stop guessing at layout',
      'You are weighing design against engineering as a direction'
    ],
    fields: ['ui-ux', 'product-design', 'frontend', 'product-management'],
    interests: ['ui-ux', 'product-design', 'frontend'],
    goals: ['explore-career', 'build-portfolio', 'improve-skills'],
    modules: [
      {
        id: 'what-the-work-is',
        name: 'What the work actually is',
        depth: 'ground',
        summary: 'Before the tools, what a designer is being paid to decide.',
        skippableIf: 'you already work with designers and know the shape of the job',
        topics: [
          {
            id: 'ux-vs-ui',
            name: 'UX and UI are different jobs',
            idea:
              'UX is the decisions: what this product does, what happens in what ' +
              'order, what to leave out. UI is the surface those decisions live on: ' +
              'type, colour, spacing, states, motion. A beautiful interface over a ' +
              'confused flow is the most common failure in the industry, and it is a ' +
              'UX failure wearing good clothes.',
            check:
              'A checkout is attractive and people still abandon it. Which of the two ' +
              'would you investigate first, and how?',
            keywords: ['ux', 'ui', 'design', 'flow', 'interface']
          },
          {
            id: 'design-is-argument',
            name: 'A decision you can defend',
            idea:
              'The difference between a designer and someone with taste is that the ' +
              'designer can say why. "It feels cleaner" is not a reason; "the ' +
              'secondary action was competing with the primary one and people were ' +
              'picking it by mistake" is. Learning to state the reason is also how ' +
              'you find out when you do not have one.',
            check:
              'Take a screen you use daily and write one sentence defending a single ' +
              'decision on it. Then argue the other side.',
            keywords: ['rationale', 'critique', 'argument', 'decision', 'feedback']
          },
          {
            id: 'constraints',
            name: 'Constraints are the brief',
            idea:
              'Real design happens inside constraints: an existing codebase, a brand, ' +
              'accessibility requirements, a deadline, a data model that will not ' +
              'change this quarter. Treating those as obstacles produces designs that ' +
              'never ship. Treating them as the shape of the problem is the job.',
            check:
              'Name a constraint on something you have built, and one design decision ' +
              'it should have driven.',
            keywords: ['constraint', 'brief', 'scope', 'requirements', 'trade-off']
          }
        ]
      },
      {
        id: 'the-person',
        name: 'Understanding the person',
        depth: 'core',
        summary: 'Research that is proportionate, and what it protects you from.',
        topics: [
          {
            id: 'research',
            name: 'Asking without leading',
            idea:
              'People are unreliable about what they would do and reliable about what ' +
              'they did. So ask about the last time rather than the general case, and ' +
              'never ask whether they like something — they will say yes to be kind. ' +
              'Five conversations will teach you more than a hundred-response survey ' +
              'you wrote the answers into.',
            check:
              'Rewrite "Would you use a dark mode?" into a question that produces ' +
              'trustworthy evidence.',
            keywords: ['research', 'interview', 'survey', 'bias', 'evidence']
          },
          {
            id: 'jobs-to-be-done',
            name: 'What they are actually trying to do',
            idea:
              'Nobody wants a calendar; they want to not miss the thing. Framing a ' +
              'problem as the job somebody is hiring your product for keeps you from ' +
              'designing a slightly better version of what already exists — and it ' +
              'often reveals that the real competitor is a paper note.',
            check:
              'What job is a to-do app being hired for, and what else is competing ' +
              'for it?',
            keywords: ['jobs to be done', 'need', 'problem', 'user', 'goal']
          },
          {
            id: 'accessibility',
            name: 'Accessibility is not a feature',
            idea:
              'Contrast, focus states, keyboard navigation, real labels, text that ' +
              'reflows. These are not an accommodation added at the end for a ' +
              'minority — they are what makes an interface work on a bright train ' +
              'platform, one-handed, tired. Designing for the edge case improves the ' +
              'middle almost every time.',
            check:
              'Navigate a site you built using only the keyboard. Where did you get ' +
              'stuck or lose track of where you were?',
            keywords: ['accessibility', 'contrast', 'keyboard', 'wcag', 'focus']
          }
        ]
      },
      {
        id: 'structure',
        name: 'Structure before surface',
        depth: 'core',
        summary: 'Hierarchy, flow and layout — the parts that survive a redesign.',
        topics: [
          {
            id: 'hierarchy',
            name: 'Visual hierarchy',
            idea:
              'Every screen answers, within a second, "what is this and what do I do ' +
              'next". Size, weight, contrast and position decide that answer whether ' +
              'you planned it or not. If everything is emphasised, nothing is — the ' +
              'usual fix is not adding emphasis to the important thing but removing ' +
              'it from everything else.',
            check:
              'Squint at a screen you made until it blurs. What is still legible, and ' +
              'is it what you meant?',
            keywords: ['hierarchy', 'emphasis', 'contrast', 'weight', 'attention']
          },
          {
            id: 'spacing',
            name: 'Space is a grouping tool',
            idea:
              'Things near each other read as related, whatever the borders say. Most ' +
              'interfaces that look messy are not badly styled; they have ' +
              'inconsistent spacing, so the eye cannot work out what belongs to what. ' +
              'A small scale of spacing values used consistently fixes more than any ' +
              'amount of colour.',
            check:
              'Find a cluttered interface and identify one place where the space ' +
              'inside a group is larger than the space around it.',
            keywords: ['spacing', 'proximity', 'rhythm', 'grid', 'whitespace']
          },
          {
            id: 'flows',
            name: 'Flows and dead ends',
            idea:
              'Design the path, not the page. Where did they come from, what happens ' +
              'if it fails, what do they see when there is nothing yet, and how do ' +
              'they get out. Empty states, error states and loading states are where ' +
              'most products feel unfinished, precisely because they are designed ' +
              'last if at all.',
            check:
              'For one screen you have built, sketch the empty, loading, error and ' +
              'success states. Which were missing?',
            keywords: ['flow', 'empty state', 'error state', 'loading', 'journey']
          }
        ]
      },
      {
        id: 'making-it-real',
        name: 'Making it real',
        depth: 'core',
        summary: 'Systems, prototypes, and handing work to the people who build it.',
        topics: [
          {
            id: 'design-systems',
            name: 'Deciding once',
            idea:
              'A design system is a set of decisions made once — type scale, spacing ' +
              'scale, colour roles, component behaviour — so that every screen does ' +
              'not re-litigate them. It is less about a component library than about ' +
              'consistency being cheap instead of a matter of vigilance.',
            check:
              'How many distinct font sizes are on a page you made? How many are ' +
              'actually doing different jobs?',
            keywords: ['design system', 'tokens', 'components', 'consistency', 'scale']
          },
          {
            id: 'prototyping',
            name: 'Testing it before it is built',
            idea:
              'A prototype exists to answer a question, and knowing which question ' +
              'tells you how rough it can be. Paper is enough to test whether people ' +
              'understand a flow. Clickable is needed to test whether they can ' +
              'complete it. Polishing beyond the question is wasted, and makes ' +
              'testers reluctant to criticise it.',
            check:
              'What is the roughest artefact that would answer "do people understand ' +
              'what this button does"?',
            keywords: ['prototype', 'wireframe', 'testing', 'fidelity', 'iteration']
          },
          {
            id: 'handoff',
            name: 'Working with engineers',
            idea:
              'A design is a proposal, not a specification, until the two sides have ' +
              'talked. Engineers will ask what happens with forty characters in that ' +
              'field, on a narrow screen, while the data is loading — and those ' +
              'questions improve the design. The best handoff is early conversation ' +
              'rather than a beautiful file thrown over a wall.',
            check:
              'List three questions an engineer would ask about your last design that ' +
              'you had not answered.',
            keywords: ['handoff', 'engineering', 'collaboration', 'edge case', 'spec']
          }
        ]
      }
    ]
  }
];
