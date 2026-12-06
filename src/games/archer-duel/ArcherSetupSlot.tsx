import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostArcherPanel } from './components/HostArcherPanel';
import { createInitialArcherState } from './engine';
import type { ArcherGameState, ArcherSettings } from './types';

export function ArcherSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: ArcherSettings) => {
    await resetScores();
    await mutateRoomState<ArcherGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialArcherState(ordered, settings),
      };
    });
  };

  return (
    <HostArcherPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
