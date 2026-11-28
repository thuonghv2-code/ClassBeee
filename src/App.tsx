import React, { useEffect, useState } from 'react';
import { Award, X } from 'lucide-react';
import { NavLayout } from './components/NavLayout';
import { ExamPracticePage } from './pages/ExamPracticePage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { HomePage } from './pages/HomePage';
import { ListeningLabPage } from './pages/ListeningLabPage';
import { ProgressPage } from './pages/ProgressPage';
import { ReadingExplorerPage } from './pages/ReadingExplorerPage';
import { SettingsPage } from './pages/SettingsPage';
import { SpeakingStudioPage } from './pages/SpeakingStudioPage';
import { WritingWorkshopPage } from './pages/WritingWorkshopPage';
import {
  AchievementBadge,
  AppPage,
  Flashcard,
  LearningMode,
  MockExamRecord,
  PetifyStore,
  SpeakingAssessment,
  TopicId,
  UserSettings,
  WritingAssessment,
  WritingTask,
} from './types/petify';
import { getTodayISO } from './utils/sm2';
import { playSoundEffect, triggerConfetti } from './utils/soundEffects';
import {
  appendMockExam,
  appendSpeakingAssessment,
  createInitialStore,
  createStarterFlashcards,
  loadStore,
  recordActivity,
  saveStore,
  upsertWritingHistory,
} from './utils/storage';

