import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { Host2048Panel } from './components/Host2048Panel';
import { createInitial2048State } from './engine';
import type { Tile2048GameState, Tile2048Settings } from './types';

export function Tile2048SetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: Tile2048Settings) => {
    await resetScores();
    await mutateRoomState<Tile2048GameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitial2048State(ordered, settings),
      };
    });
  };

  return (
    <Host2048Panel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
