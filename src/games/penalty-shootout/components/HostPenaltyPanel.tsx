import { useState } from 'react';
import { Play, Trophy } from 'lucide-react';
import type { PenaltyFormat, PenaltySettings } from '../types';

interface HostPenaltyPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: PenaltySettings) => void;
}

export function HostPenaltyPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostPenaltyPanelProps) {
  const [format, setFormat] = useState<PenaltyFormat>('bo5');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
          ⚽ പെനാൽറ്റി ഷൂട്ടൗട്ട് · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Football Penalty Shootout
        </h3>
        <p className="text-xs text-[#64748B]">
          Mind-game penalty duel! Pick a corner to shoot, dive to save your opponent&apos;s kick, and win Sudden Death.
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Shootout Format
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            {
              id: 'bo5' as const,
              label: 'Best of 5 + Sudden Death',
              sub: 'Classic World Cup shootout',
            },
            {
              id: 'blitz3' as const,
              label: '3-Kick Blitz',
              sub: 'Fast shootout + tie-break',
            },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setFormat(opt.id)}
              className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                format === opt.id
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <Trophy className="h-4 w-4 shrink-0" />
              <div>
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="text-[11px] opacity-80">{opt.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ format })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Kick Off Shootout!'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to kick off the shootout...
        </div>
      )}
    </div>
  );
}
