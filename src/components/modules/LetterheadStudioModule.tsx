import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileEdit,
  FilePlus2,
  Grid3X3,
  Hash,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Magnet,
  Minus,
  PenTool,
  Pin,
  PinOff,
  Plus,
  Printer,
  QrCode,
  Redo2,
  RotateCcw,
  Save,
  Scan,
  Search,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  CloudUserInfo,
  IncomingQrPayload,
  LetterheadData,
  LetterheadDataFieldKey,
  LetterheadFontFamily,
  LetterheadLayer,
  LetterheadLayerKind,
  LetterheadMemoryRecord,
  LetterheadMemoryType,
  LetterheadTemplateStyle,
  PrintJobPayload,
} from '../../types/studio';
import { LetterheadPrintableSheet } from '../print/PrintableTemplates';
import { LetterheadArtboardCanvas } from './LetterheadArtboardCanvas';
import { LetterheadLayerPanel } from './LetterheadLayerPanel';
import { lazyWithRetry } from '../../utils/modulePreloader';

const LetterheadTemplateGallery = lazyWithRetry(() =>
  import('./LetterheadTemplateGallery').then((m) => ({
    default: m.LetterheadTemplateGallery,
  }))
);
import {
  applyEditedLayerText,
  compilePresetLayers,
  createQuickLayer,
  DATA_FIELD_LABELS,
  getEditableLayerText,
  getFontCssStack,
  LETTERHEAD_FONT_OPTIONS,
  PAPER_DIMENSIONS_MM,
  rescaleLayersForPaper,
  sanitizeLayersForCloud,
} from '../../utils/letterheadPresets';
import {
  buildLetterheadDataFromLibrary,
  LIBRARY_TEMPLATES,
  LibraryTemplateMeta,
} from '../../utils/letterheadLibrary';
import {
  deleteLetterheadMemoryFromCloud,
  fetchLetterheadMemoriesFromCloud,
  saveLetterheadMemoryToCloud,
} from '../../utils/firebaseClient';
import {
  geminiMultiTurnChat,
  saveSqlStudioRecord,
} from '../../utils/geminiApiClient';

interface LetterheadStudioModuleProps {
  cloudUser: CloudUserInfo | null;
  onTriggerPrint: (payload: PrintJobPayload) => void;
  incomingQrLayer?: IncomingQrPayload | null;
  onOpenQrGenerator?: () => void;
}

type StudioWorkspaceMode = 'design' | 'fill' | 'library';

const STORAGE_ACTIVE_PAD_KEY = 'abirstudio_letterhead_active_v2';
const STORAGE_MEMORIES_KEY = 'abirstudio_letterhead_memories_v2';
const STORAGE_LOGOS_KEY = 'abirstudio_letterhead_logos_v1';

const ACCENT_SWATCHES = [
  '#0F4C81',
  '#0F766E',
  '#1E293B',
  '#991B1B',
  '#6D28D9',
  '#B45309',
];

const TEMPLATE_PRESETS: Array<{
  id: Exclude<LetterheadTemplateStyle, 'custom_canvas'>;
  label: string;
}> = [
  { id: 'classic_ruled', label: 'Classic Crest' },
  { id: 'modern_band', label: 'Modern Band' },
  { id: 'executive_minimal', label: 'Executive Stripe' },
  { id: 'govt_official', label: 'Official Double Rule' },
];

const QUICK_LETTER_TEMPLATES: Array<{
  id: string;
  label: string;
  subject: string;
  recipient: string;
  body: string;
}> = [
  {
    id: 'forwarding',
    label: 'Forwarding Letter',
    recipient: 'To,\nThe Authorized Officer / Branch Manager,\nDhaka, Bangladesh.',
    subject: 'Submission of Required Documents & Application Verification',
    body:
      'Dear Sir/Madam,\n\nWith due respect, I would like to submit the enclosed documents for your kind review and necessary processing. All attached copies have been verified against the original records at our office.\n\nWe kindly request you to consider this submission at your earliest convenience. Please let us know if any further clarification is needed.\n\nYours faithfully,',
  },
  {
    id: 'quotation',
    label: 'Price Quotation',
    recipient: 'To,\nThe Procurement Officer,\nClient Organization, Dhaka.',
    subject: 'Price Quotation for Digital Printing, Photo & Document Services',
    body:
      'Dear Sir/Madam,\n\nThank you for your inquiry. We are pleased to submit our competitive price quotation as outlined below:\n\n1. Passport & Stamp Photo Processing (300 DPI Glossy) — ৳120 per sheet\n2. Smart NID / Document Lamination & Color Print — ৳50 per copy\n3. Official CV Compose & Laser Print (A4 100gsm) — ৳100 per set\n\nAll rates include standard studio quality finishing. Validity of this quotation is 15 days from the date of issue.\n\nBest regards,',
  },
  {
    id: 'experience',
    label: 'Experience Certificate',
    recipient: 'TO WHOM IT MAY CONCERN',
    subject: 'Certificate of Employment & Good Conduct',
    body:
      'This is to certify that Md./Ms. [Employee Full Name], bearing NID No: [NID Number], served in our organization as [Designation] from [Start Date] to [End Date].\n\nDuring this tenure, he/she demonstrated strong technical competence, punctuality, and integrity in handling computer compose, client service, and studio operations. We wish him/her continued success in all future endeavors.',
  },
  {
    id: 'authorization',
    label: 'Authorization Letter',
    recipient: 'To,\nThe Concerned Authority / Bank / Office,\nDhaka, Bangladesh.',
    subject: 'Letter of Authorization for Document Collection',
    body:
      'Dear Sir/Madam,\n\nI hereby authorize Mr./Ms. [Representative Name], NID No: [NID Number], Mobile: [Phone], to submit and collect the official documents/parcels on behalf of our organization.\n\nHis/Her specimen signature is attested below. Kindly extend full cooperation to the bearer.',
  },
  {
    id: 'blank',
    label: 'Blank Pad Sheet',
    recipient: '',
    subject: '',
    body: '',
  },
];

