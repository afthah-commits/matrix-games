import { useState } from 'react';
import { Flame, Play } from 'lucide-react';
import type { NimRuleMode, NimSettings } from '../types';

interface HostNimPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: NimSettings) => void;
}

export function HostNimPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostNimPanelProps) {
  const [rule, setRule] = useState<NimRuleMode>('misere');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAEA] px-2.5 py-0.5 text-[11px] font-bold text-[#C84B31]">
          <Flame className="h-3 w-3" />
          തീപ്പെട്ടി കളി · Strategy · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Matchstick Nim
        </h3>
        <p className="text-xs text-[#64748B]">
          School-bench strategy classic with 4 rows of wooden matchsticks! Pick 1, 2, or 3 sticks from one row per turn.
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Last Stick Rule
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            {
              id: 'misere' as const,
              label: 'Last Stick Loses (Classic)',
              sub: 'Force opponent onto final stick',
            },
            {
              id: 'normal' as const,
              label: 'Last Stick Wins',
              sub: 'Claim the very last stick',
            },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setRule(opt.id)}
              className={`min-h-[52px] rounded-xl border px-3 py-2 text-left transition ${
                rule === opt.id
                  ? 'border-[#C84B31] bg-[#FCEAEA]/60 text-[#C84B31]'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <div className="text-sm font-bold">{opt.label}</div>
              <div className="text-[11px] opacity-80">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ rule })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Lay Out Matchsticks!'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to set the matchsticks...
        </div>
      )}
    </div>
  );
}
