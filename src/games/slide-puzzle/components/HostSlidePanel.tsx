import { useState } from 'react';
import { Grid, Play } from 'lucide-react';
import type { SlidePuzzleSettings, SlideSize } from '../types';

interface HostSlidePanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: SlidePuzzleSettings) => void;
}

export function HostSlidePanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostSlidePanelProps) {
  const [size, setSize] = useState<SlideSize>(4);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A5F]">
          <Grid className="h-3 w-3" />
          നമ്പർ സ്ലൈഡ് പസിൽ · Puzzle · 2–4 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          15-Puzzle Slide Race
        </h3>
        <p className="text-xs text-[#64748B]">
          Everyone starts from the exact same scrambled board! Slide tiles cleanly into ascending order to win.
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Grid Size
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { val: 3 as const, label: '3×3 (8-Puzzle)', sub: 'Quick sprint' },
            { val: 4 as const, label: '4×4 (15-Puzzle)', sub: 'Classic challenge' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => setSize(opt.val)}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                size === opt.val
                  ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F]'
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
          onClick={() => onStartMatch({ size })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Slide Race (${Math.min(playerCount, 4)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to scramble the board...
        </div>
      )}
    </div>
  );
}
