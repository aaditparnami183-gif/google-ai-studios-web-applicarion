import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Flame,
  Gamepad2,
  History,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { AccessibilityModal } from './components/AccessibilityModal.tsx';
import { CompareCards } from './components/CompareCards.tsx';
import { ExplanationCards } from './components/ExplanationCards.tsx';
import { HistoryDrawer } from './components/HistoryDrawer.tsx';
import { LoadingStage } from './components/LoadingStage.tsx';
import { TopicComposer, type UploadedImageAsset } from './components/TopicComposer.tsx';
import { ExplainToFriend } from './components/play/ExplainToFriend.tsx';
import { MoreQuizModes } from './components/play/MoreQuizModes.tsx';
import { PlayZoneHub } from './components/play/PlayZoneHub.tsx';
import { ProgressionAndRanks } from './components/play/ProgressionAndRanks.tsx';
import { RapidFireGame, type RapidVariant } from './components/play/RapidFireGame.tsx';
import { StudyToolsView } from './components/play/StudyToolsView.tsx';
import {
  validateTopicInput,
  type AnalogyTheme,
  type ComparisonResult,
  type ExplainMode,
  type ExplanationLanguage,
  type ExplanationLength,
  type ExplanationResult,
  type ExplanationTone,
  type ReadingLevel,
} from './utils/explanation.ts';
import {
  BADGE_CATALOG,
  recordTopicExplained,
  updateProgressionAfterRound,
} from './utils/gameLogic.ts';
import {
  addHistoryEntry,
  applyAccessibilityClasses,
  loadAccessibilitySettings,
  loadHistory,
  loadOfflineQuizPacks,
  loadPlayerName,
  loadProgression,
  loadThemeMode,
  saveAccessibilitySettings,
  saveHistoryList,
  saveOfflineQuizPack,
  savePlayerName,
  saveProgression,
  saveThemeMode,
  type ExplanationHistoryItem,
} from './utils/storage.ts';
import type {
  AccessibilitySettings,
  BadgeId,
  FriendChallenge,
  MiniGameMode,
  OfflineQuizPack,
  ProgressionState,
  QuizDifficulty,
  QuizQuestion,
} from './types/play.ts';

