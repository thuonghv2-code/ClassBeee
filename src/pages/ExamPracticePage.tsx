import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Headphones,
  Loader2,
  Mic,
  PenTool,
  Play,
} from 'lucide-react';
import { STARTER_LISTENING_EXERCISES } from '../data/starterListening';
import { STARTER_READING_EXERCISES } from '../data/starterReading';
import { STARTER_SPEAKING_SCENARIOS } from '../data/starterSpeaking';
import { STARTER_WRITING_TASKS } from '../data/starterWriting';
import {
  MockExamRecord,
  PetifyStore,
  SkillType,
  UserSettings,
} from '../types/petify';
import { apiSpeakingAssess, apiWritingAssess } from '../utils/api';
import { AudioPlayer } from '../components/AudioPlayer';
import { ListeningSceneArt } from '../components/ListeningSceneArt';

interface ExamPracticePageProps {
  settings: UserSettings;
  store: PetifyStore;
  onSaveMockExam: (record: MockExamRecord) => void;
}

const PAPER_INFO: {
  id: SkillType;
  title: string;
  parts: string;
  durationMinutes: number;
  weight: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  color: string;
}[] = [
  {
    id: 'reading',
    title: 'Reading Paper',
    parts: '6 parts · 32 questions',
    durationMinutes: 45,
    weight: '25%',
    icon: BookOpen,
    color: '#A855F7',
  },
  {
    id: 'writing',
    title: 'Writing Paper',
    parts: '2 parts · Email + Article/Story',
    durationMinutes: 45,
    weight: '25%',
    icon: PenTool,
    color: '#FF9500',
  },
  {
    id: 'listening',
    title: 'Listening Paper',
    parts: '4 parts · 25 questions',
    durationMinutes: 30,
    weight: '25%',
    icon: Headphones,
    color: '#1CB0F6',
  },
  {
    id: 'speaking',
    title: 'Speaking Paper (AI Simulation)',
    parts: '4 parts · 10–12 min (simulated)',
    durationMinutes: 12,
    weight: '25%',
    icon: Mic,
    color: '#58CC02',
  },
];

