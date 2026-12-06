import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostThayamPanel } from './components/HostThayamPanel';
import { createInitialThayamState } from './engine';
import type { ThayamGameState, ThayamSettings } from './types';

export function ThayamSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: ThayamSettings) => {
    await resetScores();
    await mutateRoomState<ThayamGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialThayamState(ordered, settings),
      };
    });
  };

  return (
    <HostThayamPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
