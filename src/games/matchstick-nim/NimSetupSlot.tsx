import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostNimPanel } from './components/HostNimPanel';
import { createInitialNimState } from './engine';
import type { NimGameState, NimSettings } from './types';

export function NimSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: NimSettings) => {
    await resetScores();
    await mutateRoomState<NimGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialNimState(ordered, settings),
      };
    });
  };

  return (
    <HostNimPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
