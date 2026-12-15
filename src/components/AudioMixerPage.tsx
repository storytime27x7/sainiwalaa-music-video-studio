import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Repeat,
  ShieldAlert,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AudioMixTrack,
  AudioOwnershipType,
  MixTrackRole,
} from '../types/studio';
import {
  encodeStereoPcmToWav,
  extractPcmFromAudioBuffer,
  mixMultiTrackPcm,
  type MixableTrackPcmInput,
  type PcmStereoData,
} from '../utils/audioAnalysis';
import {
  deleteCategorizedMedia,
  loadCategorizedMedia,
  saveCategorizedMedia,
} from '../utils/mediaStorage';
import { formatBytes, sanitizeText, validateAudioFile } from '../utils/security';
import { formatTime } from '../utils/srt';

interface AudioMixerPageProps {
  onSendMixToStudio: (file: File, title: string) => Promise<void>;
}

const DEFAULT_TRACK_SLOTS: Array<{ role: MixTrackRole; label: string; hint: string }> = [
  { role: 'main', label: 'Main Song', hint: 'Lead vocal or main track' },
  { role: 'background', label: 'Background Music', hint: 'Soft underscore or bed' },
  { role: 'instrumental', label: 'Instrumental / Beat', hint: 'Original/licensed beat stem' },
  { role: 'ambient', label: 'Ambient Sound', hint: 'Rain, pad, nature or room tone' },
  { role: 'intro', label: 'Intro Music', hint: 'Opening sting / intro jingle' },
  { role: 'outro', label: 'Outro Music', hint: 'Closing signature / end card' },
  { role: 'voiceover', label: 'Voice-over', hint: 'Narration, shoutout or poetry' },
];

const OWNERSHIP_LABELS: Array<{ value: AudioOwnershipType; label: string }> = [
  { value: 'original', label: 'Original Composition' },
  { value: 'user-recording', label: 'User-Owned Recording' },
  { value: 'licensed', label: 'Properly Licensed Asset' },
  { value: 'royalty-free', label: 'Royalty-Free / Creative Commons' },
  { value: 'unverified', label: 'Unverified / Draft Only' },
];

function createInitialTracks(): AudioMixTrack[] {
  return DEFAULT_TRACK_SLOTS.map((slot) => ({
    id: `mix_${slot.role}`,
    role: slot.role,
    label: slot.label,
    fileName: null,
    fileSize: 0,
    duration: 0,
    volume: slot.role === 'main' ? 1.0 : slot.role === 'background' || slot.role === 'ambient' ? 0.35 : 0.75,
    muted: false,
    startTime: 0,
    endTime: 0,
    trimStart: 0,
    trimEnd: 0,
    fadeIn: slot.role === 'background' || slot.role === 'ambient' ? 1.5 : 0,
    fadeOut: slot.role === 'outro' || slot.role === 'background' ? 2.0 : 0,
    loop: slot.role === 'background' || slot.role === 'ambient',
    ownershipType: 'original',
    licenseNote: '',
    mediaKey: null,
  }));
}

