import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostSosPanel } from './components/HostSosPanel';
import { createInitialSosState } from './engine';
import type { SosGameState, SosSettings } from './types';

export function SosSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: SosSettings) => {
    await resetScores();
    await mutateRoomState<SosGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialSosState(ordered, settings),
      };
    });
  };

  return (
    <HostSosPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
