import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostTanksPanel } from './components/HostTanksPanel';
import { createInitialTanksState } from './engine';
import type { PocketTanksGameState, TanksSettings } from './types';

export function TanksSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: TanksSettings) => {
    await resetScores();
    await mutateRoomState<PocketTanksGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialTanksState(ordered, settings),
      };
    });
  };

  return (
    <HostTanksPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
