import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Clock,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { EXAMPLE_TOPICS } from '../../utils/explanation.ts';
import { isSequenceCorrect, matchesTopicGuess } from '../../utils/gameLogic.ts';
import { launchConfettiBurst } from '../../utils/resultCard.ts';
import { playCorrectSound, playVictorySound, playWrongSound } from '../../utils/soundFx.ts';
import type {
  AnalogyMatchItem,
  EmojiRiddleItem,
  FillBlankItem,
  GuessTopicItem,
  MatchPairItem,
  MiniGameMode,
  OddOneOutItem,
  SequenceSorterItem,
  TrueFalseItem,
} from '../../types/play.ts';

interface MoreQuizModesProps {
  initialTopic: string;
  initialMode?: MiniGameMode;
  muted: boolean;
  onCompleteGame: (summary: {
    topic: string;
    modeLabel: string;
    totalQuestions: number;
    correctCount: number;
    score: number;
  }) => void;
  onBackToHub: () => void;
}

const MINI_MODE_META: ReadonlyArray<{
  id: MiniGameMode;
  title: string;
  emoji: string;
  desc: string;
}> = [
  { id: 'true_false', title: 'True or False Blitz', emoji: '⚡', desc: '15 quick statements — swipe right or left!' },
  { id: 'fill_blank', title: 'Fill in the Blank', emoji: '✏️', desc: 'Type or tap the missing key word' },
  { id: 'match_pairs', title: 'Match the Pairs', emoji: '🃏', desc: 'Timed memory-card grid of terms & meanings' },
  { id: 'odd_one_out', title: 'Odd One Out', emoji: '🧐', desc: 'Spot which of the 4 items doesn’t belong' },
  { id: 'guess_topic', title: 'Guess the Topic', emoji: '🕵️', desc: '3 progressive hints — fewer hints = more points' },
  { id: 'emoji_riddle', title: 'Emoji Riddle', emoji: '🧩', desc: 'Decode the concept from emoji clues' },
  { id: 'analogy_match', title: 'Analogy Match', emoji: '🍕', desc: 'Match an analogy to its real concept' },
  { id: 'sequence_sorter', title: 'Sequence Sorter', emoji: '🔢', desc: 'Drag & drop steps into the right order' },
];

