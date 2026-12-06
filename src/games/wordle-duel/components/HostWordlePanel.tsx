import { useState } from 'react';
import { BookOpen, Play } from 'lucide-react';
import type { WordleSettings } from '../types';

interface HostWordlePanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: WordleSettings) => void;
}

export function HostWordlePanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostWordlePanelProps) {
  const [rounds, setRounds] = useState<1 | 3>(1);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
          <BookOpen className="h-3 w-3" />
          വേർഡിൽ ഡ്യുവൽ · Word · 2–6 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          5-Letter Wordle Duel
        </h3>
        <p className="text-xs text-[#64748B]">
          Everyone guesses the exact same secret 5-letter word in 6 tries with Green, Yellow, and Grey tiles!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Match Rounds
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { val: 1 as const, label: '1 Quick Word', sub: 'Instant sprint' },
            { val: 3 as const, label: '3 Words Match', sub: 'Cumulative points' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => setRounds(opt.val)}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                rounds === opt.val
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <div className="text-sm font-bold">{opt.label}</div>
              <div className="text-[11px] opacity-75">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ rounds })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Wordle Duel (${Math.min(playerCount, 6)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to pick a secret word...
        </div>
      )}
    </div>
  );
}
