import { useState } from 'react';
import { Award, Send, Sparkles, Star } from 'lucide-react';
import { EXAMPLE_TOPICS } from '../../utils/explanation.ts';

interface ChatTurn {
  role: 'kid' | 'user';
  text: string;
}

interface ExplainToFriendProps {
  initialTopic: string;
  onAwardXp: (xp: number, topic: string) => void;
  onBackToHub: () => void;
}

export function ExplainToFriend({
  initialTopic,
  onAwardXp,
  onBackToHub,
}: ExplainToFriendProps) {
  const [topic, setTopic] = useState(initialTopic || 'Black holes');
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [evaluation, setEvaluation] = useState<{
    rating: number;
    praise: string;
    tip: string;
  } | null>(null);

  const startSession = async () => {
    if (!topic.trim()) return;
    setStarted(true);
    setMessages([]);
    setEvaluation(null);
    setLoading(true);
    try {
      const res = await fetch('/api/friend-teach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim(), history: [], userMessage: '' }),
      });
      const data = (await res.json()) as { reply?: string };
      setMessages([
        {
          role: 'kid',
          text:
            data.reply ||
            `Hey! Everyone talks about ${topic}, and I am super confused. Can you explain it to me simply?`,
        },
      ]);
    } catch {
      setMessages([
        {
          role: 'kid',
          text: `Hey! I keep hearing about ${topic}, but I don't get it. How does it work?`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (finishNow = false) => {
    const clean = draft.trim();
    if ((!clean && !finishNow) || loading) return;
    const nextHistory: ChatTurn[] = clean
      ? [...messages, { role: 'user', text: clean }]
      : messages;
    setMessages(nextHistory);
    setDraft('');
    setLoading(true);

    try {
      const res = await fetch('/api/friend-teach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          history: nextHistory,
          userMessage: clean,
          finishNow,
        }),
      });
      const data = (await res.json()) as {
        reply: string;
        isComplete: boolean;
        rating: number;
        praise: string;
        tip: string;
      };
      setMessages((prev) => [...prev, { role: 'kid', text: data.reply }]);
      if (data.isComplete) {
        setEvaluation({
          rating: data.rating || 4,
          praise: data.praise || 'You explained that super clearly!',
          tip: data.tip || 'Try adding a fun everyday analogy next time too!',
        });
        onAwardXp((data.rating || 4) * 35, topic);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'kid', text: 'Wait, say that one more time? My brain buffered!' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">
            🧑‍🤝‍🧑 Explain It to a Friend
          </h2>
          <p className="text-sm text-slate-600">
            Sam is a confused 10-year-old. Teach them the topic in simple words and earn a teacher rating!
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToHub}
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700 cursor-pointer min-h-[40px]"
        >
          All Games
        </button>
      </div>

      {!started ? (
        <div className="space-y-4">
          <label htmlFor="teach-friend-topic" className="block text-sm font-semibold text-slate-700">
            Which topic will you teach Sam?
          </label>
          <input
            id="teach-friend-topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base"
          />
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
          <button
            type="button"
            onClick={() => void startSession()}
            className="w-full py-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[52px]"
          >
            <Sparkles className="w-4 h-4" />
            <span>Start Teaching Sam</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3 max-h-[380px] overflow-y-auto p-4 rounded-2xl bg-slate-50 border border-slate-200">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-sky-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="text-[11px] font-bold opacity-75 mb-1">
                    {m.role === 'user' ? 'You (Teacher)' : 'Sam (10yo Friend)'}
                  </div>
                  {m.text}
                </div>
              </div>
            ))}
            {loading ? (
              <div className="text-xs font-semibold text-slate-500">Sam is thinking...</div>
            ) : null}
          </div>

          {evaluation ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3 animate-card-enter">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-lg font-display font-bold text-emerald-950">
                  <Award className="w-5 h-5 text-emerald-700" />
                  <span>Teacher Report Card</span>
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-5 h-5 ${
                        n <= evaluation.rating
                          ? 'text-amber-500 fill-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <p className="text-sm font-semibold text-emerald-950">{evaluation.praise}</p>
              <p className="text-xs text-emerald-800">
                <strong>Coach tip:</strong> {evaluation.tip}
              </p>
              <button
                type="button"
                onClick={() => setStarted(false)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold cursor-pointer"
              >
                Teach Another Topic
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void sendMessage(false);
                  }}
                  placeholder="Explain it to Sam in simple words..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  disabled={loading || !draft.trim()}
                  onClick={() => void sendMessage(false)}
                  className="px-4 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </div>
              {messages.some((m) => m.role === 'user') ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void sendMessage(true)}
                  className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  Finish &amp; get my teacher rating now
                </button>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
