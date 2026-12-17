import type {
  BadgeId,
  LeaderboardEntry,
  PlayerLevelName,
  ProgressionState,
  QuizDifficulty,
  QuizQuestion,
  TopicMasteryEntry,
} from '../types/play.ts';

export const LEVEL_THRESHOLDS: ReadonlyArray<{
  name: PlayerLevelName;
  minXp: number;
  emoji: string;
}> = [
  { name: 'Curious Kid', minXp: 0, emoji: '🌱' },
  { name: 'Explorer', minXp: 300, emoji: '🧭' },
  { name: 'Brainiac', minXp: 900, emoji: '⚡' },
  { name: 'Genius', minXp: 2000, emoji: '🦉' },
  { name: 'Professor', minXp: 4000, emoji: '🎓' },
];

export const BADGE_CATALOG: ReadonlyArray<{
  id: BadgeId;
  name: string;
  description: string;
  emoji: string;
}> = [
  {
    id: 'first_spark',
    name: 'First Spark',
    description: 'Finish your very first Play Zone round',
    emoji: '✨',
  },
  {
    id: 'speed_demon',
    name: 'Speed Demon',
    description: 'Average under 4 seconds per question in a round',
    emoji: '⚡',
  },
  {
    id: 'perfect_round',
    name: 'Perfect Round',
    description: 'Score 10/10 in a Rapid Fire round',
    emoji: '💯',
  },
  {
    id: 'seven_day_streak',
    name: '7-Day Streak',
    description: 'Play and learn 7 days in a row',
    emoji: '🔥',
  },
  {
    id: 'topic_master',
    name: 'Topic Master',
    description: 'Get 3 perfect rounds on the same topic',
    emoji: '👑',
  },
  {
    id: 'boss_slayer',
    name: 'Boss Slayer',
    description: 'Defeat the Quiz Boss in Boss Battle mode',
    emoji: '🛡️',
  },
  {
    id: 'curious_cat',
    name: 'Curious Cat',
    description: 'Explore 5 different topics in Explain Like I’m 10',
    emoji: '🐱',
  },
  {
    id: 'super_learner',
    name: 'Super Learner',
    description: 'Explore 20 different topics!',
    emoji: '🚀',
  },
];

export function getComboMultiplier(streak: number): 1 | 2 | 3 | 5 {
  if (streak >= 7) return 5;
  if (streak >= 4) return 3;
  if (streak >= 2) return 2;
  return 1;
}

export function calculateQuestionScore(params: {
  correct: boolean;
  timeLeftSec: number;
  totalTimeSec: number;
  newStreak: number;
}): {
  pointsEarned: number;
  basePoints: number;
  speedBonus: number;
  multiplier: 1 | 2 | 3 | 5;
} {
  if (!params.correct) {
    return { pointsEarned: 0, basePoints: 0, speedBonus: 0, multiplier: 1 };
  }
  const clampedTotal = Math.max(1, params.totalTimeSec);
  const clampedLeft = Math.max(0, Math.min(clampedTotal, params.timeLeftSec));
  const basePoints = 100;
  const speedBonus = Math.round((clampedLeft / clampedTotal) * 50);
  const multiplier = getComboMultiplier(params.newStreak);
  const pointsEarned = (basePoints + speedBonus) * multiplier;
  return { pointsEarned, basePoints, speedBonus, multiplier };
}

export function getNextAdaptiveDifficulty(
  current: QuizDifficulty,
  streak: number,
  justGotWrong: boolean
): QuizDifficulty {
  if (justGotWrong) {
    if (current === 'hard') return 'medium';
    return 'easy';
  }
  if (streak >= 2) {
    if (current === 'easy') return 'medium';
    return 'hard';
  }
  return current;
}

