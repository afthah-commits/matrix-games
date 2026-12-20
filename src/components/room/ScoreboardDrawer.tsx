import { Trophy } from 'lucide-react';
import { useRoom } from '../../context/RoomContext';
import { getAvatarMeta } from '../../utils/avatars';

export function ScoreboardDrawer() {
  const { playersList, profile } = useRoom();

  const sorted = [...playersList].sort((a, b) => b.score - a.score);
  const maxRounds = sorted.reduce(
    (max, p) => Math.max(max, p.roundScores?.length || 0),
    0
  );

  return (
    <div className="min-w-0 w-full overflow-hidden rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3.5 shadow-[0_5px_0_rgba(30,36,51,0.12)] sm:p-4">
      <div className="flex items-center justify-between gap-2 border-b-2 border-[#D95D39]/30 pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Trophy className="h-4 w-4 shrink-0 text-[#E5A93B]" />
          <h4 className="truncate font-display text-sm font-bold text-[#1E2433] sm:text-base">
            Notebook Scoreboard
          </h4>
        </div>
        <span className="shrink-0 font-hand text-sm font-bold text-[#1D4E89] sm:text-base">
          {maxRounds > 0 ? `${maxRounds} Round${maxRounds > 1 ? 's' : ''}` : 'Match Ready'}
        </span>
      </div>

      <div className="mt-3 w-full overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#1D4E89]/20 text-[11px] font-bold uppercase tracking-wider text-[#1D4E89]">
              <th className="w-6 py-1.5 pr-1.5">#</th>
              <th className="py-1.5 pr-2">Player</th>
              {Array.from({ length: maxRounds }, (_, idx) => (
                <th key={idx} className="whitespace-nowrap px-1.5 py-1.5 text-center">
                  R{idx + 1}
                </th>
              ))}
              <th className="whitespace-nowrap py-1.5 pl-2 pr-1 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4E89]/10">
            {sorted.map((p, index) => {
              const avatar = getAvatarMeta(p.avatar);
              const isMe = p.id === profile.id;
              return (
                <tr key={p.id} className={isMe ? 'bg-[#FDF5E2]/65' : ''}>
                  <td className="whitespace-nowrap py-2 pr-1.5 font-display text-xs font-bold text-[#D95D39]">
                    {index + 1}
                  </td>
                  <td className="max-w-[130px] py-2 pr-2 sm:max-w-[165px]">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0">{avatar.emoji}</span>
                      <span className="truncate font-semibold text-[#1E2433]">
                        {p.name}
                      </span>
                      {isMe ? (
                        <span className="shrink-0 text-[10px] font-bold text-[#2E6F40]">
                          (You)
                        </span>
                      ) : null}
                    </div>
                  </td>
                  {Array.from({ length: maxRounds }, (_, idx) => (
                    <td
                      key={idx}
                      className="whitespace-nowrap px-1.5 py-2 text-center font-display text-xs font-bold tabular-nums text-[#1E2433]/75"
                    >
                      {p.roundScores?.[idx] ?? '—'}
                    </td>
                  ))}
                  <td className="whitespace-nowrap py-2 pl-2 pr-1 text-right font-display text-sm font-extrabold tabular-nums text-[#2E6F40] sm:text-base">
                    {p.score}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
