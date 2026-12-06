import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostKallanAaruPanel } from './components/HostKallanAaruPanel';
import { createInitialKallanAaruState } from './engine';
import type { KallanAaruGameState, KallanAaruSettings } from './types';

export function KallanAaruSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: KallanAaruSettings) => {
    await resetScores();
    await mutateRoomState<KallanAaruGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 3) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialKallanAaruState(ordered, settings),
      };
    });
  };

  return (
    <HostKallanAaruPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
