import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostKattakaliPanel } from './components/HostKattakaliPanel';
import { createInitialKattakaliState } from './engine';
import type { KattakaliGameState, KattakaliSettings } from './types';

export function KattakaliSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: KattakaliSettings) => {
    await resetScores();
    await mutateRoomState<KattakaliGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialKattakaliState(ordered, settings),
      };
    });
  };

  return (
    <HostKattakaliPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
