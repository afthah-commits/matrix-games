import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Crown, Home, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { Player } from '../../../types/room';
import { getAvatarMeta } from '../../../utils/avatars';

interface FinalPodiumProps {
  playersList: Player[];
  isHost: boolean;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function FinalPodium({
  playersList,
  isHost,
  onPlayAgain,
  onBackToLobby,
}: FinalPodiumProps) {
  const { sound } = useSound();
  const sorted = [...playersList].sort((a, b) => b.score - a.score);
  const top3 = sorted.slice(0, 3);
  const winner = sorted[0];

  useEffect(() => {
    sound.playFanfare();
    confetti({
      particleCount: 95,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#2E6F40', '#D95D39', '#E5A93B', '#1D4E89'],
    });
  }, [sound]);

  // Display order on podium: 2nd, 1st, 3rd
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433] sm:p-8"
      >
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
          <Crown className="h-3.5 w-3.5" />
          Grand Finale
        </div>
        <h2 className="font-display mt-2 text-3xl font-bold text-[#1E2433] sm:text-4xl">
          {winner ? `${winner.name} Rules the Verandah!` : 'Match Complete!'}
        </h2>
        <p className="font-hand mt-1 text-xl font-bold text-[#2E6F40]">
          Mass Victory! Full points sealed in the Kanakku Book.
        </p>

        {/* Podium Columns */}
        <div className="mt-8 flex items-end justify-center gap-3 sm:gap-5">
          {podiumOrder.map((player) => {
            const rank = sorted.findIndex((p) => p.id === player.id) + 1;
            const avatar = getAvatarMeta(player.avatar);
            const heightClass =
              rank === 1 ? 'h-36 bg-[#FDF5E2] border-[#E5A93B]' : rank === 2 ? 'h-28 bg-[#E7F0FA] border-[#1D4E89]' : 'h-24 bg-[#FCECE7] border-[#D95D39]';

            return (
              <motion.div
                key={player.id}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: rank * 0.12 }}
                className="flex w-28 flex-col items-center sm:w-36"
              >
                <div className="relative mb-2">
                  {rank === 1 ? (
                    <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-2xl">
                      👑
                    </span>
                  ) : null}
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#1E2433] text-3xl ${avatar.bgClass}`}
                  >
                    {avatar.emoji}
                  </div>
                </div>
                <p className="line-clamp-1 font-display text-sm font-bold text-[#1E2433]">
                  {player.name}
                </p>
                <p className="font-hand text-lg font-bold text-[#2E6F40]">
                  {player.score} pts
                </p>
                <div
                  className={`mt-2 flex w-full items-center justify-center rounded-t-2xl border-2 border-b-0 ${heightClass}`}
                >
                  <span className="font-display text-2xl font-bold text-[#1E2433]">
                    #{rank}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Full Standings */}
        <div className="mt-8 border-t border-dashed border-[#1E2433]/20 pt-5 text-left">
          <h4 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-[#1E2433]/65">
            Final Standings
          </h4>
          <div className="grid gap-2 sm:grid-cols-2">
            {sorted.map((p, idx) => {
              const avatar = getAvatarMeta(p.avatar);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-3.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-hand text-lg font-bold text-[#D95D39]">
                      #{idx + 1}
                    </span>
                    <span>{avatar.emoji}</span>
                    <span className="font-display text-sm font-bold text-[#1E2433]">
                      {p.name}
                    </span>
                  </div>
                  <span className="font-hand text-lg font-bold text-[#2E6F40]">
                    {p.score} pts
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {isHost ? (
            <>
              <button
                type="button"
                onClick={onPlayAgain}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white hover:bg-[#255b34]"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onBackToLobby}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-5 py-3 font-display text-sm font-bold text-[#1E2433] hover:bg-[#EFE8DA]"
              >
                <Home className="h-4 w-4" />
                Back to Room Lobby
              </button>
            </>
          ) : (
            <p className="text-xs font-bold text-[#1D4E89]">
              Host can start a rematch or return everyone to the lobby.
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
