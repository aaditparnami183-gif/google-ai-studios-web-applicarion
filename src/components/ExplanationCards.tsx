import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  MessageCircle,
  Printer,
  RefreshCw,
  Rocket,
  RotateCw,
  Send,
  Share2,
  Smile,
  Sparkles,
  Square,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  formatExplanationForCopy,
  type ExplanationLanguage,
  type ExplanationLength,
  type ExplanationResult,
  type ReadingLevel,
  type TeachBackFeedback,
} from '../utils/explanation.ts';
import { renderExplanationCardDataUrl } from '../utils/resultCard.ts';
import type { QuizQuestion } from '../types/play.ts';

interface ExplanationCardsProps {
  result: ExplanationResult;
  level: ReadingLevel;
  language: ExplanationLanguage;
  length: ExplanationLength;
  isUpdating: boolean;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onMakeSimpler: () => void;
  onAnotherAnalogy: () => void;
  onExplainAsStory: () => void;
  onExplainWithJoke: () => void;
  onExploreTopic: (topic: string) => void;
}

type LearningTab = 'followup' | 'quiz' | 'flashcards' | 'teachback';

interface FollowUpMessage {
  id: string;
  role: 'user' | 'teacher';
  text: string;
  bonusClue?: string;
  isWhy?: boolean;
  whyDepth?: number;
}

