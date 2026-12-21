import type { RenderJobRecord } from '../types/studio';
import { openMediaDb } from './mediaStorage';

const JOBS_STORE = 'active_jobs';
const FALLBACK_KEY = 'sainiwalaa_active_jobs_fallback_v1';
const MAX_JOBS = 15;

function readFallbackJobs(): RenderJobRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RenderJobRecord[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackJobs(jobs: RenderJobRecord[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(jobs.slice(0, MAX_JOBS)));
  } catch {
    // ignore storage quota error in fallback
  }
}

export async function saveActiveJob(job: RenderJobRecord): Promise<void> {
  const db = await openMediaDb();
  if (!db || !db.objectStoreNames.contains(JOBS_STORE)) {
    const existing = readFallbackJobs().filter((j) => j.jobId !== job.jobId);
    writeFallbackJobs([job, ...existing]);
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(JOBS_STORE, 'readwrite');
      tx.objectStore(JOBS_STORE).put(job);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadActiveJobs(): Promise<RenderJobRecord[]> {
  const db = await openMediaDb();
  if (!db || !db.objectStoreNames.contains(JOBS_STORE)) {
    return readFallbackJobs().sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(JOBS_STORE, 'readonly');
      const req = tx.objectStore(JOBS_STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result as RenderJobRecord[] | undefined) ?? [];
        resolve(rows.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_JOBS));
      };
      req.onerror = () => resolve(readFallbackJobs());
    } catch {
      resolve(readFallbackJobs());
    }
  });
}

export async function deleteActiveJob(jobId: string): Promise<void> {
  const db = await openMediaDb();
  if (!db || !db.objectStoreNames.contains(JOBS_STORE)) {
    writeFallbackJobs(readFallbackJobs().filter((j) => j.jobId !== jobId));
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(JOBS_STORE, 'readwrite');
      tx.objectStore(JOBS_STORE).delete(jobId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Pure helper to mark browser-only rendering jobs left in `running` state after refresh as `interrupted`.
 * Never falsely claims browser rendering continues after reload.
 */
export function markInterruptedRenderJobsList(jobs: RenderJobRecord[]): {
  updated: RenderJobRecord[];
  interrupted: RenderJobRecord[];
} {
  const interrupted: RenderJobRecord[] = [];
  const updated = jobs.map((job) => {
    if (job.type === 'render' && job.status === 'running') {
      const next: RenderJobRecord = {
        ...job,
        status: 'interrupted',
        message:
          'Interrupted — Ready to Re-run. Browser-only rendering stops when the page is refreshed or closed.',
        updatedAt: Date.now(),
      };
      interrupted.push(next);
      return next;
    }
    return job;
  });
  return { updated, interrupted };
}

export async function reconcileInterruptedJobsOnBoot(): Promise<RenderJobRecord[]> {
  const jobs = await loadActiveJobs();
  const { interrupted } = markInterruptedRenderJobsList(jobs);
  for (const job of interrupted) {
    await saveActiveJob(job);
  }
  return interrupted;
}
