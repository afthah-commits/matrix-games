import { Grid3X3, Settings2, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { KattakaliGridSize, KattakaliSettings, KattakaliTurnTimer } from '../types';

interface HostKattakaliPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: KattakaliSettings) => void;
}

export function HostKattakaliPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostKattakaliPanelProps) {
  const { sound } = useSound();
  const [gridSize, setGridSize] = useState<KattakaliGridSize>(4);
  const [turnSeconds, setTurnSeconds] = useState<KattakaliTurnTimer>(30);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4E89]">
            <Settings2 className="h-3.5 w-3.5" />
            Kattakali Setup (Dots &amp; Boxes)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            കട്ടകളി — Math Grid Duel
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 4)}/4 Pen Players
        </span>
      </div>

      {playerCount > 4 ? (
        <div className="mt-3 rounded-xl border border-[#E5A93B]/45 bg-[#FDF5E2] px-3.5 py-2 text-xs font-semibold text-[#9B6B0D]">
          First 4 players will play with ballpoint pens; remaining players watch live!
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Grid3X3 className="h-3.5 w-3.5 text-[#2E6F40]" />
            Grid Size
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([
              { size: 4 as const, label: '4×4', hint: 'Quick' },
              { size: 6 as const, label: '6×6', hint: 'Classic' },
              { size: 8 as const, label: '8×8', hint: 'Marathon' },
            ]).map((item) => (
              <button
                key={item.size}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setGridSize(item.size);
                }}
                className={`min-h-[52px] rounded-xl border-2 px-2 py-2 text-center transition ${
                  gridSize === item.size
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                <p className="font-display text-sm font-bold">{item.label}</p>
                <p className="text-[10px] opacity-80">{item.hint}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Timer className="h-3.5 w-3.5 text-[#D95D39]" />
            Turn Timer
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([
              { sec: 0 as const, label: 'Off' },
              { sec: 15 as const, label: '15s' },
              { sec: 30 as const, label: '30s' },
            ]).map((item) => (
              <button
                key={item.sec}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setTurnSeconds(item.sec);
                }}
                className={`min-h-[52px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  turnSeconds === item.sec
                    ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {item.label}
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
              onStartMatch({ gridSize, turnSeconds });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] py-3.5 font-display text-base font-bold text-white hover:bg-[#173d6c]"
          >
            ✒️ Draw Grid &amp; Start Kattakali!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to draw the math grid...
          </div>
        )}
      </div>
    </div>
  );
}
