import type { Player } from '../../types/room';
import type {
  KappalGameState,
  KappalGridSize,
  KappalSettings,
  PlacedShip,
  PlayerFleet,
  ShipTemplate,
} from './types';

export const FLEET_TEMPLATES: Record<KappalGridSize, ShipTemplate[]> = {
  6: [
    { id: 'kappal', name: 'Kappal', malayalam: 'കപ്പൽ', length: 3 },
    { id: 'uru', name: 'Uru', malayalam: 'ഉരു', length: 2 },
    { id: 'vallam', name: 'Vallam', malayalam: 'വള്ളം', length: 2 },
  ],
  8: [
    { id: 'kappal', name: 'Kappal', malayalam: 'കപ്പൽ', length: 4 },
    { id: 'uru', name: 'Uru', malayalam: 'ഉരു', length: 3 },
    { id: 'pathemari', name: 'Pathemari', malayalam: 'പത്തേമാരി', length: 3 },
    { id: 'vallam', name: 'Vallam', malayalam: 'വള്ളം', length: 2 },
  ],
};

export function computeShipCells(
  r: number,
  c: number,
  length: number,
  horizontal: boolean,
  gridSize: KappalGridSize
): string[] | null {
  const cells: string[] = [];
  for (let i = 0; i < length; i += 1) {
    const rr = horizontal ? r : r + i;
    const cc = horizontal ? c + i : c;
    if (rr < 0 || rr >= gridSize || cc < 0 || cc >= gridSize) return null;
    cells.push(`${rr}:${cc}`);
  }
  return cells;
}

export function canPlaceShip(
  existingShips: PlacedShip[],
  r: number,
  c: number,
  length: number,
  horizontal: boolean,
  gridSize: KappalGridSize
): string[] | null {
  const cells = computeShipCells(r, c, length, horizontal, gridSize);
  if (!cells) return null;
  const occupied = new Set(existingShips.flatMap((s) => s.cells));
  if (cells.some((cell) => occupied.has(cell))) return null;
  return cells;
}

export function generateRandomFleet(gridSize: KappalGridSize): PlacedShip[] {
  const templates = FLEET_TEMPLATES[gridSize];
  const ships: PlacedShip[] = [];

  templates.forEach((tmpl) => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const horizontal = Math.random() < 0.5;
      const r = Math.floor(Math.random() * gridSize);
      const c = Math.floor(Math.random() * gridSize);
      const cells = canPlaceShip(ships, r, c, tmpl.length, horizontal, gridSize);
      if (cells) {
        ships.push({ ...tmpl, cells });
        break;
      }
    }
  });

  return ships;
}

export function createInitialKappalState(
  players: Player[],
  settings?: Partial<KappalSettings>,
  customRotation?: string[]
): KappalGameState {
  const gridSize: KappalGridSize = settings?.gridSize ?? 6;
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  const [p1, p2] = rotationOrder;
  const fleets: Record<string, PlayerFleet> = {
    [p1]: { ships: [], ready: false, shotsReceived: {} },
    [p2]: { ships: [], ready: false, shotsReceived: {} },
  };

  return {
    phase: 'setup',
    settings: { gridSize },
    rotationOrder,
    currentTurn: 0,
    fleets,
    lastShotMessage: null,
    lastShotResult: null,
    winnerId: null,
  };
}

export function isShipSunk(ship: PlacedShip, shotsReceived: Record<string, 'hit' | 'miss'>): boolean {
  return ship.cells.every((cell) => shotsReceived[cell] === 'hit');
}

export function fireKappalShot(
  state: KappalGameState,
  shooterId: string,
  r: number,
  c: number
): KappalGameState | null {
  if (state.phase !== 'battle') return null;
  const [p1, p2] = state.rotationOrder;
  const expectedShooter = state.currentTurn === 0 ? p1 : p2;
  if (shooterId !== expectedShooter) return null;

  const targetId = state.currentTurn === 0 ? p2 : p1;
  const targetFleet = state.fleets[targetId];
  if (!targetFleet) return null;

  const key = `${r}:${c}`;
  if (targetFleet.shotsReceived?.[key]) return null;

  const hitShip = targetFleet.ships.find((s) => s.cells.includes(key));
  const resultType: 'hit' | 'miss' = hitShip ? 'hit' : 'miss';
  const nextShots = { ...(targetFleet.shotsReceived || {}), [key]: resultType };

  const updatedTargetFleet: PlayerFleet = {
    ...targetFleet,
    shotsReceived: nextShots,
  };

  const nextFleets = {
    ...state.fleets,
    [targetId]: updatedTargetFleet,
  };

  const sunkNow = hitShip ? isShipSunk(hitShip, nextShots) : false;
  const allSunk = updatedTargetFleet.ships.every((s) => isShipSunk(s, nextShots));

  const coordLabel = `${String.fromCharCode(65 + c)}${r + 1}`;
  let msg = '';
  if (allSunk) {
    msg = `Direct hit on ${coordLabel}! ${hitShip?.name} sunk — Fleet destroyed!`;
  } else if (sunkNow) {
    msg = `BOOM at ${coordLabel}! Enemy ${hitShip?.name} (${hitShip?.malayalam}) SUNK! Bonus shot!`;
  } else if (resultType === 'hit') {
    msg = `HIT at ${coordLabel}! Bonus shot earned!`;
  } else {
    msg = `Splash at ${coordLabel} — Miss!`;
  }

  return {
    ...state,
    phase: allSunk ? 'finished' : 'battle',
    currentTurn: allSunk || resultType === 'hit' ? state.currentTurn : state.currentTurn === 0 ? 1 : 0,
    fleets: nextFleets,
    lastShotMessage: msg,
    lastShotResult: sunkNow ? 'sunk' : resultType,
    winnerId: allSunk ? shooterId : null,
  };
}

export function pickBattleshipBotShot(
  state: KappalGameState,
  targetId: string
): { r: number; c: number } | null {
  const n = state.settings.gridSize;
  const targetFleet = state.fleets[targetId];
  if (!targetFleet) return null;
  const shots = targetFleet.shotsReceived || {};

  // Hunt adjacent cells of any hit on an unsunk ship
  const activeHits: string[] = [];
  targetFleet.ships.forEach((ship) => {
    if (!isShipSunk(ship, shots)) {
      ship.cells.forEach((cell) => {
        if (shots[cell] === 'hit') activeHits.push(cell);
      });
    }
  });

  for (const hit of activeHits) {
    const [hr, hc] = hit.split(':').map(Number);
    const neighbors = [
      [hr - 1, hc],
      [hr + 1, hc],
      [hr, hc - 1],
      [hr, hc + 1],
    ];
    for (const [nr, nc] of neighbors) {
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && !shots[`${nr}:${nc}`]) {
        return { r: nr, c: nc };
      }
    }
  }

  const unshot: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (!shots[`${r}:${c}`]) unshot.push({ r, c });
    }
  }
  if (unshot.length === 0) return null;
  return unshot[Math.floor(Math.random() * unshot.length)];
}
