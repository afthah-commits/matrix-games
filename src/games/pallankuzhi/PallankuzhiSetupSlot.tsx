import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostPallankuzhiPanel } from './components/HostPallankuzhiPanel';
import { createInitialPallankuzhiState } from './engine';
import type { PallankuzhiGameState, PallankuzhiSettings } from './types';

export function PallankuzhiSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: PallankuzhiSettings) => {
    await resetScores();
    await mutateRoomState<PallankuzhiGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialPallankuzhiState(ordered, settings),
      };
    });
  };

  return (
    <HostPallankuzhiPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
