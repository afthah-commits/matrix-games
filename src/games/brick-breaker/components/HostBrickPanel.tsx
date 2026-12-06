import { useState } from 'react';
import { Layers, Play } from 'lucide-react';
import type { BrickBreakerSettings } from '../types';

interface HostBrickPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: BrickBreakerSettings) => void;
}

export function HostBrickPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostBrickPanelProps) {
  const [targetRows, setTargetRows] = useState<4 | 6>(4);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A5F]">
          <Layers className="h-3 w-3" />
          ബ്രിക്ക് ബ്രേക്കർ · Arcade · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Brick Breaker Duel
        </h3>
        <p className="text-xs text-[#64748B]">
          Slide your paddle to smash colored brick rows! Clearing any full row drops penalty bricks onto your rival&apos;s board!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Brick Wall Size
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { val: 4 as const, label: '4 Rows (Quick)', sub: 'Fast clear duel' },
            { val: 6 as const, label: '6 Rows (Classic)', sub: 'Endurance smash' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => setTargetRows(opt.val)}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                targetRows === opt.val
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
          onClick={() => onStartMatch({ targetRows })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Launch Brick Duel!'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to launch Brick Breaker...
        </div>
      )}
    </div>
  );
}
