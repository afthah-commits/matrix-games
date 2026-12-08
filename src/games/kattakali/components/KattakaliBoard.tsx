import { motion } from 'framer-motion';
import { useState } from 'react';
import type { KattakaliGameState } from '../types';
import { BOARD_THEMES, type BoardThemeId } from '../../../utils/boardThemes';

interface KattakaliBoardProps {
  gameState: KattakaliGameState;
  isMyTurn: boolean;
  themeId?: BoardThemeId;
  onDrawEdge: (edgeKey: string) => void;
}

export function KattakaliBoard({
  gameState,
  isMyTurn,
  themeId = 'leaf',
  onDrawEdge,
}: KattakaliBoardProps) {
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);

  const n = gameState.settings.gridSize;
  const padding = 28;
  const cellSize = n === 4 ? 76 : n === 6 ? 56 : 44;
  const viewSize = padding * 2 + n * cellSize;
  const dotRadius = n === 8 ? 4.5 : 5.5;
  const strokeWidth = n === 8 ? 6 : 7.5;
  const hitWidth = n === 8 ? 22 : 28;

  const activePlayerId = gameState.activePlayerIds[gameState.currentTurnIndex];
  const activeMeta = gameState.playerMeta[activePlayerId];
  const activeColor = activeMeta?.pen.hex ?? '#1D4E89';

  const horizontalEdges: Array<{ key: string; x1: number; y1: number; x2: number; y2: number }> = [];
  for (let r = 0; r <= n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      horizontalEdges.push({
        key: `h:${r}:${c}`,
        x1: padding + c * cellSize,
        y1: padding + r * cellSize,
        x2: padding + (c + 1) * cellSize,
        y2: padding + r * cellSize,
      });
    }
  }

  const verticalEdges: Array<{ key: string; x1: number; y1: number; x2: number; y2: number }> = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c <= n; c += 1) {
      verticalEdges.push({
        key: `v:${r}:${c}`,
        x1: padding + c * cellSize,
        y1: padding + r * cellSize,
        x2: padding + c * cellSize,
        y2: padding + (r + 1) * cellSize,
      });
    }
  }

  const allEdges = [...horizontalEdges, ...verticalEdges];

  const themeCfg = BOARD_THEMES[themeId];
  const boardContainerClass =
    themeId === 'leaf'
      ? 'notebook-grid border-[#2E6F40]'
      : themeId === 'wood'
        ? 'bg-[#FEF3C7] border-[#78350F]'
        : 'bg-[#0F172A] border-[#22D3EE]';

  return (
    <div
      data-testid="kattakali-board"
      data-board-theme={themeId}
      className={`mx-auto w-full max-w-[288px] rounded-2xl border-2 p-2 shadow-[0_6px_0_#1E2433] sm:max-w-[460px] sm:rounded-3xl sm:p-5 ${boardContainerClass}`}
      style={themeId === 'leaf' ? undefined : { backgroundImage: 'none' }}
    >
      <span className="sr-only">{themeCfg.labelMl}</span>
      <svg
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className="h-auto w-full select-none touch-manipulation"
        role="img"
        aria-label={`Kattakali ${n} by ${n} Dots and Boxes board`}
      >
        {/* Completed Box Fills & Initial Stamps */}
        {Array.from({ length: n }).map((_, r) =>
          Array.from({ length: n }).map((__, c) => {
            const boxKey = `${r}:${c}`;
            const ownerId = gameState.boxes?.[boxKey];
            const ownerMeta = ownerId ? gameState.playerMeta[ownerId] : null;
            const x = padding + c * cellSize;
            const y = padding + r * cellSize;

            return (
              <g key={boxKey}>
                {ownerMeta ? (
                  <>
                    <motion.rect
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                      x={x + 4}
                      y={y + 4}
                      width={cellSize - 8}
                      height={cellSize - 8}
                      rx={8}
                      fill={ownerMeta.pen.tintHex}
                    />
                    <motion.text
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      x={x + cellSize / 2}
                      y={y + cellSize / 2 + (n === 8 ? 6 : 8)}
                      textAnchor="middle"
                      fill={ownerMeta.pen.hex}
                      style={{
                        fontFamily: "'Caveat', cursive",
                        fontWeight: 700,
                        fontSize: n === 8 ? 22 : n === 6 ? 26 : 34,
                      }}
                    >
                      {ownerMeta.initial}
                    </motion.text>
                  </>
                ) : null}
              </g>
            );
          })
        )}

        {/* Dashed guide lines */}
        {allEdges.map((edge) => {
          const claimedBy = gameState.edges?.[edge.key];
          if (claimedBy) return null;
          return (
            <line
              key={`guide-${edge.key}`}
              x1={edge.x1}
              y1={edge.y1}
              x2={edge.x2}
              y2={edge.y2}
              stroke="rgba(29, 78, 137, 0.2)"
              strokeWidth={2.5}
              strokeDasharray="4 4"
              strokeLinecap="round"
              pointerEvents="none"
            />
          );
        })}

        {/* Claimed Ink Strokes + Hover Preview */}
        {allEdges.map((edge) => {
          const claimedBy = gameState.edges?.[edge.key];
          const ownerMeta = claimedBy ? gameState.playerMeta?.[claimedBy] : null;
          const isHovered = !claimedBy && isMyTurn && hoveredEdge === edge.key;
          const isLast = gameState.lastEdgeKey === edge.key;

          return (
            <g key={edge.key}>
              {ownerMeta ? (
                <motion.line
                  initial={{ pathLength: 0.1, opacity: 0.5 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.18 }}
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke={ownerMeta.pen.hex}
                  strokeWidth={isLast ? strokeWidth + 1.5 : strokeWidth}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              ) : isHovered ? (
                <line
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke={activeColor}
                  strokeOpacity={0.55}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              ) : null}

              {/* Generous 2D rectangular touch target between adjacent dots */}
              {!ownerMeta ? (() => {
                const hit = Math.max(hitWidth, n === 8 ? 28 : n === 6 ? 34 : 42);
                const isH = edge.y1 === edge.y2;
                const xMin = Math.min(edge.x1, edge.x2);
                const yMin = Math.min(edge.y1, edge.y2);
                const rx = isH ? xMin : xMin - hit / 2;
                const ry = isH ? yMin - hit / 2 : yMin;
                const rw = isH ? Math.max(12, Math.abs(edge.x2 - edge.x1)) : hit;
                const rh = isH ? hit : Math.max(12, Math.abs(edge.y2 - edge.y1));
                return (
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rh}
                    rx={hit / 2}
                    fill="rgba(0,0,0,0.001)"
                    pointerEvents="all"
                    data-edge-key={edge.key}
                    data-claimed="false"
                    className={isMyTurn ? 'cursor-pointer' : 'cursor-default'}
                    style={{ touchAction: 'manipulation' }}
                    onPointerEnter={() => {
                      if (isMyTurn) setHoveredEdge(edge.key);
                    }}
                    onPointerLeave={() => {
                      if (hoveredEdge === edge.key) setHoveredEdge(null);
                    }}
                    onClick={() => {
                      if (!isMyTurn) return;
                      setHoveredEdge(null);
                      onDrawEdge(edge.key);
                    }}
                  />
                );
              })() : (
                <line
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke="transparent"
                  strokeWidth={2}
                  pointerEvents="none"
                  data-edge-key={edge.key}
                  data-claimed="true"
                />
              )}
            </g>
          );
        })}

        {/* Crisp Ink Dots (non-blocking so taps near dots hit adjacent edge!) */}
        {Array.from({ length: n + 1 }).map((_, r) =>
          Array.from({ length: n + 1 }).map((__, c) => (
            <circle
              key={`dot-${r}:${c}`}
              cx={padding + c * cellSize}
              cy={padding + r * cellSize}
              r={dotRadius}
              fill="#1E2433"
              pointerEvents="none"
            />
          ))
        )}
      </svg>
    </div>
  );
}
