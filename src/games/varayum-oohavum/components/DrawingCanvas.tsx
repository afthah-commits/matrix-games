import { Eraser, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { DrawingStroke, StrokePoint } from '../types';

const INK_SWATCHES = [
  { label: 'Black Ink', hex: '#1E2433' },
  { label: 'Ink Blue', hex: '#1D4E89' },
  { label: 'Laterite Red', hex: '#D95D39' },
  { label: 'Banana Green', hex: '#2E6F40' },
  { label: 'Turmeric Yellow', hex: '#E5A93B' },
  { label: 'Eraser', hex: '#FFFFFF' },
];

const BRUSH_SIZES = [4, 8, 14];

interface DrawingCanvasProps {
  strokes: DrawingStroke[];
  canDraw: boolean;
  onAddStroke: (stroke: DrawingStroke) => void;
  onClearCanvas: () => void;
}

export function DrawingCanvas({
  strokes,
  canDraw,
  onAddStroke,
  onClearCanvas,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState('#1E2433');
  const [brushWidth, setBrushWidth] = useState(6);
  const [activePoints, setActivePoints] = useState<StrokePoint[] | null>(null);
  const drawingRef = useRef(false);

  // Redraw whenever synced strokes or live activePoints change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, rect.width, rect.height);

    const drawStroke = (s: DrawingStroke) => {
      const pts = s.points ?? [];
      if (pts.length === 0) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();

      if (pts.length === 1) {
        const pt = pts[0];
        ctx.arc(pt.x * rect.width, pt.y * rect.height, s.width / 2, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        return;
      }

      pts.forEach((pt, idx) => {
        const px = pt.x * rect.width;
        const py = pt.y * rect.height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    };

    strokes.forEach(drawStroke);
    if (activePoints && activePoints.length > 0) {
      drawStroke({ color, width: color === '#FFFFFF' ? brushWidth * 2 : brushWidth, points: activePoints });
    }
  }, [activePoints, brushWidth, color, strokes]);

  const toNormPoint = (e: ReactPointerEvent<HTMLCanvasElement>): StrokePoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormPoint(e);
    if (!pt) return;
    drawingRef.current = true;
    setActivePoints([pt]);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || !drawingRef.current) return;
    const pt = toNormPoint(e);
    if (!pt) return;
    setActivePoints((prev) => (prev ? [...prev, pt] : [pt]));
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (activePoints && activePoints.length > 0) {
      onAddStroke({
        color,
        width: color === '#FFFFFF' ? brushWidth * 2 : brushWidth,
        points: activePoints,
      });
    }
    setActivePoints(null);
  };

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-2xl border-2 border-[#1E2433] bg-white shadow-[0_5px_0_#1E2433] sm:rounded-3xl">
        <canvas
          ref={canvasRef}
          data-testid="varayum-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{ touchAction: 'none', userSelect: 'none', overscrollBehavior: 'none' }}
          className={`aspect-[16/10] w-full touch-none select-none sm:aspect-[4/3] ${
            canDraw ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />
      </div>

      {canDraw ? (
        <div
          data-testid="varayum-toolbar"
          className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-2 sm:p-2.5"
        >
          <div className="flex flex-wrap items-center gap-1">
            {INK_SWATCHES.map((swatch) => {
              const isEraser = swatch.hex === '#FFFFFF';
              const active = color === swatch.hex;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  onClick={() => setColor(swatch.hex)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 transition sm:h-10 sm:w-10 sm:rounded-xl ${
                    active
                      ? 'border-[#1E2433] ring-2 ring-[#1E2433]/25 scale-105'
                      : 'border-[#1E2433]/20'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                >
                  {isEraser ? <Eraser className="h-3.5 w-3.5 text-[#1E2433] sm:h-4 sm:w-4" /> : null}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {BRUSH_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                aria-label={`Brush size ${sz}`}
                onClick={() => setBrushWidth(sz)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 sm:h-10 sm:w-10 sm:rounded-xl ${
                  brushWidth === sz
                    ? 'border-[#1E2433] bg-[#E8F3EB]'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0]'
                }`}
              >
                <span
                  className="rounded-full bg-[#1E2433]"
                  style={{ width: sz + 4, height: sz + 4 }}
                />
              </button>
            ))}

            <button
              type="button"
              onClick={onClearCanvas}
              className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#D95D39]/35 bg-[#FCECE7] px-2.5 text-[11px] font-bold text-[#D95D39] sm:h-10 sm:rounded-xl sm:px-3 sm:text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
