import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Copy,
  Download,
  Flame,
  HeartCrack,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  RotateCcw,
  Share2,
  Shield,
  SkipForward,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { EXAMPLE_TOPICS } from '../../utils/explanation.ts';
import {
  BADGE_CATALOG,
  buildChallengeShareMessage,
  calculateQuestionScore,
  getComboMultiplier,
  getLevelInfo,
  getNextAdaptiveDifficulty,
  getQuizMasterReaction,
} from '../../utils/gameLogic.ts';
import { launchConfettiBurst, renderResultCardDataUrl } from '../../utils/resultCard.ts';
import {
  playBossHitSound,
  playCorrectSound,
  playLifelineSound,
  playTickSound,
  playVictorySound,
  playWrongSound,
} from '../../utils/soundFx.ts';
import type {
  BadgeId,
  FriendChallenge,
  OfflineQuizPack,
  ProgressionState,
  QuizDifficulty,
  QuizQuestion,
  RapidFireModeDifficulty,
} from '../../types/play.ts';

export type RapidVariant = 'rapid_fire' | 'boss_battle' | 'two_player' | 'daily' | 'weak_spots' | 'notes' | 'challenge';

interface MissedReviewItem {
  question: QuizQuestion;
  chosenIndex: number;
  aiNote?: string;
}

interface RapidFireGameProps {
  initialTopic: string;
  initialVariant: RapidVariant;
  progression: ProgressionState;
  offlinePacks: OfflineQuizPack[];
  playerName: string;
  muted: boolean;
  activeChallenge?: FriendChallenge | null;
  onToggleMute: () => void;
  onSaveOfflinePack: (topic: string, difficulty: QuizDifficulty, questions: QuizQuestion[]) => void;
  onRoundFinished: (summary: {
    topic: string;
    modeLabel: string;
    totalQuestions: number;
    correctCount: number;
    avgResponseSec: number;
    score: number;
    missedQuestions: QuizQuestion[];
    bossDefeated?: boolean;
    dailyChallengeKey?: string;
  }) => { xpEarned: number; newlyUnlockedBadges: BadgeId[] };
  onBackToHub: () => void;
}

const QUESTION_DURATION = 10;

