import { ArrowRight, Globe, Swords, Users, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getGameById } from '../../config/gamesRegistry';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import { syncEngine } from '../../services/syncEngine';
import type { PublicRoomSummary } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { getUiText } from '../../utils/i18n';

interface PublicRoomsBoardProps {
  onJoinPublicRoom: (roomCode: string) => void;
  onQuick1v1Match?: () => void;
}

type PublicFilterTab = 'all' | '1v1' | 'party';

export function PublicRoomsBoard({
  onJoinPublicRoom,
  onQuick1v1Match,
}: PublicRoomsBoardProps) {
  const { settings } = useSettings();
  const { sound } = useSound();
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [filterTab, setFilterTab] = useState<PublicFilterTab>('all');

  useEffect(() => {
    const unsub = syncEngine.subscribePublicRooms((list) => {
      setRooms(list);
    });
    return () => unsub();
  }, []);

  const isMl = settings.language === 'ml';
  const ui = getUiText(settings.language);

  const filteredRooms = rooms.filter((rm) => {
    if (filterTab === '1v1') return rm.maxPlayers <= 2;
    if (filterTab === 'party') return rm.maxPlayers > 2;
    return true;
  });

  return (
    <section
      id="public-rooms-board"
      className="notebook-paper rounded-3xl border-2 border-[#1E2433] p-5 shadow-[0_8px_0_#1E2433] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pl-9 sm:pl-10">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2E6F40]">
            <Globe className="h-3.5 w-3.5" />
            {isMl ? 'ഓപ്പൺ ടേബിളുകൾ' : 'Open Tables'}
          </span>
          <h2 className="font-display text-2xl font-bold text-[#1E2433]">
            {ui.publicRoomsTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onQuick1v1Match && (
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                onQuick1v1Match();
              }}
              className="btn-tactile inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#D95D39] px-3.5 py-1.5 font-display text-xs font-bold text-white hover:bg-[#c24d2b]"
            >
              <Zap className="h-3.5 w-3.5 fill-current" />
              {ui.quick1v1Match}
            </button>
          )}
          <span className="rounded-full border border-[#2E6F40]/35 bg-[#E8F3EB] px-3 py-1 text-xs font-bold text-[#2E6F40]">
            {rooms.length} {isMl ? 'ലൈവ് റൂമുകൾ' : `Active Room${rooms.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="mt-4 flex flex-wrap gap-2 pl-9 sm:pl-10">
        {([
          { id: 'all' as const, label: ui.allPublicRooms, count: rooms.length },
          {
            id: '1v1' as const,
            label: ui.duels1v1,
            count: rooms.filter((r) => r.maxPlayers <= 2).length,
          },
          {
            id: 'party' as const,
            label: ui.groupParty,
            count: rooms.filter((r) => r.maxPlayers > 2).length,
          },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              sound.playPop();
              setFilterTab(tab.id);
            }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold transition ${
              filterTab === tab.id
                ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/75 hover:border-[#1E2433]/35'
            }`}
          >
            {tab.id === '1v1' && <Swords className="h-3.5 w-3.5" />}
            <span>{tab.label}</span>
            <span className="rounded-full bg-black/15 px-1.5 py-0.2 text-[10px]">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {filteredRooms.length === 0 ? (
        <div className="mt-4 rounded-2xl border-2 border-dashed border-[#1E2433]/20 bg-[#FFFDF8]/90 p-6 text-center sm:ml-10">
          <p className="font-display text-base font-bold text-[#1E2433]">
            {isMl ? 'ഈ വിഭാഗത്തിൽ നിലവിൽ പബ്ലിക് റൂമുകളില്ല!' : 'No open rooms in this category right now!'}
          </p>
          <p className="mt-1 text-xs text-[#1E2433]/65">
            {isMl
              ? 'ക്വിക്ക് 1v1 മാച്ച് അമർത്തുകയോ പുതിയ പബ്ലിക് റൂം തുടങ്ങുകയോ ചെയ്യാം.'
              : 'Tap Quick 1v1 Match above or create a Public Room to challenge someone immediately.'}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 pl-9 sm:grid-cols-2 sm:pl-10 lg:grid-cols-3">
          {filteredRooms.map((rm) => {
            const game = getGameById(rm.gameId);
            const hostAvatar = getAvatarMeta(rm.hostAvatar);
            const isFull = rm.playerCount >= rm.maxPlayers;
            const is1v1 = rm.maxPlayers <= 2;

            return (
              <div
                key={rm.code}
                className="flex flex-col justify-between rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 shadow-[0_4px_0_rgba(30,36,51,0.14)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full border border-[#1E2433]/15 text-xl ${hostAvatar.bgClass}`}
                      >
                        {hostAvatar.emoji}
                      </span>
                      <div className="min-w-0">
                        <h3 className="line-clamp-1 font-display text-base font-bold text-[#1E2433]">
                          {rm.title}
                        </h3>
                        <p className="text-[11px] font-semibold text-[#1E2433]/60">
                          Host: {rm.hostName} &bull; #{rm.code}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          rm.status === 'playing'
                            ? 'bg-[#FDF5E2] text-[#9B6B0D]'
                            : 'bg-[#E8F3EB] text-[#2E6F40]'
                        }`}
                      >
                        {rm.status === 'playing' ? 'In Progress' : 'Waiting'}
                      </span>
                      {is1v1 && (
                        <span className="rounded-full bg-[#FCECE7] px-2 py-0.5 text-[10px] font-extrabold text-[#D95D39]">
                          1v1 Duel
                        </span>
                      )}
                    </div>
                  </div>

                  {game ? (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#1E2433]/10 bg-[#FAF7F0] px-2.5 py-1.5">
                      <span className="text-lg">{game.icon}</span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-xs font-bold text-[#1E2433]">
                          {isMl ? game.malayalamTitle : game.title}
                        </p>
                        <p className="text-[10px] font-semibold text-[#1D4E89]">
                          {game.category}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-dashed border-[#1E2433]/15 pt-3">
                  <div>
                    <div className="flex items-center gap-1 text-xs font-bold text-[#1E2433]/75">
                      <Users className="h-3.5 w-3.5 text-[#1D4E89]" />
                      <span>
                        {rm.playerCount} / {rm.maxPlayers}
                      </span>
                    </div>
                    <div className="mt-1 flex gap-1">
                      {Array.from({ length: rm.maxPlayers }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`h-2 w-2 rounded-full ${
                            idx < rm.playerCount ? 'bg-[#2E6F40]' : 'bg-[#1E2433]/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => onJoinPublicRoom(rm.code)}
                    className="btn-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 font-display text-xs font-bold text-white hover:bg-[#255b34] disabled:opacity-50"
                  >
                    {isFull ? 'Full' : isMl ? 'ചേരാം' : 'Join Room'}
                    {!isFull ? <ArrowRight className="h-3.5 w-3.5" /> : null}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
