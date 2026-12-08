import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RotateCcw, Send, Sparkles } from 'lucide-react';
import { CoachMessage, RoutineState } from '../types';
import { buildCoachContext } from '../utils/routineData';

interface CoachTabProps {
  state: RoutineState;
  onUpdateMessages: (messages: CoachMessage[]) => void;
}

const QUICK_PROMPTS = [
  { label: 'Weekly summary 📊', prompt: 'Give me a personalized weekly summary of my routine with wins and areas to improve.' },
  { label: 'Boost consistency 💡', prompt: 'Based on my recent habits and streak, give me 3 practical tips to be more consistent.' },
  { label: 'Next workout idea 💪', prompt: 'Look at my recent workouts and suggest a quick 10-minute home workout I can do next.' },
  { label: 'Study focus tips 📚', prompt: 'Review my study subjects and hours and help me plan my next two Pomodoro sessions.' },
  { label: 'Hype me up! 🎉', prompt: 'Give me some fun, personalized encouragement based on what I have accomplished so far!' },
];

// Safely format simple markdown (**bold** and bullet lines) into React nodes
function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ');
    const content = isBullet ? trimmed.slice(2) : line;

    const parts = content.split(/(\*\*[^*]+\*\*)/g).map((part, partIdx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={partIdx} className="font-bold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={partIdx}>{part}</React.Fragment>;
    });

    if (trimmed === '') {
      return <div key={lineIdx} className="h-2" />;
    }

    if (isBullet) {
      return (
        <div key={lineIdx} className="flex items-start gap-2 pl-1">
          <span className="text-[var(--grenadine-light)] mt-0.5" aria-hidden="true">
            •
          </span>
          <span className="flex-1">{parts}</span>
        </div>
      );
    }

    return (
      <p key={lineIdx} className="leading-relaxed">
        {parts}
      </p>
    );
  });
}

export const CoachTab: React.FC<CoachTabProps> = ({ state, onUpdateMessages }) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const coachContext = useMemo(() => buildCoachContext(state), [state]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.coachMessages, loading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: CoachMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    };

    const nextHistory = [...state.coachMessages, userMsg];
    onUpdateMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/coach/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          context: coachContext,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      const aiMsg: CoachMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: data.reply,
        timestamp: Date.now(),
      };
      onUpdateMessages([...nextHistory, aiMsg]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong reaching AI Coach.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleResetChat = () => {
    setError(null);
    onUpdateMessages([
      {
        id: `coach_welcome_${Date.now()}`,
        role: 'assistant',
        content: `Fresh start, ${state.profile.name}! 👋 I’ve got your latest routine stats ready. Ask me for a weekly summary, workout tip, or study plan!`,
        timestamp: Date.now(),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      {/* Grenadine Hero Banner */}
      <div className="hero-grenadine rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-white/85 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Personalized Routine Coaching</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            AI Coach 🤖✨
          </h1>
          <p className="text-xs sm:text-sm text-white/90 mt-1 tabular-nums">
            Synced with your live stats: 🔥 {coachContext.streakDays}d streak · 💪{' '}
            {coachContext.weeklyWorkoutsCount} workouts · 📚{' '}
            {(coachContext.weeklyStudyMinutes / 60).toFixed(1)}h study · 💧{' '}
            {coachContext.waterToday}/{coachContext.waterTarget} water
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetChat}
          className="h-11 px-4 rounded-xl bg-black/30 hover:bg-black/45 border border-white/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Quick Prompt Suggestions */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={loading}
            onClick={() => void sendMessage(q.prompt)}
            className="h-10 px-4 rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] hover:text-[var(--grenadine-light)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <section className="card-surface rounded-3xl overflow-hidden flex flex-col h-[520px] sm:h-[560px]">
        {/* Message Stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {state.coachMessages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <span
                    className="w-9 h-9 rounded-2xl bg-[rgba(233,75,106,0.18)] border border-[var(--grenadine)]/45 flex items-center justify-center text-lg shrink-0"
                    aria-hidden="true"
                  >
                    🤖
                  </span>
                )}
                <div
                  className={`max-w-[85%] sm:max-w-[76%] rounded-2xl px-4 py-3 text-sm space-y-1 ${
                    isUser
                      ? 'btn-grenadine text-white rounded-br-sm'
                      : 'bg-[var(--bg-black)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-bl-sm'
                  }`}
                >
                  {isUser ? <p className="leading-relaxed">{msg.content}</p> : renderFormattedText(msg.content)}
                </div>
                {isUser && (
                  <span
                    className="w-9 h-9 rounded-2xl bg-[var(--bg-black)] border border-[var(--grenadine)]/50 flex items-center justify-center text-lg shrink-0"
                    aria-hidden="true"
                  >
                    {state.profile.avatar}
                  </span>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex items-end gap-2.5 justify-start">
              <span className="w-9 h-9 rounded-2xl bg-[rgba(233,75,106,0.18)] border border-[var(--grenadine)]/45 flex items-center justify-center text-lg shrink-0">
                🤖
              </span>
              <div className="bg-[var(--bg-black)] border border-[var(--border-subtle)] rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-[var(--grenadine-light)]">
                Thinking about your routine...
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-[var(--bg-black)] border border-white/45 flex items-start gap-2.5 text-sm text-[var(--grenadine-light)]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--grenadine)]" />
              <div className="flex-1">
                <p className="font-semibold text-white">Couldn’t reach AI Coach</p>
                <p className="text-xs mt-0.5 text-[var(--text-secondary)]">{error}</p>
              </div>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 sm:p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-black)]/80 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask for routine tips, a weekly summary, or motivation..."
            disabled={loading}
            className="input-grenadine flex-1 h-12 px-4 rounded-xl text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="btn-grenadine h-12 px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
};
