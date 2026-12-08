import { motion } from 'framer-motion';
import { ArrowRight, Award, CheckCircle2, XCircle } from 'lucide-react';
import type { Player } from '../../../types/room';
import { getAvatarMeta } from '../../../utils/avatars';
import type { RoundOutcome } from '../types';

interface RoundTallySheetProps {
  outcome: RoundOutcome;
  totalRounds: number;
  playersList: Player[];
  isHost: boolean;
  onNextRound: () => void;
}

export function RoundTallySheet({
  outcome,
  totalRounds,
  playersList,
  isHost,
  onNextRound,
}: RoundTallySheetProps) {
  const isFinalRound = outcome.roundNumber >= totalRounds;
  const sorted = [...playersList].sort((a, b) => b.score - a.score);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Result Verdict Banner */}
      <div
        className={`rounded-3xl border-2 border-[#1E2433] p-5 shadow-[0_6px_0_#1E2433] sm:p-6 ${
          outcome.allThievesCaught
            ? 'bg-[#E8F3EB]'
            : outcome.partialCatch
              ? 'bg-[#FDF5E2]'
              : 'bg-[#FCECE7]'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5">
            {outcome.allThievesCaught ? (
              <CheckCircle2 className="h-8 w-8 text-[#2E6F40]" />
            ) : outcome.partialCatch ? (
              <Award className="h-8 w-8 text-[#9B6B0D]" />
            ) : (
              <XCircle className="h-8 w-8 text-[#D95D39]" />
            )}
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#1E2433]/60">
              റൗണ്ട് {outcome.roundNumber}/{totalRounds} ഫലം &bull; Round Verdict
            </span>
            <h3 className="font-display text-xl font-bold text-[#1E2433] sm:text-2xl">
              {outcome.headline}
            </h3>
            <p className="mt-1 text-xs font-medium text-[#1E2433]/80 sm:text-sm">
              {outcome.subline}
            </p>
          </div>
        </div>
      </div>

      {/* Ruled Notebook Score Table */}
      <div className="notebook-paper rounded-3xl border-2 border-[#1E2433] p-3.5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
        <div className="mb-3 flex items-center justify-between pl-6 sm:pl-10">
          <h4 className="font-display text-base font-bold text-[#1E2433] sm:text-lg">
            Round {outcome.roundNumber} Chit Reveal
          </h4>
          <span className="font-hand text-lg font-bold text-[#D95D39] sm:text-xl">
            Kanakku Book
          </span>
        </div>

        <div className="space-y-2 pl-6 sm:pl-10">
          {sorted.map((p, idx) => {
            const role = outcome.rolesByPlayer[p.id];
            const earned = outcome.awardedPoints[p.id] ?? 0;
            const avatar = getAvatarMeta(p.avatar);
            const wasAccused = outcome.accusedPlayerIds.includes(p.id);

            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1E2433]/15 bg-[#FFFDF8]/90 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">{avatar.emoji}</span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-[#1E2433]">
                        {p.name}
                      </span>
                      {wasAccused ? (
                        <span className="rounded-md bg-[#FCECE7] px-1.5 py-0.5 text-[10px] font-bold text-[#D95D39]">
                          Accused
                        </span>
                      ) : null}
                    </div>
                    {role ? (
                      <p className="text-xs font-semibold text-[#1E2433]/75">
                        {role.emoji} {role.malayalamLabel} ({role.label})
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span
                    className={`font-hand text-xl font-bold ${
                      earned > 0 ? 'text-[#2E6F40]' : 'text-[#1E2433]/45'
                    }`}
                  >
                    +{earned}
                  </span>
                  <span className="min-w-[64px] rounded-xl bg-[#FAF7F0] px-2.5 py-1 text-right font-display text-sm font-bold text-[#1E2433]">
                    {p.score} pts
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Next Round / Podium Button */}
      <div className="flex justify-end">
        {isHost ? (
          <button
            type="button"
            data-testid="next-round-btn"
            onClick={onNextRound}
            className="btn-tactile inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-base font-bold text-white hover:bg-[#255b34] sm:w-auto"
          >
            {isFinalRound ? 'Show Final Podium 🏆' : 'അടുത്ത റൗണ്ട് 🎲 (Next Round)'}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="w-full rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to start {isFinalRound ? 'Final Podium' : 'Next Round'}...
          </div>
        )}
      </div>
    </motion.div>
  );
}
