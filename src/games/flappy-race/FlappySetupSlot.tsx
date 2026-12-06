import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostFlappyPanel } from './components/HostFlappyPanel';
import { createInitialFlappyState } from './engine';
import type { FlappyGameState, FlappySettings } from './types';

export function FlappySetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: FlappySettings) => {
    await resetScores();
    await mutateRoomState<FlappyGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialFlappyState(ordered, settings),
      };
    });
  };

  return (
    <HostFlappyPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