export function getLevelInfo(xp: number): {
  current: { name: PlayerLevelName; minXp: number; emoji: string };
  next: { name: PlayerLevelName; minXp: number; emoji: string } | null;
  progressPercent: number;
  xpToNext: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let currentIndex = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (safeXp >= LEVEL_THRESHOLDS[i].minXp) {
      currentIndex = i;
    }
  }
  const current = LEVEL_THRESHOLDS[currentIndex];
  const next = LEVEL_THRESHOLDS[currentIndex + 1] ?? null;
  if (!next) {
    return {
      current,
      next: null,
      progressPercent: 100,
      xpToNext: 0,
    };
  }
  const span = next.minXp - current.minXp;
  const gained = safeXp - current.minXp;
  const progressPercent = Math.max(0, Math.min(100, Math.round((gained / span) * 100)));
  return {
    current,
    next,
    progressPercent,
    xpToNext: Math.max(0, next.minXp - safeXp),
  };
}

export function getMasteryTier(entry: TopicMasteryEntry): {
  label: 'Beginner' | 'Apprentice' | 'Skilled' | 'Mastered';
  percent: number;
} {
  if (entry.perfectRounds >= 3 || (entry.questionsAnswered >= 15 && entry.correctCount / entry.questionsAnswered >= 0.9)) {
    return { label: 'Mastered', percent: 100 };
  }
  if (entry.questionsAnswered >= 10 && entry.correctCount / entry.questionsAnswered >= 0.75) {
    return { label: 'Skilled', percent: 75 };
  }
  if (entry.questionsAnswered >= 5) {
    return { label: 'Apprentice', percent: 45 };
  }
  return { label: 'Beginner', percent: 20 };
}

export function calculateNextReviewIntervalDays(
  previousIntervalDays: number,
  accuracyRatio: number
): number {
  if (accuracyRatio < 0.6) return 1;
  if (previousIntervalDays <= 0) return 1;
  if (previousIntervalDays === 1) return 3;
  if (previousIntervalDays <= 3) return 7;
  return Math.min(30, previousIntervalDays * 2);
}

