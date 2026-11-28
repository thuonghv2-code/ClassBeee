import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Eye,
  GitCompare,
  Loader2,
  PenTool,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import { STARTER_WRITING_TASKS } from '../data/starterWriting';
import { getTopicName } from '../data/topics';
import {
  Flashcard,
  LearningMode,
  TopicId,
  WritingAssessment,
  WritingErrorCategory,
  WritingErrorItem,
  WritingSubmissionHistory,
  WritingTask,
} from '../types/petify';
import { apiWritingAssess } from '../utils/api';

interface WritingWorkshopPageProps {
  writingHistory: Record<string, WritingSubmissionHistory>;
  onUpdateDraft: (task: WritingTask, draftText: string, draftPlan: string) => void;
  onSaveAssessment: (task: WritingTask, assessment: WritingAssessment, mode: LearningMode, durationSeconds: number) => void;
  onAddFlashcard: (card: Omit<Flashcard, 'id' | 'createdAt' | 'easeFactor' | 'interval' | 'repetitions' | 'nextReviewDate' | 'lapses'>) => void;
}

const ERROR_STYLES: Record<
  WritingErrorCategory,
  { label: string; bg: string; badge: string }
> = {
  grammar: {
    label: 'Grammar',
    bg: 'bg-red-100 dark:bg-red-900/50 border-b-2 border-[#FF4B4B] text-red-950 dark:text-red-100',
    badge: 'text-[#FF4B4B]',
  },
  vocabulary: {
    label: 'Vocabulary & Word Choice',
    bg: 'bg-orange-100 dark:bg-orange-900/50 border-b-2 border-[#FF9500] text-orange-950 dark:text-orange-100',
    badge: 'text-[#FF9500]',
  },
  organisation: {
    label: 'Organisation & Cohesion',
    bg: 'bg-sky-100 dark:bg-sky-900/50 border-b-2 border-[#1CB0F6] text-sky-950 dark:text-sky-100',
    badge: 'text-[#1CB0F6]',
  },
  style: {
    label: 'Style & Register',
    bg: 'bg-purple-100 dark:bg-purple-900/50 border-b-2 border-[#A855F7] text-purple-950 dark:text-purple-100',
    badge: 'text-[#A855F7]',
  },
  spelling: {
    label: 'Spelling & Punctuation',
    bg: 'bg-amber-100 dark:bg-amber-900/50 border-b-2 border-[#FFB020] text-amber-950 dark:text-amber-100',
    badge: 'text-[#FFB020]',
  },
};

