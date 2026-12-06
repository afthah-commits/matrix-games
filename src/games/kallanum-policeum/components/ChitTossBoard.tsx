import { motion } from 'framer-motion';
import { Check, Hand } from 'lucide-react';
import type { Player } from '../../../types/room';
import { getAvatarMeta } from '../../../utils/avatars';
import type { ChitItem } from '../types';

interface ChitTossBoardProps {
  chits: ChitItem[];
  players: Record<string, Player>;
  myPlayerId: string;
  onClaimChit: (chitIndex: number) => void;
}

export function ChitTossBoard({
  chits,
  players,
  myPlayerId,
  onClaimChit,
}: ChitTossBoardProps) {
  const myClaimedChit = chits.find((c) => c.claimedBy === myPlayerId);
  const claimedCount = chits.filter((c) => Boolean(c.claimedBy)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-hand text-xl font-bold text-[#D95D39]">
            Chit Edutho?
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433] sm:text-2xl">
            {myClaimedChit
              ? 'Chit Claimed! Waiting for the rest...'
              : 'Tap a Folded Chit on the Desk!'}
          </h3>
        </div>
        <span className="rounded-full border-2 border-[#1E2433] bg-[#FDF5E2] px-3.5 py-1 font-display text-xs font-bold text-[#1E2433]">
          {claimedCount} / {chits.length} Picked
        </span>
      </div>

      {/* Virtual Wooden Desk Surface */}
      <div className="wooden-desk relative overflow-hidden rounded-3xl border-2 border-[#1E2433] p-5 sm:p-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {chits.map((chit, idx) => {
            const owner = chit.claimedBy ? players[chit.claimedBy] : null;
            const isMine = chit.claimedBy === myPlayerId;
            const ownerAvatar = owner ? getAvatarMeta(owner.avatar) : null;
            const disabled = Boolean(chit.claimedBy) || Boolean(myClaimedChit);

            return (
              <motion.button
                key={chit.chitIndex}
                type="button"
                data-chit-index={chit.chitIndex}
                disabled={disabled}
                onClick={() => onClaimChit(chit.chitIndex)}
                initial={{ opacity: 0, y: -24, scale: 0.85, rotate: chit.rotation * 1.5 }}
                animate={{
                  opacity: 1,
                  y: chit.offsetY,
                  x: chit.offsetX,
                  scale: isMine ? 1.04 : 1,
                  rotate: chit.rotation,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 20,
                  delay: idx * 0.04,
                }}
                whileHover={!disabled ? { scale: 1.06, rotate: 0, y: -4 } : undefined}
                whileTap={!disabled ? { scale: 0.96 } : undefined}
                className={`paper-chit paper-chit-crease relative z-10 flex min-h-[118px] flex-col items-center justify-center rounded-2xl p-3 text-center transition select-none ${
                  isMine
                    ? 'border-2 border-[#2E6F40] ring-4 ring-[#2E6F40]/25'
                    : owner
                      ? 'opacity-80'
                      : !myClaimedChit
                        ? 'cursor-pointer hover:ring-4 hover:ring-[#E5A93B]/45'
                        : 'cursor-default opacity-75'
                }`}
              >
                {/* Folded top corner triangle */}
                <span className="pointer-events-none absolute right-0 top-0 h-5 w-5 rounded-bl-lg border-b border-l border-[#1E2433]/15 bg-[#EADFC8]" />

                {owner && ownerAvatar ? (
                  <>
                    <span className="text-2xl">{ownerAvatar.emoji}</span>
                    <span className="mt-1.5 line-clamp-1 font-display text-xs font-bold text-[#1E2433]">
                      {isMine ? 'Your Chit' : owner.name}
                    </span>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isMine
                          ? 'bg-[#E8F3EB] text-[#2E6F40]'
                          : 'bg-[#FAF7F0] text-[#1E2433]/65'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5" />
                      Claimed
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-hand text-2xl font-bold text-[#1D4E89]">
                      #{idx + 1}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#D95D39]">
                      <Hand className="h-3 w-3" />
                      Pick Chit
                    </span>
                  </>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
