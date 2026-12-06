import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostQuickMathPanel } from './components/HostQuickMathPanel';
import { createInitialQuickMathState } from './engine';
import type { QuickMathGameState, QuickMathSettings } from './types';

export function QuickMathSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: QuickMathSettings) => {
    await resetScores();
    await mutateRoomState<QuickMathGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialQuickMathState(ordered, settings),
      };
    });
  };

  return (
    <HostQuickMathPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
