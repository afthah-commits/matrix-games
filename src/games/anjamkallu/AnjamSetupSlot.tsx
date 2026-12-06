import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostAnjamPanel } from './components/HostAnjamPanel';
import { createInitialAnjamState } from './engine';
import type { AnjamGameState, AnjamSettings } from './types';

export function AnjamSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: AnjamSettings) => {
    await resetScores();
    await mutateRoomState<AnjamGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialAnjamState(ordered, settings),
      };
    });
  };

  return (
    <HostAnjamPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
