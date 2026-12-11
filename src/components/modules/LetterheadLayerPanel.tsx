import React, { useMemo, useState } from 'react';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Lock,
  Minus,
  Pencil,
  QrCode,
  Search,
  Square,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { LetterheadLayer, LetterheadLayerKind } from '../../types/studio';

type LayerFilterTab = 'all' | 'text' | 'images' | 'shapes';

interface LetterheadLayerPanelProps {
  layers: LetterheadLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onCommitLayers: (nextLayers: LetterheadLayer[]) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
}

function getLayerCategory(kind: LetterheadLayerKind): Exclude<LayerFilterTab, 'all'> {
  if (kind === 'text') return 'text';
  if (kind === 'crest' || kind === 'qr') return 'images';
  return 'shapes';
}

function renderLayerTypeIcon(kind: LetterheadLayerKind, isSelected: boolean) {
  const cls = `h-3.5 w-3.5 shrink-0 ${
    isSelected ? 'text-sky-200' : 'text-[#0F4C81] dark:text-[#F4B400]'
  }`;
  switch (kind) {
    case 'text':
      return <Type className={cls} />;
    case 'crest':
      return <ImageIcon className={cls} />;
    case 'qr':
      return <QrCode className={cls} />;
    case 'rect':
      return <Square className={cls} />;
    case 'line':
      return <Minus className={cls} />;
    case 'ruled_lines':
      return <AlignLeft className={cls} />;
  }
}

