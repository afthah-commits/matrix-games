import { useState } from 'react';
import { Crosshair, Play, Wind } from 'lucide-react';
import type { TankWindMode, TanksSettings } from '../types';

interface HostTanksPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: TanksSettings) => void;
}

export function HostTanksPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostTanksPanelProps) {
  const [shotsPerPlayer, setShotsPerPlayer] = useState<5 | 8>(5);
  const [windMode, setWindMode] = useState<TankWindMode>('monsoon');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAEA] px-2.5 py-0.5 text-[11px] font-bold text-[#C84B31]">
          <Crosshair className="h-3 w-3" />
          പീരങ്കി യുദ്ധം · Arcade · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Pocket Tanks Artillery
        </h3>
        <p className="text-xs text-[#64748B]">
          Dial your turret Angle &amp; Power, blast craters into rolling green hills, and unleash Mega Crater Bombs &amp; Triple Scatter shells!
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Match Length
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { val: 5 as const, label: '5 Shots Each', sub: 'Quick Duel' },
              { val: 8 as const, label: '8 Shots Each', sub: 'Heavy Siege' },
            ]).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={!isHost}
                onClick={() => setShotsPerPlayer(opt.val)}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                  shotsPerPlayer === opt.val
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
            Wind Conditions
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { val: 'calm' as const, label: 'Calm', sub: 'Zero wind' },
              { val: 'monsoon' as const, label: 'Monsoon Gusts', sub: 'Shifts each shot' },
            ]).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={!isHost}
                onClick={() => setWindMode(opt.val)}
                className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  windMode === opt.val
                    ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                    : 'border-[#E2DCD0] bg-white text-[#475569]'
                } disabled:opacity-60`}
              >
                <Wind className="h-3.5 w-3.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold sm:text-sm">{opt.label}</div>
                  <div className="text-[11px] opacity-75">{opt.sub}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ shotsPerPlayer, windMode })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Deploy Artillery!'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to deploy the tanks...
        </div>
      )}
    </div>
  );
}
