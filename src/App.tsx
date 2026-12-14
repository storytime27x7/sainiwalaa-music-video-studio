import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEditorPanel } from './components/AudioEditorPanel';
import { DashboardPage } from './components/DashboardPage';
import { ExportModal } from './components/ExportModal';
import { HelpPage } from './components/HelpPage';
import { PreviewStage } from './components/PreviewStage';
import { ProjectsPage } from './components/ProjectsPage';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar } from './components/Sidebar';
import { TemplatesPage } from './components/TemplatesPage';
import { TimelinePanel } from './components/TimelinePanel';
import { TopBar } from './components/TopBar';
import { VideoDesignerPanel } from './components/VideoDesignerPanel';
import { YouTubeUploadPage } from './components/YouTubeUploadPage';
import type {
  ExportedVideoResult,
  PageId,
  StudioProject,
  StudioSettings,
  TrackId,
  VideoTemplate,
  YouTubeAuthState,
} from './types/studio';
import { AudioStudioEngine, extractWaveformPeaks } from './utils/audioAnalysis';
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
import { sanitizeText } from './utils/security';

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

  // Dispose audio engine & object URLs on unmount
  useEffect(() => {
    return () => {
      audioEngine.dispose();
    };
  }, [audioEngine]);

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

  const handleUploadAudio = async (file: File) => {
    const buffer = await audioEngine.loadFile(file);
    const channelData = buffer.getChannelData(0);
    const peaks = extractWaveformPeaks(channelData, 220);
    const duration = buffer.duration;

    audioEngine.setTrimBounds(0, duration);
    audioEngine.setVolume(resolvedActiveProject.audioMeta?.volume ?? 0.9);
    setHasAudioBuffer(true);
    setIsPlaying(false);
    setCurrentAbsoluteTime(0);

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

  const handleUpdateTrim = (trimStart: number, trimEnd: number) => {
    audioEngine.setTrimBounds(trimStart, trimEnd);
    const trimmedDur = Math.max(1, trimEnd - trimStart);
    updateActiveProject((p) => ({
      ...p,
      audioMeta: p.audioMeta ? { ...p.audioMeta, trimStart, trimEnd } : null,
      tracks: p.tracks.map((t) => ({
        ...t,
        startTime: Math.min(t.startTime, Math.max(0, trimmedDur - 0.5)),
        endTime: Math.min(trimmedDur, Math.max(0.5, t.endTime === (p.audioMeta ? p.audioMeta.trimEnd - p.audioMeta.trimStart : 180) ? trimmedDur : t.endTime)),
      })),
    }));
    setCurrentAbsoluteTime((cur) => Math.max(trimStart, Math.min(trimEnd, cur)));
  };

  const handleUpdateVolume = (volume: number) => {
    audioEngine.setVolume(volume);
    updateActiveProject((p) => ({
      ...p,
      audioMeta: p.audioMeta ? { ...p.audioMeta, volume } : null,
    }));
  };

  const handleApplyTemplate = (template: VideoTemplate) => {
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
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (id === activeId && next[0]) {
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
            <div className="p-4 sm:p-6 max-w-[1480px] mx-auto space-y-4">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                <div className="xl:col-span-7 space-y-4">
                  <PreviewStage
                    project={resolvedActiveProject}
                    audioEngine={audioEngine}
                    timelineTimeSec={timelineTimeSec}
                    isPlaying={isPlaying}
                    onChangeFormat={(format) =>
                      updateActiveProject((p) => ({ ...p, format }))
                    }
                    onChangeFps={(fps) => updateActiveProject((p) => ({ ...p, fps }))}
                    onRenameProject={(name) =>
                      updateActiveProject((p) => ({
                        ...p,
                        name: sanitizeText(name, 80) || 'Untitled Music Video',
                      }))
                    }
                  />

                  <AudioEditorPanel
                    audioMeta={resolvedActiveProject.audioMeta}
                    currentAbsoluteTime={currentAbsoluteTime}
                    isPlaying={isPlaying}
                    onUploadAudio={handleUploadAudio}
                    onRemoveAudio={handleRemoveAudio}
                    onPlayPause={handlePlayPause}
                    onStop={handleStop}
                    onPreviewTrim={handlePreviewTrim}
                    onSeek={handleSeekAbsolute}
                    onUpdateTrim={handleUpdateTrim}
                    onUpdateVolume={handleUpdateVolume}
                  />
                </div>

                <div className="xl:col-span-5">
                  <VideoDesignerPanel
                    project={resolvedActiveProject}
                    currentTimelineTime={timelineTimeSec}
                    onUpdateProject={updateActiveProject}
                  />
                </div>
              </div>

              <TimelinePanel
                tracks={resolvedActiveProject.tracks}
                duration={trimmedDuration}
                currentTime={timelineTimeSec}
                onSeekTimeline={(relSec) => handleSeekAbsolute(trimStart + relSec)}
                onToggleTrack={(trackId: TrackId) =>
                  updateActiveProject((p) => ({
                    ...p,
                    tracks: p.tracks.map((t) =>
                      t.id === trackId ? { ...t, enabled: !t.enabled } : t,
                    ),
                  }))
                }
                onUpdateTrackRange={(trackId: TrackId, startTime: number, endTime: number) =>
                  updateActiveProject((p) => ({
                    ...p,
                    tracks: p.tracks.map((t) =>
                      t.id === trackId
                        ? {
                            ...t,
                            startTime: Math.max(0, startTime),
                            endTime: Math.max(startTime + 0.5, endTime),
                          }
                        : t,
                    ),
                  }))
                }
              />
            </div>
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
