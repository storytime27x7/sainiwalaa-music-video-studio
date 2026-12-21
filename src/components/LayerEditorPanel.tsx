import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Lock,
  RotateCcw,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { StudioLayer } from '../types/studio';
import {
  BLEND_MODE_OPTIONS,
  EASING_OPTIONS,
  createDefaultLayers,
  deleteLayer,
  duplicateLayer,
  moveLayer,
  normalizeLayerOrder,
  reorderLayers,
} from '../utils/easing';

interface LayerEditorPanelProps {
  layers?: StudioLayer[];
  durationSec: number;
  currentTimeSec: number;
  hookMarkers?: [number, number, number, number];
  hookEnabled?: boolean;
  onChangeLayers: (next: StudioLayer[]) => void;
  onSeek: (timeSec: number) => void;
}

const KIND_BADGE_COLORS: Record<StudioLayer['kind'], string> = {
  background: 'bg-slate-700/70 text-slate-200',
  image: 'bg-sky-500/20 text-sky-300',
  video: 'bg-indigo-500/20 text-indigo-300',
  lighting: 'bg-amber-500/20 text-amber-300',
  particles: 'bg-orange-500/20 text-orange-300',
  effects: 'bg-fuchsia-500/20 text-fuchsia-300',
  visualizer: 'bg-emerald-500/20 text-emerald-300',
  text: 'bg-amber-400/20 text-amber-200',
  lyrics: 'bg-cyan-500/20 text-cyan-300',
};

