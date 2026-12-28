import { useState } from 'react';
import { AlertTriangle, Check, Shield, Trash2 } from 'lucide-react';
import { FORMAT_SPECS, type AspectFormat, type StudioSettings } from '../types/studio';
import { AUTHORIZED_PRODUCTION_ORIGIN, validateGoogleClientId } from '../utils/youtubeUploader';
import { isValidAiBackendUrl } from '../utils/aiMusicAssistant';

interface SettingsPageProps {
  settings: StudioSettings;
  onSaveSettings: (next: StudioSettings) => void;
  onClearLocalProjects: () => void;
}

export function SettingsPage({
  settings,
  onSaveSettings,
  onClearLocalProjects,
}: SettingsPageProps) {
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [clientIdError, setClientIdError] = useState<string | null>(null);
  const [aiUrlError, setAiUrlError] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setClientIdError(null);
    setAiUrlError(null);
    const trimmedId = draft.googleClientId.trim();
    if (trimmedId) {
      const check = validateGoogleClientId(trimmedId);
      if (!check.valid) {
        setClientIdError(check.error || 'Invalid Google OAuth Web Client ID.');
        return;
      }
    }

    const trimmedAiUrl = (draft.aiBackendUrl ?? '').trim();
    if (trimmedAiUrl && !isValidAiBackendUrl(trimmedAiUrl)) {
      setAiUrlError('AI backend URL must use https:// (or http://localhost for local testing).');
      return;
    }

    onSaveSettings({
      ...draft,
      googleClientId: trimmedId,
      aiBackendUrl: trimmedAiUrl,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="p-4 sm:p-8 max-w-[880px] mx-auto space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white">
          Studio Settings
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure default export preferences, browser memory mode, and optional Google OAuth Web Client ID.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="p-4 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="text-slate-300 font-medium block">Default Video Format</span>
            <select
              value={draft.defaultFormat}
              onChange={(e) =>
                setDraft((s) => ({ ...s, defaultFormat: e.target.value as AspectFormat }))
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
            >
              {(Object.keys(FORMAT_SPECS) as AspectFormat[]).map((key) => (
                <option key={key} value={key}>
                  {FORMAT_SPECS[key].label} ({FORMAT_SPECS[key].width}×{FORMAT_SPECS[key].height})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-slate-300 font-medium block">Default Frame Rate</span>
            <select
              value={draft.defaultFps}
              onChange={(e) =>
                setDraft((s) => ({ ...s, defaultFps: Number(e.target.value) as 24 | 30 }))
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
            >
              <option value={30}>30 FPS (Standard)</option>
              <option value={24}>24 FPS (Cinematic / Faster Export)</option>
            </select>
          </label>
        </div>

        <div className="space-y-3 pt-2 border-t border-white/[0.08]">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.lowMemoryMode}
              onChange={(e) => setDraft((s) => ({ ...s, lowMemoryMode: e.target.checked }))}
              className="mt-1 accent-amber-400"
            />
            <div>
              <span className="text-sm font-medium text-white block">
                Enable Low-Memory Export Mode by Default
              </span>
              <span className="text-xs text-slate-400">
                Caps browser MP4 export to 720p at 24 FPS to prevent out-of-memory errors on long tracks or 4 GB devices.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoSaveLocal}
              onChange={(e) => setDraft((s) => ({ ...s, autoSaveLocal: e.target.checked }))}
              className="mt-1 accent-amber-400"
            />
            <div>
              <span className="text-sm font-medium text-white block">
                Auto-Save Projects Locally (LocalStorage + IndexedDB)
              </span>
              <span className="text-xs text-slate-400">
                Saves visualizers, lyrics, and timeline metadata in LocalStorage and large audio, image, and video blobs in browser IndexedDB. OAuth tokens are never stored. Clearing browser site data removes local projects.
              </span>
            </div>
          </label>
        </div>

        <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
          <label className="block space-y-1.5 text-xs">
            <span className="text-slate-300 font-medium block">
              Google OAuth 2.0 Web Client ID (Optional, for YouTube Upload)
            </span>
            <input
              type="text"
              value={draft.googleClientId}
              onChange={(e) => {
                setClientIdError(null);
                setDraft((s) => ({ ...s, googleClientId: e.target.value }));
              }}
              placeholder="624065254021-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              className="w-full px-3 py-2.5 rounded-lg bg-[#080C17] border border-white/[0.1] font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          {clientIdError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{clientIdError}</span>
            </div>
          )}

          <p className="text-xs text-slate-400 flex items-start gap-1.5 leading-relaxed">
            <Shield className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span className="min-w-0">
              Matches Google Cloud project <code className="font-mono text-slate-300">sainiwalaa-music-video-studio</code> (<code className="font-mono text-slate-300">624065254021</code>) with Authorized Origin{' '}
              <code className="font-mono text-amber-300 break-all">{AUTHORIZED_PRODUCTION_ORIGIN}</code>. Only the public Web Client ID is used; never enter or store an OAuth Client Secret.
            </span>
          </p>
        </div>

        <div className="pt-3 border-t border-white/[0.08] space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 space-y-1.5">
              <span className="text-slate-300 font-medium block">
                AI Music Assistant Backend URL (Optional, Server-Side OpenAI Proxy)
              </span>
              <input
                type="url"
                value={draft.aiBackendUrl ?? ''}
                onChange={(e) => {
                  setAiUrlError(null);
                  setDraft((s) => ({ ...s, aiBackendUrl: e.target.value }));
                }}
                placeholder="https://your-backend.example.com/api/music-assistant"
                className="w-full px-3 py-2.5 rounded-lg bg-[#080C17] border border-white/[0.1] font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-300 font-medium block">Daily AI Request Limit</span>
              <input
                type="number"
                min={1}
                max={200}
                value={draft.aiDailyLimit ?? 25}
                onChange={(e) =>
                  setDraft((s) => ({
                    ...s,
                    aiDailyLimit: Math.max(1, Math.min(200, Number(e.target.value) || 25)),
                  }))
                }
                className="w-full px-3 py-2.5 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </label>
          </div>
          {aiUrlError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{aiUrlError}</span>
            </div>
          )}
          <p className="text-[11px] text-slate-400">
            Built-in Gemini AI runs automatically through the Studio server using <code className="text-slate-300">GEMINI_API_KEY</code> — never enter any API key in browser settings. Leave the custom backend URL blank to use built-in Gemini or the safe $0 local metadata draft fallback.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onClearLocalProjects}
            className="w-full xs:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-500/10 border border-white/[0.08]"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            Reset Local Projects
          </button>

          <button
            type="submit"
            className="w-full xs:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
          >
            {savedNotice && <Check className="h-3.5 w-3.5 shrink-0" />}
            {savedNotice ? 'Settings Saved' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
