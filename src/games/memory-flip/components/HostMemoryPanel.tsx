import { Eye, Grid3X3, Settings2, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { MemoryBoardSize, MemoryPeekSeconds, MemorySettings } from '../types';

interface HostMemoryPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: MemorySettings) => void;
}

export function HostMemoryPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostMemoryPanelProps) {
  const { sound } = useSound();
  const [boardSize, setBoardSize] = useState<MemoryBoardSize>('4x4');
  const [peekSeconds, setPeekSeconds] = useState<MemoryPeekSeconds>(2);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Memory Card Flip Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            ഓർമ്മക്കളി — Kerala Sticker Match
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 4)}/4 Players
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Grid3X3 className="h-3.5 w-3.5 text-[#1D4E89]" />
            Board Size
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([
              { id: '4x4' as const, label: '4×4', hint: '8 Pairs' },
              { id: '4x5' as const, label: '4×5', hint: '10 Pairs' },
              { id: '6x6' as const, label: '6×6', hint: '18 Pairs' },
            ]).map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setBoardSize(item.id);
                }}
                className={`min-h-[52px] rounded-xl border-2 px-2 py-2 text-center transition ${
                  boardSize === item.id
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
            <Eye className="h-3.5 w-3.5 text-[#D95D39]" />
            Initial Peek Preview
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { val: 2 as const, label: '2s Preview' },
              { val: 0 as const, label: 'Off (Blind)' },
            ]).map((item) => (
              <button
                key={item.val}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setPeekSeconds(item.val);
                }}
                className={`min-h-[52px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  peekSeconds === item.val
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
              onStartMatch({ boardSize, peekSeconds });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🃏 Spread Sticker Cards &amp; Start!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to spread the cards...
          </div>
        )}
      </div>
    </div>
  );
}
