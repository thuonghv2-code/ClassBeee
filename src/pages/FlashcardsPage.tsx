import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Gamepad2,
  Layers,
  Plus,
  RotateCw,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { B1_TOPICS } from '../data/topics';
import { Flashcard, UserSettings } from '../types/petify';
import { speakWithBrowserFallback } from '../utils/api';
import { calculateSM2, categorizeFlashcard, getTodayISO, previewNextIntervalLabel, ReviewRating } from '../utils/sm2';

interface FlashcardsPageProps {
  settings: UserSettings;
  flashcards: Flashcard[];
  onReviewCard: (updated: Flashcard, xpEarned: number) => void;
  onCreateCard: (card: Omit<Flashcard, 'id' | 'createdAt' | 'easeFactor' | 'interval' | 'repetitions' | 'nextReviewDate' | 'lapses'>) => void;
  onUpdateCard: (card: Flashcard) => void;
  onDeleteCard: (id: string) => void;
}

type DeckFilter = 'due' | 'new' | 'learning' | 'difficult' | 'mastered' | 'all';
type GameType = 'word-def' | 'mcq' | 'fill-blank' | 'spelling' | 'collocation';

export const FlashcardsPage: React.FC<FlashcardsPageProps> = ({
  settings,
  flashcards,
  onReviewCard,
  onCreateCard,
  onUpdateCard,
  onDeleteCard,
}) => {
  const [viewMode, setViewMode] = useState<'study' | 'games' | 'manage'>('study');
  const [deckFilter, setDeckFilter] = useState<DeckFilter>('due');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Modal state for Create / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [formWord, setFormWord] = useState('');
  const [formPos, setFormPos] = useState('noun');
  const [formIpa, setFormIpa] = useState('');
  const [formDef, setFormDef] = useState('');
  const [formEx, setFormEx] = useState('');
  const [formColloc, setFormColloc] = useState('');
  const [formSyn, setFormSyn] = useState('');
  const [formTopic, setFormTopic] = useState(B1_TOPICS[0].name);

  // Game states
  const [activeGame, setActiveGame] = useState<GameType>('mcq');
  const [gameIndex, setGameIndex] = useState(0);
  const [gameScore, setGameScore] = useState(0);
  const [gameFeedback, setGameFeedback] = useState<string | null>(null);
  const [gameInput, setGameInput] = useState('');
  const [matchSelectedWord, setMatchSelectedWord] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Record<string, boolean>>({});

  const todayISO = getTodayISO();

  const counts = useMemo(() => {
    let due = 0,
      isNew = 0,
      learning = 0,
      difficult = 0,
      mastered = 0;
    for (const c of flashcards) {
      const cat = categorizeFlashcard(c, todayISO);
      if (cat.isDueToday) due++;
      if (cat.isNew) isNew++;
      if (cat.isLearning) learning++;
      if (cat.isDifficult) difficult++;
      if (cat.isMastered) mastered++;
    }
    return { due, new: isNew, learning, difficult, mastered, all: flashcards.length };
  }, [flashcards, todayISO]);

  const filteredDeck = useMemo(() => {
    return flashcards.filter((c) => {
      const cat = categorizeFlashcard(c, todayISO);
      if (deckFilter === 'due') return cat.isDueToday;
      if (deckFilter === 'new') return cat.isNew;
      if (deckFilter === 'learning') return cat.isLearning;
      if (deckFilter === 'difficult') return cat.isDifficult;
      if (deckFilter === 'mastered') return cat.isMastered;
      return true;
    });
  }, [flashcards, deckFilter, todayISO]);

  const currentCard = filteredDeck[cardIndex % Math.max(1, filteredDeck.length)] || null;

  const handleRate = (rating: ReviewRating) => {
    if (!currentCard) return;
    const updated = calculateSM2(currentCard, rating);
    const xp = rating === 'again' ? 2 : 6;
    onReviewCard(updated, xp);
    setFlipped(false);
    setCardIndex((prev) => (prev + 1 >= filteredDeck.length ? 0 : prev + 1));
  };

  const openCreateModal = () => {
    setEditingCard(null);
    setFormWord('');
    setFormPos('noun');
    setFormIpa('');
    setFormDef('');
    setFormEx('');
    setFormColloc('');
    setFormSyn('');
    setFormTopic(B1_TOPICS[0].name);
    setModalOpen(true);
  };

  const openEditModal = (c: Flashcard) => {
    setEditingCard(c);
    setFormWord(c.word);
    setFormPos(c.partOfSpeech);
    setFormIpa(c.ipa);
    setFormDef(c.definition);
    setFormEx(c.example);
    setFormColloc(c.collocations.join(', '));
    setFormSyn(c.synonyms.join(', '));
    setFormTopic(c.topic);
    setModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWord.trim() || !formDef.trim()) return;
    const collocations = formColloc.split(',').map((s) => s.trim()).filter(Boolean);
    const synonyms = formSyn.split(',').map((s) => s.trim()).filter(Boolean);

    if (editingCard) {
      onUpdateCard({
        ...editingCard,
        word: formWord.trim(),
        partOfSpeech: formPos.trim(),
        ipa: formIpa.trim(),
        definition: formDef.trim(),
        example: formEx.trim(),
        collocations,
        synonyms,
        topic: formTopic,
      });
    } else {
      onCreateCard({
        word: formWord.trim(),
        partOfSpeech: formPos.trim(),
        ipa: formIpa.trim(),
        definition: formDef.trim(),
        example: formEx.trim(),
        collocations,
        synonyms,
        topic: formTopic,
        source: 'Created manually',
      });
    }
    setModalOpen(false);
  };

  // Vocabulary Game Helpers
  const gameCards = flashcards.slice(0, Math.min(8, flashcards.length));
  const currentGameCard = gameCards[gameIndex % Math.max(1, gameCards.length)] || null;

  const mcqOptions = useMemo(() => {
    if (!currentGameCard || flashcards.length < 2) return [];
    const others = flashcards
      .filter((c) => c.id !== currentGameCard.id)
      .slice(0, 3)
      .map((c) => c.definition);
    const list = [currentGameCard.definition, ...others];
    // Deterministic rotate based on gameIndex
    const shift = gameIndex % list.length;
    return [...list.slice(shift), ...list.slice(0, shift)];
  }, [currentGameCard?.id, flashcards.length, gameIndex]);

  const collocationOptions = useMemo(() => {
    const withColloc = flashcards.filter((c) => c.collocations.length > 0);
    const card = withColloc[gameIndex % Math.max(1, withColloc.length)] || currentGameCard;
    if (!card) return { card: null, options: [] as string[], target: '' };
    const target = card.collocations[0] || card.word;
    const distractors = withColloc
      .filter((c) => c.id !== card.id && c.collocations[0])
      .slice(0, 3)
      .map((c) => c.collocations[0]);
    const list = [target, ...distractors];
    const shift = gameIndex % Math.max(1, list.length);
    return { card, target, options: [...list.slice(shift), ...list.slice(0, shift)] };
  }, [flashcards, gameIndex, currentGameCard]);

  const handleCheckGameChoice = (selected: string, correct: string) => {
    if (selected.toLowerCase().trim() === correct.toLowerCase().trim()) {
      setGameScore((s) => s + 1);
      setGameFeedback('Correct! Well done.');
    } else {
      setGameFeedback(`Not quite — the answer is: ${correct}`);
    }
  };

  const nextGameQuestion = () => {
    setGameIndex((i) => i + 1);
    setGameFeedback(null);
    setGameInput('');
  };

  const matchPairCards = flashcards.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-6 h-6 text-[#EC4899]" />
              <span>Smart Flashcards</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              SM-2 spaced repetition vocabulary builder and interactive B1 word games.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(
                [
                  ['study', 'Study Deck'],
                  ['games', 'Review Games'],
                  ['manage', 'Manage All'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    viewMode === id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EC4899] hover:bg-pink-600 text-white text-xs font-bold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>New Card</span>
            </button>
          </div>
        </div>

        {/* Deck Filter Tabs */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
          {(
            [
              ['due', `Due Today (${counts.due})`],
              ['new', `New Words (${counts.new})`],
              ['learning', `Learning (${counts.learning})`],
              ['difficult', `Difficult Words (${counts.difficult})`],
              ['mastered', `Mastered (${counts.mastered})`],
              ['all', `All Flashcards (${counts.all})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setDeckFilter(id);
                setCardIndex(0);
                setFlipped(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                deckFilter === id
                  ? 'bg-[#EC4899] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* STUDY MODE */}
      {viewMode === 'study' && (
        <div className="max-w-xl mx-auto space-y-5">
          {!currentCard ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center shadow-sm space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#58CC02] mx-auto" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                No cards in this filter right now!
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Switch to “All Flashcards”, try a Vocabulary Review Game, or save new words from Reading and Listening.
              </p>
              <button
                type="button"
                onClick={() => setDeckFilter('all')}
                className="px-4 py-2 rounded-xl bg-[#EC4899] text-white text-xs font-bold"
              >
                Browse All Flashcards
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Card {(cardIndex % filteredDeck.length) + 1} of {filteredDeck.length} · {currentCard.topic}
                </span>
                <span className="font-mono-tabular">
                  Next due: {currentCard.nextReviewDate}
                </span>
              </div>

              {/* 3D Flip Card */}
              <div className="perspective-1000">
                <div
                  onClick={() => setFlipped((f) => !f)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setFlipped((f) => !f);
                    }
                  }}
                  aria-label="Flip flashcard"
                  className={`relative min-h-[290px] w-full cursor-pointer transition-transform duration-500 preserve-3d ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div className="absolute inset-0 backface-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-8 flex flex-col items-center justify-center text-center gap-4">
                    <span className="text-xs font-semibold text-[#EC4899]">{currentCard.partOfSpeech}</span>
                    <div className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                      {currentCard.word}
                    </div>
                    {currentCard.ipa && (
                      <div className="font-mono-tabular text-sm text-slate-500">{currentCard.ipa}</div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWithBrowserFallback(currentCard.word, settings.preferredAccent, 1);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pink-50 dark:bg-pink-950/30 text-[#EC4899] font-semibold text-xs hover:bg-pink-100"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Pronounce</span>
                    </button>
                    <span className="text-xs text-slate-400 inline-flex items-center gap-1 mt-2">
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Click card to reveal meaning</span>
                    </span>
                  </div>

                  {/* Back */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-white dark:bg-slate-900 border border-[#EC4899]/40 shadow-sm p-6 sm:p-8 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-lg text-slate-900 dark:text-white">
                          {currentCard.word}
                        </span>
                        <span className="text-xs font-mono-tabular text-slate-500">{currentCard.ipa}</span>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {currentCard.definition}
                      </p>
                      {currentCard.example && (
                        <p className="text-xs italic text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl">
                          “{currentCard.example}”
                        </p>
                      )}
                      {currentCard.collocations.length > 0 && (
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>Collocations:</strong> {currentCard.collocations.join(' · ')}
                        </div>
                      )}
                      {currentCard.synonyms.length > 0 && (
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>Synonyms:</strong> {currentCard.synonyms.join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* SM-2 Rating Buttons */}
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    ['again', 'Again', 'bg-red-50 border-[#FF4B4B] text-[#FF4B4B]'],
                    ['hard', 'Hard', 'bg-amber-50 border-[#FF9500] text-[#FF9500]'],
                    ['good', 'Good', 'bg-sky-50 border-[#1CB0F6] text-[#1CB0F6]'],
                    ['easy', 'Easy', 'bg-emerald-50 border-[#58CC02] text-[#58CC02]'],
                  ] as const
                ).map(([rating, label, cls]) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => handleRate(rating)}
                    className={`py-2.5 px-2 rounded-xl border font-bold text-xs flex flex-col items-center gap-0.5 hover:opacity-85 transition-opacity ${cls} dark:bg-slate-900`}
                  >
                    <span>{label}</span>
                    <span className="font-mono-tabular text-[11px] opacity-80">
                      {previewNextIntervalLabel(currentCard, rating)}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* VOCABULARY REVIEW GAMES */}
      {viewMode === 'games' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-[#EC4899]" />
              <span>Vocabulary Games</span>
            </h2>
            <div className="font-mono-tabular text-sm font-bold text-[#58CC02]">
              Game Score: {gameScore}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['word-def', 'Word-to-Definition Matching'],
                ['mcq', 'Multiple Choice'],
                ['fill-blank', 'Fill in the Blank'],
                ['spelling', 'Spelling Challenge'],
                ['collocation', 'Collocation Matching'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveGame(id);
                  setGameFeedback(null);
                  setGameInput('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  activeGame === id
                    ? 'bg-[#EC4899] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {flashcards.length < 4 ? (
            <p className="text-sm text-slate-500">Add at least 4 flashcards to play review games.</p>
          ) : activeGame === 'word-def' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-500">1. Select a Word</div>
                {matchPairCards.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={matchedIds[c.id]}
                    onClick={() => setMatchSelectedWord(c.id)}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-bold ${
                      matchedIds[c.id]
                        ? 'bg-emerald-50 border-[#58CC02] text-[#58CC02] opacity-60'
                        : matchSelectedWord === c.id
                        ? 'bg-pink-50 border-[#EC4899] text-slate-900'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {c.word}
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-500">2. Match Its Definition</div>
                {[...matchPairCards].reverse().map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={matchedIds[c.id]}
                    onClick={() => {
                      if (!matchSelectedWord) return;
                      if (matchSelectedWord === c.id) {
                        setMatchedIds((p) => ({ ...p, [c.id]: true }));
                        setGameScore((s) => s + 1);
                        setGameFeedback(`Matched "${c.word}"!`);
                      } else {
                        setGameFeedback('Try a different definition pair.');
                      }
                      setMatchSelectedWord(null);
                    }}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-xs ${
                      matchedIds[c.id]
                        ? 'bg-emerald-50 border-[#58CC02] opacity-60'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {c.definition}
                  </button>
                ))}
              </div>
            </div>
          ) : activeGame === 'mcq' && currentGameCard ? (
            <div className="space-y-3 max-w-xl">
              <div className="text-sm font-semibold">
                What is the meaning of <span className="text-[#EC4899] font-bold">“{currentGameCard.word}”</span>?
              </div>
              <div className="space-y-2">
                {mcqOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(gameFeedback)}
                    onClick={() => handleCheckGameChoice(opt, currentGameCard.definition)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : activeGame === 'fill-blank' && currentGameCard ? (
            <div className="space-y-3 max-w-xl">
              <div className="text-sm font-semibold">Complete the example sentence:</div>
              <p className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm">
                {currentGameCard.example
                  ? currentGameCard.example.replace(new RegExp(currentGameCard.word, 'i'), '________')
                  : `Definition: ${currentGameCard.definition}`}
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={gameInput}
                  onChange={(e) => setGameInput(e.target.value)}
                  placeholder="Type the missing word..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                />
                <button
                  type="button"
                  onClick={() => handleCheckGameChoice(gameInput, currentGameCard.word)}
                  className="px-4 py-2 rounded-xl bg-[#EC4899] text-white text-xs font-bold"
                >
                  Check
                </button>
              </div>
            </div>
          ) : activeGame === 'spelling' && currentGameCard ? (
            <div className="space-y-3 max-w-xl">
              <div className="text-sm font-semibold">Listen and spell the B1 word:</div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => speakWithBrowserFallback(currentGameCard.word, settings.preferredAccent, 0.9)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1CB0F6] text-white text-xs font-bold"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Play Word Audio</span>
                </button>
                <span className="text-xs text-slate-500">Hint: {currentGameCard.definition}</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={gameInput}
                  onChange={(e) => setGameInput(e.target.value)}
                  placeholder="Spell the word accurately..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                />
                <button
                  type="button"
                  onClick={() => handleCheckGameChoice(gameInput, currentGameCard.word)}
                  className="px-4 py-2 rounded-xl bg-[#EC4899] text-white text-xs font-bold"
                >
                  Check Spelling
                </button>
              </div>
            </div>
          ) : (
            collocationOptions.card && (
              <div className="space-y-3 max-w-xl">
                <div className="text-sm font-semibold">
                  Which collocation naturally goes with <span className="text-[#EC4899] font-bold">“{collocationOptions.card.word}”</span>?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {collocationOptions.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={Boolean(gameFeedback)}
                      onClick={() => handleCheckGameChoice(opt, collocationOptions.target)}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}

          {gameFeedback && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs font-semibold">
              <span>{gameFeedback}</span>
              <button
                type="button"
                onClick={nextGameQuestion}
                className="px-3 py-1.5 rounded-lg bg-[#58CC02] text-white font-bold"
              >
                Next Question
              </button>
            </div>
          )}
        </div>
      )}

      {/* MANAGE ALL CARDS */}
      {viewMode === 'manage' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredDeck.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{c.word}</span>
                  <span className="text-xs text-slate-500">{c.partOfSpeech}</span>
                  {c.ipa && <span className="text-xs font-mono-tabular text-slate-400">{c.ipa}</span>}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{c.definition}</p>
                <div className="text-[11px] text-slate-400 mt-1.5 font-mono-tabular">
                  {c.topic} · Reps: {c.repetitions} · Interval: {c.interval}d · Next: {c.nextReviewDate}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(c)}
                  aria-label={`Edit ${c.word}`}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCard(c.id)}
                  aria-label={`Delete ${c.word}`}
                  className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Flashcard Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveModal}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {editingCard ? 'Edit Flashcard' : 'Create New Flashcard'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Word or Phrase *</label>
                <input
                  required
                  value={formWord}
                  onChange={(e) => setFormWord(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Part of Speech</label>
                <input
                  value={formPos}
                  onChange={(e) => setFormPos(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">IPA Pronunciation</label>
                <input
                  value={formIpa}
                  onChange={(e) => setFormIpa(e.target.value)}
                  placeholder="/.../"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Topic Category</label>
                <select
                  value={formTopic}
                  onChange={(e) => setFormTopic(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {B1_TOPICS.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">English Definition *</label>
              <textarea
                required
                rows={2}
                value={formDef}
                onChange={(e) => setFormDef(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Example Sentence</label>
              <input
                value={formEx}
                onChange={(e) => setFormEx(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Collocations (comma-separated)</label>
                <input
                  value={formColloc}
                  onChange={(e) => setFormColloc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Synonyms (comma-separated)</label>
                <input
                  value={formSyn}
                  onChange={(e) => setFormSyn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#EC4899] text-white text-sm font-bold"
              >
                Save Flashcard
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
