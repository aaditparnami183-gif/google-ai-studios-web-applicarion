import { useMemo, useState } from 'react';
import { Bookmark, Flame, Search, Trash2, Trophy, X } from 'lucide-react';
import type { ProgressionState } from '../types/play.ts';
import type { ExplanationHistoryItem } from '../utils/storage.ts';

interface HistoryDrawerProps {
  isOpen: boolean;
  history: ExplanationHistoryItem[];
  progression: ProgressionState;
  onSelectEntry: (entry: ExplanationHistoryItem) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteEntry: (id: string) => void;
  onClose: () => void;
}

export function HistoryDrawer({
  isOpen,
  history,
  progression,
  onSelectEntry,
  onToggleFavorite,
  onDeleteEntry,
  onClose,
}: HistoryDrawerProps) {
  const [filterTab, setFilterTab] = useState<'all' | 'favorites'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (filterTab === 'favorites' && !item.isFavorite) return false;
      if (!q) return true;
      return (
        item.result.topicTitle.toLowerCase().includes(q) ||
        item.result.oneLineAnswer.toLowerCase().includes(q)
      );
    });
  }, [history, filterTab, query]);

  if (!isOpen) return null;

  const topicsCount = progression.explainedTopics.length;
  const hasCuriousCat = progression.unlockedBadges.includes('curious_cat') || topicsCount >= 5;
  const hasSuperLearner = progression.unlockedBadges.includes('super_learner') || topicsCount >= 20;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved explanations history"
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-md h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col animate-card-enter">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
              Learning History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your past explanations &amp; saved favorites
            </p>
          </div>
          <button
            type="button"
            aria-label="Close history"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Streak & Curiosity Badges Summary */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
              <Flame className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <div className="text-sm font-display font-extrabold text-slate-900 dark:text-slate-100">
                  {progression.streakDays} {progression.streakDays === 1 ? 'day' : 'days'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Daily Streak</div>
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
              <div>
                <div className="text-sm font-display font-extrabold text-slate-900 dark:text-slate-100">
                  {topicsCount} {topicsCount === 1 ? 'topic' : 'topics'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Explored</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div
              className={`p-2.5 rounded-xl border ${
                hasCuriousCat
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className="font-bold">🐱 Curious Cat</div>
              <div>{hasCuriousCat ? 'Unlocked!' : `${Math.min(5, topicsCount)}/5 topics`}</div>
            </div>
            <div
              className={`p-2.5 rounded-xl border ${
                hasSuperLearner
                  ? 'bg-violet-50 dark:bg-violet-950/50 border-violet-300 dark:border-violet-700 text-violet-900 dark:text-violet-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className="font-bold">🚀 Super Learner</div>
              <div>{hasSuperLearner ? 'Unlocked!' : `${Math.min(20, topicsCount)}/20 topics`}</div>
            </div>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="p-4 space-y-3 border-b border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search past topics..."
              aria-label="Search past topics"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                filterTab === 'all'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              All ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('favorites')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                filterTab === 'favorites'
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Saved ({history.filter((h) => h.isFavorite).length})
            </button>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-12 px-4 text-sm text-slate-500 dark:text-slate-400">
              {filterTab === 'favorites'
                ? 'No saved favorites yet. Tap Save on any explanation to bookmark it here!'
                : 'No explanations saved yet. Ask your first question to start building your library!'}
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60 hover:border-sky-300 dark:hover:border-sky-700 transition-colors space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectEntry(item)}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <div className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                      {item.result.topicTitle}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.level === 'adult' ? 'Adult beginner' : `Like I'm ${item.level}`} ·{' '}
                      {item.language}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={item.isFavorite ? 'Remove favorite' : 'Bookmark explanation'}
                      onClick={() => onToggleFavorite(item.id)}
                      className="w-8 h-8 rounded-lg hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${
                          item.isFavorite
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-400 hover:text-amber-500'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete from history"
                      onClick={() => onDeleteEntry(item.id)}
                      className="w-8 h-8 rounded-lg hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {item.result.oneLineAnswer}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
