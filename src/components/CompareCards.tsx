import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  GitCompare,
  Lightbulb,
  Printer,
  Square,
  Volume2,
} from 'lucide-react';
import type { ComparisonResult, ReadingLevel } from '../utils/explanation.ts';

interface CompareCardsProps {
  comparison: ComparisonResult;
  level: ReadingLevel;
}

export function CompareCards({ comparison, level }: CompareCardsProps) {
  const [showHint, setShowHint] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const synthRef = useRef<SpeechSynthesis | null>(
    typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
  );

  useEffect(() => {
    setShowHint(false);
    setCopied(false);
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsSpeaking(false);
    }
  }, [comparison]);

  useEffect(() => {
    return () => {
      if (synthRef.current) synthRef.current.cancel();
    };
  }, []);

  if (comparison.status === 'redirect') {
    return (
      <section className="bg-sky-50/80 dark:bg-sky-950/40 rounded-3xl border border-sky-200 dark:border-sky-800 p-6 sm:p-8">
        <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
          Let&apos;s compare something kid-friendly instead
        </h2>
        <p className="mt-2 text-base text-slate-700 dark:text-slate-300">
          {comparison.redirectMessage || 'Try comparing two everyday science or money ideas!'}
        </p>
      </section>
    );
  }

  const handleCopy = async () => {
    const text = [
      `${comparison.title}`,
      '',
      `One-Line Difference: ${comparison.oneLineDifference}`,
      '',
      comparison.simpleComparison,
      '',
      ...comparison.differences.map(
        (row) => `- ${row.aspect}: ${comparison.itemA} = ${row.itemAPoint} | ${comparison.itemB} = ${row.itemBPoint}`
      ),
      '',
      `Analogy: ${comparison.analogy}`,
      `When to use each: ${comparison.whenToUseEach}`,
    ].join('\n');

    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSpeak = () => {
    const synth = synthRef.current;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;
    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(
      `${comparison.title}. ${comparison.oneLineDifference} ${comparison.simpleComparison} ${comparison.analogy}`
    );
    u.onend = () => setIsSpeaking(false);
    u.onerror = () => setIsSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setIsSpeaking(true);
  };

  return (
    <section
      aria-label={comparison.title}
      data-testid="compare-results"
      className="space-y-6 animate-card-enter print-worksheet"
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1.5">
            <GitCompare className="w-3.5 h-3.5" />
            <span>Compare Mode · {level === 'adult' ? 'Adult beginner' : `Like I'm ${level}`}</span>
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
            {comparison.title || `${comparison.itemA} vs ${comparison.itemB}`}
          </h2>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSpeak}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[40px]"
          >
            {isSpeaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-4 h-4" />}
            <span>{isSpeaking ? 'Stop' : 'Read aloud'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[40px]"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied!' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[40px]"
          >
            <Printer className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* One-Line Difference */}
      <article className="bg-indigo-50/80 dark:bg-indigo-950/40 rounded-3xl border border-indigo-200 dark:border-indigo-800 p-6 sm:p-7">
        <h3 className="text-lg font-display font-bold text-indigo-950 dark:text-indigo-100">
          🎯 The Big Difference in One Line
        </h3>
        <p className="mt-2.5 text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
          {comparison.oneLineDifference}
        </p>
        <p className="mt-3 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
          {comparison.simpleComparison}
        </p>
      </article>

      {/* Side-by-Side Differences */}
      {comparison.differences.length > 0 ? (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-6 sm:p-7 space-y-4">
          <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            ⚖️ Side-by-Side Comparison
          </h3>
          <div className="space-y-3">
            {comparison.differences.map((row, idx) => (
              <div
                key={`${row.aspect}-${idx}`}
                className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700"
              >
                <div className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                  {row.aspect}
                </div>
                <div className="text-sm text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/50 rounded-xl p-3 border border-sky-200/60 dark:border-sky-800">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300 mb-1">
                    {comparison.itemA}
                  </div>
                  {row.itemAPoint}
                </div>
                <div className="text-sm text-amber-950 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 rounded-xl p-3 border border-amber-200/60 dark:border-amber-800">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1">
                    {comparison.itemB}
                  </div>
                  {row.itemBPoint}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <article className="bg-amber-50/50 dark:bg-amber-950/30 rounded-3xl border border-amber-200 dark:border-amber-800 p-6">
          <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            🍕 Simple Analogy
          </h3>
          <p className="mt-3 text-base text-slate-800 dark:text-slate-200 leading-relaxed">
            {comparison.analogy}
          </p>
        </article>

        <article className="bg-emerald-50/50 dark:bg-emerald-950/30 rounded-3xl border border-emerald-200 dark:border-emerald-800 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              🌍 When to Use Each
            </h3>
            <p className="mt-3 text-base text-slate-800 dark:text-slate-200 leading-relaxed">
              {comparison.whenToUseEach}
            </p>
          </div>
          {comparison.quickCheckQuestion ? (
            <div className="mt-4 pt-4 border-t border-emerald-200/60 dark:border-emerald-800/60">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                🤔 {comparison.quickCheckQuestion}
              </p>
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="no-print mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                {showHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showHint ? 'Hide hint' : 'Show answer hint'}</span>
              </button>
              {showHint ? (
                <div className="mt-2 flex items-start gap-2 text-xs text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 rounded-xl p-3 border border-emerald-200 dark:border-emerald-700">
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{comparison.quickCheckHint}</span>
                </div>
              ) : null}
            </div>
          ) : null}
        </article>
      </div>
    </section>
  );
}
