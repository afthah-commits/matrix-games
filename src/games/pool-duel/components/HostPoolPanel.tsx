import { useState } from 'react';
import { CircleDot, Play } from 'lucide-react';
import type { PoolRackMode, PoolSettings } from '../types';

interface HostPoolPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: PoolSettings) => void;
}

export function HostPoolPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostPoolPanelProps) {
  const [rack, setRack] = useState<PoolRackMode>('9ball');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
          <CircleDot className="h-3 w-3" />
          8-ബോൾ പൂൾ · Arcade · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          8-Ball Pool Duel
        </h3>
        <p className="text-xs text-[#64748B]">
          Aim around the cue ball with ghost-ball deflection guides, pull back the power slider, and sink the rack!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Billiard Rack
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            {
              id: '9ball' as const,
              label: 'Quick 9-Ball Rack',
              sub: 'Hit lowest ball — sink 9 to win',
            },
            {
              id: '8ball' as const,
              label: 'Classic 15-Ball Solids & Stripes',
              sub: 'Clear your group then sink 8-Ball',
            },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setRack(opt.id)}
              className={`min-h-[54px] rounded-xl border px-3 py-2 text-left transition ${
                rack === opt.id
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <div className="text-sm font-bold">{opt.label}</div>
              <div className="text-[11px] opacity-80">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ rack })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Break Rack!'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to rack the balls...
        </div>
      )}
    </div>
  );
}
