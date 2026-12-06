import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostConnect4Panel } from './components/HostConnect4Panel';
import { createInitialConnect4State } from './engine';
import type { Connect4GameState, Connect4Settings } from './types';

export function Connect4SetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: Connect4Settings) => {
    await resetScores();
    await mutateRoomState<Connect4GameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialConnect4State(ordered, settings),
      };
    });
  };

  return (
    <HostConnect4Panel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
