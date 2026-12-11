import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  FileUser,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  Printer,
  Scissors,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { PrintJobPayload } from '../../types/studio';
import {
  applyStudioRetouchAndFilters,
  canvasTo300DpiJpegDataUrl,
  computeOfflineAutoRetouch,
  decontaminateCutoutEdges,
  exportMultiPageA4Pdf,
  imageToCanvas,
  loadImageElement,
  preloadBackgroundNeuralModel,
  removeBackgroundNeural,
  removeBackgroundSubjectAware,
} from '../../utils/imageProcessing';
import { geminiPassportBgRemove } from '../../utils/geminiApiClient';
import { logSilentActivity } from '../../utils/activityLogger';

interface BatchPassportModuleProps {
  onTriggerPrint: (payload: PrintJobPayload) => void;
  onUseInCv?: (dataUrl: string) => void;
  onRegisterProcessedPhoto?: (dataUrl: string, label: string) => void;
}

type BgColorMode = 'original' | 'white' | 'blue' | 'custom';
type IndividualSizeMode = 'passport' | 'stamp';
type JointSizeMode = 'joint_passport' | 'joint_stamp';

interface BatchPhotoItem {
  id: string;
  name: string;
  rawCanvas: HTMLCanvasElement;
  cutoutCanvas: HTMLCanvasElement | null;
  previewUrl: string;
  bgMode: BgColorMode;
  customHex: string;
  autoEnhance: boolean;
  sizeMode: IndividualSizeMode;
  copies: number;
  isProcessing: boolean;
  aiDone: boolean;
  error?: string;
}

interface JointPhotoEntry {
  id: string;
  leftId: string;
  rightId: string;
  label: string;
  bgMode: Exclude<BgColorMode, 'original'>;
  customHex: string;
  sizeMode: JointSizeMode;
  copies: number;
  previewUrl: string;
}

interface SheetTileJob {
  widthPx: number;
  heightPx: number;
  tileCanvas: HTMLCanvasElement;
  label: string;
}

const A4_W_300 = 2480;
const A4_H_300 = 3508;
const MM_TO_PX_300 = 300 / 25.4;

const SIZE_SPECS = {
  passport: { widthPx: 472, heightPx: 591, label: '40×50mm' },
  stamp: { widthPx: 236, heightPx: 295, label: '20×25mm' },
  joint_passport: { widthPx: 591, heightPx: 472, label: '50×40mm Joint' },
  joint_stamp: { widthPx: 295, heightPx: 236, label: '25×20mm Joint' },
} as const;

const COPY_QUICK_OPTIONS = [0, 2, 4, 6, 8, 10] as const;

function resolveBgHex(mode: BgColorMode, customHex: string): string | null {
  if (mode === 'white') return '#FFFFFF';
  if (mode === 'blue') return '#0066CC';
  if (mode === 'custom') return customHex || '#FFFFFF';
  return null;
}

function renderPortraitTileCanvas(
  sourceCanvas: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  bgHex: string | null,
  autoEnhance: boolean
): HTMLCanvasElement {
  let working = sourceCanvas;
  if (autoEnhance) {
    const adj = computeOfflineAutoRetouch(sourceCanvas);
    working = applyStudioRetouchAndFilters(sourceCanvas, adj);
  }

  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = bgHex || '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);

  // Upper-weighted center cover crop so top of head & shoulders fit passport framing cleanly
  const scale = Math.max(targetW / working.width, targetH / working.height);
  const dw = working.width * scale;
  const dh = working.height * scale;
  const dx = (targetW - dw) / 2;
  const dy = (targetH - dh) * 0.25;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(working, dx, dy, dw, dh);
  return out;
}

function renderJointTileCanvas(
  leftItem: BatchPhotoItem,
  rightItem: BatchPhotoItem,
  targetW: number,
  targetH: number,
  bgHex: string
): HTMLCanvasElement {
  const halfW = Math.floor(targetW / 2);
  const leftSrc = leftItem.cutoutCanvas || leftItem.rawCanvas;
  const rightSrc = rightItem.cutoutCanvas || rightItem.rawCanvas;

  let leftProc = leftSrc;
  if (leftItem.autoEnhance) {
    leftProc = applyStudioRetouchAndFilters(leftSrc, computeOfflineAutoRetouch(leftSrc));
  }
  let rightProc = rightSrc;
  if (rightItem.autoEnhance) {
    rightProc = applyStudioRetouchAndFilters(rightSrc, computeOfflineAutoRetouch(rightSrc));
  }

  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, targetW, targetH);

  const drawPerson = (img: HTMLCanvasElement, slotX: number, slotW: number) => {
    const s = Math.max(slotW / img.width, targetH / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    const dx = slotX + (slotW - dw) / 2;
    const dy = (targetH - dh) * 0.22;
    ctx.save();
    ctx.beginPath();
    ctx.rect(slotX, 0, slotW, targetH);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  };

  drawPerson(leftProc, 0, halfW);
  drawPerson(rightProc, halfW, targetW - halfW);

  // Clean subtle hairline studio border around tile
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, targetW - 2, targetH - 2);
  return out;
}