export const ExamPracticePage: React.FC<ExamPracticePageProps> = ({
  settings,
  store,
  onSaveMockExam,
}) => {
  const [stage, setStage] = useState<'overview' | 'running' | 'results'>('overview');
  const [examModeType, setExamModeType] = useState<'single-paper' | 'full-mock'>('single-paper');
  const [paperQueue, setPaperQueue] = useState<SkillType[]>(['reading']);
  const [queueIdx, setQueueIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  // Paper Answers State
  const [readingAnswers, setReadingAnswers] = useState<Record<string, string>>({});
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, string>>({});
  const [writingPart1Text, setWritingPart1Text] = useState('');
  const [writingPart2Choice, setWritingPart2Choice] = useState<'article' | 'story'>('article');
  const [writingPart2Text, setWritingPart2Text] = useState('');
  const [speakingNotes, setSpeakingNotes] = useState<Record<string, string>>({});
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<MockExamRecord | null>(null);

  // Accumulate scores across papers in full-mock
  const [collectedScores, setCollectedScores] = useState<
    Partial<Record<SkillType, { percent: number; isAIEstimate: boolean; summary: string }>>
  >({});

  const activePaper: SkillType = paperQueue[queueIdx] || 'reading';

  const fullReadingQuestions = useMemo(
    () => STARTER_READING_EXERCISES.slice(0, 6).flatMap((ex) => ex.questions.map((q) => ({ ex, q }))),
    []
  );
  const fullListeningQuestions = useMemo(
    () => STARTER_LISTENING_EXERCISES.slice(0, 4).flatMap((ex) => ex.questions.map((q) => ({ ex, q }))),
    []
  );

  // Countdown timer
  useEffect(() => {
    if (stage !== 'running') return;
    const t = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          handleCompleteCurrentPaper();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [stage, queueIdx, activePaper]);

  const startExam = (papers: SkillType[], type: 'single-paper' | 'full-mock') => {
    setExamModeType(type);
    setPaperQueue(papers);
    setQueueIdx(0);
    setCollectedScores({});
    setReadingAnswers({});
    setListeningAnswers({});
    setWritingPart1Text('');
    setWritingPart2Text('');
    setSpeakingNotes({});
    setGradeError(null);
    const firstInfo = PAPER_INFO.find((p) => p.id === papers[0]);
    setSecondsLeft((firstInfo?.durationMinutes || 30) * 60);
    setStage('running');
  };

  const handleCompleteCurrentPaper = async () => {
    setConfirmEndOpen(false);
    setGradeError(null);
    let paperScore: { percent: number; isAIEstimate: boolean; summary: string } | null = null;

    if (activePaper === 'reading') {
      let correct = 0;
      for (const { q } of fullReadingQuestions) {
        const u = (readingAnswers[q.id] || '').trim().toLowerCase();
        const ok =
          u === q.correctAnswer.trim().toLowerCase() ||
          (q.acceptableAnswers || []).some((a) => a.toLowerCase() === u);
        if (ok) correct++;
      }
      const pct = Math.round((correct / Math.max(1, fullReadingQuestions.length)) * 100);
      paperScore = {
        percent: pct,
        isAIEstimate: false,
        summary: `${correct}/${fullReadingQuestions.length} objective questions correct`,
      };
    } else if (activePaper === 'listening') {
      let correct = 0;
      for (const { q } of fullListeningQuestions) {
        const u = (listeningAnswers[q.id] || '').trim().toLowerCase();
        const ok =
          u === q.correctAnswer.trim().toLowerCase() ||
          (q.acceptableAnswers || []).some((a) => a.toLowerCase() === u);
        if (ok) correct++;
      }
      const pct = Math.round((correct / Math.max(1, fullListeningQuestions.length)) * 100);
      paperScore = {
        percent: pct,
        isAIEstimate: false,
        summary: `${correct}/${fullListeningQuestions.length} objective questions correct`,
      };
    } else if (activePaper === 'writing') {
      setGrading(true);
      try {
        const t1 = STARTER_WRITING_TASKS[0];
        const t2 = writingPart2Choice === 'article' ? STARTER_WRITING_TASKS[1] : STARTER_WRITING_TASKS[2];
        const scores: number[] = [];
        if (writingPart1Text.trim().length >= 15) {
          const r1 = await apiWritingAssess({
            taskId: t1.id,
            taskTitle: t1.title,
            part: t1.part,
            promptText: t1.promptText,
            bulletPoints: t1.bulletPoints,
            text: writingPart1Text,
            versionNumber: 1,
          });
          scores.push(r1.totalScore);
        }
        if (writingPart2Text.trim().length >= 15) {
          const r2 = await apiWritingAssess({
            taskId: t2.id,
            taskTitle: t2.title,
            part: t2.part,
            promptText: t2.promptText,
            bulletPoints: t2.bulletPoints,
            text: writingPart2Text,
            versionNumber: 1,
          });
          scores.push(r2.totalScore);
        }
        const pct =
          scores.length > 0
            ? Math.round((scores.reduce((a, b) => a + b, 0) / (scores.length * 20)) * 100)
            : 0;
        paperScore = {
          percent: pct,
          isAIEstimate: true,
          summary:
            scores.length > 0
              ? `Assessed ${scores.length}/2 tasks (AI practice estimate)`
              : 'Submitted blank (0/2 tasks written)',
        };
      } catch (err) {
        setGrading(false);
        setGradeError(err instanceof Error ? err.message : 'AI grading failed for Writing.');
        return;
      }
      setGrading(false);
    } else if (activePaper === 'speaking') {
      setGrading(true);
      try {
        const combined = Object.values(speakingNotes).filter(Boolean).join('\n');
        if (combined.trim().length < 10) {
          paperScore = {
            percent: 0,
            isAIEstimate: true,
            summary: 'No spoken/written response submitted (Audio pronunciation: Not assessed)',
          };
        } else {
          const res = await apiSpeakingAssess({
            scenarioId: 'mock-speaking',
            scenarioTitle: 'Mock Speaking Simulation (Parts 1–4)',
            part: 'part1',
            topic: 'daily-life',
            promptQuestion: 'Cambridge B1 Speaking 4-part simulation',
            transcriptHistory: [{ role: 'student', text: combined }],
          });
          const validVals = [
            res.criteria.grammarAndVocabulary,
            res.criteria.discourseManagement,
            res.criteria.interactiveCommunication,
          ].filter((v): v is number => v !== null);
          const pct =
            validVals.length > 0
              ? Math.round((validVals.reduce((a, b) => a + b, 0) / (validVals.length * 5)) * 100)
              : 0;
          paperScore = {
            percent: pct,
            isAIEstimate: true,
            summary: `Text-based communicative estimate (${pct}%). Note: Use Speaking Studio with mic for audio pronunciation scoring.`,
          };
        }
      } catch (err) {
        setGrading(false);
        setGradeError(err instanceof Error ? err.message : 'AI grading failed for Speaking.');
        return;
      }
      setGrading(false);
    }

    const updatedScores = {
      ...collectedScores,
      [activePaper]: paperScore!,
    };
    setCollectedScores(updatedScores);

    if (queueIdx + 1 < paperQueue.length) {
      const nextPaper = paperQueue[queueIdx + 1];
      const nextInfo = PAPER_INFO.find((p) => p.id === nextPaper);
      setQueueIdx(queueIdx + 1);
      setSecondsLeft((nextInfo?.durationMinutes || 30) * 60);
    } else {
      // Finish Exam
      const vals = Object.values(updatedScores).map((s) => s!.percent);
      const avg = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
      const revisionPlan: string[] = [];
      (Object.entries(updatedScores) as [SkillType, { percent: number }][]).forEach(([sk, info]) => {
        if (info.percent < 65) {
          revisionPlan.push(`Focus on ${sk.toUpperCase()} (${info.percent}%): review mistakes and complete 2 Practice Mode tasks.`);
        } else {
          revisionPlan.push(`Maintain ${sk.toUpperCase()} (${info.percent}%): build speed and B1+ vocabulary.`);
        }
      });

      const record: MockExamRecord = {
        id: `mock-${Date.now()}`,
        title:
          examModeType === 'full-mock'
            ? 'Full Unofficial B1 Mock Examination'
            : `${PAPER_INFO.find((p) => p.id === paperQueue[0])?.title} Mock`,
        mode: examModeType,
        papersIncluded: paperQueue,
        scores: updatedScores,
        overallAveragePercent: avg,
        revisionPlan,
        completedAt: Date.now(),
      };
      setLatestResult(record);
      onSaveMockExam(record);
      setStage('results');
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Stage */}
      {stage === 'overview' && (
        <>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <GraduationCap className="w-6 h-6 text-[#FFB020]" />
                  <span>Exam Practice Center</span>
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
                  Timed, strict-mode Cambridge B1 Preliminary simulations. All papers are unofficial practice materials and never replace official Cambridge examinations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => startExam(['reading', 'writing', 'listening', 'speaking'], 'full-mock')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FFB020] hover:bg-amber-500 text-slate-900 font-extrabold text-sm transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                <span>Start Full 4-Paper Mock Exam</span>
              </button>
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Important Examination Notice:</strong> Each skill represents 25% of the exam. Raw practice percentages and AI-estimated Writing/Speaking scores are unofficial practice indicators—not official Cambridge English Scale scores—and do not guarantee passing the official test. AI-based Speaking simulates rather than replaces a live paired exam.
              </span>
            </div>
          </div>

          {/* 4 Individual Exam Papers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PAPER_INFO.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Weight: {p.weight} · {p.durationMinutes} min
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                        {p.title}
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{p.parts}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <Icon className="w-6 h-6" style={{ color: p.color }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startExam([p.id], 'single-paper')}
                    className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs text-slate-800 dark:text-slate-100 transition-colors"
                  >
                    Start {p.title} ({p.durationMinutes}m)
                  </button>
                </div>
              );
            })}
          </div>

          {/* Previous Mock Exams */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-3">
              Previous Mock Examinations
            </h2>
            {store.mockExams.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No mock exams completed yet. Start an individual paper or full mock exam above!
              </p>
            ) : (
              <div className="space-y-2.5">
                {store.mockExams.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{m.title}</div>
                      <div className="text-xs text-slate-500">
                        {new Date(m.completedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · Papers:{' '}
                        {m.papersIncluded.join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular font-extrabold text-[#FFB020]">
                        {m.overallAveragePercent !== null ? `${m.overallAveragePercent}% avg` : 'Completed'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLatestResult(m);
                          setStage('results');
                        }}
                        className="text-xs font-semibold text-[#1CB0F6] hover:underline"
                      >
                        View Analysis
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Running Exam Stage */}
      {stage === 'running' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4 sticky top-16 z-20">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Exam Mode · Paper {queueIdx + 1} of {paperQueue.length} · Hints & Dictionary Disabled
              </div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {PAPER_INFO.find((p) => p.id === activePaper)?.title}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 font-mono-tabular font-bold text-sm text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>
                  {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                </span>
              </div>
              <button
                type="button"
                disabled={grading}
                onClick={() => setConfirmEndOpen(true)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90"
              >
                {queueIdx + 1 < paperQueue.length ? 'Finish Paper & Continue' : 'Submit Exam'}
              </button>
            </div>
          </div>

          {gradeError && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {gradeError}
            </div>
          )}

          {grading && (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <Loader2 className="w-8 h-8 animate-spin text-[#FFB020] mx-auto" />
              <div className="font-bold text-slate-900 dark:text-white">Assessing Paper...</div>
            </div>
          )}

          {!grading && activePaper === 'reading' && (
            <div className="space-y-6">
              {STARTER_READING_EXERCISES.slice(0, 6).map((ex) => (
                <div key={ex.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{ex.title}</h3>
                  <div className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                    {ex.passages.map((p, i) => (
                      <div key={i}>
                        <div className="text-xs font-bold text-[#A855F7]">{p.label}</div>
                        <p className="whitespace-pre-line">{p.text}</p>
                      </div>
                    ))}
                  </div>
                  {ex.extraSentences && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-1 text-xs">
                      {ex.extraSentences.map((s) => (
                        <div key={s.label}>
                          <strong>{s.label}.</strong> {s.text}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {ex.questions.map((q) => (
                      <div key={q.id} className="space-y-1.5">
                        <div className="text-xs font-bold">
                          Q{q.number}. {q.prompt}
                        </div>
                        {q.type === 'open-cloze' ? (
                          <input
                            type="text"
                            value={readingAnswers[q.id] || ''}
                            onChange={(e) => setReadingAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                            placeholder="One word..."
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                          />
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {(q.options || ['A', 'B', 'C', 'D']).map((opt) => {
                              const letter = opt.match(/^([A-H])\./)?.[1] || opt;
                              const selected = readingAnswers[q.id] === letter;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setReadingAnswers((p) => ({ ...p, [q.id]: letter }))}
                                  className={`px-3 py-1.5 rounded-lg border text-xs ${
                                    selected
                                      ? 'bg-[#A855F7] text-white border-[#A855F7] font-bold'
                                      : 'border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!grading && activePaper === 'listening' && (
            <div className="space-y-6">
              {STARTER_LISTENING_EXERCISES.slice(0, 4).map((ex) => (
                <div key={ex.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{ex.title}</h3>
                  <AudioPlayer
                    exerciseId={ex.id}
                    scriptLines={ex.scriptLines}
                    plainText={ex.transcript}
                    mode="exam"
                    accent={settings.preferredAccent}
                    voiceGender={settings.preferredVoiceGender}
                    defaultSpeed={1}
                  />
                  <div className="space-y-3">
                    {ex.questions.map((q) => (
                      <div key={q.id} className="space-y-2">
                        <div className="text-xs font-bold">
                          Q{q.number}. {q.prompt}
                        </div>
                        {q.type === 'picture-mcq' && q.visualOptions ? (
                          <div className="grid grid-cols-3 gap-2">
                            {q.visualOptions.map((vo) => (
                              <button
                                key={vo.label}
                                type="button"
                                onClick={() => setListeningAnswers((p) => ({ ...p, [q.id]: vo.label }))}
                                className={`p-2 rounded-xl border ${
                                  listeningAnswers[q.id] === vo.label
                                    ? 'border-[#1CB0F6] bg-sky-50 dark:bg-sky-950/30'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <div className="text-xs font-bold">{vo.label}</div>
                                <ListeningSceneArt sceneKey={vo.sceneKey} caption={vo.caption} />
                              </button>
                            ))}
                          </div>
                        ) : q.type === 'gap-fill' ? (
                          <input
                            type="text"
                            value={listeningAnswers[q.id] || ''}
                            onChange={(e) => setListeningAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                            placeholder="1–2 words or number..."
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                          />
                        ) : (
                          <div className="space-y-1.5">
                            {(q.options || []).map((opt) => {
                              const letter = opt.match(/^([A-C])\./)?.[1] || opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setListeningAnswers((p) => ({ ...p, [q.id]: letter }))}
                                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs ${
                                    listeningAnswers[q.id] === letter
                                      ? 'bg-[#1CB0F6] text-white border-[#1CB0F6] font-bold'
                                      : 'border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!grading && activePaper === 'writing' && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
                <h3 className="font-display font-bold text-base">Part 1 — Email (Compulsory, ~100 words)</h3>
                <p className="text-xs whitespace-pre-line bg-slate-50 dark:bg-slate-800 p-3 rounded-xl">
                  {STARTER_WRITING_TASKS[0].promptText}
                </p>
                <textarea
                  rows={7}
                  value={writingPart1Text}
                  onChange={(e) => setWritingPart1Text(e.target.value)}
                  placeholder="Write your Part 1 email (~100 words)..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                />
                <div className="text-xs font-mono-tabular text-slate-500">
                  {writingPart1Text.trim().split(/\s+/).filter(Boolean).length} words
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base">Part 2 — Choose Article or Story (~100 words)</h3>
                  <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setWritingPart2Choice('article')}
                      className={`px-3 py-1 rounded text-xs font-bold ${
                        writingPart2Choice === 'article' ? 'bg-white dark:bg-slate-700 shadow-sm' : ''
                      }`}
                    >
                      Article
                    </button>
                    <button
                      type="button"
                      onClick={() => setWritingPart2Choice('story')}
                      className={`px-3 py-1 rounded text-xs font-bold ${
                        writingPart2Choice === 'story' ? 'bg-white dark:bg-slate-700 shadow-sm' : ''
                      }`}
                    >
                      Story
                    </button>
                  </div>
                </div>
                <p className="text-xs whitespace-pre-line bg-slate-50 dark:bg-slate-800 p-3 rounded-xl">
                  {writingPart2Choice === 'article'
                    ? STARTER_WRITING_TASKS[1].promptText
                    : STARTER_WRITING_TASKS[2].promptText}
                </p>
                <textarea
                  rows={7}
                  value={writingPart2Text}
                  onChange={(e) => setWritingPart2Text(e.target.value)}
                  placeholder="Write your Part 2 response (~100 words)..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                />
                <div className="text-xs font-mono-tabular text-slate-500">
                  {writingPart2Text.trim().split(/\s+/).filter(Boolean).length} words
                </div>
              </div>
            </div>
          )}

          {!grading && activePaper === 'speaking' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200">
                Simulated individual exam prompts for Parts 1–4. For full microphone audio pronunciation feedback, practice in Speaking Studio.
              </div>
              {STARTER_SPEAKING_SCENARIOS.filter((s) => s.isOfficialFormat)
                .slice(0, 4)
                .map((sc) => (
                  <div key={sc.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
                    <h3 className="font-display font-bold text-base">{sc.title}</h3>
                    {sc.imageUrl && (
                      <img src={sc.imageUrl} alt={sc.title} referrerPolicy="no-referrer" className="w-full max-w-md h-44 object-cover rounded-xl" />
                    )}
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{sc.promptQuestion}</p>
                    <textarea
                      rows={3}
                      value={speakingNotes[sc.id] || ''}
                      onChange={(e) => setSpeakingNotes((p) => ({ ...p, [sc.id]: e.target.value }))}
                      placeholder="Write out your spoken response for this exam part..."
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Results Dashboard Stage */}
      {stage === 'results' && latestResult && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">
                  Unofficial Cambridge-style Mock Report · {new Date(latestResult.completedAt).toLocaleDateString()}
                </div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {latestResult.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStage('overview')}
                className="px-4 py-2 rounded-xl bg-[#FFB020] text-slate-900 font-bold text-xs"
              >
                Back to Exam Center
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {latestResult.papersIncluded.map((sk) => {
                const s = latestResult.scores[sk];
                return (
                  <div key={sk} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <div className="text-xs font-semibold capitalize text-slate-500">
                      {sk} {s?.isAIEstimate ? '(AI est.)' : '(Objective)'}
                    </div>
                    <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                      {s ? `${s.percent}%` : '—'}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{s?.summary}</div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 space-y-2">
              <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#58CC02]" />
                <span>Personalized Revision Plan</span>
              </div>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                {latestResult.revisionPlan.map((step, i) => (
                  <li key={i}>• {step}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmEndOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Submit {PAPER_INFO.find((p) => p.id === activePaper)?.title}?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
              {queueIdx + 1 < paperQueue.length
                ? 'You will immediately move to the next paper in your full mock exam.'
                : 'Your exam will be submitted and your unofficial results report will be generated.'}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Keep Working
              </button>
              <button
                type="button"
                onClick={handleCompleteCurrentPaper}
                className="px-4 py-2 rounded-xl bg-[#FFB020] text-slate-900 text-sm font-bold"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
