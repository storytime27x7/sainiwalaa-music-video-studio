import React from 'react';
import {
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  EffectsConfig,
  HookCategoryStyle,
  HookEngineConfig,
  StudioFontFamily,
} from '../types/studio';
import {
  HOOK_CATEGORY_LIST,
  HOOK_CATEGORY_PROFILES,
  createDefaultHookConfig,
  getHookPhaseState,
} from '../utils/hookEngine';
import {
  ADVANCED_2026_EFFECT_LIST,
  type Advanced2026EffectKey,
} from '../utils/canvasEffects2026';

interface HookEnginePanelProps {
  hookConfig?: HookEngineConfig;
  effects: EffectsConfig;
  currentTimeSec: number;
  onChangeHook: (next: HookEngineConfig) => void;
  onChangeEffects: (patch: Partial<EffectsConfig>) => void;
  onReplayHook: () => void;
  onPlayFullReel: () => void;
}

const FONT_OPTIONS: StudioFontFamily[] = [
  'Noto Sans Devanagari',
  'Outfit',
  'Plus Jakarta Sans',
  'Georgia',
  'JetBrains Mono',
];

const FX_GROUPS: Array<'Lighting' | 'Atmosphere' | 'Motion' | 'Typography' | 'Transition'> = [
  'Lighting',
  'Motion',
  'Atmosphere',
  'Typography',
  'Transition',
];