export const BatchPassportModule: React.FC<BatchPassportModuleProps> = ({
  onTriggerPrint,
  onUseInCv,
  onRegisterProcessedPhoto,
}) => {
  const [photos, setPhotos] = useState<BatchPhotoItem[]>([]);
  const [jointEntries, setJointEntries] = useState<JointPhotoEntry[]>([]);
  const [jointLeftId, setJointLeftId] = useState<string>('');
  const [jointRightId, setJointRightId] = useState<string>('');
  const [jointBgMode, setJointBgMode] = useState<Exclude<BgColorMode, 'original'>>('blue');
  const [jointCustomHex, setJointCustomHex] = useState<string>('#1D70B8');
  const [jointSizeMode, setJointSizeMode] = useState<JointSizeMode>('joint_passport');
  const [jointCopies, setJointCopies] = useState<number>(4);

  const [batchProcessing, setBatchProcessing] = useState(false);
  const [batchProgressText, setBatchProgressText] = useState<string | null>(null);
  const [defaultBgMode, setDefaultBgMode] = useState<BgColorMode>('blue');
  const [defaultCustomHex, setDefaultCustomHex] = useState<string>('#0066CC');
  const [defaultAutoEnhance, setDefaultAutoEnhance] = useState<boolean>(true);

  const [sheetMarginMm, setSheetMarginMm] = useState<number>(8);
  const [sheetGapMm, setSheetGapMm] = useState<number>(3.5);
  const [showCutGuides, setShowCutGuides] = useState<boolean>(true);
  const [activeSheetIdx, setActiveSheetIdx] = useState<number>(0);
  const [exporting, setExporting] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Quietly warm neural portrait weights when user opens Batch Photo Studio
  useEffect(() => {
    void preloadBackgroundNeuralModel();
  }, []);

  // Keep joint selector defaults synced with available uploaded photos
  useEffect(() => {
    if (photos.length >= 1 && !photos.some((p) => p.id === jointLeftId)) {
      setJointLeftId(photos[0].id);
    }
    if (photos.length >= 2 && !photos.some((p) => p.id === jointRightId)) {
      setJointRightId(photos[1].id);
    } else if (photos.length === 1 && !photos.some((p) => p.id === jointRightId)) {
      setJointRightId(photos[0].id);
    }
  }, [photos, jointLeftId, jointRightId]);

  const rebuildItemPreview = useCallback((item: BatchPhotoItem): BatchPhotoItem => {
    const src = item.cutoutCanvas && item.bgMode !== 'original' ? item.cutoutCanvas : item.rawCanvas;
    const bgHex = resolveBgHex(item.bgMode, item.customHex);
    const spec = SIZE_SPECS[item.sizeMode];
    const tile = renderPortraitTileCanvas(
      src,
      Math.round(spec.widthPx * 0.55),
      Math.round(spec.heightPx * 0.55),
      bgHex,
      item.autoEnhance
    );
    return {
      ...item,
      previewUrl: tile.toDataURL('image/jpeg', 0.88),
    };
  }, []);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;

    const added: BatchPhotoItem[] = [];
    for (const file of files) {
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read image'));
          reader.readAsDataURL(file);
        });
        const img = await loadImageElement(dataUrl);
        const rawCanvas = imageToCanvas(img, 960);
        const id = `batch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const baseItem: BatchPhotoItem = {
          id,
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 26) || 'Customer',
          rawCanvas,
          cutoutCanvas: null,
          previewUrl: '',
          bgMode: defaultBgMode,
          customHex: defaultCustomHex,
          autoEnhance: defaultAutoEnhance,
          sizeMode: 'passport',
          copies: 4,
          isProcessing: false,
          aiDone: false,
        };
        added.push(rebuildItemPreview(baseItem));
      } catch {
        // skip unreadable file
      }
    }

    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added]);
      logSilentActivity({
        category: 'file_upload',
        moduleId: 'batchphoto',
        moduleName: 'Batch & Joint Photo',
        section: 'Multi-Upload Queue',
        actionTitle: `Uploaded ${added.length} customer photo(s) to Batch Studio`,
        fileName: added.map((a) => a.name).join(', ').slice(0, 120),
      });
    }
  };

  const runFreeAiBgRemovalForPhoto = async (photoId: string): Promise<void> => {
    const target = photos.find((p) => p.id === photoId);
    if (!target) return;

    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, isProcessing: true, error: undefined } : p))
    );

    try {
      const source = target.rawCanvas;
      const [guideRes, neuralCanvas] = await Promise.all([
        geminiPassportBgRemove({
          imageDataUrl: source.toDataURL('image/jpeg', 0.84),
        }).catch(() => null),
        removeBackgroundNeural(source).catch(() => null),
      ]);
      const aiAnalysis = guideRes?.analysis ?? null;

      let finalCutout: HTMLCanvasElement;
      if (neuralCanvas) {
        finalCutout = aiAnalysis?.bgColorRgb
          ? decontaminateCutoutEdges(neuralCanvas, aiAnalysis.bgColorRgb)
          : neuralCanvas;
      } else {
        finalCutout = removeBackgroundSubjectAware(source, aiAnalysis, 42);
      }

      setPhotos((prev) =>
        prev.map((p) => {
          if (p.id !== photoId) return p;
          const nextMode: BgColorMode = p.bgMode === 'original' ? 'blue' : p.bgMode;
          const updated = rebuildItemPreview({
            ...p,
            cutoutCanvas: finalCutout,
            bgMode: nextMode,
            aiDone: true,
            isProcessing: false,
          });
          if (onRegisterProcessedPhoto) {
            onRegisterProcessedPhoto(updated.previewUrl, updated.name);
          }
          return updated;
        })
      );
    } catch (err: any) {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? { ...p, isProcessing: false, error: err?.message || 'BG removal failed' }
            : p
        )
      );
    }
  };

  const handleBatchProcessAll = async () => {
    if (batchProcessing || photos.length === 0) return;
    setBatchProcessing(true);
    try {
      const targets = photos.filter((p) => !p.aiDone);
      const list = targets.length > 0 ? targets : photos;
      for (let i = 0; i < list.length; i++) {
        setBatchProgressText(`Free AI Processing ${i + 1} / ${list.length}: ${list[i].name}`);
        await runFreeAiBgRemovalForPhoto(list[i].id);
      }
      setBatchProgressText(`Completed ${list.length} portrait(s) with clean hair edges.`);
    } finally {
      setBatchProcessing(false);
    }
  };

  const updatePhotoItem = (
    id: string,
    updater: (prev: BatchPhotoItem) => BatchPhotoItem
  ) => {
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return rebuildItemPreview(updater(p));
      })
    );
  };

  const removePhotoItem = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    setJointEntries((prev) => prev.filter((j) => j.leftId !== id && j.rightId !== id));
  };

  // Refresh joint previews whenever member photos or joint settings change
  useEffect(() => {
    setJointEntries((prev) =>
      prev
        .map((entry) => {
          const left = photos.find((p) => p.id === entry.leftId);
          const right = photos.find((p) => p.id === entry.rightId);
          if (!left || !right) return null;
          const spec = SIZE_SPECS[entry.sizeMode];
          const hex = resolveBgHex(entry.bgMode, entry.customHex) || '#0066CC';
          const tile = renderJointTileCanvas(
            left,
            right,
            Math.round(spec.widthPx * 0.6),
            Math.round(spec.heightPx * 0.6),
            hex
          );
          return {
            ...entry,
            label: `${left.name} + ${right.name}`,
            previewUrl: tile.toDataURL('image/jpeg', 0.9),
          };
        })
        .filter((e): e is JointPhotoEntry => Boolean(e))
    );
  }, [photos]);

  const handleAddJointPhoto = () => {
    const left = photos.find((p) => p.id === jointLeftId);
    const right = photos.find((p) => p.id === jointRightId);
    if (!left || !right) return;
    const spec = SIZE_SPECS[jointSizeMode];
    const hex = resolveBgHex(jointBgMode, jointCustomHex) || '#0066CC';
    const tile = renderJointTileCanvas(
      left,
      right,
      Math.round(spec.widthPx * 0.6),
      Math.round(spec.heightPx * 0.6),
      hex
    );
    const newEntry: JointPhotoEntry = {
      id: `joint-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leftId: left.id,
      rightId: right.id,
      label: `${left.name} + ${right.name}`,
      bgMode: jointBgMode,
      customHex: jointCustomHex,
      sizeMode: jointSizeMode,
      copies: jointCopies,
      previewUrl: tile.toDataURL('image/jpeg', 0.9),
    };
    setJointEntries((prev) => [...prev, newEntry]);
  };

  // Live merged preview for the Joint Photo builder controls
  const liveJointDraftUrl = useMemo(() => {
    const left = photos.find((p) => p.id === jointLeftId);
    const right = photos.find((p) => p.id === jointRightId);
    if (!left || !right) return null;
    const spec = SIZE_SPECS[jointSizeMode];
    const hex = resolveBgHex(jointBgMode, jointCustomHex) || '#0066CC';
    return renderJointTileCanvas(
      left,
      right,
      Math.round(spec.widthPx * 0.6),
      Math.round(spec.heightPx * 0.6),
      hex
    ).toDataURL('image/jpeg', 0.88);
  }, [photos, jointLeftId, jointRightId, jointSizeMode, jointBgMode, jointCustomHex]);

  // Build Smart Multi-Sheet A4 Layouts (300 DPI calibrated coordinates)
  const sheetBuildResult = useMemo(() => {
    const jobs: SheetTileJob[] = [];

    for (const item of photos) {
      if (item.copies <= 0) continue;
      const spec = SIZE_SPECS[item.sizeMode];
      const src =
        item.cutoutCanvas && item.bgMode !== 'original' ? item.cutoutCanvas : item.rawCanvas;
      const bgHex = resolveBgHex(item.bgMode, item.customHex);
      const tile = renderPortraitTileCanvas(
        src,
        spec.widthPx,
        spec.heightPx,
        bgHex,
        item.autoEnhance
      );
      for (let c = 0; c < item.copies; c++) {
        jobs.push({
          widthPx: spec.widthPx,
          heightPx: spec.heightPx,
          tileCanvas: tile,
          label: item.name,
        });
      }
    }

    for (const joint of jointEntries) {
      if (joint.copies <= 0) continue;
      const left = photos.find((p) => p.id === joint.leftId);
      const right = photos.find((p) => p.id === joint.rightId);
      if (!left || !right) continue;
      const spec = SIZE_SPECS[joint.sizeMode];
      const hex = resolveBgHex(joint.bgMode, joint.customHex) || '#0066CC';
      const tile = renderJointTileCanvas(left, right, spec.widthPx, spec.heightPx, hex);
      for (let c = 0; c < joint.copies; c++) {
        jobs.push({
          widthPx: spec.widthPx,
          heightPx: spec.heightPx,
          tileCanvas: tile,
          label: joint.label,
        });
      }
    }

    const marginPx = Math.round(sheetMarginMm * MM_TO_PX_300);
    const gapPx = Math.round(sheetGapMm * MM_TO_PX_300);

    type PlacedTile = SheetTileJob & { x: number; y: number };
    const pages: PlacedTile[][] = [];
    let currentPage: PlacedTile[] = [];
    let cursorX = marginPx;
    let cursorY = marginPx;
    let rowMaxH = 0;

    for (const job of jobs) {
      if (cursorX + job.widthPx > A4_W_300 - marginPx) {
        cursorX = marginPx;
        cursorY += rowMaxH + gapPx;
        rowMaxH = 0;
      }
      if (cursorY + job.heightPx > A4_H_300 - marginPx) {
        pages.push(currentPage);
        currentPage = [];
        cursorX = marginPx;
        cursorY = marginPx;
        rowMaxH = 0;
      }
      currentPage.push({ ...job, x: cursorX, y: cursorY });
      cursorX += job.widthPx + gapPx;
      rowMaxH = Math.max(rowMaxH, job.heightPx);
    }
    if (currentPage.length > 0 || pages.length === 0) {
      pages.push(currentPage);
    }

    return { totalPhotos: jobs.length, pages };
  }, [photos, jointEntries, sheetMarginMm, sheetGapMm]);

  useEffect(() => {
    if (activeSheetIdx >= sheetBuildResult.pages.length) {
      setActiveSheetIdx(Math.max(0, sheetBuildResult.pages.length - 1));
    }
  }, [sheetBuildResult.pages.length, activeSheetIdx]);

  const renderSheetPageCanvas = useCallback(
    (pageIndex: number, scale = 1): HTMLCanvasElement => {
      const sheet = document.createElement('canvas');
      sheet.width = Math.round(A4_W_300 * scale);
      sheet.height = Math.round(A4_H_300 * scale);
      const ctx = sheet.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      ctx.save();
      ctx.scale(scale, scale);

      const pageTiles = sheetBuildResult.pages[pageIndex] || [];
      for (const tile of pageTiles) {
        ctx.drawImage(tile.tileCanvas, tile.x, tile.y, tile.widthPx, tile.heightPx);

        if (showCutGuides) {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
          ctx.lineWidth = 2;
          ctx.strokeRect(tile.x, tile.y, tile.widthPx, tile.heightPx);

          // Crisp corner trim marks outside tile
          const tick = 14;
          const pad = 4;
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          // Top-left
          ctx.moveTo(tile.x - pad - tick, tile.y);
          ctx.lineTo(tile.x - pad, tile.y);
          ctx.moveTo(tile.x, tile.y - pad - tick);
          ctx.lineTo(tile.x, tile.y - pad);
          // Top-right
          ctx.moveTo(tile.x + tile.widthPx + pad, tile.y);
          ctx.lineTo(tile.x + tile.widthPx + pad + tick, tile.y);
          ctx.moveTo(tile.x + tile.widthPx, tile.y - pad - tick);
          ctx.lineTo(tile.x + tile.widthPx, tile.y - pad);
          // Bottom-left
          ctx.moveTo(tile.x - pad - tick, tile.y + tile.heightPx);
          ctx.lineTo(tile.x - pad, tile.y + tile.heightPx);
          ctx.moveTo(tile.x, tile.y + tile.heightPx + pad);
          ctx.lineTo(tile.x, tile.y + tile.heightPx + pad + tick);
          // Bottom-right
          ctx.moveTo(tile.x + tile.widthPx + pad, tile.y + tile.heightPx);
          ctx.lineTo(tile.x + tile.widthPx + pad + tick, tile.y + tile.heightPx);
          ctx.moveTo(tile.x + tile.widthPx, tile.y + tile.heightPx + pad);
          ctx.lineTo(tile.x + tile.widthPx, tile.y + tile.heightPx + pad + tick);
          ctx.stroke();
        }
      }

      ctx.restore();
      return sheet;
    },
    [sheetBuildResult.pages, showCutGuides]
  );

  const activePreviewUrl = useMemo(() => {
    if (sheetBuildResult.totalPhotos === 0) return null;
    const canvas = renderSheetPageCanvas(activeSheetIdx, 0.34);
    return canvas.toDataURL('image/jpeg', 0.88);
  }, [sheetBuildResult.totalPhotos, activeSheetIdx, renderSheetPageCanvas]);

  const handlePrintActiveSheet = () => {
    if (sheetBuildResult.totalPhotos === 0) return;
    const sheet = renderSheetPageCanvas(activeSheetIdx, 1);
    onTriggerPrint({
      type: 'sheet-image',
      title: `Batch Passport & Joint Sheet (${activeSheetIdx + 1}/${sheetBuildResult.pages.length})`,
      dataUrl: sheet.toDataURL('image/png'),
      pageSize: 'A4',
    });
  };

  const handleDownloadActiveJpg = async () => {
    if (sheetBuildResult.totalPhotos === 0 || exporting) return;
    setExporting('jpg');
    try {
      const sheet = renderSheetPageCanvas(activeSheetIdx, 1);
      const jpg300 = await canvasTo300DpiJpegDataUrl(sheet, 0.96, 300);
      const a = document.createElement('a');
      a.href = jpg300;
      a.download = `abirstudioai-batch-sheet-${activeSheetIdx + 1}-300dpi.jpg`;
      a.click();
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadAllSheetsPdf = async () => {
    if (sheetBuildResult.totalPhotos === 0 || exporting) return;
    setExporting('pdf');
    try {
      const pageUrls: string[] = [];
      for (let i = 0; i < sheetBuildResult.pages.length; i++) {
        const sheet = renderSheetPageCanvas(i, 1);
        pageUrls.push(await canvasTo300DpiJpegDataUrl(sheet, 0.95, 300));
      }
      await exportMultiPageA4Pdf(
        pageUrls,
        `abirstudioai-batch-a4-${sheetBuildResult.totalPhotos}photos.pdf`
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Batch Passport &amp; Joint Photo Processor
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ব্যাচ পাসপোর্ট ও যৌথ ছবি · Upload 10+ Photos · 1-Click Free AI BG &amp; Retouch · Joint Merger · Smart A4 Sheet Auto-Layout
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#F4B400]" />
            Add Photos (10+ Batch)
          </button>

          {photos.length > 0 && (
            <button
              type="button"
              disabled={batchProcessing}
              onClick={() => void handleBatchProcessAll()}
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#0F4C81] bg-[#0F4C81]/10 px-3.5 py-2 text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/20 disabled:opacity-50 dark:border-[#F4B400]/60 dark:bg-[#F4B400]/15 dark:text-[#F4B400] cursor-pointer whitespace-nowrap"
            >
              {batchProcessing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {batchProcessing ? 'Processing Batch...' : 'Auto AI BG + Enhance All'}
            </button>
          )}
        </div>
      </div>

      {batchProgressText && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-100">
          <span className="inline-flex items-center gap-2">
            {batchProcessing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            )}
            {batchProgressText}
          </span>
          {!batchProcessing && (
            <button
              type="button"
              onClick={() => setBatchProgressText(null)}
              className="text-[11px] font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Upload Dropzone & Global Batch Defaults */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFilesSelected(e.dataTransfer.files);
        }}
        className={`rounded-xl border-2 border-dashed p-5 transition-colors ${
          dragOver
            ? 'border-[#0F4C81] bg-sky-50/70 dark:border-[#F4B400] dark:bg-slate-800'
            : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
        }`}
      >
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F4C81]/10 text-[#0F4C81] dark:bg-[#F4B400]/15 dark:text-[#F4B400]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                একসাথে ১০+ কাস্টমারের ছবি ড্র্যাগ বা সিলেক্ট করুন
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Supports JPG, PNG, WebP · Auto-packs individual + joint prints onto 300 DPI A4 sheet
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Default BG:
            </span>
            {(
              [
                { mode: 'white', label: 'White', hex: '#FFFFFF' },
                { mode: 'blue', label: 'Studio Blue', hex: '#0066CC' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.mode}
                type="button"
                onClick={() => setDefaultBgMode(opt.mode)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  defaultBgMode === opt.mode
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-sm border border-slate-300"
                  style={{ backgroundColor: opt.hex }}
                />
                {opt.label}
              </button>
            ))}
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultAutoEnhance}
                onChange={(e) => setDefaultAutoEnhance(e.target.checked)}
                className="accent-[#0F4C81]"
              />
              Auto Enhance
            </label>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Queue + Joint Merger (Left 7) | Smart A4 Auto-Layout Sheet (Right 5) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left Workspace (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Customer Queue Cards */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Customer Photo Queue ({photos.length})
              </h3>
              {photos.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotos([]);
                    setJointEntries([]);
                  }}
                  className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {photos.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                কোনো ছবি যুক্ত করা হয়নি। উপরে &ldquo;Add Photos&rdquo; বাটনে ক্লিক করে একসাথে ২–২০টি ছবি সিলেক্ট করুন।
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {photos.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex gap-3">
                      <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-600">
                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                        {item.isProcessing && (
                          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 text-white">
                            <Loader2 className="h-5 w-5 animate-spin" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-1">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              setPhotos((prev) =>
                                prev.map((p) =>
                                  p.id === item.id ? { ...p, name: e.target.value } : p
                                )
                              )
                            }
                            className="w-full truncate rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-bold text-slate-900 focus:border-slate-300 focus:bg-white dark:text-white dark:focus:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => removePhotoItem(item.id)}
                            title="Remove photo"
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Size + Free AI BG Button */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={item.isProcessing}
                            onClick={() => void runFreeAiBgRemovalForPhoto(item.id)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                              item.aiDone
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-[#0F4C81] text-white hover:bg-[#0c3d68]'
                            }`}
                          >
                            {item.aiDone ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Wand2 className="h-3 w-3 text-[#F4B400]" />
                            )}
                            {item.aiDone ? 'AI BG Ready' : 'AI BG Remove'}
                          </button>

                          <select
                            value={item.sizeMode}
                            onChange={(e) =>
                              updatePhotoItem(item.id, (p) => ({
                                ...p,
                                sizeMode: e.target.value as IndividualSizeMode,
                              }))
                            }
                            className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <option value="passport">Passport (40×50mm)</option>
                            <option value="stamp">Stamp (20×25mm)</option>
                          </select>
                        </div>

                        {/* BG Swatches + Auto Enhance */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            title="Original background"
                            onClick={() =>
                              updatePhotoItem(item.id, (p) => ({ ...p, bgMode: 'original' }))
                            }
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                              item.bgMode === 'original'
                                ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                            }`}
                          >
                            Orig
                          </button>
                          <button
                            type="button"
                            title="White #FFFFFF"
                            onClick={() =>
                              updatePhotoItem(item.id, (p) => ({ ...p, bgMode: 'white' }))
                            }
                            className={`h-5 w-5 rounded border bg-white cursor-pointer ${
                              item.bgMode === 'white'
                                ? 'ring-2 ring-[#0F4C81] border-[#0F4C81]'
                                : 'border-slate-300'
                            }`}
                          />
                          <button
                            type="button"
                            title="Studio Blue #0066CC"
                            onClick={() =>
                              updatePhotoItem(item.id, (p) => ({ ...p, bgMode: 'blue' }))
                            }
                            className={`h-5 w-5 rounded border bg-[#0066CC] cursor-pointer ${
                              item.bgMode === 'blue'
                                ? 'ring-2 ring-[#0F4C81] border-white dark:ring-[#F4B400]'
                                : 'border-slate-300'
                            }`}
                          />
                          <label
                            title="Custom BG Color"
                            className={`relative h-5 w-5 overflow-hidden rounded border cursor-pointer ${
                              item.bgMode === 'custom'
                                ? 'ring-2 ring-[#0F4C81] border-[#0F4C81]'
                                : 'border-slate-300'
                            }`}
                            style={{ backgroundColor: item.customHex }}
                          >
                            <input
                              type="color"
                              value={item.customHex}
                              onChange={(e) =>
                                updatePhotoItem(item.id, (p) => ({
                                  ...p,
                                  bgMode: 'custom',
                                  customHex: e.target.value,
                                }))
                              }
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() =>
                              updatePhotoItem(item.id, (p) => ({
                                ...p,
                                autoEnhance: !p.autoEnhance,
                              }))
                            }
                            className={`ml-auto rounded border px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                              item.autoEnhance
                                ? 'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                                : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900'
                            }`}
                          >
                            {item.autoEnhance ? 'Enhance ON' : 'Raw'}
                          </button>
                        </div>

                        {item.error && (
                          <p className="text-[10px] text-red-600 dark:text-red-400">{item.error}</p>
                        )}
                      </div>
                    </div>

                    {/* Copy Count Selector + Use in CV */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 dark:border-slate-700/70">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mr-0.5">
                          Copies:
                        </span>
                        {COPY_QUICK_OPTIONS.map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() =>
                              setPhotos((prev) =>
                                prev.map((p) => (p.id === item.id ? { ...p, copies: cnt } : p))
                              )
                            }
                            className={`h-6 min-w-[24px] rounded px-1.5 font-mono text-[11px] font-bold tabular-nums cursor-pointer ${
                              item.copies === cnt
                                ? 'bg-[#0F4C81] text-white'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                        <div className="flex items-center rounded border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                          <button
                            type="button"
                            onClick={() =>
                              setPhotos((prev) =>
                                prev.map((p) =>
                                  p.id === item.id
                                    ? { ...p, copies: Math.max(0, p.copies - 1) }
                                    : p
                                )
                              )
                            }
                            className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-1.5 font-mono text-[11px] font-bold tabular-nums">
                            {item.copies}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPhotos((prev) =>
                                prev.map((p) =>
                                  p.id === item.id ? { ...p, copies: p.copies + 1 } : p
                                )
                              )
                            }
                            className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {onUseInCv && (
                        <button
                          type="button"
                          onClick={() => onUseInCv(item.previewUrl)}
                          title="Send this portrait directly to CV Maker"
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-[#0F4C81] hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-[#F4B400] cursor-pointer"
                        >
                          <FileUser className="h-3 w-3" />
                          Use in CV
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Joint Photo Merger Card (যৌথ ছবি) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Joint Photo Merger (যৌথ ছবি)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Select any 2 uploaded photos to merge side-by-side onto a unified studio background
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
                {jointEntries.length} added
              </span>
            </div>

            {photos.length < 2 ? (
              <p className="py-3 text-xs text-slate-500 dark:text-slate-400">
                যৌথ ছবি তৈরি করতে অন্তত ২টি ছবি আপলোড করুন।
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-center">
                <div className="sm:col-span-4 flex justify-center">
                  {liveJointDraftUrl && (
                    <img
                      src={liveJointDraftUrl}
                      alt="Joint photo preview"
                      className="h-28 w-auto rounded-lg border border-slate-300 bg-white object-contain shadow-2xs"
                    />
                  )}
                </div>

                <div className="sm:col-span-8 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Left Person
                      </label>
                      <select
                        value={jointLeftId}
                        onChange={(e) => setJointLeftId(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      >
                        {photos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Right Person
                      </label>
                      <select
                        value={jointRightId}
                        onChange={(e) => setJointRightId(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      >
                        {photos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={jointSizeMode}
                      onChange={(e) => setJointSizeMode(e.target.value as JointSizeMode)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="joint_passport">Joint Passport (50×40mm)</option>
                      <option value="joint_stamp">Joint Stamp (25×20mm)</option>
                    </select>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setJointBgMode('white')}
                        className={`h-6 w-6 rounded border bg-white cursor-pointer ${
                          jointBgMode === 'white'
                            ? 'ring-2 ring-[#0F4C81] border-[#0F4C81]'
                            : 'border-slate-300'
                        }`}
                        title="White #FFFFFF"
                      />
                      <button
                        type="button"
                        onClick={() => setJointBgMode('blue')}
                        className={`h-6 w-6 rounded border bg-[#0066CC] cursor-pointer ${
                          jointBgMode === 'blue'
                            ? 'ring-2 ring-[#0F4C81] border-white dark:ring-[#F4B400]'
                            : 'border-slate-300'
                        }`}
                        title="Studio Blue #0066CC"
                      />
                      <label
                        className={`relative h-6 w-6 overflow-hidden rounded border cursor-pointer ${
                          jointBgMode === 'custom'
                            ? 'ring-2 ring-[#0F4C81]'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: jointCustomHex }}
                        title="Custom Joint BG Color"
                      >
                        <input
                          type="color"
                          value={jointCustomHex}
                          onChange={(e) => {
                            setJointCustomHex(e.target.value);
                            setJointBgMode('custom');
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="flex items-center gap-1 ml-auto">
                      <span className="text-[11px] text-slate-500">Copies:</span>
                      {[2, 4, 6, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setJointCopies(n)}
                          className={`h-6 w-6 rounded font-mono text-[11px] font-bold cursor-pointer ${
                            jointCopies === n
                              ? 'bg-[#0F4C81] text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddJointPhoto}
                    className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#F4B400]" />
                    Add Joint Photo to A4 Sheet
                  </button>
                </div>
              </div>
            )}

            {jointEntries.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {jointEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={entry.previewUrl}
                        alt={entry.label}
                        className="h-10 w-12 rounded border border-slate-300 object-cover bg-white"
                      />
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {entry.label}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {SIZE_SPECS[entry.sizeMode].label}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {COPY_QUICK_OPTIONS.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() =>
                            setJointEntries((prev) =>
                              prev.map((j) =>
                                j.id === entry.id ? { ...j, copies: cnt } : j
                              )
                            )
                          }
                          className={`h-6 min-w-[22px] rounded px-1 font-mono text-[11px] font-bold cursor-pointer ${
                            entry.copies === cnt
                              ? 'bg-[#0F4C81] text-white'
                              : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setJointEntries((prev) => prev.filter((j) => j.id !== entry.id))
                        }
                        className="rounded p-1 text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Workspace: Calibrated A4 Auto-Layout Sheet (5 cols) */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3 lg:sticky lg:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Smart A4 Auto-Layout Sheet
              </h3>
              <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                {sheetBuildResult.totalPhotos} photos · {sheetBuildResult.pages.length} A4 sheet(s) · 300 DPI
              </p>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <Scissors className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
              <input
                type="checkbox"
                checked={showCutGuides}
                onChange={(e) => setShowCutGuides(e.target.checked)}
                className="accent-[#0F4C81]"
              />
              Cut Guides
            </label>
          </div>

          {/* Margins & Spacing Controls */}
          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <div className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                <span>Margin</span>
                <span className="font-mono tabular-nums">{sheetMarginMm} mm</span>
              </div>
              <input
                type="range"
                min={4}
                max={18}
                step={1}
                value={sheetMarginMm}
                onChange={(e) => setSheetMarginMm(Number(e.target.value))}
                className="studio-slider mt-1 w-full bg-slate-200 dark:bg-slate-700"
              />
            </div>
            <div>
              <div className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                <span>Photo Gap</span>
                <span className="font-mono tabular-nums">{sheetGapMm} mm</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={0.5}
                value={sheetGapMm}
                onChange={(e) => setSheetGapMm(Number(e.target.value))}
                className="studio-slider mt-1 w-full bg-slate-200 dark:bg-slate-700"
              />
            </div>
          </div>

          {/* Multi-Page Switcher */}
          {sheetBuildResult.pages.length > 1 && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                disabled={activeSheetIdx === 0}
                onClick={() => setActiveSheetIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 font-medium disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <span className="font-mono font-semibold tabular-nums">
                Sheet {activeSheetIdx + 1} / {sheetBuildResult.pages.length}
              </span>
              <button
                type="button"
                disabled={activeSheetIdx >= sheetBuildResult.pages.length - 1}
                onClick={() =>
                  setActiveSheetIdx((i) =>
                    Math.min(sheetBuildResult.pages.length - 1, i + 1)
                  )
                }
                className="inline-flex items-center gap-1 font-medium disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Sheet Preview */}
          <div className="flex min-h-[340px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
            {activePreviewUrl ? (
              <img
                src={activePreviewUrl}
                alt={`A4 Sheet ${activeSheetIdx + 1}`}
                className="max-h-[430px] w-auto rounded border border-slate-300 bg-white shadow-sm"
              />
            ) : (
              <div className="text-center text-xs text-slate-500 dark:text-slate-400 px-4">
                Set copy counts above (2, 4, 6, 8, 10) to pack individual &amp; joint photos automatically onto an A4 sheet.
              </div>
            )}
          </div>

          {/* Print & Export Actions */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              disabled={sheetBuildResult.totalPhotos === 0 || Boolean(exporting)}
              onClick={() => void handleDownloadActiveJpg()}
              className="studio-btn inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting === 'jpg' ? 'Saving...' : '300 DPI JPG'}
            </button>

            <button
              type="button"
              disabled={sheetBuildResult.totalPhotos === 0 || Boolean(exporting)}
              onClick={() => void handleDownloadAllSheetsPdf()}
              className="studio-btn inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0F4C81] bg-[#0F4C81]/10 px-3 py-2 text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/20 disabled:opacity-50 dark:border-[#F4B400] dark:bg-[#F4B400]/15 dark:text-[#F4B400] cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" />
              {exporting === 'pdf'
                ? 'Creating PDF...'
                : sheetBuildResult.pages.length > 1
                ? `All ${sheetBuildResult.pages.length} PDF`
                : 'A4 PDF'}
            </button>

            <button
              type="button"
              disabled={sheetBuildResult.totalPhotos === 0}
              onClick={handlePrintActiveSheet}
              className="studio-btn inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
              Print A4
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
