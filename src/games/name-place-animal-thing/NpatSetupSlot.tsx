import { useRoom } from '../../context/RoomContext';
import { HostNpatPanel } from './components/HostNpatPanel';
import { createInitialNpatState } from './engine';
import type { NpatGameState, NpatSettings } from './types';

export function NpatSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: NpatSettings) => {
    await resetScores();
    await mutateRoomState<NpatGameState>((curr) => {
      const count = Object.keys(curr.players || {}).length;
      if (count < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialNpatState(settings),
      };
    });
  };

  return (
    <HostNpatPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
