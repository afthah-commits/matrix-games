import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostOthelloPanel } from './components/HostOthelloPanel';
import { createInitialOthelloState } from './engine';
import type { OthelloGameState, OthelloSettings } from './types';

export function OthelloSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: OthelloSettings) => {
    await resetScores();
    await mutateRoomState<OthelloGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialOthelloState(ordered, settings),
      };
    });
  };

  return (
    <HostOthelloPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
