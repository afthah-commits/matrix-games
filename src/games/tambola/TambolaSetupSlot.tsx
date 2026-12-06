import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostTambolaPanel } from './components/HostTambolaPanel';
import { createInitialTambolaState } from './engine';
import type { TambolaGameState, TambolaSettings } from './types';

export function TambolaSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: TambolaSettings) => {
    await resetScores();
    await mutateRoomState<TambolaGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialTambolaState(ordered, settings),
      };
    });
  };

  return (
    <HostTambolaPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
