import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { STARTER_READING_EXERCISES } from '../data/starterReading';
import { B1_TOPICS, getTopicName } from '../data/topics';
import {
  DifficultyLevel,
  Flashcard,
  LearningMode,
  ReadingExercise,
  ReadingPartType,
  TopicId,
  UserSettings,
  VocabularyItem,
} from '../types/petify';
import { apiExplainVocabulary, apiGenerateReading, speakWithBrowserFallback } from '../utils/api';

interface ReadingExplorerPageProps {
  settings: UserSettings;
  onCompleteActivity: (params: {
    skill: 'reading';
    title: string;
    partLabel: string;
    topic: TopicId;
    mode: LearningMode;
    scorePercent: number;
    xpEarned: number;
    durationSeconds: number;
    mistakeTags: string[];
  }) => void;
  onAddFlashcard: (card: Omit<Flashcard, 'id' | 'createdAt' | 'easeFactor' | 'interval' | 'repetitions' | 'nextReviewDate' | 'lapses'>) => void;
}

const READING_PARTS: { id: ReadingPartType; label: string; official: boolean }[] = [
  { id: 'part1', label: 'Part 1 · Short Texts & Signs (5 Qs)', official: true },
  { id: 'part2', label: 'Part 2 · Matching People (5 Qs)', official: true },
  { id: 'part3', label: 'Part 3 · Long Article MCQ (5 Qs)', official: true },
  { id: 'part4', label: 'Part 4 · Gapped Text (5 Qs)', official: true },
  { id: 'part5', label: 'Part 5 · Multiple-Choice Cloze (6 Qs)', official: true },
  { id: 'part6', label: 'Part 6 · Open Cloze (6 Qs)', official: true },
  { id: 'true-false', label: 'Supplementary · True or False', official: false },
  { id: 'matching-headings', label: 'Supplementary · Matching Headings', official: false },
  { id: 'vocab-context', label: 'Supplementary · Vocabulary in Context', official: false },
  { id: 'main-ideas', label: 'Supplementary · Reading for Main Ideas', official: false },
  { id: 'details', label: 'Supplementary · Reading for Details', official: false },
  { id: 'inferences', label: 'Supplementary · Making Inferences', official: false },
  { id: 'skimming', label: 'Supplementary · Skimming', official: false },
  { id: 'scanning', label: 'Supplementary · Scanning', official: false },
  { id: 'gap-filling', label: 'Supplementary · Gap Filling', official: false },
];

