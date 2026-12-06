import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostKappalPanel } from './components/HostKappalPanel';
import { createInitialKappalState } from './engine';
import type { KappalGameState, KappalSettings } from './types';

export function KappalSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: KappalSettings) => {
    await resetScores();
    await mutateRoomState<KappalGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialKappalState(ordered, settings),
      };
    });
  };

  return (
    <HostKappalPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
