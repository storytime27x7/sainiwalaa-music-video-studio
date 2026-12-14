import { useCallback, useEffect, useRef, useState } from 'react';
import { DashboardPage } from './components/DashboardPage';
import { ExportModal } from './components/ExportModal';
import { HelpPage } from './components/HelpPage';
import { ProjectsPage } from './components/ProjectsPage';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar } from './components/Sidebar';
import { StudioWorkflow } from './components/StudioWorkflow';
import { TemplatesPage } from './components/TemplatesPage';
import { TopBar } from './components/TopBar';
import { YouTubeUploadPage } from './components/YouTubeUploadPage';
import type {
  ExportedVideoResult,
  PageId,
  StudioProject,
  StudioSettings,
  VideoTemplate,
  YouTubeAuthState,
} from './types/studio';
import { AudioStudioEngine, extractWaveformPeaks } from './utils/audioAnalysis';
import {
  clearAllProjectMedia,
  deleteAllMediaForProject,
  deleteProjectMediaSlot,
  loadProjectMedia,
  saveProjectMedia,
  type MediaSlot,
} from './utils/mediaStorage';
import {
  createDefaultTracks,
  createNewProject,
  getActiveProjectId,
  loadProjectsFromStorage,
  loadSettingsFromStorage,
  saveProjectsToStorage,
  saveSettingsToStorage,
  setActiveProjectId,
} from './utils/projectStorage';

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(() => loadSettingsFromStorage());
  const [projects, setProjects] = useState<StudioProject[]>(() => {
    const stored = loadProjectsFromStorage();
    return stored.length > 0 ? stored : [createNewProject('Midnight Echoes Session')];
  });
  const [activeId, setActiveId] = useState<string>(() => {
    const savedId = getActiveProjectId();
    const stored = loadProjectsFromStorage();
    if (savedId && stored.some((p) => p.id === savedId)) return savedId;
    return stored[0]?.id ?? '';
  });

  const resolvedActiveProject =
    projects.find((p) => p.id === activeId) ?? projects[0];

  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Audio playback state
  const audioEngineRef = useRef<AudioStudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioStudioEngine();
  }
  const audioEngine = audioEngineRef.current;

  const hydratedBlobUrlsRef = useRef<string[]>([]);
  const [hasAudioBuffer, setHasAudioBuffer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentAbsoluteTime, setCurrentAbsoluteTime] = useState(0);
  const [lastExportedVideo, setLastExportedVideo] = useState<ExportedVideoResult | null>(null);
  const [youtubeAuth, setYoutubeAuth] = useState<YouTubeAuthState>({
    accessToken: null,
    expiresAt: null,
    channelTitle: null,
    channelId: null,
  });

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

  // Persist projects if autoSaveLocal enabled
  useEffect(() => {
    if (settings.autoSaveLocal) {
      saveProjectsToStorage(projects);
    }
    if (resolvedActiveProject) {
      setActiveProjectId(resolvedActiveProject.id);
    }
  }, [projects, resolvedActiveProject, settings.autoSaveLocal]);

  // Hydrate saved IndexedDB media (audio, logo, background image/video) for the active project on boot or project switch
  const activeProjId = resolvedActiveProject?.id;
  useEffect(() => {
    if (!activeProjId) return;
    let cancelled = false;

    const hydrateMedia = async () => {
      revokeHydratedUrls();

      const [savedAudio, savedLogo, savedBgImg, savedBgVid] = await Promise.all([
        loadProjectMedia(activeProjId, 'audio'),
        loadProjectMedia(activeProjId, 'logo'),
        loadProjectMedia(activeProjId, 'bgImage'),
        loadProjectMedia(activeProjId, 'bgVideo'),
      ]);
      if (cancelled) return;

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
  }, [activeProjId, audioEngine, revokeHydratedUrls]);

  // Wire audio engine ended callback & timer polling while playing
  useEffect(() => {
    audioEngine.onEnded(() => {
      setIsPlaying(false);
      const trimStart = resolvedActiveProject?.audioMeta?.trimStart ?? 0;
      setCurrentAbsoluteTime(trimStart);
    });
  }, [audioEngine, resolvedActiveProject?.audioMeta?.trimStart]);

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

  // Keep live audio engine volume synced with Audio Track visibility toggle
  const audioTrackEnabled =
    resolvedActiveProject.tracks.find((t) => t.id === 'audio')?.enabled ?? true;
  const activeVolume = resolvedActiveProject.audioMeta?.volume ?? 0.9;
  useEffect(() => {
    audioEngine.setVolume(audioTrackEnabled ? activeVolume : 0);
  }, [audioEngine, audioTrackEnabled, activeVolume]);

  // Dispose audio engine & object URLs on unmount
  useEffect(() => {
    return () => {
      audioEngine.dispose();
      revokeHydratedUrls();
    };
  }, [audioEngine, revokeHydratedUrls]);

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

  const handleUploadAudio = async (file: File) => {
    const buffer = await audioEngine.loadFile(file);
    const channelData = buffer.getChannelData(0);
    const peaks = extractWaveformPeaks(channelData, 220);
    const duration = buffer.duration;

    audioEngine.setTrimBounds(0, duration);
    const baseVol = resolvedActiveProject.audioMeta?.volume ?? 0.9;
    audioEngine.setVolume(audioTrackEnabled ? baseVol : 0);
    setHasAudioBuffer(true);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);

    if (settings.autoSaveLocal) {
      void saveProjectMedia(resolvedActiveProject.id, 'audio', file, file.name);
    }

    updateActiveProject((p) => ({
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
        volume: p.audioMeta?.volume ?? 0.9,
        peaks,
      },
      tracks: createDefaultTracks(duration),
    }));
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
      tracks: createDefaultTracks(180),
    }));
  };

  const handlePlayPause = () => {
    if (!audioEngine.getBuffer()) return;
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
      setCurrentAbsoluteTime(audioEngine.getCurrentAbsoluteTime());
    } else {
      void audioEngine.play();
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    audioEngine.stop();
    setIsPlaying(false);
    setCurrentAbsoluteTime(resolvedActiveProject.audioMeta?.trimStart ?? 0);
  };

  const handlePreviewTrim = () => {
    if (!audioEngine.getBuffer() || !resolvedActiveProject.audioMeta) return;
    audioEngine.setTrimBounds(
      resolvedActiveProject.audioMeta.trimStart,
      resolvedActiveProject.audioMeta.trimEnd,
    );
    void audioEngine.play(resolvedActiveProject.audioMeta.trimStart);
    setIsPlaying(true);
  };

  const handleSeekAbsolute = (absSec: number) => {
    if (audioEngine.getBuffer()) {
      audioEngine.seek(absSec);
      setCurrentAbsoluteTime(absSec);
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
    audioEngine.setVolume(audioTrackEnabled ? volume : 0);
    updateActiveProject((p) => ({
      ...p,
      audioMeta: p.audioMeta ? { ...p.audioMeta, volume } : null,
    }));
  };

  const handleApplyTemplate = (template: VideoTemplate) => {
    if (template.background.mode === 'image') {
      void deleteProjectMediaSlot(resolvedActiveProject.id, 'bgImage');
    }
    updateActiveProject((p) => ({
      ...p,
      activeTemplateId: template.id,
      visualizer: { ...template.visualizer },
      effects: { ...template.effects },
      background: {
        ...p.background,
        ...template.background,
      },
      textOverlay: {
        ...p.textOverlay,
        ...template.textStyle,
      },
    }));
    setActivePage('studio');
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
    setActivePage('studio');
  };

  const handleOpenProject = (id: string) => {
    if (id === activeId) {
      setActivePage('studio');
      return;
    }
    audioEngine.clear();
    setHasAudioBuffer(false);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);
    setActiveId(id);
    setActivePage('studio');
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
    saveProjectsToStorage(projects);
    setSaveFeedback('Saved locally');
    setTimeout(() => setSaveFeedback(null), 2000);
  };

  const trimStart = resolvedActiveProject.audioMeta?.trimStart ?? 0;
  const trimmedDuration = resolvedActiveProject.audioMeta
    ? Math.max(0.5, resolvedActiveProject.audioMeta.trimEnd - trimStart)
    : 180;
  const timelineTimeSec = Math.max(0, currentAbsoluteTime - trimStart);

  return (
    <div className="min-h-screen flex bg-[#070B14] text-slate-100">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        projectCount={projects.length}
        hasAudioLoaded={hasAudioBuffer}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activePage={activePage}
          activeProject={resolvedActiveProject}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onSaveProject={handleSaveManual}
          onNewProject={handleCreateProject}
          onOpenExport={() => setExportModalOpen(true)}
          saveFeedback={saveFeedback}
        />

        <main className="flex-1">
          {activePage === 'dashboard' && (
            <DashboardPage
              activeProject={resolvedActiveProject}
              projects={projects}
              hasAudioBuffer={hasAudioBuffer}
              onNavigate={setActivePage}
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
              onExportComplete={(res) => {
                if (lastExportedVideo?.url && lastExportedVideo.url !== res.url) {
                  URL.revokeObjectURL(lastExportedVideo.url);
                }
                setLastExportedVideo(res);
              }}
              onSendToYouTube={(res) => {
                setLastExportedVideo(res);
                setActivePage('youtube');
              }}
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

          {activePage === 'youtube' && (
            <YouTubeUploadPage
              project={resolvedActiveProject}
              googleClientId={settings.googleClientId}
              lastExportedVideo={lastExportedVideo}
              authState={youtubeAuth}
              onChangeAuth={setYoutubeAuth}
              onNavigate={setActivePage}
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
                const fresh = createNewProject('Studio Session 1');
                setProjects([fresh]);
                setActiveId(fresh.id);
                saveProjectsToStorage([fresh]);
              }}
            />
          )}

          {activePage === 'help' && <HelpPage />}
        </main>
      </div>

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        project={resolvedActiveProject}
        audioBuffer={audioEngine.getBuffer()}
        defaultLowMemory={settings.lowMemoryMode}
        onChangeFormat={(format) => updateActiveProject((p) => ({ ...p, format }))}
        onChangeFps={(fps) => updateActiveProject((p) => ({ ...p, fps }))}
        onExportComplete={(res) => {
          if (lastExportedVideo?.url && lastExportedVideo.url !== res.url) {
            URL.revokeObjectURL(lastExportedVideo.url);
          }
          setLastExportedVideo(res);
        }}
        onSendToYouTube={(res) => {
          setLastExportedVideo(res);
          setActivePage('youtube');
        }}
      />
    </div>
  );
}
