import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Film,
  HardDrive,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { StudioProject } from '../types/studio';
import {
  cleanupOrphanedProjectMedia,
  clearCategorizedMediaByKind,
  deleteCategorizedMedia,
  getDetailedStorageBreakdown,
  listCategorizedMedia,
  type CategorizedMediaRecord,
  type StorageBreakdown,
} from '../utils/mediaStorage';
import { formatBytes } from '../utils/security';

interface StorageManagerPageProps {
  projects: StudioProject[];
  onRevokeUnusedBlobUrls: () => number;
}

export function StorageManagerPage({
  projects,
  onRevokeUnusedBlobUrls,
}: StorageManagerPageProps) {
  const [breakdown, setBreakdown] = useState<StorageBreakdown | null>(null);
  const [exportedList, setExportedList] = useState<CategorizedMediaRecord[]>([]);
  const [confirmAction, setConfirmAction] = useState<
    null | 'temp' | 'orphans' | 'mixer' | 'exported'
  >(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const activeIds = projects.map((p) => p.id);
    const [stats, exports] = await Promise.all([
      getDetailedStorageBreakdown(activeIds),
      listCategorizedMedia('exported'),
    ]);
    setBreakdown(stats);
    setExportedList(exports);
  }, [projects]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const quotaPct =
    breakdown?.quotaEstimate && breakdown.quotaEstimate.quotaBytes > 0
      ? Math.round(
          (breakdown.quotaEstimate.usageBytes / breakdown.quotaEstimate.quotaBytes) * 100,
        )
      : 0;

  const handleConfirmCleanup = async () => {
    if (!confirmAction) return;
    let msg = '';
    if (confirmAction === 'temp') {
      const removed = await clearCategorizedMediaByKind('temp');
      msg = `Cleaned ${removed} temporary / unlinked media item(s).`;
    } else if (confirmAction === 'orphans') {
      const removed = await cleanupOrphanedProjectMedia(projects.map((p) => p.id));
      msg = `Cleaned ${removed} orphaned media item(s) belonging to deleted projects.`;
    } else if (confirmAction === 'mixer') {
      const removed = await clearCategorizedMediaByKind('mixer');
      msg = `Cleared ${removed} saved background/mixer audio asset(s).`;
    } else if (confirmAction === 'exported') {
      const removed = await clearCategorizedMediaByKind('exported');
      msg = `Removed ${removed} cached exported video(s).`;
    }
    setConfirmAction(null);
    setStatusMsg(msg);
    await refresh();
  };

  return (
    <div className="p-4 sm:p-8 max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 sm:h-6 sm:w-6 text-amber-400 shrink-0" />
            <span>Storage Manager &amp; Cleanup</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspect browser IndexedDB usage across Music Library, Video Projects, Audio Mixer, Exported Videos, and Temporary files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-100 border border-white/[0.08] w-full xs:w-auto"
        >
          <RefreshCw className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          Refresh Stats
        </button>
      </div>

      {quotaPct >= 80 && (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-400/50 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong>Storage Quota Warning:</strong> Browser origin storage is at <strong>{quotaPct}%</strong> capacity. Clean old temporary files, cached exported videos, or unused media below.
          </span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          {
            label: 'Music Library',
            bytes: breakdown?.musicLibraryBytes ?? 0,
            meta: `${breakdown?.musicLibraryCount ?? 0} saved song(s) (max 5)`,
          },
          {
            label: 'Project Media',
            bytes: breakdown?.projectMediaBytes ?? 0,
            meta: `${breakdown?.projectMediaCount ?? 0} cached asset(s) · ${breakdown?.orphanedProjectMediaCount ?? 0} orphan(s)`,
          },
          {
            label: 'Background Music & Mixer',
            bytes: breakdown?.mixerMediaBytes ?? 0,
            meta: `${breakdown?.mixerMediaCount ?? 0} track stem(s)`,
          },
          {
            label: 'Product Photos (Affiliate)',
            bytes: breakdown?.productMediaBytes ?? 0,
            meta: `${breakdown?.productMediaCount ?? 0} saved photo(s)`,
          },
          {
            label: 'Exported Videos',
            bytes: breakdown?.exportedVideosBytes ?? 0,
            meta: `${breakdown?.exportedVideosCount ?? 0} cached MP4 render(s)`,
          },
          {
            label: 'Temporary Files',
            bytes: breakdown?.tempFilesBytes ?? 0,
            meta: `${breakdown?.tempFilesCount ?? 0} unlinked / bundle temp item(s)`,
          },
          {
            label: 'Available Browser Storage',
            bytes:
              breakdown?.quotaEstimate && breakdown.quotaEstimate.quotaBytes > 0
                ? Math.max(0, breakdown.quotaEstimate.quotaBytes - breakdown.quotaEstimate.usageBytes)
                : 0,
            meta:
              breakdown?.quotaEstimate && breakdown.quotaEstimate.quotaBytes > 0
                ? `Used ${formatBytes(breakdown.quotaEstimate.usageBytes)} / ${formatBytes(breakdown.quotaEstimate.quotaBytes)} (${quotaPct}%)`
                : 'Quota estimate unavailable in this browser',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-1.5 min-w-0"
          >
            <p className="text-xs text-slate-400">{card.label}</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums break-words">
              {formatBytes(card.bytes)}
            </p>
            <p className="text-[11px] font-mono text-slate-400 break-words">{card.meta}</p>
          </div>
        ))}
      </div>

      {/* Confirmation Banner */}
      {confirmAction && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-rose-100 leading-relaxed">
            Confirm permanent cleanup for{' '}
            <strong>
              {confirmAction === 'temp'
                ? 'Temporary Files'
                : confirmAction === 'orphans'
                  ? 'Orphaned Deleted-Project Media'
                  : confirmAction === 'mixer'
                    ? 'Background / Mixer Audio Stems'
                    : 'Cached Exported MP4 Videos'}
            </strong>
            ? Saved projects and Music Library songs will remain untouched.
          </span>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => void handleConfirmCleanup()}
              className="flex-1 sm:flex-none px-3.5 py-2 min-h-[38px] rounded-lg bg-rose-500 text-white font-semibold"
            >
              Confirm Cleanup
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="flex-1 sm:flex-none px-3 py-2 min-h-[38px] rounded-lg bg-white/[0.08] text-slate-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Cleanup Actions */}
      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
        <h2 className="font-display text-base font-semibold text-white">
          Safe Storage Maintenance (Requires Confirmation Before Deleting Stored Media)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setConfirmAction('temp')}
            className="p-3.5 rounded-xl bg-[#080C17] hover:border-amber-400/50 border border-white/[0.08] text-left space-y-1"
          >
            <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <Trash2 className="h-3.5 w-3.5" />
              Clean Temporary Files
            </p>
            <p className="text-[11px] text-slate-400">
              {breakdown?.tempFilesCount ?? 0} items ({formatBytes(breakdown?.tempFilesBytes ?? 0)})
            </p>
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('orphans')}
            className="p-3.5 rounded-xl bg-[#080C17] hover:border-amber-400/50 border border-white/[0.08] text-left space-y-1"
          >
            <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" />
              Clean Orphaned Project Media
            </p>
            <p className="text-[11px] text-slate-400">
              {breakdown?.orphanedProjectMediaCount ?? 0} orphan(s) ({formatBytes(breakdown?.orphanedProjectMediaBytes ?? 0)})
            </p>
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('mixer')}
            className="p-3.5 rounded-xl bg-[#080C17] hover:border-amber-400/50 border border-white/[0.08] text-left space-y-1"
          >
            <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Trash2 className="h-3.5 w-3.5 text-rose-300" />
              Clear Mixer Audio Cache
            </p>
            <p className="text-[11px] text-slate-400">
              {breakdown?.mixerMediaCount ?? 0} files ({formatBytes(breakdown?.mixerMediaBytes ?? 0)})
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              const count = onRevokeUnusedBlobUrls();
              setStatusMsg(`Released ${count} in-memory object blob URL(s) and updated RAM references.`);
            }}
            className="p-3.5 rounded-xl bg-[#080C17] hover:border-amber-400/50 border border-white/[0.08] text-left space-y-1"
          >
            <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Revoke Unused Blob URLs
            </p>
            <p className="text-[11px] text-slate-400">
              Duplicates detected: {breakdown?.duplicateCount ?? 0}
            </p>
          </button>
        </div>
      </section>

      {/* Cached Exported Videos */}
      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Cached Exported MP4 Videos ({exportedList.length})
            </h2>
          </div>
          {exportedList.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmAction('exported')}
              className="text-xs text-rose-300 hover:underline"
            >
              Clear All Exported Cache
            </button>
          )}
        </div>

        {exportedList.length === 0 ? (
          <p className="text-xs text-slate-400">
            No cached MP4 exports stored in IndexedDB yet. Rendered MP4 videos appear here for download and space tracking.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {exportedList.map((item) => (
              <div
                key={item.key}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-white truncate">{item.fileName}</p>
                  <p className="text-[11px] font-mono text-slate-400 break-words">
                    {formatBytes(item.sizeBytes)} · Exported {new Date(item.updatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const url = URL.createObjectURL(item.blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = item.fileName;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1500);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-amber-400 text-slate-950 font-semibold"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void deleteCategorizedMedia(item.key).then(refresh);
                    }}
                    className="p-2 min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/10 border border-white/[0.08]"
                    aria-label={`Delete ${item.fileName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