type AppTab = 'learn' | 'play' | 'ranks' | 'tools';
type PlaySubView = 'hub' | 'rapid' | 'mini' | 'friend_teach';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('learn');
  const [playSubView, setPlaySubView] = useState<PlaySubView>('hub');
  const [rapidVariant, setRapidVariant] = useState<RapidVariant>('rapid_fire');
  const [miniMode, setMiniMode] = useState<MiniGameMode>('true_false');
  const [playTopicOverride, setPlayTopicOverride] = useState<string>('');
  const [activeChallenge, setActiveChallenge] = useState<FriendChallenge | null>(null);

  // Learn mode state & customization
  const [topicInput, setTopicInput] = useState('');
  const [level, setLevel] = useState<ReadingLevel>('10');
  const [theme, setTheme] = useState<AnalogyTheme>('random');
  const [tone, setTone] = useState<ExplanationTone>('calm');
  const [length, setLength] = useState<ExplanationLength>('medium');
  const [language, setLanguage] = useState<ExplanationLanguage>('English');
  const [uploadedImage, setUploadedImage] = useState<UploadedImageAsset | null>(null);

  // Compare mode state
  const [compareMode, setCompareMode] = useState(false);
  const [itemA, setItemA] = useState('');
  const [itemB, setItemB] = useState('');
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);

  // Active explanation result state
  const [activeTopic, setActiveTopic] = useState('');
  const [activeLevel, setActiveLevel] = useState<ReadingLevel>('10');
  const [activeLanguage, setActiveLanguage] = useState<ExplanationLanguage>('English');
  const [explanation, setExplanation] = useState<ExplanationResult | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [seenAnalogies, setSeenAnalogies] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [unlockedToast, setUnlockedToast] = useState<BadgeId | null>(null);

  // Persistent state: Play Zone, History, Theme, Accessibility
  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const [offlinePacks, setOfflinePacks] = useState<OfflineQuizPack[]>(() => loadOfflineQuizPacks());
  const [a11y, setA11y] = useState<AccessibilitySettings>(() => loadAccessibilitySettings());
  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName());
  const [history, setHistory] = useState<ExplanationHistoryItem[]>(() => loadHistory());
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => loadThemeMode());
  const [a11yModalOpen, setA11yModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const requestIdRef = useRef(0);
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    applyAccessibilityClasses(a11y);
    saveAccessibilitySettings(a11y);
  }, [a11y]);

  useEffect(() => {
    saveThemeMode(themeMode);
  }, [themeMode]);

  // Handle ?challenge=<id> URL param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const challengeId = params.get('challenge');
    if (challengeId) {
      fetch(`/api/challenges/${encodeURIComponent(challengeId)}`)
        .then((r) => r.json())
        .then((data: { challenge?: FriendChallenge }) => {
          if (data.challenge) {
            setActiveChallenge(data.challenge);
            setPlayTopicOverride(data.challenge.topic);
            setRapidVariant('challenge');
            setPlaySubView('rapid');
            setActiveTab('play');
          }
        })
        .catch(() => {});
    }
  }, []);

  const trackExplainedTopic = (topicTitle: string) => {
    const outcome = recordTopicExplained(progression, topicTitle);
    setProgression(outcome.nextState);
    saveProgression(outcome.nextState);
    if (outcome.newlyUnlockedBadges.length > 0) {
      setUnlockedToast(outcome.newlyUnlockedBadges[0]);
      window.setTimeout(() => setUnlockedToast(null), 5000);
    }
  };

  const runExplainRequest = async ({
    requestedTopic,
    requestedLevel,
    requestedTheme = theme,
    requestedTone = tone,
    requestedLength = length,
    requestedLanguage = language,
    mode,
    previous,
    avoidList,
    imageAsset = uploadedImage,
  }: {
    requestedTopic: string;
    requestedLevel: ReadingLevel;
    requestedTheme?: AnalogyTheme;
    requestedTone?: ExplanationTone;
    requestedLength?: ExplanationLength;
    requestedLanguage?: ExplanationLanguage;
    mode: ExplainMode;
    previous: ExplanationResult | null;
    avoidList: string[];
    imageAsset?: UploadedImageAsset | null;
  }) => {
    const check = validateTopicInput(requestedTopic, Boolean(imageAsset));
    if (!check.valid) {
      setValidationError(check.error || 'Please type a topic to explain.');
      return;
    }

    const requestId = ++requestIdRef.current;
    setValidationError(null);
    setApiError(null);
    setComparison(null);
    setIsLoading(true);
    setActiveTopic(check.topic);
    setActiveLevel(requestedLevel);
    setActiveLanguage(requestedLanguage);

    window.requestAnimationFrame(() => {
      resultsSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });

    try {
      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: check.topic,
          level: requestedLevel,
          theme: requestedTheme,
          tone: requestedTone,
          length: requestedLength,
          language: requestedLanguage,
          mode,
          previousExplanation: previous,
          avoidAnalogies: avoidList,
          image: imageAsset
            ? { data: imageAsset.data, mimeType: imageAsset.mimeType }
            : undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        explanation?: ExplanationResult;
        level?: ReadingLevel;
        error?: string;
      };

      if (requestId !== requestIdRef.current) return;

      if (!response.ok || !data.explanation) {
        throw new Error(
          data.error || 'Could not generate an explanation right now. Please try again.'
        );
      }

      const nextExplanation = data.explanation;
      setExplanation(nextExplanation);
      setActiveLevel(data.level ?? requestedLevel);

      if (mode === 'another_analogy' && nextExplanation.analogy) {
        setSeenAnalogies((prev) => [...prev, nextExplanation.analogy]);
      } else if (nextExplanation.analogy) {
        setSeenAnalogies([nextExplanation.analogy]);
      }

      if (nextExplanation.status === 'ok') {
        const updatedHistory = addHistoryEntry(history, {
          topic: check.topic,
          level: data.level ?? requestedLevel,
          theme: requestedTheme,
          tone: requestedTone,
          length: requestedLength,
          language: requestedLanguage,
          result: nextExplanation,
        });
        setHistory(updatedHistory);
        setActiveHistoryId(updatedHistory[0]?.id ?? null);
        trackExplainedTopic(nextExplanation.topicTitle || check.topic);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Something went wrong while contacting the teacher.';
      setApiError(message);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const runCompareRequest = async (overrideA?: string, overrideB?: string) => {
    const a = (overrideA ?? itemA).trim();
    const b = (overrideB ?? itemB).trim();
    if (!a || !b) {
      setValidationError('Please enter both things you want to compare!');
      return;
    }

    const requestId = ++requestIdRef.current;
    setValidationError(null);
    setApiError(null);
    setExplanation(null);
    setIsLoading(true);
    setActiveTopic(`${a} vs ${b}`);
    setActiveLevel(level);

    window.requestAnimationFrame(() => {
      resultsSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });

    try {
      const response = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemA: a,
          itemB: b,
          level,
          theme,
          tone,
          language,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        comparison?: ComparisonResult;
        error?: string;
      };

      if (requestId !== requestIdRef.current) return;
      if (!response.ok || !data.comparison) {
        throw new Error(data.error || 'Could not compare those two topics right now.');
      }

      setComparison(data.comparison);
      trackExplainedTopic(data.comparison.title || `${a} vs ${b}`);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setApiError(err instanceof Error ? err.message : 'Something went wrong while comparing.');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleSubmit = (overrideTopic?: string) => {
    const targetTopic = overrideTopic ?? topicInput;
    if (overrideTopic !== undefined) {
      setTopicInput(overrideTopic);
    }
    setCompareMode(false);
    void runExplainRequest({
      requestedTopic: targetTopic,
      requestedLevel: level,
      mode: 'explain',
      previous: null,
      avoidList: [],
    });
  };

  const handleLevelChange = (nextLevel: ReadingLevel) => {
    setLevel(nextLevel);
    if (compareMode && comparison && !isLoading) {
      return;
    }
    if (!compareMode && explanation && activeTopic && !isLoading) {
      void runExplainRequest({
        requestedTopic: activeTopic,
        requestedLevel: nextLevel,
        mode: 'explain',
        previous: null,
        avoidList: [],
      });
    }
  };

  const handleMakeSimpler = () => {
    if (!explanation || !activeTopic) return;
    const nextLevel: ReadingLevel = activeLevel === '15' || activeLevel === 'adult' ? '10' : '5';
    setLevel(nextLevel);
    void runExplainRequest({
      requestedTopic: activeTopic,
      requestedLevel: nextLevel,
      mode: 'simpler',
      previous: explanation,
      avoidList: [],
    });
  };

  const handleAnotherAnalogy = () => {
    if (!explanation || !activeTopic) return;
    void runExplainRequest({
      requestedTopic: activeTopic,
      requestedLevel: activeLevel,
      mode: 'another_analogy',
      previous: explanation,
      avoidList: seenAnalogies,
    });
  };

  const handleExplainAsStory = () => {
    if (!explanation || !activeTopic) return;
    void runExplainRequest({
      requestedTopic: activeTopic,
      requestedLevel: activeLevel,
      mode: 'story',
      previous: explanation,
      avoidList: [],
    });
  };

  const handleExplainWithJoke = () => {
    if (!explanation || !activeTopic) return;
    void runExplainRequest({
      requestedTopic: activeTopic,
      requestedLevel: activeLevel,
      mode: 'joke',
      previous: explanation,
      avoidList: [],
    });
  };

  const handleReset = () => {
    requestIdRef.current += 1;
    setTopicInput('');
    setItemA('');
    setItemB('');
    setUploadedImage(null);
    setActiveTopic('');
    setExplanation(null);
    setComparison(null);
    setActiveHistoryId(null);
    setSeenAnalogies([]);
    setValidationError(null);
    setApiError(null);
    setIsLoading(false);
    setActiveTab('learn');
  };

  const handleToggleFavorite = (targetId: string | null) => {
    if (!targetId) return;
    const next = history.map((item) =>
      item.id === targetId ? { ...item, isFavorite: !item.isFavorite } : item
    );
    setHistory(next);
    saveHistoryList(next);
  };

  const handleDeleteHistory = (targetId: string) => {
    const next = history.filter((item) => item.id !== targetId);
    setHistory(next);
    saveHistoryList(next);
    if (activeHistoryId === targetId) setActiveHistoryId(null);
  };

  const handleSelectHistoryEntry = (entry: ExplanationHistoryItem) => {
    setCompareMode(false);
    setComparison(null);
    setTopicInput(entry.topic);
    setActiveTopic(entry.topic);
    setLevel(entry.level);
    setActiveLevel(entry.level);
    setTheme(entry.theme);
    setTone(entry.tone);
    setLength(entry.length);
    setLanguage(entry.language);
    setActiveLanguage(entry.language);
    setExplanation(entry.result);
    setActiveHistoryId(entry.id);
    setActiveTab('learn');
    setHistoryOpen(false);
  };

  const handleSaveOfflinePack = (
    packTopic: string,
    packDifficulty: QuizDifficulty,
    packQuestions: QuizQuestion[]
  ) => {
    const updated = saveOfflineQuizPack({
      topic: packTopic,
      difficulty: packDifficulty,
      questions: packQuestions,
    });
    setOfflinePacks(updated);
  };

  const handleRoundFinished = (summary: {
    topic: string;
    modeLabel: string;
    totalQuestions: number;
    correctCount: number;
    avgResponseSec: number;
    score: number;
    missedQuestions: QuizQuestion[];
    bossDefeated?: boolean;
    dailyChallengeKey?: string;
  }) => {
    const outcome = updateProgressionAfterRound(progression, {
      topic: summary.topic,
      totalQuestions: summary.totalQuestions,
      correctCount: summary.correctCount,
      avgResponseSec: summary.avgResponseSec,
      score: summary.score,
      missedQuestions: summary.missedQuestions,
      bossDefeated: summary.bossDefeated,
      dailyChallengeKey: summary.dailyChallengeKey,
    });
    setProgression(outcome.nextState);
    saveProgression(outcome.nextState);
    return {
      xpEarned: outcome.xpEarned,
      newlyUnlockedBadges: outcome.newlyUnlockedBadges,
    };
  };

  const openRapidVariant = (variant: RapidVariant, topic?: string) => {
    setPlayTopicOverride(topic || activeTopic || 'Black holes');
    setRapidVariant(variant);
    setPlaySubView('rapid');
    setActiveTab('play');
  };

  const effectiveLastTopic = activeTopic || topicInput || 'Black holes';
  const activeHistoryItem = history.find((h) => h.id === activeHistoryId) ?? null;
  const toastBadge = unlockedToast
    ? BADGE_CATALOG.find((b) => b.id === unlockedToast) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* 3-Zone Top Bar */}
      <header className="no-print border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleReset();
            }}
            className="inline-flex items-center gap-2.5 text-lg sm:text-xl font-display font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg px-1"
          >
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs"
            >
              <BookOpen className="w-5 h-5" />
            </span>
            <span>Explain Like I&apos;m 10</span>
          </a>

          <nav aria-label="Main sections" className="hidden md:flex items-center gap-6 text-sm font-semibold">
            {(
              [
                { id: 'learn', label: 'Learn' },
                { id: 'play', label: 'Play Zone' },
                { id: 'ranks', label: 'Ranks & Badges' },
                { id: 'tools', label: 'Study Tools' },
              ] as const
            ).map((navItem) => (
              <button
                key={navItem.id}
                type="button"
                onClick={() => {
                  setActiveTab(navItem.id);
                  if (navItem.id === 'play') setPlaySubView('hub');
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeTab === navItem.id
                    ? 'border-sky-600 text-sky-700 dark:text-sky-400 font-bold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {navItem.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div
              title="Daily learning streak"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-extrabold whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              <span>{progression.streakDays}d</span>
            </div>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Open learning history"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              <History className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">History</span>
              {history.length > 0 ? (
                <span className="text-xs font-bold text-sky-700 dark:text-sky-300">
                  ({history.length})
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={themeMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              {themeMode === 'light' ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setA11yModalOpen(true)}
              aria-label="Reading and play settings"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile navigation bar */}
      <nav
        aria-label="Mobile sections"
        className="no-print md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-1.5 overflow-x-auto"
      >
        {(
          [
            { id: 'learn', label: 'Learn' },
            { id: 'play', label: 'Play Zone' },
            { id: 'ranks', label: 'Ranks' },
            { id: 'tools', label: 'Tools' },
          ] as const
        ).map((navItem) => (
          <button
            key={navItem.id}
            type="button"
            onClick={() => {
              setActiveTab(navItem.id);
              if (navItem.id === 'play') setPlaySubView('hub');
            }}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
              activeTab === navItem.id
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {navItem.label}
          </button>
        ))}
      </nav>

      {/* Badge Unlock Banner */}
      {toastBadge ? (
        <div
          role="status"
          className="no-print bg-emerald-600 text-white px-4 py-2.5 text-center text-sm font-bold animate-card-enter"
        >
          {toastBadge.emoji} New Badge Unlocked: {toastBadge.name}! ({toastBadge.description})
        </div>
      ) : null}

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {activeTab === 'learn' ? (
          <>
            <section className="no-print text-center max-w-2xl mx-auto space-y-3">
              <h1 className="text-3xl sm:text-5xl font-display font-extrabold tracking-tight text-slate-900 dark:text-white text-balance leading-tight">
                Big ideas, made super simple.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed text-balance">
                Type, speak, or snap any tricky topic for simple explanations, fun analogies, mini quizzes, and more.
              </p>
            </section>

            <div className="no-print">
              <TopicComposer
                topic={topicInput}
                level={level}
                theme={theme}
                tone={tone}
                length={length}
                language={language}
                compareMode={compareMode}
                itemA={itemA}
                itemB={itemB}
                uploadedImage={uploadedImage}
                isLoading={isLoading}
                validationError={validationError}
                onTopicChange={(val) => {
                  setTopicInput(val);
                  if (validationError) setValidationError(null);
                }}
                onLevelChange={handleLevelChange}
                onThemeChange={setTheme}
                onToneChange={setTone}
                onLengthChange={setLength}
                onLanguageChange={setLanguage}
                onCompareModeChange={(isCompare) => {
                  setCompareMode(isCompare);
                  setValidationError(null);
                }}
                onItemAChange={(val) => {
                  setItemA(val);
                  if (validationError) setValidationError(null);
                }}
                onItemBChange={(val) => {
                  setItemB(val);
                  if (validationError) setValidationError(null);
                }}
                onImageChange={setUploadedImage}
                onSubmit={handleSubmit}
                onCompareSubmit={runCompareRequest}
              />
            </div>

            {apiError ? (
              <section
                role="alert"
                className="no-print bg-rose-50 dark:bg-rose-950/50 rounded-3xl border border-rose-200 dark:border-rose-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <h2 className="text-base font-display font-bold text-rose-950 dark:text-rose-100">
                    Oops, we hit a small bump
                  </h2>
                  <p className="mt-1 text-sm text-rose-800 dark:text-rose-200">{apiError}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    compareMode ? void runCompareRequest() : handleSubmit(activeTopic || topicInput)
                  }
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
                >
                  Try again
                </button>
              </section>
            ) : null}

            <div ref={resultsSectionRef} className="space-y-6">
              {isLoading ? (
                <LoadingStage topic={activeTopic} />
              ) : comparison ? (
                <CompareCards comparison={comparison} level={activeLevel} />
              ) : explanation ? (
                <>
                  <ExplanationCards
                    result={explanation}
                    level={activeLevel}
                    language={activeLanguage}
                    length={length}
                    isUpdating={isLoading}
                    isFavorite={Boolean(activeHistoryItem?.isFavorite)}
                    onToggleFavorite={() => handleToggleFavorite(activeHistoryId)}
                    onMakeSimpler={handleMakeSimpler}
                    onAnotherAnalogy={handleAnotherAnalogy}
                    onExplainAsStory={handleExplainAsStory}
                    onExplainWithJoke={handleExplainWithJoke}
                    onExploreTopic={(nextTopic) => handleSubmit(nextTopic)}
                  />

                  {/* Bridge to Play Zone */}
                  <div className="no-print bg-sky-600 rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                    <div>
                      <h2 className="text-xl font-display font-extrabold">
                        Ready to test your brain on {explanation.topicTitle}?
                      </h2>
                      <p className="text-sm text-sky-100 mt-0.5">
                        Jump into the Play Zone for a Rapid Fire quiz, Boss Battle, or 8 mini-games!
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openRapidVariant('rapid_fire', explanation.topicTitle)}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-sky-900 hover:bg-sky-50 font-display font-extrabold text-sm cursor-pointer min-h-[44px]"
                      >
                        <Gamepad2 className="w-4 h-4" />
                        <span>Play Rapid Fire!</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-sm cursor-pointer min-h-[44px]"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>New Topic</span>
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <section aria-label="How it works" className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
                    <div className="text-2xl" aria-hidden="true">🎯</div>
                    <h2 className="mt-2.5 text-base font-display font-bold text-slate-900 dark:text-slate-100">
                      7 Clear Learning Cards
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      One-line answers, analogies, fun facts, key words, visual flows, and quick checks.
                    </p>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
                    <div className="text-2xl" aria-hidden="true">🍕</div>
                    <h2 className="mt-2.5 text-base font-display font-bold text-slate-900 dark:text-slate-100">
                      Cricket, Food &amp; Jokes
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Pick your analogy theme, tone, length, and Indian or English languages.
                    </p>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
                    <div className="text-2xl" aria-hidden="true">⚡</div>
                    <h2 className="mt-2.5 text-base font-display font-bold text-slate-900 dark:text-slate-100">
                      Quizzes &amp; Play Zone
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Flip flashcards, teach it back, ask &ldquo;But why?&rdquo;, or play 8 arcade quiz games.
                    </p>
                  </div>
                </section>
              )}
            </div>
          </>
        ) : activeTab === 'play' ? (
          playSubView === 'hub' ? (
            <PlayZoneHub
              lastTopic={effectiveLastTopic}
              progression={progression}
              offlinePacks={offlinePacks}
              onStartRapid={(variant, topic) => openRapidVariant(variant, topic)}
              onStartMiniGame={(mode, topic) => {
                setPlayTopicOverride(topic || effectiveLastTopic);
                setMiniMode(mode || 'true_false');
                setPlaySubView('mini');
              }}
              onStartFriendTeach={(topic) => {
                setPlayTopicOverride(topic || effectiveLastTopic);
                setPlaySubView('friend_teach');
              }}
              onOpenRanks={() => setActiveTab('ranks')}
            />
          ) : playSubView === 'rapid' ? (
            <RapidFireGame
              initialTopic={playTopicOverride || effectiveLastTopic}
              initialVariant={rapidVariant}
              progression={progression}
              offlinePacks={offlinePacks}
              playerName={playerName}
              muted={a11y.muted}
              activeChallenge={activeChallenge}
              onToggleMute={() => setA11y((prev) => ({ ...prev, muted: !prev.muted }))}
              onSaveOfflinePack={handleSaveOfflinePack}
              onRoundFinished={handleRoundFinished}
              onBackToHub={() => {
                setActiveChallenge(null);
                setPlaySubView('hub');
              }}
            />
          ) : playSubView === 'mini' ? (
            <MoreQuizModes
              initialTopic={playTopicOverride || effectiveLastTopic}
              initialMode={miniMode}
              muted={a11y.muted}
              onCompleteGame={(summary) => {
                handleRoundFinished({
                  topic: summary.topic,
                  modeLabel: summary.modeLabel,
                  totalQuestions: summary.totalQuestions,
                  correctCount: summary.correctCount,
                  avgResponseSec: 5,
                  score: summary.score,
                  missedQuestions: [],
                });
              }}
              onBackToHub={() => setPlaySubView('hub')}
            />
          ) : (
            <ExplainToFriend
              initialTopic={playTopicOverride || effectiveLastTopic}
              onAwardXp={(xpEarned, topic) => {
                handleRoundFinished({
                  topic,
                  modeLabel: 'Explain to a Friend',
                  totalQuestions: 3,
                  correctCount: 3,
                  avgResponseSec: 5,
                  score: xpEarned * 4,
                  missedQuestions: [],
                });
              }}
              onBackToHub={() => setPlaySubView('hub')}
            />
          )
        ) : activeTab === 'ranks' ? (
          <ProgressionAndRanks
            progression={progression}
            onPracticeTopic={(topic) => openRapidVariant('rapid_fire', topic)}
          />
        ) : (
          <StudyToolsView lastTopic={effectiveLastTopic} />
        )}
      </main>

      <HistoryDrawer
        isOpen={historyOpen}
        history={history}
        progression={progression}
        onSelectEntry={handleSelectHistoryEntry}
        onToggleFavorite={(id) => handleToggleFavorite(id)}
        onDeleteEntry={handleDeleteHistory}
        onClose={() => setHistoryOpen(false)}
      />

      <AccessibilityModal
        isOpen={a11yModalOpen}
        settings={a11y}
        playerName={playerName}
        onPlayerNameChange={(name) => {
          setPlayerName(name);
          savePlayerName(name);
        }}
        onChange={setA11y}
        onClose={() => setA11yModalOpen(false)}
      />
    </div>
  );
}
