import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostSnakePanel } from './components/HostSnakePanel';
import { createInitialSnakeState } from './engine';
import type { SnakeBattleGameState, SnakeSettings } from './types';

export function SnakeSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: SnakeSettings) => {
    await resetScores();
    await mutateRoomState<SnakeBattleGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialSnakeState(ordered, settings),
      };
    });
  };

  return (
    <HostSnakePanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
