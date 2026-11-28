import { TopicInfo } from '../types/petify';

export const B1_TOPICS: TopicInfo[] = [
  {
    id: 'daily-life',
    name: 'Daily Life',
    description: 'Routines, habits, time management, and everyday responsibilities.',
    keyFocus: 'Present tenses, frequency adverbs, phrasal verbs for daily routines',
  },
  {
    id: 'family-friends',
    name: 'Family and Friends',
    description: 'Relationships, celebrations, social plans, and staying in touch.',
    keyFocus: 'Adjectives of personality, making invitations, polite requests',
  },
  {
    id: 'education-school',
    name: 'Education and School',
    description: 'School subjects, study tips, exchange programs, and learning clubs.',
    keyFocus: 'Modal verbs for rules/advice, comparing courses, academic vocabulary',
  },
  {
    id: 'travel-holidays',
    name: 'Travel and Holidays',
    description: 'Sightseeing, accommodation, packing, and memorable trips.',
    keyFocus: 'Past simple vs past continuous, travel collocations, giving directions',
  },
  {
    id: 'food-health',
    name: 'Food and Health',
    description: 'Balanced diets, cooking, fitness habits, and feeling well.',
    keyFocus: 'Countable/uncountable nouns, giving health advice, recipes',
  },
  {
    id: 'sports-leisure',
    name: 'Sports and Leisure',
    description: 'Team sports, weekend activities, outdoor adventures, and clubs.',
    keyFocus: 'Play/go/do collocations, expressing preferences and enthusiasm',
  },
  {
    id: 'technology-communication',
    name: 'Technology and Communication',
    description: 'Smartphones, apps, digital safety, and online collaboration.',
    keyFocus: 'Zero and first conditionals, describing functions, cause & effect',
  },
  {
    id: 'environment-nature',
    name: 'Environment and Nature',
    description: 'Recycling, wildlife conservation, weather, and green cities.',
    keyFocus: 'Second conditional, passive voice, expressing concern and solutions',
  },
  {
    id: 'shopping-services',
    name: 'Shopping and Services',
    description: 'Local markets, returning items, budgets, and customer service.',
    keyFocus: 'Comparatives and superlatives, polite complaints, prices',
  },
  {
    id: 'entertainment-media',
    name: 'Entertainment and Media',
    description: 'Films, music concerts, podcasts, books, and reviews.',
    keyFocus: 'Giving opinions, agreeing/disagreeing, descriptive adjectives',
  },
  {
    id: 'jobs-careers',
    name: 'Jobs and Future Careers',
    description: 'Part-time jobs, volunteering, interviews, and career ambitions.',
    keyFocus: 'Future forms (will/going to), skills & qualities vocabulary',
  },
  {
    id: 'community-culture',
    name: 'Community and Culture',
    description: 'Festivals, neighborhood projects, museums, and traditions.',
    keyFocus: 'Relative clauses, describing events, cultural comparisons',
  },
  {
    id: 'transport',
    name: 'Transport',
    description: 'Trains, cycling lanes, timetables, and sustainable commuting.',
    keyFocus: 'Prepositions of movement, timetables, comparing transport options',
  },
  {
    id: 'hobbies-interests',
    name: 'Hobbies and Interests',
    description: 'Photography, music, crafting, gardening, and creative clubs.',
    keyFocus: 'Gerunds and infinitives, talking about free time, since/for',
  },
  {
    id: 'personal-experiences',
    name: 'Personal Experiences',
    description: 'Surprises, achievements, challenges overcome, and storytelling.',
    keyFocus: 'Present perfect vs past simple, narrative time linkers',
  },
  {
    id: 'science-inventions',
    name: 'Science and Inventions',
    description: 'Everyday discoveries, space, robotics, and interactive exhibits.',
    keyFocus: 'Passive structures, explaining how things work, sequencing',
  },
];

export function getTopicName(id: string): string {
  return B1_TOPICS.find((t) => t.id === id)?.name ?? 'General B1';
}
