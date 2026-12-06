import { useState } from 'react';
import { Bird, Play, Zap } from 'lucide-react';
import type { FlappySettings, FlappySpeed } from '../types';

interface HostFlappyPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: FlappySettings) => void;
}

export function HostFlappyPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostFlappyPanelProps) {
  const [speed, setSpeed] = useState<FlappySpeed>('normal');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
          <Bird className="h-3 w-3" />
          ഫ്ലാപ്പി റേസ് · Arcade · 2–8 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Flappy Bird Live Race
        </h3>
        <p className="text-xs text-[#64748B]">
          All players fly together across the same pipe course! Tap anywhere to flap — last bird in the sky wins!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Flight Speed
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { id: 'normal' as const, label: 'Classic Flight', sub: 'Steady gaps' },
            { id: 'turbo' as const, label: 'Turbo Dash', sub: 'Faster & tighter' },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setSpeed(opt.id)}
              className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                speed === opt.id
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <Zap className="h-4 w-4 shrink-0" />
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
          onClick={() => onStartMatch({ speed })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Launch Flappy Race (${Math.min(playerCount, 8)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to launch Flappy Race...
        </div>
      )}
    </div>
  );
}