export const ReadingExplorerPage: React.FC<ReadingExplorerPageProps> = ({
  settings,
  onCompleteActivity,
  onAddFlashcard,
}) => {
  const [exercise, setExercise] = useState<ReadingExercise>(STARTER_READING_EXERCISES[2]); // Start with engaging Part 3 article
  const [mode, setMode] = useState<LearningMode>('practice');
  const [topic, setTopic] = useState<TopicId>('science-inventions');
  const [part, setPart] = useState<ReadingPartType>('part3');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('B1 Standard');

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [passageFontSize, setPassageFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [mobileTab, setMobileTab] = useState<'passage' | 'questions'>('passage');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  // Dictionary popup state (Practice mode only)
  const [lookupWord, setLookupWord] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<VocabularyItem | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [savedWords, setSavedWords] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (mode !== 'exam' || submitted) return;
    if (secondsLeft <= 0) {
      setSecondsLeft(exercise.durationMinutes * 60);
      return;
    }
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [mode, submitted, exercise.id]);

  const loadExercise = (ex: ReadingExercise) => {
    setExercise(ex);
    setAnswers({});
    setBookmarked({});
    setSubmitted(false);
    setShowConfirmSubmit(false);
    setStartedAt(Date.now());
    setSecondsLeft(ex.durationMinutes * 60);
    setLookupResult(null);
    setLookupWord(null);
    setGenError(null);
  };

  const handleGenerateAI = async () => {
    setGenerating(true);
    setGenError(null);
    try {
      const ex = await apiGenerateReading({
        topic,
        topicName: getTopicName(topic),
        part,
        difficulty,
      });
      loadExercise(ex);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Failed to generate AI reading exercise.');
    } finally {
      setGenerating(false);
    }
  };

  const handleLookupWord = async (rawToken: string, sentenceContext: string) => {
    if (mode === 'exam') return; // Disabled in Exam Mode
    const clean = rawToken.replace(/[^a-zA-Z'-]/g, '').trim();
    if (!clean || clean.length < 2) return;

    setLookupWord(clean);
    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);

    try {
      const localMatch = exercise.vocabulary.find((v) => v.word.toLowerCase() === clean.toLowerCase());
      if (localMatch) {
        setLookupResult(localMatch);
      } else {
        const res = await apiExplainVocabulary({
          word: clean,
          contextSentence: sentenceContext,
          topic: getTopicName(exercise.topic),
        });
        setLookupResult(res);
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not explain vocabulary right now.');
    } finally {
      setLookupLoading(false);
    }
  };

  const isAnswerCorrect = (q: ReadingExercise['questions'][number], val: string): boolean => {
    const norm = (s: string) => s.trim().toLowerCase();
    const u = norm(val || '');
    if (!u) return false;
    if (u === norm(q.correctAnswer)) return true;
    return (q.acceptableAnswers || []).some((a) => norm(a) === u);
  };

  const results = useMemo(() => {
    let correctCount = 0;
    const mistakeTags: string[] = [];
    for (const q of exercise.questions) {
      if (isAnswerCorrect(q, answers[q.id] || '')) {
        correctCount += 1;
      } else {
        mistakeTags.push(q.readingSkillTag || `Q${q.number}`);
      }
    }
    const total = exercise.questions.length;
    const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return { total, correctCount, percent, mistakeTags };
  }, [exercise, answers]);

  const handleSubmit = (auto = false) => {
    if (submitted) return;
    setSubmitted(true);
    setShowConfirmSubmit(false);
    const elapsed = Math.max(20, Math.round((Date.now() - startedAt) / 1000));
    const xp = 20 + results.correctCount * 6;
    onCompleteActivity({
      skill: 'reading',
      title: exercise.title,
      partLabel: exercise.part.toUpperCase(),
      topic: exercise.topic,
      mode,
      scorePercent: results.percent,
      xpEarned: auto ? Math.max(10, xp - 5) : xp,
      durationSeconds: elapsed,
      mistakeTags: Array.from(new Set(results.mistakeTags)).slice(0, 3),
    });
  };

  const handleSaveToFlashcards = (v: VocabularyItem) => {
    onAddFlashcard({
      word: v.word,
      partOfSpeech: v.partOfSpeech,
      ipa: v.ipa,
      definition: v.definition,
      example: v.example,
      collocations: v.collocations || [],
      synonyms: v.synonyms || [],
      topic: getTopicName(exercise.topic),
      source: `Reading: ${exercise.title}`,
    });
    setSavedWords((prev) => ({ ...prev, [v.word]: true }));
  };

  const evidenceQuotes = useMemo(
    () => (submitted ? exercise.questions.map((q) => q.evidenceQuote).filter((q) => q && q.length > 4) : []),
    [submitted, exercise.questions]
  );

  const renderInteractiveParagraph = (text: string) => {
    // Highlight evidence after submission, and make words clickable in Practice Mode
    if (submitted && evidenceQuotes.length > 0) {
      const escaped = evidenceQuotes.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
      const segments = text.split(regex);
      return (
        <span>
          {segments.map((seg, idx) => {
            const matched = escaped.some((e) => new RegExp(`^${e}$`, 'i').test(seg));
            if (matched) {
              return (
                <mark
                  key={idx}
                  className="bg-purple-100 dark:bg-purple-900/60 text-purple-950 dark:text-purple-100 px-1 rounded font-medium"
                >
                  {seg}
                </mark>
              );
            }
            return <React.Fragment key={idx}>{seg}</React.Fragment>;
          })}
        </span>
      );
    }

    if (mode === 'exam') {
      return <span className="whitespace-pre-line">{text}</span>;
    }

    // Practice Mode: clickable words for B1 dictionary lookup
    const tokens = text.split(/(\s+)/);
    return (
      <span>
        {tokens.map((tok, i) => {
          if (/^\s+$/.test(tok)) return <React.Fragment key={i}>{tok}</React.Fragment>;
          if (/^\[GAP|^\[____\]|\(\d+\)/.test(tok)) {
            return (
              <span key={i} className="font-mono-tabular font-bold text-[#A855F7]">
                {tok}
              </span>
            );
          }
          return (
            <button
              key={i}
              type="button"
              onClick={() => handleLookupWord(tok, text.slice(0, 260))}
              className="hover:bg-purple-100 dark:hover:bg-purple-900/50 hover:text-purple-900 dark:hover:text-purple-100 rounded px-0.5 transition-colors cursor-pointer text-left inline"
            >
              {tok}
            </button>
          );
        })}
      </span>
    );
  };

  const passageTextSizeClass =
    passageFontSize === 'lg' ? 'text-lg leading-8' : passageFontSize === 'sm' ? 'text-sm leading-6' : 'text-[15.5px] leading-7';

  return (
    <div className="space-y-6">
      {/* Controls & Generator */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-[#A855F7]" />
              <span>Reading Explorer</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Cambridge B1 Preliminary Reading Parts 1–6 with clickable B1 dictionary and evidence highlighting.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'practice'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Practice Mode
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('exam');
                setAnswers({});
                setSubmitted(false);
                setLookupResult(null);
                setSecondsLeft(exercise.durationMinutes * 60);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'exam'
                  ? 'bg-[#FFB020] text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Exam Mode
            </button>
          </div>
        </div>

        {/* Starter Pack Chips + Generator */}
        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Starter Cambridge-Style Reading Papers
            </div>
            <div className="flex flex-wrap gap-2">
              {STARTER_READING_EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => loadExercise(ex)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    exercise.id === ex.id
                      ? 'bg-[#A855F7] text-white border-[#A855F7]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {ex.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Topic</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as TopicId)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                {B1_TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Reading Task</label>
              <select
                value={part}
                onChange={(e) => setPart(e.target.value as ReadingPartType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                {READING_PARTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="B1 Foundation">B1 Foundation</option>
                <option value="B1 Standard">B1 Standard</option>
                <option value="B1 Challenge">B1 Challenge</option>
              </select>
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateAI}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#A855F7] hover:bg-[#9333ea] text-white font-semibold text-sm disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate AI Passage</span>
                </>
              )}
            </button>
          </div>
          {genError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {genError}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden flex gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
        <button
          type="button"
          onClick={() => setMobileTab('passage')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg ${
            mobileTab === 'passage' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Reading Passage
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('questions')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg ${
            mobileTab === 'questions' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Questions ({exercise.questions.length})
        </button>
      </div>

      {/* Desktop Split-Screen Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Panel: Passage */}
        <section
          className={`lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm ${
            mobileTab === 'questions' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {exercise.isOfficialFormat ? 'Unofficial Cambridge-style Practice' : 'Supplementary Reading Practice'}
                <span aria-hidden="true"> · </span>
                {getTopicName(exercise.topic)}
                <span aria-hidden="true"> · </span>
                {exercise.difficulty}
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                {exercise.title}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {mode === 'exam' && (
                <div className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-amber-800 dark:text-amber-200">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                  </span>
                </div>
              )}

              {/* Font Size Control */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPassageFontSize(sz)}
                    className={`px-2 py-1 text-xs font-bold rounded ${
                      passageFontSize === sz
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {sz === 'sm' ? 'A-' : sz === 'md' ? 'A' : 'A+'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {exercise.instructions}{' '}
            {mode === 'practice' && !submitted && (
              <span className="text-[#A855F7] font-semibold">
                Tip: Click any word in the text for a B1 dictionary explanation!
              </span>
            )}
          </p>

          {exercise.imageUrl && (
            <div className="mt-4 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-48">
              <img
                src={exercise.imageUrl}
                alt={exercise.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Passages with paragraph numbers */}
          <div className={`mt-5 space-y-5 ${passageTextSizeClass}`}>
            {exercise.passages.map((p, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="text-xs font-bold text-[#A855F7]">
                  {idx + 1}. {p.label}
                </div>
                <div className="text-slate-800 dark:text-slate-200">{renderInteractiveParagraph(p.text)}</div>
              </div>
            ))}
          </div>

          {/* Part 4 candidate sentences */}
          {exercise.extraSentences && exercise.extraSentences.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Candidate Sentences (A–H)</h3>
              {exercise.extraSentences.map((s) => (
                <div key={s.label} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-sm">
                  <span className="font-bold text-[#A855F7] mr-2">{s.label}.</span>
                  <span>{s.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Interactive B1 Vocabulary Dictionary Popup (Practice Mode only) */}
          {(lookupLoading || lookupResult || lookupError) && mode === 'practice' && (
            <div className="mt-6 rounded-2xl border border-purple-200 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/30 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="font-bold text-base text-slate-900 dark:text-white">
                  Dictionary Lookup: {lookupWord}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLookupResult(null);
                    setLookupError(null);
                    setLookupWord(null);
                  }}
                  aria-label="Close dictionary popup"
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {lookupLoading && (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-[#A855F7]" />
                  <span>Looking up B1 meaning in context...</span>
                </div>
              )}
              {lookupError && <p className="mt-2 text-xs text-red-600 dark:text-red-300">{lookupError}</p>}
              {lookupResult && (
                <div className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{lookupResult.partOfSpeech}</span>
                    <span className="font-mono-tabular text-slate-500">{lookupResult.ipa}</span>
                    <button
                      type="button"
                      onClick={() => speakWithBrowserFallback(lookupResult.word, settings.preferredAccent, 1)}
                      className="inline-flex items-center gap-1 text-[#A855F7] font-semibold hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Pronounce</span>
                    </button>
                  </div>
                  <p><strong>Simple Definition:</strong> {lookupResult.definition}</p>
                  {lookupResult.contextualMeaning && (
                    <p><strong>In this passage:</strong> {lookupResult.contextualMeaning}</p>
                  )}
                  <p className="italic text-slate-600 dark:text-slate-300">“{lookupResult.example}”</p>
                  {lookupResult.collocations?.length > 0 && (
                    <p><strong>Collocations:</strong> {lookupResult.collocations.join(', ')}</p>
                  )}
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={savedWords[lookupResult.word]}
                      onClick={() => handleSaveToFlashcards(lookupResult)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EC4899] text-white font-semibold text-xs hover:opacity-90 disabled:opacity-50"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>{savedWords[lookupResult.word] ? 'Added to Flashcards' : 'Add to Flashcards'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Panel: Questions & Navigator */}
        <section
          className={`lg:col-span-5 space-y-4 ${
            mobileTab === 'passage' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Question Navigator */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Question Navigator ({Object.values(answers).filter(Boolean).length}/{exercise.questions.length} answered)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {exercise.questions.map((q) => {
                const answered = Boolean(answers[q.id]);
                const isBookmarked = Boolean(bookmarked[q.id]);
                return (
                  <a
                    key={q.id}
                    href={`#rq-${q.id}`}
                    className={`w-8 h-8 rounded-lg font-mono-tabular text-xs font-bold flex items-center justify-center border transition-colors ${
                      submitted
                        ? isAnswerCorrect(q, answers[q.id] || '')
                          ? 'bg-emerald-50 border-[#58CC02] text-[#58CC02]'
                          : 'bg-red-50 border-[#FF4B4B] text-[#FF4B4B]'
                        : isBookmarked
                        ? 'bg-amber-50 border-[#FFB020] text-amber-700'
                        : answered
                        ? 'bg-[#A855F7] border-[#A855F7] text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {q.number}
                  </a>
                );
              })}
            </div>
          </div>

          {/* Question Cards */}
          {exercise.questions.map((q) => {
            const val = answers[q.id] || '';
            const correct = submitted ? isAnswerCorrect(q, val) : false;

            return (
              <div
                key={q.id}
                id={`rq-${q.id}`}
                className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 sm:p-5 shadow-sm ${
                  submitted
                    ? correct
                      ? 'border-[#58CC02]'
                      : 'border-[#FF4B4B]'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    <span className="font-mono-tabular text-[#A855F7] mr-1.5">Q{q.number}.</span>
                    {q.prompt}
                  </p>
                  {!submitted ? (
                    <button
                      type="button"
                      onClick={() => setBookmarked((b) => ({ ...b, [q.id]: !b[q.id] }))}
                      aria-label="Bookmark question"
                      className={`p-1 rounded-lg shrink-0 ${
                        bookmarked[q.id] ? 'text-[#FFB020]' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  ) : (
                    <span className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${correct ? 'text-[#58CC02]' : 'text-[#FF4B4B]'}`}>
                      {correct ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    </span>
                  )}
                </div>

                {/* Input by question type */}
                {q.type === 'open-cloze' ? (
                  <input
                    type="text"
                    disabled={submitted}
                    value={val}
                    onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                    placeholder="Type ONE word..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#A855F7]"
                  />
                ) : q.type === 'matching' || q.type === 'gap-sentence' ? (
                  <div className="flex flex-wrap gap-1.5">
                    {(q.options || ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']).map((opt) => {
                      const selected = val === opt;
                      const isRight = submitted && q.correctAnswer === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                            isRight
                              ? 'bg-emerald-50 border-[#58CC02] text-[#58CC02]'
                              : submitted && selected && !isRight
                              ? 'bg-red-50 border-[#FF4B4B] text-[#FF4B4B]'
                              : selected
                              ? 'bg-[#A855F7] border-[#A855F7] text-white'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(q.options || []).map((opt) => {
                      const letter = opt.match(/^([A-D])\./)?.[1] || opt;
                      const selected = val === letter;
                      const isRight = submitted && q.correctAnswer.toUpperCase() === letter.toUpperCase();
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((p) => ({ ...p, [q.id]: letter }))}
                          className={`w-full text-left px-3.5 py-2 rounded-xl border text-xs sm:text-sm transition-colors ${
                            isRight
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-[#58CC02] font-semibold'
                              : submitted && selected && !isRight
                              ? 'bg-red-50 dark:bg-red-950/30 border-[#FF4B4B]'
                              : selected
                              ? 'bg-purple-50 dark:bg-purple-950/40 border-[#A855F7] font-semibold'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {submitted && (
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
                    <div>
                      <strong>Answer:</strong> <span className="font-bold text-[#58CC02]">{q.correctAnswer}</span>{' '}
                      <span className="text-slate-400">· Skill: {q.readingSkillTag}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{q.explanation}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      <strong>Distractors:</strong> {q.distractorExplanation}
                    </p>
                    {q.paraphraseNote && (
                      <p className="text-purple-700 dark:text-purple-300">
                        <strong>Paraphrase:</strong> {q.paraphraseNote}
                      </p>
                    )}
                    <p className="text-slate-500 italic">Evidence in passage: “{q.evidenceQuote}”</p>
                  </div>
                )}
              </div>
            );
          })}

          {!submitted ? (
            <button
              type="button"
              onClick={() => {
                if (mode === 'exam') setShowConfirmSubmit(true);
                else handleSubmit(false);
              }}
              className="w-full py-3 rounded-xl bg-[#A855F7] hover:bg-[#9333ea] text-white font-bold text-sm transition-colors"
            >
              Submit Reading Answers
            </button>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <div className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Score: {results.correctCount} / {results.total} ({results.percent}%)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Supporting evidence has been highlighted inside the passage on the left.
              </p>
              <button
                type="button"
                onClick={() => loadExercise(exercise)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Exam Mode Confirmation Modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Submit Reading Paper?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
              You have answered {Object.values(answers).filter(Boolean).length} of {exercise.questions.length} questions.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Keep Checking
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                className="px-4 py-2 rounded-xl bg-[#A855F7] text-white text-sm font-bold"
              >
                Submit Paper
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