export function AudioMixerPage({ onSendMixToStudio }: AudioMixerPageProps) {
  const [tracks, setTracks] = useState<AudioMixTrack[]>(() => createInitialTracks());
  const filesMapRef = useRef<Record<string, File>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [mixTitle, setMixTitle] = useState('Original Studio Mix');
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [mixing, setMixing] = useState(false);
  const [mixProgressMsg, setMixProgressMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [mixedResult, setMixedResult] = useState<{
    blob: Blob;
    url: string;
    fileName: string;
    duration: number;
  } | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewingId(null);
  };

  useEffect(() => {
    return () => {
      stopPreview();
      if (mixedResult?.url) URL.revokeObjectURL(mixedResult.url);
    };
  }, [mixedResult?.url]);

  const updateTrack = (trackId: string, patch: Partial<AudioMixTrack>) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, ...patch } : t)));
  };

  const handleUploadTrack = async (trackId: string, file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    const check = validateAudioFile(file);
    if (!check.valid) {
      setErrorMsg(check.error || 'Unsupported audio format.');
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const arr = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      const dur = decoded.duration;
      filesMapRef.current[trackId] = file;
      const mediaKey = await saveCategorizedMedia('mixer', trackId, file, file.name);
      updateTrack(trackId, {
        fileName: file.name,
        fileSize: file.size,
        duration: dur,
        trimStart: 0,
        trimEnd: dur,
        endTime: trackId === 'mix_main' ? dur : 0,
        mediaKey,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decode track audio.');
    } finally {
      void ctx.close();
    }
  };

  const handleClearTrack = async (track: AudioMixTrack) => {
    if (previewingId === track.id) stopPreview();
    delete filesMapRef.current[track.id];
    if (track.mediaKey) {
      await deleteCategorizedMedia(track.mediaKey);
    }
    updateTrack(track.id, {
      fileName: null,
      fileSize: 0,
      duration: 0,
      startTime: 0,
      endTime: 0,
      trimStart: 0,
      trimEnd: 0,
      mediaKey: null,
    });
  };

  const getTrackFile = async (track: AudioMixTrack): Promise<File | null> => {
    if (filesMapRef.current[track.id]) return filesMapRef.current[track.id];
    if (track.mediaKey) {
      const rec = await loadCategorizedMedia(track.mediaKey);
      if (rec) {
        const f = new File([rec.blob], rec.fileName, { type: rec.mimeType });
        filesMapRef.current[track.id] = f;
        return f;
      }
    }
    return null;
  };

  const handlePreviewTrack = async (track: AudioMixTrack) => {
    setErrorMsg(null);
    if (previewingId === track.id) {
      stopPreview();
      return;
    }
    stopPreview();
    const file = await getTrackFile(track);
    if (!file) return;

    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    const audio = new Audio(url);
    audio.volume = track.muted ? 0 : Math.min(1, track.volume);
    audio.loop = track.loop;
    audioRef.current = audio;
    audio.onended = () => stopPreview();
    await audio.play();
    setPreviewingId(track.id);
  };

  const loadedTracks = tracks.filter((t) => Boolean(t.fileName));
  const hasUnverifiedTrack = loadedTracks.some(
    (t) => !t.muted && t.ownershipType === 'unverified',
  );

  const handleMixAudio = async () => {
    setErrorMsg(null);
    if (loadedTracks.length === 0) {
      setErrorMsg('Upload at least one audio track (such as Main Song or Background Music) before mixing.');
      return;
    }
    if (!rightsConfirmed) {
      setErrorMsg('Please confirm ownership or valid licensing rights for all included audio assets before mixing.');
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const targetRate = 44100;
    const ctx = new AudioCtx({ sampleRate: targetRate });

    try {
      setMixing(true);
      const inputs: MixableTrackPcmInput[] = [];
      for (const tr of loadedTracks) {
        if (tr.muted || tr.volume <= 0) continue;
        setMixProgressMsg(`Decoding ${tr.label}...`);
        const file = await getTrackFile(tr);
        if (!file) continue;
        const arr = await file.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        const pcm: PcmStereoData = extractPcmFromAudioBuffer(decoded, targetRate);
        inputs.push({
          pcm,
          volume: tr.volume,
          muted: tr.muted,
          startTime: tr.startTime,
          endTime: tr.endTime > tr.startTime ? tr.endTime : undefined,
          trimStart: tr.trimStart,
          trimEnd: tr.trimEnd || pcm.duration,
          fadeIn: tr.fadeIn,
          fadeOut: tr.fadeOut,
          loop: tr.loop,
        });
      }

      if (inputs.length === 0) {
        setErrorMsg('All loaded tracks are muted or at 0% volume.');
        return;
      }

      setMixProgressMsg('Mixing stereo tracks with fade envelopes...');
      const mixed = mixMultiTrackPcm(inputs, targetRate);
      const wavBytes = encodeStereoPcmToWav(mixed.left, mixed.right, targetRate);
      const safeBytes = new Uint8Array(wavBytes.byteLength);
      safeBytes.set(wavBytes);
      const blob = new Blob([safeBytes.buffer], { type: 'audio/wav' });
      if (mixedResult?.url) URL.revokeObjectURL(mixedResult.url);
      const url = URL.createObjectURL(blob);
      const cleanName = sanitizeText(mixTitle, 60).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'studio_mix';
      setMixedResult({
        blob,
        url,
        fileName: `${cleanName}.wav`,
        duration: mixed.duration,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to mix audio tracks.');
    } finally {
      setMixing(false);
      setMixProgressMsg(null);
      void ctx.close();
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-[1320px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white flex items-center gap-2.5">
            <Sliders className="h-6 w-6 text-amber-400 shrink-0" />
            <span>Background Music & Original Mixing Studio</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Combine your Main Song, Background Music, Instrumentals, Ambient Sound, Intro, Outro, and Voice-over in browser memory.
          </p>
        </div>

        <label className="text-xs space-y-1 w-full sm:w-auto sm:min-w-[240px]">
          <span className="text-slate-400 block">Mixed Track Title</span>
          <input
            type="text"
            value={mixTitle}
            onChange={(e) => setMixTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#0D1322] border border-white/[0.1] text-white"
          />
        </label>
      </div>

      {/* Copyright & Original Music Policy Banner */}
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-100">
        <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-semibold text-amber-300">
            Copyright & Original Audio Rights Policy
          </p>
          <p>
            This mixer is built for <strong>original compositions, your own recordings, and properly licensed or royalty-free assets</strong>. Modifying volume, pitch, speed, effects, or adding background music to someone else&apos;s copyrighted song does <strong>not</strong> make it copyright-free and does not prevent copyright claims.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 7 Audio Tracks */}
      <div className="space-y-3">
        {tracks.map((track) => {
          const slotMeta = DEFAULT_TRACK_SLOTS.find((s) => s.role === track.role);
          const isPreviewing = previewingId === track.id;

          return (
            <section
              key={track.id}
              className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                      {track.label}
                    </h2>
                    <span className="text-[11px] text-slate-400">· {slotMeta?.hint}</span>
                  </div>
                  {track.fileName ? (
                    <p className="text-xs font-mono text-amber-300 mt-0.5 truncate">
                      {track.fileName} · {formatBytes(track.fileSize)} · {formatTime(track.duration, true)}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 mt-0.5">No audio uploaded</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {track.fileName ? 'Replace Audio' : 'Upload MP3 / WAV'}
                    <input
                      type="file"
                      accept=".mp3,.wav,audio/mpeg,audio/wav"
                      className="hidden"
                      onChange={(e) => {
                        void handleUploadTrack(track.id, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {track.fileName && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handlePreviewTrack(track)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                          isPreviewing
                            ? 'bg-amber-400 text-slate-950 border-amber-400'
                            : 'bg-white/[0.05] text-slate-200 border-white/[0.08]'
                        }`}
                      >
                        {isPreviewing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        {isPreviewing ? 'Stop' : 'Preview'}
                      </button>

                      <button
                        type="button"
                        onClick={() => updateTrack(track.id, { muted: !track.muted })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border ${
                          track.muted
                            ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                            : 'bg-white/[0.05] text-slate-200 border-white/[0.08]'
                        }`}
                      >
                        {track.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                        {track.muted ? 'Muted' : 'Active'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleClearTrack(track)}
                        className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/10 border border-white/[0.08]"
                        aria-label={`Remove ${track.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {track.fileName && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/[0.06] text-xs">
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Volume</span>
                      <span className="font-mono text-amber-300">{Math.round(track.volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={track.volume}
                      onChange={(e) => updateTrack(track.id, { volume: Number(e.target.value) })}
                      className="studio-range w-full"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Mix Start (s)</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={track.startTime}
                        onChange={(e) => updateTrack(track.id, { startTime: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Mix End (s, 0=Auto)</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={track.endTime}
                        onChange={(e) => updateTrack(track.id, { endTime: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Trim Start (s)</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, track.trimEnd - 0.5)}
                        step={0.5}
                        value={Number(track.trimStart.toFixed(1))}
                        onChange={(e) => updateTrack(track.id, { trimStart: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Trim End (s)</span>
                      <input
                        type="number"
                        min={Math.min(track.duration, track.trimStart + 0.5)}
                        max={track.duration}
                        step={0.5}
                        value={Number(track.trimEnd.toFixed(1))}
                        onChange={(e) =>
                          updateTrack(track.id, {
                            trimEnd: Math.min(track.duration, Math.max(track.trimStart + 0.5, Number(e.target.value))),
                          })
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 xs:grid-cols-3 gap-2 items-end">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Fade In (s)</span>
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={track.fadeIn}
                        onChange={(e) => updateTrack(track.id, { fadeIn: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Fade Out (s)</span>
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={0.5}
                        value={track.fadeOut}
                        onChange={(e) => updateTrack(track.id, { fadeOut: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => updateTrack(track.id, { loop: !track.loop })}
                      className={`col-span-2 xs:col-span-1 min-h-[36px] inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded border ${
                        track.loop
                          ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-semibold'
                          : 'bg-[#080C17] border-white/[0.1] text-slate-400'
                      }`}
                    >
                      <Repeat className="h-3 w-3" />
                      Loop
                    </button>
                  </div>

                  {/* Ownership / License metadata per track */}
                  <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Ownership / License Type</span>
                      <select
                        value={track.ownershipType}
                        onChange={(e) =>
                          updateTrack(track.id, { ownershipType: e.target.value as AudioOwnershipType })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-slate-200"
                      >
                        {OWNERSHIP_LABELS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">License / Credit Note (Optional)</span>
                      <input
                        type="text"
                        value={track.licenseNote}
                        onChange={(e) => updateTrack(track.id, { licenseNote: e.target.value })}
                        placeholder="e.g. Self-composed / License ID #1234"
                        className="w-full px-2.5 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-slate-200"
                      />
                    </label>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Mix Export & Copyright Confirmation */}
      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
        {hasUnverifiedTrack && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            One or more active tracks are marked <strong>Unverified / Draft Only</strong>. Verify licensing or ownership before publishing externally.
          </div>
        )}

        <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={rightsConfirmed}
            onChange={(e) => setRightsConfirmed(e.target.checked)}
            className="mt-0.5 accent-amber-400"
          />
          <span>
            I confirm that all tracks included in this mix are my original recordings or properly licensed assets, and I understand that mixing audio does not bypass copyright rules or guarantee claim-free distribution.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={mixing || loadedTracks.length === 0 || !rightsConfirmed}
            onClick={() => void handleMixAudio()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40"
          >
            {mixing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sliders className="h-4 w-4" />}
            {mixing ? mixProgressMsg || 'Mixing Tracks...' : 'Create Combined Audio Mix (WAV)'}
          </button>
        </div>

        {mixedResult && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-300 break-words">
                Mix Ready: {mixedResult.fileName} ({formatBytes(mixedResult.blob.size)} · {formatTime(mixedResult.duration, true)})
              </span>
            </div>

            <audio src={mixedResult.url} controls className="w-full" />

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
              <a
                href={mixedResult.url}
                download={mixedResult.fileName}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
              >
                <Download className="h-4 w-4 shrink-0" />
                Download Mixed Audio (WAV)
              </a>
              <button
                type="button"
                onClick={() => {
                  const file = new File([mixedResult.blob], mixedResult.fileName, {
                    type: 'audio/wav',
                  });
                  void onSendMixToStudio(file, mixTitle);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/[0.1]"
              >
                <Film className="h-4 w-4 text-amber-400 shrink-0" />
                Make MP4 Video in Video Studio
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
