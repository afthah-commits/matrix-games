import { useRoom } from '../../context/RoomContext';
import { HostVadamvaliPanel } from './components/HostVadamvaliPanel';
import { createInitialVadamvaliState } from './engine';
import type { VadamvaliGameState, VadamvaliSettings } from './types';

export function VadamvaliSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: VadamvaliSettings) => {
    await resetScores();
    await mutateRoomState<VadamvaliGameState>((curr) => {
      const ordered = Object.values(curr.players || {}).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialVadamvaliState(ordered, settings),
      };
    });
  };

  return (
    <HostVadamvaliPanel
      key={playersList.map((p) => p.id).join(',')}
      playersList={playersList}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
