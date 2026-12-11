import React, { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  className?: string;
  maxHeightClass?: string;
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Original',
  afterLabel = 'Studio Result',
  className = '',
  maxHeightClass = 'max-h-[410px]',
}) => {
  const [splitPct, setSplitPct] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(2, Math.min(98, pct)));
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        draggingRef.current = true;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        updateFromClientX(e.clientX);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      className={`relative inline-flex select-none items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-900/5 shadow-sm touch-none cursor-ew-resize dark:border-slate-700 ${className}`}
    >
      {/* After (Right / Base layer) */}
      <img
        src={afterSrc}
        alt={afterLabel}
        draggable={false}
        className={`block w-auto max-w-full ${maxHeightClass} object-contain pointer-events-none`}
      />

      {/* Before (Left Clipped overlay) */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={beforeLabel}
          draggable={false}
          className="h-full w-full object-contain"
        />
      </div>

      {/* Labels */}
      <span className="pointer-events-none absolute top-2 left-2 rounded bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute top-2 right-2 rounded bg-[#0F4C81]/90 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
        {afterLabel}
      </span>

      {/* Divider Line & Knob */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Before and after comparison split"
        aria-valuemin={2}
        aria-valuemax={98}
        aria-valuenow={Math.round(splitPct)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setSplitPct((p) => Math.max(2, p - 4));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setSplitPct((p) => Math.min(98, p + 4));
          }
        }}
        style={{ left: `${splitPct}%` }}
        className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(15,23,42,0.5)] focus:outline-none"
      >
        <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#0F4C81] text-white shadow-md">
          <MoveHorizontal className="h-3.5 w-3.5" />
        </div>
      </div>
    </div>
  );
};