export const HookEnginePanel: React.FC<HookEnginePanelProps> = ({
  hookConfig,
  effects,
  currentTimeSec,
  onChangeHook,
  onChangeEffects,
  onReplayHook,
  onPlayFullReel,
}) => {
  const cfg = hookConfig ?? createDefaultHookConfig('hindi-songs', false);
  const phase = getHookPhaseState(cfg, currentTimeSec);

  const patchHook = (patch: Partial<HookEngineConfig>) => {
    onChangeHook({ ...cfg, ...patch });
  };

  const handleSelectCategory = (cat: HookCategoryStyle) => {
    const profile = HOOK_CATEGORY_PROFILES[cat];
    onChangeHook({
      ...cfg,
      categoryStyle: cat,
      hookHeadline: profile.defaultHeadline,
      revealSubtitle: profile.defaultSubtitle,
      fontFamily: profile.fontFamily,
      textColor: profile.primaryColor,
      accentColor: profile.accentColor,
    });
  };

  const handleMarkerChange = (idx: 0 | 1 | 2 | 3, rawVal: number) => {
    const next: [number, number, number, number] = [...cfg.markers] as [number, number, number, number];
    next[idx] = Math.max(0.5, Math.min(20, rawVal));
    // Keep strictly ascending order
    for (let i = 1; i < 4; i++) {
      if (next[i] <= next[i - 1]) next[i] = Math.round((next[i - 1] + 0.5) * 10) / 10;
    }
    patchHook({ markers: next, durationSec: next[3] });
  };

  const active2026Count = ADVANCED_2026_EFFECT_LIST.filter((fx) => Boolean(effects[fx.key])).length;

  return (
    <div className="space-y-4">
      {/* 10-Second Stop-Scroll Hook Engine */}
      <div className="rounded-xl border border-amber-500/30 bg-[#0B1120] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">10-Second Stop-Scroll Hook Engine</h3>
              <p className="text-[11px] text-slate-400">
                0–2s Hook · 2–4s Reveal · 4–7s Content Intro · 7–10s Smooth Transition
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => patchHook({ enabled: !cfg.enabled })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                cfg.enabled
                  ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-500/40'
              }`}
            >
              {cfg.enabled ? 'Hook Active' : 'Enable Hook'}
            </button>
          </div>
        </div>

        {/* Dedicated Hook Preview Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
          <div className="text-[11px] text-slate-300">
            <span className="text-slate-500">Phase:</span>{' '}
            <span className="font-semibold text-amber-300">{phase.phaseLabel}</span>
            <span className="ml-2 font-mono text-slate-400">{currentTimeSec.toFixed(1)}s</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!cfg.enabled) patchHook({ enabled: true });
                onReplayHook();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Play / Replay Hook (0–{cfg.durationSec}s)
            </button>
            <button
              type="button"
              onClick={onPlayFullReel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500/40 hover:text-amber-200 transition-colors cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Play Full Reel
            </button>
          </div>
        </div>

        {/* Category-Specific Hook Presets (9 categories) */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-300">Category Visual Style</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {HOOK_CATEGORY_LIST.map((cat) => {
              const selected = cfg.categoryStyle === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-amber-500 bg-amber-500/15 text-amber-100'
                      : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{cat.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{cat.hindiLabel}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Hook Copy & Typography */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-[11px] text-slate-300">
            <span>Hook Headline (0–2s)</span>
            <input
              type="text"
              value={cfg.hookHeadline}
              onChange={(e) => patchHook({ hookHeadline: e.target.value })}
              placeholder="॥ जय श्री राम ॥ / Discover Your New Favourite"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1 text-[11px] text-slate-300">
            <span>Reveal Subtitle (2–7s)</span>
            <input
              type="text"
              value={cfg.revealSubtitle}
              onChange={(e) => patchHook({ revealSubtitle: e.target.value })}
              placeholder="दिल छू लेने वाली धुन"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-[11px] text-slate-300">
            <span>Font Family</span>
            <select
              value={cfg.fontFamily}
              onChange={(e) => patchHook({ fontFamily: e.target.value as StudioFontFamily })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span>Text Size</span>
              <span className="font-mono text-amber-300">{cfg.fontSize.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.6}
              step={0.05}
              value={cfg.fontSize}
              onChange={(e) => patchHook({ fontSize: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </label>

          <div className="flex items-center gap-4 text-[11px] text-slate-300">
            <label className="flex items-center gap-2">
              <span>Text</span>
              <input
                type="color"
                value={cfg.textColor}
                onChange={(e) => patchHook({ textColor: e.target.value })}
                className="h-7 w-9 rounded border border-slate-700 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2">
              <span>Accent</span>
              <input
                type="color"
                value={cfg.accentColor}
                onChange={(e) => patchHook({ accentColor: e.target.value })}
                className="h-7 w-9 rounded border border-slate-700 bg-transparent cursor-pointer"
              />
            </label>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.shadow}
                onChange={(e) => patchHook({ shadow: e.target.checked })}
                className="accent-amber-500"
              />
              Shadow
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.outline}
                onChange={(e) => patchHook({ outline: e.target.checked })}
                className="accent-amber-500"
              />
              Outline
            </label>
          </div>
        </div>

        {/* Editable 4 Phase Markers */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span>Phase Markers (seconds)</span>
            <span className="font-mono text-amber-300">Total: {cfg.durationSec}s</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(['Hook', 'Reveal', 'Intro', 'End'] as const).map((label, i) => (
              <label key={label} className="space-y-1 text-[10px] text-slate-400">
                <span>{label}</span>
                <input
                  type="number"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={cfg.markers[i]}
                  onChange={(e) => handleMarkerChange(i as 0 | 1 | 2 | 3, Number(e.target.value) || 1)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-mono text-white focus:border-amber-500 focus:outline-none"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Intensity Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {(
            [
              { key: 'intensity', label: 'Hook Power' },
              { key: 'glowIntensity', label: 'Glow / Light' },
              { key: 'particleIntensity', label: 'Particles' },
              { key: 'cameraIntensity', label: 'Camera Punch' },
            ] as const
          ).map((ctrl) => (
            <label key={ctrl.key} className="space-y-1 text-[10px] text-slate-300">
              <div className="flex justify-between">
                <span>{ctrl.label}</span>
                <span className="font-mono text-amber-300">{Math.round(cfg[ctrl.key] * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={cfg[ctrl.key]}
                onChange={(e) => patchHook({ [ctrl.key]: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
          ))}
        </div>
      </div>

      {/* 20 Advanced 2026 Effects Rack */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">20 Advanced 2026 Visual Effects</h3>
              <p className="text-[11px] text-slate-400">
                {active2026Count} of 20 active · Safe Canvas rendering · Anti-strobe capped
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const clearPatch: Partial<EffectsConfig> = {};
              ADVANCED_2026_EFFECT_LIST.forEach((fx) => {
                clearPatch[fx.key] = false;
              });
              onChangeEffects(clearPatch);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:border-amber-500/40 hover:text-amber-300 cursor-pointer"
          >
            Clear All 20
          </button>
        </div>

        <label className="block space-y-1 text-[11px] text-slate-300">
          <div className="flex justify-between">
            <span>2026 Effects Master Intensity</span>
            <span className="font-mono text-amber-300">
              {Math.round((effects.fx2026Intensity ?? 0.9) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.5}
            step={0.05}
            value={effects.fx2026Intensity ?? 0.9}
            onChange={(e) => onChangeEffects({ fx2026Intensity: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />
        </label>

        <div className="space-y-3">
          {FX_GROUPS.map((group) => {
            const items = ADVANCED_2026_EFFECT_LIST.filter((fx) => fx.group === group);
            return (
              <div key={group} className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {items.map((fx) => {
                    const enabled = Boolean(effects[fx.key]);
                    return (
                      <button
                        key={fx.key}
                        type="button"
                        onClick={() =>
                          onChangeEffects({ [fx.key as Advanced2026EffectKey]: !enabled })
                        }
                        className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          enabled
                            ? 'border-amber-500/70 bg-amber-500/15 text-amber-100'
                            : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{fx.label}</div>
                          <div className="text-[10px] text-slate-400 truncate">{fx.description}</div>
                        </div>
                        <span
                          className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                            enabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
