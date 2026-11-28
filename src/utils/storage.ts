import {
  AchievementBadge,
  ActivityRecord,
  Flashcard,
  MockExamRecord,
  PetifyStore,
  SkillType,
  SpeakingAssessment,
  UserSettings,
  WritingSubmissionHistory,
} from '../types/petify';
import { getTodayISO, addDaysISO } from './sm2';

const STORAGE_KEY = 'petify_learning_store_v1';

export const ACHIEVEMENT_CATALOG: Omit<AchievementBadge, 'unlockedAt'>[] = [
  {
    id: 'first-steps',
    title: 'First Steps',
    description: 'Complete your first learning activity in PETify.',
    category: 'Milestone',
  },
  {
    id: 'listening-legend',
    title: 'Listening Legend',
    description: 'Complete 3 Listening Lab exercises with at least 75% accuracy.',
    category: 'Listening',
  },
  {
    id: 'confident-speaker',
    title: 'Confident Speaker',
    description: 'Complete 3 Speaking Studio assessments.',
    category: 'Speaking',
  },
  {
    id: 'reading-explorer',
    title: 'Reading Explorer',
    description: 'Complete 3 Reading Explorer passages.',
    category: 'Reading',
  },
  {
    id: 'writing-wizard',
    title: 'Writing Wizard',
    description: 'Revise and resubmit a Writing Workshop task to improve your draft.',
    category: 'Writing',
  },
  {
    id: 'vocabulary-master',
    title: 'Vocabulary Master',
    description: 'Reach Mastered status on 5 Smart Flashcards.',
    category: 'Flashcards',
  },
  {
    id: 'perfect-practice',
    title: 'Perfect Practice',
    description: 'Achieve 100% on any Reading or Listening exercise.',
    category: 'Accuracy',
  },
  {
    id: 'seven-day-streak',
    title: 'Seven-Day Streak',
    description: 'Practice English for 7 days in a row.',
    category: 'Consistency',
  },
  {
    id: 'thirty-day-streak',
    title: 'Thirty-Day Streak',
    description: 'Maintain a 30-day learning streak.',
    category: 'Consistency',
  },
  {
    id: 'b1-practice-champion',
    title: 'B1 Practice Champion',
    description: 'Complete a full 4-skill Mock Examination in Exam Practice.',
    category: 'Exam Practice',
  },
];

export const DEFAULT_SETTINGS: UserSettings = {
  preferredAccent: 'British',
  preferredVoiceGender: 'female',
  defaultAudioSpeed: 1,
  autoPlayAudio: false,
  dailyGoalMinutes: 15,
  theme: 'light',
  fontSize: 'md',
  soundEffects: true,
  reducedMotion: false,
  studentName: 'B1 Learner',
};

