import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostSlidePanel } from './components/HostSlidePanel';
import { createInitialSlidePuzzleState } from './engine';
import type { SlidePuzzleGameState, SlidePuzzleSettings } from './types';

export function SlidePuzzleSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: SlidePuzzleSettings) => {
    await resetScores();
    await mutateRoomState<SlidePuzzleGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialSlidePuzzleState(ordered, settings),
      };
    });
  };

  return (
    <HostSlidePanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