export const LetterheadLayerPanel: React.FC<LetterheadLayerPanelProps> = ({
  layers,
  selectedLayerId,
  onSelectLayer,
  onCommitLayers,
  onDuplicateLayer,
  onDeleteLayer,
}) => {
  const [filterTab, setFilterTab] = useState<LayerFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const hiddenCount = useMemo(
    () => layers.filter((l) => !l.visible).length,
    [layers]
  );
  const lockedCount = useMemo(
    () => layers.filter((l) => l.locked).length,
    [layers]
  );

  // Display top-most (front) layer first, matching Illustrator/Figma convention
  const displayedLayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...layers].reverse().filter((layer) => {
      if (filterTab !== 'all' && getLayerCategory(layer.kind) !== filterTab) {
        return false;
      }
      if (!q) return true;
      return (
        layer.name.toLowerCase().includes(q) ||
        layer.kind.toLowerCase().includes(q) ||
        layer.dataKey.toLowerCase().includes(q)
      );
    });
  }, [filterTab, layers, searchQuery]);

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) || null,
    [layers, selectedLayerId]
  );

  const moveLayerStep = (id: string, dir: 'up' | 'down' | 'front' | 'back') => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx < 0) return;

    let targetIdx = idx;
    if (dir === 'up') targetIdx = Math.min(layers.length - 1, idx + 1);
    else if (dir === 'down') targetIdx = Math.max(0, idx - 1);
    else if (dir === 'front') targetIdx = layers.length - 1;
    else if (dir === 'back') targetIdx = 0;

    if (targetIdx === idx) return;
    const copy = [...layers];
    const [removed] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, removed);
    onCommitLayers(copy);
  };

  const handleDropReorder = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = layers.findIndex((l) => l.id === draggedId);
    const toIdx = layers.findIndex((l) => l.id === targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const copy = [...layers];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    onCommitLayers(copy);
    setDraggedId(null);
    setDragOverId(null);
  };

  const toggleVisible = (id: string) => {
    onCommitLayers(
      layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l))
    );
  };

  const toggleLocked = (id: string) => {
    onCommitLayers(
      layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l))
    );
  };

  const startRename = (layer: LetterheadLayer) => {
    setRenamingId(layer.id);
    setRenameValue(layer.name);
  };

  const commitRename = (id: string) => {
    const clean = renameValue.trim().slice(0, 60);
    setRenamingId(null);
    if (!clean) return;
    onCommitLayers(layers.map((l) => (l.id === id ? { ...l, name: clean } : l)));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Layer Manager
          </span>
          <span className="font-mono text-[10px] text-slate-400">
            ({layers.length})
          </span>
        </div>

        <div className="flex items-center gap-1">
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() =>
                onCommitLayers(layers.map((l) => ({ ...l, visible: true })))
              }
              title="Show all hidden layers"
              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-[#0F4C81] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-[#F4B400] cursor-pointer whitespace-nowrap"
            >
              Show All ({hiddenCount})
            </button>
          )}
          {lockedCount > 0 && (
            <button
              type="button"
              onClick={() =>
                onCommitLayers(layers.map((l) => ({ ...l, locked: false })))
              }
              title="Unlock all locked layers"
              className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300 cursor-pointer whitespace-nowrap"
            >
              Unlock ({lockedCount})
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'text', label: 'Text' },
              { id: 'images', label: 'Logos' },
              { id: 'shapes', label: 'Shapes' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`rounded-md py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filterTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {layers.length > 6 && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter layers by name..."
              className="w-full rounded-md border border-slate-200 bg-slate-50 pl-6 pr-2 py-1 text-[11px] text-slate-800 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        )}
      </div>

      {/* Reorderable Layer Stack */}
      <div className="max-h-[340px] space-y-1 overflow-y-auto pr-0.5">
        {displayedLayers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-[11px] text-slate-400 dark:border-slate-700">
            No matching layers in this category.
          </div>
        ) : (
          displayedLayers.map((layer) => {
            const isSel = layer.id === selectedLayerId;
            const isRenaming = renamingId === layer.id;
            const isDragOver = dragOverId === layer.id && draggedId !== layer.id;
            const realIdx = layers.findIndex((l) => l.id === layer.id);
            const isTopMost = realIdx === layers.length - 1;
            const isBottomMost = realIdx === 0;

            return (
              <div
                key={layer.id}
                draggable={!isRenaming}
                onDragStart={(e) => {
                  setDraggedId(layer.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', layer.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== layer.id) setDragOverId(layer.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === layer.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropReorder(layer.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onClick={() => onSelectLayer(layer.id)}
                className={`group flex items-center justify-between gap-1 rounded-md border px-1.5 py-1.5 text-[11px] transition-colors cursor-pointer ${
                  isDragOver
                    ? 'border-[#0F4C81] ring-1 ring-[#0F4C81] dark:border-[#F4B400] dark:ring-[#F4B400]'
                    : isSel
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                    : 'border-transparent bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'
                } ${!layer.visible && !isSel ? 'opacity-55' : ''}`}
              >
                {/* Drag Handle + Type Icon */}
                <div className="flex items-center gap-1 min-w-0 flex-1">
                  <span
                    title="Drag to reorder layer stack"
                    className={`cursor-grab active:cursor-grabbing shrink-0 ${
                      isSel ? 'text-sky-200/80' : 'text-slate-400'
                    }`}
                  >
                    <GripVertical className="h-3 w-3" />
                  </span>

                  {renderLayerTypeIcon(layer.kind, isSel)}

                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <input
                        type="text"
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => commitRename(layer.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(layer.id);
                          else if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="w-full rounded bg-white px-1 py-0.5 text-[11px] font-medium text-slate-900 outline-none ring-1 ring-sky-500"
                      />
                    ) : (
                      <div
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          startRename(layer);
                        }}
                        title="Double-click to rename layer"
                        className={`truncate font-medium ${
                          !layer.visible ? 'line-through' : ''
                        }`}
                      >
                        {layer.name}
                      </div>
                    )}
                    <div
                      className={`truncate text-[9.5px] font-mono ${
                        isSel ? 'text-sky-200' : 'text-slate-400'
                      }`}
                    >
                      {layer.dataKey === 'custom'
                        ? layer.kind
                        : `field:${layer.dataKey}`}
                      {layer.locked ? ' · locked' : ''}
                    </div>
                  </div>
                </div>

                {/* Quick Layer Controls: Up / Down / Visibility / Lock */}
                <div
                  className="flex items-center gap-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={isTopMost}
                    onClick={() => moveLayerStep(layer.id, 'up')}
                    title="Bring Forward"
                    className="rounded p-0.5 opacity-80 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={isBottomMost}
                    onClick={() => moveLayerStep(layer.id, 'down')}
                    title="Send Backward"
                    className="rounded p-0.5 opacity-80 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleVisible(layer.id)}
                    title={layer.visible ? 'Hide element' : 'Show element'}
                    className="rounded p-0.5 opacity-85 hover:opacity-100 cursor-pointer"
                  >
                    {layer.visible ? (
                      <Eye className="h-3 w-3" />
                    ) : (
                      <EyeOff className="h-3 w-3 text-amber-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLocked(layer.id)}
                    title={layer.locked ? 'Unlock element' : 'Lock element'}
                    className="rounded p-0.5 opacity-85 hover:opacity-100 cursor-pointer"
                  >
                    {layer.locked ? (
                      <Lock className="h-3 w-3 text-amber-400" />
                    ) : (
                      <Unlock className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Selected Layer Quick Stack & Actions Bar */}
      {selectedLayer ? (
        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveLayerStep(selectedLayer.id, 'front')}
              title="Bring to Front"
              className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <ChevronsUp className="h-3 w-3" />
              Front
            </button>
            <button
              type="button"
              onClick={() => moveLayerStep(selectedLayer.id, 'back')}
              title="Send to Back"
              className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <ChevronsDown className="h-3 w-3" />
              Back
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => startRename(selectedLayer)}
              title="Rename layer"
              className="rounded border border-slate-200 bg-slate-50 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateLayer(selectedLayer.id)}
              title="Duplicate layer (Ctrl+D)"
              className="rounded border border-slate-200 bg-slate-50 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
            >
              <Copy className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={selectedLayer.locked}
              onClick={() => onDeleteLayer(selectedLayer.id)}
              title={selectedLayer.locked ? 'Unlock before deleting' : 'Delete layer'}
              className="rounded border border-slate-200 bg-slate-50 p-1 text-slate-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      ) : (
        <p className="border-t border-slate-100 pt-2 text-[10px] text-slate-400 dark:border-slate-800">
          Drag rows to reorder stack · Double-click name to rename · Lock/Hide any layer
        </p>
      )}
    </div>
  );
};
