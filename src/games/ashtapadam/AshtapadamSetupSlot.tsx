import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostAshtapadamPanel } from './components/HostAshtapadamPanel';
import { createInitialAshtapadamState } from './engine';
import type { AshtapadamGameState, AshtapadamSettings } from './types';

export function AshtapadamSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: AshtapadamSettings) => {
    await resetScores();
    await mutateRoomState<AshtapadamGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialAshtapadamState(ordered, settings),
      };
    });
  };

  return (
    <HostAshtapadamPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
