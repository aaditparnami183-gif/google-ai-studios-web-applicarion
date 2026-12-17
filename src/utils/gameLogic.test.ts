import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChallengeShareMessage,
  calculateNextReviewIntervalDays,
  calculateQuestionScore,
  evaluateRoundBadges,
  filterLeaderboardEntries,
  getComboMultiplier,
  getDueReviewTopics,
  getLevelInfo,
  getNextAdaptiveDifficulty,
  isSequenceCorrect,
  matchesTopicGuess,
  recordTopicExplained,
  updateProgressionAfterRound,
} from './gameLogic.ts';
import type { ProgressionState, QuizQuestion } from '../types/play.ts';

const sampleQuestion: QuizQuestion = {
  question: 'What pulls light into a black hole?',
  options: ['Wind', 'Gravity', 'Magnets', 'Ice'],
  correctIndex: 1,
  explanation: 'Black holes have super-strong gravity.',
  difficulty: 'easy',
};

const emptyProgression: ProgressionState = {
  xp: 0,
  dailyGoalTarget: 20,
  dailyQuestionsDate: '2026-12-15',
  dailyQuestionsCount: 0,
  streakDays: 0,
  lastActiveDate: '',
  unlockedBadges: [],
  explainedTopics: [],
  topicMastery: {},
  weakSpots: [],
  completedDailyKeys: [],
  dailyBestScores: {},
};

test('combo multipliers and question scoring scale accurately', () => {
  assert.equal(getComboMultiplier(1), 1);
  assert.equal(getComboMultiplier(2), 2);
  assert.equal(getComboMultiplier(4), 3);
  assert.equal(getComboMultiplier(7), 5);

  const wrong = calculateQuestionScore({
    correct: false,
    timeLeftSec: 8,
    totalTimeSec: 10,
    newStreak: 0,
  });
  assert.equal(wrong.pointsEarned, 0);

  const fastCombo = calculateQuestionScore({
    correct: true,
    timeLeftSec: 10,
    totalTimeSec: 10,
    newStreak: 4,
  });
  // (100 base + 50 speed) * 3x multiplier = 450
  assert.equal(fastCombo.pointsEarned, 450);
});

test('adaptive difficulty steps up on streaks and down on mistakes', () => {
  assert.equal(getNextAdaptiveDifficulty('easy', 2, false), 'medium');
  assert.equal(getNextAdaptiveDifficulty('medium', 2, false), 'hard');
  assert.equal(getNextAdaptiveDifficulty('hard', 0, true), 'medium');
  assert.equal(getNextAdaptiveDifficulty('medium', 0, true), 'easy');
});

test('XP level progression computes thresholds and progress percentage', () => {
  const kid = getLevelInfo(150);
  assert.equal(kid.current.name, 'Curious Kid');
  assert.equal(kid.next?.name, 'Explorer');
  assert.equal(kid.progressPercent, 50);

  const prof = getLevelInfo(5000);
  assert.equal(prof.current.name, 'Professor');
  assert.equal(prof.next, null);
  assert.equal(prof.progressPercent, 100);
});

test('spaced repetition intervals and due review detection work properly', () => {
  assert.equal(calculateNextReviewIntervalDays(0, 0.9), 1);
  assert.equal(calculateNextReviewIntervalDays(1, 0.9), 3);
  assert.equal(calculateNextReviewIntervalDays(3, 0.9), 7);
  assert.equal(calculateNextReviewIntervalDays(7, 0.4), 1);

  const now = 1_700_000_000_000;
  const due = getDueReviewTopics(
    {
      a: {
        topic: 'Gravity',
        xp: 50,
        questionsAnswered: 5,
        correctCount: 5,
        perfectRounds: 1,
        lastPracticedAt: now - 100000,
        nextReviewAt: now - 1000,
        intervalDays: 1,
      },
      b: {
        topic: 'Inflation',
        xp: 50,
        questionsAnswered: 5,
        correctCount: 5,
        perfectRounds: 1,
        lastPracticedAt: now - 100000,
        nextReviewAt: now + 999999,
        intervalDays: 3,
      },
    },
    now
  );
  assert.equal(due.length, 1);
  assert.equal(due[0].topic, 'Gravity');
});

test('badges and progression update correctly after a round', () => {
  const badges = evaluateRoundBadges({
    existingBadges: [],
    totalQuestions: 10,
    correctCount: 10,
    avgResponseSec: 2.8,
    streakDays: 7,
    topicPerfectRounds: 3,
    bossDefeated: true,
  });
  assert.ok(badges.includes('first_spark'));
  assert.ok(badges.includes('speed_demon'));
  assert.ok(badges.includes('perfect_round'));
  assert.ok(badges.includes('seven_day_streak'));
  assert.ok(badges.includes('topic_master'));
  assert.ok(badges.includes('boss_slayer'));

  const updated = updateProgressionAfterRound(emptyProgression, {
    topic: 'Black holes',
    totalQuestions: 10,
    correctCount: 9,
    avgResponseSec: 3.5,
    score: 1200,
    missedQuestions: [sampleQuestion],
    nowMs: Date.UTC(2026, 11, 15, 12, 0, 0),
  });
  assert.ok(updated.xpEarned > 0);
  assert.equal(updated.nextState.dailyQuestionsCount, 10);
  assert.equal(updated.nextState.weakSpots.length, 1);
  assert.equal(updated.nextState.streakDays, 1);
});

test('sequence sorter, guess matcher, leaderboard filter, and share message work', () => {
  assert.equal(isSequenceCorrect(['A', 'B', 'C'], ['A', 'B', 'C']), true);
  assert.equal(isSequenceCorrect(['B', 'A', 'C'], ['A', 'B', 'C']), false);

  assert.equal(matchesTopicGuess('black hole!', ['Black holes', 'black hole']), true);
  assert.equal(matchesTopicGuess('bananas', ['Black holes']), false);

  const now = 1_700_000_000_000;
  const entries = [
    { id: '1', playerName: 'Maya', topic: 'Space', mode: 'Rapid Fire', score: 900, accuracy: 90, createdAt: now - 1000 },
    { id: '2', playerName: 'Leo', topic: 'Space', mode: 'Rapid Fire', score: 1500, accuracy: 100, createdAt: now - 20 * 86400_000 },
  ];
  assert.equal(filterLeaderboardEntries(entries, 'weekly', now).length, 1);
  assert.equal(filterLeaderboardEntries(entries, 'all_time', now)[0].playerName, 'Leo');

  const msg = buildChallengeShareMessage({
    topic: 'Black Holes',
    score: 850,
    challengeUrl: 'https://example.com/?challenge=123',
  });
  assert.match(msg, /I scored 850 on Black Holes Rapid Fire!/);
});

test('recordTopicExplained unlocks Curious Cat at 5 topics and Super Learner at 20 topics', () => {
  let state = emptyProgression;
  for (let i = 1; i <= 5; i += 1) {
    state = recordTopicExplained(state, `Topic ${i}`).nextState;
  }
  assert.ok(state.unlockedBadges.includes('curious_cat'));
  assert.ok(!state.unlockedBadges.includes('super_learner'));

  for (let i = 6; i <= 20; i += 1) {
    state = recordTopicExplained(state, `Topic ${i}`).nextState;
  }
  assert.ok(state.unlockedBadges.includes('super_learner'));
});
