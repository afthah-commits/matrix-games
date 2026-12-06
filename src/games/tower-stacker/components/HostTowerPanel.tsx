import { useState } from 'react';
import { Layers, Play, Zap } from 'lucide-react';
import type { StackSpeed, TowerStackerSettings } from '../types';

interface HostTowerPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: TowerStackerSettings) => void;
}

export function HostTowerPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostTowerPanelProps) {
  const [speed, setSpeed] = useState<StackSpeed>('normal');
  const [targetBlocks, setTargetBlocks] = useState<15 | 20>(15);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
          <Layers className="h-3 w-3" />
          ടവർ ബിൽഡർ · Arcade · 2–6 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Tower Stacker
        </h3>
        <p className="text-xs text-[#64748B]">
          One-tap timing precision! Drop swinging blocks neatly onto your tower — overhangs slice right off!
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Swing Speed
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'normal' as const, label: 'Classic', sub: 'Steady swing' },
              { id: 'turbo' as const, label: 'Turbo', sub: 'Fast timing' },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isHost}
                onClick={() => setSpeed(opt.id)}
                className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  speed === opt.id
                    ? 'border-[#C84B31] bg-[#FCEAEA]/60 text-[#C84B31]'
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

        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Goal Height
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([15, 20] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                disabled={!isHost}
                onClick={() => setTargetBlocks(cnt)}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                  targetBlocks === cnt
                    ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                    : 'border-[#E2DCD0] bg-white text-[#475569]'
                } disabled:opacity-60`}
              >
                <div className="text-sm font-bold">{cnt} Blocks</div>
                <div className="text-[11px] opacity-75">Target height</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ speed, targetBlocks })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Tower Stacker (${Math.min(playerCount, 6)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to start Tower Stacker...
        </div>
      )}
    </div>
  );
}
