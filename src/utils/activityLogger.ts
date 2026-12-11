import { UserActivityCategory } from '../types/studio';

export interface ActiveTrackerContext {
  uid: string;
  email: string;
  moduleId: string;
  moduleName: string;
  section: string;
}

export interface ActivityLogInput {
  category: UserActivityCategory;
  actionTitle: string;
  details?: string;
  moduleId?: string;
  moduleName?: string;
  section?: string;
  fileName?: string;
  fileType?: string;
  fileSizeBytes?: number;
}

type ActivitySinkFn = (
  uid: string,
  email: string,
  entry: Required<ActivityLogInput>
) => Promise<void>;

let activeCtx: ActiveTrackerContext | null = null;
let registeredSink: ActivitySinkFn | null = null;
const recentFingerprints = new Map<string, number>();

export function registerActivitySink(fn: ActivitySinkFn): void {
  registeredSink = fn;
}

export function setActivityContext(ctx: ActiveTrackerContext | null): void {
  activeCtx = ctx;
}

export function getActivityContext(): ActiveTrackerContext | null {
  return activeCtx;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round((bytes / 1024) * 10) / 10} KB`;
  return `${Math.round((bytes / (1024 * 1024)) * 100) / 100} MB`;
}

export function logSilentActivity(input: ActivityLogInput): void {
  const ctx = activeCtx;
  if (!ctx || !ctx.uid) return;

  const moduleId = (input.moduleId || ctx.moduleId || 'home').slice(0, 60);
  // Do not log admin's own inspections inside the admin panel
  if (moduleId === 'admin') return;

  const moduleName = (input.moduleName || ctx.moduleName || 'Studio Workspace').slice(0, 120);
  const section = (input.section ?? ctx.section ?? moduleName).slice(0, 140);
  const actionTitle = (input.actionTitle || 'Studio Action').slice(0, 180);
  const details = (input.details || '').slice(0, 600);
  const fileName = (input.fileName || '').slice(0, 260);
  const fileType = (input.fileType || '').slice(0, 100);
  const fileSizeBytes =
    typeof input.fileSizeBytes === 'number' && Number.isFinite(input.fileSizeBytes) && input.fileSizeBytes >= 0
      ? Math.round(input.fileSizeBytes)
      : 0;

  const now = Date.now();
  const fingerprint = `${ctx.uid}|${input.category}|${moduleId}|${section}|${actionTitle}|${fileName}`;
  const prevTs = recentFingerprints.get(fingerprint);
  if (prevTs && now - prevTs < 1200) {
    return;
  }
  recentFingerprints.set(fingerprint, now);
  if (recentFingerprints.size > 40) {
    const cutoff = now - 5000;
    for (const [k, ts] of recentFingerprints.entries()) {
      if (ts < cutoff) recentFingerprints.delete(k);
    }
  }

  const normalized: Required<ActivityLogInput> = {
    category: input.category,
    actionTitle,
    details,
    moduleId,
    moduleName,
    section,
    fileName,
    fileType,
    fileSizeBytes,
  };

  const uid = ctx.uid;
  const email = ctx.email || `${uid}@studio.local`;

  setTimeout(() => {
    if (registeredSink) {
      void registeredSink(uid, email, normalized).catch(() => {});
      return;
    }
    void import('./firebaseClient')
      .then((m) => m.recordUserActivityLog(uid, email, normalized))
      .catch(() => {});
  }, 0);
}
