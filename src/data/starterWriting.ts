import { WritingTask } from '../types/petify';

export const STARTER_WRITING_TASKS: WritingTask[] = [
  {
    id: 'writing-part1-email',
    title: 'Part 1 — Email: Planning a Weekend Cycling Trip',
    part: 'part1-email',
    isOfficialFormat: true,
    topic: 'family-friends',
    difficulty: 'B1 Standard',
    instructions:
      'Unofficial Cambridge-style Writing Part 1 (compulsory email). Read the email from your English-speaking friend Sam and the notes. Write your reply in about 100 words covering all four points.',
    promptText:
      'From: Sam\nSubject: Saturday cycling trip!\n\nHi! I’m really glad we’re going cycling together this Saturday. Where do you think we should ride—along the river path or through Pine Forest? Also, my cousin Leo wants to come with us if that’s okay with you. What food should we bring for lunch? Finally, let me know what time we should meet at the park gate.\n\nWrite soon,\nSam',
    bulletPoints: [
      'Say which route you prefer (river path or Pine Forest) and why.',
      'Tell Sam if Leo can join and why you think that is good.',
      'Suggest specific food and drinks to bring for lunch.',
      'Suggest a meeting time at the park gate.',
    ],
    targetWordCount: { min: 85, max: 120 },
    guidance: {
      suggestedVocabulary: ['scenic', 'shaded', 'refreshments', 'enthusiastic', 'look forward to'],
      collocations: ['go for a ride', 'have a picnic', 'meet up at', 'sounds great'],
      sentenceStarters: [
        'Hi Sam, Thanks so much for your email!',
        'I’d much rather ride along... because...',
        'Of course Leo is welcome to join us!',
        'How about bringing... for lunch?',
      ],
      linkingExpressions: ['Also,', 'However,', 'What’s more,', 'Finally,'],
      planningQuestions: [
        'Did you use an informal greeting and sign-off appropriate for a friend?',
        'Did you clearly answer all 4 bullet points with brief reasons?',
        'Is your email close to 100 words?',
      ],
      grammarStructures: ['Present continuous for arrangements', 'Suggestions (How about + -ing / Why don’t we...)'],
    },
  },
  {
    id: 'writing-part2-article',
    title: 'Part 2 — Article: A Skill Every Teenager Should Learn',
    part: 'part2-article',
    isOfficialFormat: true,
    topic: 'education-school',
    difficulty: 'B1 Standard',
    instructions:
      'Unofficial Cambridge-style Writing Part 2 (Article). Write an article for an English-language student magazine in about 100 words.',
    promptText:
      'Articles wanted!\nA USEFUL SKILL FOR LIFE\nWhat practical skill do you think every young person should learn? How did you learn it, or why is it so helpful in everyday life?\nWrite an article answering these questions. The best articles will appear in next month’s student magazine!',
    bulletPoints: [
      'Give your article an engaging title.',
      'Name one practical skill (e.g., cooking, managing money, first aid, fixing a bike).',
      'Explain why this skill is useful and share a brief personal thought or tip.',
    ],
    targetWordCount: { min: 85, max: 125 },
    guidance: {
      suggestedVocabulary: ['independent', 'essential', 'confidence', 'step by step', 'everyday life'],
      collocations: ['save money', 'gain confidence', 'develop a skill', 'in the long run'],
      sentenceStarters: [
        'Have you ever wondered which skill helps you most every day?',
        'In my opinion, learning how to... is essential.',
        'When I first started..., I realised that...',
      ],
      linkingExpressions: ['First of all,', 'In addition,', 'For example,', 'To sum up,'],
      planningQuestions: [
        'Does your opening sentence catch the reader’s attention (e.g., with a question)?',
        'Did you organise your ideas into 2–3 clear paragraphs?',
      ],
      grammarStructures: ['Modal verbs (should, can, need to)', 'Gerunds as subjects (Learning to cook...)'],
    },
  },
  {
    id: 'writing-part2-story',
    title: 'Part 2 — Story: The Unexpected Train Announcement',
    part: 'part2-story',
    isOfficialFormat: true,
    topic: 'personal-experiences',
    difficulty: 'B1 Standard',
    instructions:
      'Unofficial Cambridge-style Writing Part 2 (Story). Your English teacher has asked you to write a story in about 100 words. Your story MUST begin with the given sentence.',
    promptText:
      'Begin your story with this sentence:\n"As soon as Maya heard the announcement at the train station, she picked up her backpack and smiled."',
    bulletPoints: [
      'Copy the exact opening sentence at the start of your story.',
      'Describe where Maya was going and why the announcement was good news.',
      'Use past tenses clearly and give your story a satisfying ending.',
    ],
    targetWordCount: { min: 85, max: 125 },
    guidance: {
      suggestedVocabulary: ['platform', 'delayed', 'relieved', 'crowded', 'unforgettable'],
      collocations: ['catch the train', 'breathe a sigh of relief', 'just in time'],
      sentenceStarters: [
        'As soon as Maya heard the announcement at the train station, she picked up her backpack and smiled.',
        'Earlier that morning, she had been worried because...',
        'Suddenly, she noticed...',
        'In the end, it turned out to be...',
      ],
      linkingExpressions: ['Suddenly,', 'Meanwhile,', 'Fortunately,', 'In the end,'],
      planningQuestions: [
        'Did you keep the exact opening sentence?',
        'Did you use Past Simple, Past Continuous, and Past Perfect naturally?',
      ],
      grammarStructures: ['Past simple + Past continuous', 'Time clauses (As soon as, While, After)'],
    },
  },
  {
    id: 'writing-supp-linking',
    title: 'Supplementary — Linking Words & Paragraph Flow',
    part: 'linking-words',
    isOfficialFormat: false,
    topic: 'technology-communication',
    difficulty: 'B1 Foundation',
    instructions:
      'Supplementary Practice (not an official Cambridge exam part). Write one well-connected paragraph (80–100 words) about the pros and cons of using smartphones for homework, using at least four different linking expressions.',
    promptText:
      'Topic: Are smartphones helpful or distracting when doing homework?\nInclude at least one advantage, one disadvantage, and your final conclusion using linking words such as Although, However, On the one hand, On the other hand, For example, or Therefore.',
    bulletPoints: [
      'Present one clear advantage with an example.',
      'Contrast it with one disadvantage.',
      'Use at least 4 linking expressions accurately.',
    ],
    targetWordCount: { min: 75, max: 110 },
    guidance: {
      suggestedVocabulary: ['distraction', 'dictionary', 'concentrate', 'notification', 'balance'],
      collocations: ['look up information', 'stay focused', 'turn off notifications'],
      sentenceStarters: ['On the one hand, smartphones...', 'However, constant messages can...'],
      linkingExpressions: ['On the one hand', 'On the other hand', 'For instance', 'Consequently'],
      planningQuestions: ['Check punctuation after linkers like "However," and "Therefore,".'],
      grammarStructures: ['Although + clause vs Despite + noun/-ing'],
    },
  },
  {
    id: 'writing-supp-opinion',
    title: 'Supplementary — Opinion Writing: Green Spaces in Cities',
    part: 'opinion-writing',
    isOfficialFormat: false,
    topic: 'environment-nature',
    difficulty: 'B1 Challenge',
    instructions:
      'Supplementary Practice (not an official Cambridge exam part). Write a short opinion response (90–120 words) explaining why cities should create more public parks and cycle paths.',
    promptText:
      'Some people think cities should build more car parks in town centres, while others believe parks and cycle paths are more important. What is your opinion?',
    bulletPoints: [
      'State your opinion clearly in the first paragraph.',
      'Give two supported reasons with examples.',
      'Finish with a brief concluding sentence.',
    ],
    targetWordCount: { min: 85, max: 125 },
    guidance: {
      suggestedVocabulary: ['air quality', 'traffic jam', 'community', 'accessible', 'beneficial'],
      collocations: ['reduce pollution', 'encourage people to', 'quality of life'],
      sentenceStarters: ['I strongly believe that...', 'Another important reason is...'],
      linkingExpressions: ['Firstly,', 'Furthermore,', 'In contrast,', 'Overall,'],
      planningQuestions: ['Avoid repeating "good" and "bad"—try B1+ adjectives like "beneficial" or "harmful".'],
      grammarStructures: ['Second conditional (If cities built more parks, residents would...)'],
    },
  },
];
