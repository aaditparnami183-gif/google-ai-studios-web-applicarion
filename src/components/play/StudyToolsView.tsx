import { useState } from 'react';
import {
  FileText,
  FlipHorizontal2,
  Network,
  Printer,
  Sparkles,
} from 'lucide-react';
import { EXAMPLE_TOPICS } from '../../utils/explanation.ts';
import type {
  ConceptMapData,
  MythFactCard,
  WorksheetData,
} from '../../types/play.ts';

type StudyToolTab = 'concept_map' | 'myth_fact' | 'worksheet';

interface StudyToolsViewProps {
  lastTopic: string;
}

export function StudyToolsView({ lastTopic }: StudyToolsViewProps) {
  const [tab, setTab] = useState<StudyToolTab>('concept_map');
  const [topic, setTopic] = useState(lastTopic || 'Black holes');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [conceptMap, setConceptMap] = useState<ConceptMapData | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const [mythCards, setMythCards] = useState<MythFactCard[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);

  const [worksheet, setWorksheet] = useState<WorksheetData | null>(null);
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  const generateTool = async (targetTab = tab) => {
    if (!topic.trim()) {
      setErrorMsg('Type or pick a topic first!');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/study-tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim(), tool: targetTab }),
      });
      const json = (await res.json()) as {
        data?: unknown;
        error?: string;
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error || 'Could not generate that study tool.');
      }

      if (targetTab === 'concept_map') {
        const mapData = json.data as ConceptMapData;
        setConceptMap(mapData);
        setSelectedNodeId(mapData.nodes?.[0]?.id ?? null);
      } else if (targetTab === 'myth_fact') {
        const mf = json.data as { cards?: MythFactCard[] };
        setMythCards(mf.cards ?? []);
        setFlippedIndices([]);
      } else if (targetTab === 'worksheet') {
        setWorksheet(json.data as WorksheetData);
        setShowAnswerKey(false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="no-print bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">
            📚 Visual &amp; Classroom Study Tools
          </h2>
          <p className="text-sm text-slate-600">
            Turn any topic into an interactive Concept Map, Myth vs Fact flip cards, or a printable Parent/Teacher worksheet.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Study tools">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'concept_map'}
            onClick={() => setTab('concept_map')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer min-h-[42px] ${
              tab === 'concept_map'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Network className="w-4 h-4" />
            <span>Concept Map</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'myth_fact'}
            onClick={() => setTab('myth_fact')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer min-h-[42px] ${
              tab === 'myth_fact'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FlipHorizontal2 className="w-4 h-4" />
            <span>Myth vs Fact Cards</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'worksheet'}
            onClick={() => setTab('worksheet')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer min-h-[42px] ${
              tab === 'worksheet'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Parent / Teacher Worksheet</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            aria-label="Study tool topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Enter a topic..."
            className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateTool(tab)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-sm cursor-pointer min-h-[48px] disabled:opacity-60 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Building...' : 'Generate'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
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

        {errorMsg ? (
          <p role="alert" className="text-sm font-semibold text-rose-600">
            {errorMsg}
          </p>
        ) : null}
      </section>

      {/* CONCEPT MAP */}
      {tab === 'concept_map' && conceptMap ? (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5 animate-card-enter">
          <div className="text-center">
            <div className="inline-block px-5 py-2.5 rounded-2xl bg-sky-600 text-white font-display font-extrabold text-lg">
              {conceptMap.centerTopic}
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Tap any idea node below to see how it connects
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {conceptMap.nodes.map((node) => {
              const relatedEdge = conceptMap.edges.find(
                (e) => e.from === node.id || e.to === node.id
              );
              const isSelected = selectedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-sky-500 shadow-sm'
                      : 'bg-slate-50 hover:bg-white border-slate-200'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase text-sky-700">
                    {node.group} {relatedEdge ? `· ${relatedEdge.relation}` : ''}
                  </div>
                  <div className="mt-1 font-display font-bold text-slate-900 text-base">
                    {node.label}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{node.summary}</p>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* MYTH VS FACT */}
      {tab === 'myth_fact' && mythCards.length > 0 ? (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-card-enter">
          {mythCards.map((card, idx) => {
            const isFlipped = flippedIndices.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                aria-expanded={isFlipped}
                onClick={() =>
                  setFlippedIndices((prev) =>
                    prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                  )
                }
                className={`p-6 rounded-3xl border-2 text-left transition-all cursor-pointer min-h-[168px] flex flex-col justify-between ${
                  isFlipped
                    ? card.isTrue
                      ? 'bg-emerald-50 border-emerald-300'
                      : 'bg-amber-50 border-amber-300'
                    : 'bg-white hover:bg-slate-50 border-slate-200'
                }`}
              >
                {!isFlipped ? (
                  <>
                    <div className="text-xs font-bold text-sky-700">
                      Claim #{idx + 1} · Tap to flip!
                    </div>
                    <p className="mt-2 text-lg font-display font-bold text-slate-900">
                      &ldquo;{card.myth}&rdquo;
                    </p>
                    <div className="mt-3 text-xs font-semibold text-slate-500">
                      Is this a Myth or Fact?
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      className={`text-xs font-extrabold uppercase ${
                        card.isTrue ? 'text-emerald-800' : 'text-rose-700'
                      }`}
                    >
                      {card.isTrue ? '✅ FACT!' : '❌ MYTH!'} — {card.truth}
                    </div>
                    <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                      {card.explanation}
                    </p>
                    <div className="mt-3 text-xs font-semibold text-slate-500">Tap to flip back</div>
                  </>
                )}
              </button>
            );
          })}
        </section>
      ) : null}

      {/* PRINTABLE WORKSHEET */}
      {tab === 'worksheet' && worksheet ? (
        <section className="print-worksheet bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6 animate-card-enter">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAnswerKey((s) => !s)}
                className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-bold cursor-pointer min-h-[40px]"
              >
                {showAnswerKey ? 'Hide Answer Key' : 'Show Answer Key'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer min-h-[40px]"
              >
                <Printer className="w-4 h-4" />
                <span>Print Worksheet</span>
              </button>
            </div>
            <span className="text-xs font-semibold text-slate-500">{worksheet.gradeLevel}</span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Name: ________________________</span>
              <span>Date: ____________</span>
            </div>
            <h3 className="text-2xl font-display font-extrabold text-slate-900 pt-2">
              {worksheet.title}
            </h3>
            <p className="text-sm text-slate-700">{worksheet.intro}</p>
          </div>

          <div className="space-y-6">
            {worksheet.sections.map((sec, sIdx) => (
              <div key={sIdx} className="space-y-3">
                <h4 className="text-base font-display font-bold text-slate-900 border-b border-slate-200 pb-1">
                  {sec.heading}
                </h4>
                <ol className="list-decimal list-inside space-y-4">
                  {sec.questions.map((q, qIdx) => (
                    <li key={qIdx} className="text-sm text-slate-900 space-y-1.5">
                      <span className="font-semibold">{q.prompt}</span>
                      {q.type === 'mcq' && q.options.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-5 pt-1 text-xs text-slate-700">
                          {q.options.map((opt, oIdx) => (
                            <div key={oIdx}>
                              {String.fromCharCode(65 + oIdx)}) {opt}
                            </div>
                          ))}
                        </div>
                      ) : q.type === 'short' ? (
                        <div className="pl-5 pt-2 space-y-3">
                          <div className="border-b border-slate-300 h-5" />
                          <div className="border-b border-slate-300 h-5" />
                        </div>
                      ) : null}

                      {showAnswerKey ? (
                        <div className="ml-5 mt-1 text-xs font-bold text-emerald-700">
                          Answer: {q.answer}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
