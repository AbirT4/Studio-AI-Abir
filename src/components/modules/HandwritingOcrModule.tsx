import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  Bold,
  Check,
  Copy,
  Eraser,
  FileDown,
  FileText,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Printer,
  Sparkles,
  Underline,
} from 'lucide-react';
import { PrintJobPayload } from '../../types/studio';
import {
  geminiHandwritingOcr,
  HandwritingOcrBlock,
} from '../../utils/geminiApiClient';
import { imageToCanvas, loadImageElement } from '../../utils/imageProcessing';
import { logSilentActivity } from '../../utils/activityLogger';

interface HandwritingOcrModuleProps {
  onTriggerPrint: (payload: PrintJobPayload) => void;
}

function buildContrastEnhancedImage(img: HTMLImageElement): string {
  const canvas = imageToCanvas(img, 1800);
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    // Gentle paper-white normalization + ink darkening while preserving color cues
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const factor = lum > 170 ? 1.12 : lum < 95 ? 0.82 : 1.0;
    d[i] = Math.max(0, Math.min(255, Math.round((d[i] - 128) * 1.18 * factor + 132)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round((d[i + 1] - 128) * 1.18 * factor + 132)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round((d[i + 2] - 128) * 1.18 * factor + 132)));
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.92);
}

interface InlineStyleFlags {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
}

