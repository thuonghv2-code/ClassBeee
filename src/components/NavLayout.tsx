import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Flame,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  Menu,
  Mic,
  PenTool,
  Settings,
  User,
  X,
  Zap,
} from 'lucide-react';
import { AppPage, PetifyStore } from '../types/petify';
import { categorizeFlashcard, getTodayISO } from '../utils/sm2';
import { getLevelInfo, getTodayStudyMinutes } from '../utils/storage';
import { BuzzMascot } from './BuzzMascot';

interface NavLayoutProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  store: PetifyStore;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: React.ComponentType<{ className?: string }>; accent: string }[] = [
  { id: 'home', label: 'Home', icon: Home, accent: 'text-[#58CC02]' },
  { id: 'listening', label: 'Listening Lab', icon: Headphones, accent: 'text-[#1CB0F6]' },
  { id: 'speaking', label: 'Speaking Studio', icon: Mic, accent: 'text-[#58CC02]' },
  { id: 'reading', label: 'Reading Explorer', icon: BookOpen, accent: 'text-[#A855F7]' },
  { id: 'writing', label: 'Writing Workshop', icon: PenTool, accent: 'text-[#FF9500]' },
  { id: 'flashcards', label: 'Smart Flashcards', icon: Layers, accent: 'text-[#EC4899]' },
  { id: 'exam', label: 'Exam Practice', icon: GraduationCap, accent: 'text-[#FFB020]' },
  { id: 'progress', label: 'My Progress', icon: BarChart3, accent: 'text-[#1CB0F6]' },
  { id: 'settings', label: 'Settings', icon: Settings, accent: 'text-slate-500' },
];

export const NavLayout: React.FC<NavLayoutProps> = ({ currentPage, onNavigate, store, children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const todayISO = getTodayISO();
  const dueCount = store.flashcards.filter((c) => categorizeFlashcard(c, todayISO).isDueToday).length;
  const todayMinutes = getTodayStudyMinutes(store);
  const goalMinutes = store.settings.dailyGoalMinutes;
  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, goalMinutes)) * 100));
  const levelInfo = getLevelInfo(store.xp);

  const fontSizeClass =
    store.settings.fontSize === 'lg'
      ? 'text-[17px]'
      : store.settings.fontSize === 'sm'
      ? 'text-[14px]'
      : 'text-[15px]';

  const handleSelectPage = (page: AppPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
    setShowReminders(false);
    setShowProfile(false);
  };

  return (
    <div className={`min-h-screen flex bg-[#F7FAFC] dark:bg-slate-950 text-[#1F2937] dark:text-slate-100 ${fontSizeClass}`}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="px-5 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <BuzzMascot mood="happy" size={44} />
          <div className="min-w-0">
            <div className="font-display font-extrabold text-xl tracking-tight text-slate-900 dark:text-white leading-tight">
              PETify
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">Your Journey to B1</div>
          </div>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#58CC02]/12 text-slate-900 dark:text-white border border-[#58CC02]/40'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${active ? item.accent : 'text-slate-400 dark:text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              <span>Level {levelInfo.level} · {levelInfo.title}</span>
              <span className="font-mono-tabular text-[#58CC02]">{store.xp} XP</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-[#58CC02] rounded-full transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              Progress is saved locally on this device and browser.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleSelectPage('home')}
              className="lg:hidden font-display font-extrabold text-lg text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              PETify
            </button>
            <span className="hidden lg:inline text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              {NAV_ITEMS.find((n) => n.id === currentPage)?.label || 'PETify'}
            </span>
          </div>

          {/* Learning Metrics & Profile/Reminders */}
          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            {/* Learning Streak */}
            <div
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              title="Daily learning streak"
            >
              <Flame className={`w-4 h-4 ${store.streakDays > 0 ? 'text-[#FF9500]' : 'text-slate-400'}`} />
              <span className="font-mono-tabular">{store.streakDays}d</span>
            </div>

            {/* Total XP */}
            <div
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              title="Total Experience Points"
            >
              <Zap className="w-4 h-4 text-[#FFB020]" />
              <span className="font-mono-tabular">{store.xp} XP</span>
            </div>

            {/* Daily Goal Progress */}
            <button
              type="button"
              onClick={() => handleSelectPage('settings')}
              className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
              title="Daily goal progress (click to adjust in Settings)"
            >
              <span>Daily Goal</span>
              <div className="w-16 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div className="h-full bg-[#58CC02] rounded-full" style={{ width: `${goalPct}%` }} />
              </div>
              <span className="font-mono-tabular">{todayMinutes}/{goalMinutes}m</span>
            </button>

            {/* Reminder Popover Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowReminders((v) => !v);
                  setShowProfile(false);
                }}
                aria-label="Learning reminders"
                className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {dueCount > 0 && (
                  <span className="sr-only">{dueCount} flashcards due today</span>
                )}
              </button>

              {showReminders && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-4 z-50">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Study Reminders</h3>
                    <button
                      type="button"
                      onClick={() => setShowReminders(false)}
                      aria-label="Close reminders"
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <button
                      type="button"
                      onClick={() => handleSelectPage('flashcards')}
                      className="w-full text-left p-2.5 rounded-xl bg-pink-50/70 dark:bg-pink-950/30 border border-pink-200/70 dark:border-pink-900/50 hover:bg-pink-100/60 transition-colors"
                    >
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {dueCount} Flashcard{dueCount === 1 ? '' : 's'} Due Today
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        Review now to keep your memory strong.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectPage('home')}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors"
                    >
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Daily Goal: {todayMinutes} / {goalMinutes} minutes
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {todayMinutes >= goalMinutes
                          ? 'Daily target complete! Great consistency.'
                          : `${Math.max(1, goalMinutes - todayMinutes)} minutes left for today’s goal.`}
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Popover Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfile((v) => !v);
                  setShowReminders(false);
                }}
                aria-label="Student profile"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <User className="w-4 h-4 text-[#58CC02]" />
                <span className="hidden md:inline text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[110px] truncate">
                  {store.settings.studentName}
                </span>
              </button>

              {showProfile && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-4 z-50">
                  <div className="flex items-center gap-3 mb-3">
                    <BuzzMascot mood="happy" size={44} />
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{store.settings.studentName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Level {levelInfo.level} · {levelInfo.title}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <div className="flex justify-between">
                      <span>Completed Activities</span>
                      <span className="font-mono-tabular font-semibold">{store.activities.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Badges Earned</span>
                      <span className="font-mono-tabular font-semibold inline-flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-[#FFB020]" />
                        {Object.keys(store.unlockedAchievements).length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                      Independent learner mode — data is stored locally in this browser.
                    </p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectPage('progress')}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-[#58CC02] text-white text-xs font-semibold hover:bg-[#4eb802]"
                    >
                      My Progress
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectPage('settings')}
                      className="py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Settings
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-xl flex flex-col p-4 z-10">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <BuzzMascot mood="happy" size={38} />
                  <div>
                    <div className="font-display font-extrabold text-lg text-slate-900 dark:text-white">PETify</div>
                    <div className="text-[11px] text-slate-500">Practice. Progress. Pass.</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 py-3 space-y-1 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                        active
                          ? 'bg-[#58CC02]/12 text-slate-900 dark:text-white border border-[#58CC02]/40'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${active ? item.accent : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto pb-20 lg:pb-10">
          {children}
        </main>
      </div>
    </div>
  );
};
