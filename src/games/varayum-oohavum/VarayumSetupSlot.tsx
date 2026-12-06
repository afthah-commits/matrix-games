import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostVarayumPanel } from './components/HostVarayumPanel';
import { createInitialVarayumState } from './engine';
import type { VarayumGameState, VarayumSettings } from './types';

export function VarayumSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: VarayumSettings) => {
    await resetScores();
    await mutateRoomState<VarayumGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 3) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialVarayumState(ordered, settings),
      };
    });
  };

  return (
    <HostVarayumPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
