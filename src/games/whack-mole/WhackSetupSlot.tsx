import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostWhackPanel } from './components/HostWhackPanel';
import { createInitialWhackState } from './engine';
import type { WhackGameState, WhackSettings } from './types';

export function WhackSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: WhackSettings) => {
    await resetScores();
    await mutateRoomState<WhackGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialWhackState(ordered, settings),
      };
    });
  };

  return (
    <HostWhackPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