export function MoreQuizModes({
  initialTopic,
  initialMode = 'true_false',
  muted,
  onCompleteGame,
  onBackToHub,
}: MoreQuizModesProps) {
  const [mode, setMode] = useState<MiniGameMode>(initialMode);
  const [topic, setTopic] = useState(initialTopic || 'Black holes');
  const [phase, setPhase] = useState<'setup' | 'loading' | 'playing' | 'summary'>('setup');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Generic round state
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Mode payloads
  const [tfItems, setTfItems] = useState<TrueFalseItem[]>([]);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const dragStartX = useRef<number | null>(null);

  const [fillItems, setFillItems] = useState<FillBlankItem[]>([]);
  const [fillTyped, setFillTyped] = useState('');

  const [pairCards, setPairCards] = useState<
    Array<{ uid: string; pairId: string; text: string; kind: 'term' | 'meaning'; matched: boolean }>
  >([]);
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [pairSeconds, setPairSeconds] = useState(0);

  const [oddItems, setOddItems] = useState<OddOneOutItem[]>([]);
  const [guessItems, setGuessItems] = useState<GuessTopicItem[]>([]);
  const [revealedHints, setRevealedHints] = useState(1);
  const [guessTyped, setGuessTyped] = useState('');

  const [emojiItems, setEmojiItems] = useState<EmojiRiddleItem[]>([]);
  const [analogyItems, setAnalogyItems] = useState<AnalogyMatchItem[]>([]);
  const [seqItems, setSeqItems] = useState<SequenceSorterItem[]>([]);
  const [currentSteps, setCurrentSteps] = useState<string[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (phase !== 'playing' || mode !== 'match_pairs') return;
    const t = window.setInterval(() => setPairSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase, mode]);

  const finishMiniGame = (totalQs: number, finalCorrect: number, finalScore: number) => {
    setPhase('summary');
    if (finalCorrect >= Math.ceil(totalQs * 0.6)) {
      playVictorySound(muted);
      launchConfettiBurst(rootRef.current);
    }
    const meta = MINI_MODE_META.find((m) => m.id === mode);
    onCompleteGame({
      topic,
      modeLabel: meta?.title ?? 'Mini-Game',
      totalQuestions: totalQs,
      correctCount: finalCorrect,
      score: finalScore,
    });
  };

  const startGame = async () => {
    if (!topic.trim()) {
      setErrorMsg('Please enter or pick a topic first!');
      return;
    }
    setErrorMsg(null);
    setPhase('loading');
    setIndex(0);
    setScore(0);
    setCorrectCount(0);
    setFeedback(null);
    setSwipeOffset(0);
    setFillTyped('');
    setGuessTyped('');
    setRevealedHints(1);

    try {
      const res = await fetch('/api/quiz/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim(), mode }),
      });
      const json = (await res.json()) as {
        data?: Record<string, unknown>;
        error?: string;
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error || 'Could not load game data.');
      }

      if (mode === 'true_false') {
        const items = (json.data.items as TrueFalseItem[]) ?? [];
        if (!items.length) throw new Error('No statements returned.');
        setTfItems(items.slice(0, 15));
      } else if (mode === 'fill_blank') {
        const items = (json.data.items as FillBlankItem[]) ?? [];
        if (!items.length) throw new Error('No fill-in-the-blank items returned.');
        setFillItems(items);
      } else if (mode === 'match_pairs') {
        const pairs = ((json.data.pairs as MatchPairItem[]) ?? []).slice(0, 6);
        if (!pairs.length) throw new Error('No pairs returned.');
        const cards = pairs.flatMap((p, idx) => [
          { uid: `t-${idx}`, pairId: p.id || String(idx), text: p.term, kind: 'term' as const, matched: false },
          { uid: `m-${idx}`, pairId: p.id || String(idx), text: p.meaning, kind: 'meaning' as const, matched: false },
        ]);
        // Deterministic-friendly shuffle
        for (let i = cards.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [cards[i], cards[j]] = [cards[j], cards[i]];
        }
        setPairCards(cards);
        setFlippedUids([]);
        setPairSeconds(0);
      } else if (mode === 'odd_one_out') {
        const items = (json.data.items as OddOneOutItem[]) ?? [];
        if (!items.length) throw new Error('No puzzles returned.');
        setOddItems(items);
      } else if (mode === 'guess_topic') {
        const items = (json.data.items as GuessTopicItem[]) ?? [];
        if (!items.length) throw new Error('No clues returned.');
        setGuessItems(items);
        setRevealedHints(1);
      } else if (mode === 'emoji_riddle') {
        const items = (json.data.items as EmojiRiddleItem[]) ?? [];
        if (!items.length) throw new Error('No emoji riddles returned.');
        setEmojiItems(items);
      } else if (mode === 'analogy_match') {
        const items = (json.data.items as AnalogyMatchItem[]) ?? [];
        if (!items.length) throw new Error('No analogies returned.');
        setAnalogyItems(items);
      } else if (mode === 'sequence_sorter') {
        const items = (json.data.items as SequenceSorterItem[]) ?? [];
        if (!items.length) throw new Error('No sequences returned.');
        setSeqItems(items);
        const firstShuffled = [...items[0].stepsInCorrectOrder].sort(() => Math.random() - 0.5);
        setCurrentSteps(firstShuffled);
      }

      setPhase('playing');
    } catch (err) {
      setPhase('setup');
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  // True/False swipe & button handler
  const handleTrueFalseChoice = (choice: boolean) => {
    const item = tfItems[index];
    if (!item || feedback) return;
    const ok = item.isTrue === choice;
    if (ok) {
      playCorrectSound(muted);
      setScore((s) => s + 100);
      setCorrectCount((c) => c + 1);
    } else {
      playWrongSound(muted);
    }
    setFeedback({ ok, text: item.explanation });
    setSwipeOffset(0);
  };

  const advanceListMode = (totalLen: number, nextSetup?: () => void) => {
    if (index + 1 >= totalLen) {
      finishMiniGame(totalLen, correctCount, score);
      return;
    }
    setIndex((i) => i + 1);
    setFeedback(null);
    setFillTyped('');
    setGuessTyped('');
    setRevealedHints(1);
    if (nextSetup) nextSetup();
  };

  // Match the Pairs click handler
  const handlePairCardClick = (uid: string) => {
    const target = pairCards.find((c) => c.uid === uid);
    if (!target || target.matched || flippedUids.includes(uid) || flippedUids.length >= 2) {
      return;
    }
    const nextFlipped = [...flippedUids, uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      const [first, second] = nextFlipped.map((id) => pairCards.find((c) => c.uid === id)!);
      if (first.pairId === second.pairId && first.kind !== second.kind) {
        playCorrectSound(muted);
        const nextCards = pairCards.map((c) =>
          c.pairId === first.pairId ? { ...c, matched: true } : c
        );
        setPairCards(nextCards);
        const nextScore = score + 150;
        const nextCorrect = correctCount + 1;
        setScore(nextScore);
        setCorrectCount(nextCorrect);
        setFlippedUids([]);

        if (nextCards.every((c) => c.matched)) {
          const speedBonus = Math.max(0, 300 - pairSeconds * 4);
          window.setTimeout(() => {
            finishMiniGame(nextCards.length / 2, nextCorrect, nextScore + speedBonus);
          }, 450);
        }
      } else {
        playWrongSound(muted);
        window.setTimeout(() => setFlippedUids([]), 700);
      }
    }
  };

  const moveStep = (from: number, to: number) => {
    if (to < 0 || to >= currentSteps.length) return;
    const copy = [...currentSteps];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    setCurrentSteps(copy);
  };

  const activeMeta = MINI_MODE_META.find((m) => m.id === mode) ?? MINI_MODE_META[0];

  if (phase === 'loading') {
    return (
      <div
        ref={rootRef}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm p-10 text-center space-y-3"
      >
        <div className="text-4xl animate-float">{activeMeta.emoji}</div>
        <h2 className="text-xl font-display font-bold text-slate-900">
          Setting up {activeMeta.title}...
        </h2>
        <p className="text-sm text-slate-600">Generating challenges about &ldquo;{topic}&rdquo;!</p>
      </div>
    );
  }

  if (phase === 'setup') {
    return (
      <div ref={rootRef} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-slate-900">
              🎮 Mini-Game Arcade
            </h2>
            <p className="text-sm text-slate-600">Pick one of 8 playful quiz modes to master any topic.</p>
          </div>
          <button
            type="button"
            onClick={onBackToHub}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700 cursor-pointer min-h-[40px]"
          >
            All Games
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MINI_MODE_META.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={mode === item.id}
              onClick={() => setMode(item.id)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                mode === item.id
                  ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                  : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-sky-50'
              }`}
            >
              <div className="text-2xl" aria-hidden="true">{item.emoji}</div>
              <div className="mt-2 font-display font-bold text-sm">{item.title}</div>
              <div className={`mt-1 text-xs leading-snug ${mode === item.id ? 'text-sky-100' : 'text-slate-600'}`}>
                {item.desc}
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <label htmlFor="mini-game-topic" className="block text-sm font-semibold text-slate-700">
            Topic
          </label>
          <input
            id="mini-game-topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {EXAMPLE_TOPICS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setTopic(ex)}
                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold cursor-pointer"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {errorMsg ? (
          <p role="alert" className="text-sm font-semibold text-rose-600">
            {errorMsg}
          </p>
        ) : null}

        <button
          type="button"
          onClick={() => void startGame()}
          className="w-full py-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-extrabold text-lg flex items-center justify-center gap-2 cursor-pointer min-h-[54px]"
        >
          <Sparkles className="w-5 h-5" />
          <span>Play {activeMeta.title}!</span>
        </button>
      </div>
    );
  }

  if (phase === 'summary') {
    return (
      <div ref={rootRef} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-5 animate-card-enter">
        <div className="text-5xl">{activeMeta.emoji}</div>
        <h2 className="text-3xl font-display font-extrabold text-slate-900">
          {activeMeta.title} Complete!
        </h2>
        <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto">
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
            <div className="text-xs font-bold text-sky-800">Score</div>
            <div className="text-2xl font-display font-extrabold text-sky-950 tabular-nums">{score}</div>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-xs font-bold text-emerald-800">Correct</div>
            <div className="text-2xl font-display font-extrabold text-emerald-950 tabular-nums">{correctCount}</div>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => void startGame()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm cursor-pointer min-h-[46px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm cursor-pointer min-h-[46px]"
          >
            Switch Mode
          </button>
          <button
            type="button"
            onClick={onBackToHub}
            className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm cursor-pointer min-h-[46px]"
          >
            Play Zone Hub
          </button>
        </div>
      </div>
    );
  }

  // PLAYING EACH MINI-GAME
  return (
    <div ref={rootRef} className="space-y-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm font-bold text-slate-900">
          <span>{activeMeta.emoji} {activeMeta.title}</span>
          <span className="text-slate-300">·</span>
          <span className="text-sky-700 tabular-nums">Score: {score}</span>
        </div>
        <button
          type="button"
          onClick={() => setPhase('setup')}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer min-h-[36px]"
        >
          Exit
        </button>
      </div>

      {/* 1. TRUE OR FALSE BLITZ */}
      {mode === 'true_false' && tfItems[index] ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5 text-center">
          <div className="text-xs font-bold text-slate-500 tabular-nums">
            Statement {index + 1} of {tfItems.length} · Swipe right for True, left for False
          </div>

          <div
            onPointerDown={(e) => {
              if (!feedback) dragStartX.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (dragStartX.current !== null && !feedback) {
                setSwipeOffset(Math.max(-120, Math.min(120, e.clientX - dragStartX.current)));
              }
            }}
            onPointerUp={() => {
              if (dragStartX.current !== null && !feedback) {
                if (swipeOffset > 65) handleTrueFalseChoice(true);
                else if (swipeOffset < -65) handleTrueFalseChoice(false);
                else setSwipeOffset(0);
              }
              dragStartX.current = null;
            }}
            style={{ transform: `translateX(${swipeOffset}px) rotate(${swipeOffset * 0.05}deg)` }}
            className="p-6 sm:p-8 rounded-3xl bg-sky-50/70 border-2 border-sky-200 select-none touch-pan-y transition-transform duration-150"
          >
            <p className="text-xl sm:text-2xl font-display font-bold text-slate-900 leading-snug">
              {tfItems[index].statement}
            </p>
          </div>

          {!feedback ? (
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleTrueFalseChoice(false)}
                className="py-4 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-900 font-display font-extrabold text-lg flex items-center justify-center gap-2 cursor-pointer min-h-[58px]"
              >
                <ArrowLeft className="w-5 h-5" />
                <span>FALSE</span>
              </button>
              <button
                type="button"
                onClick={() => handleTrueFalseChoice(true)}
                className="py-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-200 text-emerald-900 font-display font-extrabold text-lg flex items-center justify-center gap-2 cursor-pointer min-h-[58px]"
              >
                <span>TRUE</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="space-y-3 animate-card-enter">
              <div
                className={`p-4 rounded-2xl border text-sm font-semibold ${
                  feedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}
              >
                {feedback.ok ? '✅ Correct! ' : '❌ Oops! '}
                {feedback.text}
              </div>
              <button
                type="button"
                onClick={() => advanceListMode(tfItems.length)}
                className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer min-h-[48px]"
              >
                {index + 1 >= tfItems.length ? 'Finish Blitz' : 'Next Statement'}
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* 2. FILL IN THE BLANK */}
      {mode === 'fill_blank' && fillItems[index] ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="text-xs font-bold text-slate-500">
            Blank {index + 1} of {fillItems.length}
          </div>
          <p className="text-xl font-display font-bold text-slate-900 leading-relaxed">
            {fillItems[index].beforeBlank}{' '}
            <span className="inline-block px-3 py-0.5 mx-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-950">
              {feedback ? fillItems[index].answer : fillTyped || '______'}
            </span>{' '}
            {fillItems[index].afterBlank}
          </p>

          {!feedback ? (
            <>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fillTyped}
                  onChange={(e) => setFillTyped(e.target.value)}
                  placeholder="Type the missing word..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base"
                />
                <button
                  type="button"
                  onClick={() => {
                    const ok =
                      fillTyped.trim().toLowerCase() === fillItems[index].answer.trim().toLowerCase();
                    if (ok) {
                      playCorrectSound(muted);
                      setScore((s) => s + 120);
                      setCorrectCount((c) => c + 1);
                    } else {
                      playWrongSound(muted);
                    }
                    setFeedback({ ok, text: fillItems[index].explanation });
                  }}
                  className="px-5 py-3 rounded-xl bg-sky-600 text-white font-bold cursor-pointer"
                >
                  Check
                </button>
              </div>
              <div className="text-xs font-semibold text-slate-500">Or tap a word:</div>
              <div className="grid grid-cols-2 gap-2.5">
                {fillItems[index].choices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => {
                      const ok =
                        choice.trim().toLowerCase() === fillItems[index].answer.trim().toLowerCase();
                      if (ok) {
                        playCorrectSound(muted);
                        setScore((s) => s + 100);
                        setCorrectCount((c) => c + 1);
                      } else {
                        playWrongSound(muted);
                      }
                      setFeedback({ ok, text: fillItems[index].explanation });
                    }}
                    className="p-3.5 rounded-2xl bg-slate-50 hover:bg-sky-50 border border-slate-200 font-semibold text-slate-900 cursor-pointer min-h-[48px]"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div
                className={`p-4 rounded-2xl border text-sm font-semibold ${
                  feedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}
              >
                {feedback.ok ? '✅ Nailed it! ' : `❌ Answer: ${fillItems[index].answer}. `}
                {feedback.text}
              </div>
              <button
                type="button"
                onClick={() => advanceListMode(fillItems.length)}
                className="w-full py-3.5 rounded-2xl bg-sky-600 text-white font-bold cursor-pointer min-h-[48px]"
              >
                Next
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* 3. MATCH THE PAIRS */}
      {mode === 'match_pairs' ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between text-sm font-bold text-slate-700">
            <span>Tap a term card and its matching meaning!</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-4 h-4" /> {pairSeconds}s
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {pairCards.map((card) => {
              const isOpen = card.matched || flippedUids.includes(card.uid);
              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={card.matched}
                  onClick={() => handlePairCardClick(card.uid)}
                  className={`p-4 rounded-2xl border-2 text-center min-h-[96px] flex flex-col items-center justify-center transition-all cursor-pointer ${
                    card.matched
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : isOpen
                      ? card.kind === 'term'
                        ? 'bg-sky-50 border-sky-400 text-sky-950'
                        : 'bg-amber-50 border-amber-400 text-amber-950'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  }`}
                >
                  {isOpen ? (
                    <>
                      <span className="text-[11px] font-bold uppercase opacity-60 mb-1">
                        {card.kind}
                      </span>
                      <span className="text-sm font-bold leading-snug">{card.text}</span>
                    </>
                  ) : (
                    <span className="text-2xl">❓</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 4. ODD ONE OUT */}
      {mode === 'odd_one_out' && oddItems[index] ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="text-xs font-bold text-slate-500">
            Puzzle {index + 1} of {oddItems.length} · Tap the one that does NOT belong!
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {oddItems[index].items.map((item, idx) => (
              <button
                key={`${idx}-${item}`}
                type="button"
                disabled={Boolean(feedback)}
                onClick={() => {
                  const ok = idx === oddItems[index].oddIndex;
                  if (ok) {
                    playCorrectSound(muted);
                    setScore((s) => s + 120);
                    setCorrectCount((c) => c + 1);
                  } else {
                    playWrongSound(muted);
                  }
                  setFeedback({ ok, text: oddItems[index].explanation });
                }}
                className={`p-5 rounded-2xl border-2 font-display font-bold text-lg text-center cursor-pointer min-h-[72px] ${
                  feedback
                    ? idx === oddItems[index].oddIndex
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-slate-50 hover:bg-amber-50 border-slate-200 hover:border-amber-300 text-slate-900'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          {feedback ? (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-800">
                {feedback.ok ? '✅ Sharp eye! ' : '❌ Good try! '}
                {feedback.text}
              </div>
              <button
                type="button"
                onClick={() => advanceListMode(oddItems.length)}
                className="w-full py-3.5 rounded-2xl bg-sky-600 text-white font-bold cursor-pointer min-h-[48px]"
              >
                Next Puzzle
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 5. GUESS THE TOPIC */}
      {mode === 'guess_topic' && guessItems[index] ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Round {index + 1} of {guessItems.length}</span>
            <span>Worth {400 - revealedHints * 100} pts</span>
          </div>

          <div className="space-y-2.5">
            {guessItems[index].hints.slice(0, revealedHints).map((hint, hIdx) => (
              <div
                key={hIdx}
                className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-slate-900 flex items-start gap-2.5"
              >
                <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Hint {hIdx + 1}:</strong> {hint}
                </span>
              </div>
            ))}
          </div>

          {!feedback ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={guessTyped}
                  onChange={(e) => setGuessTyped(e.target.value)}
                  placeholder="Type your guess..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base"
                />
                <button
                  type="button"
                  onClick={() => {
                    const ok = matchesTopicGuess(guessTyped, [
                      guessItems[index].targetTopic,
                      ...guessItems[index].acceptedAnswers,
                    ]);
                    if (ok) {
                      playCorrectSound(muted);
                      const pts = 400 - revealedHints * 100;
                      setScore((s) => s + pts);
                      setCorrectCount((c) => c + 1);
                      setFeedback({ ok: true, text: `Yes, it was ${guessItems[index].targetTopic}! ${guessItems[index].funFact}` });
                    } else {
                      playWrongSound(muted);
                      if (revealedHints < 3) {
                        setRevealedHints((h) => h + 1);
                      } else {
                        setFeedback({ ok: false, text: `It was ${guessItems[index].targetTopic}! ${guessItems[index].funFact}` });
                      }
                    }
                  }}
                  className="px-5 py-3 rounded-xl bg-sky-600 text-white font-bold cursor-pointer"
                >
                  Guess
                </button>
              </div>
              {revealedHints < 3 ? (
                <button
                  type="button"
                  onClick={() => setRevealedHints((h) => Math.min(3, h + 1))}
                  className="text-xs font-bold text-sky-700 hover:underline cursor-pointer"
                >
                  Need another hint? Reveal Hint {revealedHints + 1}
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950">
                {feedback.text}
              </div>
              <button
                type="button"
                onClick={() => advanceListMode(guessItems.length)}
                className="w-full py-3.5 rounded-2xl bg-sky-600 text-white font-bold cursor-pointer min-h-[48px]"
              >
                Next Round
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* 6. EMOJI RIDDLE */}
      {mode === 'emoji_riddle' && emojiItems[index] ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5 text-center">
          <div className="text-xs font-bold text-slate-500">
            Riddle {index + 1} of {emojiItems.length}
          </div>
          <div className="text-5xl sm:text-6xl py-4 tracking-widest select-none">
            {emojiItems[index].emojis}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            {emojiItems[index].choices.map((choice) => (
              <button
                key={choice}
                type="button"
                disabled={Boolean(feedback)}
                onClick={() => {
                  const ok = choice === emojiItems[index].answer;
                  if (ok) {
                    playCorrectSound(muted);
                    setScore((s) => s + 120);
                    setCorrectCount((c) => c + 1);
                  } else {
                    playWrongSound(muted);
                  }
                  setFeedback({ ok, text: emojiItems[index].explanation });
                }}
                className={`p-4 rounded-2xl border-2 font-bold cursor-pointer min-h-[56px] ${
                  feedback
                    ? choice === emojiItems[index].answer
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-slate-50 hover:bg-sky-50 border-slate-200 text-slate-900'
                }`}
              >
                {choice}
              </button>
            ))}
          </div>
          {feedback ? (
            <div className="space-y-3 text-left">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-800">
                {feedback.ok ? '✅ You cracked it! ' : `❌ It was ${emojiItems[index].answer}. `}
                {feedback.text}
              </div>
              <button
                type="button"
                onClick={() => advanceListMode(emojiItems.length)}
                className="w-full py-3.5 rounded-2xl bg-sky-600 text-white font-bold cursor-pointer min-h-[48px]"
              >
                Next Riddle
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 7. ANALOGY MATCH */}
      {mode === 'analogy_match' && analogyItems[index] ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="text-xs font-bold text-slate-500">
            Analogy {index + 1} of {analogyItems.length} · Which concept does this describe?
          </div>
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-lg font-semibold text-slate-900 leading-relaxed">
            &ldquo;{analogyItems[index].analogy}&rdquo;
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {analogyItems[index].options.map((opt, idx) => (
              <button
                key={`${idx}-${opt}`}
                type="button"
                disabled={Boolean(feedback)}
                onClick={() => {
                  const ok = idx === analogyItems[index].correctIndex;
                  if (ok) {
                    playCorrectSound(muted);
                    setScore((s) => s + 120);
                    setCorrectCount((c) => c + 1);
                  } else {
                    playWrongSound(muted);
                  }
                  setFeedback({ ok, text: analogyItems[index].explanation });
                }}
                className={`p-4 rounded-2xl border-2 font-bold text-left cursor-pointer min-h-[56px] ${
                  feedback
                    ? idx === analogyItems[index].correctIndex
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-slate-50 hover:bg-sky-50 border-slate-200 text-slate-900'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          {feedback ? (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-800">
                {feedback.text}
              </div>
              <button
                type="button"
                onClick={() => advanceListMode(analogyItems.length)}
                className="w-full py-3.5 rounded-2xl bg-sky-600 text-white font-bold cursor-pointer min-h-[48px]"
              >
                Next Analogy
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 8. SEQUENCE SORTER */}
      {mode === 'sequence_sorter' && seqItems[index] ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="text-xs font-bold text-slate-500">
            Sequence {index + 1} of {seqItems.length} · Drag or use arrows to put steps in order!
          </div>
          <h3 className="text-xl font-display font-bold text-slate-900">
            {seqItems[index].title}
          </h3>
          <div className="space-y-2.5">
            {currentSteps.map((step, sIdx) => (
              <div
                key={`${step}-${sIdx}`}
                draggable={!feedback}
                onDragStart={() => setDragIdx(sIdx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== sIdx && !feedback) {
                    moveStep(dragIdx, sIdx);
                  }
                  setDragIdx(null);
                }}
                className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-900 font-bold text-xs flex items-center justify-center shrink-0">
                    {sIdx + 1}
                  </span>
                  <span className="text-sm sm:text-base font-semibold text-slate-900">{step}</span>
                </div>
                {!feedback ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Move step ${sIdx + 1} up`}
                      disabled={sIdx === 0}
                      onClick={() => moveStep(sIdx, sIdx - 1)}
                      className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move step ${sIdx + 1} down`}
                      disabled={sIdx === currentSteps.length - 1}
                      onClick={() => moveStep(sIdx, sIdx + 1)}
                      className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {!feedback ? (
            <button
              type="button"
              onClick={() => {
                const ok = isSequenceCorrect(currentSteps, seqItems[index].stepsInCorrectOrder);
                if (ok) {
                  playCorrectSound(muted);
                  setScore((s) => s + 200);
                  setCorrectCount((c) => c + 1);
                } else {
                  playWrongSound(muted);
                }
                setFeedback({ ok, text: seqItems[index].explanation });
              }}
              className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer min-h-[48px]"
            >
              <Check className="w-4 h-4" />
              <span>Check Order</span>
            </button>
          ) : (
            <div className="space-y-3">
              <div
                className={`p-4 rounded-2xl border text-sm ${
                  feedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}
              >
                <div className="font-bold mb-1">
                  {feedback.ok ? '✅ Perfect order!' : '❌ Correct order was:'}
                </div>
                {!feedback.ok ? (
                  <ol className="list-decimal list-inside text-xs mb-2 space-y-0.5">
                    {seqItems[index].stepsInCorrectOrder.map((st) => (
                      <li key={st}>{st}</li>
                    ))}
                  </ol>
                ) : null}
                <p>{feedback.text}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextIdx = index + 1;
                  advanceListMode(seqItems.length, () => {
                    if (seqItems[nextIdx]) {
                      setCurrentSteps([...seqItems[nextIdx].stepsInCorrectOrder].sort(() => Math.random() - 0.5));
                    }
                  });
                }}
                className="w-full py-3.5 rounded-2xl bg-sky-600 text-white font-bold cursor-pointer min-h-[48px]"
              >
                {index + 1 >= seqItems.length ? 'Finish Sequence Sorter' : 'Next Sequence'}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
