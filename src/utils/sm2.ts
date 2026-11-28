import { Flashcard } from '../types/petify';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(baseDateISO: string, days: number): string {
  const [y, m, d] = baseDateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Authentic SM-2 Spaced Repetition Algorithm
 * Ratings map to quality q:
 * - again -> q = 1 (reset repetitions, interval = 1 day, increment lapses)
 * - hard  -> q = 3
 * - good  -> q = 4
 * - easy  -> q = 5
 */
export function calculateSM2(card: Flashcard, rating: ReviewRating): Flashcard {
  const today = getTodayISO();
  const qualityMap: Record<ReviewRating, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[rating];

  let repetitions = card.repetitions;
  let interval = card.interval;
  let easeFactor = card.easeFactor || 2.5;
  let lapses = card.lapses || 0;

  if (q < 3) {
    repetitions = 0;
    interval = 1;
    lapses += 1;
  } else {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = rating === 'hard' ? 3 : 6;
    } else {
      const multiplier = rating === 'hard' ? 1.2 : rating === 'easy' ? easeFactor * 1.3 : easeFactor;
      interval = Math.max(1, Math.round(interval * multiplier));
    }
    repetitions += 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;
  easeFactor = Math.round(easeFactor * 100) / 100;

  // If "again", allow immediate re-review today or tomorrow; standard SM-2 schedules next day
  // while marking lapses so it appears in Difficult Words & Due Today if reviewed again.
  const nextReviewDate = rating === 'again' ? today : addDaysISO(today, interval);

  return {
    ...card,
    repetitions,
    interval,
    easeFactor,
    lapses,
    lastReviewedAt: Date.now(),
    nextReviewDate,
  };
}

export function previewNextIntervalLabel(card: Flashcard, rating: ReviewRating): string {
  if (rating === 'again') return 'Today';
  const sim = calculateSM2(card, rating);
  if (sim.interval === 1) return '1 day';
  return `${sim.interval} days`;
}

export function categorizeFlashcard(
  card: Flashcard,
  todayISO: string = getTodayISO()
): {
  isDueToday: boolean;
  isNew: boolean;
  isLearning: boolean;
  isDifficult: boolean;
  isMastered: boolean;
} {
  const isNew = card.repetitions === 0 && !card.lastReviewedAt;
  const isDueToday = card.nextReviewDate <= todayISO;
  const isMastered = card.repetitions >= 3 && card.interval >= 14;
  const isDifficult = card.lapses >= 2 || card.easeFactor < 2.0;
  const isLearning = !isNew && !isMastered;
  return { isDueToday, isNew, isLearning, isDifficult, isMastered };
}
