import { useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import type { DominoesSettings } from '../types';

interface HostDominoesPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: DominoesSettings) => void;
}

export function HostDominoesPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostDominoesPanelProps) {
  const [startingTiles, setStartingTiles] = useState<5 | 7>(7);
  const [targetScore, setTargetScore] = useState<50 | 100>(50);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
            <Sparkles className="h-3 w-3" />
            ഡൊമിനോസ് · 2–4 Players
          </span>
          <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
            Dominoes — Dot Tiles
          </h3>
          <p className="text-xs text-[#64748B]">
            Match ends from the double-six set, draw from the boneyard when stuck, and empty your hand first!
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Starting Hand
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { value: 5 as const, label: '5 Tiles', sub: 'Quick' },
              { value: 7 as const, label: '7 Tiles', sub: 'Classic' },
            ]).map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => setStartingTiles(opt.value)}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                  startingTiles === opt.value
                    ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F] shadow-sm'
                    : 'border-[#E2DCD0] bg-white text-[#475569]'
                } disabled:opacity-60`}
              >
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="text-[11px] opacity-75">{opt.sub}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Target Score
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { value: 50 as const, label: '50 pts', sub: 'Sprint' },
              { value: 100 as const, label: '100 pts', sub: 'Full Match' },
            ]).map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => setTargetScore(opt.value)}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                  targetScore === opt.value
                    ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                    : 'border-[#E2DCD0] bg-white text-[#475569]'
                } disabled:opacity-60`}
              >
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="text-[11px] opacity-75">{opt.sub}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ startingTiles, targetScore })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Deal Dominoes (${Math.min(playerCount, 4)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to deal Dominoes...
        </div>
      )}
    </div>
  );
}
