export type SkillType = 'listening' | 'speaking' | 'reading' | 'writing';

export type DifficultyLevel = 'B1 Foundation' | 'B1 Standard' | 'B1 Challenge';

export type LearningMode = 'practice' | 'exam';

export type AppPage =
  | 'home'
  | 'listening'
  | 'speaking'
  | 'reading'
  | 'writing'
  | 'flashcards'
  | 'exam'
  | 'progress'
  | 'settings';

export type TopicId =
  | 'daily-life'
  | 'family-friends'
  | 'education-school'
  | 'travel-holidays'
  | 'food-health'
  | 'sports-leisure'
  | 'technology-communication'
  | 'environment-nature'
  | 'shopping-services'
  | 'entertainment-media'
  | 'jobs-careers'
  | 'community-culture'
  | 'transport'
  | 'hobbies-interests'
  | 'personal-experiences'
  | 'science-inventions';

export interface TopicInfo {
  id: TopicId;
  name: string;
  description: string;
  keyFocus: string;
}

export interface VocabularyItem {
  word: string;
  partOfSpeech: string;
  ipa: string;
  definition: string;
  contextualMeaning?: string;
  example: string;
  collocations: string[];
  synonyms: string[];
  topic?: string;
}

/* ---------------- LISTENING ---------------- */
export type ListeningPartType =
  | 'part1'
  | 'part2'
  | 'part3'
  | 'part4'
  | 'dictation'
  | 'true-false'
  | 'main-ideas'
  | 'specific-info'
  | 'opinions'
  | 'attitudes'
  | 'vocab-recognition';

export interface ListeningSceneOption {
  label: string;
  caption: string;
  sceneKey: string;
}

export interface ListeningQuestion {
  id: string;
  number: number;
  prompt: string;
  type: 'picture-mcq' | 'mcq' | 'gap-fill' | 'true-false' | 'dictation';
  options?: string[];
  visualOptions?: ListeningSceneOption[];
  correctAnswer: string;
  acceptableAnswers?: string[];
  explanation: string;
  distractorExplanation: string;
  evidenceQuote: string;
  audioSegmentText?: string;
}

export interface ListeningScriptLine {
  speaker: string;
  text: string;
  voiceGender?: 'female' | 'male';
}

export interface ListeningExercise {
  id: string;
  title: string;
  topic: TopicId;
  part: ListeningPartType;
  isOfficialFormat: boolean;
  difficulty: DifficultyLevel;
  instructions: string;
  durationMinutes: number;
  contextDescription: string;
  scriptLines: ListeningScriptLine[];
  transcript: string;
  questions: ListeningQuestion[];
  vocabulary: VocabularyItem[];
  usefulExpressions: string[];
  generatedByAI?: boolean;
}

/* ---------------- READING ---------------- */
export type ReadingPartType =
  | 'part1'
  | 'part2'
  | 'part3'
  | 'part4'
  | 'part5'
  | 'part6'
  | 'true-false'
  | 'matching-headings'
  | 'vocab-context'
  | 'main-ideas'
  | 'details'
  | 'inferences'
  | 'skimming'
  | 'scanning'
  | 'gap-filling';

export interface ReadingPassageBlock {
  label: string;
  title?: string;
  text: string;
}

export interface ReadingQuestion {
  id: string;
  number: number;
  prompt: string;
  type: 'mcq' | 'matching' | 'gap-sentence' | 'open-cloze' | 'true-false';
  options?: string[];
  correctAnswer: string;
  acceptableAnswers?: string[];
  explanation: string;
  distractorExplanation: string;
  evidenceQuote: string;
  paraphraseNote?: string;
  readingSkillTag: string;
}

export interface ReadingExercise {
  id: string;
  title: string;
  topic: TopicId;
  part: ReadingPartType;
  isOfficialFormat: boolean;
  difficulty: DifficultyLevel;
  instructions: string;
  durationMinutes: number;
  imageUrl?: string;
  passages: ReadingPassageBlock[];
  extraSentences?: { label: string; text: string }[];
  questions: ReadingQuestion[];
  vocabulary: VocabularyItem[];
  generatedByAI?: boolean;
}

/* ---------------- SPEAKING ---------------- */
export type SpeakingPartType = 'part1' | 'part2' | 'part3' | 'part4' | 'free-conversation';

export interface SpeakingScenario {
  id: string;
  title: string;
  part: SpeakingPartType;
  isOfficialFormat: boolean;
  topic: TopicId;
  difficulty: DifficultyLevel;
  instructions: string;
  promptQuestion: string;
  followUpPrompts: string[];
  imageUrl?: string;
  discussionOptions?: { label: string; description: string }[];
  vocabSupport: string[];
  usefulPhrases: string[];
}

export interface SpeakingTurn {
  id: string;
  role: 'examiner' | 'student';
  text: string;
  timestamp: number;
  audioUrl?: string;
}

export interface PronunciationTip {
  word: string;
  ipa: string;
  stress: string;
  guidance: string;
}

