import { useState } from 'react';
import { Clock, Play } from 'lucide-react';
import type { OthelloSettings } from '../types';

interface HostOthelloPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: OthelloSettings) => void;
}

export function HostOthelloPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostOthelloPanelProps) {
  const [turnTimerSec, setTurnTimerSec] = useState<0 | 20 | 35>(20);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
          🟢 ഒഥല്ലോ · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Othello / Reversi
        </h3>
        <p className="text-xs text-[#64748B]">
          Flank opponent lines on the 8×8 banana-leaf board to flip their discs to your color. Corners win games!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Turn Timer
        </p>
        <div className="grid grid-cols-3 gap-2">
          {([
            { val: 0 as const, label: 'Off', sub: 'Relaxed' },
            { val: 20 as const, label: '20s', sub: 'Crisp' },
            { val: 35 as const, label: '35s', sub: 'Classic' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => setTurnTimerSec(opt.val)}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 py-2 transition ${
                turnTimerSec === opt.val
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <span className="inline-flex items-center gap-1 text-sm font-bold">
                <Clock className="h-3.5 w-3.5" />
                {opt.label}
              </span>
              <span className="text-[11px] opacity-75">{opt.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ turnTimerSec })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Start Othello Match'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to set up Othello...
        </div>
      )}
    </div>
  );
}