function formatTodayDate(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function createDefaultLetterheadData(): LetterheadData {
  const layers = compilePresetLayers('classic_ruled', 'A4', '#0F4C81');
  return {
    templateStyle: 'classic_ruled',
    paperSize: 'A4',
    accentColor: '#0F4C81',
    organizationName: 'ABIR STUDIO AI',
    subtitle: 'Digital Photo Studio, Printing & IT Services',
    tagline: 'Passport Photo · Smart NID Scan · Govt Job Apply · Official Compose',
    address: 'Shop #14, Ground Floor, New Market Road, Dhaka-1205',
    phone: '+880 1700-000000',
    email: 'contact@abirstudio.com',
    website: 'www.abirstudio.com',
    refPrefix: 'ASA/PAD/2026/',
    refNo: '001',
    letterDate: formatTodayDate(),
    recipient: 'To,\nThe Branch Manager,\nDhaka, Bangladesh.',
    subject: 'Submission of Official Documents & Service Verification',
    body:
      'Dear Sir/Madam,\n\nPlease find enclosed the verified documents prepared for your official reference. Kindly process the attached papers at your earliest convenience and contact us should you require any additional information.\n\nThanking you,',
    signatoryName: 'Md. Abir Hossain',
    signatoryTitle: 'Proprietor & Chief Coordinator',
    footerNote: 'Official Printed Pad · Verified by ABIR STUDIO AI',
    watermarkText: 'ABIR STUDIO AI',
    showWatermark: true,
    showRuledLines: false,
    layers,
  };
}

function createStarterMemories(): LetterheadMemoryRecord[] {
  const now = new Date().toISOString();
  const base = createDefaultLetterheadData();
  return [
    {
      ...base,
      id: 'pad_abirstudio_official',
      memoryType: 'header_preset',
      memoryTitle: 'ABIR STUDIO AI Official Pad (A4)',
      isPinned: true,
      layers: compilePresetLayers('classic_ruled', 'A4', '#0F4C81'),
      createdAt: now,
      updatedAt: now,
    },
    {
      ...base,
      id: 'pad_modern_teal_a5',
      memoryType: 'blank_pad',
      memoryTitle: 'Modern Band Ruled Pad (A5)',
      isPinned: false,
      templateStyle: 'modern_band',
      paperSize: 'A5',
      accentColor: '#0F766E',
      refPrefix: 'ASA/MEMO/',
      refNo: '012',
      recipient: '',
      subject: '',
      body: '',
      showWatermark: false,
      showRuledLines: true,
      layers: compilePresetLayers('modern_band', 'A5', '#0F766E'),
      createdAt: now,
      updatedAt: now,
    },
    {
      ...base,
      id: 'pad_executive_forwarding',
      memoryType: 'letter_draft',
      memoryTitle: 'Executive Stripe Forwarding Pad (A4)',
      isPinned: false,
      templateStyle: 'executive_minimal',
      paperSize: 'A4',
      accentColor: '#1E293B',
      organizationName: 'Desh Bangla Consultancy & IT Center',
      subtitle: 'Approved Trade License #DL-482910',
      tagline: 'Document Verification · Tender & Job Application Support',
      refPrefix: 'DBC/FWD/2026/',
      refNo: '045',
      recipient: QUICK_LETTER_TEMPLATES[0].recipient,
      subject: QUICK_LETTER_TEMPLATES[0].subject,
      body: QUICK_LETTER_TEMPLATES[0].body,
      showWatermark: true,
      showRuledLines: false,
      layers: compilePresetLayers('executive_minimal', 'A4', '#1E293B'),
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function stripMemoryFields(record: LetterheadMemoryRecord): LetterheadData {
  const layers =
    Array.isArray(record.layers) && record.layers.length > 0
      ? record.layers
      : compilePresetLayers(record.templateStyle, record.paperSize, record.accentColor);
  return {
    templateStyle: record.templateStyle,
    paperSize: record.paperSize,
    accentColor: record.accentColor,
    organizationName: record.organizationName,
    subtitle: record.subtitle,
    tagline: record.tagline,
    address: record.address,
    phone: record.phone,
    email: record.email,
    website: record.website,
    refPrefix: record.refPrefix,
    refNo: record.refNo,
    letterDate: record.letterDate,
    recipient: record.recipient,
    subject: record.subject,
    body: record.body,
    signatoryName: record.signatoryName,
    signatoryTitle: record.signatoryTitle,
    footerNote: record.footerNote,
    watermarkText: record.watermarkText,
    showWatermark: record.showWatermark,
    showRuledLines: record.showRuledLines,
    layers,
  };
}

function resizeLogoToPngDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const LetterheadStudioModule: React.FC<LetterheadStudioModuleProps> = ({
  cloudUser,
  onTriggerPrint,
  incomingQrLayer,
  onOpenQrGenerator,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const lastProcessedQrIdRef = useRef<string | null>(null);

  const [mode, setMode] = useState<StudioWorkspaceMode>('design');
  const [padData, setPadData] = useState<LetterheadData>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ACTIVE_PAD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = createDefaultLetterheadData();
        return {
          ...def,
          ...parsed,
          layers:
            Array.isArray(parsed.layers) && parsed.layers.length > 0
              ? parsed.layers
              : compilePresetLayers(
                  parsed.templateStyle || def.templateStyle,
                  parsed.paperSize || def.paperSize,
                  parsed.accentColor || def.accentColor
                ),
        };
      }
    } catch {
      // ignore
    }
    return createDefaultLetterheadData();
  });

  const [memories, setMemories] = useState<LetterheadMemoryRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MEMORIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return createStarterMemories();
  });

  const [logoMap, setLogoMap] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LOGOS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {};
  });

  const [activeLogoUrl, setActiveLogoUrl] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LOGOS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return parsed.__active__ || null;
      }
    } catch {
      // ignore
    }
    return null;
  });

  // Designer artboard states
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(0.78);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [gridSizeMm, setGridSizeMm] = useState<number>(5);
  const [showMargins, setShowMargins] = useState<boolean>(true);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [showAddElements, setShowAddElements] = useState<boolean>(true);
  const [undoStack, setUndoStack] = useState<LetterheadLayer[][]>([]);
  const [redoStack, setRedoStack] = useState<LetterheadLayer[][]>([]);

  // Memories & Fill Data states
  const [activeMemoryId, setActiveMemoryId] = useState<string | null>(null);
  const [memoryTitle, setMemoryTitle] = useState<string>('Custom Studio Pad');
  const [memoryType, setMemoryType] = useState<LetterheadMemoryType>('header_preset');
  const [memorySearch, setMemorySearch] = useState<string>('');
  const [memoryFilter, setMemoryFilter] = useState<
    'all' | 'pinned' | LetterheadMemoryType
  >('all');
  const [showOrgFieldsInFill, setShowOrgFieldsInFill] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const layers = useMemo(() => {
    return Array.isArray(padData.layers) && padData.layers.length > 0
      ? padData.layers
      : compilePresetLayers(padData.templateStyle, padData.paperSize, padData.accentColor);
  }, [padData.layers, padData.templateStyle, padData.paperSize, padData.accentColor]);

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) || null,
    [layers, selectedLayerId]
  );

  // Receive QR Code sent from Utilities -> QR Generator
  useEffect(() => {
    if (!incomingQrLayer || lastProcessedQrIdRef.current === incomingQrLayer.id) {
      return;
    }
    lastProcessedQrIdRef.current = incomingQrLayer.id;
    const dim = PAPER_DIMENSIONS_MM[padData.paperSize];
    const isA5 = padData.paperSize === 'A5';
    const qrSize = isA5 ? 18 : 22;
    const newQrLayer: LetterheadLayer = {
      id: `layer_qr_${Date.now()}`,
      name: incomingQrLayer.label || 'Business QR Code',
      kind: 'qr',
      dataKey: 'custom',
      xMm: isA5 ? 10 : 14,
      yMm: Math.round((dim.heightMm - (isA5 ? 40 : 48)) * 10) / 10,
      wMm: qrSize,
      hMm: qrSize,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      imageUrl: incomingQrLayer.dataUrl,
      qrPayload: incomingQrLayer.payload,
      fillColor: '#ffffff',
      borderColor: padData.accentColor,
      borderWidthMm: 0.35,
      borderRadiusMm: 1.5,
      useAccentColor: true,
    };
    setUndoStack((prev) => [...prev.slice(-24), layers]);
    setRedoStack([]);
    setPadData((prev) => ({
      ...prev,
      templateStyle: 'custom_canvas',
      layers: sanitizeLayersForCloud([...layers, newQrLayer]),
    }));
    setSelectedLayerId(newQrLayer.id);
    setMode('design');
    setStatusMessage('QR Code added to artboard — drag to position or resize');
    setTimeout(() => {
      setStatusMessage((curr) =>
        curr === 'QR Code added to artboard — drag to position or resize' ? null : curr
      );
    }, 3500);
  }, [incomingQrLayer, layers, padData.accentColor, padData.paperSize]);

  // Persist active pad state locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_PAD_KEY, JSON.stringify(padData));
    } catch {
      // ignore
    }
  }, [padData]);

  // Persist memories locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MEMORIES_KEY, JSON.stringify(memories));
    } catch {
      // ignore
    }
  }, [memories]);

  // Persist local logos map
  useEffect(() => {
    try {
      const nextMap = { ...logoMap };
      if (activeLogoUrl) {
        nextMap.__active__ = activeLogoUrl;
      } else {
        delete nextMap.__active__;
      }
      localStorage.setItem(STORAGE_LOGOS_KEY, JSON.stringify(nextMap));
    } catch {
      // ignore
    }
  }, [logoMap, activeLogoUrl]);

  // Sync memories from Firestore when user signs in
  useEffect(() => {
    if (!cloudUser?.uid) return;
    let active = true;
    fetchLetterheadMemoriesFromCloud(cloudUser.uid)
      .then((cloudList) => {
        if (!active || cloudList.length === 0) return;
        setMemories((prev) => {
          const map = new Map<string, LetterheadMemoryRecord>();
          for (const item of prev) map.set(item.id, item);
          for (const item of cloudList) map.set(item.id, item);
          return Array.from(map.values()).sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt)
          );
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cloudUser?.uid]);

  const notifyStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const updateField = <K extends keyof LetterheadData>(
    key: K,
    value: LetterheadData[K]
  ) => {
    setPadData((prev) => ({ ...prev, [key]: value }));
  };

  // Layer mutation with undo history
  const commitLayers = useCallback(
    (nextLayers: LetterheadLayer[], markCustom = true) => {
      setUndoStack((prev) => [...prev.slice(-24), layers]);
      setRedoStack([]);
      setPadData((prev) => ({
        ...prev,
        templateStyle: markCustom ? 'custom_canvas' : prev.templateStyle,
        layers: sanitizeLayersForCloud(nextLayers),
      }));
    },
    [layers]
  );

  // Live drag preview without pushing undo history on every mouse pixel
  const handlePreviewUpdateLayer = useCallback(
    (id: string, patch: Partial<LetterheadLayer>) => {
      setPadData((prev) => ({
        ...prev,
        layers: (prev.layers || layers).map((l) =>
          l.id === id ? { ...l, ...patch } : l
        ),
      }));
    },
    [layers]
  );

  const handleUpdateSelectedLayer = (patch: Partial<LetterheadLayer>) => {
    if (!selectedLayerId) return;
    const next = layers.map((l) => (l.id === selectedLayerId ? { ...l, ...patch } : l));
    commitLayers(next);
  };

  const handleUpdateLayerText = useCallback(
    (targetLayer: LetterheadLayer, rawText: string) => {
      const { nextDataPatch, nextLayers } = applyEditedLayerText(
        targetLayer,
        rawText,
        padData,
        layers
      );
      if (nextLayers) {
        setUndoStack((prev) => [...prev.slice(-24), layers]);
        setRedoStack([]);
        setPadData((prev) => ({
          ...prev,
          ...nextDataPatch,
          templateStyle: 'custom_canvas',
          layers: sanitizeLayersForCloud(nextLayers),
        }));
      } else {
        setPadData((prev) => ({
          ...prev,
          ...nextDataPatch,
        }));
      }
    },
    [layers, padData]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, layers]);
    setPadData((p) => ({ ...p, layers: prevSnapshot }));
  }, [layers, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, layers]);
    setPadData((p) => ({ ...p, layers: nextSnapshot }));
  }, [layers, redoStack]);

  const handleDeleteLayer = useCallback(
    (id: string) => {
      const target = layers.find((l) => l.id === id);
      if (!target || target.locked) return;
      const next = layers.filter((l) => l.id !== id);
      commitLayers(next);
      if (selectedLayerId === id) setSelectedLayerId(null);
    },
    [commitLayers, layers, selectedLayerId]
  );

  const handleDuplicateLayer = useCallback(
    (id: string) => {
      const target = layers.find((l) => l.id === id);
      if (!target) return;
      const clone: LetterheadLayer = {
        ...target,
        id: `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${target.name} Copy`,
        xMm: Math.round((target.xMm + 4) * 10) / 10,
        yMm: Math.round((target.yMm + 4) * 10) / 10,
        locked: false,
      };
      commitLayers([...layers, clone]);
      setSelectedLayerId(clone.id);
    },
    [commitLayers, layers]
  );

  // Keyboard shortcuts in Design Mode
  useEffect(() => {
    if (mode !== 'design') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedLayerId) {
        e.preventDefault();
        handleDuplicateLayer(selectedLayerId);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerId) {
        e.preventDefault();
        handleDeleteLayer(selectedLayerId);
        return;
      }
      if (
        selectedLayer &&
        !selectedLayer.locked &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 2 : 0.5;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        commitLayers(
          layers.map((l) =>
            l.id === selectedLayer.id
              ? {
                  ...l,
                  xMm: Math.round((l.xMm + dx) * 10) / 10,
                  yMm: Math.round((l.yMm + dy) * 10) / 10,
                }
              : l
          )
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commitLayers,
    handleDeleteLayer,
    handleDuplicateLayer,
    handleRedo,
    handleUndo,
    layers,
    mode,
    selectedLayer,
    selectedLayerId,
  ]);

  const handleAddElement = (kind: LetterheadLayerKind, dataKey: LetterheadDataFieldKey) => {
    if (layers.length >= 60) {
      notifyStatus('Maximum 60 layers reached per design.');
      return;
    }
    const created = createQuickLayer(kind, dataKey, padData.paperSize, padData.accentColor);
    commitLayers([...layers, created]);
    setSelectedLayerId(created.id);
    notifyStatus(`Added ${created.name}`);
  };

  const handlePaperSizeChange = (nextPaper: 'A4' | 'A5') => {
    if (nextPaper === padData.paperSize) return;
    const rescaled = rescaleLayersForPaper(layers, padData.paperSize, nextPaper);
    setUndoStack((prev) => [...prev.slice(-24), layers]);
    setPadData((prev) => ({
      ...prev,
      paperSize: nextPaper,
      layers: rescaled,
    }));
    setZoom(nextPaper === 'A5' ? 0.94 : 0.78);
    notifyStatus(`Switched artboard to ${nextPaper}`);
  };

  const handleApplyLayoutPreset = (style: Exclude<LetterheadTemplateStyle, 'custom_canvas'>) => {
    const freshLayers = compilePresetLayers(style, padData.paperSize, padData.accentColor);
    setUndoStack((prev) => [...prev.slice(-24), layers]);
    setPadData((prev) => ({
      ...prev,
      templateStyle: style,
      layers: freshLayers,
    }));
    setSelectedLayerId(null);
    notifyStatus(`Loaded ${style.replace('_', ' ')} layout`);
  };

  const handleAlignSelected = (
    alignment: 'left' | 'center' | 'right' | 'fullWidth'
  ) => {
    if (!selectedLayer || selectedLayer.locked) return;
    const dim = PAPER_DIMENSIONS_MM[padData.paperSize];
    const m = padData.paperSize === 'A5' ? 10 : 14;
    if (alignment === 'left') {
      handleUpdateSelectedLayer({ xMm: m });
    } else if (alignment === 'center') {
      handleUpdateSelectedLayer({
        xMm: Math.round(((dim.widthMm - selectedLayer.wMm) / 2) * 10) / 10,
      });
    } else if (alignment === 'right') {
      handleUpdateSelectedLayer({
        xMm: Math.round((dim.widthMm - m - selectedLayer.wMm) * 10) / 10,
      });
    } else if (alignment === 'fullWidth') {
      handleUpdateSelectedLayer({
        xMm: m,
        wMm: dim.widthMm - m * 2,
      });
    }
  };

  // Memories CRUD
  const filteredMemories = useMemo(() => {
    const q = memorySearch.trim().toLowerCase();
    return memories
      .filter((m) => {
        if (memoryFilter === 'pinned' && !m.isPinned) return false;
        if (
          memoryFilter !== 'all' &&
          memoryFilter !== 'pinned' &&
          m.memoryType !== memoryFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          m.memoryTitle.toLowerCase().includes(q) ||
          m.organizationName.toLowerCase().includes(q) ||
          m.subject.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [memories, memorySearch, memoryFilter]);

  const handleSaveMemory = async (saveAsNew = false) => {
    const cleanOrg = padData.organizationName.trim() || 'ABIR STUDIO AI';
    const cleanTitle =
      memoryTitle.trim() ||
      (memoryType === 'blank_pad'
        ? `${cleanOrg} (Blank Pad)`
        : memoryType === 'header_preset'
        ? `${cleanOrg} Layout Template`
        : padData.subject.trim() || `${cleanOrg} Letter`);

    const now = new Date().toISOString();
    const existing =
      !saveAsNew && activeMemoryId
        ? memories.find((m) => m.id === activeMemoryId)
        : undefined;

    const id = existing
      ? existing.id
      : `pad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const cleanLayers = sanitizeLayersForCloud(layers);
    const record: LetterheadMemoryRecord = {
      ...padData,
      organizationName: cleanOrg,
      layers: cleanLayers,
      id,
      memoryType,
      memoryTitle: cleanTitle,
      isPinned: existing ? existing.isPinned : false,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    setMemories((prev) => [record, ...prev.filter((m) => m.id !== record.id)]);
    setActiveMemoryId(record.id);
    setMemoryTitle(record.memoryTitle);

    if (activeLogoUrl) {
      setLogoMap((prev) => ({ ...prev, [record.id]: activeLogoUrl }));
    }

    if (cloudUser?.uid) {
      await saveLetterheadMemoryToCloud(cloudUser.uid, record).catch(() => {});
      await saveSqlStudioRecord({
        recordType: 'letterhead',
        title: record.memoryTitle,
        model: record.templateStyle,
        prompt: `${record.memoryType} · ${record.paperSize} · ${cleanLayers.length} layers`,
        resultText: record.subject || record.body.slice(0, 400) || 'Custom Pad Layout',
        metadataJson: JSON.stringify({
          id: record.id,
          paperSize: record.paperSize,
          layerCount: cleanLayers.length,
        }),
      }).catch(() => {});
    }

    notifyStatus(
      existing
        ? `Updated template "${record.memoryTitle}"`
        : `Saved template "${record.memoryTitle}"`
    );
  };

  const handleLoadMemory = (
    record: LetterheadMemoryRecord,
    targetMode?: StudioWorkspaceMode
  ) => {
    setPadData(stripMemoryFields(record));
    setActiveMemoryId(record.id);
    setMemoryTitle(record.memoryTitle);
    setMemoryType(record.memoryType);
    setSelectedLayerId(null);
    setUndoStack([]);
    setRedoStack([]);
    setZoom(record.paperSize === 'A5' ? 0.94 : 0.78);

    const savedLogo = logoMap[record.id];
    if (savedLogo) {
      setActiveLogoUrl(savedLogo);
    }
    if (targetMode) {
      setMode(targetMode);
    }
    notifyStatus(`Loaded "${record.memoryTitle}"`);
  };

  const handleSelectLibraryTemplate = (
    tpl: LibraryTemplateMeta,
    targetMode: 'design' | 'fill',
    keepCurrentOrgInfo: boolean
  ) => {
    const nextData = buildLetterheadDataFromLibrary(tpl, keepCurrentOrgInfo, padData);
    setUndoStack((prev) => [...prev.slice(-24), layers]);
    setRedoStack([]);
    setPadData(nextData);
    setActiveMemoryId(null);
    setMemoryTitle(tpl.title);
    setMemoryType(tpl.showRuledLines ? 'blank_pad' : 'header_preset');
    setSelectedLayerId(null);
    setZoom(tpl.paperSize === 'A5' ? 0.94 : 0.78);
    setMode(targetMode);
    notifyStatus(`Loaded "${tpl.title}"`);
  };

  const handleTogglePin = async (record: LetterheadMemoryRecord) => {
    const updated: LetterheadMemoryRecord = {
      ...record,
      isPinned: !record.isPinned,
      updatedAt: new Date().toISOString(),
    };
    setMemories((prev) => prev.map((m) => (m.id === record.id ? updated : m)));
    if (cloudUser?.uid) {
      await saveLetterheadMemoryToCloud(cloudUser.uid, updated).catch(() => {});
    }
  };

  const handleDuplicateMemory = async (record: LetterheadMemoryRecord) => {
    const now = new Date().toISOString();
    const copy: LetterheadMemoryRecord = {
      ...record,
      id: `pad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      memoryTitle: `${record.memoryTitle} (Copy)`,
      isPinned: false,
      createdAt: now,
      updatedAt: now,
    };
    setMemories((prev) => [copy, ...prev]);
    if (logoMap[record.id]) {
      setLogoMap((prev) => ({ ...prev, [copy.id]: logoMap[record.id] }));
    }
    if (cloudUser?.uid) {
      await saveLetterheadMemoryToCloud(cloudUser.uid, copy).catch(() => {});
    }
    notifyStatus(`Duplicated "${copy.memoryTitle}"`);
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (activeMemoryId === id) {
      setActiveMemoryId(null);
    }
    setLogoMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (cloudUser?.uid) {
      await deleteLetterheadMemoryFromCloud(cloudUser.uid, id).catch(() => {});
    }
    notifyStatus('Removed saved template');
  };

  const handleIncrementRefNo = () => {
    const match = (padData.refNo || '').match(/(\d+)$/);
    if (match) {
      const width = match[1].length;
      const nextNum = String(Number(match[1]) + 1).padStart(width, '0');
      const prefixPart = padData.refNo.slice(0, padData.refNo.length - match[1].length);
      updateField('refNo', `${prefixPart}${nextNum}`);
    } else {
      updateField('refNo', '001');
    }
  };

  const handleApplyQuickTemplate = (tplId: string) => {
    const found = QUICK_LETTER_TEMPLATES.find((t) => t.id === tplId);
    if (!found) return;
    setPadData((prev) => ({
      ...prev,
      recipient: found.recipient,
      subject: found.subject,
      body: found.body,
      showRuledLines: tplId === 'blank',
    }));
    notifyStatus(`Applied ${found.label}`);
  };

  const handleAiPolishDraft = async () => {
    setAiDrafting(true);
    try {
      const promptText = `Write or polish a concise, formal Bangladeshi office letter body ready to print on a letterhead pad.
Organization: ${padData.organizationName}
Recipient: ${padData.recipient || 'Concerned Authority'}
Subject: ${padData.subject || 'Official Request / Verification'}
Existing Notes or Draft: ${padData.body || 'Create a polite, professional letter body.'}

Return ONLY the clean letter body text (no subject line, no markdown formatting).`;

      const res = await geminiMultiTurnChat({
        model: 'gemini-4-hydrogen',
        systemInstruction:
          'You are an expert Bangladeshi office & studio correspondence assistant. Produce crisp, polite, print-ready formal letter bodies.',
        history: [],
        message: promptText,
        enableSearch: false,
      });

      if (res.reply?.trim()) {
        updateField('body', res.reply.trim());
        notifyStatus('AI drafted & polished letter body');
      }
    } catch (err) {
      notifyStatus(
        err instanceof Error ? err.message : 'Unable to reach AI drafting service'
      );
    } finally {
      setAiDrafting(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeLogoToPngDataUrl(file);
      setActiveLogoUrl(dataUrl);
      if (activeMemoryId) {
        setLogoMap((prev) => ({ ...prev, [activeMemoryId]: dataUrl }));
      }
      notifyStatus('Custom logo applied');
    } catch (err) {
      notifyStatus(err instanceof Error ? err.message : 'Logo upload failed');
    }
  };

  const handleCopyPlainText = async () => {
    const full = [
      padData.organizationName,
      padData.subtitle,
      `Ref: ${padData.refPrefix}${padData.refNo}  |  Date: ${padData.letterDate}`,
      '',
      padData.recipient,
      padData.subject ? `Subject: ${padData.subject}` : '',
      '',
      padData.body,
      '',
      padData.signatoryName,
      padData.signatoryTitle,
    ]
      .filter((x) => x !== undefined)
      .join('\n')
      .trim();
    try {
      await navigator.clipboard.writeText(full);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // ignore
    }
  };

  // Detect which bindable fields exist on current layout
  const activeBindKeys = useMemo(() => {
    const set = new Set<LetterheadDataFieldKey>();
    for (const l of layers) {
      if (l.visible && l.dataKey !== 'custom') set.add(l.dataKey);
    }
    return set;
  }, [layers]);

  return (
    <div className="space-y-3">
      {/* TOP WORKSPACE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Pad &amp; Letterhead Designer
            </h2>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Design exact positions once, save as a reusable template, then just edit data &amp; print.
            </p>
          </div>

          {/* 3-Mode Workflow Switcher */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('design')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'design'
                  ? 'bg-[#0F4C81] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              1. Design Layout
            </button>
            <button
              type="button"
              onClick={() => setMode('fill')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'fill'
                  ? 'bg-[#0F4C81] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <FileEdit className="h-3.5 w-3.5" />
              2. Fill Data &amp; Print
            </button>
            <button
              type="button"
              onClick={() => setMode('library')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'library'
                  ? 'bg-[#0F4C81] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <LayoutTemplate className="h-3.5 w-3.5 text-[#F4B400]" />
              Free Templates ({LIBRARY_TEMPLATES.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusMessage && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {statusMessage}
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleSaveMemory(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
            {activeMemoryId ? 'Update Saved' : 'Save Template'}
          </button>
          <button
            type="button"
            onClick={() =>
              onTriggerPrint({
                type: 'letterhead-html',
                letterhead: { ...padData, layers },
                logoUrl: activeLogoUrl,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
            Direct Print ({padData.paperSize})
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* MODE 1: ILLUSTRATOR ARTBOARD DESIGNER                            */}
      {/* ================================================================ */}
      {mode === 'design' && (
        <div className="space-y-3">
          {/* Artboard Controls & Presets Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
                {(['A4', 'A5'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handlePaperSizeChange(sz)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      padData.paperSize === sz
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {sz} ({PAPER_DIMENSIONS_MM[sz].widthMm}×{PAPER_DIMENSIONS_MM[sz].heightMm}mm)
                  </button>
                ))}
              </div>

              <span className="text-slate-300 dark:text-slate-700">|</span>

              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                  Starter Layout:
                </span>
                {TEMPLATE_PRESETS.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyLayoutPreset(tpl.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      padData.templateStyle === tpl.id
                        ? 'bg-[#0F4C81]/10 text-[#0F4C81] font-semibold dark:bg-[#F4B400]/15 dark:text-[#F4B400]'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setMode('library')}
                  className="inline-flex items-center gap-1 rounded-md border border-[#0F4C81]/30 bg-[#0F4C81]/5 px-2.5 py-1 text-[11px] font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/10 dark:border-[#F4B400]/30 dark:bg-[#F4B400]/10 dark:text-[#F4B400] cursor-pointer whitespace-nowrap"
                >
                  <LayoutTemplate className="h-3 w-3" />
                  Browse {LIBRARY_TEMPLATES.length}+ Free Templates
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo (Ctrl+Z)"
                className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (Ctrl+Y)"
                className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>

              <span className="text-slate-300 dark:text-slate-700 mx-0.5">|</span>

              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                title="Toggle drafting grid overlay"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  showGrid
                    ? 'bg-[#0F4C81]/10 text-[#0F4C81] dark:bg-[#F4B400]/15 dark:text-[#F4B400]'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                <Grid3X3 className="h-3 w-3" />
                Grid
              </button>
              <select
                value={gridSizeMm}
                onChange={(e) => setGridSizeMm(Number(e.target.value))}
                title="Grid spacing (mm)"
                className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value={2.5}>2.5mm</option>
                <option value={5}>5mm</option>
                <option value={10}>10mm</option>
              </select>
              <button
                type="button"
                onClick={() => setShowMargins((m) => !m)}
                title="Toggle page margin guides"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  showMargins
                    ? 'bg-[#0F4C81]/10 text-[#0F4C81] dark:bg-[#F4B400]/15 dark:text-[#F4B400]'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                <Scan className="h-3 w-3" />
                Margins
              </button>
              <button
                type="button"
                onClick={() => setSnapEnabled((s) => !s)}
                title="Snap to grid, page margins, center, and other elements"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  snapEnabled
                    ? 'bg-[#0F4C81]/10 text-[#0F4C81] dark:bg-[#F4B400]/15 dark:text-[#F4B400]'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                <Magnet className="h-3 w-3" />
                Snap to Grid
              </button>

              <span className="text-slate-300 dark:text-slate-700 mx-0.5">|</span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.1) * 100) / 100))}
                  className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-10 text-center font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.4, Math.round((z + 0.1) * 100) / 100))}
                  className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* 3-Column Illustrator Studio */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-start">
            {/* LEFT DOCK: Add Tools + Layer Management Side Panel */}
            <div className="space-y-3 lg:col-span-3">
              {/* Add Vector & Data Slot Elements (Collapsible) */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShowAddElements((v) => !v)}
                  className="flex w-full items-center justify-between text-left cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Add Elements to Artboard
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                      {layers.length}/60
                    </span>
                    {showAddElements ? (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </div>
                </button>
                {showAddElements && (
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'organizationName')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Type className="h-3 w-3 text-[#0F4C81]" />
                      Org Title
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('crest', 'logo')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <ImagePlus className="h-3 w-3 text-[#0F4C81]" />
                      Logo / Crest
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('rect', 'custom')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Square className="h-3 w-3 text-[#0F4C81]" />
                      Accent Band
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('line', 'custom')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Minus className="h-3 w-3 text-[#0F4C81]" />
                      Divider Line
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'refFull')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Hash className="h-3 w-3 text-[#0F4C81]" />
                      Ref Field
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'letterDate')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Type className="h-3 w-3 text-[#0F4C81]" />
                      Date Field
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'recipient')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Type className="h-3 w-3 text-[#0F4C81]" />
                      Recipient Box
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'body')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <AlignJustify className="h-3 w-3 text-[#0F4C81]" />
                      Letter Body
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('ruled_lines', 'custom')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <AlignLeft className="h-3 w-3 text-[#0F4C81]" />
                      Ruled Lines
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'subject')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Type className="h-3 w-3 text-[#0F4C81]" />
                      Subject Line
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'signatoryName')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <PenTool className="h-3 w-3 text-[#0F4C81]" />
                      Signatory
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddElement('text', 'custom')}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Plus className="h-3 w-3 text-[#0F4C81]" />
                      Custom Text
                    </button>
                    {onOpenQrGenerator && (
                      <button
                        type="button"
                        onClick={onOpenQrGenerator}
                        className="col-span-2 flex items-center justify-center gap-1.5 rounded-md border border-[#0F4C81]/30 bg-[#0F4C81]/5 px-2 py-1.5 text-[11px] font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/10 dark:border-[#F4B400]/30 dark:bg-[#F4B400]/10 dark:text-[#F4B400] cursor-pointer"
                      >
                        <QrCode className="h-3 w-3" />
                        Add QR Code
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Layer Management Side Panel */}
              <LetterheadLayerPanel
                layers={layers}
                selectedLayerId={selectedLayerId}
                onSelectLayer={setSelectedLayerId}
                onCommitLayers={(next) => commitLayers(next)}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
              />
            </div>

            {/* CENTER ARTBOARD: Interactive Millimeter Canvas */}
            <div className="lg:col-span-6">
              <LetterheadArtboardCanvas
                data={padData}
                layers={layers}
                logoUrl={activeLogoUrl}
                selectedLayerId={selectedLayerId}
                zoom={zoom}
                showGrid={showGrid}
                gridSizeMm={gridSizeMm}
                showMargins={showMargins}
                snapEnabled={snapEnabled}
                onSelectLayer={setSelectedLayerId}
                onPreviewUpdateLayer={handlePreviewUpdateLayer}
                onCommitLayersChange={(next) => commitLayers(next)}
                onUpdateLayerText={handleUpdateLayerText}
              />
            </div>

            {/* RIGHT DOCK: Properties Inspector + Save Template */}
            <div className="space-y-3 lg:col-span-3">
              {selectedLayer ? (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      Properties · {selectedLayer.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDuplicateLayer(selectedLayer.id)}
                        title="Duplicate (Ctrl+D)"
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={selectedLayer.locked}
                        onClick={() => handleDeleteLayer(selectedLayer.id)}
                        title="Delete layer"
                        className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Typography & Text Editor First for Text Layers */}
                  {selectedLayer.kind === 'text' && (
                    <div className="space-y-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="text-[10.5px] font-semibold text-slate-700 dark:text-slate-200">
                            Text Content
                          </label>
                          <span className="text-[10px] text-slate-400">
                            Or double-click on page
                          </span>
                        </div>
                        <textarea
                          rows={selectedLayer.dataKey === 'body' ? 4 : 2}
                          value={getEditableLayerText(selectedLayer, padData)}
                          onChange={(e) =>
                            handleUpdateLayerText(selectedLayer, e.target.value)
                          }
                          placeholder="Type text..."
                          style={{
                            fontFamily: getFontCssStack(selectedLayer.fontFamily),
                          }}
                          className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>

                      {/* Font Family */}
                      <div>
                        <label className="mb-1 block text-[10.5px] font-semibold text-slate-700 dark:text-slate-200">
                          Font Family
                        </label>
                        <select
                          value={selectedLayer.fontFamily || 'sans'}
                          onChange={(e) =>
                            handleUpdateSelectedLayer({
                              fontFamily: e.target.value as LetterheadFontFamily,
                            })
                          }
                          style={{
                            fontFamily: getFontCssStack(selectedLayer.fontFamily),
                          }}
                          className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          <optgroup label="English Studio Fonts">
                            {LETTERHEAD_FONT_OPTIONS.filter(
                              (f) => f.category === 'English'
                            ).map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Bangla Fonts (বাংলা)">
                            {LETTERHEAD_FONT_OPTIONS.filter(
                              (f) => f.category === 'Bengali'
                            ).map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      {/* Text Size (Stepper + Input + Presets + Slider) */}
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-[10.5px] font-semibold text-slate-700 dark:text-slate-200">
                            Text Size (pt)
                          </label>
                          <select
                            value={
                              [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 22, 28, 36].includes(
                                selectedLayer.fontSizePt || 10.5
                              )
                                ? String(selectedLayer.fontSizePt || 10.5)
                                : ''
                            }
                            onChange={(e) => {
                              if (!e.target.value) return;
                              handleUpdateSelectedLayer({
                                fontSizePt: Number(e.target.value),
                              });
                            }}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10.5px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <option value="">Presets...</option>
                            {[8, 9, 10, 10.5, 11, 12, 14, 16, 18, 22, 28, 36].map(
                              (sz) => (
                                <option key={sz} value={String(sz)}>
                                  {sz} pt
                                </option>
                              )
                            )}
                          </select>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateSelectedLayer({
                                fontSizePt: Math.max(
                                  6,
                                  Math.round(((selectedLayer.fontSizePt || 10.5) - 0.5) * 10) /
                                    10
                                ),
                              })
                            }
                            title="Decrease size"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="number"
                            min="6"
                            max="72"
                            step="0.5"
                            value={selectedLayer.fontSizePt || 10.5}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({
                                fontSizePt: Math.max(6, Number(e.target.value) || 10.5),
                              })
                            }
                            className="w-16 shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-center font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateSelectedLayer({
                                fontSizePt: Math.min(
                                  72,
                                  Math.round(((selectedLayer.fontSizePt || 10.5) + 0.5) * 10) /
                                    10
                                ),
                              })
                            }
                            title="Increase size"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <input
                            type="range"
                            min="6"
                            max="48"
                            step="0.5"
                            value={Math.min(48, selectedLayer.fontSizePt || 10.5)}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({
                                fontSizePt: Number(e.target.value) || 10.5,
                              })
                            }
                            className="min-w-0 flex-1 accent-[#0F4C81] cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* Weight & Alignment */}
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={selectedLayer.fontWeight || 400}
                          onChange={(e) =>
                            handleUpdateSelectedLayer({
                              fontWeight: Number(e.target.value) as 400 | 500 | 600 | 700 | 800,
                            })
                          }
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value={400}>Regular</option>
                          <option value={500}>Medium</option>
                          <option value={600}>SemiBold</option>
                          <option value={700}>Bold</option>
                          <option value={800}>ExtraBold</option>
                        </select>

                        <div className="flex items-center gap-0.5 rounded border border-slate-200 p-0.5 dark:border-slate-700">
                          {(
                            [
                              { id: 'left', icon: AlignLeft },
                              { id: 'center', icon: AlignCenter },
                              { id: 'right', icon: AlignRight },
                              { id: 'justify', icon: AlignJustify },
                            ] as const
                          ).map((a) => {
                            const Icon = a.icon;
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() =>
                                  handleUpdateSelectedLayer({ textAlign: a.id })
                                }
                                className={`rounded p-1 cursor-pointer ${
                                  (selectedLayer.textAlign || 'left') === a.id
                                    ? 'bg-[#0F4C81] text-white'
                                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <Icon className="h-3 w-3" />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Color, Line Height & CAPS */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedLayer.useAccentColor)}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({
                                useAccentColor: e.target.checked,
                              })
                            }
                          />
                          Brand Color
                        </label>
                        {!selectedLayer.useAccentColor && (
                          <input
                            type="color"
                            value={selectedLayer.color || '#0f172a'}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({ color: e.target.value })
                            }
                            className="h-6 w-8 cursor-pointer rounded border border-slate-200 p-0"
                          />
                        )}
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-500">Line</span>
                          <input
                            type="number"
                            min="1"
                            max="2.5"
                            step="0.05"
                            value={selectedLayer.lineHeight || 1.4}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({
                                lineHeight: Math.max(1, Number(e.target.value) || 1.4),
                              })
                            }
                            className="w-12 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                        <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedLayer.uppercase)}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({ uppercase: e.target.checked })
                            }
                          />
                          CAPS
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Layer Name & Data Field Binding */}
                  <div className="space-y-2">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-medium text-slate-500">
                        Layer Label
                      </label>
                      <input
                        type="text"
                        value={selectedLayer.name}
                        onChange={(e) =>
                          handleUpdateSelectedLayer({ name: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>

                    {selectedLayer.kind === 'text' && (
                      <div>
                        <label className="mb-1 block text-[10.5px] font-medium text-slate-500">
                          Data Field Binding (Editable in Fill Mode)
                        </label>
                        <select
                          value={selectedLayer.dataKey}
                          onChange={(e) =>
                            handleUpdateSelectedLayer({
                              dataKey: e.target.value as LetterheadDataFieldKey,
                            })
                          }
                          className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          {Object.entries(DATA_FIELD_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Quick Align Bar */}
                  <div>
                    <div className="mb-1 text-[10.5px] font-medium text-slate-500">
                      Quick Page Align
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      <button
                        type="button"
                        onClick={() => handleAlignSelected('left')}
                        className="rounded border border-slate-200 bg-slate-50 py-1 text-[10px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                      >
                        Left
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAlignSelected('center')}
                        className="rounded border border-slate-200 bg-slate-50 py-1 text-[10px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                      >
                        Center
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAlignSelected('right')}
                        className="rounded border border-slate-200 bg-slate-50 py-1 text-[10px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                      >
                        Right
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAlignSelected('fullWidth')}
                        className="rounded border border-slate-200 bg-slate-50 py-1 text-[10px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                      >
                        Full W
                      </button>
                    </div>
                  </div>

                  {/* Transform Coordinates (mm) */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-500">
                        X (mm)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={selectedLayer.xMm}
                        onChange={(e) =>
                          handleUpdateSelectedLayer({ xMm: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-500">
                        Y (mm)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={selectedLayer.yMm}
                        onChange={(e) =>
                          handleUpdateSelectedLayer({ yMm: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-500">
                        Width (mm)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="2"
                        value={selectedLayer.wMm}
                        onChange={(e) =>
                          handleUpdateSelectedLayer({
                            wMm: Math.max(2, Number(e.target.value) || 2),
                          })
                        }
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-500">
                        Height (mm)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={selectedLayer.hMm}
                        onChange={(e) =>
                          handleUpdateSelectedLayer({
                            hMm: Math.max(0.5, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-500">
                        Rotate (°)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={selectedLayer.rotation || 0}
                        onChange={(e) =>
                          handleUpdateSelectedLayer({ rotation: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-500">
                        Opacity (%)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="100"
                        step="5"
                        value={Math.round((selectedLayer.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          handleUpdateSelectedLayer({
                            opacity: Math.max(
                              0.05,
                              Math.min(1, (Number(e.target.value) || 100) / 100)
                            ),
                          })
                        }
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  {/* Shape / Line / Crest Appearance */}
                  {selectedLayer.kind !== 'text' && (
                    <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedLayer.useAccentColor)}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({
                                useAccentColor: e.target.checked,
                              })
                            }
                          />
                          Use Brand Accent
                        </label>
                        {!selectedLayer.useAccentColor && (
                          <input
                            type="color"
                            value={
                              selectedLayer.kind === 'line' ||
                              selectedLayer.kind === 'ruled_lines'
                                ? selectedLayer.borderColor || '#334155'
                                : selectedLayer.fillColor || '#0F4C81'
                            }
                            onChange={(e) =>
                              handleUpdateSelectedLayer(
                                selectedLayer.kind === 'line' ||
                                  selectedLayer.kind === 'ruled_lines'
                                  ? { borderColor: e.target.value }
                                  : { fillColor: e.target.value }
                              )
                            }
                            className="h-6 w-8 cursor-pointer rounded border border-slate-200 p-0"
                          />
                        )}
                      </div>

                      {selectedLayer.kind === 'line' && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-0.5 block text-[10px] text-slate-500">
                              Style
                            </label>
                            <select
                              value={selectedLayer.lineStyle || 'solid'}
                              onChange={(e) =>
                                handleUpdateSelectedLayer({
                                  lineStyle: e.target.value as 'solid' | 'double' | 'dashed',
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                            >
                              <option value="solid">Solid</option>
                              <option value="double">Double</option>
                              <option value="dashed">Dashed</option>
                            </select>
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] text-slate-500">
                              Weight (mm)
                            </label>
                            <input
                              type="number"
                              min="0.2"
                              max="5"
                              step="0.1"
                              value={selectedLayer.borderWidthMm || 0.5}
                              onChange={(e) =>
                                handleUpdateSelectedLayer({
                                  borderWidthMm: Math.max(0.2, Number(e.target.value) || 0.5),
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                            />
                          </div>
                        </div>
                      )}

                      {(selectedLayer.kind === 'rect' ||
                        selectedLayer.kind === 'crest' ||
                        selectedLayer.kind === 'qr') && (
                        <div>
                          <label className="mb-0.5 block text-[10px] text-slate-500">
                            Corner Radius (mm)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="99"
                            step="0.5"
                            value={selectedLayer.borderRadiusMm || 0}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({
                                borderRadiusMm: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      )}

                      {selectedLayer.kind === 'qr' && (
                        <div className="space-y-1.5 rounded border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/60">
                          <div className="text-[10px] font-medium text-slate-500">
                            QR Target Data
                          </div>
                          <div className="truncate font-mono text-[10.5px] text-slate-700 dark:text-slate-200">
                            {selectedLayer.qrPayload || 'Custom QR Image'}
                          </div>
                          {onOpenQrGenerator && (
                            <button
                              type="button"
                              onClick={onOpenQrGenerator}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F4C81] hover:underline dark:text-[#F4B400] cursor-pointer"
                            >
                              <QrCode className="h-3 w-3" />
                              Create New QR in Utilities
                            </button>
                          )}
                        </div>
                      )}

                      {selectedLayer.kind === 'ruled_lines' && (
                        <div>
                          <label className="mb-0.5 block text-[10px] text-slate-500">
                            Row Spacing (mm)
                          </label>
                          <input
                            type="number"
                            min="5"
                            max="16"
                            step="0.5"
                            value={selectedLayer.lineSpacingMm || 8.5}
                            onChange={(e) =>
                              handleUpdateSelectedLayer({
                                lineSpacingMm: Math.max(5, Number(e.target.value) || 8.5),
                              })
                            }
                            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Text &amp; Typography Inspector
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Click any element on the page (or pick a text layer below) to choose Font &amp; Text Size. Double-click any text on the artboard to edit directly.
                  </p>
                  <div className="max-h-[210px] space-y-1 overflow-y-auto pr-0.5">
                    {layers
                      .filter((l) => l.kind === 'text' && l.visible)
                      .map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setSelectedLayerId(l.id)}
                          className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] hover:border-[#0F4C81] hover:bg-[#0F4C81]/5 dark:border-slate-700 dark:bg-slate-800/70 cursor-pointer"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                            {l.name}
                          </span>
                          <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {l.fontSizePt || 10.5}pt
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Brand Theme, Logo & Save Template Memory */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Brand Theme &amp; Save Template Memory
                </div>

                {/* Color Swatches & Logo */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateField('accentColor', hex)}
                        className={`h-5 w-5 rounded border cursor-pointer ${
                          padData.accentColor.toLowerCase() === hex.toLowerCase()
                            ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={padData.accentColor}
                      onChange={(e) => updateField('accentColor', e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border border-slate-200 p-0"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Upload className="h-3 w-3" />
                      {activeLogoUrl ? 'Logo' : 'Add Logo'}
                    </button>
                    {activeLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setActiveLogoUrl(null)}
                        className="rounded border border-slate-200 px-1.5 py-1 text-[10.5px] text-slate-500 hover:text-red-600 dark:border-slate-700 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Save As Template Form */}
                <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <input
                    type="text"
                    value={memoryTitle}
                    onChange={(e) => setMemoryTitle(e.target.value)}
                    placeholder="Template memory name..."
                    className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={memoryType}
                      onChange={(e) =>
                        setMemoryType(e.target.value as LetterheadMemoryType)
                      }
                      className="flex-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="header_preset">Header Layout</option>
                      <option value="letter_draft">Letter Draft</option>
                      <option value="blank_pad">Blank Pad</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleSaveMemory(false)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
                    >
                      <Save className="h-3.5 w-3.5 text-[#F4B400]" />
                      {activeMemoryId ? 'Update' : 'Save'}
                    </button>
                    {activeMemoryId && (
                      <button
                        type="button"
                        onClick={() => void handleSaveMemory(true)}
                        title="Save as new separate template"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setMode('fill')}
                    className="w-full rounded-md border border-[#0F4C81]/30 bg-[#0F4C81]/5 py-1.5 text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/10 dark:border-[#F4B400]/30 dark:bg-[#F4B400]/10 dark:text-[#F4B400] cursor-pointer"
                  >
                    Done Designing? Switch to Fill Data &amp; Print →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODE 2: FILL DATA & PRINT (Saved Templates + Locked Layout)      */}
      {/* ================================================================ */}
      {mode === 'fill' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-stretch">
          {/* LEFT: Saved Layout Memories + Clean Data Entry Form */}
          <div className="space-y-4 xl:col-span-6">
            {/* Saved Layout Memories Browser */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <BookmarkCheck className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Saved Design Templates ({memories.length})
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {cloudUser ? 'Cloud + Local Synced' : 'Saved Locally'}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={memorySearch}
                    onChange={(e) => setMemorySearch(e.target.value)}
                    placeholder="Search saved pad templates..."
                    className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pinned', label: 'Pinned' },
                      { id: 'header_preset', label: 'Headers' },
                      { id: 'letter_draft', label: 'Drafts' },
                      { id: 'blank_pad', label: 'Pads' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMemoryFilter(tab.id)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        memoryFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 max-h-[200px] space-y-1.5 overflow-y-auto pr-1">
                {filteredMemories.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 py-4 text-center text-xs text-slate-500 dark:border-slate-700">
                    No matching templates found.
                  </div>
                ) : (
                  filteredMemories.map((item) => {
                    const isCurrent = activeMemoryId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                          isCurrent
                            ? 'border-[#0F4C81] bg-[#0F4C81]/5 dark:border-[#F4B400] dark:bg-[#F4B400]/10'
                            : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-slate-800/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadMemory(item)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                              style={{ backgroundColor: item.accentColor || '#0F4C81' }}
                            />
                            <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {item.memoryTitle}
                            </span>
                            {item.isPinned && (
                              <Bookmark className="h-3 w-3 shrink-0 fill-[#F4B400] text-[#F4B400]" />
                            )}
                          </div>
                          <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                            {item.organizationName} · {item.paperSize} ·{' '}
                            {(item.layers || []).length} layers
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadMemory(item)}
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                          >
                            Use
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadMemory(item, 'design')}
                            title="Edit layout in Illustrator mode"
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#0F4C81] hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-[#F4B400] cursor-pointer"
                          >
                            Edit Layout
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleTogglePin(item)}
                            title={item.isPinned ? 'Unpin' : 'Pin'}
                            className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            {item.isPinned ? (
                              <PinOff className="h-3.5 w-3.5 text-[#F4B400]" />
                            ) : (
                              <Pin className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicateMemory(item)}
                            title="Duplicate"
                            className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteMemory(item.id)}
                            title="Delete"
                            className="rounded p-1 text-slate-500 hover:bg-red-100 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Quick Data Entry Card (Layout Locked) */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Fill Document Data
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Your saved layout positions stay locked while you type and print.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={aiDrafting}
                  onClick={() => void handleAiPolishDraft()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
                >
                  {aiDrafting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#F4B400]" />
                  )}
                  {aiDrafting ? 'Drafting...' : 'AI Draft / Polish'}
                </button>
              </div>

              {/* Quick Starter Letter Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_LETTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyQuickTemplate(tpl.id)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              {/* Ref & Date */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Ref Prefix
                  </label>
                  <input
                    type="text"
                    value={padData.refPrefix}
                    onChange={(e) => updateField('refPrefix', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Ref Number
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={padData.refNo}
                      onChange={(e) => updateField('refNo', e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      onClick={handleIncrementRefNo}
                      title="Auto-Next Ref #"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                    >
                      <Hash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Date
                  </label>
                  <input
                    type="text"
                    value={padData.letterDate}
                    onChange={(e) => updateField('letterDate', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              {(activeBindKeys.has('recipient') || !padData.layers?.length) && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    To / Recipient
                  </label>
                  <textarea
                    rows={2}
                    value={padData.recipient}
                    onChange={(e) => updateField('recipient', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Subject
                </label>
                <input
                  type="text"
                  value={padData.subject}
                  onChange={(e) => updateField('subject', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Letter Body (leave empty for blank pad sheet)
                </label>
                <textarea
                  rows={5}
                  value={padData.body}
                  onChange={(e) => updateField('body', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Signatory Name
                  </label>
                  <input
                    type="text"
                    value={padData.signatoryName}
                    onChange={(e) => updateField('signatoryName', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Signatory Designation
                  </label>
                  <input
                    type="text"
                    value={padData.signatoryTitle}
                    onChange={(e) => updateField('signatoryTitle', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={padData.showWatermark}
                      onChange={(e) => updateField('showWatermark', e.target.checked)}
                    />
                    Watermark
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={padData.showRuledLines}
                      onChange={(e) => updateField('showRuledLines', e.target.checked)}
                    />
                    Ruled Lines
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOrgFieldsInFill((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-[#F4B400] cursor-pointer"
                >
                  {showOrgFieldsInFill ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  Organization Header Data
                </button>
              </div>

              {showOrgFieldsInFill && (
                <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-slate-800">
                  <input
                    type="text"
                    value={padData.organizationName}
                    onChange={(e) => updateField('organizationName', e.target.value)}
                    placeholder="Organization Name"
                    className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={padData.subtitle}
                    onChange={(e) => updateField('subtitle', e.target.value)}
                    placeholder="Subtitle"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={padData.tagline}
                    onChange={(e) => updateField('tagline', e.target.value)}
                    placeholder="Tagline"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={padData.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Address"
                    className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={padData.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="Phone"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={padData.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="Email"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={padData.website}
                    onChange={(e) => updateField('website', e.target.value)}
                    placeholder="Website"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={padData.footerNote}
                    onChange={(e) => updateField('footerNote', e.target.value)}
                    placeholder="Footer Note"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}
            </section>
          </div>

          {/* RIGHT: Live Locked Print Preview */}
          <div className="xl:col-span-6">
            <div className="sticky top-18 flex h-full flex-col rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Print Preview · {padData.paperSize} Portrait · {layers.length} Vector Layers
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyQuickTemplate('blank')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Blank
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPlainText}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {copiedText ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedText ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onTriggerPrint({
                        type: 'letterhead-html',
                        letterhead: { ...padData, layers },
                        logoUrl: activeLogoUrl,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
                    Print / PDF
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto rounded-lg border border-slate-200 bg-slate-200/80 p-3 dark:border-slate-700 dark:bg-slate-950/80">
                <div
                  className="mx-auto flex justify-center"
                  style={{
                    transform: padData.paperSize === 'A5' ? 'scale(0.86)' : 'scale(0.68)',
                    transformOrigin: 'top center',
                    marginBottom: padData.paperSize === 'A5' ? '-110px' : '-360px',
                  }}
                >
                  <div className="shadow-xl">
                    <LetterheadPrintableSheet
                      data={{ ...padData, layers }}
                      logoUrl={activeLogoUrl}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODE 3: 328 FREE PROFESSIONAL TEMPLATE LIBRARY                   */}
      {/* ================================================================ */}
      {mode === 'library' && (
        <Suspense
          fallback={
            <div className="flex min-h-[240px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-6 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81] dark:text-[#F4B400]" />
              <span>টেমপ্লেট লাইব্রেরি লোড হচ্ছে...</span>
            </div>
          }
        >
          <LetterheadTemplateGallery
            activeOrgName={padData.organizationName}
            onSelectTemplate={handleSelectLibraryTemplate}
          />
        </Suspense>
      )}
    </div>
  );
};