export function getDueReviewTopics(
  masteryMap: Record<string, TopicMasteryEntry>,
  nowMs: number
): TopicMasteryEntry[] {
  return Object.values(masteryMap)
    .filter((entry) => entry.nextReviewAt > 0 && entry.nextReviewAt <= nowMs)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

export function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getPreviousUtcDateKey(dateKey: string): string {
  const dt = new Date(`${dateKey}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function getNextUtcMidnightIso(date = new Date()): string {
  const next = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0)
  );
  return next.toISOString();
}

export function evaluateRoundBadges(params: {
  existingBadges: BadgeId[];
  totalQuestions: number;
  correctCount: number;
  avgResponseSec: number;
  streakDays: number;
  topicPerfectRounds: number;
  bossDefeated?: boolean;
}): BadgeId[] {
  const next = new Set<BadgeId>(params.existingBadges);
  if (params.totalQuestions > 0) {
    next.add('first_spark');
  }
  if (params.totalQuestions >= 5 && params.avgResponseSec > 0 && params.avgResponseSec < 4) {
    next.add('speed_demon');
  }
  if (params.totalQuestions >= 10 && params.correctCount === params.totalQuestions) {
    next.add('perfect_round');
  }
  if (params.streakDays >= 7) {
    next.add('seven_day_streak');
  }
  if (params.topicPerfectRounds >= 3) {
    next.add('topic_master');
  }
  if (params.bossDefeated) {
    next.add('boss_slayer');
  }
  return Array.from(next);
}

export function updateProgressionAfterRound(
  state: ProgressionState,
  params: {
    topic: string;
    totalQuestions: number;
    correctCount: number;
    avgResponseSec: number;
    score: number;
    missedQuestions: QuizQuestion[];
    bossDefeated?: boolean;
    dailyChallengeKey?: string;
    nowMs?: number;
  }
): {
  nextState: ProgressionState;
  xpEarned: number;
  newlyUnlockedBadges: BadgeId[];
} {
  const nowMs = params.nowMs ?? Date.now();
  const todayKey = getUtcDateKey(new Date(nowMs));
  const yesterdayKey = getPreviousUtcDateKey(todayKey);

  let streakDays = state.streakDays;
  if (state.lastActiveDate !== todayKey) {
    streakDays = state.lastActiveDate === yesterdayKey ? state.streakDays + 1 : 1;
  }

  const dailyQuestionsCount =
    state.dailyQuestionsDate === todayKey
      ? state.dailyQuestionsCount + params.totalQuestions
      : params.totalQuestions;

  const xpEarned = Math.max(
    25,
    Math.round(params.score * 0.15) + params.correctCount * 15 + (params.bossDefeated ? 100 : 0)
  );

  const topicKey = params.topic.trim().toLowerCase() || 'general';
  const prevTopic = state.topicMastery[topicKey];
  const isPerfect = params.totalQuestions >= 5 && params.correctCount === params.totalQuestions;
  const accuracyRatio =
    params.totalQuestions > 0 ? params.correctCount / params.totalQuestions : 0;
  const nextInterval = calculateNextReviewIntervalDays(
    prevTopic?.intervalDays ?? 0,
    accuracyRatio
  );

  const updatedTopic: TopicMasteryEntry = {
    topic: params.topic.trim() || 'General',
    xp: (prevTopic?.xp ?? 0) + xpEarned,
    questionsAnswered: (prevTopic?.questionsAnswered ?? 0) + params.totalQuestions,
    correctCount: (prevTopic?.correctCount ?? 0) + params.correctCount,
    perfectRounds: (prevTopic?.perfectRounds ?? 0) + (isPerfect ? 1 : 0),
    lastPracticedAt: nowMs,
    intervalDays: nextInterval,
    nextReviewAt: nowMs + nextInterval * 24 * 60 * 60 * 1000,
  };

  // Keep up to 30 most recent unique weak-spot questions
  const existingMap = new Map(state.weakSpots.map((w) => [w.question.question, w]));
  for (const q of params.missedQuestions) {
    existingMap.set(q.question, {
      id: `${topicKey}-${Math.random().toString(36).slice(2, 8)}-${existingMap.size}`,
      topic: params.topic.trim() || 'General',
      question: q,
      missedAt: nowMs,
    });
  }
  const weakSpots = Array.from(existingMap.values())
    .sort((a, b) => b.missedAt - a.missedAt)
    .slice(0, 30);

  const nextBadges = evaluateRoundBadges({
    existingBadges: state.unlockedBadges,
    totalQuestions: params.totalQuestions,
    correctCount: params.correctCount,
    avgResponseSec: params.avgResponseSec,
    streakDays,
    topicPerfectRounds: updatedTopic.perfectRounds,
    bossDefeated: params.bossDefeated,
  });
  const newlyUnlockedBadges = nextBadges.filter((b) => !state.unlockedBadges.includes(b));

  const completedDailyKeys =
    params.dailyChallengeKey && !state.completedDailyKeys.includes(params.dailyChallengeKey)
      ? [...state.completedDailyKeys, params.dailyChallengeKey]
      : state.completedDailyKeys;

  const dailyBestScores = { ...state.dailyBestScores };
  if (params.dailyChallengeKey) {
    dailyBestScores[params.dailyChallengeKey] = Math.max(
      dailyBestScores[params.dailyChallengeKey] ?? 0,
      params.score
    );
  }

  return {
    nextState: {
      ...state,
      xp: state.xp + xpEarned,
      dailyQuestionsDate: todayKey,
      dailyQuestionsCount,
      streakDays,
      lastActiveDate: todayKey,
      unlockedBadges: nextBadges,
      topicMastery: {
        ...state.topicMastery,
        [topicKey]: updatedTopic,
      },
      weakSpots,
      completedDailyKeys,
      dailyBestScores,
    },
    xpEarned,
    newlyUnlockedBadges,
  };
}

export function recordTopicExplained(
  state: ProgressionState,
  topicTitle: string,
  nowMs = Date.now()
): {
  nextState: ProgressionState;
  newlyUnlockedBadges: BadgeId[];
} {
  const clean = topicTitle.trim().toLowerCase();
  if (!clean) return { nextState: state, newlyUnlockedBadges: [] };

  const todayKey = getUtcDateKey(new Date(nowMs));
  const yesterdayKey = getPreviousUtcDateKey(todayKey);

  let streakDays = state.streakDays;
  if (state.lastActiveDate !== todayKey) {
    streakDays = state.lastActiveDate === yesterdayKey ? state.streakDays + 1 : 1;
  }

  const existingTopics = Array.isArray(state.explainedTopics) ? state.explainedTopics : [];
  const nextTopics = existingTopics.includes(clean)
    ? existingTopics
    : [...existingTopics, clean];

  const badgeSet = new Set<BadgeId>(state.unlockedBadges);
  if (nextTopics.length >= 5) badgeSet.add('curious_cat');
  if (nextTopics.length >= 20) badgeSet.add('super_learner');
  if (streakDays >= 7) badgeSet.add('seven_day_streak');

  const nextBadges = Array.from(badgeSet);
  const newlyUnlockedBadges = nextBadges.filter((b) => !state.unlockedBadges.includes(b));

  return {
    nextState: {
      ...state,
      streakDays,
      lastActiveDate: todayKey,
      explainedTopics: nextTopics,
      unlockedBadges: nextBadges,
    },
    newlyUnlockedBadges,
  };
}

export function getQuizMasterReaction(params: {
  correct: boolean;
  responseSec: number;
  streak: number;
}): string {
  if (!params.correct) {
    const gentle = [
      'Ooh, sneaky trick question! Shake it off and catch the next one!',
      'Not quite, but mistakes are how your brain levels up!',
      'Close call! Check the clue below and keep going!',
    ];
    return gentle[Math.floor(params.responseSec * 10) % gentle.length];
  }
  if (params.streak >= 5) {
    return `UNSTOPPABLE! ${params.streak} in a row — you are on fire!`;
  }
  if (params.responseSec <= 3) {
    return 'Wow, that was lightning fast!';
  }
  if (params.streak >= 3) {
    return `Sweet ${params.streak}-streak combo! Keep rolling!`;
  }
  return 'Boom! Nailed it!';
}

export function filterLeaderboardEntries(
  entries: LeaderboardEntry[],
  period: 'weekly' | 'all_time',
  nowMs = Date.now()
): LeaderboardEntry[] {
  const sevenDaysAgo = nowMs - 7 * 24 * 60 * 60 * 1000;
  return entries
    .filter((item) => (period === 'weekly' ? item.createdAt >= sevenDaysAgo : true))
    .sort((a, b) => b.score - a.score || b.accuracy - a.accuracy)
    .slice(0, 20);
}

export function isSequenceCorrect(
  userOrder: string[],
  correctOrder: string[]
): boolean {
  if (userOrder.length !== correctOrder.length) return false;
  return userOrder.every((step, idx) => step === correctOrder[idx]);
}

export function matchesTopicGuess(guess: string, acceptedAnswers: string[]): boolean {
  const cleanGuess = guess.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
  if (!cleanGuess) return false;
  return acceptedAnswers.some((ans) => {
    const cleanAns = ans.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
    return cleanGuess === cleanAns || cleanGuess.includes(cleanAns) || cleanAns.includes(cleanGuess);
  });
}

export function buildChallengeShareMessage(params: {
  topic: string;
  score: number;
  challengeUrl: string;
  modeLabel?: string;
}): string {
  const mode = params.modeLabel ?? 'Rapid Fire';
  return `I scored ${params.score} on ${params.topic} ${mode}! Think you can beat me in Explain Like I'm 10? Try my quiz: ${params.challengeUrl}`;
}
