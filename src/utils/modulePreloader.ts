import React, { lazy } from 'react';
import type { ModuleId } from '../types/studio';

function isRetryableModuleError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('networkerror') ||
    lower.includes('fetch')
  );
}

export async function importWithRetry<T>(
  factory: () => Promise<T>,
  retries = 3,
  baseDelayMs = 350
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await factory();
    } catch (error) {
      lastError = error;
      if (attempt >= retries || !isRetryableModuleError(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
    }
  }
  throw lastError;
}

export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(() => importWithRetry(factory));
}

export const MODULE_IMPORTERS = {
  home: () =>
    import('../components/modules/FrontPageHubModule').then((m) => ({
      default: m.FrontPageHubModule,
    })),
  passport: () =>
    import('../components/modules/PassportStudioModule').then((m) => ({
      default: m.PassportStudioModule,
    })),
  batchphoto: () =>
    import('../components/modules/BatchPassportModule').then((m) => ({
      default: m.BatchPassportModule,
    })),
  idscanner: () =>
    import('../components/modules/IdScannerModule').then((m) => ({
      default: m.IdScannerModule,
    })),
  a4scanner: () =>
    import('../components/modules/A4DocumentScannerModule').then((m) => ({
      default: m.A4DocumentScannerModule,
    })),
  teletalk: () =>
    import('../components/modules/TeletalkResizerModule').then((m) => ({
      default: m.TeletalkResizerModule,
    })),
  doctemplates: () =>
    import('../components/modules/ReadyDocTemplatesModule').then((m) => ({
      default: m.ReadyDocTemplatesModule,
    })),
  handwritingocr: () =>
    import('../components/modules/HandwritingOcrModule').then((m) => ({
      default: m.HandwritingOcrModule,
    })),
  letterhead: () =>
    import('../components/modules/LetterheadStudioModule').then((m) => ({
      default: m.LetterheadStudioModule,
    })),
  pdftools: () =>
    import('../components/modules/PdfStudioModule').then((m) => ({
      default: m.PdfStudioModule,
    })),
  bdtoolkit: () =>
    import('../components/modules/BdToolkitModule').then((m) => ({
      default: m.BdToolkitModule,
    })),
  utilities: () =>
    import('../components/modules/ShopUtilitiesModule').then((m) => ({
      default: m.ShopUtilitiesModule,
    })),
  aistudio: () =>
    import('../components/modules/AiCreativeStudioModule').then((m) => ({
      default: m.AiCreativeStudioModule,
    })),
  extratools: () =>
    import('../components/modules/ExtraToolsSuiteModule').then((m) => ({
      default: m.ExtraToolsSuiteModule,
    })),
  showcase3d: () =>
    import('../components/modules/ThreeStudioSceneModule').then((m) => ({
      default: m.ThreeStudioSceneModule,
    })),
  admin: () =>
    import('../components/modules/AdminControlPanelModule').then((m) => ({
      default: m.AdminControlPanelModule,
    })),
};

const preloadedPromises = new Map<ModuleId, Promise<unknown>>();
let printableDocsPreloaded = false;

export function getModuleImporter<K extends ModuleId>(id: K): (typeof MODULE_IMPORTERS)[K] {
  const baseImporter = MODULE_IMPORTERS[id] as () => Promise<
    Awaited<ReturnType<(typeof MODULE_IMPORTERS)[K]>>
  >;
  return (() => importWithRetry(baseImporter)) as (typeof MODULE_IMPORTERS)[K];
}

export function preloadModule(id: ModuleId): void {
  const importer = MODULE_IMPORTERS[id] as (() => Promise<unknown>) | undefined;
  if (!importer || preloadedPromises.has(id)) return;
  const p = importWithRetry<unknown>(importer, 2, 400).catch(() => {
    preloadedPromises.delete(id);
  });
  preloadedPromises.set(id, p);
}

export function preloadPrintableFormsChunk(): void {
  if (printableDocsPreloaded) return;
  printableDocsPreloaded = true;
  void import('../components/print/StudioPrintableDocuments').catch(() => {
    printableDocsPreloaded = false;
  });
}

const CORE_PREFETCH_ORDER: ModuleId[] = [
  'passport',
  'batchphoto',
  'idscanner',
  'utilities',
  'doctemplates',
  'handwritingocr',
  'a4scanner',
  'teletalk',
  'pdftools',
  'bdtoolkit',
  'extratools',
  'letterhead',
  'aistudio',
];

function isConstrainedConnection(): boolean {
  try {
    const nav = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    };
    if (nav.connection?.saveData) return true;
    const eff = nav.connection?.effectiveType;
    if (eff === 'slow-2g' || eff === '2g') return true;
  } catch {
    // ignore
  }
  return false;
}

/**
 * Quietly warms core tool chunks in idle browser frames after login so opening any tool is instant.
 * Heavy 3D/Three.js (`showcase3d`) stays on-demand/hover only.
 */
export function scheduleIdleModulePrefetch(isAdmin: boolean): () => void {
  if (isConstrainedConnection()) return () => {};

  let cancelled = false;
  const queue: ModuleId[] = isAdmin
    ? [...CORE_PREFETCH_ORDER, 'admin']
    : [...CORE_PREFETCH_ORDER];
  let index = 0;
  let timerId: number | null = null;

  const scheduleNext = (delayMs: number) => {
    if (cancelled || index >= queue.length) return;
    const ric = (window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }).requestIdleCallback;

    timerId = window.setTimeout(() => {
      if (cancelled) return;
      if (typeof ric === 'function') {
        ric(
          () => {
            if (cancelled) return;
            const mod = queue[index++];
            if (mod) preloadModule(mod);
            scheduleNext(140);
          },
          { timeout: 1200 }
        );
      } else {
        const mod = queue[index++];
        if (mod) preloadModule(mod);
        scheduleNext(160);
      }
    }, delayMs);
  };

  scheduleNext(650);

  return () => {
    cancelled = true;
    if (timerId !== null) window.clearTimeout(timerId);
  };
}
