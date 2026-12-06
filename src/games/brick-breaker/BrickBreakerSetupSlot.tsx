import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostBrickPanel } from './components/HostBrickPanel';
import { createInitialBrickBreakerState } from './engine';
import type { BrickBreakerGameState, BrickBreakerSettings } from './types';

export function BrickBreakerSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: BrickBreakerSettings) => {
    await resetScores();
    await mutateRoomState<BrickBreakerGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialBrickBreakerState(ordered, settings),
      };
    });
  };

  return (
    <HostBrickPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