export default function App() {
  const [store, setStore] = useState<PetifyStore>(() => loadStore());
  const [currentPage, setCurrentPage] = useState<AppPage>('home');
  const [unlockedToast, setUnlockedToast] = useState<AchievementBadge | null>(null);

  // Persist to localStorage on every store change
  useEffect(() => {
    saveStore(store);
  }, [store]);

  // Sync Dark Mode and Reduced Motion classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', store.settings.theme === 'dark');
    root.classList.toggle('reduced-motion', store.settings.reducedMotion);
  }, [store.settings.theme, store.settings.reducedMotion]);

  const handleAchievementCelebration = (newlyUnlocked: AchievementBadge[], highScore = false) => {
    if (newlyUnlocked.length > 0) {
      setUnlockedToast(newlyUnlocked[0]);
      playSoundEffect('celebrate', store.settings.soundEffects);
      triggerConfetti(store.settings.reducedMotion);
    } else if (highScore) {
      playSoundEffect('success', store.settings.soundEffects);
      triggerConfetti(store.settings.reducedMotion);
    }
  };

  const handleCompleteSkillActivity = (params: {
    skill: 'listening' | 'reading';
    title: string;
    partLabel: string;
    topic: TopicId;
    mode: LearningMode;
    scorePercent: number;
    xpEarned: number;
    durationSeconds: number;
    mistakeTags: string[];
  }) => {
    setStore((prev) => {
      const { nextStore, newlyUnlocked } = recordActivity(prev, {
        ...params,
        isAIEstimate: false,
      });
      setTimeout(() => handleAchievementCelebration(newlyUnlocked, params.scorePercent >= 80), 0);
      return nextStore;
    });
  };

  const handleCompleteDailyChallenge = (xp: number) => {
    const today = getTodayISO();
    setStore((prev) => {
      if (prev.dailyChallengeCompletedDate === today) return prev;
      const { nextStore, newlyUnlocked } = recordActivity(
        { ...prev, dailyChallengeCompletedDate: today },
        {
          skill: 'reading',
          title: 'Daily B1 Challenge',
          partLabel: 'Daily Challenge',
          topic: 'mixed',
          mode: 'practice',
          scorePercent: 100,
          isAIEstimate: false,
          xpEarned: xp,
          durationSeconds: 60,
          mistakeTags: [],
        }
      );
      setTimeout(() => handleAchievementCelebration(newlyUnlocked, true), 0);
      return nextStore;
    });
  };

  const handleAddFlashcard = (
    card: Omit<Flashcard, 'id' | 'createdAt' | 'easeFactor' | 'interval' | 'repetitions' | 'nextReviewDate' | 'lapses'>
  ) => {
    setStore((prev) => {
      const exists = prev.flashcards.some(
        (c) => c.word.toLowerCase() === card.word.toLowerCase()
      );
      if (exists) return prev;
      const created: Flashcard = {
        ...card,
        id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        nextReviewDate: getTodayISO(),
        lapses: 0,
      };
      return { ...prev, flashcards: [created, ...prev.flashcards] };
    });
    playSoundEffect('flip', store.settings.soundEffects);
  };

  const handleReviewFlashcard = (updated: Flashcard, xpEarned: number) => {
    setStore((prev) => {
      const nextCards = prev.flashcards.map((c) => (c.id === updated.id ? updated : c));
      const { nextStore, newlyUnlocked } = recordActivity(
        { ...prev, flashcards: nextCards },
        {
          skill: 'flashcards',
          title: `Flashcard review: ${updated.word}`,
          partLabel: 'SM-2 Review',
          topic: 'mixed',
          mode: 'practice',
          scorePercent: null,
          isAIEstimate: false,
          xpEarned,
          durationSeconds: 15,
          mistakeTags: [],
        }
      );
      setTimeout(() => handleAchievementCelebration(newlyUnlocked, false), 0);
      return nextStore;
    });
    playSoundEffect('flip', store.settings.soundEffects);
  };

  const handleSaveSpeakingAssessment = (
    assessment: SpeakingAssessment,
    durationSeconds: number,
    mode: LearningMode
  ) => {
    const pct =
      assessment.overallEstimateOutOf20 !== null
        ? Math.round((assessment.overallEstimateOutOf20 / 20) * 100)
        : (() => {
            const vals = [
              assessment.criteria.grammarAndVocabulary,
              assessment.criteria.discourseManagement,
              assessment.criteria.interactiveCommunication,
            ].filter((v): v is number => v !== null);
            return vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / (vals.length * 5)) * 100) : null;
          })();

    setStore((prev) => {
      const withHistory = appendSpeakingAssessment(prev, assessment);
      const { nextStore, newlyUnlocked } = recordActivity(withHistory, {
        skill: 'speaking',
        title: assessment.scenarioTitle,
        partLabel: assessment.part.toUpperCase(),
        topic: assessment.topic as TopicId,
        mode,
        scorePercent: pct,
        isAIEstimate: true,
        xpEarned: 35,
        durationSeconds,
        mistakeTags: assessment.improvements.slice(0, 2),
      });
      setTimeout(() => handleAchievementCelebration(newlyUnlocked, (pct ?? 0) >= 75), 0);
      return nextStore;
    });
  };

  const handleUpdateWritingDraft = (task: WritingTask, draftText: string, draftPlan: string) => {
    setStore((prev) => {
      const existing = prev.writingHistory[task.id];
      return upsertWritingHistory(prev, {
        taskId: task.id,
        taskTitle: task.title,
        part: task.part,
        topic: task.topic,
        draftText,
        draftPlan,
        versions: existing?.versions || [],
        updatedAt: Date.now(),
      });
    });
  };

  const handleSaveWritingAssessment = (
    task: WritingTask,
    assessment: WritingAssessment,
    mode: LearningMode,
    durationSeconds: number
  ) => {
    setStore((prev) => {
      const existing = prev.writingHistory[task.id];
      const versions = [...(existing?.versions || []), assessment];
      const withHistory = upsertWritingHistory(prev, {
        taskId: task.id,
        taskTitle: task.title,
        part: task.part,
        topic: task.topic,
        draftText: assessment.text,
        draftPlan: existing?.draftPlan || '',
        versions,
        updatedAt: Date.now(),
      });
      const pct = Math.round((assessment.totalScore / 20) * 100);
      const { nextStore, newlyUnlocked } = recordActivity(withHistory, {
        skill: 'writing',
        title: `${task.title} (v${assessment.versionNumber})`,
        partLabel: task.part,
        topic: task.topic,
        mode,
        scorePercent: pct,
        isAIEstimate: true,
        xpEarned: assessment.versionNumber > 1 ? 45 : 35,
        durationSeconds,
        mistakeTags: assessment.errors.slice(0, 2).map((e) => e.category),
      });
      setTimeout(() => handleAchievementCelebration(newlyUnlocked, pct >= 75), 0);
      return nextStore;
    });
  };

  const handleSaveMockExam = (record: MockExamRecord) => {
    setStore((prev) => {
      const withExam = appendMockExam(prev, record);
      const { nextStore, newlyUnlocked } = recordActivity(withExam, {
        skill: 'mock-exam',
        title: record.title,
        partLabel: record.mode === 'full-mock' ? 'Full Mock' : 'Paper Mock',
        topic: 'mixed',
        mode: 'exam',
        scorePercent: record.overallAveragePercent,
        isAIEstimate: record.papersIncluded.some((p) => p === 'speaking' || p === 'writing'),
        xpEarned: record.mode === 'full-mock' ? 120 : 50,
        durationSeconds: 300,
        mistakeTags: [],
      });
      setTimeout(() => handleAchievementCelebration(newlyUnlocked, true), 0);
      return nextStore;
    });
  };

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleDeleteCategory = (category: 'speaking' | 'writing' | 'flashcards' | 'activities' | 'all') => {
    setStore((prev) => {
      if (category === 'all') return createInitialStore();
      if (category === 'speaking') return { ...prev, speakingHistory: [] };
      if (category === 'writing') return { ...prev, writingHistory: {} };
      if (category === 'flashcards') return { ...prev, flashcards: createStarterFlashcards() };
      return {
        ...prev,
        activities: [],
        mockExams: [],
        xp: 0,
        streakDays: 0,
        lastActiveDate: null,
        dailyStudySecondsByDate: {},
        unlockedAchievements: {},
      };
    });
  };

  return (
    <NavLayout currentPage={currentPage} onNavigate={setCurrentPage} store={store}>
      {currentPage === 'home' && (
        <HomePage
          store={store}
          onNavigate={setCurrentPage}
          onCompleteDailyChallenge={handleCompleteDailyChallenge}
        />
      )}

      {currentPage === 'listening' && (
        <ListeningLabPage
          settings={store.settings}
          onCompleteActivity={handleCompleteSkillActivity}
          onAddFlashcard={handleAddFlashcard}
        />
      )}

      {currentPage === 'speaking' && (
        <SpeakingStudioPage
          settings={store.settings}
          speakingHistory={store.speakingHistory}
          onSaveAssessment={handleSaveSpeakingAssessment}
          onAddFlashcard={handleAddFlashcard}
        />
      )}

      {currentPage === 'reading' && (
        <ReadingExplorerPage
          settings={store.settings}
          onCompleteActivity={handleCompleteSkillActivity}
          onAddFlashcard={handleAddFlashcard}
        />
      )}

      {currentPage === 'writing' && (
        <WritingWorkshopPage
          writingHistory={store.writingHistory}
          onUpdateDraft={handleUpdateWritingDraft}
          onSaveAssessment={handleSaveWritingAssessment}
          onAddFlashcard={handleAddFlashcard}
        />
      )}

      {currentPage === 'flashcards' && (
        <FlashcardsPage
          settings={store.settings}
          flashcards={store.flashcards}
          onReviewCard={handleReviewFlashcard}
          onCreateCard={handleAddFlashcard}
          onUpdateCard={(card) =>
            setStore((prev) => ({
              ...prev,
              flashcards: prev.flashcards.map((c) => (c.id === card.id ? card : c)),
            }))
          }
          onDeleteCard={(id) =>
            setStore((prev) => ({
              ...prev,
              flashcards: prev.flashcards.filter((c) => c.id !== id),
            }))
          }
        />
      )}

      {currentPage === 'exam' && (
        <ExamPracticePage
          settings={store.settings}
          store={store}
          onSaveMockExam={handleSaveMockExam}
        />
      )}

      {currentPage === 'progress' && (
        <ProgressPage store={store} onNavigate={setCurrentPage} />
      )}

      {currentPage === 'settings' && (
        <SettingsPage
          store={store}
          onUpdateSettings={handleUpdateSettings}
          onDeleteCategory={handleDeleteCategory}
        />
      )}

      {/* Achievement Toast */}
      {unlockedToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl bg-white dark:bg-slate-900 border-2 border-[#FFB020] shadow-xl p-4 flex items-start gap-3"
        >
          <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-[#FFB020]">
            <Award className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-[#FFB020]">Achievement Unlocked!</div>
            <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
              {unlockedToast.title}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{unlockedToast.description}</p>
          </div>
          <button
            type="button"
            onClick={() => setUnlockedToast(null)}
            aria-label="Dismiss achievement notification"
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </NavLayout>
  );
}
