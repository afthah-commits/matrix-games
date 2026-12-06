import { useRoom } from '../../context/RoomContext';
import { HostQuizPanel } from './components/HostQuizPanel';
import { createInitialQuizState } from './engine';
import type { QuizClashGameState, QuizSettings } from './types';

export function QuizSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: QuizSettings) => {
    await resetScores();
    await mutateRoomState<QuizClashGameState>((curr) => {
      const count = Object.keys(curr.players || {}).length;
      if (count < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialQuizState(settings),
      };
    });
  };

  return (
    <HostQuizPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
