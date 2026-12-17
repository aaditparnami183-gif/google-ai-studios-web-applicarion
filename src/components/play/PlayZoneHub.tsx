import { useState } from 'react';
import {
  Calendar,
  Clock,
  Flame,
  Gamepad2,
  MessageSquareHeart,
  NotebookPen,
  Swords,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import {
  getDueReviewTopics,
  getLevelInfo,
} from '../../utils/gameLogic.ts';
import type {
  MiniGameMode,
  OfflineQuizPack,
  ProgressionState,
} from '../../types/play.ts';
import type { RapidVariant } from './RapidFireGame.tsx';

interface PlayZoneHubProps {
  lastTopic: string;
  progression: ProgressionState;
  offlinePacks: OfflineQuizPack[];
  onStartRapid: (variant: RapidVariant, topic?: string) => void;
  onStartMiniGame: (mode?: MiniGameMode, topic?: string) => void;
  onStartFriendTeach: (topic?: string) => void;
  onOpenRanks: () => void;
}

export function PlayZoneHub({
  lastTopic,
  progression,
  offlinePacks,
  onStartRapid,
  onStartMiniGame,
  onStartFriendTeach,
  onOpenRanks,
}: PlayZoneHubProps) {
  const [selectedTopic, setSelectedTopic] = useState(lastTopic || 'Black holes');
  const levelInfo = getLevelInfo(progression.xp);
  const dueReviews = getDueReviewTopics(progression.topicMastery, Date.now());

  const dailyPct = Math.min(
    100,
    Math.round((progression.dailyQuestionsCount / progression.dailyGoalTarget) * 100)
  );
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - dailyPct / 100);

  return (
    <div className="space-y-6">
      {/* Progression HUD Card */}
      <section
        aria-label="Your learning stats"
        className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7 grid grid-cols-1 md:grid-cols-3 gap-5 items-center"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-100 text-3xl flex items-center justify-center shrink-0">
            {levelInfo.current.emoji}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-500">Current Rank</div>
            <div className="text-xl font-display font-extrabold text-slate-900">
              {levelInfo.current.name}
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <div className="mt-1 text-xs text-slate-600 tabular-nums">
              {progression.xp} XP{' '}
              {levelInfo.next ? `· ${levelInfo.xpToNext} XP to ${levelInfo.next.name}` : '· Max Rank!'}
            </div>
          </div>
        </div>

        {/* Daily Goal Ring */}
        <div className="flex items-center gap-4 md:justify-center">
          <div className="relative w-16 h-16 shrink-0">
            <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="#10B981"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-slate-900 tabular-nums">
              {dailyPct}%
            </span>
          </div>
          <div>
            <div className="text-sm font-display font-bold text-slate-900">Daily Goal</div>
            <div className="text-xs text-slate-600 tabular-nums">
              {progression.dailyQuestionsCount} / {progression.dailyGoalTarget} questions today
            </div>
          </div>
        </div>

        {/* Streak & Quick Ranks button */}
        <div className="flex items-center justify-between md:justify-end gap-4">
          <div className="flex items-center gap-2">
            <Flame className="w-6 h-6 text-amber-500" aria-hidden="true" />
            <div>
              <div className="text-lg font-display font-extrabold text-slate-900 tabular-nums leading-none">
                {progression.streakDays} day{progression.streakDays === 1 ? '' : 's'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Learning streak</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenRanks}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer min-h-[42px] whitespace-nowrap"
          >
            Badges ({progression.unlockedBadges.length})
          </button>
        </div>
      </section>

      {/* Spaced Repetition Smart Revision Reminder */}
      {dueReviews.length > 0 ? (
        <section
          aria-label="Topics ready for review"
          className="bg-amber-50/80 rounded-3xl border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-base font-display font-bold text-amber-950">
                Smart Revision Time!
              </h2>
              <p className="text-xs text-amber-900">
                Quickly review <strong>{dueReviews[0].topic}</strong> so it sticks in your memory.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onStartRapid('rapid_fire', dueReviews[0].topic)}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer min-h-[40px] whitespace-nowrap"
          >
            Revise {dueReviews[0].topic}
          </button>
        </section>
      ) : null}

      {/* Quick Topic Bar */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center gap-3">
        <label htmlFor="hub-topic-input" className="text-sm font-bold text-slate-700 whitespace-nowrap">
          Play Topic:
        </label>
        <input
          id="hub-topic-input"
          type="text"
          value={selectedTopic}
          onChange={(e) => setSelectedTopic(e.target.value)}
          placeholder="Enter any topic..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
        {lastTopic && lastTopic !== selectedTopic ? (
          <button
            type="button"
            onClick={() => setSelectedTopic(lastTopic)}
            className="px-3.5 py-2 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Use &ldquo;{lastTopic}&rdquo;
          </button>
        ) : null}
      </section>

      {/* Main Play Modes Grid */}
      <section aria-label="Play Zone Games" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onStartRapid('rapid_fire', selectedTopic)}
          className="p-6 rounded-3xl bg-sky-600 hover:bg-sky-700 text-white text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[175px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center">
            <Zap className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-xl font-display font-extrabold">Rapid Fire Quiz</h3>
            <p className="mt-1 text-sm text-sky-100">
              10 timed questions, speed bonuses, combos (2x–5x), and 3 lifelines!
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartMiniGame('true_false', selectedTopic)}
          className="p-6 rounded-3xl bg-white hover:bg-emerald-50/60 border border-emerald-200 text-slate-900 text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[175px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Gamepad2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-xl font-display font-extrabold">8 Mini-Game Arcade</h3>
            <p className="mt-1 text-sm text-slate-600">
              True/False Swipe, Match Pairs, Emoji Riddle, Sequence Sorter &amp; more!
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartRapid('boss_battle', selectedTopic)}
          className="p-6 rounded-3xl bg-white hover:bg-rose-50/60 border border-rose-200 text-slate-900 text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[175px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
            <Swords className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-xl font-display font-extrabold">Boss Battle</h3>
            <p className="mt-1 text-sm text-slate-600">
              5-question showdown to defeat Professor Puzzle-Bot’s health bar!
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartRapid('daily', selectedTopic)}
          className="p-6 rounded-3xl bg-white hover:bg-amber-50/60 border border-amber-200 text-slate-900 text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[165px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Calendar className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-lg font-display font-extrabold">Daily Challenge</h3>
            <p className="mt-1 text-sm text-slate-600">
              Today’s shared 5-question quiz — compete with everyone!
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartRapid('two_player', selectedTopic)}
          className="p-6 rounded-3xl bg-white hover:bg-indigo-50/60 border border-indigo-200 text-slate-900 text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[165px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <Users className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-lg font-display font-extrabold">2-Player Mode</h3>
            <p className="mt-1 text-sm text-slate-600">
              Pass-and-play battle on one device with a live scoreboard!
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartFriendTeach(selectedTopic)}
          className="p-6 rounded-3xl bg-white hover:bg-sky-50/60 border border-sky-200 text-slate-900 text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[165px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center">
            <MessageSquareHeart className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-lg font-display font-extrabold">Explain It to a Friend</h3>
            <p className="mt-1 text-sm text-slate-600">
              Teach Sam (a confused 10-year-old) and earn a teacher rating!
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartRapid('notes', selectedTopic)}
          className="p-6 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[155px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <NotebookPen className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-lg font-display font-extrabold">Quiz Me on Anything</h3>
            <p className="mt-1 text-sm text-slate-600">
              Paste homework notes or a chapter to generate an instant quiz.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartRapid('weak_spots', selectedTopic)}
          className="p-6 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-left shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[155px]"
        >
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center">
            <Target className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="mt-4">
            <h3 className="text-lg font-display font-extrabold">
              Weak Spot Trainer ({progression.weakSpots.length})
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Turn questions you missed before into your strongest skills!
            </p>
          </div>
        </button>

        <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200 text-slate-900 flex flex-col justify-between min-h-[155px]">
          <div className="text-xs font-bold text-slate-500">Offline Quiz Vault</div>
          <div>
            <div className="text-2xl font-display font-extrabold text-slate-900 tabular-nums">
              {offlinePacks.length} saved
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Quizzes you play are auto-saved here so you can replay offline anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartRapid('rapid_fire', selectedTopic)}
            className="mt-3 text-xs font-bold text-sky-700 hover:underline text-left cursor-pointer"
          >
            Open Offline Quizzes →
          </button>
        </div>
      </section>
    </div>
  );
}
