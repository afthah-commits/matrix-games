import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostPatternEchoPanel } from './components/HostPatternEchoPanel';
import { createInitialPatternEchoState } from './engine';
import type { PatternEchoGameState, PatternEchoSettings } from './types';

export function PatternEchoSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: PatternEchoSettings) => {
    await resetScores();
    await mutateRoomState<PatternEchoGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialPatternEchoState(ordered, settings),
      };
    });
  };

  return (
    <HostPatternEchoPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