export interface SpeakingAssessment {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  part: SpeakingPartType;
  topic: TopicId;
  createdAt: number;
  transcript: string;
  audioEvaluated: boolean;
  criteria: {
    grammarAndVocabulary: number | null;
    discourseManagement: number | null;
    pronunciation: number | null;
    interactiveCommunication: number | null;
  };
  overallEstimateOutOf20: number | null;
  strengths: string[];
  improvements: string[];
  fluencyFeedback: string;
  coherenceFeedback: string;
  grammarCorrections: { original: string; corrected: string; explanation: string }[];
  vocabularySuggestions: string[];
  pronunciationTips: PronunciationTip[];
  usefulExpressions: string[];
  nextSteps: string[];
  modelAnswer: string;
}

/* ---------------- WRITING ---------------- */
export type WritingPartType =
  | 'part1-email'
  | 'part2-article'
  | 'part2-story'
  | 'paragraph-writing'
  | 'sentence-expansion'
  | 'opinion-writing'
  | 'linking-words'
  | 'sentence-transformation'
  | 'grammar-vocab';

export interface WritingTask {
  id: string;
  title: string;
  part: WritingPartType;
  isOfficialFormat: boolean;
  topic: TopicId;
  difficulty: DifficultyLevel;
  instructions: string;
  promptText: string;
  bulletPoints: string[];
  targetWordCount: { min: number; max: number };
  guidance: {
    suggestedVocabulary: string[];
    collocations: string[];
    sentenceStarters: string[];
    linkingExpressions: string[];
    planningQuestions: string[];
    grammarStructures: string[];
  };
}

export type WritingErrorCategory = 'grammar' | 'vocabulary' | 'organisation' | 'style' | 'spelling';

export interface WritingErrorItem {
  id: string;
  category: WritingErrorCategory;
  originalText: string;
  suggestion: string;
  explanation: string;
  grammarRule: string;
  exampleSentence: string;
}

export interface WritingAssessment {
  id: string;
  taskId: string;
  versionNumber: number;
  text: string;
  wordCount: number;
  createdAt: number;
  criteria: {
    content: number;
    communicativeAchievement: number;
    organisation: number;
    language: number;
  };
  criterionJustifications: {
    content: string;
    communicativeAchievement: string;
    organisation: string;
    language: string;
  };
  totalScore: number; // out of 20
  errors: WritingErrorItem[];
  feedbackOrdered: {
    whatYouDidWell: string[];
    areasForImprovement: string[];
    howToImprove: string[];
    usefulVocabularyAndStructures: string[];
    nextWritingGoal: string;
  };
  modelAnswer: string;
}

export interface WritingSubmissionHistory {
  taskId: string;
  taskTitle: string;
  part: WritingPartType;
  topic: TopicId;
  draftText: string;
  draftPlan: string;
  versions: WritingAssessment[];
  updatedAt: number;
}

/* ---------------- FLASHCARDS ---------------- */
export interface Flashcard {
  id: string;
  word: string;
  partOfSpeech: string;
  ipa: string;
  definition: string;
  example: string;
  collocations: string[];
  synonyms: string[];
  topic: string;
  source?: string;
  createdAt: number;
  // SM-2 fields
  easeFactor: number;
  interval: number; // days
  repetitions: number;
  nextReviewDate: string; // YYYY-MM-DD
  lastReviewedAt?: number;
  lapses: number;
}

/* ---------------- PROGRESS & GAMIFICATION ---------------- */
export interface ActivityRecord {
  id: string;
  skill: SkillType | 'flashcards' | 'mock-exam';
  title: string;
  partLabel: string;
  topic: TopicId | 'mixed';
  mode: LearningMode;
  scorePercent: number | null; // objective percentage or scaled estimate
  isAIEstimate: boolean;
  xpEarned: number;
  durationSeconds: number;
  mistakeTags: string[];
  completedAt: number;
}

export interface MockExamRecord {
  id: string;
  title: string;
  mode: 'single-paper' | 'full-mock';
  papersIncluded: SkillType[];
  scores: Partial<Record<SkillType, { percent: number; isAIEstimate: boolean; summary: string }>>;
  overallAveragePercent: number | null;
  revisionPlan: string[];
  completedAt: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  category: string;
  unlockedAt?: number;
}

export type DailyGoalMinutes = 5 | 15 | 30 | 45;

export interface UserSettings {
  preferredAccent: 'British' | 'American';
  preferredVoiceGender: 'female' | 'male';
  defaultAudioSpeed: 0.75 | 1 | 1.25 | 1.5;
  autoPlayAudio: boolean;
  dailyGoalMinutes: DailyGoalMinutes;
  theme: 'light' | 'dark';
  fontSize: 'sm' | 'md' | 'lg';
  soundEffects: boolean;
  reducedMotion: boolean;
  studentName: string;
}

export interface PetifyStore {
  xp: number;
  streakDays: number;
  lastActiveDate: string | null;
  dailyStudySecondsByDate: Record<string, number>;
  dailyChallengeCompletedDate: string | null;
  activities: ActivityRecord[];
  flashcards: Flashcard[];
  writingHistory: Record<string, WritingSubmissionHistory>;
  speakingHistory: SpeakingAssessment[];
  mockExams: MockExamRecord[];
  unlockedAchievements: Record<string, number>;
  settings: UserSettings;
}