export const WritingWorkshopPage: React.FC<WritingWorkshopPageProps> = ({
  writingHistory,
  onUpdateDraft,
  onSaveAssessment,
  onAddFlashcard,
}) => {
  const [selectedTask, setSelectedTask] = useState<WritingTask>(STARTER_WRITING_TASKS[0]);
  const [mode, setMode] = useState<LearningMode>('practice');

  const historyForTask = writingHistory[selectedTask.id];
  const [planText, setPlanText] = useState<string>(historyForTask?.draftPlan || '');
  const [draftText, setDraftText] = useState<string>(historyForTask?.draftText || '');
  const [showPlan, setShowPlan] = useState(true);
  const [showGuidance, setShowGuidance] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeAssessment, setActiveAssessment] = useState<WritingAssessment | null>(
    historyForTask?.versions?.[historyForTask.versions.length - 1] || null
  );
  const [selectedError, setSelectedError] = useState<WritingErrorItem | null>(null);
  const [isEditingRevision, setIsEditingRevision] = useState<boolean>(
    !(historyForTask?.versions?.length)
  );
  const [showCompare, setShowCompare] = useState(false);
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [savedExpressions, setSavedExpressions] = useState<Record<string, boolean>>({});
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [secondsLeft, setSecondsLeft] = useState<number>(45 * 60);

  // Sync local state when task changes
  const handleSelectTask = (task: WritingTask) => {
    setSelectedTask(task);
    const h = writingHistory[task.id];
    setPlanText(h?.draftPlan || '');
    setDraftText(h?.draftText || '');
    const latest = h?.versions?.[h.versions.length - 1] || null;
    setActiveAssessment(latest);
    setIsEditingRevision(!latest);
    setSelectedError(null);
    setShowCompare(false);
    setShowModelAnswer(false);
    setErrorMsg(null);
    setStartedAt(Date.now());
    setSecondsLeft(45 * 60);
  };

  // Autosave draft gently after typing pause
  useEffect(() => {
    const id = window.setTimeout(() => {
      onUpdateDraft(selectedTask, draftText, planText);
    }, 900);
    return () => window.clearTimeout(id);
  }, [draftText, planText, selectedTask.id]);

  // Exam Mode 45-minute countdown
  useEffect(() => {
    if (mode !== 'exam' || !isEditingRevision) return;
    const t = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          if (draftText.trim().length >= 15) handleSubmitWriting();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [mode, isEditingRevision, selectedTask.id]);

  const wordCount = useMemo(
    () => draftText.trim().split(/\s+/).filter(Boolean).length,
    [draftText]
  );

  const handleSaveDraftClick = () => {
    onUpdateDraft(selectedTask, draftText, planText);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleSubmitWriting = async () => {
    setErrorMsg(null);
    if (draftText.trim().length < 15) {
      setErrorMsg('Please write at least a few sentences before submitting for AI feedback.');
      return;
    }

    setSubmitting(true);
    try {
      const nextVersion = (historyForTask?.versions?.length || 0) + 1;
      const result = await apiWritingAssess({
        taskId: selectedTask.id,
        taskTitle: selectedTask.title,
        part: selectedTask.part,
        promptText: selectedTask.promptText,
        bulletPoints: selectedTask.bulletPoints,
        text: draftText,
        versionNumber: nextVersion,
      });

      setActiveAssessment(result);
      setIsEditingRevision(false);
      setSelectedError(result.errors[0] || null);
      const elapsed = Math.max(30, Math.round((Date.now() - startedAt) / 1000));
      onSaveAssessment(selectedTask, result, mode, elapsed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to assess writing right now. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderHighlightedSubmission = (assessment: WritingAssessment) => {
    const text = assessment.text;
    const validErrors = assessment.errors.filter((e) => e.originalText && text.includes(e.originalText));
    if (validErrors.length === 0) {
      return <p className="whitespace-pre-line text-sm leading-7 text-slate-800 dark:text-slate-200">{text}</p>;
    }

    // Build non-overlapping highlight ranges
    type Segment = { text: string; error?: WritingErrorItem };
    let segments: Segment[] = [{ text }];

    for (const err of validErrors) {
      const nextSegments: Segment[] = [];
      let matchedOnce = false;
      for (const seg of segments) {
        if (seg.error || matchedOnce) {
          nextSegments.push(seg);
          continue;
        }
        const idx = seg.text.indexOf(err.originalText);
        if (idx === -1) {
          nextSegments.push(seg);
          continue;
        }
        matchedOnce = true;
        if (idx > 0) nextSegments.push({ text: seg.text.slice(0, idx) });
        nextSegments.push({ text: err.originalText, error: err });
        const after = seg.text.slice(idx + err.originalText.length);
        if (after) nextSegments.push({ text: after });
      }
      segments = nextSegments;
    }

    return (
      <p className="whitespace-pre-line text-sm leading-7 text-slate-800 dark:text-slate-200">
        {segments.map((seg, i) => {
          if (!seg.error) return <React.Fragment key={i}>{seg.text}</React.Fragment>;
          const st = ERROR_STYLES[seg.error.category] || ERROR_STYLES.grammar;
          return (
            <button
              key={i}
              type="button"
              onClick={() => setSelectedError(seg.error!)}
              className={`${st.bg} px-1 rounded cursor-pointer font-medium transition-opacity hover:opacity-85 inline`}
              title={`${st.label}: Click to inspect correction`}
            >
              {seg.text}
            </button>
          );
        })}
      </p>
    );
  };

  const versions = historyForTask?.versions || [];
  const firstVersion = versions[0] || null;

  return (
    <div className="space-y-6">
      {/* Header & Task Picker */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <PenTool className="w-6 h-6 text-[#FF9500]" />
              <span>Writing Workshop</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Cambridge B1 Part 1 Emails, Part 2 Articles & Stories, interactive error highlights, and version comparisons.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                mode === 'practice'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Practice Mode (Guidance)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('exam');
                setSecondsLeft(45 * 60);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                mode === 'exam'
                  ? 'bg-[#FFB020] text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Exam Mode (No Hints)
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
          {STARTER_WRITING_TASKS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTask(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                selectedTask.id === t.id
                  ? 'bg-[#FF9500] text-white border-[#FF9500]'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Prompt, Guidance (Practice Mode), & Planning Box */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {selectedTask.isOfficialFormat ? 'Unofficial Cambridge-style Writing' : 'Supplementary Writing Practice'}
              <span aria-hidden="true"> · </span>
              {getTopicName(selectedTask.topic)}
              <span aria-hidden="true"> · </span>
              Target: {selectedTask.targetWordCount.min}–{selectedTask.targetWordCount.max} words
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {selectedTask.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">{selectedTask.instructions}</p>

            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 text-sm whitespace-pre-line text-slate-800 dark:text-slate-100">
              {selectedTask.promptText}
            </div>

            <div className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
              <div className="font-bold">Checklist:</div>
              {selectedTask.bulletPoints.map((bp, i) => (
                <div key={i}>• {bp}</div>
              ))}
            </div>
          </div>

          {/* Planning Area */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
            <button
              type="button"
              onClick={() => setShowPlan((v) => !v)}
              className="w-full flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white"
            >
              <span>Planning Notes</span>
              <span className="text-xs text-[#FF9500]">{showPlan ? 'Hide' : 'Show'}</span>
            </button>
            {showPlan && (
              <textarea
                rows={3}
                value={planText}
                onChange={(e) => setPlanText(e.target.value)}
                placeholder="Jot down your paragraph ideas, key points, and useful linkers before writing..."
                className="mt-3 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF9500]"
              />
            )}
          </div>

          {/* Practice Mode Guidance */}
          {mode === 'practice' && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
              <button
                type="button"
                onClick={() => setShowGuidance((v) => !v)}
                className="w-full flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white"
              >
                <span>B1 Writing Support & Useful Language</span>
                <span className="text-xs text-[#FF9500]">{showGuidance ? 'Hide' : 'Show'}</span>
              </button>
              {showGuidance && (
                <div className="mt-3 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <div><strong>Vocabulary:</strong> {selectedTask.guidance.suggestedVocabulary.join(' · ')}</div>
                  <div><strong>Collocations:</strong> {selectedTask.guidance.collocations.join(' · ')}</div>
                  <div><strong>Linking Expressions:</strong> {selectedTask.guidance.linkingExpressions.join(' · ')}</div>
                  <div><strong>Grammar Focus:</strong> {selectedTask.guidance.grammarStructures.join(' · ')}</div>
                  <div>
                    <strong>Sentence Starters:</strong>
                    <ul className="mt-1 space-y-0.5">
                      {selectedTask.guidance.sentenceStarters.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: Editor or Assessment View */}
        <section className="lg:col-span-7 space-y-4">
          {isEditingRevision || !activeAssessment ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {versions.length > 0 ? `Revising Draft (Version ${versions.length + 1})` : 'Writing Editor'}
                  </span>
                  <span
                    className={`font-mono-tabular text-xs font-bold ${
                      wordCount >= selectedTask.targetWordCount.min && wordCount <= selectedTask.targetWordCount.max
                        ? 'text-[#58CC02]'
                        : 'text-slate-500'
                    }`}
                  >
                    {wordCount} words
                  </span>
                  {savedNotice && <span className="text-xs text-[#58CC02] font-semibold">Saved</span>}
                </div>

                {mode === 'exam' && (
                  <div className="px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 font-mono-tabular text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                    </span>
                  </div>
                )}
              </div>

              <textarea
                rows={12}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="Write your response here..."
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#FF9500]"
              />

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveDraftClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftText('');
                      setPlanText('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Start Again</span>
                  </button>
                  {activeAssessment && (
                    <button
                      type="button"
                      onClick={() => setIsEditingRevision(false)}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline px-2"
                    >
                      View Previous Feedback
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitWriting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF9500] hover:bg-amber-600 text-white font-bold text-sm disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>
                    {submitting
                      ? 'Assessing Writing...'
                      : versions.length > 0
                      ? 'Submit Revised Version'
                      : 'Submit for Feedback'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            /* Assessment & Interactive Error Correction View */
            <div className="space-y-5">
              {/* Top Score Summary & Revision Actions */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Unofficial AI Practice Assessment · Version {activeAssessment.versionNumber} · {activeAssessment.wordCount} words
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                      Score: {activeAssessment.totalScore} / 20
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {versions.length > 1 && (
                      <select
                        value={activeAssessment.id}
                        onChange={(e) => {
                          const found = versions.find((v) => v.id === e.target.value);
                          if (found) {
                            setActiveAssessment(found);
                            setSelectedError(found.errors[0] || null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                      >
                        {versions.map((v) => (
                          <option key={v.id} value={v.id}>
                            Version {v.versionNumber} ({v.totalScore}/20)
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsEditingRevision(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF9500] text-white text-xs font-bold hover:bg-amber-600"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Edit My Writing</span>
                    </button>

                    {versions.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => setShowCompare((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        <span>{showCompare ? 'Hide Comparison' : 'Compare Versions'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 4 Cambridge Criteria */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      ['Content', activeAssessment.criteria.content, activeAssessment.criterionJustifications.content],
                      ['Communicative', activeAssessment.criteria.communicativeAchievement, activeAssessment.criterionJustifications.communicativeAchievement],
                      ['Organisation', activeAssessment.criteria.organisation, activeAssessment.criterionJustifications.organisation],
                      ['Language', activeAssessment.criteria.language, activeAssessment.criterionJustifications.language],
                    ] as const
                  ).map(([name, val, just]) => (
                    <div
                      key={name}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
                      title={just}
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{name}</div>
                      <div className="font-mono-tabular text-lg font-extrabold text-slate-900 dark:text-white">
                        {val} / 5
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-3">{just}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Side-by-Side Comparison View */}
              {showCompare && firstVersion && versions.length >= 2 && (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
                  <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Version 1 vs Version {activeAssessment.versionNumber}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <div className="font-bold mb-1">
                        Version 1 · Score: {firstVersion.totalScore}/20
                      </div>
                      <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-200">
                        {firstVersion.text}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900">
                      <div className="font-bold mb-1 text-[#58CC02]">
                        Version {activeAssessment.versionNumber} · Score: {activeAssessment.totalScore}/20
                      </div>
                      <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-200">
                        {activeAssessment.text}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive Highlighted Writing & Error Inspector */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Interactive Error Highlights (Click any highlight)
                  </h4>
                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                    {Object.entries(ERROR_STYLES).map(([key, st]) => (
                      <span key={key} className={st.badge}>
                        ● {st.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  {renderHighlightedSubmission(activeAssessment)}
                </div>

                {selectedError && (
                  <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 text-xs space-y-1.5">
                    <div className={`font-bold ${ERROR_STYLES[selectedError.category].badge}`}>
                      {ERROR_STYLES[selectedError.category].label}
                    </div>
                    <div>
                      <strong>Original:</strong> <span className="line-through text-red-600">{selectedError.originalText}</span> →{' '}
                      <strong>Suggested:</strong> <span className="font-semibold text-[#58CC02]">{selectedError.suggestion}</span>
                    </div>
                    <p><strong>Explanation:</strong> {selectedError.explanation}</p>
                    <p><strong>Rule:</strong> {selectedError.grammarRule}</p>
                    <p className="italic text-slate-600 dark:text-slate-300">
                      <strong>Example:</strong> {selectedError.exampleSentence}
                    </p>
                  </div>
                )}
              </div>

              {/* Ordered 5-Step Supportive Feedback */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 text-xs sm:text-sm">
                <div>
                  <h4 className="font-bold text-[#58CC02] mb-1">1. What You Did Well</h4>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                    {activeAssessment.feedbackOrdered.whatYouDidWell.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-[#FF9500] mb-1">2. Areas for Improvement</h4>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                    {activeAssessment.feedbackOrdered.areasForImprovement.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-[#1CB0F6] mb-1">3. How to Improve</h4>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                    {activeAssessment.feedbackOrdered.howToImprove.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-[#A855F7] mb-1.5">4. Useful Vocabulary and Structures</h4>
                  <div className="flex flex-wrap gap-2">
                    {activeAssessment.feedbackOrdered.usefulVocabularyAndStructures.map((expr) => (
                      <button
                        key={expr}
                        type="button"
                        disabled={savedExpressions[expr]}
                        onClick={() => {
                          onAddFlashcard({
                            word: expr,
                            partOfSpeech: 'writing expression',
                            ipa: '',
                            definition: `Recommended B1/B1+ expression for ${selectedTask.title}.`,
                            example: activeAssessment.modelAnswer.slice(0, 120),
                            collocations: [],
                            synonyms: [],
                            topic: getTopicName(selectedTask.topic as TopicId),
                            source: `Writing: ${selectedTask.title}`,
                          });
                          setSavedExpressions((p) => ({ ...p, [expr]: true }));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-800 text-pink-800 dark:text-pink-200 text-xs font-semibold hover:opacity-85 disabled:opacity-50"
                      >
                        <BookmarkPlus className="w-3 h-3" />
                        <span>{savedExpressions[expr] ? `${expr} (Saved)` : expr}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900">
                  <h4 className="font-bold text-emerald-900 dark:text-emerald-200 mb-1">5. Your Next Writing Goal</h4>
                  <p className="text-slate-700 dark:text-slate-200">{activeAssessment.feedbackOrdered.nextWritingGoal}</p>
                </div>

                {/* Model Answer (encourages revision first) */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  {!showModelAnswer ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Try revising your own draft with “Edit My Writing” first before viewing the model answer.
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowModelAnswer(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1CB0F6] hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Model Answer</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <div className="font-bold text-slate-900 dark:text-white text-xs">
                        Sample B1 Model Answer
                      </div>
                      <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {activeAssessment.modelAnswer}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
