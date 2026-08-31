'use strict';

/** Data and intelligence — four jobs regularly confused for one another. */

module.exports = [
  {
    id: 'data-analytics',
    name: 'Data Analytics',
    category: 'Data & Intelligence',
    tagline: 'Answering the question behind the question that was asked.',
    what:
      'Somebody asks why sales dropped in March. The honest answer usually involves ' +
      'noticing that the question is wrong — March had a bank holiday, or the tracking ' +
      'changed, or two things are being counted as one. Analytics is that: getting to a ' +
      'number you would defend, and then explaining it to someone who will make a ' +
      'decision on it.',
    day: [
      'Writing SQL — a great deal of SQL',
      'Cleaning data that arrived in a state nobody warned you about',
      'Building a dashboard, then explaining why the number moved',
      'Telling a stakeholder their question needs rephrasing'
    ],
    roles: ['Data Analyst', 'Business Intelligence Analyst', 'Product Analyst', 'Analytics Engineer'],
    skills: [
      'SQL, fluently — this is the core',
      'Spreadsheets, still, and without embarrassment',
      'Enough statistics to avoid fooling yourself',
      'Visualisation that does not mislead',
      'Asking what decision the answer will inform'
    ],
    tools: ['SQL', 'Tableau, Looker or Power BI', 'dbt', 'Excel or Sheets', 'Python or R'],
    languages: ['SQL', 'Python', 'R'],
    overlaps: ['data-science', 'data-engineering', 'product-management', 'backend'],
    misconceptions: [
      {
        myth: 'It is data science without the maths.',
        truth:
          'It is a different job. Analytics answers what happened and why, for a decision this week. Science is more often about prediction and method.'
      },
      {
        myth: 'The hard part is the analysis.',
        truth:
          'The hard parts are getting trustworthy data and communicating the result. The analysis in between is frequently the easiest hour.'
      }
    ],
    directions: ['Analytics engineering, where you build the data models', 'Data science', 'Product, since you already know what the numbers mean'],
    starters: [
      {
        title: 'Analyse something you care about',
        body: 'Your own spending, your listening history, a public dataset about something you follow. Curiosity carries you through the cleaning.'
      },
      {
        title: 'Answer a question with SQL',
        body: 'Load any dataset into SQLite and answer three questions about it. Then check whether your answers are actually right.'
      }
    ],
    taste: {
      title: 'Interrogate a number you have been given',
      body: 'The reflex the whole job runs on.',
      steps: [
        'Find any statistic quoted in an article this week.',
        'Work out what exactly was counted, over what period, and what was excluded.',
        'Decide whether the headline still follows from it.'
      ]
    }
  },

  {
    id: 'data-engineering',
    name: 'Data Engineering',
    category: 'Data & Intelligence',
    tagline: 'The plumbing, without which none of the rest works.',
    what:
      'Before anyone can analyse anything, the data has to arrive: from a dozen ' +
      'systems, on a schedule, in a shape that makes sense, without silently losing ' +
      'rows. Data engineers build and own that. It is backend engineering with a ' +
      'particular obsession — correctness at volume — and it is where a great deal of ' +
      'the real difficulty in data work actually sits.',
    day: [
      'Building pipelines that move data from where it is to where it is needed',
      'Finding out why yesterday’s run produced four hundred fewer rows',
      'Modelling data so the people downstream do not have to guess',
      'Making something that takes six hours take twenty minutes'
    ],
    roles: ['Data Engineer', 'Analytics Engineer', 'Data Platform Engineer'],
    skills: [
      'SQL beyond queries — modelling, performance, correctness',
      'Real programming, usually Python',
      'Orchestration and scheduling',
      'Understanding batch and streaming, and when each is right',
      'Data quality as an engineering problem, not a hope'
    ],
    tools: ['dbt', 'Airflow', 'Spark', 'A warehouse — Snowflake, BigQuery', 'Kafka'],
    languages: ['SQL', 'Python', 'Scala', 'Java'],
    overlaps: ['backend', 'data-analytics', 'cloud', 'machine-learning'],
    misconceptions: [
      {
        myth: 'It is less interesting than data science.',
        truth:
          'It is where most of the leverage is. A team with good pipelines and no data scientist gets further than the reverse.'
      },
      {
        myth: 'It is just moving files around.',
        truth:
          'Moving files is easy. Moving them reliably, on time, at volume, without corrupting anything and while the schema changes underneath you, is not.'
      }
    ],
    directions: ['Data platform and architecture', 'Machine learning infrastructure', 'Back into general backend engineering'],
    starters: [
      {
        title: 'Build a pipeline that runs itself',
        body: 'Pull from a public API on a schedule, store it, and make it not break when the API returns something odd.'
      },
      {
        title: 'Model somebody else’s mess',
        body: 'Take a messy public dataset and turn it into clean tables that someone else could query without asking you questions.'
      }
    ],
    taste: {
      title: 'Try to combine two datasets',
      body: 'The moment the difficulty becomes obvious.',
      steps: [
        'Find two public datasets that share something — a country, a date, an id.',
        'Try to join them.',
        'Note every way the shared column disagrees with itself. That is the job.'
      ]
    }
  },

  {
    id: 'data-science',
    name: 'Data Science',
    category: 'Data & Intelligence',
    tagline: 'Using data to answer questions nobody has answered before.',
    what:
      'Data science is what you do when the answer is not in a dashboard: estimating ' +
      'something you cannot measure directly, testing whether a change actually caused ' +
      'an effect, predicting what has not happened yet. It needs statistics genuinely ' +
      'rather than decoratively, and most of the work is still preparation — the modelling ' +
      'is a smaller share of the week than anyone expects.',
    day: [
      'Framing a fuzzy business question as something answerable',
      'Cleaning and exploring, which is most of it',
      'Building a model, then arguing with yourself about whether it means anything',
      'Explaining uncertainty to people who wanted a single number'
    ],
    roles: ['Data Scientist', 'Research Scientist', 'Quantitative Analyst', 'Machine Learning Scientist'],
    skills: [
      'Statistics — properly, including what invalidates a result',
      'Python and its data stack',
      'Experiment design, which is where most mistakes happen',
      'Enough engineering to make your work reproducible',
      'Communicating a result honestly, including the parts you are unsure of'
    ],
    tools: ['Jupyter', 'pandas', 'scikit-learn', 'A statistics library', 'SQL'],
    languages: ['Python', 'R', 'SQL'],
    overlaps: ['machine-learning', 'data-analytics', 'ai', 'data-engineering'],
    misconceptions: [
      {
        myth: 'It is mostly machine learning.',
        truth:
          'For most roles it is mostly SQL, cleaning, and statistics. Modelling is the part that gets written about.'
      },
      {
        myth: 'You need a PhD.',
        truth:
          'Research roles often do. A great many applied roles do not, and value engineering skill and clear thinking more.'
      }
    ],
    directions: ['Machine learning engineering', 'Research', 'Analytics leadership'],
    starters: [
      {
        title: 'Answer a question with real data',
        body: 'Pick something you genuinely wonder about, find data, and see how far you get. Getting stuck is informative.'
      },
      {
        title: 'Reproduce someone else’s result',
        body: 'Take a published analysis with open data and try to get the same numbers. You will learn what was not written down.'
      }
    ],
    taste: {
      title: 'Find the confound',
      body: 'The habit that separates analysis from arithmetic.',
      steps: [
        'Find a claim of the form "X causes Y" in something you read recently.',
        'List three other things that could explain the same pattern.',
        'Decide what evidence would rule them out.'
      ]
    }
  },

  {
    id: 'machine-learning',
    name: 'Machine Learning',
    category: 'Data & Intelligence',
    tagline: 'Systems that improve at a task by being shown examples.',
    what:
      'Instead of writing rules, you provide examples and let the system derive the ' +
      'rules. That works remarkably well for things nobody could write rules for — ' +
      'recognising speech, ranking results, spotting fraud — and it fails in ways ' +
      'ordinary software does not: quietly, on data that has drifted, in ways that are ' +
      'hard to debug. Most of the professional work is in that second half.',
    day: [
      'Preparing training data, which dominates the timeline',
      'Training, evaluating, and distrusting your own metrics',
      'Getting a model into production and keeping it there',
      'Investigating why performance decayed without anyone changing anything'
    ],
    roles: ['Machine Learning Engineer', 'MLOps Engineer', 'Applied Scientist', 'Research Engineer'],
    skills: [
      'Software engineering first — this is a production discipline',
      'The mathematics: linear algebra, probability, optimisation',
      'Evaluation, and why your test set is probably leaking',
      'Deployment, monitoring and retraining',
      'Knowing when machine learning is the wrong tool'
    ],
    tools: ['PyTorch or TensorFlow', 'scikit-learn', 'MLflow', 'A GPU or somebody else’s', 'Vector stores'],
    languages: ['Python', 'SQL', 'C++'],
    overlaps: ['ai', 'data-science', 'data-engineering', 'backend'],
    misconceptions: [
      {
        myth: 'The job is choosing the model.',
        truth:
          'The model is usually the least contested decision. Data quality, evaluation and deployment are where the work and the failures are.'
      },
      {
        myth: 'More data always helps.',
        truth:
          'More of the right data helps. More of the same skew makes a confident model that is wrong in exactly the way it was already wrong.'
      }
    ],
    directions: ['MLOps and platform work', 'Research', 'A domain specialism — vision, language, recommendation'],
    starters: [
      {
        title: 'Train something small end to end',
        body: 'A classifier on a dataset you understand. The point is the whole loop, not the accuracy.'
      },
      {
        title: 'Then deploy it',
        body: 'Put it behind an endpoint anyone can call. The gap between a notebook and a service is the actual job.'
      }
    ],
    taste: {
      title: 'Find where a model is wrong',
      body: 'Evaluation is the skill; accuracy is the headline.',
      steps: [
        'Use any classifier you can run — even one in a browser demo.',
        'Deliberately find inputs it gets wrong.',
        'Look for the pattern in them. That pattern is what the training data lacked.'
      ]
    }
  },

  {
    id: 'ai',
    name: 'Artificial Intelligence',
    category: 'Data & Intelligence',
    tagline: 'Building on models rather than only building them.',
    what:
      'Most people now working "in AI" are not training foundation models. They are ' +
      'building products on top of them: deciding what to put in a prompt, what context ' +
      'to retrieve, what the system does when the model is confidently wrong, and where ' +
      'a human has to stay in the loop. It is a young discipline where good engineering ' +
      'judgement counts for more than novelty.',
    day: [
      'Designing what the model is told, and what it is given to work with',
      'Evaluating output quality, which is much harder than it sounds',
      'Building the fallback for when the answer is wrong',
      'Watching cost and latency, both of which add up fast'
    ],
    roles: ['AI Engineer', 'Applied AI Engineer', 'Machine Learning Engineer', 'Research Engineer'],
    skills: [
      'Software engineering — most of this is systems work',
      'Understanding what models can and cannot do, without hype in either direction',
      'Retrieval, context and grounding',
      'Evaluation: deciding what "good" means before you measure it',
      'The ethics, seriously — these systems affect people'
    ],
    tools: ['Model APIs', 'Vector databases', 'Evaluation frameworks', 'Tracing and observability'],
    languages: ['Python', 'TypeScript'],
    overlaps: ['machine-learning', 'backend', 'data-science', 'developer-experience'],
    misconceptions: [
      {
        myth: 'You need to understand transformers to work in AI.',
        truth:
          'It helps and it is worth learning. But most applied work is about context, evaluation and failure handling, which are engineering problems.'
      },
      {
        myth: 'The model is the product.',
        truth:
          'Everyone has access to similar models. The product is what you do around one — the data, the interface, and what happens when it is wrong.'
      }
    ],
    directions: ['Deeper into machine learning proper', 'AI infrastructure and serving', 'Product engineering for AI features'],
    starters: [
      {
        title: 'Build something with an API',
        body: 'Anything small and specific. A summariser for a format you use, a tool that answers questions from your own notes.'
      },
      {
        title: 'Then try to make it fail',
        body: 'Collect twenty inputs where it does badly. That collection is worth more than the feature.'
      }
    ],
    taste: {
      title: 'Change one instruction',
      body: 'The whole discipline is sensitivity to what a system is told.',
      steps: [
        'Ask any AI assistant a question, and note the answer.',
        'Ask again, adding one sentence about who you are and what you will do with it.',
        'Compare. That difference is the raw material of the job.'
      ]
    }
  }
];
