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
    <div className="space-y-2.5 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-[#1E2433] sm:text-xl">
            {myClaimedChit
              ? 'ചീട്ട് എടുത്തു! മറ്റുള്ളവർക്കായി കാത്തിരിക്കുന്നു...'
              : 'ഒരു ചീട്ടിൽ തൊട്ട് എടുക്കുക!'}
          </h3>
        </div>
        <span className="rounded-full border-2 border-[#1E2433] bg-[#FDF5E2] px-3 py-0.5 font-display text-xs font-bold text-[#1E2433]">
          {claimedCount} / {chits.length} Picked
        </span>
      </div>

      {/* Virtual Wooden Desk Surface */}
      <div className="wooden-desk relative overflow-hidden rounded-3xl border-2 border-[#1E2433] p-3 sm:p-6">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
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
                className={`paper-chit paper-chit-crease relative z-10 flex min-h-[96px] touch-manipulation flex-col items-center justify-center rounded-2xl p-2.5 text-center transition select-none sm:min-h-[118px] sm:p-3 ${
                  isMine
                    ? 'border-2 border-[#2E6F40] ring-4 ring-[#2E6F40]/25'
                    : owner
                      ? 'opacity-80'
                      : !myClaimedChit
                        ? 'cursor-pointer ring-2 ring-[#E5A93B]/65 hover:ring-4 hover:ring-[#E5A93B]'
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
