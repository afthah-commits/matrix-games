import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostPenaltyPanel } from './components/HostPenaltyPanel';
import { createInitialPenaltyState } from './engine';
import type { PenaltyGameState, PenaltySettings } from './types';

export function PenaltySetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: PenaltySettings) => {
    await resetScores();
    await mutateRoomState<PenaltyGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialPenaltyState(ordered, settings),
      };
    });
  };

  return (
    <HostPenaltyPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
