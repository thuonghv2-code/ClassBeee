import React, { useState } from 'react';
import {
  Download,
  Moon,
  Settings as SettingsIcon,
  ShieldAlert,
  Sun,
  Trash2,
} from 'lucide-react';
import { DailyGoalMinutes, PetifyStore, UserSettings } from '../types/petify';

interface SettingsPageProps {
  store: PetifyStore;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onDeleteCategory: (category: 'speaking' | 'writing' | 'flashcards' | 'activities' | 'all') => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  store,
  onUpdateSettings,
  onDeleteCategory,
}) => {
  const [pendingDelete, setPendingDelete] = useState<'speaking' | 'writing' | 'flashcards' | 'activities' | 'all' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const s = store.settings;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petify-learning-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Your learning data has been exported as a JSON file.');
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    onDeleteCategory(pendingDelete);
    setStatusMessage(
      pendingDelete === 'all'
        ? 'All locally stored progress has been reset.'
        : `Cleared your ${pendingDelete} history successfully.`
    );
    setPendingDelete(null);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-slate-600 dark:text-slate-300" />
          <span>Settings & Accessibility</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Personalize your audio, study goals, theme, accessibility preferences, and local browser data.
        </p>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {statusMessage}
        </div>
      )}

      {/* Study Profile & Daily Goal */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Learning Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Student Name
            </label>
            <input
              type="text"
              value={s.studentName}
              maxLength={40}
              onChange={(e) => onUpdateSettings({ studentName: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Daily Learning Goal
            </label>
            <select
              value={s.dailyGoalMinutes}
              onChange={(e) => onUpdateSettings({ dailyGoalMinutes: Number(e.target.value) as DailyGoalMinutes })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value={5}>Casual · 5 minutes / day</option>
              <option value={15}>Regular · 15 minutes / day</option>
              <option value={30}>Serious · 30 minutes / day</option>
              <option value={45}>Intensive · 45 minutes / day</option>
            </select>
          </div>
        </div>
      </section>

      {/* Audio Preferences */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Audio & Pronunciation
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Preferred Audio Accent
            </label>
            <select
              value={s.preferredAccent}
              onChange={(e) => onUpdateSettings({ preferredAccent: e.target.value as 'British' | 'American' })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="British">British English</option>
              <option value="American">American English</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Preferred Voice
            </label>
            <select
              value={s.preferredVoiceGender}
              onChange={(e) => onUpdateSettings({ preferredVoiceGender: e.target.value as 'female' | 'male' })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="female">Female Voice</option>
              <option value="male">Male Voice</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Default Practice Speed
            </label>
            <select
              value={s.defaultAudioSpeed}
              onChange={(e) => onUpdateSettings({ defaultAudioSpeed: Number(e.target.value) as 0.75 | 1 | 1.25 | 1.5 })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value={0.75}>0.75x (Slower)</option>
              <option value={1}>1.0x (Normal)</option>
              <option value={1.25}>1.25x (Faster)</option>
              <option value={1.5}>1.5x (Fast)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Display & Accessibility */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Display & Accessibility
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Color Theme</div>
              <div className="text-xs text-slate-500">Switch between Light Mode and Dark Mode</div>
            </div>
            <div className="flex gap-1 bg-slate-200 dark:bg-slate-700 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 ${
                  s.theme === 'light' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 ${
                  s.theme === 'dark' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Interface Font Size</div>
              <div className="text-xs text-slate-500">Adjust overall reading comfort</div>
            </div>
            <div className="flex gap-1 bg-slate-200 dark:bg-slate-700 p-1 rounded-lg">
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onUpdateSettings({ fontSize: sz })}
                  className={`px-3 py-1.5 rounded text-xs font-semibold ${
                    s.fontSize === sz
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {sz === 'sm' ? 'Small' : sz === 'md' ? 'Medium' : 'Large'}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Sound Effects</div>
              <div className="text-xs text-slate-500">Subtle feedback chimes for answers and badges</div>
            </div>
            <input
              type="checkbox"
              checked={s.soundEffects}
              onChange={(e) => onUpdateSettings({ soundEffects: e.target.checked })}
              className="w-5 h-5 accent-[#58CC02]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Reduced Motion</div>
              <div className="text-xs text-slate-500">Disable decorative animations and confetti</div>
            </div>
            <input
              type="checkbox"
              checked={s.reducedMotion}
              onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
              className="w-5 h-5 accent-[#58CC02]"
            />
          </label>
        </div>
      </section>

      {/* Data Privacy & Deletion Controls */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Student Data & Privacy
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All progress, flashcards, and drafts are stored locally on this browser and device. Audio recordings are never permanently stored on our server.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1CB0F6] hover:bg-[#0ea5e9] text-white font-bold text-xs whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export Learning Data (JSON)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
          {(
            [
              ['speaking', 'Delete Speaking History'],
              ['writing', 'Delete Writing History'],
              ['flashcards', 'Reset Flashcards Deck'],
              ['activities', 'Delete Activity & Exam Results'],
              ['all', 'Reset All Progress'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPendingDelete(key)}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                key === 'all'
                  ? 'border-[#FF4B4B] text-[#FF4B4B] hover:bg-red-50 dark:hover:bg-red-950/30'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Confirmation Dialog */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center gap-2 text-[#FF4B4B] font-bold text-base">
              <ShieldAlert className="w-5 h-5" />
              <span>Confirm Deletion</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
              {pendingDelete === 'all'
                ? 'Are you sure you want to reset ALL locally stored PETify progress, XP, streaks, flashcards, and history? This cannot be undone.'
                : `Are you sure you want to delete your ${pendingDelete} data? This cannot be undone.`}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-[#FF4B4B] text-white text-sm font-bold"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
