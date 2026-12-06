import { useState } from 'react';
import { Play, Ticket, Timer } from 'lucide-react';
import type { TambolaPace, TambolaSettings } from '../types';

interface HostTambolaPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: TambolaSettings) => void;
}

export function HostTambolaPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostTambolaPanelProps) {
  const [pace, setPace] = useState<TambolaPace>('auto4s');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
          <Ticket className="h-3 w-3" />
          ഹൗസി / തംബോല · 2–8 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Tambola / Housie Party
        </h3>
        <p className="text-xs text-[#64748B]">
          Each player gets a unique 3×9 school-fair raffle ticket! Daub called numbers and race to claim Early Five, Lines, and Full House.
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Caller Pace
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            {
              id: 'auto4s' as const,
              label: 'Auto-Call every 4s',
              sub: 'Smooth automated caller',
            },
            {
              id: 'manual' as const,
              label: 'Manual Host Next',
              sub: 'Host calls each ball on tap',
            },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setPace(opt.id)}
              className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                pace === opt.id
                  ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <Timer className="h-4 w-4 shrink-0" />
              <div>
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="text-[11px] opacity-75">{opt.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ pace })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Distribute Tickets (${Math.min(playerCount, 8)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to deal Tambola tickets...
        </div>
      )}
    </div>
  );
}
