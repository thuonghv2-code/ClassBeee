import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Clock,
  Flame,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppPage, PetifyStore } from '../types/petify';
import { apiGetRecommendations } from '../utils/api';
import { categorizeFlashcard, getTodayISO } from '../utils/sm2';
import {
  ACHIEVEMENT_CATALOG,
  getSkillStats,
  getWeeklyActivitySeries,
} from '../utils/storage';

interface ProgressPageProps {
  store: PetifyStore;
  onNavigate: (page: AppPage) => void;
}

export const ProgressPage: React.FC<ProgressPageProps> = ({ store, onNavigate }) => {
  const [loadingRec, setLoadingRec] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [aiRecommendations, setAiRecommendations] = useState<{
    headline: string;
    recommendations: { skill: string; message: string; suggestedAction: string }[];
    dailyPlan: { minutes: number; task: string; targetPage: string }[];
  } | null>(null);

  const todayISO = getTodayISO();
  const listening = getSkillStats(store, 'listening');
  const speaking = getSkillStats(store, 'speaking');
  const reading = getSkillStats(store, 'reading');
  const writing = getSkillStats(store, 'writing');

  const totalStudyMinutes = useMemo(() => {
    const sumSec = Object.values(store.dailyStudySecondsByDate).reduce((a, b) => a + b, 0);
    return Math.round(sumSec / 60);
  }, [store.dailyStudySecondsByDate]);

  const weeklySeries = useMemo(() => getWeeklyActivitySeries(store), [store]);

  const radarData = [
    { skill: 'Listening', score: listening.averagePercent ?? 0 },
    { skill: 'Speaking', score: speaking.averagePercent ?? 0 },
    { skill: 'Reading', score: reading.averagePercent ?? 0 },
    { skill: 'Writing', score: writing.averagePercent ?? 0 },
  ];

  const scoreHistoryData = useMemo(() => {
    return [...store.activities]
      .filter((a) => a.scorePercent !== null)
      .slice(0, 12)
      .reverse()
      .map((a, idx) => ({
        name: `#${idx + 1}`,
        score: a.scorePercent,
        label: `${a.skill.toUpperCase()} (${a.scorePercent}%)`,
      }));
  }, [store.activities]);

  const vocabStats = useMemo(() => {
    let mastered = 0,
      learning = 0,
      difficult = 0,
      isNew = 0,
      due = 0;
    for (const c of store.flashcards) {
      const cat = categorizeFlashcard(c, todayISO);
      if (cat.isDueToday) due++;
      if (cat.isMastered) mastered++;
      else if (cat.isDifficult) difficult++;
      else if (cat.isNew) isNew++;
      else learning++;
    }
    return {
      due,
      mastered,
      pie: [
        { name: 'Mastered', value: mastered, color: '#58CC02' },
        { name: 'Learning', value: learning, color: '#1CB0F6' },
        { name: 'Difficult', value: difficult, color: '#FF4B4B' },
        { name: 'New', value: isNew, color: '#FFB020' },
      ].filter((d) => d.value > 0),
    };
  }, [store.flashcards, todayISO]);

  const recentMistakes = useMemo(
    () => store.activities.flatMap((a) => a.mistakeTags).slice(0, 10),
    [store.activities]
  );

  const handleGenerateRecommendations = async () => {
    setLoadingRec(true);
    setRecError(null);
    try {
      const res = await apiGetRecommendations({
        skillStats: {
          listening: { completedCount: listening.completedCount, averagePercent: listening.averagePercent, isAIEstimate: false },
          speaking: { completedCount: speaking.completedCount, averagePercent: speaking.averagePercent, isAIEstimate: true },
          reading: { completedCount: reading.completedCount, averagePercent: reading.averagePercent, isAIEstimate: false },
          writing: { completedCount: writing.completedCount, averagePercent: writing.averagePercent, isAIEstimate: true },
        },
        recentMistakes,
        dueFlashcardsCount: vocabStats.due,
        dailyGoalMinutes: store.settings.dailyGoalMinutes,
      });
      setAiRecommendations(res);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'Unable to generate personalized recommendations.');
    } finally {
      setLoadingRec(false);
    }
  };

  const assessedCount = [listening, speaking, reading, writing].filter((s) => s.averagePercent !== null).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#1CB0F6]" />
            <span>My Progress Analytics</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Calculated exclusively from your real completed exercises. Objective scores (Reading/Listening) are separated from AI estimates (Speaking/Writing).
          </p>
        </div>
        <button
          type="button"
          disabled={loadingRec}
          onClick={handleGenerateRecommendations}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#58CC02] hover:bg-[#4eb802] text-white font-bold text-xs disabled:opacity-50"
        >
          {loadingRec ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{loadingRec ? 'Analysing...' : 'Get AI Study Recommendations'}</span>
        </button>
      </div>

      {recError && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {recError}
        </div>
      )}

      {aiRecommendations && (
        <div className="rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {aiRecommendations.headline}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {aiRecommendations.recommendations.map((r, i) => (
              <div key={i} className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                <div className="font-bold text-[#58CC02] uppercase">{r.skill}</div>
                <p className="text-slate-700 dark:text-slate-200">{r.message}</p>
                <div className="font-semibold text-[#1CB0F6] pt-1">{r.suggestedAction}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#1CB0F6]" />
            <span>Total Study Time</span>
          </div>
          <div className="font-mono-tabular text-2xl font-extrabold mt-1">{totalStudyMinutes} min</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#FF9500]" />
            <span>Learning Streak</span>
          </div>
          <div className="font-mono-tabular text-2xl font-extrabold mt-1">{store.streakDays} days</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#EC4899]" />
            <span>Vocabulary Mastered</span>
          </div>
          <div className="font-mono-tabular text-2xl font-extrabold mt-1">
            {vocabStats.mastered} / {store.flashcards.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="text-xs text-slate-500">Completed Lessons</div>
          <div className="font-mono-tabular text-2xl font-extrabold mt-1">{store.activities.length}</div>
        </div>
      </div>

      {/* Skill Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { name: 'Listening', stat: listening, type: 'Objective Score', color: '#1CB0F6' },
          { name: 'Reading', stat: reading, type: 'Objective Score', color: '#A855F7' },
          { name: 'Speaking', stat: speaking, type: 'AI Estimate', color: '#58CC02' },
          { name: 'Writing', stat: writing, type: 'AI Estimate', color: '#FF9500' },
        ].map((item) => (
          <div key={item.name} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{item.name}</span>
              <span>{item.type}</span>
            </div>
            <div className="font-mono-tabular text-xl font-extrabold mt-1" style={{ color: item.color }}>
              {item.stat.averagePercent !== null ? `${item.stat.averagePercent}%` : 'Not assessed yet'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {item.stat.completedCount} completed
            </div>
          </div>
        ))}
      </div>

      {/* 4 Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Four-Skill Radar Chart */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
            Four-Skill Balance
          </h2>
          {assessedCount === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 text-center px-6">
              Not assessed yet. Complete exercises in Listening, Speaking, Reading, or Writing to populate your real skill radar.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#CBD5E1" />
                  <PolarAngleAxis dataKey="skill" tick={{ fontSize: 12 }} />
                  <Radar name="Score %" dataKey="score" stroke="#58CC02" fill="#58CC02" fillOpacity={0.35} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 2. Weekly Activity Bar Chart */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
            Weekly Study Minutes
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="minutes" fill="#1CB0F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Score Improvement Line Chart */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
            Score Progression Over Time
          </h2>
          {scoreHistoryData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 text-center px-6">
              No scored activities recorded yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreHistoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="score" stroke="#A855F7" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 4. Vocabulary Mastery Chart */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
            Vocabulary Mastery Breakdown
          </h2>
          {vocabStats.pie.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No flashcards in your deck yet.
            </div>
          ) : (
            <div className="h-64 flex items-center justify-between">
              <div className="w-2/3 h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={vocabStats.pie} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={3}>
                      {vocabStats.pie.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-1/3 space-y-2 text-xs">
                {vocabStats.pie.map((p) => (
                  <div key={p.name} className="flex items-center justify-between">
                    <span className="font-semibold" style={{ color: p.color }}>
                      {p.name}
                    </span>
                    <span className="font-mono-tabular font-bold">{p.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Achievements Showcase */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
          <Award className="w-5 h-5 text-[#FFB020]" />
          <span>Achievement Badges ({Object.keys(store.unlockedAchievements).length} / {ACHIEVEMENT_CATALOG.length})</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {ACHIEVEMENT_CATALOG.map((badge) => {
            const unlockedAt = store.unlockedAchievements[badge.id];
            return (
              <div
                key={badge.id}
                className={`p-3.5 rounded-xl border text-xs ${
                  unlockedAt
                    ? 'bg-amber-50/70 dark:bg-amber-950/25 border-[#FFB020]'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 opacity-65'
                }`}
              >
                <div className="font-bold text-slate-900 dark:text-white">{badge.title}</div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">{badge.description}</p>
                <div className="mt-2 font-mono-tabular text-[11px] font-semibold text-[#FFB020]">
                  {unlockedAt ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}` : 'Locked'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Writing, Speaking, & Learning History Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold">Writing Revision History</h2>
            <button type="button" onClick={() => onNavigate('writing')} className="text-xs font-semibold text-[#FF9500] hover:underline">
              Open Workshop
            </button>
          </div>
          {Object.keys(store.writingHistory).length === 0 ? (
            <p className="text-xs text-slate-500">No writing submissions assessed yet.</p>
          ) : (
            <div className="space-y-2">
              {Object.values(store.writingHistory).map((w) => (
                <div key={w.taskId} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-100">{w.taskTitle}</div>
                    <div className="text-slate-500">{w.versions.length} assessed version(s)</div>
                  </div>
                  <div className="font-mono-tabular font-bold text-[#FF9500]">
                    {w.versions[w.versions.length - 1]
                      ? `${w.versions[w.versions.length - 1].totalScore}/20 (AI est.)`
                      : 'Draft'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold">Speaking Practice History</h2>
            <button type="button" onClick={() => onNavigate('speaking')} className="text-xs font-semibold text-[#58CC02] hover:underline">
              Open Studio
            </button>
          </div>
          {store.speakingHistory.length === 0 ? (
            <p className="text-xs text-slate-500">No speaking assessments completed yet.</p>
          ) : (
            <div className="space-y-2">
              {store.speakingHistory.slice(0, 5).map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-100">{s.scenarioTitle}</div>
                    <div className="text-slate-500">
                      {new Date(s.createdAt).toLocaleDateString()} · {s.audioEvaluated ? 'Audio analysed' : 'Text only'}
                    </div>
                  </div>
                  <div className="font-mono-tabular font-bold text-[#58CC02]">
                    {s.overallEstimateOutOf20 !== null ? `${s.overallEstimateOutOf20}/20 (AI est.)` : 'Partial'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