export const LayerEditorPanel: React.FC<LayerEditorPanelProps> = ({
  layers,
  durationSec,
  currentTimeSec,
  hookMarkers = [2, 4, 7, 10],
  hookEnabled = false,
  onChangeLayers,
  onSeek,
}) => {
  const safeDuration = Math.max(10, Math.round(durationSec * 10) / 10);
  const resolved = useMemo(
    () => (Array.isArray(layers) && layers.length > 0 ? normalizeLayerOrder(layers) : createDefaultLayers(safeDuration)),
    [layers, safeDuration],
  );
  // Display top-most layer first in stack UI (reverse of render order)
  const displayStack = useMemo(() => [...resolved].reverse(), [resolved]);

  const [selectedId, setSelectedId] = useState<string>(resolved[resolved.length - 1]?.id ?? '');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const selectedLayer = resolved.find((l) => l.id === selectedId) ?? resolved[resolved.length - 1];

  const updateLayer = (id: string, patch: Partial<StudioLayer>) => {
    const next = resolved.map((layer) =>
      layer.id === id ? { ...layer, ...patch } : layer,
    );
    onChangeLayers(normalizeLayerOrder(next));
  };

  const handleDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = resolved.findIndex((l) => l.id === draggedId);
    const toIdx = resolved.findIndex((l) => l.id === targetId);
    if (fromIdx !== -1 && toIdx !== -1) {
      onChangeLayers(reorderLayers(resolved, fromIdx, toIdx));
    }
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(Math.round(ratio * safeDuration * 10) / 10);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-amber-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">Layer Editor & Timeline</h3>
            <p className="text-[11px] text-slate-400">
              Drag rows to reorder · Top row renders in front · Curves apply to preview & export
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChangeLayers(createDefaultLayers(safeDuration))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-amber-500/40 hover:text-amber-300 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          Reset Stack
        </button>
      </div>

      {/* Visual Timing Timeline with Hook Markers */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Timeline · {currentTimeSec.toFixed(1)}s / {safeDuration.toFixed(1)}s</span>
          {hookEnabled && (
            <span className="text-amber-400 font-medium">
              Hook markers: {hookMarkers.map((m) => `${m}s`).join(' · ')}
            </span>
          )}
        </div>
        <div
          role="slider"
          aria-label="Layer timeline playhead"
          aria-valuemin={0}
          aria-valuemax={safeDuration}
          aria-valuenow={currentTimeSec}
          tabIndex={0}
          onClick={handleTimelineClick}
          className="relative rounded-lg border border-slate-800 bg-slate-950/80 p-2 cursor-pointer overflow-hidden"
        >
          {/* Hook marker lines */}
          {hookEnabled &&
            hookMarkers.map((m, idx) => {
              const pct = Math.max(0, Math.min(100, (m / safeDuration) * 100));
              return (
                <div
                  key={`${m}-${idx}`}
                  style={{ left: `${pct}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-amber-400/55"
                >
                  <span className="absolute -top-0.5 left-1 text-[9px] font-mono text-amber-300">
                    {m}s
                  </span>
                </div>
              );
            })}

          {/* Playhead */}
          <div
            style={{ left: `${Math.max(0, Math.min(100, (currentTimeSec / safeDuration) * 100))}%` }}
            className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-white/90 shadow-[0_0_6px_rgba(255,255,255,0.65)]"
          />

          <div className="space-y-1 pt-2.5">
            {displayStack.slice(0, 6).map((layer) => {
              const startPct = Math.max(0, Math.min(100, (layer.startTime / safeDuration) * 100));
              const endPct = Math.max(startPct + 1, Math.min(100, (layer.endTime / safeDuration) * 100));
              const active = layer.visible && currentTimeSec >= layer.startTime && currentTimeSec <= layer.endTime;
              return (
                <div key={layer.id} className="relative h-3 rounded bg-slate-900/90">
                  <div
                    style={{ left: `${startPct}%`, width: `${endPct - startPct}%` }}
                    className={`absolute top-0 bottom-0 rounded transition-colors ${
                      active ? 'bg-amber-500/75' : layer.visible ? 'bg-slate-600/70' : 'bg-slate-800/40'
                    }`}
                  />
                  <span className="relative z-10 pl-1.5 text-[9px] leading-3 text-slate-200 truncate block pointer-events-none">
                    {layer.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Drag-and-Drop Layer Stack */}
      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
        {displayStack.map((layer) => {
          const isSelected = selectedLayer?.id === layer.id;
          const isOver = dragOverId === layer.id && draggedId !== layer.id;
          return (
            <div
              key={layer.id}
              draggable={!layer.locked}
              onDragStart={() => setDraggedId(layer.id)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverId(layer.id);
              }}
              onDragLeave={() => setDragOverId(null)}
              onDrop={() => handleDrop(layer.id)}
              onDragEnd={() => {
                setDraggedId(null);
                setDragOverId(null);
              }}
              onClick={() => setSelectedId(layer.id)}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-all cursor-pointer ${
                isOver
                  ? 'border-amber-400 bg-amber-500/15'
                  : isSelected
                    ? 'border-amber-500/60 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
              } ${!layer.visible ? 'opacity-55' : ''}`}
            >
              <GripVertical
                className={`h-3.5 w-3.5 shrink-0 ${
                  layer.locked ? 'text-slate-700' : 'text-slate-500 cursor-grab'
                }`}
              />
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide shrink-0 ${KIND_BADGE_COLORS[layer.kind]}`}
              >
                {layer.kind}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-100">
                {layer.name}
              </span>
              <span className="hidden sm:inline text-[10px] text-slate-400 font-mono">
                {Math.round(layer.opacity * 100)}%
              </span>

              <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  title="Move up (front)"
                  aria-label={`Move ${layer.name} up`}
                  disabled={layer.locked}
                  onClick={() => onChangeLayers(moveLayer(resolved, layer.id, 'up'))}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Move down (back)"
                  aria-label={`Move ${layer.name} down`}
                  disabled={layer.locked}
                  onClick={() => onChangeLayers(moveLayer(resolved, layer.id, 'down'))}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title={layer.visible ? 'Hide layer' : 'Show layer'}
                  aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`}
                  onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
                  className={`p-1 cursor-pointer ${layer.visible ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'}`}
                >
                  {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                  aria-label={`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`}
                  onClick={() => updateLayer(layer.id, { locked: !layer.locked })}
                  className={`p-1 cursor-pointer ${layer.locked ? 'text-amber-400' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  {layer.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  title="Duplicate layer"
                  aria-label={`Duplicate ${layer.name}`}
                  onClick={() => onChangeLayers(duplicateLayer(resolved, layer.id))}
                  className="p-1 text-slate-400 hover:text-amber-300 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete layer"
                  aria-label={`Delete ${layer.name}`}
                  disabled={layer.locked || resolved.length <= 1}
                  onClick={() => onChangeLayers(deleteLayer(resolved, layer.id))}
                  className="p-1 text-slate-400 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Layer Inspector */}
      {selectedLayer && (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-300">
              Edit: {selectedLayer.name}
            </span>
            <span className="text-[10px] text-slate-400 uppercase">
              Order #{selectedLayer.order + 1}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-[11px] text-slate-300">
              <div className="flex justify-between">
                <span>Opacity</span>
                <span className="font-mono text-amber-300">
                  {Math.round(selectedLayer.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={selectedLayer.opacity}
                onChange={(e) => updateLayer(selectedLayer.id, { opacity: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-300">
              <span>Blend Mode</span>
              <select
                value={selectedLayer.blendMode}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, {
                    blendMode: e.target.value as StudioLayer['blendMode'],
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
              >
                {BLEND_MODE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-slate-300">
              <span>Start Time (s)</span>
              <input
                type="number"
                min={0}
                max={Math.max(0, selectedLayer.endTime - 0.1)}
                step={0.5}
                value={selectedLayer.startTime}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, {
                    startTime: Math.max(0, Math.min(selectedLayer.endTime - 0.1, Number(e.target.value) || 0)),
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-300">
              <span>End Time (s)</span>
              <input
                type="number"
                min={selectedLayer.startTime + 0.1}
                max={Math.max(10, safeDuration)}
                step={0.5}
                value={selectedLayer.endTime}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, {
                    endTime: Math.max(selectedLayer.startTime + 0.1, Number(e.target.value) || safeDuration),
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-300">
              <span>Animation Curve</span>
              <select
                value={selectedLayer.easing}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, {
                    easing: e.target.value as StudioLayer['easing'],
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
              >
                {EASING_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-slate-300">
              <div className="flex justify-between">
                <span>Fade/Anim Duration</span>
                <span className="font-mono text-amber-300">
                  {selectedLayer.animationDuration.toFixed(2)}s
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={2.5}
                step={0.05}
                value={selectedLayer.animationDuration}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, { animationDuration: Number(e.target.value) })
                }
                className="w-full accent-amber-500"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
