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
    <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 shadow-[0_5px_0_rgba(30,36,51,0.12)]">
      <div className="flex items-center justify-between border-b-2 border-[#D95D39]/30 pb-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#E5A93B]" />
          <h4 className="font-display text-base font-bold text-[#1E2433]">
            Notebook Scoreboard
          </h4>
        </div>
        <span className="font-hand text-base font-bold text-[#1D4E89]">
          {maxRounds > 0 ? `${maxRounds} Round${maxRounds > 1 ? 's' : ''}` : 'Match Ready'}
        </span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#1D4E89]/20 text-[11px] font-bold uppercase tracking-wider text-[#1D4E89]">
              <th className="py-1.5 pr-2">#</th>
              <th className="py-1.5 pr-2">Player</th>
              {Array.from({ length: maxRounds }, (_, idx) => (
                <th key={idx} className="px-1.5 py-1.5 text-center">
                  R{idx + 1}
                </th>
              ))}
              <th className="py-1.5 pl-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4E89]/10">
            {sorted.map((p, index) => {
              const avatar = getAvatarMeta(p.avatar);
              const isMe = p.id === profile.id;
              return (
                <tr key={p.id} className={isMe ? 'bg-[#FDF5E2]/65' : ''}>
                  <td className="py-2 pr-2 font-hand text-base font-bold text-[#D95D39]">
                    {index + 1}
                  </td>
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span>{avatar.emoji}</span>
                      <span className="font-semibold text-[#1E2433]">
                        {p.name}
                        {isMe ? ' (You)' : ''}
                      </span>
                    </div>
                  </td>
                  {Array.from({ length: maxRounds }, (_, idx) => (
                    <td
                      key={idx}
                      className="px-1.5 py-2 text-center font-hand text-base font-bold text-[#1E2433]/75"
                    >
                      {p.roundScores?.[idx] ?? '—'}
                    </td>
                  ))}
                  <td className="py-2 pl-2 text-right font-hand text-lg font-bold text-[#2E6F40]">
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
