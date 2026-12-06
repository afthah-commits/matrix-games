import { Coins, Crown, Trophy, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRoom } from '../../context/RoomContext';
import {
  getLocalCoins,
  listLeaderboardTop10,
  type LeaderboardEntry,
} from '../../services/communityService';
import { AvatarBadge } from './AvatarBadge';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LeaderboardModal({ isOpen, onClose }: LeaderboardModalProps) {
  const { profile } = useRoom();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myCoins, setMyCoins] = useState<number>(() => getLocalCoins());

  useEffect(() => {
    if (!isOpen) return;
    setMyCoins(getLocalCoins());
    void listLeaderboardTop10().then(setEntries);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="leaderboard-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_8px_0_#1E2433]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-dashed border-[#1E2433]/15 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#E5A93B]" />
            <h2 className="font-display text-lg font-bold text-[#1E2433]">
              Leaderboard 🏆
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="rounded-xl p-1.5 text-[#1E2433]/60 hover:bg-[#FAF7F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-2xl border-2 border-[#1E2433] bg-[#FFF4CE] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <AvatarBadge avatar={profile.avatar} size="sm" />
            <div>
              <p className="font-display text-sm font-bold text-[#1E2433]">{profile.name}</p>
              <p className="text-[11px] font-semibold text-[#9B6B0D]">Your Matrix Coins</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 font-display text-lg font-bold text-[#1E2433]">
            <Coins className="h-4 w-4 text-[#D97706]" />
            {myCoins}
          </span>
        </div>

        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-0.5">
          {entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1E2433]/20 bg-[#FAF7F0] p-6 text-center text-xs font-semibold text-[#1E2433]/60">
              Win any match to earn +50 to +150 Matrix Coins and climb the Top 10!
            </div>
          ) : (
            entries.map((row, idx) => (
              <div
                key={row.id}
                className={`flex items-center justify-between rounded-2xl border px-3 py-2 ${
                  row.id === profile.id
                    ? 'border-[#2E6F40] bg-[#E8F3EB]/70'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-center font-display text-sm font-bold text-[#1D4E89]">
                    {idx === 0 ? <Crown className="inline h-4 w-4 text-[#E5A93B]" /> : `#${idx + 1}`}
                  </span>
                  <AvatarBadge avatar={row.avatar} size="xs" />
                  <span className="truncate font-display text-sm font-bold text-[#1E2433]">
                    {row.name}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-display text-sm font-bold text-[#2E6F40]">
                  🪙 {row.coins}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
