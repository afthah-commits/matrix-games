import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostDominoesPanel } from './components/HostDominoesPanel';
import { createDominoRoundState } from './engine';
import type { DominoesGameState, DominoesSettings } from './types';

export function DominoesSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: DominoesSettings) => {
    await resetScores();
    await mutateRoomState<DominoesGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createDominoRoundState(ordered, settings, 1, {}),
      };
    });
  };

  return (
    <HostDominoesPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