export function createStarterFlashcards(): Flashcard[] {
  const today = getTodayISO();
  const base: Omit<Flashcard, 'id' | 'createdAt' | 'easeFactor' | 'interval' | 'repetitions' | 'nextReviewDate' | 'lapses'>[] = [
    {
      word: 'commute',
      partOfSpeech: 'verb / noun',
      ipa: '/kəˈmjuːt/',
      definition: 'To travel regularly between your home and your place of work or school.',
      example: 'Many students commute by train for thirty minutes each morning.',
      collocations: ['daily commute', 'commute to work', 'morning commute'],
      synonyms: ['travel', 'journey'],
      topic: 'Transport',
      source: 'Starter B1 Deck',
    },
    {
      word: 'affordable',
      partOfSpeech: 'adjective',
      ipa: '/əˈfɔːdəbəl/',
      definition: 'Not too expensive; priced so that most people can pay for it.',
      example: 'The new sports centre offers affordable membership fees for teenagers.',
      collocations: ['affordable price', 'affordable housing', 'widely affordable'],
      synonyms: ['reasonably priced', 'inexpensive'],
      topic: 'Shopping and Services',
      source: 'Starter B1 Deck',
    },
    {
      word: 'take advantage of',
      partOfSpeech: 'phrase',
      ipa: '/teɪk ədˈvɑːntɪdʒ əv/',
      definition: 'To use an opportunity well so that it helps you.',
      example: 'You should take advantage of the quiet library before exams begin.',
      collocations: ['take full advantage of', 'take advantage of an offer'],
      synonyms: ['make use of', 'benefit from'],
      topic: 'Education and School',
      source: 'Starter B1 Deck',
    },
    {
      word: 'persuade',
      partOfSpeech: 'verb',
      ipa: '/pəˈsweɪd/',
      definition: 'To make someone agree to do or believe something by giving good reasons.',
      example: 'Emma managed to persuade her parents to let her join the camping trip.',
      collocations: ['persuade someone to do something', 'hard to persuade'],
      synonyms: ['convince', 'encourage'],
      topic: 'Family and Friends',
      source: 'Starter B1 Deck',
    },
    {
      word: 'sustainable',
      partOfSpeech: 'adjective',
      ipa: '/səˈsteɪnəbəl/',
      definition: 'Using natural resources in a way that can continue without harming the environment.',
      example: 'Solar panels provide sustainable electricity for the science museum.',
      collocations: ['sustainable energy', 'sustainable lifestyle', 'environmentally sustainable'],
      synonyms: ['eco-friendly', 'renewable'],
      topic: 'Environment and Nature',
      source: 'Starter B1 Deck',
    },
    {
      word: 'despite',
      partOfSpeech: 'preposition',
      ipa: '/dɪˈspaɪt/',
      definition: 'Used to show that something happened even though there was a problem or difficulty.',
      example: 'Despite the heavy rain, our outdoor picnic turned out to be great fun.',
      collocations: ['despite the fact that', 'despite having', 'despite difficulties'],
      synonyms: ['in spite of', 'regardless of'],
      topic: 'Personal Experiences',
      source: 'Starter B1 Deck',
    },
    {
      word: 'reliable',
      partOfSpeech: 'adjective',
      ipa: '/rɪˈlaɪəbəl/',
      definition: 'Someone or something that you can trust to work well or behave responsibly.',
      example: 'Public buses here are very reliable and usually arrive on time.',
      collocations: ['reliable source', 'reliable service', 'completely reliable'],
      synonyms: ['dependable', 'trustworthy'],
      topic: 'Technology and Communication',
      source: 'Starter B1 Deck',
    },
    {
      word: 'look forward to',
      partOfSpeech: 'phrasal verb',
      ipa: '/lʊk ˈfɔːwəd tuː/',
      definition: 'To feel excited and happy about something that is going to happen.',
      example: 'I am really looking forward to visiting your city next summer.',
      collocations: ['look forward to hearing from you', 'look forward to meeting'],
      synonyms: ['anticipate', 'be excited about'],
      topic: 'Travel and Holidays',
      source: 'Starter B1 Deck',
    },
    {
      word: 'nutritious',
      partOfSpeech: 'adjective',
      ipa: '/njuːˈtrɪʃəs/',
      definition: 'Containing healthy substances that your body needs to grow and stay strong.',
      example: 'Cooking fresh vegetables at home is an easy way to prepare nutritious meals.',
      collocations: ['nutritious meal', 'highly nutritious', 'nutritious snack'],
      synonyms: ['healthy', 'nourishing'],
      topic: 'Food and Health',
      source: 'Starter B1 Deck',
    },
    {
      word: 'opportunity',
      partOfSpeech: 'noun',
      ipa: '/ˌɒpəˈtjuːnəti/',
      definition: 'A situation in which it is possible for you to do something good.',
      example: 'Volunteering at the community festival gave me the opportunity to meet new people.',
      collocations: ['great opportunity', 'miss an opportunity', 'have the opportunity to'],
      synonyms: ['chance', 'opening'],
      topic: 'Jobs and Future Careers',
      source: 'Starter B1 Deck',
    },
  ];

  return base.map((item, idx) => ({
    ...item,
    id: `starter-fc-${idx + 1}`,
    createdAt: Date.now() - (10 - idx) * 60000,
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    nextReviewDate: today,
    lapses: 0,
  }));
}