export const HandwritingOcrModule: React.FC<HandwritingOcrModuleProps> = ({
  onTriggerPrint,
}) => {
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [enhancedPreviewUrl, setEnhancedPreviewUrl] = useState<string | null>(null);
  const [useInkBoost, setUseInkBoost] = useState<boolean>(true);
  const [languageMode, setLanguageMode] = useState<'mixed' | 'bn' | 'en'>('mixed');
  const [preserveLayout, setPreserveLayout] = useState<boolean>(true);
  const [docTitle, setDocTitle] = useState<string>('হাতের লেখা ডকুমেন্ট');

  const [extracting, setExtracting] = useState<boolean>(false);
  const [exportingDocx, setExportingDocx] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [wordCount, setWordCount] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const updateWordCount = () => {
    const text = editorRef.current?.innerText?.trim() || '';
    setWordCount(text ? text.split(/\s+/).length : 0);
  };

  const populateEditorSafely = (blocks: HandwritingOcrBlock[], plainText: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.replaceChildren();

    const sourceBlocks: HandwritingOcrBlock[] =
      blocks.length > 0
        ? blocks
        : plainText
            .split(/\n{2,}/)
            .map((t) => ({ type: 'paragraph' as const, text: t.trim() }))
            .filter((b) => b.text.length > 0);

    let pendingUl: HTMLUListElement | null = null;
    let pendingOl: HTMLOListElement | null = null;

    const flushLists = () => {
      if (pendingUl) {
        editor.appendChild(pendingUl);
        pendingUl = null;
      }
      if (pendingOl) {
        editor.appendChild(pendingOl);
        pendingOl = null;
      }
    };

    for (const blk of sourceBlocks) {
      const txt = (blk.text || '').trim();
      if (!txt) continue;

      if (blk.type === 'bullet') {
        if (pendingOl) {
          editor.appendChild(pendingOl);
          pendingOl = null;
        }
        if (!pendingUl) pendingUl = document.createElement('ul');
        pendingUl.className = 'list-disc pl-6 my-1.5 space-y-1';
        const li = document.createElement('li');
        li.textContent = txt.replace(/^[•\-*]\s*/, '');
        pendingUl.appendChild(li);
      } else if (blk.type === 'numbered') {
        if (pendingUl) {
          editor.appendChild(pendingUl);
          pendingUl = null;
        }
        if (!pendingOl) pendingOl = document.createElement('ol');
        pendingOl.className = 'list-decimal pl-6 my-1.5 space-y-1';
        const li = document.createElement('li');
        li.textContent = txt.replace(/^\d+[.)]\s*/, '');
        pendingOl.appendChild(li);
      } else {
        flushLists();
        if (blk.type === 'heading') {
          const h2 = document.createElement('h2');
          h2.className = 'text-base font-bold text-slate-900 mt-3 mb-1.5';
          h2.textContent = txt;
          editor.appendChild(h2);
        } else {
          const p = document.createElement('p');
          p.className = 'my-2 leading-relaxed';
          p.textContent = txt;
          editor.appendChild(p);
        }
      }
    }
    flushLists();

    if (editor.childNodes.length === 0) {
      const p = document.createElement('p');
      p.textContent = plainText || '';
      editor.appendChild(p);
    }
    updateWordCount();
  };

  const handleImageUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setErrorMsg(null);
    setStatusNote(null);

    const reader = new FileReader();
    reader.onload = async () => {
      const rawUrl = String(reader.result || '');
      setSourcePreviewUrl(rawUrl);
      try {
        const img = await loadImageElement(rawUrl);
        setEnhancedPreviewUrl(buildContrastEnhancedImage(img));
      } catch {
        setEnhancedPreviewUrl(rawUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunHandwritingOcr = async () => {
    const targetUrl =
      useInkBoost && enhancedPreviewUrl ? enhancedPreviewUrl : sourcePreviewUrl;
    if (!targetUrl || extracting) return;

    setExtracting(true);
    setErrorMsg(null);
    setStatusNote('Free AI Vision (gemini-4-hydrogen) reading handwriting...');

    try {
      const res = await geminiHandwritingOcr({
        imageDataUrl: targetUrl,
        languageMode,
        preserveLayout,
      });
      populateEditorSafely(res.blocks, res.plainText);
      setStatusNote(
        `Extracted (${res.detectedLanguage || 'Bengali & English'}) · Ready to edit or download as .docx`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Handwriting OCR failed. Please try a clearer image.');
      setStatusNote(null);
    } finally {
      setExtracting(false);
    }
  };

  const execRichCmd = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand(cmd, false, val);
    } catch {
      // ignore unsupported formatting commands
    }
    updateWordCount();
  };

  const handleCopyText = async () => {
    const text = editorRef.current?.innerText?.trim() || '';
    if (!text) return;
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadDocx = async () => {
    const editor = editorRef.current;
    if (!editor || exportingDocx) return;

    const rawText = editor.innerText.trim();
    if (!rawText) return;

    setExportingDocx(true);
    try {
      const docxMod = await import('docx');
      const {
        AlignmentType,
        Document,
        HeadingLevel,
        Packer,
        Paragraph,
        TextRun,
      } = docxMod;

      const collectRuns = (node: Node, flags: InlineStyleFlags = {}): InstanceType<typeof TextRun>[] => {
        if (node.nodeType === Node.TEXT_NODE) {
          const val = node.textContent || '';
          if (!val) return [];
          return [
            new TextRun({
              text: val,
              bold: flags.bold,
              italics: flags.italics,
              underline: flags.underline ? {} : undefined,
              font: 'Nirmala UI',
              size: 24, // 12pt
            }),
          ];
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return [];
        const el = node as HTMLElement;
        const tag = el.tagName.toUpperCase();
        if (tag === 'BR') {
          return [new TextRun({ break: 1 })];
        }
        const nextFlags: InlineStyleFlags = {
          bold:
            flags.bold ||
            tag === 'B' ||
            tag === 'STRONG' ||
            el.style.fontWeight === 'bold' ||
            Number(el.style.fontWeight) >= 600,
          italics: flags.italics || tag === 'I' || tag === 'EM' || el.style.fontStyle === 'italic',
          underline:
            flags.underline ||
            tag === 'U' ||
            el.style.textDecoration.includes('underline'),
        };

        const out: InstanceType<typeof TextRun>[] = [];
        el.childNodes.forEach((child) => {
          out.push(...collectRuns(child, nextFlags));
        });
        return out;
      };

      const resolveAlignment = (el: HTMLElement) => {
        const align = el.style?.textAlign || '';
        if (align === 'center') return AlignmentType.CENTER;
        if (align === 'right') return AlignmentType.RIGHT;
        if (align === 'justify') return AlignmentType.JUSTIFIED;
        return AlignmentType.LEFT;
      };

      const docChildren: InstanceType<typeof Paragraph>[] = [];

      const pushElementParagraphs = (el: HTMLElement) => {
        const tag = el.tagName.toUpperCase();
        if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
          const runs = collectRuns(el, { bold: true });
          if (runs.length > 0) {
            docChildren.push(
              new Paragraph({
                heading: tag === 'H1' ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
                alignment: resolveAlignment(el),
                spacing: { before: 200, after: 120 },
                children: runs,
              })
            );
          }
          return;
        }
        if (tag === 'UL' || tag === 'OL') {
          const isOrdered = tag === 'OL';
          Array.from(el.children).forEach((li, idx) => {
            const runs = collectRuns(li);
            if (isOrdered) {
              runs.unshift(
                new TextRun({
                  text: `${idx + 1}. `,
                  bold: true,
                  font: 'Nirmala UI',
                  size: 24,
                })
              );
              docChildren.push(
                new Paragraph({
                  indent: { left: 360 },
                  spacing: { after: 80 },
                  children: runs,
                })
              );
            } else {
              docChildren.push(
                new Paragraph({
                  bullet: { level: 0 },
                  spacing: { after: 80 },
                  children: runs,
                })
              );
            }
          });
          return;
        }

        const runs = collectRuns(el);
        if (runs.length > 0) {
          docChildren.push(
            new Paragraph({
              alignment: resolveAlignment(el),
              spacing: { after: 140, line: 300 },
              children: runs,
            })
          );
        }
      };

      editor.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const txt = (child.textContent || '').trim();
          if (txt) {
            docChildren.push(
              new Paragraph({
                spacing: { after: 140 },
                children: [new TextRun({ text: txt, font: 'Nirmala UI', size: 24 })],
              })
            );
          }
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          pushElementParagraphs(child as HTMLElement);
        }
      });

      if (docChildren.length === 0) {
        docChildren.push(
          new Paragraph({
            children: [new TextRun({ text: rawText, font: 'Nirmala UI', size: 24 })],
          })
        );
      }

      const wordDoc = new Document({
        sections: [
          {
            properties: {},
            children: docChildren,
          },
        ],
      });

      const blob = await Packer.toBlob(wordDoc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug =
        docTitle.trim().toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/g, '-') ||
        'handwriting-ocr';
      a.href = url;
      a.download = `${slug}.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      logSilentActivity({
        category: 'export_download',
        moduleId: 'handwritingocr',
        moduleName: 'Handwriting → Word',
        section: 'DOCX Word Export',
        actionTitle: `Exported Word Document (${slug}.docx)`,
        fileName: `${slug}.docx`,
        fileType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    } finally {
      setExportingDocx(false);
    }
  };

  const handlePrintRichText = () => {
    const raw = editorRef.current?.innerText?.trim() || '';
    if (!raw) return;
    const paragraphs = raw.split(/\n{2,}/).filter((p) => p.trim().length > 0);
    onTriggerPrint({
      type: 'ready-doc-html',
      doc: {
        templateId: 'handwriting-ocr',
        title: docTitle || 'Handwriting OCR Document',
        headerBanner: docTitle || undefined,
        recipientBlock: '',
        dateText: '',
        subject: '',
        bodyParagraphs: paragraphs,
        signatureRightLabel: '',
        fontFamily: 'bengali',
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Handwriting-to-Word OCR (হাতের লেখা থেকে ওয়ার্ড)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Free Gemini Vision OCR · Extract Handwritten Bengali &amp; English Scans into Rich-Text Editor &amp; Export Real .docx Word File
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleImageUpload(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Upload Scan / Photo
          </button>

          <button
            type="button"
            disabled={!sourcePreviewUrl || extracting}
            onClick={() => void handleRunHandwritingOcr()}
            className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
          >
            {extracting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F4B400]" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-[#F4B400]" />
            )}
            {extracting ? 'Extracting Text...' : 'Extract Handwriting (Free AI)'}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Uploaded Image + Pre-processing Controls (5 cols) */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              হাতের লেখার ছবি / স্ক্যান
            </h3>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useInkBoost}
                onChange={(e) => setUseInkBoost(e.target.checked)}
                className="accent-[#0F4C81]"
              />
              Ink Contrast Boost
            </label>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-xs">
            {(
              [
                { id: 'mixed', label: 'বাংলা + Eng' },
                { id: 'bn', label: 'বাংলা শুধু' },
                { id: 'en', label: 'English Only' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguageMode(opt.id)}
                className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                  languageMode === opt.id
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={preserveLayout}
              onChange={(e) => setPreserveLayout(e.target.checked)}
              className="accent-[#0F4C81]"
            />
            Preserve headings, bullet lists &amp; numbered paragraphs
          </label>

          {sourcePreviewUrl ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950">
              <img
                src={useInkBoost && enhancedPreviewUrl ? enhancedPreviewUrl : sourcePreviewUrl}
                alt="Handwritten source"
                className="max-h-[460px] w-full object-contain"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[280px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-[#0F4C81] dark:border-slate-700 dark:bg-slate-800/40 cursor-pointer"
            >
              <FileText className="h-10 w-10 text-slate-400" />
              <p className="mt-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
                হাতে লেখা খাতা, আবেদন বা ডকুমেন্টের ছবি আপলোড করুন
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Free AI বাংলা যুক্তাক্ষর ও ইংরেজি হাতের লেখা সরাসরি এডিটযোগ্য Word-এ রূপান্তর করবে
              </p>
            </button>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {statusNote && !errorMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
              {statusNote}
            </div>
          )}
        </div>

        {/* Right: Editable Rich-Text Word Box & .docx Export (7 cols) */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="ডকুমেন্টের নাম..."
                className="w-full max-w-[240px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                {wordCount} words
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy Text'}
              </button>

              <button
                type="button"
                onClick={handlePrintRichText}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print A4
              </button>

              <button
                type="button"
                disabled={exportingDocx}
                onClick={() => void handleDownloadDocx()}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
              >
                {exportingDocx ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F4B400]" />
                ) : (
                  <FileDown className="h-3.5 w-3.5 text-[#F4B400]" />
                )}
                {exportingDocx ? 'Creating .docx...' : 'Export Word (.docx)'}
              </button>
            </div>
          </div>

          {/* Rich Text Formatting Toolbar */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              title="Bold"
              onClick={() => execRichCmd('bold')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Italic"
              onClick={() => execRichCmd('italic')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Underline"
              onClick={() => execRichCmd('underline')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-600" />
            <button
              type="button"
              title="Heading"
              onClick={() => execRichCmd('formatBlock', 'h2')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Heading2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Bullet List"
              onClick={() => execRichCmd('insertUnorderedList')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Numbered List"
              onClick={() => execRichCmd('insertOrderedList')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </button>
            <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-600" />
            <button
              type="button"
              title="Align Left"
              onClick={() => execRichCmd('justifyLeft')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Align Center"
              onClick={() => execRichCmd('justifyCenter')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Justify"
              onClick={() => execRichCmd('justifyFull')}
              className="rounded p-1.5 text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <AlignJustify className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Clear Editor"
              onClick={() => {
                if (editorRef.current) {
                  editorRef.current.replaceChildren();
                  updateWordCount();
                }
              }}
              className="ml-auto inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
            >
              <Eraser className="h-3 w-3" />
              Clear
            </button>
          </div>

          {/* Editable Rich-Text Document Canvas */}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={updateWordCount}
            aria-label="Editable extracted Word document text"
            style={{ fontFamily: "'Noto Sans Bengali', 'Hind Siliguri', 'DM Sans', sans-serif" }}
            className="min-h-[420px] max-h-[600px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-900 shadow-inner focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <p className="text-slate-400 dark:text-slate-500">
              বাম পাশ থেকে হাতে লেখা ছবি আপলোড করে &ldquo;Extract Handwriting (Free AI)&rdquo; ক্লিক করুন অথবা সরাসরি এখানে টাইপ/পেস্ট করে .docx ডাউনলোড করুন...
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
