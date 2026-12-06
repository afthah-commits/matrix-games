import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostMemoryPanel } from './components/HostMemoryPanel';
import { createInitialMemoryState } from './engine';
import type { MemoryGameState, MemorySettings } from './types';

export function MemorySetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: MemorySettings) => {
    await resetScores();
    await mutateRoomState<MemoryGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialMemoryState(ordered, settings),
      };
    });
  };

  return (
    <HostMemoryPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
