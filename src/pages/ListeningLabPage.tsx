import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { STARTER_LISTENING_EXERCISES } from '../data/starterListening';
import { B1_TOPICS, getTopicName } from '../data/topics';
import {
  DifficultyLevel,
  Flashcard,
  LearningMode,
  ListeningExercise,
  ListeningPartType,
  TopicId,
  UserSettings,
  VocabularyItem,
} from '../types/petify';
import { apiGenerateListening, speakWithBrowserFallback } from '../utils/api';
import { getTodayISO } from '../utils/sm2';
import { AudioPlayer } from '../components/AudioPlayer';
import { BuzzMascot } from '../components/BuzzMascot';
import { ListeningSceneArt } from '../components/ListeningSceneArt';

interface ListeningLabPageProps {
  settings: UserSettings;
  onCompleteActivity: (params: {
    skill: 'listening';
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

const PART_OPTIONS: { id: ListeningPartType; label: string; official: boolean }[] = [
  { id: 'part1', label: 'Part 1 · Pictures (7 Qs)', official: true },
  { id: 'part2', label: 'Part 2 · Short Dialogues (6 Qs)', official: true },
  { id: 'part3', label: 'Part 3 · Gap Filling (6 Qs)', official: true },
  { id: 'part4', label: 'Part 4 · Interview (6 Qs)', official: true },
  { id: 'dictation', label: 'Supplementary · Dictation', official: false },
  { id: 'true-false', label: 'Supplementary · True / False', official: false },
  { id: 'main-ideas', label: 'Supplementary · Main Ideas', official: false },
  { id: 'specific-info', label: 'Supplementary · Specific Info', official: false },
  { id: 'opinions', label: 'Supplementary · Opinions', official: false },
  { id: 'attitudes', label: 'Supplementary · Attitudes', official: false },
  { id: 'vocab-recognition', label: 'Supplementary · Vocabulary Recognition', official: false },
];

function diffDictationWords(userInput: string, target: string) {
  const clean = (s: string) =>
    s
      .trim()
      .replace(/[.,!?;:]+$/g, '')
      .split(/\s+/)
      .filter(Boolean);
  const targetWords = clean(target);
  const userWords = clean(userInput);

  const tokens: { text: string; status: 'correct' | 'incorrect' | 'missing' | 'extra' }[] = [];
  const maxLen = Math.max(targetWords.length, userWords.length);

  for (let i = 0; i < maxLen; i++) {
    const t = targetWords[i];
    const u = userWords[i];
    if (t && u) {
      if (t.toLowerCase() === u.toLowerCase()) {
        tokens.push({ text: u, status: 'correct' });
      } else {
        tokens.push({ text: `${u} (expected: ${t})`, status: 'incorrect' });
      }
    } else if (t && !u) {
      tokens.push({ text: `[missing: ${t}]`, status: 'missing' });
    } else if (!t && u) {
      tokens.push({ text: `[extra: ${u}]`, status: 'extra' });
    }
  }
  return tokens;
}

export const ListeningLabPage: React.FC<ListeningLabPageProps> = ({
  settings,
  onCompleteActivity,
  onAddFlashcard,
}) => {
  const [selectedExercise, setSelectedExercise] = useState<ListeningExercise>(STARTER_LISTENING_EXERCISES[0]);
  const [mode, setMode] = useState<LearningMode>('practice');
  const [topic, setTopic] = useState<TopicId>('daily-life');
  const [part, setPart] = useState<ListeningPartType>('part1');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('B1 Standard');
  const [accentOverride, setAccentOverride] = useState<'British' | 'American'>(settings.preferredAccent);
  const [voiceGender, setVoiceGender] = useState<'female' | 'male'>(settings.preferredVoiceGender);

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [savedWords, setSavedWords] = useState<Record<string, boolean>>({});

  // Countdown timer in Exam Mode
  useEffect(() => {
    if (mode !== 'exam' || submitted) return;
    if (secondsLeft <= 0) {
      setSecondsLeft(selectedExercise.durationMinutes * 60);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [mode, submitted, selectedExercise.id]);

  const loadExercise = (ex: ListeningExercise) => {
    setSelectedExercise(ex);
    setAnswers({});
    setSubmitted(false);
    setShowConfirmSubmit(false);
    setStartedAt(Date.now());
    setSecondsLeft(ex.durationMinutes * 60);
    setGenError(null);
  };

  const handleGenerateAI = async () => {
    setGenerating(true);
    setGenError(null);
    try {
      const ex = await apiGenerateListening({
        topic,
        topicName: getTopicName(topic),
        part,
        difficulty,
      });
      loadExercise(ex);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Failed to generate AI listening exercise.');
    } finally {
      setGenerating(false);
    }
  };

  const isAnswerCorrect = (q: ListeningExercise['questions'][number], userVal: string): boolean => {
    const norm = (s: string) => s.trim().toLowerCase().replace(/[.!?]+$/g, '');
    const u = norm(userVal || '');
    if (!u) return false;
    if (u === norm(q.correctAnswer)) return true;
    return (q.acceptableAnswers || []).some((a) => norm(a) === u);
  };

  const results = useMemo(() => {
    const total = selectedExercise.questions.length;
    let correctCount = 0;
    const mistakeTags: string[] = [];
    for (const q of selectedExercise.questions) {
      if (isAnswerCorrect(q, answers[q.id] || '')) {
        correctCount += 1;
      } else {
        mistakeTags.push(`Q${q.number} (${selectedExercise.part})`);
      }
    }
    const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return { total, correctCount, percent, mistakeTags };
  }, [selectedExercise, answers]);

  const handleSubmit = (auto = false) => {
    if (submitted) return;
    setSubmitted(true);
    setShowConfirmSubmit(false);
    const elapsed = Math.max(20, Math.round((Date.now() - startedAt) / 1000));
    const xp = 20 + results.correctCount * 6;
    onCompleteActivity({
      skill: 'listening',
      title: selectedExercise.title,
      partLabel: selectedExercise.part.toUpperCase(),
      topic: selectedExercise.topic,
      mode,
      scorePercent: results.percent,
      xpEarned: auto ? Math.max(10, xp - 5) : xp,
      durationSeconds: elapsed,
      mistakeTags: results.mistakeTags.slice(0, 3),
    });
  };

  const handleSaveVocab = (v: VocabularyItem) => {
    onAddFlashcard({
      word: v.word,
      partOfSpeech: v.partOfSpeech,
      ipa: v.ipa,
      definition: v.definition,
      example: v.example,
      collocations: v.collocations || [],
      synonyms: v.synonyms || [],
      topic: getTopicName(selectedExercise.topic),
      source: `Listening: ${selectedExercise.title}`,
    });
    setSavedWords((prev) => ({ ...prev, [v.word]: true }));
  };

  const renderHighlightedTranscript = () => {
    const text = selectedExercise.transcript;
    const quotes = selectedExercise.questions.map((q) => q.evidenceQuote).filter(Boolean);
    if (quotes.length === 0) return <p className="whitespace-pre-line text-sm leading-relaxed">{text}</p>;

    const escaped = quotes
      .map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .filter((q) => q.length > 4);
    if (escaped.length === 0) return <p className="whitespace-pre-line text-sm leading-relaxed">{text}</p>;

    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = text.split(regex);

    return (
      <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
        {parts.map((chunk, idx) => {
          const isMatch = escaped.some((e) => new RegExp(`^${e}$`, 'i').test(chunk));
          return isMatch ? (
            <mark
              key={idx}
              className="bg-sky-100 dark:bg-sky-900/60 text-sky-950 dark:text-sky-100 px-1 rounded font-medium"
            >
              {chunk}
            </mark>
          ) : (
            <React.Fragment key={idx}>{chunk}</React.Fragment>
          );
        })}
      </p>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switch */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BuzzMascot mood="listening" size={56} />
            <div>
              <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Headphones className="w-6 h-6 text-[#1CB0F6]" />
                <span>Listening Lab</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Cambridge B1 Preliminary Listening Parts 1–4 and targeted comprehension drills.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('practice');
                setSubmitted(false);
              }}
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
                setSecondsLeft(selectedExercise.durationMinutes * 60);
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

        {/* Starter Pack Selector + AI Generator Controls */}
        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Built-in Starter Exercises (Ready Immediately)
            </div>
            <div className="flex flex-wrap gap-2">
              {STARTER_LISTENING_EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => loadExercise(ex)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    selectedExercise.id === ex.id
                      ? 'bg-[#1CB0F6] text-white border-[#1CB0F6]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {ex.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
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
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Task Format</label>
              <select
                value={part}
                onChange={(e) => setPart(e.target.value as ListeningPartType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                {PART_OPTIONS.map((p) => (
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

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Accent Style</label>
              <select
                value={accentOverride}
                onChange={(e) => setAccentOverride(e.target.value as 'British' | 'American')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="British">British English</option>
                <option value="American">American English</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Speaker Voice</label>
              <select
                value={voiceGender}
                onChange={(e) => setVoiceGender(e.target.value as 'female' | 'male')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="female">Female Voice</option>
                <option value="male">Male Voice</option>
              </select>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateAI}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1CB0F6] hover:bg-[#0ea5e9] text-white font-semibold text-sm disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate AI Task</span>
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

      {/* Active Exercise Banner & Exam Timer */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {selectedExercise.isOfficialFormat ? 'Unofficial Cambridge-style Practice' : 'Supplementary Listening Activity'}
              <span aria-hidden="true"> · </span>
              {getTopicName(selectedExercise.topic)}
              <span aria-hidden="true"> · </span>
              {selectedExercise.difficulty}
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
              {selectedExercise.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{selectedExercise.instructions}</p>
          </div>

          {mode === 'exam' && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2 text-amber-800 dark:text-amber-200 font-mono-tabular font-bold text-sm shrink-0">
              <Clock className="w-4 h-4" />
              <span>
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </span>
            </div>
          )}
        </div>

        <div className="mt-4">
          <AudioPlayer
            exerciseId={selectedExercise.id}
            scriptLines={selectedExercise.scriptLines}
            plainText={selectedExercise.transcript}
            mode={mode}
            accent={accentOverride}
            voiceGender={voiceGender}
            defaultSpeed={settings.defaultAudioSpeed}
          />
        </div>

        {!submitted && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Transcript is hidden until you submit your answers so you can train real listening comprehension.
          </p>
        )}
      </div>

      {/* Questions List */}
      <div className="space-y-4">
        {selectedExercise.questions.map((q) => {
          const userVal = answers[q.id] || '';
          const correct = submitted ? isAnswerCorrect(q, userVal) : false;

          return (
            <div
              key={q.id}
              className={`rounded-2xl bg-white dark:bg-slate-900 border p-5 shadow-sm ${
                submitted
                  ? correct
                    ? 'border-[#58CC02]'
                    : 'border-[#FF4B4B]'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <h3 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
                  <span className="font-mono-tabular text-[#1CB0F6] mr-2">Q{q.number}.</span>
                  {q.prompt}
                </h3>
                {submitted && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                      correct ? 'text-[#58CC02]' : 'text-[#FF4B4B]'
                    }`}
                  >
                    {correct ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    <span>{correct ? 'Correct' : 'Review'}</span>
                  </span>
                )}
              </div>

              {/* Part 1 Picture Options */}
              {q.type === 'picture-mcq' && q.visualOptions && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {q.visualOptions.map((vo) => {
                    const selected = userVal === vo.label;
                    const isRight = submitted && q.correctAnswer === vo.label;
                    return (
                      <button
                        key={vo.label}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: vo.label }))}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          isRight
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-[#58CC02]'
                            : submitted && selected && !isRight
                            ? 'bg-red-50 dark:bg-red-950/30 border-[#FF4B4B]'
                            : selected
                            ? 'bg-sky-50 dark:bg-sky-950/40 border-[#1CB0F6] ring-2 ring-[#1CB0F6]/20'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                          Option {vo.label}
                        </div>
                        <ListeningSceneArt sceneKey={vo.sceneKey} caption={vo.caption} />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Standard MCQ / True-False */}
              {(q.type === 'mcq' || q.type === 'true-false') && q.options && (
                <div className="space-y-2">
                  {q.options.map((opt) => {
                    const letter = opt.match(/^([A-C])\./)?.[1] || opt;
                    const selected = userVal === letter;
                    const isRight = submitted && q.correctAnswer.toUpperCase() === letter.toUpperCase();
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: letter }))}
                        className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-colors ${
                          isRight
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-[#58CC02] font-semibold'
                            : submitted && selected && !isRight
                            ? 'bg-red-50 dark:bg-red-950/30 border-[#FF4B4B]'
                            : selected
                            ? 'bg-sky-50 dark:bg-sky-950/40 border-[#1CB0F6] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Gap Fill */}
              {q.type === 'gap-fill' && (
                <div className="max-w-sm">
                  <input
                    type="text"
                    disabled={submitted}
                    value={userVal}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Type 1–2 words or a number..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#1CB0F6]"
                  />
                </div>
              )}

              {/* Dictation */}
              {q.type === 'dictation' && (
                <div className="space-y-2">
                  {q.audioSegmentText && (
                    <button
                      type="button"
                      onClick={() => speakWithBrowserFallback(q.audioSegmentText!, accentOverride, mode === 'exam' ? 1 : settings.defaultAudioSpeed)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1CB0F6] hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Play this sentence separately</span>
                    </button>
                  )}
                  <textarea
                    rows={2}
                    disabled={submitted}
                    value={userVal}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Type the exact sentence you hear..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#1CB0F6]"
                  />
                  {submitted && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1.5">
                      <div className="font-semibold text-slate-700 dark:text-slate-200">Word-by-Word Comparison:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {diffDictationWords(userVal, q.correctAnswer).map((tok, tIdx) => (
                          <span
                            key={tIdx}
                            className={`px-1.5 py-0.5 rounded font-medium ${
                              tok.status === 'correct'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
                                : tok.status === 'missing'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                                : 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200'
                            }`}
                          >
                            {tok.text}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Post-Submit Question Feedback */}
              {submitted && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-100">Correct Answer:</span>{' '}
                    <span className="font-semibold text-[#58CC02]">{q.correctAnswer}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong>Why it’s right:</strong> {q.explanation}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    <strong>Why other choices distract:</strong> {q.distractorExplanation}
                  </p>
                  <p className="text-sky-700 dark:text-sky-300">
                    <strong>Transcript evidence:</strong> “{q.evidenceQuote}”
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Submit Bar */}
      {!submitted ? (
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              if (mode === 'exam') {
                setShowConfirmSubmit(true);
              } else {
                handleSubmit(false);
              }
            }}
            className="px-6 py-3 rounded-xl bg-[#1CB0F6] hover:bg-[#0ea5e9] text-white font-bold text-sm transition-colors"
          >
            Submit Listening Answers
          </button>
        </div>
      ) : (
        /* Full Post-Submission Report + Transcript + Vocabulary */
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  Listening Results: {results.correctCount} / {results.total} ({results.percent}%)
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  {results.percent >= 80
                    ? 'Excellent work catching key details and speaker attitudes!'
                    : 'Great effort! Read the highlighted transcript below to spot the clues you missed.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadExercise(selectedExercise)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Practice Again</span>
              </button>
            </div>
          </div>

          {/* Full Transcript with Highlighted Evidence */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-3">
              Full Transcript (Evidence Highlighted)
            </h3>
            {renderHighlightedTranscript()}
          </div>

          {/* Useful Vocabulary & Expressions */}
          {(selectedExercise.vocabulary.length > 0 || selectedExercise.usefulExpressions.length > 0) && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Key Vocabulary & Expressions
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {selectedExercise.vocabulary.map((v) => (
                  <div
                    key={v.word}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{v.word}</span>
                        <span className="text-xs font-mono-tabular text-slate-500">{v.ipa}</span>
                      </div>
                      <div className="text-xs text-slate-500">{v.partOfSpeech}</div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5">{v.definition}</p>
                      <p className="text-xs italic text-slate-500 dark:text-slate-400 mt-1">“{v.example}”</p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => speakWithBrowserFallback(v.word, accentOverride, 1)}
                        className="text-xs font-semibold text-[#1CB0F6] hover:underline inline-flex items-center gap-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Pronounce</span>
                      </button>
                      <button
                        type="button"
                        disabled={savedWords[v.word]}
                        onClick={() => handleSaveVocab(v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#EC4899] hover:underline disabled:opacity-60"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>{savedWords[v.word] ? 'Saved to Flashcards' : 'Add to Flashcards'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {selectedExercise.usefulExpressions.length > 0 && (
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Useful expressions from this audio:</strong>{' '}
                  {selectedExercise.usefulExpressions.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Exam Mode Confirmation Modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Submit Exam Listening Paper?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
              You have answered {Object.values(answers).filter(Boolean).length} of {selectedExercise.questions.length} questions. Once submitted, you cannot change your answers.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                className="px-4 py-2 rounded-xl bg-[#1CB0F6] text-white text-sm font-bold"
              >
                Confirm & Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
