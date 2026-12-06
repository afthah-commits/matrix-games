import { Heart, Settings2, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { WordChainBaseTimer, WordChainLives, WordChainSettings } from '../types';

interface HostWordChainPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: WordChainSettings) => void;
}

export function HostWordChainPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostWordChainPanelProps) {
  const { sound } = useSound();
  const [baseSeconds, setBaseSeconds] = useState<WordChainBaseTimer>(15);
  const [startingLives, setStartingLives] = useState<WordChainLives>(3);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Word Chain Setup (Anthakshari)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            അന്താക്ഷരി — Rapid Word Chain
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount}/8 Seated
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Timer className="h-3.5 w-3.5 text-[#D95D39]" />
            Starting Fuse Timer
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([12, 15, 20] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setBaseSeconds(sec);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  baseSeconds === sec
                    ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {sec}s
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-[#1E2433]/60">
            Timer speeds up as the chain grows!
          </p>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Heart className="h-3.5 w-3.5 text-[#D95D39]" />
            Lives Per Player
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([2, 3] as const).map((hearts) => (
              <button
                key={hearts}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setStartingLives(hearts);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  startingLives === hearts
                    ? 'border-[#1E2433] bg-[#D95D39] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {hearts} Hearts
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
              onStartMatch({ baseSeconds, startingLives });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🔤 Light the Fuse &amp; Start Chain!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to start Anthakshari...
          </div>
        )}
      </div>
    </div>
  );
}
