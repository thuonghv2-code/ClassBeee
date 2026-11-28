import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Headphones,
  Layers,
  Mic,
  PenTool,
  RefreshCw,
  Target,
  Zap,
} from 'lucide-react';
import { AppPage, PetifyStore, SkillType } from '../types/petify';
import { categorizeFlashcard, getTodayISO } from '../utils/sm2';
import { getSkillStats, getTodayStudyMinutes, getWeeklyActivitySeries } from '../utils/storage';
import { BuzzMascot } from '../components/BuzzMascot';

interface HomePageProps {
  store: PetifyStore;
  onNavigate: (page: AppPage) => void;
  onCompleteDailyChallenge: (xp: number) => void;
}

const DAILY_CHALLENGES = [
  {
    prompt: 'Choose the best B1 linker: "_______ the weather was rainy, we still enjoyed our picnic in the park."',
    options: ['Although', 'Despite', 'However', 'Because'],
    answer: 'Although',
    tip: '"Although" is followed by a full subject + verb clause ("the weather was rainy"), whereas "Despite" is followed by a noun or -ing form.',
  },
  {
    prompt: 'Choose the natural collocation: "Joining the school music club is a great way to _______ new friends."',
    options: ['do', 'make', 'take', 'have'],
    answer: 'make',
    tip: 'In English, we always say "make friends" rather than "do friends".',
  },
  {
    prompt: 'Pick the correct tense: "By the time we arrived at the station, the train _______ already left."',
    options: ['has', 'was', 'had', 'did'],
    answer: 'had',
    tip: 'Past Perfect ("had left") shows an action that happened before another past action ("arrived").',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ store, onNavigate, onCompleteDailyChallenge }) => {
  const todayISO = getTodayISO();
  const dueFlashcards = useMemo(
    () => store.flashcards.filter((c) => categorizeFlashcard(c, todayISO).isDueToday),
    [store.flashcards, todayISO]
  );

  const listeningStats = getSkillStats(store, 'listening');
  const speakingStats = getSkillStats(store, 'speaking');
  const readingStats = getSkillStats(store, 'reading');
  const writingStats = getSkillStats(store, 'writing');

  const todayMinutes = getTodayStudyMinutes(store);
  const weeklySeries = getWeeklyActivitySeries(store);
  const weeklyTotalMinutes = Math.round(weeklySeries.reduce((sum, d) => sum + d.minutes, 0));

  // Daily challenge picker based on day of month
  const challengeIndex = new Date().getDate() % DAILY_CHALLENGES.length;
  const dailyChallenge = DAILY_CHALLENGES[challengeIndex];
  const challengeDoneToday = store.dailyChallengeCompletedDate === todayISO;
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [challengeSubmitted, setChallengeSubmitted] = useState(false);

  // Determine recommended next skill dynamically from real user data
  const skillOrder: { skill: SkillType; page: AppPage; stats: ReturnType<typeof getSkillStats>; label: string }[] = [
    { skill: 'listening', page: 'listening', stats: listeningStats, label: 'Listening Lab' },
    { skill: 'speaking', page: 'speaking', stats: speakingStats, label: 'Speaking Studio' },
    { skill: 'reading', page: 'reading', stats: readingStats, label: 'Reading Explorer' },
    { skill: 'writing', page: 'writing', stats: writingStats, label: 'Writing Workshop' },
  ];

  const recommendedSkill = useMemo(() => {
    const unassessed = skillOrder.find((s) => s.stats.averagePercent === null);
    if (unassessed) return unassessed;
    return [...skillOrder].sort((a, b) => (a.stats.averagePercent ?? 100) - (b.stats.averagePercent ?? 100))[0];
  }, [listeningStats, speakingStats, readingStats, writingStats]);

  // Recent mistakes from real activities
  const recentMistakes = useMemo(() => {
    const tags: { skill: string; tag: string; title: string }[] = [];
    for (const act of store.activities.slice(0, 10)) {
      for (const t of act.mistakeTags) {
        tags.push({ skill: act.skill, tag: t, title: act.title });
      }
    }
    return tags.slice(0, 4);
  }, [store.activities]);

  // Personalized daily study plan based on user's goal (5, 15, 30, 45 min)
  const dailyPlan = useMemo(() => {
    const goal = store.settings.dailyGoalMinutes;
    if (goal === 5) {
      return [
        { minutes: 5, task: dueFlashcards.length > 0 ? `Review ${Math.min(8, dueFlashcards.length)} due flashcards` : 'Quick vocabulary review', page: 'flashcards' as AppPage },
      ];
    }
    if (goal === 15) {
      return [
        { minutes: 5, task: `Review flashcards (${dueFlashcards.length} due)`, page: 'flashcards' as AppPage },
        { minutes: 10, task: `Practice ${recommendedSkill.label}`, page: recommendedSkill.page },
      ];
    }
    if (goal === 30) {
      return [
        { minutes: 5, task: `Review vocabulary (${dueFlashcards.length} due)`, page: 'flashcards' as AppPage },
        { minutes: 10, task: 'Listening practice (Part 1 or 2)', page: 'listening' as AppPage },
        { minutes: 10, task: 'Speaking Studio turn-based practice', page: 'speaking' as AppPage },
        { minutes: 5, task: recentMistakes.length > 0 ? 'Review recent mistakes' : 'Quick Reading check', page: recentMistakes.length > 0 ? ('progress' as AppPage) : ('reading' as AppPage) },
      ];
    }
    return [
      { minutes: 10, task: `Smart Flashcards & games (${dueFlashcards.length} due)`, page: 'flashcards' as AppPage },
      { minutes: 12, task: 'Reading Explorer passage', page: 'reading' as AppPage },
      { minutes: 13, task: 'Writing Workshop task or revision', page: 'writing' as AppPage },
      { minutes: 10, task: 'Listening or Speaking practice', page: recommendedSkill.page },
    ];
  }, [store.settings.dailyGoalMinutes, dueFlashcards.length, recommendedSkill, recentMistakes.length]);

  const buzzGreeting = useMemo(() => {
    if (store.activities.length === 0) {
      return 'Small steps lead to big improvements. Pick any skill below to begin your Cambridge B1 journey!';
    }
    if (store.streakDays >= 3) {
      return `Keep practicing! Your ${store.streakDays}-day streak shows great dedication.`;
    }
    return 'Great effort so far! Focus on one skill today and review your due flashcards.';
  }, [store.activities.length, store.streakDays]);

  const skillCards = [
    {
      id: 'listening' as AppPage,
      title: 'Listening Lab',
      slogan: 'Train your ears. Understand the world.',
      cta: 'Start Listening',
      icon: Headphones,
      color: '#1CB0F6',
      bgTint: 'bg-sky-50 dark:bg-sky-950/30',
      borderTint: 'border-sky-200 dark:border-sky-900/60',
      stats: listeningStats,
    },
    {
      id: 'speaking' as AppPage,
      title: 'Speaking Studio',
      slogan: 'Find your voice. Speak with confidence.',
      cta: 'Start Speaking',
      icon: Mic,
      color: '#58CC02',
      bgTint: 'bg-emerald-50 dark:bg-emerald-950/30',
      borderTint: 'border-emerald-200 dark:border-emerald-900/60',
      stats: speakingStats,
    },
    {
      id: 'reading' as AppPage,
      title: 'Reading Explorer',
      slogan: 'Read smarter. Discover more.',
      cta: 'Start Reading',
      icon: BookOpen,
      color: '#A855F7',
      bgTint: 'bg-purple-50 dark:bg-purple-950/30',
      borderTint: 'border-purple-200 dark:border-purple-900/60',
      stats: readingStats,
    },
    {
      id: 'writing' as AppPage,
      title: 'Writing Workshop',
      slogan: 'Turn your ideas into powerful words.',
      cta: 'Start Writing',
      icon: PenTool,
      color: '#FF9500',
      bgTint: 'bg-amber-50 dark:bg-amber-950/30',
      borderTint: 'border-amber-200 dark:border-amber-900/60',
      stats: writingStats,
    },
  ];

  const handleCheckDailyChallenge = () => {
    if (!selectedChoice || challengeSubmitted || challengeDoneToday) return;
    setChallengeSubmitted(true);
    if (selectedChoice === dailyChallenge.answer) {
      onCompleteDailyChallenge(25);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-start gap-4">
              <BuzzMascot mood={store.activities.length > 0 ? 'encouraging' : 'happy'} size={78} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#58CC02] mb-1">
                  PETify · Practice. Progress. Pass.
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
                  Ready to level up your English?
                </h1>
                <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {buzzGreeting}
                </p>
              </div>
            </div>

            {/* Real Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Streak</div>
                <div className="mt-0.5 flex items-center gap-1.5 font-mono-tabular font-bold text-lg text-slate-900 dark:text-white">
                  <Flame className="w-4 h-4 text-[#FF9500]" />
                  <span>{store.streakDays} {store.streakDays === 1 ? 'day' : 'days'}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Total XP</div>
                <div className="mt-0.5 flex items-center gap-1.5 font-mono-tabular font-bold text-lg text-slate-900 dark:text-white">
                  <Zap className="w-4 h-4 text-[#FFB020]" />
                  <span>{store.xp}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Today’s Goal</div>
                <div className="mt-0.5 font-mono-tabular font-bold text-lg text-slate-900 dark:text-white">
                  {todayMinutes}/{store.settings.dailyGoalMinutes} min
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">This Week</div>
                <div className="mt-0.5 font-mono-tabular font-bold text-lg text-slate-900 dark:text-white">
                  {weeklyTotalMinutes} min
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate(recommendedSkill.page)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#58CC02] hover:bg-[#4eb802] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Recommended: {recommendedSkill.label}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('exam')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <GraduationCap className="w-4 h-4 text-[#FFB020]" />
                <span>Exam Practice Center</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[200px] bg-gradient-to-br from-emerald-50 to-sky-50 dark:from-slate-800 dark:to-slate-900">
            <img
              src="/src/assets/images/hero_petify_study_1795834912552.jpg"
              alt="Sunny English study desk with open notebook, headphones, and vocabulary cards"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        </div>
      </section>

      {/* Four Large Interactive Skill Cards */}
      <section aria-labelledby="skills-heading">
        <div className="flex items-center justify-between mb-4">
          <h2 id="skills-heading" className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Your Four B1 Skills
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            CEFR B1 Preliminary · 25% weight per skill
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {skillCards.map((card) => {
            const Icon = card.icon;
            const avg = card.stats.averagePercent;
            const completed = card.stats.completedCount;
            const progressWidth = avg !== null ? avg : 0;

            return (
              <div
                key={card.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {card.slogan}
                    </p>
                  </div>
                  <div
                    className={`w-12 h-12 rounded-2xl ${card.bgTint} border ${card.borderTint} flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-6 h-6" style={{ color: card.color }} />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Completed: <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">{completed}</strong>
                    </span>
                    <span>
                      Performance:{' '}
                      <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">
                        {avg !== null ? `${avg}%${card.stats.isAIEstimate ? ' (AI est.)' : ''}` : 'Not assessed yet'}
                      </strong>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${progressWidth}%`, backgroundColor: card.color }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate(card.id)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white font-semibold text-sm transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{ backgroundColor: card.color }}
                  >
                    <span>{completed > 0 ? `Continue ${card.title.split(' ')[0]}` : card.cta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Plan, Flashcards Due, & Daily Challenge */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Personalized Daily Learning Plan */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Target className="w-5 h-5 text-[#58CC02]" />
                <span>Today’s Study Plan</span>
              </h2>
              <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                {store.settings.dailyGoalMinutes} min goal
              </span>
            </div>
            <div className="space-y-2.5">
              {dailyPlan.map((step, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onNavigate(step.page)}
                  className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {step.task}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {step.minutes} min
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="mt-4 text-xs font-semibold text-[#1CB0F6] hover:underline self-start"
          >
            Adjust daily study goal ({store.settings.dailyGoalMinutes} min)
          </button>
        </div>

        {/* Daily Challenge */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#FFB020]" />
                <span>Daily Challenge</span>
              </h2>
              <span className="text-xs font-mono-tabular font-semibold text-[#FFB020]">+25 XP</span>
            </div>

            {challengeDoneToday ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5 mt-3">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#58CC02]" />
                <div>
                  <div className="font-semibold">Today’s challenge completed!</div>
                  <p className="text-xs mt-1 opacity-90">{dailyChallenge.tip}</p>
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm text-slate-700 dark:text-slate-200 mb-3 leading-relaxed">
                  {dailyChallenge.prompt}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {dailyChallenge.options.map((opt) => {
                    const isSelected = selectedChoice === opt;
                    const isRight = challengeSubmitted && opt === dailyChallenge.answer;
                    const isWrong = challengeSubmitted && isSelected && opt !== dailyChallenge.answer;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={challengeSubmitted}
                        onClick={() => setSelectedChoice(opt)}
                        className={`px-3 py-2 rounded-xl border text-sm font-medium text-left transition-colors ${
                          isRight
                            ? 'bg-emerald-50 border-[#58CC02] text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : isWrong
                            ? 'bg-red-50 border-[#FF4B4B] text-red-900 dark:bg-red-950/40 dark:text-red-200'
                            : isSelected
                            ? 'bg-sky-50 border-[#1CB0F6] text-slate-900 dark:bg-sky-950/40 dark:text-white'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {challengeSubmitted && (
                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-lg">
                    {dailyChallenge.tip}
                  </p>
                )}
              </>
            )}
          </div>

          {!challengeDoneToday && (
            <button
              type="button"
              disabled={!selectedChoice || challengeSubmitted}
              onClick={handleCheckDailyChallenge}
              className="mt-4 w-full py-2 rounded-xl bg-[#FFB020] hover:bg-[#f59e0b] text-slate-900 font-bold text-sm disabled:opacity-45 transition-colors"
            >
              {challengeSubmitted ? 'Checked!' : 'Check Answer'}
            </button>
          )}
        </div>

        {/* Flashcards Due & Exam Readiness */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
              <Layers className="w-5 h-5 text-[#EC4899]" />
              <span>Flashcards Due Today</span>
            </h2>
            <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-pink-950/25 border border-pink-200/70 dark:border-pink-900/50">
              <div className="font-mono-tabular text-2xl font-extrabold text-[#EC4899]">
                {dueFlashcards.length}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {dueFlashcards.length > 0
                  ? 'Cards scheduled by SM-2 spaced repetition today.'
                  : 'All due flashcards reviewed for today!'}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('flashcards')}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#EC4899] hover:underline"
              >
                <span>Open Smart Flashcards</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Exam Readiness Overview</span>
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className="text-[#1CB0F6] font-semibold hover:underline"
              >
                Details
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {store.mockExams.length === 0 && store.activities.length === 0
                ? 'Not assessed yet. Complete practice tasks or a mock paper to see your real skill profile.'
                : `Assessed across ${skillOrder.filter((s) => s.stats.completedCount > 0).length}/4 skills (${store.mockExams.length} mock exam${store.mockExams.length === 1 ? '' : 's'} completed).`}
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Row: Continue Learning / Review Mistakes / Recent Activities */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Review Your Mistakes & Continue Learning */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
            <RefreshCw className="w-5 h-5 text-[#A855F7]" />
            <span>Recommended & Review Mistakes</span>
          </h2>

          {recentMistakes.length === 0 ? (
            <div className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No recorded mistakes yet. Complete a Reading, Listening, Writing, or Speaking activity and any areas to review will appear here automatically.
            </div>
          ) : (
            <div className="space-y-2">
              {recentMistakes.map((m, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-semibold capitalize text-slate-800 dark:text-slate-100">{m.skill}:</span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{m.tag}</span>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.title}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate((m.skill === 'mock-exam' ? 'exam' : m.skill) as AppPage)}
                    className="text-xs font-semibold text-[#A855F7] hover:underline whitespace-nowrap shrink-0"
                  >
                    Practice
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Learning Activities */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#1CB0F6]" />
              <span>Recent Learning Activities</span>
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[#FFB020]" />
              {Object.keys(store.unlockedAchievements).length} badges
            </span>
          </div>

          {store.activities.length === 0 ? (
            <div className="text-sm text-slate-500 dark:text-slate-400 py-4">
              Your recent lessons, scores, and XP gains will appear here as soon as you finish your first activity.
            </div>
          ) : (
            <div className="space-y-2">
              {store.activities.slice(0, 5).map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">{act.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="capitalize">{act.skill}</span> · {act.partLabel} ·{' '}
                      {new Date(act.completedAt).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {act.scorePercent !== null ? `${act.scorePercent}%` : 'Completed'}
                    </div>
                    <div className="font-mono-tabular text-xs text-[#58CC02] font-semibold">+{act.xpEarned} XP</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
