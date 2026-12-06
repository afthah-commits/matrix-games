import { useState } from 'react';
import { Dices, ShieldAlert, Sparkles } from 'lucide-react';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { Player } from '../../types/room';
import { createInitialPambumState } from './engine';
import type { PambumGameState } from './types';

export function PambumKoniyumSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();
  const [exactFinish, setExactFinish] = useState(true);
  const [bonusOnSix, setBonusOnSix] = useState(true);

  const canStart = playersList.length >= 2;

  const handleStartMatch = async () => {
    if (!isHost || !canStart) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<PambumGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialPambumState(ordered, { exactFinish, bonusOnSix }),
      };
    });
  };

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex items-center justify-between border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Dices className="h-3.5 w-3.5" />
            Pambum Koniyum Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            1–100 Snakes &amp; Ladders
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playersList.length} Ready
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={!isHost}
          onClick={() => {
            sound.playPop();
            setBonusOnSix((v) => !v);
          }}
          className={`flex items-center justify-between rounded-2xl border-2 p-3 text-left transition ${
            bonusOnSix
              ? 'border-[#1E2433] bg-[#E8F3EB] text-[#1E2433]'
              : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]/65'
          }`}
        >
          <div>
            <p className="font-display text-sm font-bold">🎲 Bonus Roll on 6</p>
            <p className="text-[11px] font-medium opacity-75">3 sixes forfeit turn</p>
          </div>
          <Sparkles className="h-4 w-4 text-[#2E6F40]" />
        </button>

        <button
          type="button"
          disabled={!isHost}
          onClick={() => {
            sound.playPop();
            setExactFinish((v) => !v);
          }}
          className={`flex items-center justify-between rounded-2xl border-2 p-3 text-left transition ${
            exactFinish
              ? 'border-[#1E2433] bg-[#FFF4CE] text-[#1E2433]'
              : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]/65'
          }`}
        >
          <div>
            <p className="font-display text-sm font-bold">🏁 Exact Roll for 100</p>
            <p className="text-[11px] font-medium opacity-75">Must land exactly on 100</p>
          </div>
          <ShieldAlert className="h-4 w-4 text-[#9B6B0D]" />
        </button>
      </div>

      <div className="mt-5">
        {!canStart ? (
          <div className="rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-center text-xs font-bold text-[#A63A1B]">
            Add at least 1 friend or AI Bot above to start!
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={handleStartMatch}
            className="btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🐍 Start Snakes &amp; Ladders!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to roll first...
          </div>
        )}
      </div>
    </div>
  );
}
