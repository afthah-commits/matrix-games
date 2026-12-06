import { useState } from 'react';
import { Heart, Play, Trophy } from 'lucide-react';
import type { RpsFormat, RpsSettings } from '../types';

interface HostRpsPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: RpsSettings) => void;
}

export function HostRpsPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostRpsPanelProps) {
  const [format, setFormat] = useState<RpsFormat>('lives');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAEA] px-2.5 py-0.5 text-[11px] font-bold text-[#C84B31]">
          കല്ല്, കടലാസ്, കത്രിക · 2–8 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Rock Paper Scissors Royale
        </h3>
        <p className="text-xs text-[#64748B]">
          Simultaneous 8-second showdown! Outsmart the crowd — if all 3 signs appear, nobody gets hurt!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Game Format
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={!isHost}
            onClick={() => setFormat('lives')}
            className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
              format === 'lives'
                ? 'border-[#C84B31] bg-[#FCEAEA]/60 text-[#C84B31] shadow-sm'
                : 'border-[#E2DCD0] bg-white text-[#475569]'
            } disabled:opacity-60`}
          >
            <Heart className="h-5 w-5 shrink-0 fill-current" />
            <div>
              <div className="text-sm font-bold">3 Lives — Last Standing</div>
              <div className="text-[11px] opacity-80">Losing sign drops 1 heart</div>
            </div>
          </button>

          <button
            type="button"
            disabled={!isHost}
            onClick={() => setFormat('points')}
            className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
              format === 'points'
                ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F] shadow-sm'
                : 'border-[#E2DCD0] bg-white text-[#475569]'
            } disabled:opacity-60`}
          >
            <Trophy className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-bold">5 Rounds Points</div>
              <div className="text-[11px] opacity-80">Most points after 5 clashes</div>
            </div>
          </button>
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
            : `Start Royale (${Math.min(playerCount, 8)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to launch RPS Royale...
        </div>
      )}
    </div>
  );
}
