import { useState } from 'react';
import { Grid3X3, Play } from 'lucide-react';
import type { BingoSettings } from '../types';

interface HostBingoPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: BingoSettings) => void;
}

export function HostBingoPanel({ playerCount, isHost, onStartMatch }: HostBingoPanelProps) {
  const [lineTarget, setLineTarget] = useState<number>(5);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
          <Grid3X3 className="h-3 w-3" />
          ബിംഗോ നോട്ട്ബുക്ക് · 2–6 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Bingo — 5×5 Notebook
        </h3>
        <p className="text-xs text-[#64748B]">
          Everyone gets a blank 5×5 maths notebook card and the numbers 1–25 in a tray.
          Drag or tap each number into a cell (or hit ഷഫിൾ 🎲 to fill it in one go), lock in
          with റെഡി ✅, then take turns calling numbers. First to 5 B-I-N-G-O lines wins!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Lines to Win
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[3, 4, 5].map((target) => (
            <button
              key={target}
              type="button"
              disabled={!isHost}
              onClick={() => setLineTarget(target)}
              className={`flex min-h-[46px] items-center justify-center rounded-xl border text-sm font-bold transition ${
                lineTarget === target
                  ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              {target} വരി
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ lineTarget })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Deal Notebook Cards (${Math.min(playerCount, 6)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to deal Bingo cards...
        </div>
      )}
    </div>
  );
}
