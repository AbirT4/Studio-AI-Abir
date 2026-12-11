import React, { useEffect, useRef, useState } from 'react';
import type { jsPDF as JsPdfType } from 'jspdf';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileImage,
  FilePlus2,
  FileUp,
  ImagePlus,
  Layers,
  Loader2,
  Minimize2,
  Printer,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import { PdfToolTabId, PrintJobPayload } from '../../types/studio';
import { loadImageElement } from '../../utils/imageProcessing';
import { logSilentActivity } from '../../utils/activityLogger';

let cachedPdfJs: typeof import('pdfjs-dist/legacy/build/pdf.mjs') | null = null;
async function loadPdfJs() {
  if (cachedPdfJs) return cachedPdfJs;
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  try {
    if (pdfjsLib?.GlobalWorkerOptions && workerMod?.default) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    }
  } catch {
    // Fallback gracefully if worker options are immutable
  }
  cachedPdfJs = pdfjsLib;
  return pdfjsLib;
}

async function loadJsPdf() {
  const { jsPDF } = await import('jspdf');
  return jsPDF;
}

interface PdfStudioModuleProps {
  activeSubTab: PdfToolTabId;
  onChangeSubTab: (tab: PdfToolTabId) => void;
  onTriggerPrint: (payload: PrintJobPayload) => void;
}

interface QueuedPdfImage {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  sizeKB: number;
}

interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export const PdfStudioModule: React.FC<PdfStudioModuleProps> = ({
  activeSubTab,
  onChangeSubTab,
  onTriggerPrint,
}) => {
  // ==================== 1. IMAGE TO PDF ====================
  const [imgQueue, setImgQueue] = useState<QueuedPdfImage[]>([]);
  const [pdfPaperSize, setPdfPaperSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [pdfMarginMm, setPdfMarginMm] = useState<number>(8);
  const [pdfOrientation, setPdfOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [buildingPdf, setBuildingPdf] = useState(false);
  const [addingImages, setAddingImages] = useState(false);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddImagesForPdf = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setAddingImages(true);
    try {
      const loaded: QueuedPdfImage[] = [];

      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        if (!dataUrl) continue;
        try {
          const img = await loadImageElement(dataUrl);
          loaded.push({
            id: `${Date.now()}-${Math.random()}`,
            name: file.name,
            dataUrl,
            width: img.naturalWidth,
            height: img.naturalHeight,
            sizeKB: Math.round((file.size / 1024) * 10) / 10,
          });
        } catch {
          // skip unreadable image
        }
      }

      if (loaded.length > 0) {
        setImgQueue((prev) => [...prev, ...loaded]);
      }
    } finally {
      setAddingImages(false);
    }
  };

  const moveQueueItem = (index: number, dir: -1 | 1) => {
    setImgQueue((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleGeneratePdf = async () => {
    if (imgQueue.length === 0) return;
    setBuildingPdf(true);
    try {
      const JsPDF = await loadJsPdf();
      let pdf: JsPdfType | null = null;

      for (let i = 0; i < imgQueue.length; i += 1) {
        const item = imgQueue[i];
        const isLandscapeImg = item.width > item.height;
        const orient: 'portrait' | 'landscape' =
          pdfOrientation === 'auto'
            ? isLandscapeImg
              ? 'landscape'
              : 'portrait'
            : pdfOrientation;

        let pageW = 210;
        let pageH = 297;
        if (pdfPaperSize === 'letter') {
          pageW = 215.9;
          pageH = 279.4;
        } else if (pdfPaperSize === 'fit') {
          const pxToMm = 25.4 / 96;
          pageW = Math.max(40, item.width * pxToMm);
          pageH = Math.max(40, item.height * pxToMm);
        }

        if (pdfPaperSize !== 'fit' && orient === 'landscape') {
          [pageW, pageH] = [pageH, pageW];
        }

        if (i === 0) {
          pdf = new JsPDF({
            orientation: pageW > pageH ? 'landscape' : 'portrait',
            unit: 'mm',
            format: [pageW, pageH],
          });
        } else if (pdf) {
          pdf.addPage([pageW, pageH], pageW > pageH ? 'landscape' : 'portrait');
        }

        if (!pdf) continue;
        const margin = pdfPaperSize === 'fit' ? 0 : pdfMarginMm;
        const availW = Math.max(10, pageW - margin * 2);
        const availH = Math.max(10, pageH - margin * 2);
        const scale = Math.min(availW / item.width, availH / item.height);
        const drawW = item.width * scale;
        const drawH = item.height * scale;
        const dx = (pageW - drawW) / 2;
        const dy = (pageH - drawH) / 2;

        const imgFormat = item.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        pdf.addImage(item.dataUrl, imgFormat, dx, dy, drawW, drawH, undefined, 'FAST');
      }

      if (pdf) {
        const outName = `abirstudio-images-${Date.now()}.pdf`;
        pdf.save(outName);
        logSilentActivity({
          category: 'export_download',
          moduleId: 'pdftools',
          moduleName: 'PDF Studio (Img↔PDF)',
          section: 'PDF Studio → Image to PDF',
          actionTitle: `Built PDF from ${imgQueue.length} image(s)`,
          fileName: outName,
          fileType: 'application/pdf',
          details: `Paper: ${pdfPaperSize}`,
        });
      }
    } finally {
      setBuildingPdf(false);
    }
  };

  // ==================== 2. PDF TO IMAGE ====================
  const [pdfFileName, setPdfFileName] = useState<string>('');
  const [pdfScale, setPdfScale] = useState<number>(2.0);
  const [pdfImgFormat, setPdfImgFormat] = useState<'png' | 'jpeg'>('png');
  const [renderedPages, setRenderedPages] = useState<RenderedPdfPage[]>([]);
  const [convertingPdf, setConvertingPdf] = useState(false);
  const [pdfProgressText, setPdfProgressText] = useState('');
  const [pdfError, setPdfError] = useState('');
  const pdfFileRef = useRef<File | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const renderPdfToImages = async (file: File, scale: number, fmt: 'png' | 'jpeg') => {
    setConvertingPdf(true);
    setPdfError('');
    setPdfProgressText('PDF ইঞ্জিন প্রস্তুত হচ্ছে...');
    setRenderedPages([]);
    try {
      const [pdfjsLib, buffer] = await Promise.all([loadPdfJs(), file.arrayBuffer()]);
      const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
      const pages: RenderedPdfPage[] = [];

      for (let p = 1; p <= doc.numPages; p += 1) {
        setPdfProgressText(`Rendering page ${p} of ${doc.numPages}...`);
        const page = await doc.getPage(p);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        }).promise;

        const dataUrl =
          fmt === 'png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', 0.94);

        pages.push({
          pageNumber: p,
          dataUrl,
          width: canvas.width,
          height: canvas.height,
        });
      }

      setRenderedPages(pages);
      setPdfProgressText('');
    } catch {
      setPdfError('Could not read that PDF file. Please ensure it is a valid, unencrypted PDF.');
      setPdfProgressText('');
    } finally {
      setConvertingPdf(false);
    }
  };

  const handleSelectPdfForImages = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    const file = files[0];
    pdfFileRef.current = file;
    setPdfFileName(file.name);
    await renderPdfToImages(file, pdfScale, pdfImgFormat);
  };

  useEffect(() => {
    if (pdfFileRef.current && activeSubTab === 'pdf2img') {
      void renderPdfToImages(pdfFileRef.current, pdfScale, pdfImgFormat);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfScale, pdfImgFormat]);

  const downloadDataUrl = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  const handleDownloadAllRendered = () => {
    const base = pdfFileName.replace(/\.pdf$/i, '') || 'document';
    renderedPages.forEach((pg, idx) => {
      setTimeout(() => {
        downloadDataUrl(pg.dataUrl, `${base}-page-${pg.pageNumber}.${pdfImgFormat}`);
      }, idx * 220);
    });
  };

  // ==================== 3. PDF COMPRESSOR ====================
  const [compPdfFile, setCompPdfFile] = useState<File | null>(null);
  const [compPdfOrigKB, setCompPdfOrigKB] = useState<number>(0);
  const [compPdfScale, setCompPdfScale] = useState<number>(1.25);
  const [compPdfQuality, setCompPdfQuality] = useState<number>(0.65);
  const [compressingPdf, setCompressingPdf] = useState(false);
  const [compPdfResult, setCompPdfResult] = useState<{
    blobUrl: string;
    sizeKB: number;
    pages: number;
    filename: string;
  } | null>(null);
  const compPdfInputRef = useRef<HTMLInputElement | null>(null);

  const handleCompressPdf = async (file: File, scale: number, quality: number) => {
    setCompressingPdf(true);
    try {
      const [pdfjsLib, JsPDF, buffer] = await Promise.all([
        loadPdfJs(),
        loadJsPdf(),
        file.arrayBuffer(),
      ]);
      const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
      let outPdf: JsPdfType | null = null;

      for (let p = 1; p <= doc.numPages; p += 1) {
        const page = await doc.getPage(p);
        const origVp = page.getViewport({ scale: 1 });
        const renderVp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(renderVp.width));
        canvas.height = Math.max(1, Math.round(renderVp.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;

        const imgData = canvas.toDataURL('image/jpeg', quality);
        const mmW = origVp.width * (25.4 / 72);
        const mmH = origVp.height * (25.4 / 72);
        const orient = mmW > mmH ? 'landscape' : 'portrait';
        if (p === 1) {
          outPdf = new JsPDF({ orientation: orient, unit: 'mm', format: [mmW, mmH] });
        } else if (outPdf) {
          outPdf.addPage([mmW, mmH], orient);
        }
        outPdf?.addImage(imgData, 'JPEG', 0, 0, mmW, mmH, undefined, 'FAST');
      }

      if (outPdf) {
        const blob = outPdf.output('blob');
        const blobUrl = URL.createObjectURL(blob);
        setCompPdfResult({
          blobUrl,
          sizeKB: Math.round((blob.size / 1024) * 10) / 10,
          pages: doc.numPages,
          filename: `${file.name.replace(/\.pdf$/i, '')}-compressed.pdf`,
        });
      }
    } finally {
      setCompressingPdf(false);
    }
  };

  // ==================== 4. PDF MERGE & SPLIT ====================
  const [mergePdfFiles, setMergePdfFiles] = useState<Array<{ id: string; file: File; name: string; sizeKB: number }>>([]);
  const [mergingPdf, setMergingPdf] = useState(false);
  const mergePdfInputRef = useRef<HTMLInputElement | null>(null);

  const [splitPdfFile, setSplitPdfFile] = useState<File | null>(null);
  const [splitNumPages, setSplitNumPages] = useState<number>(0);
  const [splitRangeText, setSplitRangeText] = useState<string>('1-2');
  const [splittingPdf, setSplittingPdf] = useState(false);
  const [loadingSplitFile, setLoadingSplitFile] = useState(false);
  const splitPdfInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddMergePdfs = (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files)
      .filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
      .map((f) => ({
        id: `${Date.now()}-${Math.random()}`,
        file: f,
        name: f.name,
        sizeKB: Math.round((f.size / 1024) * 10) / 10,
      }));
    if (list.length > 0) setMergePdfFiles((prev) => [...prev, ...list]);
  };

  const handleRunMergePdfs = async () => {
    if (mergePdfFiles.length === 0) return;
    setMergingPdf(true);
    try {
      const [pdfjsLib, JsPDF] = await Promise.all([loadPdfJs(), loadJsPdf()]);
      let outPdf: JsPdfType | null = null;
      let isFirst = true;
      for (const item of mergePdfFiles) {
        const buf = await item.file.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: buf }).promise;
        for (let p = 1; p <= doc.numPages; p += 1) {
          const page = await doc.getPage(p);
          const origVp = page.getViewport({ scale: 1 });
          const renderVp = page.getViewport({ scale: 2 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(renderVp.width);
          canvas.height = Math.round(renderVp.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
          const imgData = canvas.toDataURL('image/jpeg', 0.9);
          const mmW = origVp.width * (25.4 / 72);
          const mmH = origVp.height * (25.4 / 72);
          const orient = mmW > mmH ? 'landscape' : 'portrait';
          if (isFirst) {
            outPdf = new JsPDF({ orientation: orient, unit: 'mm', format: [mmW, mmH] });
            isFirst = false;
          } else {
            outPdf?.addPage([mmW, mmH], orient);
          }
          outPdf?.addImage(imgData, 'JPEG', 0, 0, mmW, mmH, undefined, 'FAST');
        }
      }
      if (outPdf) {
        const mergedName = `merged-document-${Date.now()}.pdf`;
        outPdf.save(mergedName);
        logSilentActivity({
          category: 'export_download',
          moduleId: 'pdftools',
          moduleName: 'PDF Studio (Img↔PDF)',
          section: 'PDF Studio → Merge PDF',
          actionTitle: `Merged ${mergePdfFiles.length} PDF files`,
          fileName: mergedName,
          fileType: 'application/pdf',
          details: mergePdfFiles.map((m) => m.name).join(', ').slice(0, 400),
        });
      }
    } finally {
      setMergingPdf(false);
    }
  };

  const handleSelectSplitPdf = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    const f = files[0];
    setLoadingSplitFile(true);
    setSplitPdfFile(f);
    setSplitNumPages(0);
    try {
      const [pdfjsLib, buf] = await Promise.all([loadPdfJs(), f.arrayBuffer()]);
      const doc = await pdfjsLib.getDocument({ data: buf }).promise;
      setSplitNumPages(doc.numPages);
      setSplitRangeText(doc.numPages > 1 ? `1-${Math.min(2, doc.numPages)}` : '1');
    } finally {
      setLoadingSplitFile(false);
    }
  };

  const handleRunSplitPdf = async () => {
    if (!splitPdfFile || splitNumPages === 0) return;
    setSplittingPdf(true);
    try {
      const selected = new Set<number>();
      for (const part of splitRangeText.split(',')) {
        const clean = part.trim();
        if (!clean) continue;
        if (clean.includes('-')) {
          const [aStr, bStr] = clean.split('-');
          const a = Math.max(1, parseInt(aStr, 10) || 1);
          const b = Math.min(splitNumPages, parseInt(bStr, 10) || a);
          for (let p = Math.min(a, b); p <= Math.max(a, b); p += 1) {
            selected.add(p);
          }
        } else {
          const p = parseInt(clean, 10);
          if (p >= 1 && p <= splitNumPages) selected.add(p);
        }
      }
      const pageNums = Array.from(selected).sort((a, b) => a - b);
      if (pageNums.length === 0) return;

      const [pdfjsLib, JsPDF, buf] = await Promise.all([
        loadPdfJs(),
        loadJsPdf(),
        splitPdfFile.arrayBuffer(),
      ]);
      const doc = await pdfjsLib.getDocument({ data: buf }).promise;
      let outPdf: JsPdfType | null = null;

      for (let i = 0; i < pageNums.length; i += 1) {
        const page = await doc.getPage(pageNums[i]);
        const origVp = page.getViewport({ scale: 1 });
        const renderVp = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(renderVp.width);
        canvas.height = Math.round(renderVp.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
        const imgData = canvas.toDataURL('image/jpeg', 0.92);
        const mmW = origVp.width * (25.4 / 72);
        const mmH = origVp.height * (25.4 / 72);
        const orient = mmW > mmH ? 'landscape' : 'portrait';
        if (i === 0) {
          outPdf = new JsPDF({ orientation: orient, unit: 'mm', format: [mmW, mmH] });
        } else {
          outPdf?.addPage([mmW, mmH], orient);
        }
        outPdf?.addImage(imgData, 'JPEG', 0, 0, mmW, mmH, undefined, 'FAST');
      }
      if (outPdf) {
        const splitName = `${splitPdfFile.name.replace(/\.pdf$/i, '')}-split.pdf`;
        outPdf.save(splitName);
        logSilentActivity({
          category: 'export_download',
          moduleId: 'pdftools',
          moduleName: 'PDF Studio (Img↔PDF)',
          section: 'PDF Studio → Split PDF',
          actionTitle: `Split PDF (${pageNums.length} page(s))`,
          fileName: splitName,
          fileType: 'application/pdf',
          details: `Source: ${splitPdfFile.name} · Pages: ${splitRangeText}`,
        });
      }
    } finally {
      setSplittingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Module Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            PDF Studio (Image ↔ PDF)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Image To PDF Builder · High-DPI PDF to Image Converter
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'img2pdf', label: 'Image To PDF', icon: FilePlus2 },
              { id: 'pdf2img', label: 'PDF to Image', icon: FileImage },
              { id: 'compress', label: 'PDF Compressor', icon: Minimize2 },
              { id: 'merge_split', label: 'PDF Merge & Split', icon: Scissors },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  activeSubTab === t.id
                    ? 'bg-[#0F4C81] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------------- TAB 1: IMAGE TO PDF ---------------- */}
      {activeSubTab === 'img2pdf' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
              PDF Export Settings
            </h3>

            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleAddImagesForPdf(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              disabled={addingImages}
              onClick={() => imgInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#0F4C81]/40 bg-[#0F4C81]/5 py-4 text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/10 disabled:opacity-60 dark:border-[#F4B400]/40 dark:bg-slate-800 dark:text-[#F4B400] cursor-pointer"
            >
              {addingImages ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              {addingImages ? 'ছবি লোড হচ্ছে...' : 'Add Images (Multiple Supported)'}
            </button>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Page Size
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'a4', label: 'A4' },
                      { id: 'letter', label: 'Letter' },
                      { id: 'fit', label: 'Fit Image' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPdfPaperSize(opt.id)}
                      className={`rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                        pdfPaperSize === opt.id
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Orientation
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'auto', label: 'Auto' },
                      { id: 'portrait', label: 'Portrait' },
                      { id: 'landscape', label: 'Landscape' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPdfOrientation(opt.id)}
                      className={`rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                        pdfOrientation === opt.id
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {pdfPaperSize !== 'fit' && (
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>Page Margin</span>
                    <span className="font-mono tabular-nums">{pdfMarginMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    value={pdfMarginMm}
                    onChange={(e) => setPdfMarginMm(parseInt(e.target.value, 10))}
                    className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={imgQueue.length === 0 || buildingPdf}
              onClick={handleGeneratePdf}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-45 cursor-pointer"
            >
              {buildingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4 text-[#F4B400]" />
              )}
              {buildingPdf
                ? 'Creating PDF...'
                : `Create & Download PDF (${imgQueue.length} Pages)`}
            </button>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Image Queue · Drag order determines PDF page sequence ({imgQueue.length})
              </span>
              {imgQueue.length > 0 && (
                <button
                  type="button"
                  onClick={() => setImgQueue([])}
                  className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {imgQueue.length === 0 ? (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleAddImagesForPdf(e.dataTransfer.files);
                }}
                className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40"
              >
                <FilePlus2 className="mb-2 h-8 w-8 text-[#0F4C81] dark:text-[#F4B400]" />
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Drop photos or scanned pages here to combine into a clean multi-page PDF
                </p>
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="mt-3 rounded-lg bg-[#0F4C81] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Select Images
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {imgQueue.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex flex-col rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-[#0F4C81] dark:text-[#F4B400]">
                        Page {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveQueueItem(idx, -1)}
                          className="rounded p-1 hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-700 cursor-pointer"
                          title="Move Up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === imgQueue.length - 1}
                          onClick={() => moveQueueItem(idx, 1)}
                          className="rounded p-1 hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-700 cursor-pointer"
                          title="Move Down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setImgQueue((prev) => prev.filter((q) => q.id !== item.id))
                          }
                          className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="flex h-40 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white dark:border-slate-700">
                      <img
                        src={item.dataUrl}
                        alt={item.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="mt-2 truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      {item.name}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-500">
                      {item.width}×{item.height} px · {item.sizeKB} KB
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- TAB 2: PDF TO IMAGE ---------------- */}
      {activeSubTab === 'pdf2img' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  void handleSelectPdfForImages(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
              >
                <FileUp className="h-3.5 w-3.5 text-[#F4B400]" />
                {pdfFileName ? 'Upload Another PDF' : 'Upload PDF File'}
              </button>
              {pdfFileName && (
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {pdfFileName} · {renderedPages.length} Pages
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pdfScale}
                onChange={(e) => setPdfScale(parseFloat(e.target.value))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={1.5}>Standard (150 DPI)</option>
                <option value={2.0}>High Sharpness (200 DPI)</option>
                <option value={3.0}>Print Ultra HD (300 DPI)</option>
              </select>

              <select
                value={pdfImgFormat}
                onChange={(e) => setPdfImgFormat(e.target.value as 'png' | 'jpeg')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="png">PNG Lossless</option>
                <option value="jpeg">JPG Image</option>
              </select>

              {renderedPages.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadAllRendered}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F4C81] bg-[#0F4C81]/10 px-3.5 py-1.5 text-xs font-semibold text-[#0F4C81] dark:border-[#F4B400] dark:text-[#F4B400] cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download All Pages
                </button>
              )}
            </div>
          </div>

          {pdfError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {pdfError}
            </div>
          )}

          {convertingPdf && (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81]" />
              <span>{pdfProgressText || 'Converting PDF pages...'}</span>
            </div>
          )}

          {!convertingPdf && renderedPages.length === 0 && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleSelectPdfForImages(e.dataTransfer.files);
              }}
              className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-700 dark:bg-slate-900"
            >
              <FileImage className="mb-2.5 h-8 w-8 text-[#0F4C81] dark:text-[#F4B400]" />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Drop any PDF here or click Upload PDF File to convert every page to crisp PNG/JPG images
              </p>
            </div>
          )}

          {!convertingPdf && renderedPages.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {renderedPages.map((pg) => (
                <div
                  key={pg.pageNumber}
                  className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Page {pg.pageNumber}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500">
                      {pg.width}×{pg.height} px
                    </span>
                  </div>
                  <div className="flex h-64 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
                    <img
                      src={pg.dataUrl}
                      alt={`Page ${pg.pageNumber}`}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadDataUrl(
                          pg.dataUrl,
                          `${pdfFileName.replace(/\.pdf$/i, '') || 'page'}-p${pg.pageNumber}.${pdfImgFormat}`
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onTriggerPrint({
                          type: 'sheet-image',
                          title: `PDF Page ${pg.pageNumber}`,
                          dataUrl: pg.dataUrl,
                          pageSize: 'A4',
                        })
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 3: PDF COMPRESSOR ---------------- */}
      {activeSubTab === 'compress' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
              PDF File Size Compressor
            </h3>
            <input
              ref={compPdfInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setCompPdfFile(f);
                  setCompPdfOrigKB(Math.round((f.size / 1024) * 10) / 10);
                  void handleCompressPdf(f, compPdfScale, compPdfQuality);
                }
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => compPdfInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
            >
              <FileUp className="h-4 w-4 text-[#F4B400]" />
              {compPdfFile ? compPdfFile.name : 'Select PDF to Compress'}
            </button>

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>Compression Quality</span>
                  <span className="font-mono tabular-nums">{Math.round(compPdfQuality * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={0.9}
                  step={0.05}
                  value={compPdfQuality}
                  onChange={(e) => setCompPdfQuality(parseFloat(e.target.value))}
                  className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Resolution Scale
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { val: 1.0, lbl: 'Small (72 DPI)' },
                    { val: 1.25, lbl: 'Balanced (90 DPI)' },
                    { val: 1.6, lbl: 'Crisp (115 DPI)' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setCompPdfScale(opt.val)}
                      className={`rounded-lg border py-1.5 text-[11px] font-medium cursor-pointer ${
                        compPdfScale === opt.val
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.lbl}
                    </button>
                  ))}
                </div>
              </div>

              {compPdfFile && (
                <button
                  type="button"
                  disabled={compressingPdf}
                  onClick={() => void handleCompressPdf(compPdfFile, compPdfScale, compPdfQuality)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#0F4C81] py-2 text-xs font-semibold text-[#0F4C81] dark:border-[#F4B400] dark:text-[#F4B400] cursor-pointer"
                >
                  {compressingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Minimize2 className="h-3.5 w-3.5" />}
                  Re-compress with Selected Settings
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            {compressingPdf ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-6 w-6 animate-spin text-[#0F4C81]" />
                <span>Compressing PDF pages...</span>
              </div>
            ) : compPdfResult ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[11px] text-slate-500">Original</div>
                    <div className="mt-1 font-mono text-base font-bold tabular-nums">{compPdfOrigKB} KB</div>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Compressed</div>
                    <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {compPdfResult.sizeKB} KB
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[11px] text-slate-500">Pages</div>
                    <div className="mt-1 font-mono text-base font-bold tabular-nums">{compPdfResult.pages}</div>
                  </div>
                </div>
                <a
                  href={compPdfResult.blobUrl}
                  download={compPdfResult.filename}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68]"
                >
                  <Download className="h-4 w-4 text-[#F4B400]" />
                  Download Compressed PDF
                </a>
              </div>
            ) : (
              <div className="flex min-h-[220px] flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
                <Minimize2 className="mb-2 h-8 w-8 text-[#0F4C81] dark:text-[#F4B400]" />
                যেকোনো বড় PDF ফাইল আপলোড করে সহজেই ছোট সাইজের PDF তৈরি করুন (১০০% লোকাল ব্রাউজার প্রসেসিং)।
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- TAB 4: PDF MERGE & SPLIT ---------------- */}
      {activeSubTab === 'merge_split' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
          {/* Merge PDFs */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                PDF Merge (একাধিক PDF একসাথে জোড়া দিন)
              </h3>
              <input
                ref={mergePdfInputRef}
                type="file"
                accept="application/pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddMergePdfs(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => mergePdfInputRef.current?.click()}
                className="rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                + Add PDFs
              </button>
            </div>

            {mergePdfFiles.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                ২ বা ততোধিক PDF সিলেক্ট করুন, অর্ডার সাজিয়ে একটি PDF ডাউনলোড করুন।
              </p>
            ) : (
              <div className="space-y-2">
                {mergePdfFiles.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="min-w-0 flex-1 truncate font-medium">
                      {idx + 1}. {item.name} ({item.sizeKB} KB)
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setMergePdfFiles((prev) => prev.filter((f) => f.id !== item.id))
                        }
                        className="p-1 text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={mergingPdf || mergePdfFiles.length === 0}
                  onClick={() => void handleRunMergePdfs()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                >
                  {mergingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-[#F4B400]" />}
                  {mergingPdf ? 'Merging PDFs...' : `Merge & Download (${mergePdfFiles.length} Files)`}
                </button>
              </div>
            )}
          </div>

          {/* Split / Extract Pages */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Scissors className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                PDF Split (নির্দিষ্ট পেজ আলাদা করুন)
              </h3>
              <input
                ref={splitPdfInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  void handleSelectSplitPdf(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={loadingSplitFile}
                onClick={() => splitPdfInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {loadingSplitFile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {loadingSplitFile ? 'Reading PDF...' : 'Select PDF'}
              </button>
            </div>

            {loadingSplitFile ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs font-medium text-[#0F4C81] dark:text-[#F4B400]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>PDF ফাইল ও পেজ সংখ্যা লোড হচ্ছে...</span>
              </div>
            ) : splitPdfFile ? (
              <div className="space-y-3">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  File: {splitPdfFile.name} · Total Pages: <strong className="font-mono">{splitNumPages}</strong>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                    Page Numbers / Ranges to Extract (উদা: 1-3, 5)
                  </label>
                  <input
                    type="text"
                    value={splitRangeText}
                    onChange={(e) => setSplitRangeText(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  disabled={splittingPdf || splitNumPages === 0}
                  onClick={() => void handleRunSplitPdf()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                >
                  {splittingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4 text-[#F4B400]" />}
                  {splittingPdf ? 'Extracting Pages...' : 'Extract & Download PDF'}
                </button>
              </div>
            ) : (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                PDF ফাইল থেকে নির্দিষ্ট পেজ নম্বর দিয়ে আলাদা নতুন PDF তৈরি করুন।
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
