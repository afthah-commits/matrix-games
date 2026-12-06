import { useState } from 'react';
import { Flame, Play, Timer } from 'lucide-react';
import type { BumperMode, BumperSettings } from '../types';

interface HostBumperPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: BumperSettings) => void;
}

export function HostBumperPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostBumperPanelProps) {
  const [mode, setMode] = useState<BumperMode>('royale');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
          🛺 ബമ്പർ ഓട്ടോ അരീന · Arcade · 2–8 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Bumper Auto Arena.io
        </h3>
        <p className="text-xs text-[#64748B]">
          Steer your Kerala Auto-Rickshaw with a floating touch joystick, hit BOOST to slam rivals into the monsoon water, and grow bigger with every KO!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Arena Mode
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={!isHost}
            onClick={() => setMode('royale')}
            className={`flex min-h-[54px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
              mode === 'royale'
                ? 'border-[#C84B31] bg-[#FCEAEA]/60 text-[#C84B31] shadow-sm'
                : 'border-[#E2DCD0] bg-white text-[#475569]'
            } disabled:opacity-60`}
          >
            <Flame className="h-4 w-4 shrink-0" />
            <div>
              <div className="text-sm font-bold">Shrinking Ground — Royale</div>
              <div className="text-[11px] opacity-80">Last Auto standing wins</div>
            </div>
          </button>

          <button
            type="button"
            disabled={!isHost}
            onClick={() => setMode('knockouts')}
            className={`flex min-h-[54px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
              mode === 'knockouts'
                ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                : 'border-[#E2DCD0] bg-white text-[#475569]'
            } disabled:opacity-60`}
          >
            <Timer className="h-4 w-4 shrink-0" />
            <div>
              <div className="text-sm font-bold">3-Minute Knockouts</div>
              <div className="text-[11px] opacity-80">Respawn &amp; rack up KOs</div>
            </div>
          </button>
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ mode })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Auto Clash (${Math.min(playerCount, 8)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to launch Bumper Auto Arena...
        </div>
      )}
    </div>
  );
}