export function RapidFireGame({
  initialTopic,
  initialVariant,
  progression,
  offlinePacks,
  playerName,
  muted,
  activeChallenge,
  onToggleMute,
  onSaveOfflinePack,
  onRoundFinished,
  onBackToHub,
}: RapidFireGameProps) {
  const [variant, setVariant] = useState<RapidVariant>(initialVariant);
  const [topic, setTopic] = useState(initialTopic || 'Black holes');
  const [notesInput, setNotesInput] = useState('');
  const [difficulty, setDifficulty] = useState<RapidFireModeDifficulty>('easy');
  const [player1Name, setPlayer1Name] = useState(playerName || 'Player 1');
  const [player2Name, setPlayer2Name] = useState('Player 2');

  const [phase, setPhase] = useState<'setup' | 'loading' | 'playing' | 'summary'>('setup');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [nextBatch, setNextBatch] = useState<QuizQuestion[]>([]);
  const [isPrefetching, setIsPrefetching] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_DURATION);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [reactionText, setReactionText] = useState('');
  const [shakeCard, setShakeCard] = useState(false);

  // Score & streaks
  const [score, setScore] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [responseTimes, setResponseTimes] = useState<number[]>([]);
  const [missedItems, setMissedItems] = useState<MissedReviewItem[]>([]);
  const [adaptiveLevel, setAdaptiveLevel] = useState<QuizDifficulty>('easy');
  const [bossHp, setBossHp] = useState(100);
  const [suddenDeathEnded, setSuddenDeathEnded] = useState(false);

  // Lifelines & Professor hint
  const [used5050, setUsed5050] = useState(false);
  const [usedSkip, setUsedSkip] = useState(false);
  const [usedExtraTime, setUsedExtraTime] = useState(false);
  const [hiddenOptions, setHiddenOptions] = useState<number[]>([]);
  const [professorHint, setProfessorHint] = useState<string | null>(null);
  const [loadingHint, setLoadingHint] = useState(false);

  // Post-wrong & summary extras
  const [mistakeHelperText, setMistakeHelperText] = useState<string | null>(null);
  const [loadingMistakeHelper, setLoadingMistakeHelper] = useState(false);
  const [summaryMeta, setSummaryMeta] = useState<{
    xpEarned: number;
    newlyUnlockedBadges: BadgeId[];
  } | null>(null);
  const [dailyInfo, setDailyInfo] = useState<{
    dateKey: string;
    nextResetIso: string;
  } | null>(null);
  const [countdownLabel, setCountdownLabel] = useState('');
  const [resultCardUrl, setResultCardUrl] = useState<string | null>(null);
  const [challengeLink, setChallengeLink] = useState<string | null>(null);
  const [copiedChallenge, setCopiedChallenge] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const questionStartRef = useRef<number>(Date.now());
  const roundReportedRef = useRef(false);

  useEffect(() => {
    setVariant(initialVariant);
    if (initialTopic) setTopic(initialTopic);
  }, [initialVariant, initialTopic]);

  // Countdown timer for Daily Challenge "come back tomorrow"
  useEffect(() => {
    if (!dailyInfo?.nextResetIso) return;
    const updateClock = () => {
      const diff = Math.max(0, new Date(dailyInfo.nextResetIso).getTime() - Date.now());
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdownLabel(`${hrs}h ${mins}m ${secs}s`);
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, [dailyInfo]);

  const finishRound = useCallback(
    (finalParams: {
      finalScore: number;
      finalCorrect: number;
      finalTimes: number[];
      finalMissed: MissedReviewItem[];
      answeredTotal: number;
      finalBossHp: number;
    }) => {
      if (roundReportedRef.current) return;
      roundReportedRef.current = true;
      setPhase('summary');

      const avgSec =
        finalParams.finalTimes.length > 0
          ? Number(
              (
                finalParams.finalTimes.reduce((a, b) => a + b, 0) / finalParams.finalTimes.length
              ).toFixed(1)
            )
          : 5;

      const accuracy =
        finalParams.answeredTotal > 0
          ? Math.round((finalParams.finalCorrect / finalParams.answeredTotal) * 100)
          : 0;

      const modeLabel =
        variant === 'boss_battle'
          ? 'Boss Battle'
          : variant === 'two_player'
          ? '2-Player Battle'
          : variant === 'daily'
          ? 'Daily Challenge'
          : variant === 'weak_spots'
          ? 'Weak Spot Trainer'
          : 'Rapid Fire';

      const bossDefeated = variant === 'boss_battle' && finalParams.finalBossHp <= 0;
      if (accuracy >= 70 || bossDefeated) {
        playVictorySound(muted);
        launchConfettiBurst(rootRef.current);
      }

      const progressionUpdate = onRoundFinished({
        topic,
        modeLabel,
        totalQuestions: finalParams.answeredTotal,
        correctCount: finalParams.finalCorrect,
        avgResponseSec: avgSec,
        score: finalParams.finalScore,
        missedQuestions: finalParams.finalMissed.map((m) => m.question),
        bossDefeated,
        dailyChallengeKey: variant === 'daily' ? dailyInfo?.dateKey : undefined,
      });

      setSummaryMeta(progressionUpdate);

      // Generate shareable result card PNG
      const lvl = getLevelInfo(progression.xp + progressionUpdate.xpEarned).current.name;
      const cardDataUrl = renderResultCardDataUrl({
        topic,
        modeLabel,
        score: finalParams.finalScore,
        accuracy,
        bestStreak,
        levelName: lvl,
      });
      setResultCardUrl(cardDataUrl);

      // Submit to backend leaderboard
      void fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: playerName || 'Curious Explorer',
          topic,
          mode: modeLabel,
          score: finalParams.finalScore,
          accuracy,
        }),
      }).catch(() => {});
    },
    [bestStreak, dailyInfo?.dateKey, muted, onRoundFinished, playerName, progression.xp, topic, variant]
  );

  // Active 10-second question countdown
  useEffect(() => {
    if (phase !== 'playing' || isLocked) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        if (prev <= 4) {
          playTickSound(muted);
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, isLocked, currentIndex, muted]);

  // Trigger timeout answer when timeLeft hits 0
  useEffect(() => {
    if (phase === 'playing' && !isLocked && timeLeft === 0) {
      handleSelectOption(-1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, phase, isLocked]);

  // Background prefetch next batch of 10 in Rapid Fire
  useEffect(() => {
    if (
      phase === 'playing' &&
      variant === 'rapid_fire' &&
      currentIndex >= 5 &&
      nextBatch.length === 0 &&
      !isPrefetching
    ) {
      setIsPrefetching(true);
      void fetch('/api/quiz/rapid-fire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          difficulty,
          count: 10,
          avoidQuestions: questions.map((q) => q.question),
        }),
      })
        .then((r) => r.json())
        .then((data: { questions?: QuizQuestion[] }) => {
          if (Array.isArray(data.questions) && data.questions.length > 0) {
            setNextBatch(data.questions);
          }
        })
        .catch(() => {})
        .finally(() => setIsPrefetching(false));
    }
  }, [currentIndex, difficulty, isPrefetching, nextBatch.length, phase, questions, topic, variant]);

  const resetRoundState = (loadedQuestions: QuizQuestion[], activeTopicLabel: string) => {
    roundReportedRef.current = false;
    setQuestions(loadedQuestions);
    setNextBatch([]);
    setTopic(activeTopicLabel);
    setCurrentIndex(0);
    setTimeLeft(QUESTION_DURATION);
    setSelectedOption(null);
    setIsLocked(false);
    setReactionText('');
    setShakeCard(false);
    setScore(0);
    setP2Score(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setResponseTimes([]);
    setMissedItems([]);
    setAdaptiveLevel('easy');
    setBossHp(100);
    setSuddenDeathEnded(false);
    setUsed5050(false);
    setUsedSkip(false);
    setUsedExtraTime(false);
    setHiddenOptions([]);
    setProfessorHint(null);
    setMistakeHelperText(null);
    setSummaryMeta(null);
    setResultCardUrl(null);
    setChallengeLink(null);
    setCopiedChallenge(false);
    questionStartRef.current = Date.now();
    setPhase('playing');
  };

  const startQuiz = async (overridePack?: OfflineQuizPack) => {
    setErrorMsg(null);

    if (overridePack) {
      resetRoundState(overridePack.questions, overridePack.topic);
      return;
    }

    if (variant === 'challenge' && activeChallenge) {
      resetRoundState(activeChallenge.questions, activeChallenge.topic);
      return;
    }

    if (variant === 'weak_spots') {
      if (progression.weakSpots.length === 0) {
        setErrorMsg('You have no missed questions saved yet! Play a Rapid Fire round first.');
        return;
      }
      const weakQs = progression.weakSpots.slice(0, 10).map((w) => w.question);
      resetRoundState(weakQs, 'Weak Spot Review');
      return;
    }

    if (variant === 'notes' && !notesInput.trim()) {
      setErrorMsg('Paste some study notes or a paragraph first so I can quiz you on it!');
      return;
    }

    if (variant !== 'daily' && variant !== 'notes' && !topic.trim()) {
      setErrorMsg('Pick or type a topic to start!');
      return;
    }

    setPhase('loading');

    try {
      if (variant === 'daily') {
        const res = await fetch('/api/daily-challenge');
        const data = (await res.json()) as {
          dateKey?: string;
          topic?: string;
          questions?: QuizQuestion[];
          nextResetIso?: string;
          error?: string;
        };
        if (!res.ok || !data.questions?.length) {
          throw new Error(data.error || 'Could not load today’s Daily Challenge.');
        }
        setDailyInfo({
          dateKey: data.dateKey ?? '',
          nextResetIso: data.nextResetIso ?? '',
        });
        resetRoundState(data.questions, data.topic || 'Daily Challenge');
        return;
      }

      const desiredCount = variant === 'boss_battle' ? 5 : 10;
      const apiDiff =
        difficulty === 'sudden_death'
          ? 'medium'
          : difficulty === 'adaptive'
          ? 'adaptive'
          : difficulty;

      const res = await fetch('/api/quiz/rapid-fire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: variant === 'notes' ? 'Custom Study Notes' : topic.trim(),
          notes: variant === 'notes' ? notesInput.trim() : undefined,
          difficulty: apiDiff,
          count: desiredCount,
        }),
      });
      const data = (await res.json()) as {
        questions?: QuizQuestion[];
        topic?: string;
        error?: string;
      };
      if (!res.ok || !data.questions?.length) {
        throw new Error(data.error || 'Could not build quiz questions.');
      }

      const resolvedTopic = data.topic || topic.trim();
      onSaveOfflinePack(
        resolvedTopic,
        apiDiff === 'adaptive' ? 'medium' : apiDiff,
        data.questions
      );
      resetRoundState(data.questions, resolvedTopic);
    } catch (err) {
      setPhase('setup');
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong loading the quiz.'
      );
    }
  };

  const handleSelectOption = (chosenIdx: number) => {
    if (isLocked || phase !== 'playing') return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    setIsLocked(true);
    setSelectedOption(chosenIdx);

    const elapsedSec = Math.max(
      0.4,
      Math.min(QUESTION_DURATION, (Date.now() - questionStartRef.current) / 1000)
    );
    const updatedTimes = [...responseTimes, elapsedSec];
    setResponseTimes(updatedTimes);

    const isCorrect = chosenIdx === currentQ.correctIndex;
    const isPlayer2Turn = variant === 'two_player' && currentIndex % 2 === 1;

    if (isCorrect) {
      const nextStreak = streak + 1;
      const scored = calculateQuestionScore({
        correct: true,
        timeLeftSec: timeLeft,
        totalTimeSec: QUESTION_DURATION,
        newStreak: nextStreak,
      });

      if (isPlayer2Turn) {
        setP2Score((p) => p + scored.pointsEarned);
      } else {
        setScore((p) => p + scored.pointsEarned);
      }
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
      setReactionText(
        getQuizMasterReaction({ correct: true, responseSec: elapsedSec, streak: nextStreak })
      );

      if (variant === 'boss_battle') {
        playBossHitSound(muted);
        setBossHp((hp) => Math.max(0, hp - 20));
      } else {
        playCorrectSound(muted, nextStreak);
      }

      if (difficulty === 'adaptive') {
        setAdaptiveLevel((lvl) => getNextAdaptiveDifficulty(lvl, nextStreak, false));
      }
    } else {
      playWrongSound(muted);
      setShakeCard(true);
      window.setTimeout(() => setShakeCard(false), 380);
      setStreak(0);
      setMissedItems((prev) => [...prev, { question: currentQ, chosenIndex: chosenIdx }]);
      setReactionText(
        getQuizMasterReaction({ correct: false, responseSec: elapsedSec, streak: 0 })
      );

      if (difficulty === 'adaptive') {
        setAdaptiveLevel((lvl) => getNextAdaptiveDifficulty(lvl, 0, true));
      }

      if (difficulty === 'sudden_death') {
        setSuddenDeathEnded(true);
      }
    }
  };

  const handleNextQuestion = () => {
    const isLast = currentIndex + 1 >= questions.length || suddenDeathEnded;
    if (isLast) {
      finishRound({
        finalScore: score,
        finalCorrect: correctCount,
        finalTimes: responseTimes,
        finalMissed: missedItems,
        answeredTotal: currentIndex + 1,
        finalBossHp: bossHp,
      });
      return;
    }

    setCurrentIndex((i) => i + 1);
    setTimeLeft(QUESTION_DURATION);
    setSelectedOption(null);
    setIsLocked(false);
    setReactionText('');
    setHiddenOptions([]);
    setProfessorHint(null);
    setMistakeHelperText(null);
    questionStartRef.current = Date.now();
  };

  const handle5050 = () => {
    if (used5050 || isLocked) return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQ.correctIndex);
    const toHide = wrongIndices.slice(0, 2);
    setHiddenOptions(toHide);
    setUsed5050(true);
    playLifelineSound(muted);
  };

  const handleSkip = () => {
    if (usedSkip || isLocked) return;
    setUsedSkip(true);
    playLifelineSound(muted);
    if (currentIndex + 1 >= questions.length) {
      finishRound({
        finalScore: score,
        finalCorrect: correctCount,
        finalTimes: responseTimes,
        finalMissed: missedItems,
        answeredTotal: Math.max(1, currentIndex),
        finalBossHp: bossHp,
      });
      return;
    }
    setCurrentIndex((i) => i + 1);
    setTimeLeft(QUESTION_DURATION);
    setSelectedOption(null);
    setHiddenOptions([]);
    setProfessorHint(null);
    setMistakeHelperText(null);
    questionStartRef.current = Date.now();
  };

  const handleExtraTime = () => {
    if (usedExtraTime || isLocked) return;
    setTimeLeft((t) => Math.min(15, t + 5));
    setUsedExtraTime(true);
    playLifelineSound(muted);
  };

  const handleProfessorHint = async () => {
    const currentQ = questions[currentIndex];
    if (!currentQ || loadingHint || professorHint || isLocked) return;
    setLoadingHint(true);
    setScore((s) => Math.max(0, s - 25));
    try {
      const res = await fetch('/api/quiz/professor-hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          question: currentQ.question,
          options: currentQ.options,
        }),
      });
      const data = (await res.json()) as { hint?: string };
      setProfessorHint(data.hint || 'Think carefully about what each choice actually does!');
    } catch {
      setProfessorHint('The Professor says: Eliminate the two wildest options first!');
    } finally {
      setLoadingHint(false);
    }
  };

  const handleExplainMistake = async (mode: 'simpler' | 'analogy') => {
    const currentQ = questions[currentIndex];
    if (!currentQ || loadingMistakeHelper) return;
    setLoadingMistakeHelper(true);
    try {
      const res = await fetch('/api/quiz/explain-mistake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          question: currentQ.question,
          wrongAnswer:
            selectedOption !== null && selectedOption >= 0
              ? currentQ.options[selectedOption]
              : 'Ran out of time',
          correctAnswer: currentQ.options[currentQ.correctIndex],
          mode,
        }),
      });
      const data = (await res.json()) as { explanation?: string };
      setMistakeHelperText(data.explanation || currentQ.explanation);
    } catch {
      setMistakeHelperText(currentQ.explanation);
    } finally {
      setLoadingMistakeHelper(false);
    }
  };

  const handleCreateChallengeLink = async () => {
    if (challengeLink) return;
    try {
      const res = await fetch('/api/challenges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorName: playerName || 'A Friend',
          topic,
          scoreToBeat: score,
          difficulty: difficulty === 'hard' || difficulty === 'medium' ? difficulty : 'easy',
          questions,
        }),
      });
      const data = (await res.json()) as { challenge?: FriendChallenge };
      if (data.challenge?.id) {
        const url = `${window.location.origin}/?challenge=${data.challenge.id}`;
        setChallengeLink(url);
      }
    } catch {
      const url = `${window.location.origin}/?topic=${encodeURIComponent(topic)}`;
      setChallengeLink(url);
    }
  };

  const currentQuestion = questions[currentIndex];
  const timerPercent = Math.max(0, Math.min(100, (timeLeft / QUESTION_DURATION) * 100));
  const timerColor =
    timeLeft > 6 ? 'bg-emerald-500' : timeLeft > 3 ? 'bg-amber-500' : 'bg-rose-500';
  const combo = getComboMultiplier(streak);
  const isP2Turn = variant === 'two_player' && currentIndex % 2 === 1;

  if (phase === 'loading') {
    return (
      <div
        ref={rootRef}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center space-y-4"
      >
        <div className="mx-auto w-16 h-16 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center animate-float text-3xl">
          ⚡
        </div>
        <h2 className="text-2xl font-display font-bold text-slate-900">
          Building your {variant === 'boss_battle' ? 'Boss Battle' : 'Rapid Fire Quiz'}...
        </h2>
        <p className="text-sm text-slate-600">
          Cooking up fresh questions about &ldquo;{topic}&rdquo; just for you!
        </p>
      </div>
    );
  }

  if (phase === 'setup') {
    return (
      <div ref={rootRef} className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-display font-extrabold text-slate-900">
                {variant === 'boss_battle'
                  ? '🛡️ Boss Battle (5 Questions)'
                  : variant === 'two_player'
                  ? '👥 2-Player Battle'
                  : variant === 'daily'
                  ? '📅 Daily Challenge'
                  : variant === 'weak_spots'
                  ? '🎯 Weak Spot Trainer'
                  : variant === 'notes'
                  ? '📝 Quiz Me on Anything'
                  : variant === 'challenge' && activeChallenge
                  ? `🏆 Challenge from ${activeChallenge.creatorName}`
                  : '⚡ Rapid Fire Quiz'}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {variant === 'boss_battle'
                  ? 'Answer 5 questions to knock out Professor Puzzle-Bot’s health bar!'
                  : variant === 'two_player'
                  ? 'Take turns on the same device and see who wins the trophy!'
                  : variant === 'daily'
                  ? 'One 5-question quiz every day — the same questions for everyone!'
                  : variant === 'weak_spots'
                  ? `Practice ${progression.weakSpots.length} questions you missed before.`
                  : variant === 'notes'
                  ? 'Paste notes or a textbook paragraph and play a rapid-fire quiz on it!'
                  : variant === 'challenge' && activeChallenge
                  ? `Beat ${activeChallenge.creatorName}'s score of ${activeChallenge.scoreToBeat} on ${activeChallenge.topic}!`
                  : '10 questions, 10 seconds each, combo multipliers, and lifelines.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToHub}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer min-h-[42px]"
            >
              All Games
            </button>
          </div>

          {/* Mode tabs inside Rapid Fire arena */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quiz mode variant">
            {(
              [
                { id: 'rapid_fire', label: 'Rapid Fire' },
                { id: 'boss_battle', label: 'Boss Battle' },
                { id: 'two_player', label: '2-Player' },
                { id: 'daily', label: 'Daily Challenge' },
                { id: 'weak_spots', label: `Weak Spots (${progression.weakSpots.length})` },
                { id: 'notes', label: 'Quiz My Notes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={variant === tab.id}
                onClick={() => {
                  setVariant(tab.id);
                  setErrorMsg(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                  variant === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {variant === 'notes' ? (
            <div>
              <label htmlFor="notes-quiz-input" className="block text-sm font-semibold text-slate-700 mb-2">
                Paste your study notes or chapter text
              </label>
              <textarea
                id="notes-quiz-input"
                rows={5}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Paste a science paragraph, history notes, or anything you are studying..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          ) : variant !== 'daily' && variant !== 'weak_spots' && variant !== 'challenge' ? (
            <div className="space-y-3">
              <label htmlFor="quiz-topic-input" className="block text-sm font-semibold text-slate-700">
                Choose or type a topic
              </label>
              <input
                id="quiz-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Black holes, Volcanoes, Fractions..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_TOPICS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setTopic(ex)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer min-h-[36px] ${
                      topic === ex
                        ? 'bg-amber-200 text-amber-950 border-amber-300'
                        : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {variant === 'two_player' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p1-name" className="block text-xs font-semibold text-slate-600 mb-1">
                  Player 1 Name
                </label>
                <input
                  id="p1-name"
                  type="text"
                  value={player1Name}
                  onChange={(e) => setPlayer1Name(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p2-name" className="block text-xs font-semibold text-slate-600 mb-1">
                  Player 2 Name
                </label>
                <input
                  id="p2-name"
                  type="text"
                  value={player2Name}
                  onChange={(e) => setPlayer2Name(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          ) : null}

          {variant !== 'daily' && variant !== 'weak_spots' ? (
            <div className="space-y-2">
              <div className="text-sm font-semibold text-slate-700">Difficulty Mode</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: 'easy', label: 'Easy', sub: 'Gentle' },
                    { id: 'medium', label: 'Medium', sub: 'Balanced' },
                    { id: 'hard', label: 'Hard', sub: 'Brain teaser' },
                    { id: 'adaptive', label: 'Adaptive', sub: 'AI adjusts' },
                    { id: 'sudden_death', label: 'Sudden Death', sub: '1 miss = over' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={difficulty === d.id}
                    onClick={() => setDifficulty(d.id)}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer min-h-[56px] ${
                      difficulty === d.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-sm font-bold">{d.label}</div>
                    <div className={`text-xs ${difficulty === d.id ? 'text-indigo-100' : 'text-slate-500'}`}>
                      {d.sub}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {errorMsg ? (
            <p role="alert" className="text-sm font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl p-3.5">
              {errorMsg}
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => void startQuiz()}
            className="w-full py-4 px-6 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-extrabold text-lg shadow-sm flex items-center justify-center gap-2 cursor-pointer min-h-[56px]"
          >
            <Sparkles className="w-5 h-5" aria-hidden="true" />
            <span>
              {variant === 'boss_battle'
                ? 'Battle the Boss!'
                : variant === 'daily'
                ? 'Play Today’s Daily Challenge'
                : 'Start Round!'}
            </span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Offline Mode Saved Quizzes */}
        {offlinePacks.length > 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-3">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <h3 className="text-base font-display font-bold text-slate-900">
                Offline-Ready Quizzes ({offlinePacks.length})
              </h3>
            </div>
            <p className="text-xs text-slate-600">
              Previously generated quizzes saved on your device — play anytime even without internet!
            </p>
            <div className="flex flex-wrap gap-2">
              {offlinePacks.slice(0, 8).map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => void startQuiz(pack)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-semibold cursor-pointer min-h-[38px]"
                >
                  {pack.topic} · {pack.difficulty} ({pack.questions.length} Qs)
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  if (phase === 'summary') {
    const answeredTotal = Math.max(1, responseTimes.length);
    const accuracy = Math.round((correctCount / answeredTotal) * 100);
    const avgTime =
      responseTimes.length > 0
        ? (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length).toFixed(1)
        : '0.0';
    const bossDefeated = variant === 'boss_battle' && bossHp <= 0;

    return (
      <div ref={rootRef} className="space-y-6 animate-card-enter">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center space-y-6">
          <div className="mx-auto w-20 h-20 rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center text-4xl">
            {bossDefeated ? '🛡️' : accuracy >= 80 ? '🏆' : '🌟'}
          </div>

          <div>
            <h2 className="text-3xl font-display font-extrabold text-slate-900">
              {suddenDeathEnded
                ? 'Sudden Death Ended!'
                : variant === 'boss_battle'
                ? bossDefeated
                  ? 'You Defeated the Boss!'
                  : 'So Close! Boss Survived!'
                : variant === 'two_player'
                ? score === p2Score
                  ? "It's a Tie!"
                  : score > p2Score
                  ? `${player1Name} Wins!`
                  : `${player2Name} Wins!`
                : 'Round Complete!'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {topic} · +{summaryMeta?.xpEarned ?? 50} XP earned
            </p>
          </div>

          {variant === 'two_player' ? (
            <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
              <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
                <div className="text-xs font-bold text-sky-800">{player1Name}</div>
                <div className="text-3xl font-display font-extrabold text-sky-950 tabular-nums mt-1">
                  {score}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
                <div className="text-xs font-bold text-indigo-800">{player2Name}</div>
                <div className="text-3xl font-display font-extrabold text-indigo-950 tabular-nums mt-1">
                  {p2Score}
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
              <div className="text-xs font-semibold text-sky-800">Score</div>
              <div className="text-2xl font-display font-extrabold text-sky-950 tabular-nums mt-1">
                {score}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs font-semibold text-emerald-800">Accuracy</div>
              <div className="text-2xl font-display font-extrabold text-emerald-950 tabular-nums mt-1">
                {accuracy}%
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="text-xs font-semibold text-amber-800">Avg Time</div>
              <div className="text-2xl font-display font-extrabold text-amber-950 tabular-nums mt-1">
                {avgTime}s
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
              <div className="text-xs font-semibold text-indigo-800">Best Streak</div>
              <div className="text-2xl font-display font-extrabold text-indigo-950 tabular-nums mt-1">
                {bestStreak}x
              </div>
            </div>
          </div>

          {summaryMeta && summaryMeta.newlyUnlockedBadges.length > 0 ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-left">
              <div className="text-sm font-bold text-amber-950 mb-2">New Badges Unlocked!</div>
              <div className="flex flex-wrap gap-2">
                {summaryMeta.newlyUnlockedBadges.map((bId) => {
                  const badge = BADGE_CATALOG.find((b) => b.id === bId);
                  return badge ? (
                    <div
                      key={bId}
                      className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs font-bold text-slate-900"
                    >
                      {badge.emoji} {badge.name}
                    </div>
                  ) : null;
                })}
              </div>
            </div>
          ) : null}

          {variant === 'daily' && countdownLabel ? (
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sm font-semibold text-sky-900">
              Come back tomorrow for a brand-new Daily Challenge! Next quiz unlocks in{' '}
              <span className="font-mono tabular-nums font-bold">{countdownLabel}</span>
            </div>
          ) : null}

          {/* Share Result Card & Challenge a Friend */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {nextBatch.length > 0 ? (
              <button
                type="button"
                onClick={() => resetRoundState(nextBatch, topic)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm cursor-pointer min-h-[46px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Play Next 10 (Instant!)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startQuiz()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-sm cursor-pointer min-h-[46px]"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            )}

            {resultCardUrl ? (
              <a
                href={resultCardUrl}
                download={`explain-like-10-${topic.toLowerCase().replace(/\s+/g, '-')}.png`}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 font-bold text-sm min-h-[46px]"
              >
                <Download className="w-4 h-4" />
                <span>Save Result Card</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => void handleCreateChallengeLink()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-sm cursor-pointer min-h-[46px]"
            >
              <Share2 className="w-4 h-4" />
              <span>Challenge a Friend</span>
            </button>

            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm cursor-pointer min-h-[46px]"
            >
              <span>Back to Play Zone</span>
            </button>
          </div>

          {challengeLink ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-3">
              <div className="text-sm font-bold text-slate-900">
                Share this challenge with a friend!
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const msg = buildChallengeShareMessage({
                      topic,
                      score,
                      challengeUrl: challengeLink,
                    });
                    void navigator.clipboard?.writeText(msg);
                    setCopiedChallenge(true);
                    window.setTimeout(() => setCopiedChallenge(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold cursor-pointer min-h-[38px]"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedChallenge ? 'Copied Challenge!' : 'Copy Challenge Message'}</span>
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    buildChallengeShareMessage({ topic, score, challengeUrl: challengeLink })
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold min-h-[38px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Share on WhatsApp</span>
                </a>
              </div>
            </div>
          ) : null}

          {resultCardUrl ? (
            <div className="pt-2">
              <img
                src={resultCardUrl}
                alt={`Result card showing ${score} points on ${topic}`}
                className="mx-auto max-w-md w-full rounded-2xl border border-slate-200 shadow-sm"
              />
            </div>
          ) : null}
        </div>

        {/* Missed Questions Review */}
        {missedItems.length > 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
            <h3 className="text-lg font-display font-bold text-slate-900">
              Review Missed Questions ({missedItems.length})
            </h3>
            <div className="space-y-3">
              {missedItems.map((item, idx) => (
                <div
                  key={`${item.question.question}-${idx}`}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
                >
                  <div className="font-bold text-sm text-slate-900">{item.question.question}</div>
                  <div className="text-xs text-rose-700 font-semibold">
                    Your pick:{' '}
                    {item.chosenIndex >= 0
                      ? item.question.options[item.chosenIndex]
                      : 'Time ran out'}
                  </div>
                  <div className="text-xs text-emerald-700 font-bold">
                    Right answer: {item.question.options[item.question.correctIndex]}
                  </div>
                  <p className="text-xs text-slate-600 pt-1">{item.question.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  // PLAYING STATE
  return (
    <div ref={rootRef} className="space-y-4">
      {/* Top Game HUD */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-sm font-bold text-slate-800">
            <span className="tabular-nums">
              Q {currentIndex + 1}/{questions.length}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-sky-700 tabular-nums">Score: {score}</span>
            {combo > 1 ? (
              <span className="inline-flex items-center gap-1 text-amber-700 font-extrabold animate-pop-bounce">
                <Flame className="w-4 h-4" />
                {combo}x Combo
              </span>
            ) : null}
            {difficulty === 'adaptive' ? (
              <span className="text-xs text-indigo-700 font-semibold">Level: {adaptiveLevel}</span>
            ) : null}
            {difficulty === 'sudden_death' ? (
              <span className="inline-flex items-center gap-1 text-xs text-rose-700 font-bold">
                <HeartCrack className="w-3.5 h-3.5" /> Sudden Death
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              onClick={onToggleMute}
              className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onBackToHub}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer min-h-[40px]"
            >
              Quit
            </button>
          </div>
        </div>

        {/* Two-player live scoreboard */}
        {variant === 'two_player' ? (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between ${
                !isP2Turn
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {player1Name} {!isP2Turn ? '(Your Turn!)' : ''}
              </span>
              <span className="tabular-nums">{score}</span>
            </div>
            <div
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between ${
                isP2Turn
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {player2Name} {isP2Turn ? '(Your Turn!)' : ''}
              </span>
              <span className="tabular-nums">{p2Score}</span>
            </div>
          </div>
        ) : null}

        {/* Boss Battle Health Bar */}
        {variant === 'boss_battle' ? (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-200 flex items-center justify-center text-2xl shrink-0">
              🤖
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-xs font-bold text-rose-950 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Swords className="w-3.5 h-3.5" /> Professor Puzzle-Bot
                </span>
                <span className="tabular-nums">HP: {bossHp}/100</span>
              </div>
              <div className="h-3 rounded-full bg-white border border-rose-200 overflow-hidden">
                <div
                  className="h-full bg-rose-600 transition-all duration-300"
                  style={{ width: `${bossHp}%` }}
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* Color-changing countdown bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Time left
            </span>
            <span className="tabular-nums">{timeLeft}s</span>
          </div>
          <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${timerColor}`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Question Card */}
      {currentQuestion ? (
        <div
          className={`bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-8 space-y-5 ${
            shakeCard ? 'animate-wrong-shake' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <span>{topic}</span>
            <span className="capitalize">Difficulty: {currentQuestion.difficulty}</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 leading-snug">
            {currentQuestion.question}
          </h2>

          {/* Lifelines + Ask the Professor */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={used5050 || isLocked}
              onClick={handle5050}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px]"
            >
              <Shield className="w-3.5 h-3.5 text-sky-600" />
              <span>50-50</span>
            </button>
            <button
              type="button"
              disabled={usedSkip || isLocked}
              onClick={handleSkip}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px]"
            >
              <SkipForward className="w-3.5 h-3.5 text-indigo-600" />
              <span>Skip</span>
            </button>
            <button
              type="button"
              disabled={usedExtraTime || isLocked}
              onClick={handleExtraTime}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px]"
            >
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>+5 sec</span>
            </button>
            <button
              type="button"
              disabled={loadingHint || Boolean(professorHint) || isLocked}
              onClick={() => void handleProfessorHint()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px]"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
              <span>{loadingHint ? 'Asking...' : 'Ask the Professor (-25 pts)'}</span>
            </button>
          </div>

          {professorHint ? (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p>{professorHint}</p>
            </div>
          ) : null}

          {/* 4 Large Tap-Friendly One-Thumb Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const isHidden = hiddenOptions.includes(idx);
              const isCorrectChoice = idx === currentQuestion.correctIndex;
              const isChosen = idx === selectedOption;

              let btnStyle =
                'bg-slate-50 hover:bg-sky-50 border-slate-200 hover:border-sky-300 text-slate-900';
              if (isLocked) {
                if (isCorrectChoice) {
                  btnStyle = 'bg-emerald-500 border-emerald-600 text-white shadow-sm';
                } else if (isChosen) {
                  btnStyle = 'bg-rose-500 border-rose-600 text-white';
                } else {
                  btnStyle = 'bg-slate-50 border-slate-200 text-slate-400';
                }
              }

              return (
                <button
                  key={`${idx}-${opt}`}
                  type="button"
                  disabled={isLocked || isHidden}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full p-4 rounded-2xl border-2 text-left font-semibold text-base transition-all duration-150 min-h-[60px] flex items-center gap-3 cursor-pointer disabled:cursor-default ${
                    isHidden ? 'opacity-20 pointer-events-none' : ''
                  } ${btnStyle}`}
                >
                  <span className="w-8 h-8 rounded-xl bg-black/10 flex items-center justify-center text-sm font-extrabold shrink-0">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Instant Feedback + AI Quiz Master + Explain My Mistake */}
          {isLocked ? (
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 animate-card-enter">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    🎙️ Quiz Master: {reactionText}
                  </div>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                </div>
              </div>

              {selectedOption !== currentQuestion.correctIndex ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={loadingMistakeHelper}
                    onClick={() => void handleExplainMistake('simpler')}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-bold text-emerald-800 cursor-pointer min-h-[38px]"
                  >
                    Explain my mistake simpler
                  </button>
                  <button
                    type="button"
                    disabled={loadingMistakeHelper}
                    onClick={() => void handleExplainMistake('analogy')}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 text-xs font-bold text-amber-800 cursor-pointer min-h-[38px]"
                  >
                    Give me an analogy for this
                  </button>
                </div>
              ) : null}

              {mistakeHelperText ? (
                <div className="p-3 rounded-xl bg-white border border-sky-200 text-sm text-slate-800">
                  {mistakeHelperText}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleNextQuestion}
                className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[50px]"
              >
                <span>
                  {currentIndex + 1 >= questions.length || suddenDeathEnded
                    ? 'See Final Results'
                    : 'Next Question'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
