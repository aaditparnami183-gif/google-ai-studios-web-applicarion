import { useEffect, useState } from 'react';

const LOADING_MESSAGES = [
  'Thinking in simple words...',
  'Hunting for a super relatable analogy...',
  'Drawing a quick picture in words...',
  'Packing a real-life example for you...',
];

interface LoadingStageProps {
  topic: string;
}

export function LoadingStage({ topic }: LoadingStageProps) {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Generating explanation"
      data-testid="loading-stage"
      className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-8 sm:p-12 text-center"
    >
      <div className="mx-auto w-24 h-24 rounded-3xl bg-sky-50 dark:bg-sky-950/60 border border-sky-100 dark:border-sky-800 flex items-center justify-center animate-float">
        <svg
          viewBox="0 0 80 80"
          className="w-16 h-16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle
            cx="40"
            cy="40"
            r="32"
            className="animate-pulse-ring"
            stroke="#BAE6FD"
            strokeWidth="3"
          />
          <path
            d="M40 18C31.716 18 25 24.716 25 33C25 38.43 27.89 43.18 32.22 45.82C33.36 46.51 34 47.76 34 49.09V52C34 53.657 35.343 55 37 55H43C44.657 55 46 53.657 46 52V49.09C46 47.76 46.64 46.51 47.78 45.82C52.11 43.18 55 38.43 55 33C55 24.716 48.284 18 40 18Z"
            fill="#FDE68A"
            stroke="#D97706"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M35 60H45"
            stroke="#0284C7"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="35" cy="32" r="2.2" fill="#92400E" />
          <circle cx="45" cy="32" r="2.2" fill="#92400E" />
          <path
            d="M36 37.5C37.2 39.2 42.8 39.2 44 37.5"
            stroke="#92400E"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <h2 className="mt-6 text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100 text-balance">
        Thinking in simple words about {topic ? `"${topic}"` : 'your topic'}...
      </h2>
      <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
        {LOADING_MESSAGES[messageIndex]}
      </p>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto opacity-60">
        <div className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700" />
        <div className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700" />
      </div>
    </section>
  );
}
