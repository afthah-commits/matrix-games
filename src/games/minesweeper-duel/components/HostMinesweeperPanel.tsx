import { Bomb, Grid3X3, Settings2, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { MinesweeperGridSize, MinesweeperSettings, MinesweeperTimer } from '../types';

interface HostMinesweeperPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: MinesweeperSettings) => void;
}

export function HostMinesweeperPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostMinesweeperPanelProps) {
  const { sound } = useSound();
  const [gridSize, setGridSize] = useState<MinesweeperGridSize>(8);
  const [turnSeconds, setTurnSeconds] = useState<MinesweeperTimer>(15);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D95D39]">
            <Settings2 className="h-3.5 w-3.5" />
            Minesweeper Duel Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            ബോംബ് തിരച്ചിൽ — Minefield Duel
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount} Seated
        </span>
      </div>

      {playerCount > 2 ? (
        <div className="mt-3 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3.5 py-2 text-xs font-semibold text-[#1D4E89]">
          Spectator Mode Active: 2 players sweep the field while {playerCount - 2} watch live and rotate next match!
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Grid3X3 className="h-3.5 w-3.5 text-[#1D4E89]" />
            Minefield Size
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { size: 8 as const, label: '8×8 Grid', hint: '10 Bombs' },
              { size: 10 as const, label: '10×10 Grid', hint: '16 Bombs' },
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
                    ? 'border-[#1E2433] bg-[#D95D39] text-white'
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
            <Timer className="h-3.5 w-3.5 text-[#2E6F40]" />
            Turn Timer
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([15, 25] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setTurnSeconds(sec);
                }}
                className={`min-h-[52px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  turnSeconds === sec
                    ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#1E2433]/10 bg-[#FAF7F0] px-3.5 py-2 text-xs text-[#1E2433]/75">
        <Bomb className="h-4 w-4 shrink-0 text-[#D95D39]" />
        <span>Safe tiles award +1 pt each; hitting a bomb triggers an ink-splat (-3 pts)!</span>
      </div>

      <div className="mt-5">
        {!canStart ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-xs font-semibold text-[#A63A1B]">
            <Users className="h-4 w-4 shrink-0" />
            <span>Need at least 2 players — invite a friend or add a Practice Bot above!</span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playPaperRustle();
              onStartMatch({ gridSize, turnSeconds });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] py-3.5 font-display text-base font-bold text-white hover:bg-[#c34e2c]"
          >
            💣 Lay Mines &amp; Start Duel!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to start Minesweeper Duel...
          </div>
        )}
      </div>
    </div>
  );
}
