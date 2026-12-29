import React from 'react';

interface RulersProps {
  panX: number;
  panY: number;
  zoom: number;
  width: number;
  height: number;
  onCreateGuide: (axis: 'x' | 'y', position: number) => void;
}

function chooseStep(zoom: number): number {
  const target = 80 / zoom;
  const steps = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
  return steps.find((s) => s >= target) || 5000;
}

export const Rulers: React.FC<RulersProps> = ({ panX, panY, zoom, width, height, onCreateGuide }) => {
  const step = chooseStep(zoom);
  const startX = Math.floor((-panX / zoom) / step) * step;
  const endX = Math.ceil(((width - panX) / zoom) / step) * step;
  const xTicks: number[] = [];
  for (let v = startX; v <= endX; v += step) xTicks.push(v);

  const startY = Math.floor((-panY / zoom) / step) * step;
  const endY = Math.ceil(((height - panY) / zoom) / step) * step;
  const yTicks: number[] = [];
  for (let v = startY; v <= endY; v += step) yTicks.push(v);

  return (
    <>
      {/* Top ruler */}
      <div
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const canvasY = (e.clientY - rect.top - panY) / zoom;
          onCreateGuide('y', Math.round(canvasY));
        }}
        title="Click to add horizontal guide"
        className="fixed left-0 right-0 top-0 z-20 h-[20px] cursor-row-resize overflow-hidden border-b border-[var(--fig-border)] bg-[var(--fig-ruler-bg)]"
      >
        {xTicks.map((val) => {
          const sx = val * zoom + panX;
          if (sx < -40 || sx > width + 40) return null;
          return (
            <div key={val} className="absolute top-0 h-full" style={{ left: sx }}>
              <div className="h-2 w-px bg-[var(--fig-border-strong)]" />
              <span className="absolute left-1 top-[2px] font-mono text-[9px] text-[var(--fig-ruler-text)] tabular-nums">
                {val}
              </span>
            </div>
          );
        })}
      </div>

      {/* Left ruler */}
      <div
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const canvasX = (e.clientX - rect.left - panX) / zoom;
          onCreateGuide('x', Math.round(canvasX));
        }}
        title="Click to add vertical guide"
        className="fixed bottom-0 left-0 top-[20px] z-20 w-[20px] cursor-col-resize overflow-hidden border-r border-[var(--fig-border)] bg-[var(--fig-ruler-bg)]"
      >
        {yTicks.map((val) => {
          const sy = val * zoom + panY - 20;
          if (sy < -40 || sy > height + 40) return null;
          return (
            <div key={val} className="absolute left-0 w-full" style={{ top: sy }}>
              <div className="h-px w-2 bg-[var(--fig-border-strong)]" />
              <span
                className="absolute left-[2px] top-1 font-mono text-[9px] text-[var(--fig-ruler-text)] tabular-nums origin-top-left -rotate-90 translate-y-6"
              >
                {val}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
};