export function createInitialStore(): PetifyStore {
  return {
    xp: 0,
    streakDays: 0,
    lastActiveDate: null,
    dailyStudySecondsByDate: {},
    dailyChallengeCompletedDate: null,
    activities: [],
    flashcards: createStarterFlashcards(),
    writingHistory: {},
    speakingHistory: [],
    mockExams: [],
    unlockedAchievements: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadStore(): PetifyStore {
  if (typeof window === 'undefined') return createInitialStore();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialStore();
    const parsed = JSON.parse(raw) as Partial<PetifyStore>;
    const initial = createInitialStore();
    const merged: PetifyStore = {
      ...initial,
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
      },
      flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : initial.flashcards,
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      writingHistory: parsed.writingHistory || {},
      speakingHistory: Array.isArray(parsed.speakingHistory) ? parsed.speakingHistory : [],
      mockExams: Array.isArray(parsed.mockExams) ? parsed.mockExams : [],
      unlockedAchievements: parsed.unlockedAchievements || {},
      dailyStudySecondsByDate: parsed.dailyStudySecondsByDate || {},
    };
    return recalculateStreakOnLoad(merged);
  } catch {
    return createInitialStore();
  }
}

export function saveStore(store: PetifyStore): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function recalculateStreakOnLoad(store: PetifyStore): PetifyStore {
  if (!store.lastActiveDate) return store;
  const today = getTodayISO();
  const yesterday = addDaysISO(today, -1);
  if (store.lastActiveDate !== today && store.lastActiveDate !== yesterday) {
    return { ...store, streakDays: 0 };
  }
  return store;
}

export function updateStreakAndTime(store: PetifyStore, addedSeconds: number): PetifyStore {
  const today = getTodayISO();
  const yesterday = addDaysISO(today, -1);
  let streakDays = store.streakDays;

  if (store.lastActiveDate === today) {
    streakDays = Math.max(1, streakDays);
  } else if (store.lastActiveDate === yesterday) {
    streakDays = streakDays + 1;
  } else {
    streakDays = 1;
  }

  const prevSeconds = store.dailyStudySecondsByDate[today] || 0;
  return {
    ...store,
    streakDays,
    lastActiveDate: today,
    dailyStudySecondsByDate: {
      ...store.dailyStudySecondsByDate,
      [today]: prevSeconds + Math.max(10, Math.round(addedSeconds)),
    },
  };
}

export function evaluateAchievements(store: PetifyStore): PetifyStore {
  const nextUnlocked = { ...store.unlockedAchievements };
  const unlock = (id: string) => {
    if (!nextUnlocked[id]) {
      nextUnlocked[id] = Date.now();
    }
  };

  if (store.activities.length >= 1) unlock('first-steps');

  const listeningGood = store.activities.filter(
    (a) => a.skill === 'listening' && (a.scorePercent ?? 0) >= 75
  ).length;
  if (listeningGood >= 3) unlock('listening-legend');

  if (store.speakingHistory.length >= 3) unlock('confident-speaker');

  const readingCount = store.activities.filter((a) => a.skill === 'reading').length;
  if (readingCount >= 3) unlock('reading-explorer');

  const hasWritingRevision = Object.values(store.writingHistory).some((h) => h.versions.length >= 2);
  if (hasWritingRevision) unlock('writing-wizard');

  const masteredCards = store.flashcards.filter((c) => c.repetitions >= 3 && c.interval >= 14).length;
  if (masteredCards >= 5) unlock('vocabulary-master');

  const hasPerfect = store.activities.some(
    (a) => (a.skill === 'reading' || a.skill === 'listening') && a.scorePercent === 100
  );
  if (hasPerfect) unlock('perfect-practice');

  if (store.streakDays >= 7) unlock('seven-day-streak');
  if (store.streakDays >= 30) unlock('thirty-day-streak');

  if (store.mockExams.some((m) => m.mode === 'full-mock')) unlock('b1-practice-champion');

  return {
    ...store,
    unlockedAchievements: nextUnlocked,
  };
}

