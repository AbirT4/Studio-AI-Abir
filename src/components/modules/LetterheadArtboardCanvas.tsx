import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LetterheadData,
  LetterheadLayer,
} from '../../types/studio';
import {
  getFontCssStack,
  PAPER_DIMENSIONS_MM,
  resolveLayerText,
} from '../../utils/letterheadPresets';
import { LetterheadLayerContent } from '../print/PrintableTemplates';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragSession {
  mode: 'move' | 'resize';
  handle?: ResizeHandle;
  layerId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
}

type SnapKind = 'margin' | 'center' | 'element' | 'grid';

interface SnapGuideLine {
  pos: number;
  kind: SnapKind;
  label: string;
}

interface SnapGuides {
  x?: SnapGuideLine;
  y?: SnapGuideLine;
}

interface SnapCandidate {
  pos: number;
  kind: SnapKind;
  label: string;
}

interface LetterheadArtboardCanvasProps {
  data: LetterheadData;
  layers: LetterheadLayer[];
  logoUrl?: string | null;
  selectedLayerId: string | null;
  zoom: number;
  showGrid: boolean;
  gridSizeMm: number;
  showMargins: boolean;
  snapEnabled: boolean;
  onSelectLayer: (id: string | null) => void;
  onPreviewUpdateLayer: (id: string, patch: Partial<LetterheadLayer>) => void;
  onCommitLayersChange: (nextLayers: LetterheadLayer[]) => void;
  onUpdateLayerText: (layer: LetterheadLayer, newText: string) => void;
}

const BASE_PX_PER_MM = 3.2;

const MULTILINE_DATA_KEYS = new Set(['body', 'recipient', 'contactCombined', 'custom']);

function roundMm(val: number): number {
  return Math.round(val * 10) / 10;
}

function findBestSnap(
  anchors: Array<{ offset: number; rawPos: number }>,
  candidates: SnapCandidate[],
  threshold: number
): { snappedOrigin: number; guide: SnapGuideLine } | null {
  let bestDist = threshold + 0.0001;
  let bestResult: { snappedOrigin: number; guide: SnapGuideLine } | null = null;

  for (const anchor of anchors) {
    for (const c of candidates) {
      const dist = Math.abs(anchor.rawPos - c.pos);
      if (dist < bestDist) {
        bestDist = dist;
        bestResult = {
          snappedOrigin: c.pos - anchor.offset,
          guide: { pos: c.pos, kind: c.kind, label: c.label },
        };
      }
    }
  }
  return bestResult;
}

