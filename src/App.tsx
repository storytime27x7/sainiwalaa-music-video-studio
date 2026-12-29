import { useCallback, useEffect, useRef, useState } from 'react';
import { AffiliateReelCreatorPage } from './components/AffiliateReelCreatorPage';
import { AudioMixerPage } from './components/AudioMixerPage';
import { DashboardPage } from './components/DashboardPage';
import { ExportModal } from './components/ExportModal';
import { HelpPage } from './components/HelpPage';
import { HotTemplatesPage } from './components/HotTemplatesPage';
import { InstagramPublishPage } from './components/InstagramPublishPage';
import { InstagramTemplatesPage } from './components/InstagramTemplatesPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MusicBundlePage } from './components/MusicBundlePage';
import { MusicLibraryPage } from './components/MusicLibraryPage';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import {
  ProductPostStudioPage,
  type ProductPostMusicReelPayload,
} from './components/ProductPostStudioPage';
import { ProjectsPage } from './components/ProjectsPage';
import { SettingsPage } from './components/SettingsPage';
import { ShayariReelCreatorPage } from './components/ShayariReelCreatorPage';
import { Sidebar } from './components/Sidebar';
import { StorageManagerPage } from './components/StorageManagerPage';
import { StudioWorkflow } from './components/StudioWorkflow';
import { TemplatesPage } from './components/TemplatesPage';
import { TermsOfServicePage } from './components/TermsOfServicePage';
import { TopBar } from './components/TopBar';
import { YouTubeUploadPage } from './components/YouTubeUploadPage';
import type {
  BgMusicConfig,
  CartoonDanceConfig,
  ExportLifecycleStatus,
  ExportedVideoResult,
  HotSlideTemplate,
  InstagramReelTemplate,
  LibrarySong,
  PageId,
  RenderJobRecord,
  SaveStateStatus,
  SfxConfig,
  StudioProject,
  StudioSettings,
  VideoEffectIntensity,
  VideoEffectPresetId,
  VideoTemplate,
  YouTubeAuthState,
} from './types/studio';
import {
  AudioStudioEngine,
  CompanionAudioPlayer,
  RECOMMENDED_MIX_VOLUMES,
  extractWaveformPeaks,
} from './utils/audioAnalysis';
import {
  loadBuiltInMusicManifest,
  loadBuiltInTrackAsset,
  type BuiltInAddProgressState,
  type BuiltInMusicTrack,
} from './utils/builtInMusicLibrary';
import { createDefaultHookConfig, inferHookCategoryFromTemplate } from './utils/hookEngine';
import {
  DEFAULT_SHORT_FORM_DURATION_SEC,
  applyShortFormDurationToProject,
} from './utils/shortFormDuration';
import { createSlideShowFromTemplate } from './utils/slideUtils';
import { deleteActiveJob, reconcileInterruptedJobsOnBoot } from './utils/jobStorage';
import { loadMusicLibrary, saveMusicLibrary } from './utils/libraryStorage';
import {
  clearAllProjectMedia,
  deleteAllMediaForProject,
  deleteProjectMediaSlot,
  listCategorizedMedia,
  loadCategorizedMedia,
  loadProjectMedia,
  saveCategorizedMedia,
  saveProjectMedia,
  type MediaSlot,
} from './utils/mediaStorage';
import {
  getUrlPathForPage,
  loadLastRoute,
  resolvePageFromLocation,
  resolveProjectIdFromLocation,
  saveLastRoute,
} from './utils/navigation';
import { scheduleBlobUrlRevoke, triggerMp4Download } from './utils/videoExporter';
import {
  createAffiliateProject,
  createDefaultTracks,
  createNewProject,
  createShayariProject,
  getActiveProjectId,
  loadProjectsFromStorage,
  loadSettingsFromStorage,
  saveProjectsToStorage,
  saveSettingsToStorage,
  setActiveProjectId,
  syncDynamicTimelineTracks,
} from './utils/projectStorage';
import { extractSongFilenameHints } from './utils/aiMusicAssistant';

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(() => loadSettingsFromStorage());
  const [projects, setProjects] = useState<StudioProject[]>(() => {
    const stored = loadProjectsFromStorage();
    return stored.length > 0 ? stored : [createNewProject('New Music Video')];
  });
  const [activeId, setActiveId] = useState<string>(() => {
    const stored = loadProjectsFromStorage();
    if (typeof window !== 'undefined') {
      const urlProjectId = resolveProjectIdFromLocation(
        window.location.search,
        window.location.hash,
      );
      if (urlProjectId && stored.some((p) => p.id === urlProjectId)) return urlProjectId;
      const lastRoute = loadLastRoute();
      if (lastRoute?.projectId && stored.some((p) => p.id === lastRoute.projectId)) {
        return lastRoute.projectId;
      }
    }
    const savedId = getActiveProjectId();
    if (savedId && stored.some((p) => p.id === savedId)) return savedId;
    return stored[0]?.id ?? '';
  });

  const resolvedActiveProject =
    projects.find((p) => p.id === activeId) ?? projects[0];

  const [librarySongs, setLibrarySongs] = useState<LibrarySong[]>(() => loadMusicLibrary());
  const [activePage, setActivePage] = useState<PageId>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    const hasExplicitRoute = Boolean(
      window.location.search.includes('page=') ||
        window.location.hash.replace(/^#\/?/, '').trim() ||
        (window.location.pathname && window.location.pathname !== '/'),
    );
    const urlPage = resolvePageFromLocation(
      window.location.pathname,
      window.location.hash,
      window.location.search,
    );
    if (hasExplicitRoute) return urlPage;
    const saved = loadLastRoute();
    return saved?.page ?? urlPage;
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveStateStatus>('idle');
  const [interruptedJobs, setInterruptedJobs] = useState<RenderJobRecord[]>([]);
  const [exportLifecycle, setExportLifecycle] = useState<ExportLifecycleStatus>('idle');
  const [exportLifecycleMsg, setExportLifecycleMsg] = useState<string | null>(null);
  const [exportLifecycleBannerDismissed, setExportLifecycleBannerDismissed] = useState(false);

  // Reconcile any browser-only render jobs interrupted by page refresh
  useEffect(() => {
    void reconcileInterruptedJobsOnBoot().then((list) => {
      if (list.length > 0) setInterruptedJobs(list);
    });
  }, []);

  const navigateToPage = useCallback(
    (nextPage: PageId, projectIdOverride?: string | null, opts?: { replace?: boolean }) => {
      const targetProjectId = projectIdOverride ?? resolvedActiveProject?.id ?? activeId ?? null;
      setActivePage(nextPage);
      saveLastRoute(nextPage, targetProjectId);
      if (typeof window !== 'undefined') {
        const targetPath = getUrlPathForPage(nextPage, targetProjectId);
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (currentUrl !== targetPath) {
          if (opts?.replace) {
            window.history.replaceState(
              { page: nextPage, projectId: targetProjectId },
              '',
              targetPath,
            );
          } else {
            window.history.pushState(
              { page: nextPage, projectId: targetProjectId },
              '',
              targetPath,
            );
          }
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [resolvedActiveProject?.id, activeId],
  );

  // Keep browser URL synced with restored route on initial boot (without adding duplicate history entries)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targetProjectId = resolvedActiveProject?.id ?? null;
    saveLastRoute(activePage, targetProjectId);
    const targetPath = getUrlPathForPage(activePage, targetProjectId);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== targetPath && !window.location.hash) {
      window.history.replaceState({ page: activePage, projectId: targetProjectId }, '', targetPath);
    }
    // Intentionally run once on boot to canonicalize restored route
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (ev: PopStateEvent) => {
      const state = ev.state as { page?: PageId; projectId?: string | null } | null;
      const nextPage =
        state?.page && typeof state.page === 'string'
          ? resolvePageFromLocation(window.location.pathname, window.location.hash, `?page=${state.page}`)
          : resolvePageFromLocation(
              window.location.pathname,
              window.location.hash,
              window.location.search,
            );
      const nextProjectId =
        state?.projectId ??
        resolveProjectIdFromLocation(window.location.search, window.location.hash);
      setActivePage(nextPage);
      if (nextProjectId && projects.some((p) => p.id === nextProjectId)) {
        setActiveId(nextProjectId);
        saveLastRoute(nextPage, nextProjectId);
      } else {
        saveLastRoute(nextPage, resolvedActiveProject?.id ?? null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [projects, resolvedActiveProject?.id]);

  // Warn user before refreshing or closing the tab while a browser-side render is active
  useEffect(() => {
    if (typeof window === 'undefined' || exportLifecycle !== 'exporting') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'A video export is currently running in this tab. Refreshing will stop it.';
      return e.returnValue;
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [exportLifecycle]);

  // Audio playback state
  const audioEngineRef = useRef<AudioStudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioStudioEngine();
  }
  const audioEngine = audioEngineRef.current;

  const companionAudioRef = useRef<CompanionAudioPlayer | null>(null);
  if (!companionAudioRef.current) {
    companionAudioRef.current = new CompanionAudioPlayer();
  }
  const companionAudio = companionAudioRef.current;

  const [bgMusicBuffer, setBgMusicBuffer] = useState<AudioBuffer | null>(null);
  const [sfxBuffer, setSfxBuffer] = useState<AudioBuffer | null>(null);
  const [bgmAddStatusMessage, setBgmAddStatusMessage] = useState<string | null>(null);
  const [bgmAddError, setBgmAddError] = useState<string | null>(null);
  const [bgmAddProgressState, setBgmAddProgressState] = useState<BuiltInAddProgressState>({
    trackId: null,
    phase: 'idle',
  });
  const bgmAddRequestIdRef = useRef(0);
  const bgmAddAbortRef = useRef<AbortController | null>(null);
  const builtInDecodedCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const inFlightBuiltInDecodesRef = useRef<Map<string, Promise<AudioBuffer>>>(new Map());
  const activeProjIdRef = useRef<string | undefined>(undefined);
  const playAttemptIdRef = useRef(0);
  const lastBgGainSigRef = useRef<string>('');
  const lastSfxGainSigRef = useRef<string>('');
  const [quickUndoStack, setQuickUndoStack] = useState<
    Array<{
      mainAudioMuted?: boolean;
      bgMusicConfig?: BgMusicConfig | null;
      sfxConfig?: SfxConfig | null;
      cartoonDanceConfig?: CartoonDanceConfig;
      videoEffectPresets?: StudioProject['videoEffectPresets'];
    }>
  >([]);

  const hydratedBlobUrlsRef = useRef<string[]>([]);
  const [hasAudioBuffer, setHasAudioBuffer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentAbsoluteTime, setCurrentAbsoluteTime] = useState(0);
  const [lastExportedVideo, setLastExportedVideo] = useState<ExportedVideoResult | null>(null);
  const lastExportedVideoUrlRef = useRef<string | null>(null);
  useEffect(() => {
    lastExportedVideoUrlRef.current = lastExportedVideo?.url ?? null;
  }, [lastExportedVideo]);

  // Recover the most recent exported MP4 from IndexedDB after a page refresh
  useEffect(() => {
    let cancelled = false;
    void listCategorizedMedia('exported').then((records) => {
      if (cancelled || records.length === 0) return;
      const latest = records[0];
      if (!(latest.blob instanceof Blob) || latest.blob.size === 0) return;
      setLastExportedVideo((prev) => {
        if (prev) return prev;
        const recoveredUrl = URL.createObjectURL(latest.blob);
        const dimMatch = latest.fileName.match(/(\d{3,4})x(\d{3,4})/);
        const width = dimMatch ? Number(dimMatch[1]) : 1080;
        const height = dimMatch ? Number(dimMatch[2]) : 1920;
        setExportLifecycle('recovery');
        setExportLifecycleMsg(`Recovered last export: ${latest.fileName}`);
        setExportLifecycleBannerDismissed(false);
        return {
          blob: latest.blob,
          url: recoveredUrl,
          fileName: latest.fileName,
          sizeBytes: latest.sizeBytes || latest.blob.size,
          width,
          height,
          fps: 30,
          duration: 0,
          mimeType: latest.mimeType || 'video/mp4',
          codecValidated: true,
          renderTimeSeconds: 0,
          mergedSingleFile: true,
        };
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [youtubeAuth, setYoutubeAuth] = useState<YouTubeAuthState>({
    accessToken: null,
    expiresAt: null,
    channelTitle: null,
    channelId: null,
  });

  useEffect(() => {
    saveMusicLibrary(librarySongs);
  }, [librarySongs]);

  const revokeHydratedUrls = useCallback(() => {
    for (const url of hydratedBlobUrlsRef.current) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    hydratedBlobUrlsRef.current = [];
  }, []);

  // Sync activeId if initial was empty
  useEffect(() => {
    if (resolvedActiveProject && activeId !== resolvedActiveProject.id) {
      setActiveId(resolvedActiveProject.id);
    }
  }, [resolvedActiveProject, activeId]);

  // Debounced autosave with honest Saved / Saving / Failed / Quota Exceeded indicator
  useEffect(() => {
    if (resolvedActiveProject) {
      setActiveProjectId(resolvedActiveProject.id);
    }
    if (!settings.autoSaveLocal) return;
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      const res = saveProjectsToStorage(projects);
      if (res.ok) {
        setSaveState('saved');
      } else if (res.quotaExceeded) {
        setSaveState('quota-exceeded');
      } else {
        setSaveState('failed');
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [projects, resolvedActiveProject, settings.autoSaveLocal]);

  // Hydrate saved IndexedDB media (audio, logo, background image/video) for the active project on boot or project switch
  const activeProjId = resolvedActiveProject?.id;
  activeProjIdRef.current = activeProjId;
  useEffect(() => {
    if (!activeProjId) return;
    let cancelled = false;
    // Cancel any in-flight BGM add from the previous project so it never overwrites or stays stuck
    bgmAddAbortRef.current?.abort();
    bgmAddAbortRef.current = null;
    const hydrateReqSnapshot = ++bgmAddRequestIdRef.current;
    setBgmAddStatusMessage(null);
    setBgmAddError(null);
    setBgmAddProgressState({ trackId: null, phase: 'idle' });

    const hydrateMedia = async () => {
      revokeHydratedUrls();

      const [savedAudio, savedBgMusic, savedSfx, savedLogo, savedBgImg, savedBgVid] = await Promise.all([
        loadProjectMedia(activeProjId, 'audio'),
        loadProjectMedia(activeProjId, 'bgMusic'),
        loadProjectMedia(activeProjId, 'sfx'),
        loadProjectMedia(activeProjId, 'logo'),
        loadProjectMedia(activeProjId, 'bgImage'),
        loadProjectMedia(activeProjId, 'bgVideo'),
      ]);
      if (cancelled) return;

      // Never wipe a BGM track the user just manually added while IndexedDB reads were settling
      if (hydrateReqSnapshot === bgmAddRequestIdRef.current) {
        companionAudio.setBgBuffer(null);
        setBgMusicBuffer(null);
      }
      companionAudio.setSfxBuffer(null);
      setSfxBuffer(null);

      const projMeta = projects.find((p) => p.id === activeProjId);
      const savedBgCfg = projMeta?.bgMusicConfig;
      if (savedBgMusic && savedBgCfg?.source !== 'builtin') {
        try {
          const bgFile = new File([savedBgMusic.blob], savedBgMusic.fileName, {
            type: savedBgMusic.mimeType || 'audio/mpeg',
          });
          const bgBuf = await audioEngine.decodeFileStandalone(bgFile);
          if (!cancelled && hydrateReqSnapshot === bgmAddRequestIdRef.current) {
            companionAudio.attachContext(audioEngine.getAudioContext());
            companionAudio.setBgBuffer(bgBuf);
            setBgMusicBuffer(bgBuf);
          }
        } catch {
          // Ignore corrupt/unplayable cached bgMusic gracefully
        }
      } else if (hydrateReqSnapshot === bgmAddRequestIdRef.current) {
        // Hydrate built-in BGM from decoded buffer cache / persistent Cache Storage (never duplicated in IndexedDB)
        const bgCfg = savedBgCfg;
        if (bgCfg?.source === 'builtin' && bgCfg.builtInTrackId) {
          try {
            let track: BuiltInMusicTrack | null = bgCfg.builtInFilePath
              ? {
                  id: bgCfg.builtInTrackId,
                  title: bgCfg.fileName,
                  artist: bgCfg.artist,
                  filePath: bgCfg.builtInFilePath,
                  mimeType: bgCfg.mimeType || 'audio/mpeg',
                }
              : null;
            if (!track) {
              const manifest = await loadBuiltInMusicManifest(fetch, undefined, {
                skipHeadProbes: true,
              });
              track = manifest.playable.find((t) => t.id === bgCfg.builtInTrackId) ?? null;
            }
            if (track && !cancelled && hydrateReqSnapshot === bgmAddRequestIdRef.current) {
              const cachedBuf = builtInDecodedCacheRef.current.get(track.id);
              let bgBuf = cachedBuf ?? null;
              if (bgBuf) {
                builtInDecodedCacheRef.current.delete(track.id);
                builtInDecodedCacheRef.current.set(track.id, bgBuf);
              } else {
                const pendingDecode = inFlightBuiltInDecodesRef.current.get(track.id);
                if (pendingDecode) {
                  bgBuf = await pendingDecode;
                } else {
                  const decodePromise = (async () => {
                    const { file } = await loadBuiltInTrackAsset(track!);
                    const decoded = await audioEngine.decodeFileStandalone(file);
                    builtInDecodedCacheRef.current.set(track!.id, decoded);
                    while (builtInDecodedCacheRef.current.size > 6) {
                      const oldestId = builtInDecodedCacheRef.current.keys().next().value;
                      if (oldestId === undefined) break;
                      builtInDecodedCacheRef.current.delete(oldestId);
                    }
                    return decoded;
                  })();
                  inFlightBuiltInDecodesRef.current.set(track.id, decodePromise);
                  try {
                    bgBuf = await decodePromise;
                  } finally {
                    if (inFlightBuiltInDecodesRef.current.get(track.id) === decodePromise) {
                      inFlightBuiltInDecodesRef.current.delete(track.id);
                    }
                  }
                }
              }
              if (!cancelled && hydrateReqSnapshot === bgmAddRequestIdRef.current && bgBuf) {
                companionAudio.attachContext(audioEngine.getAudioContext());
                companionAudio.setBgBuffer(bgBuf);
                setBgMusicBuffer(bgBuf);
              }
            }
          } catch {
            // Leave UI honest (Not connected — click Add to Video to reconnect)
          }
        }
      }

      if (savedSfx) {
        try {
          const sfxFile = new File([savedSfx.blob], savedSfx.fileName, {
            type: savedSfx.mimeType || 'audio/mpeg',
          });
          const sfxBuf = await audioEngine.decodeFileStandalone(sfxFile);
          if (!cancelled) {
            companionAudio.attachContext(audioEngine.getAudioContext());
            companionAudio.setSfxBuffer(sfxBuf);
            setSfxBuffer(sfxBuf);
          }
        } catch {
          // Ignore corrupt/unplayable cached sfx gracefully
        }
      }

      if (savedAudio) {
        try {
          const audioFile = new File([savedAudio.blob], savedAudio.fileName, {
            type: savedAudio.mimeType || 'audio/mpeg',
          });
          const buffer = await audioEngine.loadFile(audioFile);
          if (cancelled) return;

          setHasAudioBuffer(true);
          setIsPlaying(false);

          setProjects((prevList) =>
            prevList.map((proj) => {
              if (proj.id !== activeProjId) return proj;
              const trimStart = proj.audioMeta
                ? Math.max(0, Math.min(proj.audioMeta.trimStart, buffer.duration - 0.25))
                : 0;
              const trimEnd = proj.audioMeta
                ? Math.max(trimStart + 0.25, Math.min(proj.audioMeta.trimEnd, buffer.duration))
                : buffer.duration;
              const vol = proj.audioMeta?.volume ?? 0.9;
              const audioEnabled = proj.tracks.find((t) => t.id === 'audio')?.enabled ?? true;
              audioEngine.setTrimBounds(trimStart, trimEnd);
              audioEngine.setVolume(audioEnabled ? vol : 0);
              setCurrentAbsoluteTime(trimStart);
              return proj;
            }),
          );
        } catch {
          // Ignore corrupt/unplayable cached audio gracefully
        }
      }

      if (savedLogo || savedBgImg || savedBgVid) {
        const logoUrl = savedLogo ? URL.createObjectURL(savedLogo.blob) : null;
        const bgImgUrl = savedBgImg ? URL.createObjectURL(savedBgImg.blob) : null;
        const bgVidUrl = savedBgVid ? URL.createObjectURL(savedBgVid.blob) : null;
        if (logoUrl) hydratedBlobUrlsRef.current.push(logoUrl);
        if (bgImgUrl) hydratedBlobUrlsRef.current.push(bgImgUrl);
        if (bgVidUrl) hydratedBlobUrlsRef.current.push(bgVidUrl);

        setProjects((prevList) =>
          prevList.map((proj) => {
            if (proj.id !== activeProjId) return proj;
            return {
              ...proj,
              logo: logoUrl
                ? { ...proj.logo, dataUrl: logoUrl, fileName: savedLogo?.fileName ?? proj.logo.fileName }
                : proj.logo,
              background: {
                ...proj.background,
                imageUrl: bgImgUrl ?? proj.background.imageUrl,
                imageName: savedBgImg?.fileName ?? proj.background.imageName,
                videoUrl: bgVidUrl ?? proj.background.videoUrl,
                videoName: savedBgVid?.fileName ?? proj.background.videoName,
              },
            };
          }),
        );
      }
    };

    void hydrateMedia();
    return () => {
      cancelled = true;
    };
  }, [activeProjId, audioEngine, companionAudio, revokeHydratedUrls]);

  // Wire audio engine ended callback & timer polling while playing
  useEffect(() => {
    audioEngine.onEnded(() => {
      companionAudio.stopAll();
      setIsPlaying(false);
      const trimStart = resolvedActiveProject?.audioMeta?.trimStart ?? 0;
      setCurrentAbsoluteTime(trimStart);
    });
  }, [audioEngine, companionAudio, resolvedActiveProject?.audioMeta?.trimStart]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const poll = () => {
      setCurrentAbsoluteTime(audioEngine.getCurrentAbsoluteTime());
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, audioEngine]);

  // Keep live audio engine volume synced with Audio Track visibility toggle & mainAudioMuted
  const audioTrackEnabled =
    resolvedActiveProject.tracks.find((t) => t.id === 'audio')?.enabled ?? true;
  const activeVolume = resolvedActiveProject.audioMeta?.volume ?? 0.9;
  const mainAudioMuted = Boolean(resolvedActiveProject.mainAudioMuted);
  useEffect(() => {
    audioEngine.setVolume(audioTrackEnabled && !mainAudioMuted ? activeVolume : 0);
  }, [audioEngine, audioTrackEnabled, mainAudioMuted, activeVolume]);

  // Keep companion BG Music & SFX live gains synced ONLY when gain/mute/enabled actually changes
  // (avoids canceling active fade-in/fade-out ramps on unrelated project/track updates)
  useEffect(() => {
    const bgCfg = resolvedActiveProject.bgMusicConfig;
    if (bgCfg) {
      const trackOn =
        resolvedActiveProject.tracks.find((t) => t.id === 'bgMusic')?.enabled ?? true;
      const sig = `${bgCfg.volume}|${bgCfg.muted}|${bgCfg.enabled}|${trackOn}`;
      if (sig !== lastBgGainSigRef.current) {
        lastBgGainSigRef.current = sig;
        companionAudio.updateBgVolume(bgCfg.volume, bgCfg.muted, bgCfg.enabled && trackOn);
      }
    } else {
      lastBgGainSigRef.current = '';
    }
    const sfxCfg = resolvedActiveProject.sfxConfig;
    if (sfxCfg) {
      const sfxTrackOn =
        resolvedActiveProject.tracks.find((t) => t.id === 'sfx')?.enabled ?? true;
      const sfxSig = `${sfxCfg.volume}|${sfxCfg.muted}|${sfxCfg.enabled}|${sfxTrackOn}`;
      if (sfxSig !== lastSfxGainSigRef.current) {
        lastSfxGainSigRef.current = sfxSig;
        companionAudio.updateSfxVolume(sfxCfg.volume, sfxCfg.muted, sfxCfg.enabled && sfxTrackOn);
      }
    } else {
      lastSfxGainSigRef.current = '';
    }
  }, [companionAudio, resolvedActiveProject.bgMusicConfig, resolvedActiveProject.sfxConfig, resolvedActiveProject.tracks]);

  // Dispose audio engine & object URLs on unmount
  useEffect(() => {
    return () => {
      companionAudio.stopAll();
      audioEngine.dispose();
      revokeHydratedUrls();
      if (lastExportedVideoUrlRef.current) {
        scheduleBlobUrlRevoke(lastExportedVideoUrlRef.current, 60_000);
      }
    };
  }, [audioEngine, companionAudio, revokeHydratedUrls]);

  const updateActiveProject = useCallback(
    (updater: (prev: StudioProject) => StudioProject) => {
      setProjects((prevList) =>
        prevList.map((proj) =>
          proj.id === resolvedActiveProject.id
            ? { ...updater(proj), updatedAt: new Date().toISOString() }
            : proj,
        ),
      );
    },
    [resolvedActiveProject.id],
  );

  const handleSaveMediaFile = useCallback(
    (slot: MediaSlot, file: File | null) => {
      const pid = resolvedActiveProject.id;
      if (!file) {
        void deleteProjectMediaSlot(pid, slot);
      } else {
        void saveProjectMedia(pid, slot, file, file.name);
      }
    },
    [resolvedActiveProject.id],
  );

  const handleUploadAudio = async (
    file: File,
    extraMeta?: { songBoundaries?: number[]; songLabels?: string[] },
  ) => {
    const buffer = await audioEngine.loadFile(file);
    const channelData = buffer.getChannelData(0);
    const peaks = extractWaveformPeaks(channelData, 220);
    const duration = buffer.duration;

    audioEngine.setTrimBounds(0, duration);
    const baseVol = resolvedActiveProject.audioMeta?.volume ?? RECOMMENDED_MIX_VOLUMES.main;
    audioEngine.setVolume(audioTrackEnabled ? baseVol : 0);
    setHasAudioBuffer(true);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);

    if (settings.autoSaveLocal) {
      void saveProjectMedia(resolvedActiveProject.id, 'audio', file, file.name);
    }

    updateActiveProject((p) => {
      const isDifferentSong =
        !p.audioMeta ||
        p.audioMeta.fileName !== file.name ||
        p.audioMeta.fileSize !== file.size;
      const inferredTitle = extractSongFilenameHints(file.name);
      return {
        ...p,
        audioMeta: {
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || 'audio/mpeg',
          duration,
          sampleRate: buffer.sampleRate,
          channels: buffer.numberOfChannels,
          trimStart: 0,
          trimEnd: duration,
          volume: p.audioMeta?.volume ?? RECOMMENDED_MIX_VOLUMES.main,
          peaks,
          songBoundaries: extraMeta?.songBoundaries,
          songLabels: extraMeta?.songLabels,
        },
        // Never reuse previous song's AI metadata, fake credits, or old lyrics
        aiMetadata: isDifferentSong ? undefined : p.aiMetadata,
        textOverlay: isDifferentSong
          ? {
              ...p.textOverlay,
              title: inferredTitle,
              artist: '',
              album: '',
              subtitle: '',
            }
          : p.textOverlay,
        captions: isDifferentSong ? [] : p.captions,
        tracks: createDefaultTracks(duration),
      };
    });
  };

  const handleRemoveAudio = () => {
    audioEngine.clear();
    setHasAudioBuffer(false);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);
    void deleteProjectMediaSlot(resolvedActiveProject.id, 'audio');
    updateActiveProject((p) => ({
      ...p,
      audioMeta: null,
      aiMetadata: undefined,
      textOverlay: {
        ...p.textOverlay,
        title:
          /^(midnight echoes|untitled)$/i.test((p.textOverlay.title || '').trim())
            ? ''
            : p.textOverlay.title,
        artist:
          /^(sainiwalaa studio session)$/i.test((p.textOverlay.artist || '').trim())
            ? ''
            : p.textOverlay.artist,
        album:
          /^(acoustic sessions vol\. i)$/i.test((p.textOverlay.album || '').trim())
            ? ''
            : p.textOverlay.album,
      },
      tracks: createDefaultTracks(180),
    }));
  };

  const pushQuickUndo = useCallback((proj: StudioProject) => {
    setQuickUndoStack((prev) => [
      ...prev.slice(-14),
      {
        mainAudioMuted: proj.mainAudioMuted,
        bgMusicConfig: proj.bgMusicConfig ? { ...proj.bgMusicConfig } : proj.bgMusicConfig,
        sfxConfig: proj.sfxConfig ? { ...proj.sfxConfig } : proj.sfxConfig,
        cartoonDanceConfig: proj.cartoonDanceConfig
          ? { ...proj.cartoonDanceConfig }
          : undefined,
        videoEffectPresets: proj.videoEffectPresets
          ? {
              activePresets: [...proj.videoEffectPresets.activePresets],
              intensity: proj.videoEffectPresets.intensity,
            }
          : undefined,
      },
    ]);
  }, []);

  const handleUndoQuickEdit = useCallback(() => {
    setQuickUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      updateActiveProject((p) => {
        const dur = p.audioMeta
          ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart)
          : 180;
        const next: StudioProject = {
          ...p,
          mainAudioMuted: last.mainAudioMuted,
          bgMusicConfig: last.bgMusicConfig,
          sfxConfig: last.sfxConfig,
          cartoonDanceConfig: last.cartoonDanceConfig,
          videoEffectPresets: last.videoEffectPresets,
        };
        return { ...next, tracks: syncDynamicTimelineTracks(next, dur) };
      });
      return prev.slice(0, -1);
    });
  }, [updateActiveProject]);

  const startCompanionForTime = (
    absTimeSec: number,
    proj: StudioProject,
    options?: { crossfadeInMs?: number },
  ) => {
    const trimStart = proj.audioMeta?.trimStart ?? 0;
    const trimEnd = proj.audioMeta?.trimEnd ?? Math.max(trimStart + 1, audioEngine.getBuffer()?.duration ?? 90);
    const totalDur = Math.max(0.5, trimEnd - trimStart);
    const relTime = Math.max(0, absTimeSec - trimStart);
    const bgTrackOn = proj.tracks.find((t) => t.id === 'bgMusic')?.enabled ?? true;
    const effectiveBgConfig = proj.bgMusicConfig
      ? { ...proj.bgMusicConfig, enabled: proj.bgMusicConfig.enabled && bgTrackOn }
      : undefined;
    companionAudio.attachContext(audioEngine.getAudioContext());
    companionAudio.startSynced({
      timelineSec: relTime,
      totalDurationSec: totalDur,
      bgConfig: effectiveBgConfig,
      sfxConfig: proj.sfxConfig,
      crossfadeInMs: options?.crossfadeInMs,
    });
  };

  // Single shared Audio Engine connection pipeline used by PC Upload, Local Library, and Built-in Library
  const connectDecodedBgBuffer = (params: {
    buf: AudioBuffer;
    targetProjectId: string;
    fileName: string;
    artist?: string;
    fileSize: number;
    mimeType: string;
    source: BgMusicConfig['source'];
    builtInTrackId?: string;
    builtInFilePath?: string;
    librarySongId?: string;
    libraryMediaKey?: string;
  }) => {
    const {
      buf,
      targetProjectId,
      fileName,
      artist,
      fileSize,
      mimeType,
      source,
      builtInTrackId,
      builtInFilePath,
      librarySongId,
      libraryMediaKey,
    } = params;
    const ctx = audioEngine.getAudioContext();
    const shouldCrossfade = isPlaying && companionAudio.isBgActive();
    companionAudio.attachContext(ctx);
    companionAudio.setBgBuffer(buf, shouldCrossfade ? { crossfadeMs: 80 } : undefined);
    if (!companionAudio.isBgReady()) {
      throw new Error(`Could not connect "${fileName}" to the Audio Engine.`);
    }
    setBgMusicBuffer(buf);
    setBgmAddError(null);

    const prevBg = resolvedActiveProject.bgMusicConfig;
    const syncedNextCfg: BgMusicConfig = {
      enabled: true,
      fileName,
      ...(artist ? { artist } : {}),
      fileSize: Math.max(0, fileSize),
      mimeType,
      duration: buf.duration,
      trimStart: 0,
      trimEnd: buf.duration,
      volume: prevBg?.volume ?? RECOMMENDED_MIX_VOLUMES.bgm,
      muted: prevBg ? Boolean(prevBg.muted) : false,
      loop: prevBg?.loop ?? true,
      fadeIn: prevBg?.fadeIn ?? 1.5,
      fadeOut: prevBg?.fadeOut ?? 2.0,
      source,
      ...(builtInTrackId ? { builtInTrackId } : {}),
      ...(builtInFilePath ? { builtInFilePath } : {}),
      ...(librarySongId ? { librarySongId } : {}),
      ...(libraryMediaKey ? { libraryMediaKey } : {}),
    };
    const baseDur = resolvedActiveProject.audioMeta
      ? Math.max(0.5, resolvedActiveProject.audioMeta.trimEnd - resolvedActiveProject.audioMeta.trimStart)
      : 180;
    const syncedNextTracks = syncDynamicTimelineTracks(
      { ...resolvedActiveProject, bgMusicConfig: syncedNextCfg },
      baseDur,
    );
    const bgTrackOn = syncedNextTracks.find((t) => t.id === 'bgMusic')?.enabled ?? true;
    lastBgGainSigRef.current = `${syncedNextCfg.volume}|${syncedNextCfg.muted}|${syncedNextCfg.enabled}|${bgTrackOn}`;

    pushQuickUndo(resolvedActiveProject);
    updateActiveProject((p) => {
      if (p.id !== targetProjectId) return p;
      const nextCfg: BgMusicConfig = {
        ...syncedNextCfg,
        volume: p.bgMusicConfig?.volume ?? RECOMMENDED_MIX_VOLUMES.bgm,
        muted: p.bgMusicConfig ? Boolean(p.bgMusicConfig.muted) : false,
        loop: p.bgMusicConfig?.loop ?? true,
        fadeIn: p.bgMusicConfig?.fadeIn ?? 1.5,
        fadeOut: p.bgMusicConfig?.fadeOut ?? 2.0,
      };
      const dur = p.audioMeta ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart) : 180;
      const next = { ...p, bgMusicConfig: nextCfg };
      return { ...next, tracks: syncDynamicTimelineTracks(next, dur) };
    });

    if (isPlaying) {
      startCompanionForTime(
        audioEngine.getCurrentAbsoluteTime(),
        {
          ...resolvedActiveProject,
          bgMusicConfig: syncedNextCfg,
          tracks: syncedNextTracks,
        },
        shouldCrossfade ? { crossfadeInMs: 80 } : undefined,
      );
    }
  };

  const handleUploadBgMusic = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.mp3') && !ext.endsWith('.wav') && !file.type.includes('mpeg') && !file.type.includes('wav')) {
      const msg = 'Please upload an MP3 or WAV audio file for background music.';
      setBgmAddError(msg);
      throw new Error(msg);
    }
    bgmAddAbortRef.current?.abort();
    bgmAddAbortRef.current = null;
    const requestId = ++bgmAddRequestIdRef.current;
    const targetProjectId = resolvedActiveProject.id;
    setBgmAddError(null);
    setBgmAddProgressState({ trackId: '__upload__', phase: 'decoding' });
    setBgmAddStatusMessage(`Decoding "${file.name}"...`);
    try {
      const buf = await audioEngine.decodeFileStandalone(file);
      if (requestId !== bgmAddRequestIdRef.current || activeProjIdRef.current !== targetProjectId) {
        return;
      }
      setBgmAddProgressState({ trackId: '__upload__', phase: 'connecting' });
      setBgmAddStatusMessage(`Connecting "${file.name}" to Audio Engine...`);
      if (settings.autoSaveLocal) {
        void saveProjectMedia(targetProjectId, 'bgMusic', file, file.name);
      }
      connectDecodedBgBuffer({
        buf,
        targetProjectId,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'audio/mpeg',
        source: 'upload',
      });
      if (requestId === bgmAddRequestIdRef.current) {
        setBgmAddStatusMessage(null);
        setBgmAddProgressState({ trackId: null, phase: 'idle' });
      }
    } catch (err) {
      if (requestId === bgmAddRequestIdRef.current) {
        const msg = err instanceof Error ? err.message : 'Could not load background music file.';
        setBgmAddError(msg);
        setBgmAddStatusMessage(null);
        setBgmAddProgressState({ trackId: null, phase: 'idle' });
      }
      throw err;
    }
  };

  const handleSelectLibraryBgMusic = async (song: LibrarySong) => {
    const record = await loadCategorizedMedia(song.mediaKey);
    if (!record) {
      const msg = `Audio file for "${song.name}" was not found in browser storage.`;
      setBgmAddError(msg);
      throw new Error(msg);
    }
    bgmAddAbortRef.current?.abort();
    bgmAddAbortRef.current = null;
    const requestId = ++bgmAddRequestIdRef.current;
    const targetProjectId = resolvedActiveProject.id;
    setBgmAddError(null);
    setBgmAddProgressState({ trackId: song.id, phase: 'decoding' });
    setBgmAddStatusMessage(`Decoding "${song.name}"...`);
    try {
      const file = new File([record.blob], song.fileName, { type: song.mimeType || 'audio/mpeg' });
      const buf = await audioEngine.decodeFileStandalone(file);
      if (requestId !== bgmAddRequestIdRef.current || activeProjIdRef.current !== targetProjectId) {
        return;
      }
      setBgmAddProgressState({ trackId: song.id, phase: 'connecting' });
      setBgmAddStatusMessage(`Connecting "${song.name}" to Audio Engine...`);
      if (settings.autoSaveLocal) {
        void saveProjectMedia(targetProjectId, 'bgMusic', file, file.name);
      }
      connectDecodedBgBuffer({
        buf,
        targetProjectId,
        fileName: song.name,
        fileSize: song.fileSize,
        mimeType: song.mimeType || 'audio/mpeg',
        source: 'library',
        librarySongId: song.id,
        libraryMediaKey: song.mediaKey,
      });
      if (requestId === bgmAddRequestIdRef.current) {
        setBgmAddStatusMessage(null);
        setBgmAddProgressState({ trackId: null, phase: 'idle' });
      }
    } catch (err) {
      if (requestId === bgmAddRequestIdRef.current) {
        const msg = err instanceof Error ? err.message : 'Could not load song from Music Library.';
        setBgmAddError(msg);
        setBgmAddStatusMessage(null);
        setBgmAddProgressState({ trackId: null, phase: 'idle' });
      }
      throw err;
    }
  };

  const handleSelectBuiltInBgMusic = async (track: BuiltInMusicTrack) => {
    // Skip redundant fetch/decode if this exact track is already connected to the Audio Engine
    if (
      companionAudio.isBgReady() &&
      resolvedActiveProject.bgMusicConfig?.source === 'builtin' &&
      resolvedActiveProject.bgMusicConfig?.builtInTrackId === track.id
    ) {
      setBgmAddStatusMessage(null);
      return;
    }

    // Cancel any previous in-flight built-in BGM add to prevent duplicate loads or race overwrites
    bgmAddAbortRef.current?.abort();
    const controller = new AbortController();
    bgmAddAbortRef.current = controller;
    const requestId = ++bgmAddRequestIdRef.current;
    const targetProjectId = resolvedActiveProject.id;

    try {
      // 1. Check in-memory decoded AudioBuffer cache first (0ms network, 0ms decode!)
      let buf = builtInDecodedCacheRef.current.get(track.id) ?? null;
      let resolvedFileSize = buf ? (resolvedActiveProject.bgMusicConfig?.fileSize ?? 0) : 0;
      let resolvedMimeType = track.mimeType || 'audio/mpeg';

      if (buf) {
        // Refresh LRU order
        builtInDecodedCacheRef.current.delete(track.id);
        builtInDecodedCacheRef.current.set(track.id, buf);
        setBgmAddProgressState({ trackId: track.id, phase: 'connecting' });
        setBgmAddStatusMessage(`Connecting cached "${track.title}" to Audio Engine...`);
      } else {
        const pendingDecode = inFlightBuiltInDecodesRef.current.get(track.id);
        if (pendingDecode) {
          setBgmAddProgressState({ trackId: track.id, phase: 'decoding' });
          setBgmAddStatusMessage(`Decoding "${track.title}"...`);
          buf = await pendingDecode;
          if (requestId !== bgmAddRequestIdRef.current || controller.signal.aborted || activeProjIdRef.current !== targetProjectId) {
            throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
          }
        } else {
          // 2. Check memory File cache -> persistent Cache Storage -> deduplicated static /music/... URL
          let activePhase: 'memory' | 'cache' | 'network' = 'cache';
          const asset = await loadBuiltInTrackAsset(track, fetch, {
            signal: controller.signal,
            onPhase: (phase) => {
              activePhase = phase;
              if (requestId !== bgmAddRequestIdRef.current) return;
              if (phase === 'network') {
                setBgmAddProgressState({ trackId: track.id, phase: 'loading-first-time' });
                setBgmAddStatusMessage(`Loading first time: "${track.title}"...`);
              } else {
                setBgmAddProgressState({ trackId: track.id, phase: 'decoding' });
                setBgmAddStatusMessage(`Loading cached "${track.title}"...`);
              }
            },
            onProgress: (loadedBytes, totalBytes) => {
              if (requestId !== bgmAddRequestIdRef.current) return;
              if (activePhase !== 'network') return;
              const loadedMb = (loadedBytes / (1024 * 1024)).toFixed(1);
              if (totalBytes > 0) {
                const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
                setBgmAddStatusMessage(`Loading first time: "${track.title}" (${loadedMb} / ${totalMb} MB)...`);
              } else {
                setBgmAddStatusMessage(`Loading first time: "${track.title}" (${loadedMb} MB)...`);
              }
            },
          });
          if (requestId !== bgmAddRequestIdRef.current || controller.signal.aborted || activeProjIdRef.current !== targetProjectId) {
            throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
          }

          resolvedFileSize = asset.file.size;
          resolvedMimeType = asset.file.type || track.mimeType || 'audio/mpeg';

          setBgmAddProgressState({ trackId: track.id, phase: 'decoding' });
          setBgmAddStatusMessage(
            asset.source === 'cache' || asset.source === 'memory'
              ? `Decoding cached "${track.title}"...`
              : `Decoding "${track.title}"...`,
          );
          const decodePromise = audioEngine.decodeFileStandalone(asset.file, {
            signal: controller.signal,
          });
          inFlightBuiltInDecodesRef.current.set(track.id, decodePromise);
          try {
            buf = await decodePromise;
          } finally {
            if (inFlightBuiltInDecodesRef.current.get(track.id) === decodePromise) {
              inFlightBuiltInDecodesRef.current.delete(track.id);
            }
          }
          if (requestId !== bgmAddRequestIdRef.current || controller.signal.aborted || activeProjIdRef.current !== targetProjectId) {
            throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
          }

          // Keep up to 6 decoded built-in AudioBuffers in memory for instant re-add / switching
          builtInDecodedCacheRef.current.set(track.id, buf);
          while (builtInDecodedCacheRef.current.size > 6) {
            const oldestId = builtInDecodedCacheRef.current.keys().next().value;
            if (oldestId === undefined) break;
            builtInDecodedCacheRef.current.delete(oldestId);
          }
        }
      }

      if (activeProjIdRef.current !== targetProjectId || requestId !== bgmAddRequestIdRef.current) {
        throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
      }

      setBgmAddProgressState({ trackId: track.id, phase: 'connecting' });
      setBgmAddStatusMessage(`Connecting "${track.title}" to Audio Engine...`);
      // Do NOT duplicate bundled built-in MP3 bytes into IndexedDB; remove any prior uploaded slot
      void deleteProjectMediaSlot(targetProjectId, 'bgMusic').catch(() => {});

      connectDecodedBgBuffer({
        buf,
        targetProjectId,
        fileName: track.title,
        artist: track.artist,
        fileSize: resolvedFileSize,
        mimeType: resolvedMimeType,
        source: 'builtin',
        builtInTrackId: track.id,
        builtInFilePath: track.filePath,
      });

      if (requestId === bgmAddRequestIdRef.current) {
        setBgmAddStatusMessage(null);
        setBgmAddError(null);
        setBgmAddProgressState({ trackId: null, phase: 'idle' });
      }
    } catch (err) {
      const isAbort =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      if (requestId === bgmAddRequestIdRef.current) {
        if (!isAbort) {
          setBgmAddError(
            err instanceof Error ? err.message : `Could not add "${track.title}".`,
          );
        }
        setBgmAddStatusMessage(null);
        setBgmAddProgressState({ trackId: null, phase: 'idle' });
      }
      throw err;
    } finally {
      if (bgmAddAbortRef.current === controller) {
        bgmAddAbortRef.current = null;
      }
    }
  };

  const handleRemoveBgMusic = () => {
    bgmAddAbortRef.current?.abort();
    bgmAddAbortRef.current = null;
    bgmAddRequestIdRef.current += 1;
    setBgmAddStatusMessage(null);
    setBgmAddError(null);
    setBgmAddProgressState({ trackId: null, phase: 'idle' });
    lastBgGainSigRef.current = '';
    pushQuickUndo(resolvedActiveProject);
    companionAudio.setBgBuffer(null);
    setBgMusicBuffer(null);
    void deleteProjectMediaSlot(resolvedActiveProject.id, 'bgMusic');
    updateActiveProject((p) => {
      const dur = p.audioMeta ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart) : 180;
      const next = { ...p, bgMusicConfig: null };
      return { ...next, tracks: syncDynamicTimelineTracks(next, dur) };
    });
  };

  const handleUpdateBgMusicConfig = (patch: Partial<BgMusicConfig>) => {
    const baseCfg = resolvedActiveProject.bgMusicConfig;
    const nextCfgForEngine = baseCfg ? { ...baseCfg, ...patch } : null;
    const dur = resolvedActiveProject.audioMeta
      ? Math.max(0.5, resolvedActiveProject.audioMeta.trimEnd - resolvedActiveProject.audioMeta.trimStart)
      : 180;
    const nextTracksForEngine = nextCfgForEngine
      ? syncDynamicTimelineTracks({ ...resolvedActiveProject, bgMusicConfig: nextCfgForEngine }, dur)
      : resolvedActiveProject.tracks;

    updateActiveProject((p) => {
      if (!p.bgMusicConfig) return p;
      const nextCfg = { ...p.bgMusicConfig, ...patch };
      const pDur = p.audioMeta ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart) : 180;
      const next = { ...p, bgMusicConfig: nextCfg };
      return { ...next, tracks: syncDynamicTimelineTracks(next, pDur) };
    });

    // Immediately apply gain update using the FRESH enabled/muted state (avoids stale tracks bug on unmute!)
    if (nextCfgForEngine && ('volume' in patch || 'muted' in patch || 'enabled' in patch)) {
      const bgTrackOn = nextTracksForEngine.find((t) => t.id === 'bgMusic')?.enabled ?? true;
      lastBgGainSigRef.current = `${nextCfgForEngine.volume}|${nextCfgForEngine.muted}|${nextCfgForEngine.enabled}|${bgTrackOn}`;
      companionAudio.updateBgVolume(
        nextCfgForEngine.volume,
        nextCfgForEngine.muted,
        nextCfgForEngine.enabled && bgTrackOn,
      );
    }

    const needsBgStartAfterMutedPlay = Boolean(
      isPlaying &&
        nextCfgForEngine &&
        nextCfgForEngine.enabled &&
        !nextCfgForEngine.muted &&
        nextCfgForEngine.volume > 0 &&
        companionAudio.isBgReady() &&
        !companionAudio.isBgActive(),
    );

    const needsReschedule =
      needsBgStartAfterMutedPlay ||
      'loop' in patch ||
      'trimStart' in patch ||
      'trimEnd' in patch ||
      'fadeIn' in patch ||
      'fadeOut' in patch ||
      'enabled' in patch;
    if (isPlaying && nextCfgForEngine && needsReschedule) {
      startCompanionForTime(audioEngine.getCurrentAbsoluteTime(), {
        ...resolvedActiveProject,
        bgMusicConfig: nextCfgForEngine,
        tracks: nextTracksForEngine,
      });
    }
  };

  const handleUploadSfx = async (file: File) => {
    const buf = await audioEngine.decodeFileStandalone(file);
    companionAudio.attachContext(audioEngine.getAudioContext());
    companionAudio.setSfxBuffer(buf);
    setSfxBuffer(buf);
    if (settings.autoSaveLocal) {
      void saveProjectMedia(resolvedActiveProject.id, 'sfx', file, file.name);
    }
    pushQuickUndo(resolvedActiveProject);
    const nextCfg: SfxConfig = {
      enabled: true,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'audio/mpeg',
      duration: buf.duration,
      volume: resolvedActiveProject.sfxConfig?.volume ?? 0.65,
      muted: false,
      startTime: resolvedActiveProject.sfxConfig?.startTime ?? 0,
    };
    updateActiveProject((p) => {
      const dur = p.audioMeta ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart) : 180;
      const next = { ...p, sfxConfig: nextCfg };
      return { ...next, tracks: syncDynamicTimelineTracks(next, dur) };
    });
  };

  const handleRemoveSfx = () => {
    pushQuickUndo(resolvedActiveProject);
    companionAudio.setSfxBuffer(null);
    setSfxBuffer(null);
    void deleteProjectMediaSlot(resolvedActiveProject.id, 'sfx');
    updateActiveProject((p) => {
      const dur = p.audioMeta ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart) : 180;
      const next = { ...p, sfxConfig: null };
      return { ...next, tracks: syncDynamicTimelineTracks(next, dur) };
    });
  };

  const handleUpdateSfxConfig = (patch: Partial<SfxConfig>) => {
    updateActiveProject((p) => {
      if (!p.sfxConfig) return p;
      const nextCfg = { ...p.sfxConfig, ...patch };
      const dur = p.audioMeta ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart) : 180;
      const next = { ...p, sfxConfig: nextCfg };
      return { ...next, tracks: syncDynamicTimelineTracks(next, dur) };
    });
  };

  const handleToggleMainAudioMute = () => {
    pushQuickUndo(resolvedActiveProject);
    updateActiveProject((p) => ({ ...p, mainAudioMuted: !p.mainAudioMuted }));
  };

  const handleUpdateCartoonDance = (next: CartoonDanceConfig | undefined, recordUndo = false) => {
    if (recordUndo) pushQuickUndo(resolvedActiveProject);
    updateActiveProject((p) => {
      const dur = p.audioMeta ? Math.max(0.5, p.audioMeta.trimEnd - p.audioMeta.trimStart) : 180;
      const updated = { ...p, cartoonDanceConfig: next };
      return { ...updated, tracks: syncDynamicTimelineTracks(updated, dur) };
    });
  };

  const handleUpdateVideoEffectPresets = (
    next: { activePresets: VideoEffectPresetId[]; intensity: VideoEffectIntensity },
    recordUndo = false,
  ) => {
    if (recordUndo) pushQuickUndo(resolvedActiveProject);
    updateActiveProject((p) => ({ ...p, videoEffectPresets: next }));
  };

  const handlePlayPause = () => {
    if (!audioEngine.getBuffer()) return;
    if (isPlaying) {
      playAttemptIdRef.current += 1;
      audioEngine.pause();
      companionAudio.stopAll();
      setIsPlaying(false);
      setCurrentAbsoluteTime(audioEngine.getCurrentAbsoluteTime());
    } else {
      const cur = audioEngine.getCurrentAbsoluteTime();
      const attemptId = ++playAttemptIdRef.current;
      const projSnapshot = resolvedActiveProject;
      const ctx = audioEngine.getAudioContext();
      setIsPlaying(true);
      if (ctx.state === 'running') {
        void audioEngine.play().catch(() => {
          if (attemptId === playAttemptIdRef.current) setIsPlaying(false);
        });
        startCompanionForTime(cur, projSnapshot);
      } else {
        void audioEngine
          .play()
          .then(() => {
            if (attemptId === playAttemptIdRef.current) {
              startCompanionForTime(cur, projSnapshot);
            }
          })
          .catch(() => {
            if (attemptId === playAttemptIdRef.current) setIsPlaying(false);
          });
      }
    }
  };

  const handleStop = () => {
    playAttemptIdRef.current += 1;
    audioEngine.stop();
    companionAudio.stopAll();
    setIsPlaying(false);
    setCurrentAbsoluteTime(resolvedActiveProject.audioMeta?.trimStart ?? 0);
  };

  const handlePreviewTrim = () => {
    if (!audioEngine.getBuffer() || !resolvedActiveProject.audioMeta) return;
    const startAt = resolvedActiveProject.audioMeta.trimStart;
    const attemptId = ++playAttemptIdRef.current;
    const projSnapshot = resolvedActiveProject;
    audioEngine.setTrimBounds(startAt, resolvedActiveProject.audioMeta.trimEnd);
    const ctx = audioEngine.getAudioContext();
    setIsPlaying(true);
    if (ctx.state === 'running') {
      void audioEngine.play(startAt).catch(() => {
        if (attemptId === playAttemptIdRef.current) setIsPlaying(false);
      });
      startCompanionForTime(startAt, projSnapshot);
    } else {
      void audioEngine
        .play(startAt)
        .then(() => {
          if (attemptId === playAttemptIdRef.current) {
            startCompanionForTime(startAt, projSnapshot);
          }
        })
        .catch(() => {
          if (attemptId === playAttemptIdRef.current) setIsPlaying(false);
        });
    }
  };

  const handleSeekAbsolute = (absSec: number) => {
    if (audioEngine.getBuffer()) {
      audioEngine.seek(absSec);
      setCurrentAbsoluteTime(absSec);
      if (isPlaying) {
        startCompanionForTime(absSec, resolvedActiveProject);
      }
    } else {
      setCurrentAbsoluteTime(absSec);
    }
  };

  const handleUpdateTrim = (rawStart: number, rawEnd: number) => {
    const maxDur = resolvedActiveProject.audioMeta?.duration ?? rawEnd;
    const trimEnd = Math.max(0.5, Math.min(maxDur, rawEnd));
    const trimStart = Math.max(0, Math.min(trimEnd - 0.5, rawStart));
    audioEngine.setTrimBounds(trimStart, trimEnd);
    const trimmedDur = Math.max(0.5, Math.round((trimEnd - trimStart) * 10) / 10);

    updateActiveProject((p) => {
      const prevTrimmedRounded = p.audioMeta
        ? Math.round((p.audioMeta.trimEnd - p.audioMeta.trimStart) * 10) / 10
        : 180;
      return {
        ...p,
        audioMeta: p.audioMeta ? { ...p.audioMeta, trimStart, trimEnd } : null,
        tracks: p.tracks.map((t) => {
          const syncedToEnd = Math.abs(t.endTime - prevTrimmedRounded) < 0.15;
          const nextStart = Math.min(t.startTime, Math.max(0, trimmedDur - 0.5));
          const nextEnd = syncedToEnd
            ? trimmedDur
            : Math.min(trimmedDur, Math.max(nextStart + 0.5, t.endTime));
          return {
            ...t,
            startTime: nextStart,
            endTime: nextEnd,
          };
        }),
      };
    });
    setCurrentAbsoluteTime((cur) => Math.max(trimStart, Math.min(trimEnd, cur)));
  };

  const handleUpdateVolume = (volume: number) => {
    audioEngine.setVolume(audioTrackEnabled && !mainAudioMuted ? volume : 0);
    updateActiveProject((p) => ({
      ...p,
      audioMeta: p.audioMeta ? { ...p.audioMeta, volume } : null,
    }));
  };

  const handleApplyTemplate = (template: VideoTemplate) => {
    if (template.background.mode === 'image') {
      void deleteProjectMediaSlot(resolvedActiveProject.id, 'bgImage');
    }
    const isIg26 = Boolean(template.instagramStyleId);
    updateActiveProject((p) => ({
      ...p,
      activeTemplateId: template.id,
      instagramStyleId: template.instagramStyleId ?? null,
      slideShowConfig: p.slideShowConfig ? { ...p.slideShowConfig, enabled: false } : undefined,
      format: isIg26 ? 'shorts' : p.format,
      fps: isIg26 ? 30 : p.fps,
      showSafeZoneGuides: isIg26 ? true : p.showSafeZoneGuides,
      visualizer: { ...template.visualizer },
      effects: { ...template.effects },
      background: {
        ...p.background,
        color3: undefined,
        ...template.background,
      },
      textOverlay: {
        ...p.textOverlay,
        ...template.textStyle,
      },
    }));
    navigateToPage('studio');
  };

  const handleApplyInstagramTemplate = (template: InstagramReelTemplate) => {
    handleApplyTemplate(template);
    const inferredCategory = inferHookCategoryFromTemplate(
      template.id,
      template.instagramStyleId,
      template.igCategories.join(' '),
    );
    const sample = template.sampleHindiText || template.sampleEnglishText;
    updateActiveProject((p) => {
      const nextPreset = p.shortFormDurationSec ?? DEFAULT_SHORT_FORM_DURATION_SEC;
      const nextHook = p.hookConfig
        ? { ...p.hookConfig, categoryStyle: inferredCategory }
        : createDefaultHookConfig(inferredCategory, true);
      const updated = {
        ...p,
        hookConfig: nextHook,
        shortFormDurationSec: nextPreset,
        textOverlay: {
          ...p.textOverlay,
          title:
            sample && (!p.textOverlay.title?.trim() || p.textOverlay.title === 'Midnight Echoes')
              ? sample
              : p.textOverlay.title,
        },
      };
      return applyShortFormDurationToProject(updated, nextPreset, audioEngine.getBuffer()?.duration);
    });
  };

  const handleToggleFavoriteIgTemplate = (templateId: string) => {
    setSettings((prev) => {
      const current = prev.favoriteInstagramTemplateIds ?? [];
      const next = current.includes(templateId)
        ? current.filter((id) => id !== templateId)
        : [...current, templateId];
      return { ...prev, favoriteInstagramTemplateIds: next };
    });
  };

  const handleToggleFavoriteHotTemplate = (templateId: string) => {
    setSettings((prev) => {
      const current = prev.favoriteHotTemplateIds ?? [];
      const next = current.includes(templateId)
        ? current.filter((id) => id !== templateId)
        : [...current, templateId];
      return { ...prev, favoriteHotTemplateIds: next };
    });
  };

  const handleApplyHotTemplate = (template: HotSlideTemplate) => {
    const slideShow = createSlideShowFromTemplate(template);
    updateActiveProject((p) => {
      const base: StudioProject = {
        ...p,
        activeTemplateId: template.id,
        instagramStyleId: null,
        format: template.format,
        fps: 30,
        showSafeZoneGuides: template.format === 'shorts',
        slideShowConfig: slideShow,
        background: {
          ...p.background,
          mode: 'solid',
          color1: template.palette[0],
          color2: template.palette[1],
        },
        visualizer: {
          ...p.visualizer,
          enabled: false,
        },
        textOverlay: {
          ...p.textOverlay,
          title: '',
          subtitle: '',
          artist: '',
          album: '',
          customText: '',
        },
      };
      if (template.format !== 'landscape') {
        return applyShortFormDurationToProject(
          base,
          p.shortFormDurationSec ?? DEFAULT_SHORT_FORM_DURATION_SEC,
          audioEngine.getBuffer()?.duration,
        );
      }
      return base;
    });
    navigateToPage('studio');
  };

  const handleCreateProject = () => {
    audioEngine.clear();
    setHasAudioBuffer(false);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);

    const created = createNewProject(`Music Video ${projects.length + 1}`);
    created.format = settings.defaultFormat;
    created.fps = settings.defaultFps;
    setProjects((prev) => [created, ...prev]);
    setActiveId(created.id);
    navigateToPage('studio', created.id);
  };

  const handleOpenProject = (id: string) => {
    if (id === activeId) {
      navigateToPage('studio', id);
      return;
    }
    audioEngine.clear();
    setHasAudioBuffer(false);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);
    setActiveId(id);
    navigateToPage('studio', id);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    void deleteAllMediaForProject(id);
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (id === activeId && next[0]) {
        audioEngine.clear();
        setHasAudioBuffer(false);
        setIsPlaying(false);
        setCurrentAbsoluteTime(0);
        setActiveId(next[0].id);
      }
      return next;
    });
  };

  const handleSaveManual = () => {
    const res = saveProjectsToStorage(projects);
    if (res.ok) {
      setSaveState('saved');
      setSaveFeedback('Saved locally');
    } else if (res.quotaExceeded) {
      setSaveState('quota-exceeded');
      setSaveFeedback('Quota Exceeded');
    } else {
      setSaveState('failed');
      setSaveFeedback('Save Failed');
    }
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  const handleCreateShayariProject = () => {
    audioEngine.clear();
    setHasAudioBuffer(false);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);
    const created = createShayariProject(`Shayari Reel ${projects.length + 1}`);
    setProjects((prev) => [created, ...prev]);
    setActiveId(created.id);
    navigateToPage('shayari', created.id);
  };

  const handleCreateAffiliateProject = () => {
    audioEngine.clear();
    setHasAudioBuffer(false);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);
    const created = createAffiliateProject(`Affiliate Reel ${projects.length + 1}`);
    setProjects((prev) => [created, ...prev]);
    setActiveId(created.id);
    navigateToPage('affiliate', created.id);
  };

  const handleCreateMusicReelFromProductPost = useCallback(
    async (payload: ProductPostMusicReelPayload) => {
      audioEngine.clear();
      setHasAudioBuffer(false);
      setIsPlaying(false);
      setCurrentAbsoluteTime(0);

      const base = createNewProject(payload.title || `Product Reel ${projects.length + 1}`);
      const imageUrl = URL.createObjectURL(payload.imageFile);
      hydratedBlobUrlsRef.current.push(imageUrl);

      const created: StudioProject = {
        ...base,
        format: payload.format,
        background: {
          ...base.background,
          mode: 'image',
          imageUrl,
          imageName: payload.imageFile.name,
          fit: 'contain',
          dimOverlay: 0,
        },
        textOverlay: {
          ...base.textOverlay,
          title: '',
          artist: '',
          album: '',
          subtitle: '',
        },
        aiMetadata: payload.aiMetadata,
      };

      if (settings.autoSaveLocal) {
        await saveProjectMedia(created.id, 'bgImage', payload.imageFile, payload.imageFile.name);
      }

      setProjects((prev) => [created, ...prev]);
      setActiveId(created.id);
      navigateToPage('studio', created.id);
    },
    [audioEngine, navigateToPage, projects.length, settings.autoSaveLocal],
  );

  const handleExportLifecycleChange = useCallback(
    (status: ExportLifecycleStatus, message?: string) => {
      setExportLifecycle(status);
      if (message !== undefined) {
        setExportLifecycleMsg(message);
      }
      if (status !== 'idle') {
        setExportLifecycleBannerDismissed(false);
      }
    },
    [],
  );

  const handleExportCompleted = useCallback(
    (res: ExportedVideoResult) => {
      if (lastExportedVideo?.url && lastExportedVideo.url !== res.url) {
        scheduleBlobUrlRevoke(lastExportedVideo.url, 60_000);
      }
      setLastExportedVideo(res);
      setExportLifecycle('ready');
      setExportLifecycleMsg(`${res.fileName} is ready to download.`);
      setExportLifecycleBannerDismissed(false);
      // Defer IndexedDB persistence slightly so immediate browser MP4 download triggers with zero IDB contention
      window.setTimeout(() => {
        void saveCategorizedMedia('exported', `export_${Date.now()}`, res.blob, res.fileName);
      }, 150);
    },
    [lastExportedVideo],
  );

  const handleLoadAudioIntoStudio = async (
    file: File,
    opts?: {
      title?: string;
      artist?: string;
      description?: string;
      coverImageFile?: File | null;
      songBoundaries?: number[];
      songLabels?: string[];
    },
  ) => {
    await handleUploadAudio(file, {
      songBoundaries: opts?.songBoundaries,
      songLabels: opts?.songLabels,
    });
    if (opts?.coverImageFile) {
      const coverUrl = URL.createObjectURL(opts.coverImageFile);
      hydratedBlobUrlsRef.current.push(coverUrl);
      if (settings.autoSaveLocal) {
        void saveProjectMedia(
          resolvedActiveProject.id,
          'bgImage',
          opts.coverImageFile,
          opts.coverImageFile.name,
        );
      }
      updateActiveProject((p) => ({
        ...p,
        name: opts.title || p.name,
        background: {
          ...p.background,
          mode: 'image',
          imageUrl: coverUrl,
          imageName: opts.coverImageFile?.name ?? p.background.imageName,
        },
        textOverlay: {
          ...p.textOverlay,
          title: opts.title || p.textOverlay.title,
          artist: opts.artist || p.textOverlay.artist,
          subtitle: opts.description ? opts.description.slice(0, 120) : p.textOverlay.subtitle,
        },
      }));
    } else if (opts?.title || opts?.artist) {
      updateActiveProject((p) => ({
        ...p,
        name: opts.title || p.name,
        textOverlay: {
          ...p.textOverlay,
          title: opts.title || p.textOverlay.title,
          artist: opts.artist || p.textOverlay.artist,
        },
      }));
    }
    navigateToPage('studio');
  };

  const handleRevokeUnusedBlobUrls = () => {
    let released = 0;
    if (lastExportedVideo?.url) {
      URL.revokeObjectURL(lastExportedVideo.url);
      setLastExportedVideo(null);
      released += 1;
    }
    if (hydratedBlobUrlsRef.current.length > 0) {
      // Keep only URLs currently referenced by active project; release anything extra
      const activeUrls = new Set(
        [
          resolvedActiveProject.logo.dataUrl,
          resolvedActiveProject.background.imageUrl,
          resolvedActiveProject.background.videoUrl,
        ].filter(Boolean),
      );
      const retained: string[] = [];
      for (const u of hydratedBlobUrlsRef.current) {
        if (activeUrls.has(u)) {
          retained.push(u);
        } else {
          URL.revokeObjectURL(u);
          released += 1;
        }
      }
      hydratedBlobUrlsRef.current = retained;
    }
    return released;
  };

  const trimStart = resolvedActiveProject.audioMeta?.trimStart ?? 0;
  const trimmedDuration = resolvedActiveProject.audioMeta
    ? Math.max(0.5, resolvedActiveProject.audioMeta.trimEnd - trimStart)
    : 180;
  const timelineTimeSec = Math.max(0, currentAbsoluteTime - trimStart);

  return (
    <div className="min-h-screen min-h-[100dvh] flex bg-[var(--bg-canvas)] studio-shell-backdrop text-[var(--text-primary)] overflow-x-clip">
      <Sidebar
        activePage={activePage}
        onNavigate={navigateToPage}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        projectCount={projects.length}
        libraryCount={librarySongs.length}
        hasAudioLoaded={hasAudioBuffer}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex-1 min-w-0 flex flex-col pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
        <TopBar
          activePage={activePage}
          activeProject={resolvedActiveProject}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onGoDashboard={() => navigateToPage('dashboard')}
          onSaveProject={handleSaveManual}
          onNewProject={handleCreateProject}
          onOpenExport={() => setExportModalOpen(true)}
          saveFeedback={saveFeedback}
          saveState={saveState}
        />

        {exportLifecycle !== 'idle' && !exportLifecycleBannerDismissed && (
          <div
            role="status"
            aria-live="polite"
            className={`mx-3.5 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
              exportLifecycle === 'failed'
                ? 'bg-[#F43F5E]/10 border-[#F43F5E]/35 text-rose-100'
                : exportLifecycle === 'exporting'
                  ? 'bg-[#E87A3E]/12 border-[#E87A3E]/40 text-[#FFD7BA]'
                  : exportLifecycle === 'recovery'
                    ? 'bg-[#38BDF8]/10 border-[#38BDF8]/35 text-sky-100'
                    : 'bg-[#22C55E]/10 border-[#22C55E]/35 text-emerald-100'
            }`}
          >
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <strong className="shrink-0">
                {exportLifecycle === 'exporting'
                  ? 'Exporting'
                  : exportLifecycle === 'ready'
                    ? 'Ready to Download'
                    : exportLifecycle === 'download-started'
                      ? 'Download Started'
                      : exportLifecycle === 'failed'
                        ? 'Failed'
                        : 'Recovered Export'}
              </strong>
              <span className="truncate opacity-90">
                {exportLifecycleMsg ||
                  (exportLifecycle === 'exporting'
                    ? 'Keep this tab open until encoding finishes.'
                    : exportLifecycle === 'download-started'
                      ? 'Browser download triggered; link stays active during navigation.'
                      : 'MP4 saved in browser storage for safe re-download.')}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {lastExportedVideo && exportLifecycle !== 'exporting' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      triggerMp4Download(lastExportedVideo.url, lastExportedVideo.fileName);
                      setExportLifecycle('download-started');
                      setExportLifecycleMsg(`Download triggered: ${lastExportedVideo.fileName}`);
                    }}
                    className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-[#E87A3E] text-[#0B0C0E] font-semibold hover:bg-[#F2915A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD7BA] transition-colors cursor-pointer"
                  >
                    Download MP4
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToPage('youtube')}
                    className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-white/[0.1] border border-[var(--border-subtle)] text-zinc-100 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] transition-colors cursor-pointer"
                  >
                    YouTube
                  </button>
                </>
              )}
              {exportLifecycle !== 'exporting' && (
                <button
                  type="button"
                  onClick={() => setExportLifecycleBannerDismissed(true)}
                  className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        )}

        {interruptedJobs.length > 0 && (
          <div className="mx-3.5 sm:mx-6 mt-3 p-3 rounded-xl bg-[#E87A3E]/10 border border-[#E87A3E]/35 flex flex-wrap items-center justify-between gap-2 text-xs text-[#FFD7BA]">
            <span>
              <strong>Interrupted — Ready to Re-run:</strong> {interruptedJobs.length} browser render job(s) stopped when the page was refreshed ({interruptedJobs[0].projectName}).
            </span>
            <button
              type="button"
              onClick={() => {
                for (const j of interruptedJobs) {
                  void deleteActiveJob(j.jobId);
                }
                setInterruptedJobs([]);
              }}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-white/[0.1] border border-[#E87A3E]/30 text-[#FFD7BA] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1">
          {activePage === 'dashboard' && (
            <DashboardPage
              activeProject={resolvedActiveProject}
              projects={projects}
              hasAudioBuffer={hasAudioBuffer}
              onNavigate={navigateToPage}
              onOpenProject={handleOpenProject}
              onApplyTemplate={handleApplyTemplate}
              onCreateProject={handleCreateProject}
            />
          )}

          {activePage === 'studio' && (
            <StudioWorkflow
              project={resolvedActiveProject}
              audioEngine={audioEngine}
              hasAudioBuffer={hasAudioBuffer}
              currentAbsoluteTime={currentAbsoluteTime}
              timelineTimeSec={timelineTimeSec}
              trimmedDuration={trimmedDuration}
              isPlaying={isPlaying}
              defaultLowMemory={settings.lowMemoryMode}
              onUploadAudio={handleUploadAudio}
              onRemoveAudio={handleRemoveAudio}
              onPlayPause={handlePlayPause}
              onStop={handleStop}
              onPreviewTrim={handlePreviewTrim}
              onSeekAbsolute={handleSeekAbsolute}
              onUpdateTrim={handleUpdateTrim}
              onUpdateVolume={handleUpdateVolume}
              onUpdateProject={updateActiveProject}
              onSaveMediaFile={(slot, file) => {
                if (settings.autoSaveLocal || !file) {
                  handleSaveMediaFile(slot, file);
                }
              }}
              onApplyTemplate={handleApplyTemplate}
              onExportComplete={handleExportCompleted}
              onExportLifecycleChange={handleExportLifecycleChange}
              onSendToYouTube={(res) => {
                handleExportCompleted(res);
                navigateToPage('youtube');
              }}
              onReplayHook={handlePreviewTrim}
              onPlayFullReel={handlePreviewTrim}
              aiBackendUrl={settings.aiBackendUrl}
              aiDailyLimit={settings.aiDailyLimit}
              onOpenYouTubeUpload={() => navigateToPage('youtube')}
              librarySongs={librarySongs}
              bgMusicBuffer={bgMusicBuffer}
              sfxBuffer={sfxBuffer}
              canUndoQuickEdit={quickUndoStack.length > 0}
              onUndoQuickEdit={handleUndoQuickEdit}
              onPreviewCombinedAudio={handlePreviewTrim}
              onUploadBgMusic={handleUploadBgMusic}
              onSelectLibraryBgMusic={handleSelectLibraryBgMusic}
              onSelectBuiltInBgMusic={handleSelectBuiltInBgMusic}
              onRemoveBgMusic={handleRemoveBgMusic}
              onUpdateBgMusicConfig={handleUpdateBgMusicConfig}
              onUploadSfx={handleUploadSfx}
              onRemoveSfx={handleRemoveSfx}
              onUpdateSfxConfig={handleUpdateSfxConfig}
              onToggleMainAudioMute={handleToggleMainAudioMute}
              onUpdateCartoonDance={handleUpdateCartoonDance}
              onUpdateVideoEffectPresets={handleUpdateVideoEffectPresets}
              bgmAddStatusMessage={bgmAddStatusMessage}
              bgmAddProgressState={bgmAddProgressState}
              bgmAddError={bgmAddError}
              onOpenSavedProjects={() => navigateToPage('projects')}
              onSendBundleToStudio={async ({
                audioFile,
                title,
                description,
                coverImageFile,
                songBoundaries,
                songLabels,
              }) => {
                await handleLoadAudioIntoStudio(audioFile, {
                  title,
                  description,
                  artist: 'SAINIWALAA Bundle Mix',
                  coverImageFile,
                  songBoundaries,
                  songLabels,
                });
              }}
            />
          )}

          {activePage === 'shayari' && (
            <ShayariReelCreatorPage
              project={resolvedActiveProject}
              audioEngine={audioEngine}
              hasAudioBuffer={hasAudioBuffer}
              timelineTimeSec={timelineTimeSec}
              isPlaying={isPlaying}
              defaultLowMemory={settings.lowMemoryMode}
              onStartNewShayari={handleCreateShayariProject}
              onUploadAudio={handleUploadAudio}
              onUpdateTrim={handleUpdateTrim}
              onPlayPause={handlePlayPause}
              onStop={handleStop}
              onUpdateProject={updateActiveProject}
              onExportComplete={handleExportCompleted}
              onExportLifecycleChange={handleExportLifecycleChange}
              onSendToYouTube={(res) => {
                handleExportCompleted(res);
                navigateToPage('youtube');
              }}
            />
          )}

          {activePage === 'affiliate' && (
            <AffiliateReelCreatorPage
              project={resolvedActiveProject}
              audioEngine={audioEngine}
              hasAudioBuffer={hasAudioBuffer}
              timelineTimeSec={timelineTimeSec}
              isPlaying={isPlaying}
              defaultLowMemory={settings.lowMemoryMode}
              onStartNewAffiliate={handleCreateAffiliateProject}
              onUploadAudio={handleUploadAudio}
              onPlayPause={handlePlayPause}
              onStop={handleStop}
              onUpdateProject={updateActiveProject}
              onExportComplete={handleExportCompleted}
              onExportLifecycleChange={handleExportLifecycleChange}
              onSendToYouTube={(res) => {
                handleExportCompleted(res);
                navigateToPage('youtube');
              }}
              aiBackendUrl={settings.aiBackendUrl}
              onSaveAiDraft={(draft) =>
                updateActiveProject((p) => ({ ...p, aiMetadata: draft }))
              }
              onOpenSavedProjects={() => navigateToPage('projects')}
              onOpenYouTubeUpload={() => navigateToPage('youtube')}
              bgMusicBuffer={bgMusicBuffer}
              sfxBuffer={sfxBuffer}
              canUndoQuickEdit={quickUndoStack.length > 0}
              onUndoQuickEdit={handleUndoQuickEdit}
              onPreviewCombinedAudio={handlePreviewTrim}
              onUploadBgMusic={handleUploadBgMusic}
              onSelectLibraryBgMusic={handleSelectLibraryBgMusic}
              onSelectBuiltInBgMusic={handleSelectBuiltInBgMusic}
              onRemoveBgMusic={handleRemoveBgMusic}
              onUpdateBgMusicConfig={handleUpdateBgMusicConfig}
              onUploadSfx={handleUploadSfx}
              onRemoveSfx={handleRemoveSfx}
              onUpdateSfxConfig={handleUpdateSfxConfig}
              onUpdateMainAudioVolume={handleUpdateVolume}
              onToggleMainAudioMute={handleToggleMainAudioMute}
              onUpdateCartoonDance={handleUpdateCartoonDance}
              onUpdateVideoEffectPresets={handleUpdateVideoEffectPresets}
            />
          )}

          {activePage === 'product-post' && (
            <ProductPostStudioPage onCreateMusicReel={handleCreateMusicReelFromProductPost} />
          )}

          {activePage === 'instagram' && (
            <InstagramPublishPage
              settings={settings}
              lastExportedVideo={lastExportedVideo}
              project={resolvedActiveProject}
              onUpdateSettings={(next) => {
                setSettings(next);
                saveSettingsToStorage(next);
              }}
              onNavigateToStudio={() => navigateToPage('studio')}
            />
          )}

          {activePage === 'library' && (
            <MusicLibraryPage
              songs={librarySongs}
              onChangeSongs={setLibrarySongs}
              onLoadSongInStudio={(file, meta) =>
                handleLoadAudioIntoStudio(file, { title: meta.name, artist: meta.singer })
              }
              onAddBuiltInAsBgMusic={async (track) => {
                await handleSelectBuiltInBgMusic(track);
                navigateToPage('studio');
              }}
              activeBgBuiltInTrackId={
                resolvedActiveProject.bgMusicConfig?.source === 'builtin'
                  ? (resolvedActiveProject.bgMusicConfig.builtInTrackId ?? null)
                  : null
              }
              isBgConnected={Boolean(bgMusicBuffer) && companionAudio.isBgReady()}
              bgmAddStatusMessage={bgmAddStatusMessage}
              bgmAddProgressState={bgmAddProgressState}
            />
          )}

          {activePage === 'mixer' && (
            <AudioMixerPage
              onSendMixToStudio={(file, title) =>
                handleLoadAudioIntoStudio(file, { title, artist: 'Original Studio Mix' })
              }
            />
          )}

          {activePage === 'bundle' && (
            <MusicBundlePage
              onSendBundleToStudio={({
                audioFile,
                title,
                description,
                coverImageFile,
                songBoundaries,
                songLabels,
              }) =>
                handleLoadAudioIntoStudio(audioFile, {
                  title,
                  description,
                  artist: 'SAINIWALAA Bundle Mix',
                  coverImageFile,
                  songBoundaries,
                  songLabels,
                })
              }
            />
          )}

          {activePage === 'storage' && (
            <StorageManagerPage
              projects={projects}
              onRevokeUnusedBlobUrls={handleRevokeUnusedBlobUrls}
            />
          )}

          {activePage === 'projects' && (
            <ProjectsPage
              projects={projects}
              activeProjectId={resolvedActiveProject.id}
              onCreateProject={handleCreateProject}
              onOpenProject={handleOpenProject}
              onRenameProject={(id, name) =>
                setProjects((prev) =>
                  prev.map((p) =>
                    p.id === id ? { ...p, name, updatedAt: new Date().toISOString() } : p,
                  ),
                )
              }
              onDeleteProject={handleDeleteProject}
              onImportProject={(imported) => {
                setProjects((prev) => [imported, ...prev]);
                setActiveId(imported.id);
              }}
            />
          )}

          {activePage === 'templates' && (
            <TemplatesPage
              activeTemplateId={resolvedActiveProject.activeTemplateId}
              onApplyTemplate={handleApplyTemplate}
            />
          )}

          {activePage === 'instagram-templates' && (
            <InstagramTemplatesPage
              activeTemplateId={resolvedActiveProject.activeTemplateId}
              favoriteIds={settings.favoriteInstagramTemplateIds ?? []}
              onToggleFavorite={handleToggleFavoriteIgTemplate}
              onApplyTemplate={handleApplyInstagramTemplate}
            />
          )}

          {activePage === 'hot-templates' && (
            <HotTemplatesPage
              favoriteIds={settings.favoriteHotTemplateIds ?? []}
              onToggleFavorite={handleToggleFavoriteHotTemplate}
              onApplyTemplate={handleApplyHotTemplate}
            />
          )}

          {activePage === 'youtube' && (
            <YouTubeUploadPage
              project={resolvedActiveProject}
              googleClientId={settings.googleClientId}
              lastExportedVideo={lastExportedVideo}
              authState={youtubeAuth}
              onChangeAuth={setYoutubeAuth}
              onNavigate={navigateToPage}
              aiBackendUrl={settings.aiBackendUrl}
              aiDailyLimit={settings.aiDailyLimit}
              onSaveAiDraft={(draft) =>
                updateActiveProject((p) => ({ ...p, aiMetadata: draft }))
              }
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              settings={settings}
              onSaveSettings={(next) => {
                setSettings(next);
                saveSettingsToStorage(next);
              }}
              onClearLocalProjects={() => {
                audioEngine.clear();
                setHasAudioBuffer(false);
                setIsPlaying(false);
                setCurrentAbsoluteTime(0);
                revokeHydratedUrls();
                void clearAllProjectMedia();
                const fresh = createNewProject('New Music Video');
                setProjects([fresh]);
                setActiveId(fresh.id);
                saveProjectsToStorage([fresh]);
              }}
            />
          )}

          {activePage === 'help' && <HelpPage />}

          {activePage === 'privacy' && <PrivacyPolicyPage onNavigate={navigateToPage} />}

          {activePage === 'terms' && <TermsOfServicePage onNavigate={navigateToPage} />}
        </main>

        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 backdrop-blur-sm px-4 sm:px-8 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-3 text-xs text-zinc-400">
            <p className="text-zinc-400">
              © {new Date().getFullYear()}{' '}
              <span className="sainiwalaa-brand-text sainiwalaa-brand-text--subtle font-display font-bold tracking-wider uppercase">
                SAINIWALAA
              </span>{' '}
              <span className="text-[#F2915A] font-medium">Music Video Studio</span> · Browser-First Studio
            </p>
            <nav aria-label="Legal and support links" className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href="/privacy-policy"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToPage('privacy');
                }}
                className={`inline-flex items-center min-h-[44px] sm:min-h-[32px] hover:text-[#F2915A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] rounded transition-colors ${
                  activePage === 'privacy' ? 'text-[#F2915A] font-medium' : 'text-zinc-300'
                }`}
              >
                Privacy Policy
              </a>
              <a
                href="/terms-of-service"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToPage('terms');
                }}
                className={`inline-flex items-center min-h-[44px] sm:min-h-[32px] hover:text-[#F2915A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] rounded transition-colors ${
                  activePage === 'terms' ? 'text-[#F2915A] font-medium' : 'text-zinc-300'
                }`}
              >
                Terms of Service
              </a>
              <button
                type="button"
                onClick={() => navigateToPage('help')}
                className={`inline-flex items-center min-h-[44px] sm:min-h-[32px] hover:text-[#F2915A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] rounded transition-colors cursor-pointer ${
                  activePage === 'help' ? 'text-[#F2915A] font-medium' : 'text-zinc-400'
                }`}
              >
                Help &amp; About
              </button>
            </nav>
          </div>
        </footer>
      </div>

      <MobileBottomNav
        activePage={activePage}
        onNavigate={navigateToPage}
        onOpenMenu={() => setMobileNavOpen(true)}
      />

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        project={resolvedActiveProject}
        audioBuffer={audioEngine.getBuffer()}
        bgMusicBuffer={bgMusicBuffer}
        sfxBuffer={sfxBuffer}
        defaultLowMemory={settings.lowMemoryMode}
        onChangeFormat={(format) => updateActiveProject((p) => ({ ...p, format }))}
        onChangeFps={(fps) => updateActiveProject((p) => ({ ...p, fps }))}
        onChangeShortFormDuration={(preset) =>
          updateActiveProject((p) =>
            applyShortFormDurationToProject(p, preset, audioEngine.getBuffer()?.duration),
          )
        }
        onExportComplete={handleExportCompleted}
        onExportLifecycleChange={handleExportLifecycleChange}
        onSendToYouTube={(res) => {
          handleExportCompleted(res);
          navigateToPage('youtube');
        }}
      />
    </div>
  );
}
