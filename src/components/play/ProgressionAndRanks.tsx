import { useEffect, useState } from 'react';
import { Award, Crown, Medal, Trophy } from 'lucide-react';
import {
  BADGE_CATALOG,
  getLevelInfo,
  getMasteryTier,
  LEVEL_THRESHOLDS,
} from '../../utils/gameLogic.ts';
import type { LeaderboardEntry, ProgressionState } from '../../types/play.ts';

interface ProgressionAndRanksProps {
  progression: ProgressionState;
  onPracticeTopic: (topic: string) => void;
}

export function ProgressionAndRanks({
  progression,
  onPracticeTopic,
}: ProgressionAndRanksProps) {
  const [period, setPeriod] = useState<'weekly' | 'all_time'>('weekly');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);

  const levelInfo = getLevelInfo(progression.xp);
  const masteryList = Object.values(progression.topicMastery).sort((a, b) => b.xp - a.xp);

  useEffect(() => {
    let cancelled = false;
    setLoadingBoard(true);
    fetch(`/api/leaderboard?period=${period}`)
      .then((r) => r.json())
      .then((data: { entries?: LeaderboardEntry[] }) => {
        if (!cancelled) {
          setEntries(Array.isArray(data.entries) ? data.entries : []);
        }
      })
      .catch(() => {
        if (!cancelled) setEntries([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingBoard(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  return (
    <div className="space-y-6">
      {/* Levels Roadmap */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-slate-900">
              Your Explorer Rank: {levelInfo.current.emoji} {levelInfo.current.name}
            </h2>
            <p className="text-sm text-slate-600 tabular-nums">
              Total XP: {progression.xp} · Streak: {progression.streakDays} day{progression.streakDays === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {LEVEL_THRESHOLDS.map((lvl) => {
            const reached = progression.xp >= lvl.minXp;
            return (
              <div
                key={lvl.name}
                className={`p-3.5 rounded-2xl border text-center ${
                  reached
                    ? 'bg-sky-50 border-sky-300 text-sky-950'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <div className="text-2xl">{lvl.emoji}</div>
                <div className="mt-1 text-xs font-extrabold">{lvl.name}</div>
                <div className="text-[11px] tabular-nums">{lvl.minXp} XP</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges Gallery */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-600" aria-hidden="true" />
          <h2 className="text-xl font-display font-extrabold text-slate-900">
            Badges ({progression.unlockedBadges.length}/{BADGE_CATALOG.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BADGE_CATALOG.map((badge) => {
            const unlocked = progression.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  unlocked
                    ? 'bg-amber-50/70 border-amber-200 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <div className={`text-3xl ${unlocked ? '' : 'grayscale opacity-50'}`}>
                  {badge.emoji}
                </div>
                <div>
                  <div className="text-sm font-bold">{badge.name}</div>
                  <div className="text-xs leading-snug mt-0.5">{badge.description}</div>
                  <div className="text-[11px] font-bold mt-1.5">
                    {unlocked ? '✓ Unlocked' : 'Locked'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Topic Mastery Map */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          <h2 className="text-xl font-display font-extrabold text-slate-900">
            Topic Mastery Map
          </h2>
        </div>

        {masteryList.length === 0 ? (
          <p className="text-sm text-slate-600">
            Play any quiz round in the Play Zone to start filling up your Topic Mastery Map!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {masteryList.map((entry) => {
              const tier = getMasteryTier(entry);
              return (
                <div
                  key={entry.topic}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-slate-900 truncate">
                      {entry.topic}
                    </span>
                    <span className="text-xs font-bold text-emerald-700 shrink-0">
                      {tier.label}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white border border-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${tier.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                    <span>
                      {entry.correctCount}/{entry.questionsAnswered} correct
                    </span>
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(entry.topic)}
                      className="font-bold text-sky-700 hover:underline cursor-pointer"
                    >
                      Practice →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Leaderboard */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-sky-600" aria-hidden="true" />
            <h2 className="text-xl font-display font-extrabold text-slate-900">
              Leaderboard
            </h2>
          </div>

          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              aria-pressed={period === 'weekly'}
              onClick={() => setPeriod('weekly')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                period === 'weekly' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              aria-pressed={period === 'all_time'}
              onClick={() => setPeriod('all_time')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                period === 'all_time' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              All-Time
            </button>
          </div>
        </div>

        {loadingBoard ? (
          <p className="text-sm text-slate-500">Loading rankings...</p>
        ) : entries.length === 0 ? (
          <p className="text-sm text-slate-500">No scores recorded for this period yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {entries.map((row, idx) => (
              <div
                key={row.id}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-slate-100 font-display font-extrabold text-slate-700 flex items-center justify-center text-xs shrink-0 tabular-nums">
                    {idx < 3 ? <Medal className="w-4 h-4 text-amber-500" /> : idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{row.playerName}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {row.topic} · {row.mode}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-display font-extrabold text-sky-700 tabular-nums">
                    {row.score} pts
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">{row.accuracy}%</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
