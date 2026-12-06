import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostCheckersPanel } from './components/HostCheckersPanel';
import { createInitialCheckersState } from './engine';
import type { CheckersGameState, CheckersSettings } from './types';

export function CheckersSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: CheckersSettings) => {
    await resetScores();
    await mutateRoomState<CheckersGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialCheckersState(ordered, settings),
      };
    });
  };

  return (
    <HostCheckersPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
