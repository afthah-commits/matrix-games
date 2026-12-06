import { Gauge, Settings2, Trophy, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { SnakeMode, SnakeSettings, SnakeSpeed } from '../types';

interface HostSnakePanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: SnakeSettings) => void;
}

export function HostSnakePanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostSnakePanelProps) {
  const { sound } = useSound();
  const [speed, setSpeed] = useState<SnakeSpeed>('chill');
  const [mode, setMode] = useState<SnakeMode>('lms');

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Snake Battle Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            പാമ്പ് യുദ്ധം — Graph-Paper Arena
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 4)}/4 Snakes
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Gauge className="h-3.5 w-3.5 text-[#1D4E89]" />
            Arena Speed
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { id: 'chill' as const, label: 'Chill' },
              { id: 'fast' as const, label: 'Fast ⚡' },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setSpeed(opt.id);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  speed === opt.id
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Trophy className="h-3.5 w-3.5 text-[#D95D39]" />
            Match Mode
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { id: 'lms' as const, label: 'Last Standing' },
              { id: 'rush' as const, label: '60s Fruit Rush' },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setMode(opt.id);
                }}
                className={`min-h-[48px] rounded-xl border-2 px-2 font-display text-xs font-bold transition sm:text-sm ${
                  mode === opt.id
                    ? 'border-[#1E2433] bg-[#D95D39] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5">
        {!canStart ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-xs font-semibold text-[#A63A1B]">
            <Users className="h-4 w-4 shrink-0" />
            <span>Need at least 2 players — invite friends or add a Practice Bot above!</span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playPaperRustle();
              onStartMatch({ speed, mode });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🐍 Unleash Snakes &amp; Eat Mangoes!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to start Snake Battle...
          </div>
        )}
      </div>
    </div>
  );
}
