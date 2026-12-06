import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostPoolPanel } from './components/HostPoolPanel';
import { createInitialPoolState } from './engine';
import type { PoolGameState, PoolSettings } from './types';

export function PoolSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: PoolSettings) => {
    await resetScores();
    await mutateRoomState<PoolGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialPoolState(ordered, settings),
      };
    });
  };

  return (
    <HostPoolPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
