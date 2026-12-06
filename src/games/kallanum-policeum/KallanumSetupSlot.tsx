import { useRoom } from '../../context/RoomContext';
import { HostRulesPanel } from './components/HostRulesPanel';
import { createInitialGameState } from './engine';
import type { KallanGameState, KallanSettings } from './types';

export function KallanumSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: KallanSettings) => {
    await resetScores();
    await mutateRoomState<KallanGameState>((curr) => {
      const count = Object.keys(curr.players || {}).length;
      if (count < 3) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialGameState(count, settings),
      };
    });
  };

  return (
    <HostRulesPanel
      key={playersList.length}
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