export function recordActivity(
  store: PetifyStore,
  activity: Omit<ActivityRecord, 'id' | 'completedAt'>
): { nextStore: PetifyStore; newlyUnlocked: AchievementBadge[] } {
  const fullActivity: ActivityRecord = {
    ...activity,
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    completedAt: Date.now(),
  };

  let next = updateStreakAndTime(store, activity.durationSeconds);
  next = {
    ...next,
    xp: next.xp + Math.max(0, activity.xpEarned),
    activities: [fullActivity, ...next.activities].slice(0, 300),
  };

  const beforeKeys = new Set(Object.keys(next.unlockedAchievements));
  next = evaluateAchievements(next);
  const newlyUnlocked: AchievementBadge[] = ACHIEVEMENT_CATALOG.filter(
    (b) => !beforeKeys.has(b.id) && next.unlockedAchievements[b.id]
  ).map((b) => ({
    ...b,
    unlockedAt: next.unlockedAchievements[b.id],
  }));

  return { nextStore: next, newlyUnlocked };
}

export function getSkillStats(
  store: PetifyStore,
  skill: SkillType
): {
  completedCount: number;
  averagePercent: number | null;
  latestPercent: number | null;
  isAIEstimate: boolean;
} {
  const list = store.activities.filter((a) => a.skill === skill);
  const scored = list.filter((a) => a.scorePercent !== null);
  if (scored.length === 0) {
    return {
      completedCount: list.length,
      averagePercent: null,
      latestPercent: null,
      isAIEstimate: skill === 'speaking' || skill === 'writing',
    };
  }
  const sum = scored.reduce((acc, a) => acc + (a.scorePercent ?? 0), 0);
  return {
    completedCount: list.length,
    averagePercent: Math.round(sum / scored.length),
    latestPercent: scored[0].scorePercent,
    isAIEstimate: skill === 'speaking' || skill === 'writing',
  };
}

export function getLevelInfo(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const levels = [
    { min: 0, title: 'B1 Starter' },
    { min: 150, title: 'Word Explorer' },
    { min: 400, title: 'Sentence Builder' },
    { min: 800, title: 'Skill Seeker' },
    { min: 1400, title: 'PET Challenger' },
    { min: 2200, title: 'B1 Achiever' },
    { min: 3200, title: 'B1+ Scholar' },
  ];
  let idx = 0;
  for (let i = 0; i < levels.length; i++) {
    if (xp >= levels[i].min) idx = i;
  }
  const currentMin = levels[idx].min;
  const nextMin = levels[idx + 1]?.min ?? currentMin + 1000;
  const progressPercent = Math.min(
    100,
    Math.round(((xp - currentMin) / Math.max(1, nextMin - currentMin)) * 100)
  );
  return {
    level: idx + 1,
    title: levels[idx].title,
    currentLevelXp: xp - currentMin,
    nextLevelXp: nextMin - currentMin,
    progressPercent,
  };
}

export function getTodayStudyMinutes(store: PetifyStore): number {
  const today = getTodayISO();
  const secs = store.dailyStudySecondsByDate[today] || 0;
  return Math.round(secs / 60);
}

export function getWeeklyActivitySeries(store: PetifyStore): { day: string; minutes: number; activities: number }[] {
  const today = getTodayISO();
  const result: { day: string; minutes: number; activities: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dateISO = addDaysISO(today, -i);
    const [y, m, d] = dateISO.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const label = dt.toLocaleDateString('en-GB', { weekday: 'short' });
    const secs = store.dailyStudySecondsByDate[dateISO] || 0;
    const dayStart = new Date(y, m - 1, d, 0, 0, 0).getTime();
    const dayEnd = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
    const count = store.activities.filter((a) => a.completedAt >= dayStart && a.completedAt <= dayEnd).length;
    result.push({
      day: label,
      minutes: Math.round((secs / 60) * 10) / 10,
      activities: count,
    });
  }
  return result;
}

export function upsertWritingHistory(
  store: PetifyStore,
  history: WritingSubmissionHistory
): PetifyStore {
  return {
    ...store,
    writingHistory: {
      ...store.writingHistory,
      [history.taskId]: history,
    },
  };
}

export function appendSpeakingAssessment(
  store: PetifyStore,
  assessment: SpeakingAssessment
): PetifyStore {
  return {
    ...store,
    speakingHistory: [assessment, ...store.speakingHistory].slice(0, 100),
  };
}

export function appendMockExam(store: PetifyStore, exam: MockExamRecord): PetifyStore {
  return {
    ...store,
    mockExams: [exam, ...store.mockExams].slice(0, 50),
  };
}