export const LetterheadArtboardCanvas: React.FC<LetterheadArtboardCanvasProps> = ({
  data,
  layers,
  logoUrl,
  selectedLayerId,
  zoom,
  showGrid,
  gridSizeMm,
  showMargins,
  snapEnabled,
  onSelectLayer,
  onPreviewUpdateLayer,
  onCommitLayersChange,
  onUpdateLayerText,
}) => {
  const dim = PAPER_DIMENSIONS_MM[data.paperSize === 'A5' ? 'A5' : 'A4'];
  const pxPerMm = BASE_PX_PER_MM * zoom;
  const pageWidthPx = dim.widthMm * pxPerMm;
  const pageHeightPx = dim.heightMm * pxPerMm;
  const marginMm = data.paperSize === 'A5' ? 10 : 14;

  const accent = /^#[0-9a-fA-F]{3,8}$/.test(data.accentColor || '')
    ? data.accentColor
    : '#0F4C81';

  const dragRef = useRef<DragSession | null>(null);
  const latestLayersRef = useRef<LetterheadLayer[]>(layers);
  latestLayersRef.current = layers;
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const cancelEditRef = useRef(false);

  const [snapGuides, setSnapGuides] = useState<SnapGuides>({});
  const [liveHud, setLiveHud] = useState<string | null>(null);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) || null,
    [layers, selectedLayerId]
  );

  useEffect(() => {
    if (editingLayerId && editingLayerId !== selectedLayerId) {
      setEditingLayerId(null);
    }
  }, [editingLayerId, selectedLayerId]);

  useEffect(() => {
    if (!editingLayerId) return;
    const raf = requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.select();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [editingLayerId]);

  const enterInlineEdit = (layer: LetterheadLayer) => {
    if (layer.kind !== 'text' || layer.locked) return;
    dragRef.current = null;
    cancelEditRef.current = false;
    onSelectLayer(layer.id);
    setEditingLayerId(layer.id);
    setEditingValue(resolveLayerText(layer, data));
  };

  const commitInlineEdit = (layer: LetterheadLayer) => {
    if (cancelEditRef.current) {
      cancelEditRef.current = false;
      setEditingLayerId(null);
      return;
    }
    onUpdateLayerText(layer, editingValue);
    setEditingLayerId(null);
  };

  // Ruler tick arrays (every 5mm, labeled every 20mm)
  const xTicks = useMemo(() => {
    const arr: number[] = [];
    for (let mm = 0; mm <= dim.widthMm; mm += 5) arr.push(mm);
    return arr;
  }, [dim.widthMm]);

  const yTicks = useMemo(() => {
    const arr: number[] = [];
    for (let mm = 0; mm <= dim.heightMm; mm += 5) arr.push(mm);
    return arr;
  }, [dim.heightMm]);

  useEffect(() => {
    const handlePointerMove = (ev: PointerEvent) => {
      const sess = dragRef.current;
      if (!sess) return;

      const dxMm = (ev.clientX - sess.startClientX) / pxPerMm;
      const dyMm = (ev.clientY - sess.startClientY) / pxPerMm;
      const otherLayers = latestLayersRef.current.filter(
        (l) => l.id !== sess.layerId && l.visible
      );
      const stepGrid = gridSizeMm > 0 ? gridSizeMm : 5;
      const threshold = 1.6;

      const xCandidates: SnapCandidate[] = [
        { pos: marginMm, kind: 'margin', label: 'Left Margin' },
        { pos: dim.widthMm / 2, kind: 'center', label: 'Page Center' },
        { pos: dim.widthMm - marginMm, kind: 'margin', label: 'Right Margin' },
        { pos: 0, kind: 'margin', label: 'Page Edge' },
        { pos: dim.widthMm, kind: 'margin', label: 'Page Edge' },
        ...otherLayers.flatMap((l): SnapCandidate[] => [
          { pos: l.xMm, kind: 'element', label: `${l.name} Left` },
          { pos: l.xMm + l.wMm / 2, kind: 'element', label: `${l.name} Center` },
          { pos: l.xMm + l.wMm, kind: 'element', label: `${l.name} Right` },
        ]),
      ];

      const yCandidates: SnapCandidate[] = [
        { pos: marginMm, kind: 'margin', label: 'Top Margin' },
        { pos: dim.heightMm / 2, kind: 'center', label: 'Page Middle' },
        { pos: dim.heightMm - marginMm, kind: 'margin', label: 'Bottom Margin' },
        { pos: 0, kind: 'margin', label: 'Page Edge' },
        { pos: dim.heightMm, kind: 'margin', label: 'Page Edge' },
        ...otherLayers.flatMap((l): SnapCandidate[] => [
          { pos: l.yMm, kind: 'element', label: `${l.name} Top` },
          { pos: l.yMm + l.hMm / 2, kind: 'element', label: `${l.name} Middle` },
          { pos: l.yMm + l.hMm, kind: 'element', label: `${l.name} Bottom` },
        ]),
      ];

      if (sess.mode === 'move') {
        let nextX = sess.origX + dxMm;
        let nextY = sess.origY + dyMm;
        const guides: SnapGuides = {};

        if (snapEnabled) {
          const xMatch = findBestSnap(
            [
              { offset: 0, rawPos: nextX },
              { offset: sess.origW / 2, rawPos: nextX + sess.origW / 2 },
              { offset: sess.origW, rawPos: nextX + sess.origW },
            ],
            xCandidates,
            threshold
          );

          if (xMatch) {
            nextX = xMatch.snappedOrigin;
            guides.x = xMatch.guide;
          } else {
            const gridX = Math.round(nextX / stepGrid) * stepGrid;
            nextX = gridX;
            guides.x = { pos: gridX, kind: 'grid', label: `Grid ${stepGrid}mm` };
          }

          const yMatch = findBestSnap(
            [
              { offset: 0, rawPos: nextY },
              { offset: sess.origH / 2, rawPos: nextY + sess.origH / 2 },
              { offset: sess.origH, rawPos: nextY + sess.origH },
            ],
            yCandidates,
            threshold
          );

          if (yMatch) {
            nextY = yMatch.snappedOrigin;
            guides.y = yMatch.guide;
          } else {
            const gridY = Math.round(nextY / stepGrid) * stepGrid;
            nextY = gridY;
            guides.y = { pos: gridY, kind: 'grid', label: `Grid ${stepGrid}mm` };
          }
        }

        nextX = roundMm(nextX);
        nextY = roundMm(nextY);
        setSnapGuides(guides);

        const snapTags = [
          guides.x && guides.x.kind !== 'grid' ? guides.x.label : null,
          guides.y && guides.y.kind !== 'grid' ? guides.y.label : null,
        ].filter(Boolean);
        setLiveHud(
          `X: ${nextX}mm  Y: ${nextY}mm${
            snapTags.length > 0
              ? ` · Snap: ${snapTags.join(' + ')}`
              : snapEnabled
              ? ` · Grid ${stepGrid}mm`
              : ''
          }`
        );
        onPreviewUpdateLayer(sess.layerId, { xMm: nextX, yMm: nextY });
      } else if (sess.mode === 'resize' && sess.handle) {
        let nextX = sess.origX;
        let nextY = sess.origY;
        let nextW = sess.origW;
        let nextH = sess.origH;
        const h = sess.handle;
        const minW = 4;
        const minH = 1;
        const guides: SnapGuides = {};

        if (h.includes('e')) {
          let rightEdge = Math.max(sess.origX + minW, sess.origX + sess.origW + dxMm);
          if (snapEnabled) {
            const match = findBestSnap(
              [{ offset: 0, rawPos: rightEdge }],
              xCandidates,
              threshold
            );
            if (match && match.snappedOrigin >= sess.origX + minW) {
              rightEdge = match.snappedOrigin;
              guides.x = match.guide;
            } else {
              rightEdge = Math.max(
                sess.origX + minW,
                Math.round(rightEdge / stepGrid) * stepGrid
              );
              guides.x = { pos: rightEdge, kind: 'grid', label: `Grid ${stepGrid}mm` };
            }
          }
          nextW = Math.max(minW, rightEdge - sess.origX);
        }

        if (h.includes('w')) {
          const maxLeft = sess.origX + sess.origW - minW;
          let leftEdge = Math.min(maxLeft, sess.origX + dxMm);
          if (snapEnabled) {
            const match = findBestSnap(
              [{ offset: 0, rawPos: leftEdge }],
              xCandidates,
              threshold
            );
            if (match && match.snappedOrigin <= maxLeft) {
              leftEdge = match.snappedOrigin;
              guides.x = match.guide;
            } else {
              leftEdge = Math.min(
                maxLeft,
                Math.round(leftEdge / stepGrid) * stepGrid
              );
              guides.x = { pos: leftEdge, kind: 'grid', label: `Grid ${stepGrid}mm` };
            }
          }
          nextX = leftEdge;
          nextW = Math.max(minW, sess.origX + sess.origW - leftEdge);
        }

        if (h.includes('s')) {
          let bottomEdge = Math.max(sess.origY + minH, sess.origY + sess.origH + dyMm);
          if (snapEnabled) {
            const match = findBestSnap(
              [{ offset: 0, rawPos: bottomEdge }],
              yCandidates,
              threshold
            );
            if (match && match.snappedOrigin >= sess.origY + minH) {
              bottomEdge = match.snappedOrigin;
              guides.y = match.guide;
            } else {
              bottomEdge = Math.max(
                sess.origY + minH,
                Math.round(bottomEdge / stepGrid) * stepGrid
              );
              guides.y = { pos: bottomEdge, kind: 'grid', label: `Grid ${stepGrid}mm` };
            }
          }
          nextH = Math.max(minH, bottomEdge - sess.origY);
        }

        if (h.includes('n')) {
          const maxTop = sess.origY + sess.origH - minH;
          let topEdge = Math.min(maxTop, sess.origY + dyMm);
          if (snapEnabled) {
            const match = findBestSnap(
              [{ offset: 0, rawPos: topEdge }],
              yCandidates,
              threshold
            );
            if (match && match.snappedOrigin <= maxTop) {
              topEdge = match.snappedOrigin;
              guides.y = match.guide;
            } else {
              topEdge = Math.min(
                maxTop,
                Math.round(topEdge / stepGrid) * stepGrid
              );
              guides.y = { pos: topEdge, kind: 'grid', label: `Grid ${stepGrid}mm` };
            }
          }
          nextY = topEdge;
          nextH = Math.max(minH, sess.origY + sess.origH - topEdge);
        }

        nextX = roundMm(nextX);
        nextY = roundMm(nextY);
        nextW = roundMm(nextW);
        nextH = roundMm(nextH);
        setSnapGuides(guides);
        const snapTags = [
          guides.x && guides.x.kind !== 'grid' ? guides.x.label : null,
          guides.y && guides.y.kind !== 'grid' ? guides.y.label : null,
        ].filter(Boolean);
        setLiveHud(
          `W: ${nextW}mm  H: ${nextH}mm${
            snapTags.length > 0 ? ` · Snap: ${snapTags.join(' + ')}` : ''
          }`
        );
        onPreviewUpdateLayer(sess.layerId, {
          xMm: nextX,
          yMm: nextY,
          wMm: nextW,
          hMm: nextH,
        });
      }
    };

    const handlePointerUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setSnapGuides({});
      setLiveHud(null);
      onCommitLayersChange(latestLayersRef.current);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [
    dim.heightMm,
    dim.widthMm,
    gridSizeMm,
    marginMm,
    onCommitLayersChange,
    onPreviewUpdateLayer,
    pxPerMm,
    snapEnabled,
  ]);

  const startMove = (e: React.PointerEvent, layer: LetterheadLayer) => {
    if (editingLayerId === layer.id) {
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    onSelectLayer(layer.id);
    if (layer.locked) return;
    dragRef.current = {
      mode: 'move',
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.xMm,
      origY: layer.yMm,
      origW: layer.wMm,
      origH: layer.hMm,
    };
  };

  const startResize = (
    e: React.PointerEvent,
    layer: LetterheadLayer,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    if (layer.locked) return;
    dragRef.current = {
      mode: 'resize',
      handle,
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.xMm,
      origY: layer.yMm,
      origW: layer.wMm,
      origH: layer.hMm,
    };
  };

  const handlePositions: Array<{ id: ResizeHandle; style: React.CSSProperties; cursor: string }> = [
    { id: 'nw', style: { top: -4, left: -4 }, cursor: 'nwse-resize' },
    { id: 'n', style: { top: -4, left: '50%', marginLeft: -4 }, cursor: 'ns-resize' },
    { id: 'ne', style: { top: -4, right: -4 }, cursor: 'nesw-resize' },
    { id: 'e', style: { top: '50%', right: -4, marginTop: -4 }, cursor: 'ew-resize' },
    { id: 'se', style: { bottom: -4, right: -4 }, cursor: 'nwse-resize' },
    { id: 's', style: { bottom: -4, left: '50%', marginLeft: -4 }, cursor: 'ns-resize' },
    { id: 'sw', style: { bottom: -4, left: -4 }, cursor: 'nesw-resize' },
    { id: 'w', style: { top: '50%', left: -4, marginTop: -4 }, cursor: 'ew-resize' },
  ];

  return (
    <div
      className="relative flex flex-col items-center justify-start overflow-auto rounded-xl border border-slate-300 bg-slate-800/95 p-4 sm:p-6 select-none dark:border-slate-700"
      style={{ minHeight: '640px', maxHeight: 'calc(100vh - 170px)' }}
      onPointerDown={() => onSelectLayer(null)}
    >
      {/* Live Coordinate HUD */}
      {liveHud && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-slate-950/95 px-3 py-1.5 font-mono text-[11px] font-medium text-amber-300 shadow-lg border border-slate-700">
          {liveHud}
        </div>
      )}

      {/* Ruler + Artboard Container */}
      <div className="relative" style={{ paddingTop: 22, paddingLeft: 22 }}>
        {/* Top Horizontal Ruler (mm) */}
        <div
          className="absolute top-0 left-[22px] h-[22px] overflow-hidden border-b border-slate-600 bg-slate-900 text-[9px] font-mono text-slate-400"
          style={{ width: pageWidthPx }}
        >
          {xTicks.map((mm) => {
            const major = mm % 20 === 0;
            return (
              <div
                key={mm}
                style={{ left: mm * pxPerMm }}
                className="absolute bottom-0 flex flex-col items-start"
              >
                {major && (
                  <span className="pl-0.5 leading-none text-[8.5px] text-slate-300">
                    {mm}
                  </span>
                )}
                <div
                  className={`w-px ${
                    major ? 'h-2.5 bg-slate-300' : 'h-1.5 bg-slate-600'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Left Vertical Ruler (mm) */}
        <div
          className="absolute top-[22px] left-0 w-[22px] overflow-hidden border-r border-slate-600 bg-slate-900 text-[8.5px] font-mono text-slate-400"
          style={{ height: pageHeightPx }}
        >
          {yTicks.map((mm) => {
            const major = mm % 20 === 0;
            return (
              <div
                key={mm}
                style={{ top: mm * pxPerMm }}
                className="absolute right-0 flex items-center"
              >
                {major && mm > 0 && (
                  <span className="pr-1 leading-none text-[8px] text-slate-300">
                    {mm}
                  </span>
                )}
                <div
                  className={`h-px ${
                    major ? 'w-2.5 bg-slate-300' : 'w-1.5 bg-slate-600'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Corner Ruler Square */}
        <div className="absolute top-0 left-0 flex h-[22px] w-[22px] items-center justify-center border-r border-b border-slate-600 bg-slate-900 font-mono text-[8px] text-slate-400">
          mm
        </div>

        {/* Physical Paper Artboard (Scaled cleanly via CSS zoom factor while using exact mm inside) */}
        <div
          className="relative bg-white shadow-2xl"
          style={{
            width: pageWidthPx,
            height: pageHeightPx,
          }}
        >
          {/* Inner 1:1 mm Coordinate Plane scaled uniformly by pxPerMm / 3.7795275 */}
          <div
            style={{
              position: 'relative',
              width: `${dim.widthMm}mm`,
              height: `${dim.heightMm}mm`,
              transform: `scale(${pageWidthPx / (dim.widthMm * 3.7795275591)})`,
              transformOrigin: 'top left',
              overflow: 'hidden',
              backgroundColor: '#ffffff',
            }}
          >
            {/* Optional Drafting Grid (Non-Printing) */}
            {showGrid && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: `linear-gradient(to right, rgba(148,163,184,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.2) 1px, transparent 1px), linear-gradient(to right, rgba(100,116,139,0.26) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.26) 1px, transparent 1px)`,
                  backgroundSize: `${gridSizeMm}mm ${gridSizeMm}mm, ${gridSizeMm}mm ${gridSizeMm}mm, ${gridSizeMm * 4}mm ${gridSizeMm * 4}mm, ${gridSizeMm * 4}mm ${gridSizeMm * 4}mm`,
                }}
              />
            )}

            {/* Optional Cyan Margin Guides (Non-Printing) */}
            {showMargins && (
              <div
                className="pointer-events-none absolute border border-dashed border-cyan-500/50"
                style={{
                  left: `${marginMm}mm`,
                  top: `${marginMm}mm`,
                  right: `${marginMm}mm`,
                  bottom: `${marginMm}mm`,
                }}
              />
            )}

            {/* Render Layers */}
            {layers.map((layer) => {
              if (!layer.visible) return null;
              const isWatermarkOff =
                layer.dataKey === 'watermark' && !data.showWatermark;
              const isRuledOff =
                layer.kind === 'ruled_lines' && !data.showRuledLines;
              const isSelected = layer.id === selectedLayerId;
              const isEditingThis = editingLayerId === layer.id && layer.kind === 'text';
              const textColor = layer.useAccentColor
                ? accent
                : layer.color || '#0f172a';

              return (
                <div
                  key={layer.id}
                  onPointerDown={(e) => startMove(e, layer)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    enterInlineEdit(layer);
                  }}
                  style={{
                    position: 'absolute',
                    left: `${layer.xMm}mm`,
                    top: `${layer.yMm}mm`,
                    width: `${layer.wMm}mm`,
                    height: `${layer.hMm}mm`,
                    opacity: isEditingThis
                      ? 1
                      : isWatermarkOff || isRuledOff
                      ? 0.14
                      : layer.opacity ?? 1,
                    transform: layer.rotation
                      ? `rotate(${layer.rotation}deg)`
                      : undefined,
                    transformOrigin: 'center center',
                    cursor: isEditingThis
                      ? 'text'
                      : layer.locked
                      ? 'not-allowed'
                      : 'move',
                    outline: isSelected ? 'none' : '1px solid transparent',
                    boxSizing: 'border-box',
                    zIndex: isEditingThis ? 50 : undefined,
                  }}
                  className="group hover:outline-sky-400/50"
                >
                  {isEditingThis ? (
                    <textarea
                      ref={textareaRef}
                      value={editingValue}
                      onChange={(e) => setEditingValue(e.target.value)}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      onBlur={() => commitInlineEdit(layer)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          cancelEditRef.current = true;
                          setEditingLayerId(null);
                          return;
                        }
                        const isMultiline = MULTILINE_DATA_KEYS.has(layer.dataKey);
                        if (
                          e.key === 'Enter' &&
                          ((!isMultiline && !e.shiftKey) || e.metaKey || e.ctrlKey)
                        ) {
                          e.preventDefault();
                          commitInlineEdit(layer);
                        }
                      }}
                      className="select-text"
                      style={{
                        width: '100%',
                        height: '100%',
                        fontFamily: getFontCssStack(layer.fontFamily),
                        fontSize: `${layer.fontSizePt || 10.5}pt`,
                        fontWeight: layer.fontWeight || 400,
                        textAlign: layer.textAlign || 'left',
                        lineHeight: layer.lineHeight || 1.4,
                        letterSpacing: layer.letterSpacingEm
                          ? `${layer.letterSpacingEm}em`
                          : 'normal',
                        textTransform: layer.uppercase ? 'uppercase' : 'none',
                        color: textColor,
                        backgroundColor: 'rgba(255, 255, 255, 0.96)',
                        border: 'none',
                        outline: '1.5px solid #0284c7',
                        borderRadius: '1px',
                        padding: '0',
                        margin: '0',
                        resize: 'none',
                        overflow: 'auto',
                        boxSizing: 'border-box',
                        userSelect: 'text',
                      }}
                    />
                  ) : (
                    <LetterheadLayerContent
                      layer={layer}
                      data={data}
                      accent={accent}
                      logoUrl={logoUrl}
                    />
                  )}
                </div>
              );
            })}

            {/* Smart Alignment & Snap-to-Grid Guides */}
            {snapGuides.x && (
              <div
                className={`pointer-events-none absolute inset-y-0 border-l ${
                  snapGuides.x.kind === 'margin'
                    ? 'border-cyan-500'
                    : snapGuides.x.kind === 'center'
                    ? 'border-amber-500'
                    : snapGuides.x.kind === 'grid'
                    ? 'border-sky-400/50 border-dashed'
                    : 'border-fuchsia-500'
                }`}
                style={{ left: `${snapGuides.x.pos}mm`, zIndex: 40 }}
              />
            )}
            {snapGuides.y && (
              <div
                className={`pointer-events-none absolute inset-x-0 border-t ${
                  snapGuides.y.kind === 'margin'
                    ? 'border-cyan-500'
                    : snapGuides.y.kind === 'center'
                    ? 'border-amber-500'
                    : snapGuides.y.kind === 'grid'
                    ? 'border-sky-400/50 border-dashed'
                    : 'border-fuchsia-500'
                }`}
                style={{ top: `${snapGuides.y.pos}mm`, zIndex: 40 }}
              />
            )}
          </div>

          {/* Selection Overlay & 8 Crisp Resize Handles in Screen Pixels */}
          {selectedLayer && selectedLayer.visible && (
            <div
              onPointerDown={(e) => startMove(e, selectedLayer)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                enterInlineEdit(selectedLayer);
              }}
              style={{
                position: 'absolute',
                left: selectedLayer.xMm * pxPerMm,
                top: selectedLayer.yMm * pxPerMm,
                width: Math.max(12, selectedLayer.wMm * pxPerMm),
                height: Math.max(8, selectedLayer.hMm * pxPerMm),
                border:
                  editingLayerId === selectedLayer.id
                    ? '1.5px solid #059669'
                    : selectedLayer.locked
                    ? '1.5px dashed #f59e0b'
                    : '1.5px solid #0284c7',
                boxSizing: 'border-box',
                cursor:
                  editingLayerId === selectedLayer.id
                    ? 'text'
                    : selectedLayer.locked
                    ? 'not-allowed'
                    : 'move',
                pointerEvents: editingLayerId === selectedLayer.id ? 'none' : 'auto',
                transform: selectedLayer.rotation
                  ? `rotate(${selectedLayer.rotation}deg)`
                  : undefined,
                transformOrigin: 'center center',
                zIndex: 45,
              }}
            >
              {/* Layer Name Tag */}
              <div
                className={`pointer-events-none -top-5 left-0 absolute whitespace-nowrap rounded px-1.5 py-0.5 text-[9.5px] font-medium text-white shadow-xs ${
                  editingLayerId === selectedLayer.id ? 'bg-emerald-600' : 'bg-[#0284c7]'
                }`}
              >
                {editingLayerId === selectedLayer.id
                  ? `Editing: ${selectedLayer.name} (Esc to cancel)`
                  : `${selectedLayer.name}${
                      selectedLayer.locked
                        ? ' (Locked)'
                        : selectedLayer.kind === 'text'
                        ? ' · Double-click to edit'
                        : ''
                    }`}
              </div>

              {/* 8 Resize Handles */}
              {!selectedLayer.locked &&
                editingLayerId !== selectedLayer.id &&
                handlePositions.map((h) => (
                  <div
                    key={h.id}
                    onPointerDown={(e) => startResize(e, selectedLayer, h.id)}
                    style={{
                      position: 'absolute',
                      width: 8,
                      height: 8,
                      backgroundColor: '#ffffff',
                      border: '1.5px solid #0284c7',
                      borderRadius: 1,
                      cursor: h.cursor,
                      ...h.style,
                    }}
                  />
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 text-center text-[11px] text-slate-400">
        Click to select &amp; drag · Drag corners to resize · Double-click any text to edit directly
      </div>
    </div>
  );
};