export function ExplanationCards({
  result,
  level,
  language,
  length,
  isUpdating,
  isFavorite,
  onToggleFavorite,
  onMakeSimpler,
  onAnotherAnalogy,
  onExplainAsStory,
  onExplainWithJoke,
  onExploreTopic,
}: ExplanationCardsProps) {
  const [copied, setCopied] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Read Aloud TTS state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [ttsError, setTtsError] = useState<string | null>(null);

  // Image Card Share modal
  const [shareImageUrl, setShareImageUrl] = useState<string | null>(null);

  // Interactive Learning Lab state
  const [activeLabTab, setActiveLabTab] = useState<LearningTab>('followup');

  // Follow-up & "But why?" chain
  const [followUpMessages, setFollowUpMessages] = useState<FollowUpMessage[]>([]);
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [whyDepth, setWhyDepth] = useState(0);

  // 3-question Quiz
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  // Flashcards
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);

  // Teach it back
  const [teachAttempt, setTeachAttempt] = useState('');
  const [teachLoading, setTeachLoading] = useState(false);
  const [teachError, setTeachError] = useState<string | null>(null);
  const [teachFeedback, setTeachFeedback] = useState<TeachBackFeedback | null>(null);

  const speechSynthRef = useRef<SpeechSynthesis | null>(
    typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
  );

  useEffect(() => {
    setShowHint(false);
    setCopied(false);
    setTtsError(null);
    setShareImageUrl(null);
    setFollowUpMessages([]);
    setFollowUpInput('');
    setFollowUpError(null);
    setWhyDepth(0);
    setQuizQuestions([]);
    setQuizAnswers({});
    setQuizError(null);
    setFlashcardIndex(0);
    setFlashcardFlipped(false);
    setTeachAttempt('');
    setTeachFeedback(null);
    setTeachError(null);

    if (speechSynthRef.current) {
      speechSynthRef.current.cancel();
      setIsSpeaking(false);
    }
  }, [result]);

  useEffect(() => {
    return () => {
      if (speechSynthRef.current) {
        speechSynthRef.current.cancel();
      }
    };
  }, []);

  const levelDisplay = level === 'adult' ? 'Adult beginner' : `Like I'm ${level}`;

  const handleCopy = async () => {
    const textToCopy = formatExplanationForCopy(result, level);
    let didCopy = false;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(textToCopy);
        didCopy = true;
      } catch {
        didCopy = false;
      }
    }

    if (!didCopy) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = textToCopy;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '-9999px';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        didCopy = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        didCopy = false;
      }
    }

    if (didCopy) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleToggleReadAloud = () => {
    const synth = speechSynthRef.current;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      setTtsError('Read aloud is not supported in this browser.');
      return;
    }

    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      return;
    }

    setTtsError(null);
    const spokenText = [
      `${result.topicTitle}.`,
      `One line answer: ${result.oneLineAnswer}`,
      `Simple explanation: ${result.simpleExplanation}`,
      `Analogy: ${result.analogy}`,
      `Real life example: ${result.realLifeExample}`,
      result.funFact ? `Fun fact: ${result.funFact}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.rate = speechRate;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    synth.cancel();
    synth.speak(utterance);
    setIsSpeaking(true);
  };

  const handleGenerateImageCard = () => {
    const url = renderExplanationCardDataUrl({
      topicTitle: result.topicTitle,
      oneLineAnswer: result.oneLineAnswer,
      analogy: result.analogy,
      funFact: result.funFact,
      levelLabel: levelDisplay,
    });
    if (url) {
      setShareImageUrl(url);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `*${result.topicTitle}* (${levelDisplay})\n\n🎯 ${result.oneLineAnswer}\n\n🍕 Analogy: ${result.analogy}\n\nLearned on Explain Like I'm 10!`
  )}`;

  const sendFollowUp = async (options: { isWhyChain: boolean; customQuestion?: string }) => {
    const qText = options.isWhyChain
      ? `But why? (Level ${whyDepth + 1})`
      : (options.customQuestion ?? followUpInput).trim();

    if (!qText || followUpLoading) return;

    const nextDepth = options.isWhyChain ? whyDepth + 1 : whyDepth;
    if (options.isWhyChain) setWhyDepth(nextDepth);
    if (!options.isWhyChain) setFollowUpInput('');

    const userMsg: FollowUpMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: qText,
      isWhy: options.isWhyChain,
      whyDepth: options.isWhyChain ? nextDepth : undefined,
    };

    const nextHistory = [...followUpMessages, userMsg];
    setFollowUpMessages(nextHistory);
    setFollowUpLoading(true);
    setFollowUpError(null);

    try {
      const res = await fetch('/api/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: result.topicTitle,
          question: qText,
          isWhyChain: options.isWhyChain,
          whyDepth: nextDepth,
          level,
          language,
          contextSummary: `${result.oneLineAnswer} ${result.simpleExplanation}`,
          history: nextHistory.map((m) => ({
            role: m.role === 'user' ? 'user' : 'teacher',
            text: m.text,
          })),
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        bonusClue?: string;
        error?: string;
      };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || 'Could not get an answer right now.');
      }
      setFollowUpMessages((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          role: 'teacher',
          text: data.answer!,
          bonusClue: data.bonusClue,
        },
      ]);
    } catch (err) {
      setFollowUpError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setFollowUpLoading(false);
    }
  };

  const handleLoadMiniQuiz = async (forceReload = false) => {
    if (quizLoading) return;
    if (quizQuestions.length > 0 && !forceReload) return;

    setQuizLoading(true);
    setQuizError(null);
    setQuizAnswers({});

    try {
      const res = await fetch('/api/explain-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: result.topicTitle,
          explanationText: `${result.oneLineAnswer}\n${result.simpleExplanation}\n${result.analogy}\n${result.realLifeExample}`,
          language,
        }),
      });
      const data = (await res.json()) as { questions?: QuizQuestion[]; error?: string };
      if (!res.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(data.error || 'Could not create quiz questions.');
      }
      setQuizQuestions(data.questions);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Could not create quiz questions.');
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSubmitTeachBack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teachAttempt.trim() || teachLoading) return;
    setTeachLoading(true);
    setTeachError(null);

    try {
      const res = await fetch('/api/teach-back', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: result.topicTitle,
          userAttempt: teachAttempt.trim(),
          language,
          length,
        }),
      });
      const data = (await res.json()) as { feedback?: TeachBackFeedback; error?: string };
      if (!res.ok || !data.feedback) {
        throw new Error(data.error || 'Could not evaluate your explanation.');
      }
      setTeachFeedback(data.feedback);
    } catch (err) {
      setTeachError(err instanceof Error ? err.message : 'Could not evaluate right now.');
    } finally {
      setTeachLoading(false);
    }
  };

  if (result.status === 'clarify') {
    return (
      <section
        aria-label="Clarifying question"
        className="animate-card-enter bg-amber-50/70 dark:bg-amber-950/40 rounded-3xl border border-amber-200 dark:border-amber-800 shadow-sm p-6 sm:p-8"
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 flex items-center justify-center text-2xl shrink-0">
            🤔
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
              Let&apos;s narrow that down together!
            </h2>
            <p className="mt-2 text-base sm:text-lg text-slate-800 dark:text-slate-200 leading-relaxed">
              {result.clarifyingQuestion ||
                'Could you tell me a tiny bit more about what you want to learn?'}
            </p>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Try typing a bit more in the box above and click Explain it!
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (result.status === 'redirect') {
    return (
      <section
        aria-label="Topic suggestion"
        className="animate-card-enter bg-sky-50/70 dark:bg-sky-950/40 rounded-3xl border border-sky-200 dark:border-sky-800 shadow-sm p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-200 flex items-center justify-center text-2xl shrink-0">
            🌱
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
              Let&apos;s explore something fun and safe instead
            </h2>
            <p className="mt-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              {result.redirectMessage ||
                "That topic isn't right for our kid-friendly classroom, but there are tons of awesome ideas we can explore!"}
            </p>
          </div>
        </div>

        {result.goDeeperTopics.length > 0 ? (
          <div className="flex flex-wrap gap-2.5">
            {result.goDeeperTopics.map((safeTopic) => (
              <button
                key={safeTopic}
                type="button"
                onClick={() => onExploreTopic(safeTopic)}
                className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-700 text-sm font-semibold text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900 transition-colors min-h-[42px] cursor-pointer"
              >
                {safeTopic}
              </button>
            ))}
          </div>
        ) : null}
      </section>
    );
  }

  const quizCorrectCount = quizQuestions.reduce(
    (sum, q, idx) => sum + (quizAnswers[idx] === q.correctIndex ? 1 : 0),
    0
  );
  const quizAnsweredCount = Object.keys(quizAnswers).length;
  const activeCard = result.keyWords[flashcardIndex] ?? null;

  return (
    <section
      aria-label={`Explanation for ${result.topicTitle}`}
      data-testid="explanation-results"
      className="space-y-6 animate-card-enter print-worksheet"
    >
      {/* Result Header & Quick Actions */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Topic · Explained {levelDisplay} · {language}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100 text-balance">
              {result.topicTitle}
            </h2>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-pressed={isFavorite}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors min-h-[40px] cursor-pointer ${
                isFavorite
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-amber-500 text-amber-500' : ''}`} />
              <span>{isFavorite ? 'Saved' : 'Save'}</span>
            </button>

            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={handleToggleReadAloud}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold min-h-[40px] cursor-pointer transition-colors ${
                  isSpeaking
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {isSpeaking ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Read aloud</span>
                  </>
                )}
              </button>
              <select
                aria-label="Read aloud speed"
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                className="bg-transparent border-l border-slate-200 dark:border-slate-700 px-2 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors min-h-[40px] cursor-pointer ${
                copied
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold min-h-[40px] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>PDF</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateImageCard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold min-h-[40px] cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              <span>Image Card</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold min-h-[40px]"
            >
              <Share2 className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>

        {ttsError ? (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">{ttsError}</p>
        ) : null}

        {/* Interactive Remix Buttons */}
        <div className="no-print flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={isUpdating}
            onClick={onMakeSimpler}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Make it even simpler</span>
          </button>

          <button
            type="button"
            disabled={isUpdating}
            onClick={onAnotherAnalogy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            <span>Give me another analogy</span>
          </button>

          <button
            type="button"
            disabled={isUpdating}
            onClick={onExplainAsStory}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 hover:bg-violet-100 dark:hover:bg-violet-900/60 text-violet-900 dark:text-violet-200 border border-violet-200 dark:border-violet-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4 text-violet-700 dark:text-violet-400" />
            <span>Explain it as a story</span>
          </button>

          <button
            type="button"
            disabled={isUpdating}
            onClick={onExplainWithJoke}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer disabled:opacity-60"
          >
            <Smile className="w-4 h-4 text-rose-700 dark:text-rose-400" />
            <span>Explain it with a joke</span>
          </button>
        </div>
      </div>

      {/* Story or Joke Extra Card */}
      {result.storyOrJokeExtra ? (
        <article
          data-testid="card-story-joke"
          className="bg-violet-50/90 dark:bg-violet-950/40 rounded-3xl border border-violet-200 dark:border-violet-800 shadow-sm p-6 sm:p-7"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-violet-100 dark:bg-violet-900 flex items-center justify-center text-xl">
              📖
            </span>
            <h3 className="text-lg font-display font-bold text-violet-950 dark:text-violet-100">
              Story &amp; Laugh Spotlight
            </h3>
          </div>
          <p className="mt-3 text-base sm:text-lg text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
            {result.storyOrJokeExtra}
          </p>
        </article>
      ) : null}

      {/* Card 1: One-Line Answer */}
      <article
        data-testid="card-one-line"
        className="bg-sky-50/80 dark:bg-sky-950/40 rounded-3xl border border-sky-200 dark:border-sky-800 shadow-sm p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-900 border border-sky-200/80 dark:border-sky-700 flex items-center justify-center text-xl shrink-0"
          >
            🎯
          </span>
          <h3 className="text-lg font-display font-bold text-sky-950 dark:text-sky-100">
            One-Line Answer
          </h3>
        </div>
        <p className="mt-3 text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
          {result.oneLineAnswer}
        </p>
      </article>

      {/* Cards 2 & 3: Simple Explanation + Analogy */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        <article
          data-testid="card-simple-explanation"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-emerald-200/90 dark:border-emerald-800/80 shadow-sm p-6 sm:p-7 flex flex-col"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950 border border-emerald-200/80 dark:border-emerald-800 flex items-center justify-center text-xl shrink-0"
            >
              🧩
            </span>
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              Simple Explanation
            </h3>
          </div>
          <p className="mt-4 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
            {result.simpleExplanation}
          </p>
        </article>

        <article
          data-testid="card-analogy"
          className="bg-amber-50/50 dark:bg-amber-950/30 rounded-3xl border border-amber-200/90 dark:border-amber-800/80 shadow-sm p-6 sm:p-7 flex flex-col"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-900 border border-amber-200/80 dark:border-amber-700 flex items-center justify-center text-xl shrink-0"
            >
              🍕
            </span>
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              Analogy
            </h3>
          </div>
          <p className="mt-4 text-base text-slate-800 dark:text-slate-200 leading-relaxed">
            {result.analogy}
          </p>
        </article>
      </div>

      {/* Cards 4 & 5: Real-Life Example + Fun Fact */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        <article
          data-testid="card-real-life"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-200/90 dark:border-rose-800/80 shadow-sm p-6 sm:p-7 flex flex-col"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950 border border-rose-200/80 dark:border-rose-800 flex items-center justify-center text-xl shrink-0"
            >
              🌍
            </span>
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              Real-Life Example
            </h3>
          </div>
          <p className="mt-4 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
            {result.realLifeExample}
          </p>
        </article>

        <article
          data-testid="card-fun-fact"
          className="bg-teal-50/60 dark:bg-teal-950/30 rounded-3xl border border-teal-200/90 dark:border-teal-800/80 shadow-sm p-6 sm:p-7 flex flex-col"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-2xl bg-teal-100 dark:bg-teal-900 border border-teal-200/80 dark:border-teal-700 flex items-center justify-center text-xl shrink-0"
            >
              🌟
            </span>
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              Fun Fact
            </h3>
          </div>
          <p className="mt-4 text-base text-slate-800 dark:text-slate-200 leading-relaxed">
            {result.funFact || 'Science and everyday life are full of hidden surprises like this!'}
          </p>
        </article>
      </div>

      {/* Cards 6 & 7: Key Words + Quick Check */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        <article
          data-testid="card-key-words"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-6 sm:p-7 flex flex-col"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950 border border-amber-200/80 dark:border-amber-800 flex items-center justify-center text-xl shrink-0"
            >
              🔑
            </span>
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              Key Words
            </h3>
          </div>
          <dl className="mt-4 space-y-3">
            {result.keyWords.length > 0 ? (
              result.keyWords.map((item) => (
                <div
                  key={item.term}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700"
                >
                  <dt className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                    {item.term}
                  </dt>
                  <dd className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                    {item.definition}
                  </dd>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No tricky jargon needed for this one!
              </p>
            )}
          </dl>
        </article>

        <article
          data-testid="card-quick-check"
          className="bg-indigo-50/50 dark:bg-indigo-950/30 rounded-3xl border border-indigo-200/90 dark:border-indigo-800/80 shadow-sm p-6 sm:p-7 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-900 border border-indigo-200/80 dark:border-indigo-700 flex items-center justify-center text-xl shrink-0"
              >
                🤔
              </span>
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                Quick Check
              </h3>
            </div>
            <p className="mt-4 text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
              {result.quickCheckQuestion}
            </p>
          </div>

          {result.quickCheckHint ? (
            <div className="mt-5 pt-4 border-t border-indigo-200/60 dark:border-indigo-800/60">
              <button
                type="button"
                aria-expanded={showHint}
                onClick={() => setShowHint((prev) => !prev)}
                className="no-print inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-100 transition-colors min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg px-2 -ml-2"
              >
                {showHint ? (
                  <>
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                    <span>Hide answer hint</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>Peek at the answer hint</span>
                  </>
                )}
              </button>

              {showHint ? (
                <div className="mt-2 flex items-start gap-2 text-sm text-indigo-950 dark:text-indigo-100 bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-indigo-200/80 dark:border-indigo-700 p-3.5">
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">{result.quickCheckHint}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </article>
      </div>

      {/* Simple Visual Diagram Flow */}
      {result.visualFlow.length > 0 ? (
        <section
          aria-label="Simple visual flow"
          data-testid="card-visual-flow"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-6 sm:p-7"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950 border border-sky-200/80 dark:border-sky-800 flex items-center justify-center text-xl">
              🗺️
            </span>
            <div>
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                How It Happens (Step by Step)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                A simple visual picture of the whole process
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {result.visualFlow.map((step, idx) => (
              <div
                key={`${step.label}-${idx}`}
                className="relative p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-sky-600 dark:text-sky-400">
                    STEP {idx + 1}
                  </span>
                  {idx < result.visualFlow.length - 1 ? (
                    <ArrowRight className="w-4 h-4 text-slate-400 hidden lg:block" aria-hidden="true" />
                  ) : null}
                </div>
                <div className="text-3xl" aria-hidden="true">
                  {step.emoji}
                </div>
                <div className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                  {step.label}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Interactive Learning Lab */}
      <section
        aria-label="Interactive learning tools"
        data-testid="learning-lab"
        className="no-print bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-6 sm:p-7 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              Practice &amp; Dig Deeper
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ask &ldquo;Why?&rdquo;, take a 3-question mini quiz, flip flashcards, or teach it back
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Learning lab modes"
            className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl"
          >
            {(
              [
                { id: 'followup', label: 'Ask "Why?"', icon: MessageCircle },
                { id: 'quiz', label: '3-Q Quiz', icon: HelpCircle },
                { id: 'flashcards', label: 'Flashcards', icon: Layers },
                { id: 'teachback', label: 'Teach It Back', icon: Sparkles },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeLabTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveLabTab(tab.id);
                    if (tab.id === 'quiz' && quizQuestions.length === 0) {
                      void handleLoadMiniQuiz(false);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-sky-700 dark:text-sky-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab 1: Follow-Up Chat & "But why?" Chain */}
        {activeLabTab === 'followup' ? (
          <div className="space-y-4">
            {followUpMessages.length > 0 ? (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {followUpMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-2xl text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-sky-600 text-white ml-8 sm:ml-16'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 mr-4 sm:mr-12'
                    }`}
                  >
                    {msg.isWhy ? (
                      <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-85 mb-1">
                        Why Chain · Level {msg.whyDepth}
                      </div>
                    ) : null}
                    <p>{msg.text}</p>
                    {msg.bonusClue ? (
                      <p className="mt-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
                        💡 {msg.bonusClue}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-700">
                Still curious? Ask any follow-up question below, or tap <strong>&ldquo;But why?&rdquo;</strong> to keep digging deeper like a curious kid!
              </p>
            )}

            {followUpError ? (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{followUpError}</p>
            ) : null}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendFollowUp({ isWhyChain: false });
                }}
                className="flex-1 flex gap-2"
              >
                <label htmlFor="followup-input" className="sr-only">
                  Ask a follow-up question
                </label>
                <input
                  id="followup-input"
                  type="text"
                  value={followUpInput}
                  disabled={followUpLoading}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  placeholder={`Ask a "why?" question about ${result.topicTitle}...`}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  disabled={followUpLoading || !followUpInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold cursor-pointer disabled:opacity-50 min-h-[42px]"
                >
                  <Send className="w-4 h-4" />
                  <span>Ask</span>
                </button>
              </form>

              <button
                type="button"
                disabled={followUpLoading}
                onClick={() => void sendFollowUp({ isWhyChain: true })}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 hover:bg-amber-200 dark:hover:bg-amber-800/70 text-amber-950 dark:text-amber-100 border border-amber-300 dark:border-amber-700 text-sm font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap min-h-[42px]"
              >
                <span>{followUpLoading ? 'Thinking...' : 'But why?'}</span>
              </button>
            </div>
          </div>
        ) : null}

        {/* Tab 2: 3-Question Quiz */}
        {activeLabTab === 'quiz' ? (
          <div className="space-y-4">
            {quizLoading ? (
              <div className="py-8 text-center text-sm font-semibold text-slate-600 dark:text-slate-300">
                Making 3 fun quiz questions for you...
              </div>
            ) : quizError ? (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3">
                <p className="text-sm text-rose-800 dark:text-rose-200">{quizError}</p>
                <button
                  type="button"
                  onClick={() => void handleLoadMiniQuiz(true)}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {quizQuestions.map((q, qIdx) => {
                  const chosen = quizAnswers[qIdx];
                  const answered = chosen !== undefined;
                  return (
                    <div
                      key={`${q.question}-${qIdx}`}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-3"
                    >
                      <p className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = optIdx === q.correctIndex;
                          const isChosen = chosen === optIdx;
                          let style =
                            'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-sky-400';
                          if (answered) {
                            if (isCorrect) {
                              style =
                                'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                            } else if (isChosen) {
                              style =
                                'bg-rose-50 dark:bg-rose-950/70 border-rose-500 text-rose-900 dark:text-rose-200';
                            } else {
                              style =
                                'bg-white/50 dark:bg-slate-900/40 border-slate-200/50 dark:border-slate-700/50 text-slate-400';
                            }
                          }
                          return (
                            <button
                              key={`${opt}-${optIdx}`}
                              type="button"
                              disabled={answered}
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className={`p-3 rounded-xl border text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered ? (
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700">
                          {chosen === q.correctIndex ? '✅ Spot on! ' : '💡 Good try! '}
                          {q.explanation}
                        </p>
                      ) : null}
                    </div>
                  );
                })}

                {quizQuestions.length > 0 && quizAnsweredCount === quizQuestions.length ? (
                  <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 flex items-center justify-between gap-4">
                    <div className="font-display font-extrabold text-base text-sky-950 dark:text-sky-100">
                      Score: {quizCorrectCount} / {quizQuestions.length}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleLoadMiniQuiz(true)}
                      className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                    >
                      New 3 Questions
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {/* Tab 3: Key Word Flashcards */}
        {activeLabTab === 'flashcards' ? (
          <div className="space-y-4">
            {activeCard ? (
              <>
                <button
                  type="button"
                  onClick={() => setFlashcardFlipped((f) => !f)}
                  className="w-full min-h-[170px] rounded-3xl border-2 border-sky-200 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/40 p-6 flex flex-col items-center justify-center text-center gap-3 cursor-pointer hover:border-sky-400 transition-colors"
                >
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                    {flashcardFlipped
                      ? `Definition · Card ${flashcardIndex + 1} of ${result.keyWords.length}`
                      : `Key Word · Card ${flashcardIndex + 1} of ${result.keyWords.length}`}
                  </span>
                  <div className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100 max-w-lg">
                    {flashcardFlipped ? activeCard.definition : activeCard.term}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Tap card to flip</span>
                  </span>
                </button>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={flashcardIndex === 0}
                    onClick={() => {
                      setFlashcardIndex((i) => Math.max(0, i - 1));
                      setFlashcardFlipped(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={flashcardIndex >= result.keyWords.length - 1}
                    onClick={() => {
                      setFlashcardIndex((i) => Math.min(result.keyWords.length - 1, i + 1));
                      setFlashcardFlipped(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No flashcards generated for this topic.
              </p>
            )}
          </div>
        ) : null}

        {/* Tab 4: Teach It Back */}
        {activeLabTab === 'teachback' ? (
          <div className="space-y-4">
            <form onSubmit={handleSubmitTeachBack} className="space-y-3">
              <label
                htmlFor="teach-back-input"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Pretend you are teaching &ldquo;{result.topicTitle}&rdquo; to a friend. Explain it in 2–4 simple sentences:
              </label>
              <textarea
                id="teach-back-input"
                rows={3}
                value={teachAttempt}
                disabled={teachLoading}
                onChange={(e) => setTeachAttempt(e.target.value)}
                placeholder="Write your own simple explanation here..."
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm sm:text-base text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={teachLoading || !teachAttempt.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer disabled:opacity-50 min-h-[42px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>{teachLoading ? 'Checking...' : 'Check My Explanation'}</span>
              </button>
            </form>

            {teachError ? (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{teachError}</p>
            ) : null}

            {teachFeedback ? (
              <div className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3">
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`w-5 h-5 ${
                        idx < teachFeedback.rating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  ))}
                  <span className="ml-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {teachFeedback.rating}/5 Teacher Score
                  </span>
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-200 space-y-2">
                  <p>
                    <strong>What you nailed:</strong> {teachFeedback.whatYouGotRight}
                  </p>
                  <p>
                    <strong>One tip to make it even clearer:</strong> {teachFeedback.whatToImprove}
                  </p>
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                    {teachFeedback.encouragement}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Card 8: Want to Go Deeper? */}
      {result.goDeeperTopics.length > 0 ? (
        <section
          aria-label="Want to go deeper"
          data-testid="card-go-deeper"
          className="no-print bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-6 sm:p-7"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-xl shrink-0"
            >
              🚀
            </span>
            <div>
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                Want to Go Deeper?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any curiosity below to explore it next
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            {result.goDeeperTopics.map((nextTopic) => (
              <button
                key={nextTopic}
                type="button"
                disabled={isUpdating}
                onClick={() => onExploreTopic(nextTopic)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950 text-slate-800 dark:text-slate-200 hover:text-sky-900 dark:hover:text-sky-200 border border-slate-200 dark:border-slate-700 hover:border-sky-200 dark:hover:border-sky-700 text-sm font-medium transition-colors min-h-[44px] text-left cursor-pointer disabled:opacity-60"
              >
                <Rocket className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>{nextTopic}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Shareable Image Card Modal */}
      {shareImageUrl ? (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share explanation image card"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                Shareable Explanation Card
              </h3>
              <button
                type="button"
                aria-label="Close card preview"
                onClick={() => setShareImageUrl(null)}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={shareImageUrl}
              alt={`Shareable card for ${result.topicTitle}`}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <div className="flex justify-end gap-2">
              <a
                href={shareImageUrl}
                download={`${result.topicTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-card.png`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG Card</span>
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
