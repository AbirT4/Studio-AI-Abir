import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  Eraser,
  FileDown,
  FlipHorizontal2,
  History,
  ImagePlus,
  Keyboard,
  Layers,
  Loader2,
  Move,
  Paintbrush,
  Printer,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import {
  PassportAdjustments,
  PassportCropPreset,
  PrintJobPayload,
  SheetPackagePreset,
  SheetPaperType,
  SuitOverlayState,
} from '../../types/studio';
import {
  applyStudioRetouchAndFilters,
  canvasTo300DpiJpegDataUrl,
  canvasTo300DpiPngDataUrl,
  compressToTargetSize,
  computeOfflineAutoRetouch,
  decontaminateCutoutEdges,
  exportImageToPdf,
  imageToCanvas,
  loadImageElement,
  preloadBackgroundNeuralModel,
  removeBackgroundNeural,
  removeBackgroundSmart,
  removeBackgroundSubjectAware,
} from '../../utils/imageProcessing';
import {
  geminiPassportBgRemove,
  geminiPassportDressChange,
  geminiPassportRetouch,
  geminiPassportSmartRetouch,
  geminiRestoreOldPhoto,
} from '../../utils/geminiApiClient';
import { DEMO_PASSPORT_PORTRAIT_URL } from '../../utils/demoGenerators';
import { loadSuitOverlayImage, SUIT_OPTIONS } from '../../utils/suitOverlays';
import { BeforeAfterSlider } from '../ui/BeforeAfterSlider';

interface PassportStudioModuleProps {
  onTriggerPrint: (payload: PrintJobPayload) => void;
  onUseInCv?: (dataUrl: string) => void;
  onRegisterProcessedPhoto?: (dataUrl: string, label: string) => void;
  onOpenTeletalkTool?: () => void;
}

type ToolTab = 'crop' | 'bg' | 'retouch' | 'restore' | 'suit' | 'sheet';
type CanvasPointerMode = 'pan-subject' | 'move-suit' | 'brush-erase' | 'brush-restore';
type AiDressStyle = 'navy_suit' | 'black_suit' | 'white_shirt' | 'panjabi' | 'female_blazer';

interface CropPresetMeta {
  label: string;
  shortLabel: string;
  mmLabel: string;
  width: number;
  height: number;
  widthMm: number;
  heightMm: number;
  isTeletalk?: boolean;
}

const CROP_PRESETS: Record<PassportCropPreset, CropPresetMeta> = {
  passport: {
    label: 'BD Passport / NID',
    shortLabel: 'BD Passport',
    mmLabel: '40 × 50 mm',
    width: 472,
    height: 590,
    widthMm: 40,
    heightMm: 50,
  },
  stamp: {
    label: 'Stamp Size',
    shortLabel: 'Stamp',
    mmLabel: '20 × 25 mm',
    width: 236,
    height: 295,
    widthMm: 20,
    heightMm: 25,
  },
  indian_visa: {
    label: 'Indian Visa',
    shortLabel: 'Indian Visa',
    mmLabel: '2×2 in (51×51mm)',
    width: 600,
    height: 600,
    widthMm: 50.8,
    heightMm: 50.8,
  },
  schengen_visa: {
    label: 'Schengen Visa',
    shortLabel: 'Schengen',
    mmLabel: '35 × 45 mm',
    width: 413,
    height: 531,
    widthMm: 35,
    heightMm: 45,
  },
  us_visa: {
    label: 'US Visa',
    shortLabel: 'US Visa',
    mmLabel: '51 × 51 mm',
    width: 600,
    height: 600,
    widthMm: 50.8,
    heightMm: 50.8,
  },
  teletalk_photo: {
    label: 'Teletalk Govt Job',
    shortLabel: 'Teletalk 300px',
    mmLabel: '300×300px <100KB',
    width: 300,
    height: 300,
    widthMm: 25.4,
    heightMm: 25.4,
    isTeletalk: true,
  },
};

const BG_PRESETS = [
  { name: 'Studio Blue', hex: '#0052cc' },
  { name: 'Sky Blue', hex: '#38bdf8' },
  { name: 'Pure White', hex: '#ffffff' },
  { name: 'Light Gray', hex: '#e5e7eb' },
  { name: 'Crimson Red', hex: '#dc2626' },
];

const AI_DRESS_PRESETS: Array<{
  id: AiDressStyle;
  label: string;
  subtitle: string;
}> = [
  { id: 'navy_suit', label: 'Navy Suit & Tie', subtitle: 'White shirt + silk tie' },
  { id: 'black_suit', label: 'Black Formal Suit', subtitle: 'Executive studio blazer' },
  { id: 'white_shirt', label: 'White Dress Shirt', subtitle: 'Clean buttoned collar' },
  { id: 'panjabi', label: 'White Panjabi', subtitle: 'Traditional BD formal' },
  { id: 'female_blazer', label: 'Women Blazer', subtitle: 'Navy tailored jacket' },
];

const DEFAULT_ADJUSTMENTS: PassportAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  exposure: 0,
  smoothing: 0,
  sharpness: 0,
  shadowLift: 0,
};

export const PassportStudioModule: React.FC<PassportStudioModuleProps> = ({
  onTriggerPrint,
  onUseInCv,
  onRegisterProcessedPhoto,
  onOpenTeletalkTool,
}) => {
  const [activeTab, setActiveTab] = useState<ToolTab>('crop');
  const [pointerMode, setPointerMode] = useState<CanvasPointerMode>('pan-subject');

  // Source & working canvases (max 2048px client-side optimization)
  const originalUploadCanvasRef = useRef<HTMLCanvasElement | null>(null); // untouched upload for Before/After & Reset
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null); // active base (updated after AI Restore / AI Suit)
  const cutoutCanvasRef = useRef<HTMLCanvasElement | null>(null); // subject with alpha mask
  const processedCanvasRef = useRef<HTMLCanvasElement | null>(null); // cutout + retouch filters
  const [hasImage, setHasImage] = useState(false);
  const [loadingUpload, setLoadingUpload] = useState(false);
  const [exportingAction, setExportingAction] = useState<string | null>(null);
  const [imageVersion, setImageVersion] = useState(0);

  // Before/After comparison slider
  const [compareMode, setCompareMode] = useState(false);
  const [compareBeforeUrl, setCompareBeforeUrl] = useState<string | null>(null);
  const [compareAfterUrl, setCompareAfterUrl] = useState<string | null>(null);

  // Background removal state
  const [bgTolerance, setBgTolerance] = useState(34);
  const [bgColor, setBgColor] = useState<string>('#0052cc');
  const [bgRemoved, setBgRemoved] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgStatusText, setBgStatusText] = useState<string | null>(null);
  const [brushSize, setBrushSize] = useState(26);

  // Crop & transform state
  const [cropPreset, setCropPreset] = useState<PassportCropPreset>('passport');
  const [zoom, setZoom] = useState(1.0);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [borderPx, setBorderPx] = useState<0 | 1 | 2>(1);
  const [innerPaddingPx, setInnerPaddingPx] = useState(6);

  // Retouch adjustments
  const [adjustments, setAdjustments] = useState<PassportAdjustments>(DEFAULT_ADJUSTMENTS);

  // AI Processing status & errors (AI Dress Changer, AI Restore & Colorize, AI BG)
  const [aiBusyLabel, setAiBusyLabel] = useState<string | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const [aiErrorMsg, setAiErrorMsg] = useState<string | null>(null);
  const [aiDressStyle, setAiDressStyle] = useState<AiDressStyle>('navy_suit');
  const [customDressPrompt, setCustomDressPrompt] = useState('');

  // Teletalk live <100KB readout when Teletalk preset is active
  const [teletalkInfo, setTeletalkInfo] = useState<{
    dataUrl: string;
    sizeKB: number;
    quality: number;
  } | null>(null);

  // Offline SVG Suit overlay
  const [suit, setSuit] = useState<SuitOverlayState>({
    id: 'none',
    x: 0,
    y: 120,
    scale: 1.05,
  });
  const [suitImg, setSuitImg] = useState<HTMLImageElement | null>(null);

  // Print sheet configuration
  const [paperType, setPaperType] = useState<SheetPaperType>('A4');
  const [packagePreset, setPackagePreset] = useState<SheetPackagePreset>('8p');
  const [customPassportCount, setCustomPassportCount] = useState(8);
  const [customStampCount, setCustomStampCount] = useState(4);
  const [sheetGapMm, setSheetGapMm] = useState(3);
  const [sheetMarginMm, setSheetMarginMm] = useState(8);
  const [showCropMarks, setShowCropMarks] = useState(true);
  const [sheetPreviewUrl, setSheetPreviewUrl] = useState<string | null>(null);

  // Webcam modal state
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Canvas & interaction refs
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    lastX: number;
    lastY: number;
  }>({ dragging: false, lastX: 0, lastY: 0 });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load SVG suit overlay image
  useEffect(() => {
    let active = true;
    loadSuitOverlayImage(suit.id).then((img) => {
      if (active) setSuitImg(img);
    });
    return () => {
      active = false;
    };
  }, [suit.id]);

  // Helper: replace working base canvas (used by AI Restore / AI Suit / AI BG without losing originalUpload)
  const applyNewBaseCanvas = useCallback((canvas: HTMLCanvasElement, keepTransforms = true) => {
    baseCanvasRef.current = canvas;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')!.drawImage(canvas, 0, 0);
    cutoutCanvasRef.current = copy;
    processedCanvasRef.current = applyStudioRetouchAndFilters(copy, adjustments);
    setBgRemoved(false);
    if (!keepTransforms) {
      setAdjustments(DEFAULT_ADJUSTMENTS);
      setZoom(1.0);
      setPanX(0);
      setPanY(0);
      setRotation(0);
      setFlipH(false);
    }
    setSuit((s) => ({ ...s, id: 'none' }));
    setImageVersion((v) => v + 1);
  }, [adjustments]);

  // Quietly warm up Free Neural AI model as soon as Passport Studio opens
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void preloadBackgroundNeuralModel();
    }, 200);
    return () => window.clearTimeout(timer);
  }, []);

  // Helper: load any newly uploaded/captured image into editor (capped at 1280px for ultra-fast response & >2.5x 300 DPI clarity)
  const loadPhotoFromSrc = useCallback(async (src: string) => {
    setLoadingUpload(true);
    try {
      const img = await loadImageElement(src);
      const canvas = imageToCanvas(img, 1280);

      const origCopy = document.createElement('canvas');
      origCopy.width = canvas.width;
      origCopy.height = canvas.height;
      origCopy.getContext('2d')!.drawImage(canvas, 0, 0);
      originalUploadCanvasRef.current = origCopy;

      baseCanvasRef.current = canvas;
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d')!.drawImage(canvas, 0, 0);
      cutoutCanvasRef.current = copy;
      processedCanvasRef.current = copy;

      setHasImage(true);
      setBgRemoved(false);
      setBgStatusText(null);
      setAiStatusMsg(null);
      setAiErrorMsg(null);
      setCompareMode(false);
      setAdjustments(DEFAULT_ADJUSTMENTS);
      setZoom(1.0);
      setPanX(0);
      setPanY(0);
      setRotation(0);
      setFlipH(false);
      setSuit({ id: 'none', x: 0, y: 120, scale: 1.05 });
      setImageVersion((v) => v + 1);
      // Warm up free client-side neural portrait segmentation model in the background
      void preloadBackgroundNeuralModel();
    } finally {
      setLoadingUpload(false);
    }
  }, []);

  const handleRestoreToOriginalUpload = () => {
    const orig = originalUploadCanvasRef.current;
    if (!orig) return;
    const copy = document.createElement('canvas');
    copy.width = orig.width;
    copy.height = orig.height;
    copy.getContext('2d')!.drawImage(orig, 0, 0);
    baseCanvasRef.current = copy;
    const cutoutCopy = document.createElement('canvas');
    cutoutCopy.width = orig.width;
    cutoutCopy.height = orig.height;
    cutoutCopy.getContext('2d')!.drawImage(orig, 0, 0);
    cutoutCanvasRef.current = cutoutCopy;
    processedCanvasRef.current = cutoutCopy;
    setBgRemoved(false);
    setBgStatusText(null);
    setAiStatusMsg('Restored to untouched original upload.');
    setAiErrorMsg(null);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setSuit({ id: 'none', x: 0, y: 120, scale: 1.05 });
    setImageVersion((v) => v + 1);
  };

  const handleFileChange = (files: FileList | null) => {
    if (!files || !files[0]) return;
    setLoadingUpload(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void loadPhotoFromSrc(reader.result);
      } else {
        setLoadingUpload(false);
      }
    };
    reader.onerror = () => setLoadingUpload(false);
    reader.readAsDataURL(files[0]);
  };

  // Recompute retouched subject canvas whenever cutout or adjustments change
  useEffect(() => {
    if (!cutoutCanvasRef.current) return;
    const hasAdj =
      adjustments.brightness !== 0 ||
      adjustments.contrast !== 0 ||
      adjustments.saturation !== 0 ||
      adjustments.warmth !== 0 ||
      adjustments.exposure !== 0 ||
      adjustments.smoothing !== 0 ||
      adjustments.sharpness !== 0 ||
      (adjustments.shadowLift ?? 0) !== 0;

    if (!hasAdj) {
      processedCanvasRef.current = cutoutCanvasRef.current;
    } else {
      processedCanvasRef.current = applyStudioRetouchAndFilters(
        cutoutCanvasRef.current,
        adjustments
      );
    }
    setImageVersion((v) => v + 1);
  }, [adjustments, bgRemoved, hasImage]);

  // Helper to render any source canvas into the active crop tile geometry
  const renderSubjectTile = useCallback(
    (
      subject: HTMLCanvasElement | null,
      targetW: number,
      targetH: number,
      options: { includeBgAndSuit: boolean }
    ): HTMLCanvasElement => {
      const tile = document.createElement('canvas');
      tile.width = targetW;
      tile.height = targetH;
      const ctx = tile.getContext('2d')!;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);

      const scaleFactor = targetW / CROP_PRESETS[cropPreset].width;
      const pad =
        options.includeBgAndSuit && borderPx > 0 && !CROP_PRESETS[cropPreset].isTeletalk
          ? Math.round(innerPaddingPx * scaleFactor)
          : 0;
      const innerW = targetW - pad * 2;
      const innerH = targetH - pad * 2;

      ctx.save();
      ctx.beginPath();
      ctx.rect(pad, pad, innerW, innerH);
      ctx.clip();

      if (options.includeBgAndSuit && bgRemoved) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(pad, pad, innerW, innerH);
      } else {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(pad, pad, innerW, innerH);
      }

      if (subject) {
        const baseScale = Math.max(innerW / subject.width, innerH / subject.height);
        const totalScale = baseScale * zoom;

        ctx.save();
        ctx.translate(
          targetW / 2 + panX * scaleFactor,
          targetH / 2 + panY * scaleFactor
        );
        ctx.rotate((rotation * Math.PI) / 180);
        if (flipH) ctx.scale(-1, 1);

        const drawW = subject.width * totalScale;
        const drawH = subject.height * totalScale;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(subject, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      if (options.includeBgAndSuit && suit.id !== 'none' && suitImg) {
        const suitW = innerW * 1.05 * suit.scale;
        const suitH = suitW * (suitImg.height / suitImg.width);
        const sx = targetW / 2 + suit.x * scaleFactor - suitW / 2;
        const sy = targetH / 2 + suit.y * scaleFactor - suitH / 2;
        ctx.drawImage(suitImg, sx, sy, suitW, suitH);
      }

      ctx.restore();

      if (options.includeBgAndSuit && borderPx > 0 && !CROP_PRESETS[cropPreset].isTeletalk) {
        const b = Math.max(1, Math.round(borderPx * scaleFactor));
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = b;
        ctx.strokeRect(b / 2, b / 2, targetW - b, targetH - b);
      }

      return tile;
    },
    [
      cropPreset,
      borderPx,
      innerPaddingPx,
      bgRemoved,
      bgColor,
      zoom,
      panX,
      panY,
      rotation,
      flipH,
      suit,
      suitImg,
    ]
  );

  const renderCroppedTile = useCallback(
    (targetW: number, targetH: number): HTMLCanvasElement =>
      renderSubjectTile(processedCanvasRef.current, targetW, targetH, {
        includeBgAndSuit: true,
      }),
    [renderSubjectTile]
  );

  // Keyboard shortcuts for zoom, crop reset, rotate, flip, pan & compare
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hasImage) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom((z) => Math.min(2.6, Math.round((z + 0.06) * 100) / 100));
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setZoom((z) => Math.max(0.6, Math.round((z - 0.06) * 100) / 100));
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
        setPanX(0);
        setPanY(0);
        setRotation(0);
        setFlipH(false);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setRotation((r) => (r >= 44 ? -45 : r + 1));
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFlipH((f) => !f);
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setCompareMode((m) => !m);
      } else if (e.key === '[') {
        setBrushSize((s) => Math.max(8, s - 4));
      } else if (e.key === ']') {
        setBrushSize((s) => Math.min(70, s + 4));
      } else if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (pointerMode === 'move-suit') {
          setSuit((s) => ({ ...s, x: s.x + dx, y: s.y + dy }));
        } else {
          setPanX((p) => p + dx);
          setPanY((p) => p + dy);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasImage, pointerMode]);

  // Redraw interactive studio preview canvas + update Before/After URLs & Teletalk compression readout
  useEffect(() => {
    const preset = CROP_PRESETS[cropPreset];
    const canvas = previewCanvasRef.current;

    if (!hasImage) {
      setCompareBeforeUrl(null);
      setCompareAfterUrl(null);
      setTeletalkInfo(null);
      return;
    }

    const tile = renderCroppedTile(preset.width, preset.height);

    if (canvas) {
      canvas.width = preset.width;
      canvas.height = preset.height;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(tile, 0, 0);

      // Subtle studio head-guide overlay (never exported in final print/PNG)
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 180, 0, 0.45)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(
        preset.width / 2,
        preset.height * 0.41,
        preset.width * 0.24,
        preset.height * 0.27,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(preset.width / 2, 12);
      ctx.lineTo(preset.width / 2, preset.height - 12);
      ctx.stroke();
      ctx.restore();
    }

    if (compareMode) {
      const beforeTile = renderSubjectTile(
        originalUploadCanvasRef.current,
        preset.width,
        preset.height,
        { includeBgAndSuit: false }
      );
      setCompareBeforeUrl(beforeTile.toDataURL('image/png'));
      setCompareAfterUrl(tile.toDataURL('image/png'));
    }

    if (preset.isTeletalk) {
      let active = true;
      const timer = window.setTimeout(() => {
        compressToTargetSize(tile, 300, 300, 99 * 1024).then((res) => {
          if (active) {
            setTeletalkInfo({
              dataUrl: res.dataUrl,
              sizeKB: res.sizeKB,
              quality: res.quality,
            });
          }
        });
      }, 120);
      return () => {
        active = false;
        window.clearTimeout(timer);
      };
    } else {
      setTeletalkInfo(null);
    }
  }, [hasImage, imageVersion, cropPreset, compareMode, renderCroppedTile, renderSubjectTile]);

  // Compute exact package copy counts
  const getPackageCounts = useCallback((): { passport: number; stamp: number } => {
    switch (packagePreset) {
      case '4p':
        return { passport: 4, stamp: 0 };
      case '6p':
        return { passport: 6, stamp: 0 };
      case '8p':
        return { passport: 8, stamp: 0 };
      case '12p':
        return { passport: 12, stamp: 0 };
      case '16p':
        return { passport: 16, stamp: 0 };
      case '6p4s':
        return { passport: 6, stamp: 4 };
      case '8p8s':
        return { passport: 8, stamp: 8 };
      case 'custom':
        return { passport: customPassportCount, stamp: customStampCount };
    }
  }, [packagePreset, customPassportCount, customStampCount]);

  // Auto-select appropriate paper when picking higher copy counts on 4R (4R comfortably holds up to 8 passport copies or 6P+4S)
  const handleSelectPackage = (pkg: SheetPackagePreset) => {
    setPackagePreset(pkg);
    if ((pkg === '12p' || pkg === '16p') && paperType === '4R') {
      setPaperType('A4');
    }
  };

  // Render 300 DPI A4 or 4R print sheet (or lightweight scaled preview for instant UI refresh)
  const buildPrintSheetCanvas = useCallback((previewScale = 1): HTMLCanvasElement => {
    const DPI = 300 * previewScale;
    const MM_TO_PX = DPI / 25.4;

    const sheetW = Math.round((paperType === 'A4' ? 2480 : 1200) * previewScale);
    const sheetH = Math.round((paperType === 'A4' ? 3508 : 1800) * previewScale);

    const sheet = document.createElement('canvas');
    sheet.width = sheetW;
    sheet.height = sheetH;
    const ctx = sheet.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sheetW, sheetH);

    const { passport: pCount, stamp: sCount } = getPackageCounts();
    const gapPx = Math.round(sheetGapMm * MM_TO_PX);
    const marginPx = Math.round(sheetMarginMm * MM_TO_PX);

    // Tile physical dimensions at 300 DPI (use active preset unless Teletalk square web upload)
    const activePresetMeta = CROP_PRESETS[cropPreset];
    const passW = Math.round((activePresetMeta.isTeletalk ? 472 : activePresetMeta.width) * previewScale);
    const passH = Math.round((activePresetMeta.isTeletalk ? 590 : activePresetMeta.height) * previewScale);
    const stampW = Math.round(236 * previewScale); // 20mm @ 300 DPI
    const stampH = Math.round(295 * previewScale); // 25mm @ 300 DPI

    const passportTile = renderCroppedTile(passW, passH);
    const stampTile = renderCroppedTile(stampW, stampH);

    const drawCropMarks = (x: number, y: number, w: number, h: number) => {
      if (!showCropMarks) return;
      const m = Math.max(4, Math.round(14 * previewScale));
      const padM = Math.max(1, Math.round(3 * previewScale));
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = Math.max(0.8, 1.4 * previewScale);
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x - m, y);
      ctx.lineTo(x - padM, y);
      ctx.moveTo(x, y - m);
      ctx.lineTo(x, y - padM);
      // Top-right
      ctx.moveTo(x + w + padM, y);
      ctx.lineTo(x + w + m, y);
      ctx.moveTo(x + w, y - m);
      ctx.lineTo(x + w, y - padM);
      // Bottom-left
      ctx.moveTo(x - m, y + h);
      ctx.lineTo(x - padM, y + h);
      ctx.moveTo(x, y + h + padM);
      ctx.lineTo(x, y + h + m);
      // Bottom-right
      ctx.moveTo(x + w + padM, y + h);
      ctx.lineTo(x + w + m, y + h);
      ctx.moveTo(x + w, y + h + padM);
      ctx.lineTo(x + w, y + h + m);
      ctx.stroke();
    };

    let cursorY = marginPx;

    if (pCount > 0) {
      const cols = Math.max(1, Math.floor((sheetW - marginPx * 2 + gapPx) / (passW + gapPx)));
      const totalRowW =
        Math.min(pCount, cols) * passW + Math.max(0, Math.min(pCount, cols) - 1) * gapPx;
      const startX = Math.max(marginPx, Math.round((sheetW - totalRowW) / 2));

      for (let i = 0; i < pCount; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = startX + col * (passW + gapPx);
        const y = cursorY + row * (passH + gapPx);
        if (y + passH <= sheetH - marginPx) {
          ctx.drawImage(passportTile, x, y);
          drawCropMarks(x, y, passW, passH);
        }
      }
      const rowsUsed = Math.ceil(pCount / cols);
      cursorY += rowsUsed * (passH + gapPx) + Math.round(gapPx * 1.15);
    }

    if (sCount > 0) {
      const cols = Math.max(1, Math.floor((sheetW - marginPx * 2 + gapPx) / (stampW + gapPx)));
      const totalRowW =
        Math.min(sCount, cols) * stampW + Math.max(0, Math.min(sCount, cols) - 1) * gapPx;
      const startX = Math.max(marginPx, Math.round((sheetW - totalRowW) / 2));

      for (let i = 0; i < sCount; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = startX + col * (stampW + gapPx);
        const y = cursorY + row * (stampH + gapPx);
        if (y + stampH <= sheetH - marginPx) {
          ctx.drawImage(stampTile, x, y);
          drawCropMarks(x, y, stampW, stampH);
        }
      }
    }

    return sheet;
  }, [paperType, getPackageCounts, sheetGapMm, sheetMarginMm, cropPreset, renderCroppedTile, showCropMarks]);

  // Fast scaled sheet preview (~8ms) whenever image or sheet settings change
  useEffect(() => {
    if (!hasImage) {
      setSheetPreviewUrl(null);
      return;
    }
    const timer = setTimeout(() => {
      const c = buildPrintSheetCanvas(0.34);
      setSheetPreviewUrl(c.toDataURL('image/jpeg', 0.86));
    }, 30);
    return () => clearTimeout(timer);
  }, [hasImage, imageVersion, buildPrintSheetCanvas]);

  // 1-Click Free AI Background Removal (Free Neural ISNet Portrait AI + Free gemini-4-hydrogen Vision + White-Halo Decontamination)
  const handleAiBgRemove = async (targetBgHex?: string) => {
    const source = baseCanvasRef.current;
    if (!source || isRemovingBg || aiBusyLabel) return;
    if (targetBgHex) {
      setBgColor(targetBgHex);
    }
    setIsRemovingBg(true);
    setAiBusyLabel('1-Click Free AI removing background & cleaning hair edges...');
    setBgStatusText('Running Free AI portrait segmentation...');
    setAiErrorMsg(null);
    setAiStatusMsg(null);
    try {
      const guidePromise = geminiPassportBgRemove({
        imageDataUrl: source.toDataURL('image/jpeg', 0.86),
      }).catch(() => null);

      const neuralPromise = removeBackgroundNeural(source, (status) => {
        setBgStatusText(status);
        setAiBusyLabel(status);
      }).catch(() => null);

      const [guideRes, neuralCanvas] = await Promise.all([guidePromise, neuralPromise]);
      const aiAnalysis = guideRes?.analysis ?? null;

      let finalCutout: HTMLCanvasElement;
      if (neuralCanvas) {
        if (aiAnalysis?.subjectBox) {
          const box = aiAnalysis.subjectBox;
          const scale = Math.max(box.xmax, box.ymax) > 1.5 ? 1000 : 1;
          const minX = Math.max(0, Math.floor(((box.xmin / scale) - 0.08) * neuralCanvas.width));
          const maxX = Math.min(neuralCanvas.width - 1, Math.ceil(((box.xmax / scale) + 0.08) * neuralCanvas.width));
          const minY = Math.max(0, Math.floor(((box.ymin / scale) - 0.07) * neuralCanvas.height));
          const maxY = Math.min(neuralCanvas.height - 1, Math.ceil(((box.ymax / scale) + 0.06) * neuralCanvas.height));

          if (maxX > minX + 20 && maxY > minY + 20) {
            const nCtx = neuralCanvas.getContext('2d')!;
            const imgData = nCtx.getImageData(0, 0, neuralCanvas.width, neuralCanvas.height);
            const d = imgData.data;
            for (let y = 0; y < neuralCanvas.height; y++) {
              for (let x = 0; x < neuralCanvas.width; x++) {
                if (x < minX || x > maxX || y < minY || y > maxY) {
                  d[(y * neuralCanvas.width + x) * 4 + 3] = 0;
                }
              }
            }
            nCtx.putImageData(imgData, 0, 0);
          }
        }
        finalCutout = aiAnalysis?.bgColorRgb
          ? decontaminateCutoutEdges(neuralCanvas, aiAnalysis.bgColorRgb)
          : neuralCanvas;
      } else {
        // Fallback if WASM neural weights cannot download offline
        finalCutout = removeBackgroundSubjectAware(source, aiAnalysis, bgTolerance);
      }

      cutoutCanvasRef.current = finalCutout;
      const hasAdj =
        adjustments.brightness !== 0 ||
        adjustments.contrast !== 0 ||
        adjustments.saturation !== 0 ||
        adjustments.warmth !== 0 ||
        adjustments.exposure !== 0 ||
        adjustments.smoothing !== 0 ||
        adjustments.sharpness !== 0 ||
        (adjustments.shadowLift ?? 0) !== 0;
      processedCanvasRef.current = hasAdj
        ? applyStudioRetouchAndFilters(finalCutout, adjustments)
        : finalCutout;
      setBgRemoved(true);
      setBgStatusText(
        neuralCanvas
          ? 'Free AI Cutout Complete (Zero White Halo)'
          : 'AI-Guided Edge Cutout Complete (Zero White Halo)'
      );
      setAiStatusMsg('1-Click Free AI background removed cleanly — switch any studio color or inspect Compare.');
      setImageVersion((v) => v + 1);
      if (onRegisterProcessedPhoto) {
        setTimeout(() => {
          try {
            const tile = renderCroppedTile(472, 590);
            onRegisterProcessedPhoto(tile.toDataURL('image/jpeg', 0.9), 'Passport AI Cutout');
          } catch {
            // ignore optional bank update failure
          }
        }, 40);
      }
    } catch (err: any) {
      setBgStatusText(null);
      setAiErrorMsg(err?.message || 'Free AI background removal failed.');
    } finally {
      setIsRemovingBg(false);
      setAiBusyLabel(null);
    }
  };

  // Background removal handlers (Offline Smart / Neural fallback)
  const handleInstantBgRemove = () => {
    if (!baseCanvasRef.current) return;
    setIsRemovingBg(true);
    setBgStatusText('Running smart color-threshold cutout...');
    setTimeout(() => {
      const res = removeBackgroundSmart(baseCanvasRef.current!, bgTolerance);
      cutoutCanvasRef.current = res;
      processedCanvasRef.current = applyStudioRetouchAndFilters(res, adjustments);
      setBgRemoved(true);
      setIsRemovingBg(false);
      setBgStatusText('Smart cutout applied');
      setImageVersion((v) => v + 1);
    }, 20);
  };

  const handleNeuralBgRemove = async () => {
    if (!baseCanvasRef.current) return;
    setIsRemovingBg(true);
    try {
      const res = await removeBackgroundNeural(baseCanvasRef.current, (s) =>
        setBgStatusText(s)
      );
      cutoutCanvasRef.current = res;
      processedCanvasRef.current = applyStudioRetouchAndFilters(res, adjustments);
      setBgRemoved(true);
      setBgStatusText('Neural cutout complete');
      setImageVersion((v) => v + 1);
    } catch {
      const fallback = removeBackgroundSmart(baseCanvasRef.current, bgTolerance);
      cutoutCanvasRef.current = fallback;
      processedCanvasRef.current = applyStudioRetouchAndFilters(fallback, adjustments);
      setBgRemoved(true);
      setBgStatusText('Offline fallback: Smart edge cutout applied');
      setImageVersion((v) => v + 1);
    } finally {
      setIsRemovingBg(false);
    }
  };

  // Gemini AI Studio Background & Retouch
  const handleAiStudioBg = async () => {
    const source = baseCanvasRef.current;
    if (!source) return;
    setAiBusyLabel('Applying AI studio background & portrait lighting...');
    setAiErrorMsg(null);
    setAiStatusMsg(null);
    try {
      const bgMeta = BG_PRESETS.find((b) => b.hex === bgColor);
      const resultUrl = await geminiPassportRetouch({
        imageDataUrl: source.toDataURL('image/jpeg', 0.92),
        bgColorHex: bgColor,
        bgColorName: bgMeta?.name || bgColor,
      });
      const editedImg = await loadImageElement(resultUrl);
      applyNewBaseCanvas(imageToCanvas(editedImg, 1280), true);
      setAiStatusMsg('AI studio background & lighting applied — drag Compare slider to inspect.');
      setCompareMode(true);
    } catch (err: any) {
      setAiErrorMsg(err?.message || 'AI studio background request failed.');
    } finally {
      setAiBusyLabel(null);
    }
  };

  // Gemini AI Formal Dress / Suit Changer (keeps face/head/skin tone untouched)
  const handleAiDressChange = async (useCustomPrompt = false) => {
    const source = processedCanvasRef.current || baseCanvasRef.current;
    if (!source) return;
    setAiBusyLabel('Tailoring formal dress while preserving facial identity...');
    setAiErrorMsg(null);
    setAiStatusMsg(null);
    try {
      const bgMeta = BG_PRESETS.find((b) => b.hex === bgColor);
      const resultUrl = await geminiPassportDressChange({
        imageDataUrl: source.toDataURL('image/jpeg', 0.9),
        dressStyle: aiDressStyle,
        customPrompt: useCustomPrompt ? customDressPrompt.trim() : undefined,
        bgColorHex: bgColor,
        bgColorName: bgMeta?.name || bgColor,
      });
      const editedImg = await loadImageElement(resultUrl);
      applyNewBaseCanvas(imageToCanvas(editedImg, 1280), true);
      setAiStatusMsg('AI formal outfit applied cleanly — facial likeness preserved.');
      setCompareMode(true);
    } catch (err: any) {
      setAiErrorMsg(err?.message || 'AI formal dress request failed.');
    } finally {
      setAiBusyLabel(null);
    }
  };

  // Gemini AI Old & Damaged Photo Restoration ("Restore & Colorize" mode)
  const handleAiPhotoRestore = async (mode: 'restore' | 'restore_colorize') => {
    const source = originalUploadCanvasRef.current || baseCanvasRef.current;
    if (!source) return;
    setAiBusyLabel(
      mode === 'restore_colorize'
        ? 'Restoring damage & naturally colorizing photo...'
        : 'Removing scratches, creases & blur...'
    );
    setAiErrorMsg(null);
    setAiStatusMsg(null);
    try {
      const resultUrl = await geminiRestoreOldPhoto({
        imageDataUrl: source.toDataURL('image/jpeg', 0.9),
        mode,
      });
      const restoredImg = await loadImageElement(resultUrl);
      applyNewBaseCanvas(imageToCanvas(restoredImg, 1280), true);
      setAiStatusMsg(
        mode === 'restore_colorize'
          ? 'Old photo restored & colorized — slide Before/After to inspect details.'
          : 'Scratches, creases & blur removed — slide Before/After to compare.'
      );
      setCompareMode(true);
    } catch (err: any) {
      setAiErrorMsg(err?.message || 'Photo restoration failed.');
    } finally {
      setAiBusyLabel(null);
    }
  };

  const handleResetMask = () => {
    if (!baseCanvasRef.current) return;
    const copy = document.createElement('canvas');
    copy.width = baseCanvasRef.current.width;
    copy.height = baseCanvasRef.current.height;
    copy.getContext('2d')!.drawImage(baseCanvasRef.current, 0, 0);
    cutoutCanvasRef.current = copy;
    processedCanvasRef.current = applyStudioRetouchAndFilters(copy, adjustments);
    setBgRemoved(false);
    setBgStatusText('Mask reset to active base image');
    setImageVersion((v) => v + 1);
  };

  // Manual Erase / Restore brush coordinate mapping
  const applyBrushAtClientPoint = (
    clientX: number,
    clientY: number,
    mode: 'brush-erase' | 'brush-restore'
  ) => {
    const canvas = previewCanvasRef.current;
    const cutout = cutoutCanvasRef.current;
    const base = baseCanvasRef.current;
    if (!canvas || !cutout || !base) return;

    const rect = canvas.getBoundingClientRect();
    const preset = CROP_PRESETS[cropPreset];
    const px = ((clientX - rect.left) / rect.width) * preset.width;
    const py = ((clientY - rect.top) / rect.height) * preset.height;

    const pad = borderPx > 0 && !preset.isTeletalk ? innerPaddingPx : 0;
    const innerW = preset.width - pad * 2;
    const innerH = preset.height - pad * 2;
    const baseScale = Math.max(innerW / cutout.width, innerH / cutout.height);
    const totalScale = baseScale * zoom;

    const dx = px - (preset.width / 2 + panX);
    const dy = py - (preset.height / 2 + panY);
    const rad = (-rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    const fx = flipH ? -rx : rx;
    const imgX = fx / totalScale + cutout.width / 2;
    const imgY = ry / totalScale + cutout.height / 2;
    const r = (brushSize / totalScale) * 0.5;

    const cCtx = cutout.getContext('2d')!;
    if (mode === 'brush-erase') {
      cCtx.save();
      cCtx.globalCompositeOperation = 'destination-out';
      cCtx.beginPath();
      cCtx.arc(imgX, imgY, r, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.restore();
      setBgRemoved(true);
    } else {
      cCtx.save();
      cCtx.beginPath();
      cCtx.arc(imgX, imgY, r, 0, Math.PI * 2);
      cCtx.clip();
      cCtx.drawImage(base, 0, 0);
      cCtx.restore();
    }
    processedCanvasRef.current = applyStudioRetouchAndFilters(cutout, adjustments);
    setImageVersion((v) => v + 1);
  };

  // Pointer handlers on preview canvas
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!hasImage) return;
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    dragStateRef.current = { dragging: true, lastX: e.clientX, lastY: e.clientY };

    if (pointerMode === 'brush-erase' || pointerMode === 'brush-restore') {
      applyBrushAtClientPoint(e.clientX, e.clientY, pointerMode);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.dragging || !hasImage) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const dx = (e.clientX - dragStateRef.current.lastX) * scaleX;
    const dy = (e.clientY - dragStateRef.current.lastY) * scaleY;
    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.lastY = e.clientY;

    if (pointerMode === 'pan-subject') {
      setPanX((p) => Math.round(p + dx));
      setPanY((p) => Math.round(p + dy));
    } else if (pointerMode === 'move-suit') {
      setSuit((s) => ({
        ...s,
        x: Math.round(s.x + dx),
        y: Math.round(s.y + dy),
      }));
    } else if (pointerMode === 'brush-erase' || pointerMode === 'brush-restore') {
      applyBrushAtClientPoint(e.clientX, e.clientY, pointerMode);
    }
  };

  const handleCanvasPointerUp = () => {
    dragStateRef.current.dragging = false;
  };

  // 1-Click Free AI Studio Retouch + Bright + Smooth Skin + Tilted Neck/Head Straightening
  const [isRetouchingAi, setIsRetouchingAi] = useState(false);
  const handleAutoRetouch = async () => {
    const source = baseCanvasRef.current;
    if (!source || isRetouchingAi || Boolean(aiBusyLabel)) return;

    setIsRetouchingAi(true);
    setAiBusyLabel('Free AI brightening, smoothing skin & straightening head/neck...');
    setAiErrorMsg(null);
    setAiStatusMsg(null);

    try {
      const res = await geminiPassportSmartRetouch({
        imageDataUrl: source.toDataURL('image/jpeg', 0.86),
      });
      const plan = res.plan;

      // 1. Straighten tilted head/neck ("ghar baka tera -> suja")
      const rawDeg = Number(plan?.rotationCorrectionDeg || 0);
      const cleanDeg =
        Math.abs(rawDeg) >= 0.6
          ? Math.max(-25, Math.min(25, Math.round(rawDeg * 2) / 2))
          : 0;
      setRotation(cleanDeg);

      // 2. Smartly frame & center face inside passport studio oval
      const subject = cutoutCanvasRef.current || source;
      const preset = CROP_PRESETS[cropPreset];
      const pad = borderPx > 0 && !preset.isTeletalk ? innerPaddingPx : 0;
      const innerW = preset.width - pad * 2;
      const innerH = preset.height - pad * 2;
      const baseScale = Math.max(innerW / subject.width, innerH / subject.height);

      let nextZoom = zoom;
      const headScale = Math.max(plan?.headHeight || 0, 0) > 1.5 ? 1000 : 1;
      const headRatio = (plan?.headHeight || 0) / headScale;
      if (headRatio > 0.14 && headRatio < 0.85) {
        const currentHeadPx = headRatio * subject.height * baseScale;
        const desiredHeadPx = preset.height * 0.56;
        nextZoom = Math.max(0.9, Math.min(1.9, Number((desiredHeadPx / currentHeadPx).toFixed(2))));
        setZoom(nextZoom);
      }

      if (plan?.faceCenter) {
        const fcScale =
          Math.max(plan.faceCenter.x, plan.faceCenter.y) > 1.5 ? 1000 : 1;
        const nx = Math.max(0.1, Math.min(0.9, plan.faceCenter.x / fcScale));
        const ny = Math.max(0.1, Math.min(0.9, plan.faceCenter.y / fcScale));
        const dxRaw = (nx - 0.5) * subject.width;
        const dyRaw = (ny - 0.5) * subject.height;
        const rad = (cleanDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const totalScale = baseScale * nextZoom;
        const rotDx = dxRaw * cos - dyRaw * sin;
        const rotDy = dxRaw * sin + dyRaw * cos;

        const targetCenterY = preset.height * 0.42;
        const nextPanX = Math.max(-140, Math.min(140, Math.round(-totalScale * rotDx)));
        const nextPanY = Math.max(
          -140,
          Math.min(140, Math.round(targetCenterY - preset.height / 2 - totalScale * rotDy))
        );
        setPanX(nextPanX);
        setPanY(nextPanY);
      }

      // 3. Apply AI-calibrated smooth & bright studio skin adjustments
      const clampInt = (v: number, min: number, max: number) =>
        Math.max(min, Math.min(max, Math.round(Number(v) || 0)));

      setAdjustments({
        brightness: clampInt(plan.recommendedBrightness, 4, 26),
        exposure: clampInt(plan.recommendedExposure, -10, 26),
        shadowLift: clampInt(plan.recommendedShadowLift, 14, 46),
        contrast: clampInt(plan.recommendedContrast, 4, 20),
        saturation: clampInt(plan.recommendedSaturation, 0, 14),
        warmth: clampInt(plan.recommendedWarmth, -6, 12),
        smoothing: clampInt(plan.recommendedSmoothing, 58, 88),
        sharpness: clampInt(plan.recommendedSharpness, 30, 54),
      });

      setAiStatusMsg(
        cleanDeg !== 0
          ? `Free AI Retouch complete: Head/neck straightened (${cleanDeg > 0 ? `+${cleanDeg}` : cleanDeg}°), face brightened & smoothed.`
          : 'Free AI Retouch complete: Face brightened, shadows lifted & skin smoothed cleanly.'
      );
    } catch {
      // Instant offline luminance-calibrated smooth + bright fallback
      const offlineAdj = computeOfflineAutoRetouch(source);
      setAdjustments(offlineAdj);
      setAiStatusMsg('Fast offline studio bright & smooth face retouch applied.');
    } finally {
      setIsRetouchingAi(false);
      setAiBusyLabel(null);
    }
  };

  // Webcam lifecycle
  const openWebcam = async () => {
    setWebcamError(null);
    setWebcamOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setWebcamError('Camera access denied or no webcam detected on this device.');
    }
  };

  const closeWebcam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setWebcamOpen(false);
  };

  const captureWebcam = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d')!;
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    closeWebcam();
    loadPhotoFromSrc(c.toDataURL('image/png'));
  };

  // Trigger binary download helper
  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.download = filename;
    a.href = dataUrl;
    a.click();
  };

  // Single photo exports (300 DPI calibrated PNG / JPG / exact mm PDF or Teletalk <100KB)
  const handleDownloadSinglePng = async () => {
    if (!hasImage || exportingAction) return;
    setExportingAction('single-png');
    try {
      const p = CROP_PRESETS[cropPreset];
      const tile = renderCroppedTile(p.width, p.height);
      const png300 = await canvasTo300DpiPngDataUrl(tile, 300);
      triggerDownload(png300, `abirstudio-${cropPreset}-${p.width}x${p.height}-300dpi.png`);
    } finally {
      setExportingAction(null);
    }
  };

  const handleDownloadSingleJpg = async () => {
    if (!hasImage || exportingAction) return;
    setExportingAction('single-jpg');
    try {
      const p = CROP_PRESETS[cropPreset];
      if (p.isTeletalk && teletalkInfo) {
        triggerDownload(teletalkInfo.dataUrl, 'teletalk-photo-300x300.jpg');
        return;
      }
      const tile = renderCroppedTile(p.width, p.height);
      if (p.isTeletalk) {
        const res = await compressToTargetSize(tile, 300, 300, 99 * 1024);
        triggerDownload(res.dataUrl, 'teletalk-photo-300x300.jpg');
        return;
      }
      const jpg300 = await canvasTo300DpiJpegDataUrl(tile, 0.96, 300);
      triggerDownload(jpg300, `abirstudio-${cropPreset}-${p.width}x${p.height}-300dpi.jpg`);
    } finally {
      setExportingAction(null);
    }
  };

  const handleDownloadSinglePdf = async () => {
    if (!hasImage || exportingAction) return;
    setExportingAction('single-pdf');
    try {
      const p = CROP_PRESETS[cropPreset];
      const tile = renderCroppedTile(p.width, p.height);
      const png300 = await canvasTo300DpiPngDataUrl(tile, 300);
      await exportImageToPdf(
        png300,
        { widthMm: p.widthMm, heightMm: p.heightMm },
        `abirstudio-${cropPreset}-${p.widthMm}x${p.heightMm}mm-300dpi.pdf`
      );
    } finally {
      setExportingAction(null);
    }
  };

  // Sheet exports (strict 300 DPI PNG, JPG, PDF + Direct Print)
  const handleDownloadSheetPng = async () => {
    if (!hasImage || exportingAction) return;
    setExportingAction('sheet-png');
    try {
      const sheet = buildPrintSheetCanvas();
      const png300 = await canvasTo300DpiPngDataUrl(sheet, 300);
      triggerDownload(png300, `abirstudio-${paperType}-sheet-300dpi.png`);
    } finally {
      setExportingAction(null);
    }
  };

  const handleDownloadSheetJpg = async () => {
    if (!hasImage || exportingAction) return;
    setExportingAction('sheet-jpg');
    try {
      const sheet = buildPrintSheetCanvas();
      const jpg300 = await canvasTo300DpiJpegDataUrl(sheet, 0.96, 300);
      triggerDownload(jpg300, `abirstudio-${paperType}-sheet-300dpi.jpg`);
    } finally {
      setExportingAction(null);
    }
  };

  const handleDownloadSheetPdf = async () => {
    if (!hasImage || exportingAction) return;
    setExportingAction('sheet-pdf');
    try {
      const sheet = buildPrintSheetCanvas();
      const png300 = await canvasTo300DpiPngDataUrl(sheet, 300);
      await exportImageToPdf(png300, paperType, `abirstudio-${paperType}-sheet-300dpi.pdf`);
    } finally {
      setExportingAction(null);
    }
  };

  const handlePrintSheet = () => {
    if (!hasImage) return;
    const dataUrl = buildPrintSheetCanvas(1).toDataURL('image/png');
    onTriggerPrint({
      type: 'sheet-image',
      title: `Passport Photo Sheet (${paperType})`,
      dataUrl,
      pageSize: paperType,
    });
  };

  const handleSendToCv = () => {
    if (!hasImage || !onUseInCv) return;
    const tile = renderCroppedTile(472, 590);
    const dataUrl = tile.toDataURL('image/jpeg', 0.92);
    onRegisterProcessedPhoto?.(dataUrl, 'Passport Portrait');
    onUseInCv(dataUrl);
  };

  const activePreset = CROP_PRESETS[cropPreset];

  return (
    <div className="space-y-4">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Passport, Visa &amp; Portrait Restoration Studio
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Exact 300 DPI Calibrated Print Sheets · BD Passport, Stamp, Schengen/US/Indian Visa, Teletalk, AI Suit &amp; Restore
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFileChange(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Upload Photo
          </button>
          <button
            type="button"
            onClick={openWebcam}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            Webcam
          </button>
          <button
            type="button"
            onClick={() => loadPhotoFromSrc(DEMO_PASSPORT_PORTRAIT_URL)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F4B400]/50 bg-[#F4B400]/15 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-[#F4B400]/25 dark:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Demo Sample
          </button>

          {hasImage && (
            <>
              <button
                type="button"
                disabled={isRemovingBg || Boolean(aiBusyLabel)}
                onClick={() => void handleAiBgRemove()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isRemovingBg ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F4B400]" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#F4B400]" />
                )}
                1-Click AI BG Remove
              </button>
              <button
                type="button"
                disabled={isRetouchingAi || Boolean(aiBusyLabel)}
                onClick={() => void handleAutoRetouch()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F4B400] bg-[#F4B400] px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isRetouchingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                Free AI Retouch
              </button>
              <button
                type="button"
                onClick={handleDownloadSingleJpg}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {activePreset.isTeletalk ? 'Teletalk JPG' : 'Single JPG'}
              </button>
              <button
                type="button"
                onClick={handleDownloadSinglePng}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Single PNG
              </button>
            </>
          )}
          <button
            type="button"
            disabled={!hasImage}
            onClick={handlePrintSheet}
            title={hasImage ? `Direct Print ${paperType} Sheet` : 'Upload or load a photo first'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
            Print ({paperType})
          </button>
        </div>
      </div>

      {/* Main Responsive Split Studio Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Interactive Canvas Viewport + Live Print Sheet (7 cols on lg, stacked on mobile) */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          {/* Canvas Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setCompareMode(false);
                  setPointerMode('pan-subject');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  !compareMode && pointerMode === 'pan-subject'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <Move className="h-3.5 w-3.5" />
                Pan
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareMode(false);
                  setPointerMode('move-suit');
                  setActiveTab('suit');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  !compareMode && pointerMode === 'move-suit'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Move Suit
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareMode(false);
                  setPointerMode('brush-erase');
                  setActiveTab('bg');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  !compareMode && pointerMode === 'brush-erase'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                Erase
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareMode(false);
                  setPointerMode('brush-restore');
                  setActiveTab('bg');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  !compareMode && pointerMode === 'brush-restore'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <Paintbrush className="h-3.5 w-3.5" />
                Restore Brush
              </button>
              <button
                type="button"
                disabled={!hasImage}
                onClick={() => setCompareMode((m) => !m)}
                title="Before / After Comparison Slider (Shortcut: C)"
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 ${
                  compareMode
                    ? 'bg-[#0F4C81] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
                Compare
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>{activePreset.width} × {activePreset.height} px</span>
              <span>·</span>
              <span>{activePreset.isTeletalk ? 'Web JPG' : '300 DPI'}</span>
            </div>
          </div>

          {/* Feedback Banners */}
          {aiBusyLabel && (
            <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              <span>{aiBusyLabel}</span>
            </div>
          )}
          {aiStatusMsg && !aiBusyLabel && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{aiStatusMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setAiStatusMsg(null)}
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {aiErrorMsg && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
              <span>{aiErrorMsg}</span>
              <button
                type="button"
                onClick={() => setAiErrorMsg(null)}
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Canvas Dropzone or Live Preview */}
          {!hasImage ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files);
              }}
              className="flex min-h-[440px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-8 text-center dark:border-slate-700 dark:bg-slate-800/40"
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F4C81]/10 text-[#0F4C81] dark:bg-[#0F4C81]/30 dark:text-sky-300">
                {loadingUpload ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <ImagePlus className="h-6 w-6" />
                )}
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {loadingUpload ? 'ছবি লোড ও অপ্টিমাইজ হচ্ছে...' : 'Drop a portrait or damaged photo here'}
              </h3>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                High-res uploads are automatically optimized client-side up to 2048px. Supports Passport/Visa presets, AI Formal Suit, Restore &amp; Colorize, and 300 DPI sheets.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={loadingUpload}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
                >
                  {loadingUpload && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {loadingUpload ? 'Loading...' : 'Choose Image File'}
                </button>
                <button
                  type="button"
                  disabled={loadingUpload}
                  onClick={() => void loadPhotoFromSrc(DEMO_PASSPORT_PORTRAIT_URL)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  Load Demo Sample
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-start">
                {/* Single Tile Editor Canvas or Before/After Comparison Slider */}
                <div className="flex flex-col items-center">
                  <div className="mb-2 flex w-full items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {compareMode ? 'Before / After Comparison' : 'Interactive Studio Canvas'}
                    </span>
                    <span className="font-mono">{activePreset.mmLabel}</span>
                  </div>

                  <div className="checkerboard-bg flex w-full min-h-[340px] items-center justify-center rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                    {compareMode && compareBeforeUrl && compareAfterUrl ? (
                      <BeforeAfterSlider
                        beforeSrc={compareBeforeUrl}
                        afterSrc={compareAfterUrl}
                        beforeLabel="Original"
                        afterLabel="Edited"
                        maxHeightClass="max-h-[400px]"
                      />
                    ) : (
                      <canvas
                        ref={previewCanvasRef}
                        onPointerDown={handleCanvasPointerDown}
                        onPointerMove={handleCanvasPointerMove}
                        onPointerUp={handleCanvasPointerUp}
                        onPointerCancel={handleCanvasPointerUp}
                        className={`max-h-[400px] w-auto max-w-full rounded shadow-sm touch-none ${
                          pointerMode.startsWith('brush')
                            ? 'cursor-crosshair'
                            : 'cursor-grab active:cursor-grabbing'
                        }`}
                      />
                    )}
                  </div>

                  {/* Single Crop Quick Export Strip */}
                  <div className="mt-2.5 grid w-full grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={Boolean(exportingAction)}
                      onClick={() => void handleDownloadSingleJpg()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {exportingAction === 'single-jpg' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                      {exportingAction === 'single-jpg'
                        ? 'Saving...'
                        : activePreset.isTeletalk && teletalkInfo
                        ? `${teletalkInfo.sizeKB}KB JPG`
                        : 'JPG 300DPI'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exportingAction)}
                      onClick={() => void handleDownloadSinglePng()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {exportingAction === 'single-png' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                      {exportingAction === 'single-png' ? 'Saving...' : 'PNG 300DPI'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exportingAction)}
                      onClick={() => void handleDownloadSinglePdf()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {exportingAction === 'single-pdf' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <FileDown className="h-3 w-3" />
                      )}
                      {exportingAction === 'single-pdf' ? 'Creating PDF...' : 'Exact MM PDF'}
                    </button>
                  </div>

                  {onUseInCv && (
                    <button
                      type="button"
                      onClick={handleSendToCv}
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      Use This Photo in CV Builder
                    </button>
                  )}
                </div>

                {/* Live Print Sheet Mini-Preview */}
                <div className="flex flex-col items-center">
                  <div className="mb-2 flex w-full items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Live {paperType} Print Sheet (300 DPI)</span>
                    <span className="font-mono tabular-nums">
                      {getPackageCounts().passport}P
                      {getPackageCounts().stamp > 0 ? ` + ${getPackageCounts().stamp}S` : ''}
                    </span>
                  </div>
                  <div className="flex w-full min-h-[340px] items-center justify-center rounded-lg border border-slate-200 bg-slate-100 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                    {sheetPreviewUrl ? (
                      <img
                        src={sheetPreviewUrl}
                        alt="Print Sheet Preview"
                        className="max-h-[400px] w-auto max-w-full rounded border border-slate-300 bg-white shadow-sm dark:border-slate-600"
                      />
                    ) : (
                      <div className="h-[340px] w-[240px] animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                    )}
                  </div>
                  <div className="mt-2.5 grid w-full grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={Boolean(exportingAction)}
                      onClick={() => void handleDownloadSheetJpg()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {exportingAction === 'sheet-jpg' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                      {exportingAction === 'sheet-jpg' ? 'Saving...' : 'Sheet JPG'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exportingAction)}
                      onClick={() => void handleDownloadSheetPng()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {exportingAction === 'sheet-png' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                      {exportingAction === 'sheet-png' ? 'Saving...' : 'Sheet PNG'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exportingAction)}
                      onClick={() => void handleDownloadSheetPdf()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {exportingAction === 'sheet-pdf' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <FileDown className="h-3 w-3" />
                      )}
                      {exportingAction === 'sheet-pdf' ? 'Creating PDF...' : 'Sheet PDF'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Compact Keyboard Shortcut Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                    <Keyboard className="h-3.5 w-3.5" />
                    Shortcuts:
                  </span>
                  <span><kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] shadow-2xs dark:bg-slate-900">+</kbd>/<kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] shadow-2xs dark:bg-slate-900">-</kbd> Zoom</span>
                  <span><kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] shadow-2xs dark:bg-slate-900">0</kbd> Reset</span>
                  <span><kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] shadow-2xs dark:bg-slate-900">R</kbd> Rotate</span>
                  <span><kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] shadow-2xs dark:bg-slate-900">F</kbd> Flip</span>
                  <span><kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] shadow-2xs dark:bg-slate-900">Arrows</kbd> Pan</span>
                  <span><kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] shadow-2xs dark:bg-slate-900">C</kbd> Compare</span>
                </div>
                <button
                  type="button"
                  onClick={handleRestoreToOriginalUpload}
                  className="text-[11px] font-medium text-[#0F4C81] hover:underline dark:text-[#F4B400] cursor-pointer"
                >
                  Revert to Raw Upload
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Studio Controls Panel (5 cols) */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {/* Control Tabs (6 cleanly wrapped studio tabs) */}
          <div className="grid grid-cols-3 sm:grid-cols-6 border-b border-slate-200 p-1.5 gap-1 dark:border-slate-800">
            {(
              [
                { id: 'crop', label: 'Presets', icon: Scissors },
                { id: 'bg', label: 'BG Cut', icon: Layers },
                { id: 'retouch', label: 'Retouch', icon: SlidersHorizontal },
                { id: 'restore', label: 'Restore', icon: History },
                { id: 'suit', label: 'AI Suit', icon: UserCheck },
                { id: 'sheet', label: 'Sheet', icon: Printer },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-lg py-2 px-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F4C81] text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 space-y-4">
            {/* TAB 1: BANGLADESH & VISA STANDARD PRESETS + CROP */}
            {activeTab === 'crop' && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Bangladesh &amp; Global Visa Presets (One-Click)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(CROP_PRESETS) as PassportCropPreset[]).map((key) => {
                      const p = CROP_PRESETS[key];
                      const selected = cropPreset === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setCropPreset(key)}
                          className={`rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81] dark:border-[#F4B400] dark:bg-[#F4B400]/10 dark:text-[#F4B400]'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <div className="text-xs font-semibold truncate">{p.label}</div>
                          <div className="text-[11px] font-mono opacity-80">{p.mmLabel}</div>
                        </button>
                      );
                    })}
                  </div>

                  {activePreset.isTeletalk && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
                      <div>
                        <span className="font-semibold">Teletalk Auto-Compress:</span>{' '}
                        {teletalkInfo
                          ? `300×300px · ${teletalkInfo.sizeKB} KB / 100 KB`
                          : 'Ready (<100 KB JPG)'}
                      </div>
                      {onOpenTeletalkTool && (
                        <button
                          type="button"
                          onClick={onOpenTeletalkTool}
                          className="font-semibold underline hover:opacity-80 cursor-pointer"
                        >
                          300×80 Signature Tool →
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">Zoom</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-white">{Math.round(zoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={2.6}
                      step={0.02}
                      value={zoom}
                      onChange={(e) => setZoom(parseFloat(e.target.value))}
                      className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">Rotate Angle</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-white">{rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={0.5}
                      value={rotation}
                      onChange={(e) => setRotation(parseFloat(e.target.value))}
                      className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFlipH((f) => !f)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer ${
                      flipH
                        ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81] dark:border-[#F4B400] dark:text-[#F4B400]'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                    Flip Horizontal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPanX(0);
                      setPanY(0);
                      setRotation(0);
                      setFlipH(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Crop
                  </button>
                </div>

                {!activePreset.isTeletalk && (
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Black Frame Border
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {([0, 1, 2] as const).map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setBorderPx(b)}
                            className={`rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                              borderPx === b
                                ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                                : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {b === 0 ? 'None' : `${b}px Frame`}
                          </button>
                        ))}
                      </div>
                    </div>
                    {borderPx > 0 && (
                      <div>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-300">White Inner Margin</span>
                          <span className="font-mono tabular-nums">{innerPaddingPx} px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={16}
                          step={1}
                          value={innerPaddingPx}
                          onChange={(e) => setInnerPaddingPx(parseInt(e.target.value, 10))}
                          className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: BACKGROUND REMOVAL & STUDIO COLOR */}
            {activeTab === 'bg' && (
              <div className="space-y-4">
                <button
                  type="button"
                  disabled={!hasImage || isRemovingBg || Boolean(aiBusyLabel)}
                  onClick={() => void handleAiBgRemove()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] px-3.5 py-3 text-xs font-semibold text-white shadow-xs hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                >
                  {isRemovingBg ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#F4B400]" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-[#F4B400]" />
                  )}
                  1-Click AI BG Remove (Hair &amp; Edge Halo-Free)
                </button>

                <button
                  type="button"
                  disabled={!hasImage || isRemovingBg || Boolean(aiBusyLabel)}
                  onClick={handleAiStudioBg}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#F4B400]/60 bg-[#F4B400]/15 py-2.5 text-xs font-semibold text-amber-900 hover:bg-[#F4B400]/25 disabled:opacity-50 dark:text-amber-300 cursor-pointer"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  AI Studio Backdrop &amp; Key Lighting (Gemini)
                </button>

                {bgStatusText && (
                  <div className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {bgStatusText}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Studio Background Colors
                    </span>
                    <button
                      type="button"
                      onClick={handleResetMask}
                      disabled={!hasImage}
                      className="text-xs text-slate-500 underline hover:text-slate-800 dark:text-slate-400 cursor-pointer"
                    >
                      Reset Mask
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {BG_PRESETS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        disabled={!hasImage || isRemovingBg || Boolean(aiBusyLabel)}
                        onClick={() => {
                          if (!bgRemoved && hasImage) {
                            void handleAiBgRemove(c.hex);
                          } else {
                            setBgColor(c.hex);
                          }
                        }}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer disabled:opacity-50 ${
                          bgColor === c.hex && bgRemoved
                            ? 'border-[#0F4C81] ring-1 ring-[#0F4C81] dark:border-[#F4B400] dark:ring-[#F4B400]'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded border border-slate-300"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="truncate text-slate-700 dark:text-slate-200">{c.name}</span>
                      </button>
                    ))}
                    <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => {
                          const nextHex = e.target.value;
                          if (!bgRemoved && hasImage) {
                            void handleAiBgRemove(nextHex);
                          } else {
                            setBgColor(nextHex);
                          }
                        }}
                        className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span>Custom</span>
                    </label>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-2.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Offline Fallback Cutout
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!hasImage || isRemovingBg || Boolean(aiBusyLabel)}
                      onClick={handleInstantBgRemove}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      Smart Edge
                    </button>
                    <button
                      type="button"
                      disabled={!hasImage || isRemovingBg || Boolean(aiBusyLabel)}
                      onClick={handleNeuralBgRemove}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Neural Local
                    </button>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">Smart Edge Tolerance</span>
                      <span className="font-mono tabular-nums">{bgTolerance}</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={80}
                      value={bgTolerance}
                      onChange={(e) => setBgTolerance(parseInt(e.target.value, 10))}
                      className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Manual Erase / Restore Brush
                    </span>
                    <span className="font-mono text-xs text-slate-500">{brushSize}px</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCompareMode(false);
                        setPointerMode('brush-erase');
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                        pointerMode === 'brush-erase'
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Erase Brush
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompareMode(false);
                        setPointerMode('brush-restore');
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                        pointerMode === 'brush-restore'
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Paintbrush className="h-3.5 w-3.5" />
                      Restore Brush
                    </button>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={70}
                    value={brushSize}
                    onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
                    className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                  />
                </div>
              </div>
            )}

            {/* TAB 3: FACE RETOUCH & ENHANCEMENT */}
            {activeTab === 'retouch' && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!hasImage || isRetouchingAi || Boolean(aiBusyLabel)}
                    onClick={() => void handleAutoRetouch()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                  >
                    {isRetouchingAi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F4B400]" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#F4B400]" />
                    )}
                    1-Click Free AI Retouch &amp; Straighten
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                {(
                  [
                    { key: 'smoothing', label: 'Face Skin Smooth / Blemish Soften', min: 0, max: 100 },
                    { key: 'shadowLift', label: 'Face Studio Glow / Shadow Lift', min: 0, max: 50 },
                    { key: 'sharpness', label: 'Eye & Hair Clarity', min: 0, max: 100 },
                    { key: 'exposure', label: 'Studio Exposure', min: -40, max: 40 },
                    { key: 'brightness', label: 'Brightness', min: -40, max: 40 },
                    { key: 'contrast', label: 'Contrast', min: -40, max: 40 },
                    { key: 'saturation', label: 'Saturation', min: -40, max: 40 },
                    { key: 'warmth', label: 'Warmth (Temperature)', min: -40, max: 40 },
                  ] as const
                ).map((item) => (
                  <div key={item.key}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                        {adjustments[item.key] ?? 0}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={item.min}
                      max={item.max}
                      value={adjustments[item.key] ?? 0}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          [item.key]: parseInt(e.target.value, 10),
                        }))
                      }
                      className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* TAB 4: OLD & DAMAGED PHOTO RESTORATION (RESTORE & COLORIZE) */}
            {activeTab === 'restore' && (
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Restore &amp; Colorize Old Photos
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    Removes scratches, fold creases, dust stains, and blur using Gemini Image AI while strictly preserving natural facial identity.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={!hasImage || Boolean(aiBusyLabel)}
                    onClick={() => handleAiPhotoRestore('restore')}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                  >
                    <History className="h-4 w-4 text-[#F4B400]" />
                    Restore Scratches, Creases &amp; Blur
                  </button>

                  <button
                    type="button"
                    disabled={!hasImage || Boolean(aiBusyLabel)}
                    onClick={() => handleAiPhotoRestore('restore_colorize')}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#F4B400] bg-[#F4B400]/20 py-2.5 text-xs font-semibold text-amber-950 hover:bg-[#F4B400]/30 disabled:opacity-50 dark:text-[#F4B400] cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    Restore &amp; Natural Colorize (B&amp;W / Sepia)
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={!hasImage}
                    onClick={() => setCompareMode((m) => !m)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer disabled:opacity-50 ${
                      compareMode
                        ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81] dark:border-[#F4B400] dark:text-[#F4B400]'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <SplitSquareHorizontal className="h-3.5 w-3.5" />
                    {compareMode ? 'Hide Compare Slider' : 'Before / After Slider'}
                  </button>
                  <button
                    type="button"
                    disabled={!hasImage}
                    onClick={handleRestoreToOriginalUpload}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo Restore
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: AI FORMAL DRESS + DRAGGABLE SUIT OVERLAY */}
            {activeTab === 'suit' && (
              <div className="space-y-4">
                {/* Gemini AI Formal Dress Changer */}
                <div className="space-y-2.5 rounded-lg border border-[#0F4C81]/20 bg-[#0F4C81]/5 p-3 dark:border-[#F4B400]/30 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      AI Formal Suit / Blazer (Gemini)
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Face &amp; skin preserved
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AI_DRESS_PRESETS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAiDressStyle(opt.id)}
                        className={`rounded-md border p-2 text-left transition-colors cursor-pointer ${
                          aiDressStyle === opt.id
                            ? 'border-[#0F4C81] bg-white text-[#0F4C81] dark:border-[#F4B400] dark:bg-slate-900 dark:text-[#F4B400]'
                            : 'border-slate-200 bg-white/70 text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-[11px] font-semibold">{opt.label}</div>
                        <div className="text-[10px] opacity-75">{opt.subtitle}</div>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!hasImage || Boolean(aiBusyLabel)}
                    onClick={() => handleAiDressChange(false)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[#F4B400]" />
                    Apply Selected Formal Attire
                  </button>

                  <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Or Custom Attire Prompt:
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={customDressPrompt}
                        onChange={(e) => setCustomDressPrompt(e.target.value)}
                        placeholder="e.g. Charcoal blazer with burgundy silk tie"
                        className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={!hasImage || !customDressPrompt.trim() || Boolean(aiBusyLabel)}
                        onClick={() => handleAiDressChange(true)}
                        className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 dark:bg-[#F4B400] dark:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>

                {/* Instant Offline Draggable Overlay */}
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Quick Offline Suit Overlays (Draggable)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SUIT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSuit((s) => ({ ...s, id: opt.id }));
                          if (opt.id !== 'none') {
                            setCompareMode(false);
                            setPointerMode('move-suit');
                          }
                        }}
                        className={`rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                          suit.id === opt.id
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81] dark:border-[#F4B400] dark:bg-[#F4B400]/10 dark:text-[#F4B400]'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[11px] opacity-75">{opt.subtitle}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {suit.id !== 'none' && (
                  <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span>Suit Scale</span>
                        <span className="font-mono tabular-nums">{Math.round(suit.scale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={1.7}
                        step={0.02}
                        value={suit.scale}
                        onChange={(e) => setSuit((s) => ({ ...s, scale: parseFloat(e.target.value) }))}
                        className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span>Vertical Position (Y)</span>
                        <span className="font-mono tabular-nums">{suit.y} px</span>
                      </div>
                      <input
                        type="range"
                        min={-20}
                        max={260}
                        step={2}
                        value={suit.y}
                        onChange={(e) => setSuit((s) => ({ ...s, y: parseInt(e.target.value, 10) }))}
                        className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span>Horizontal Position (X)</span>
                        <span className="font-mono tabular-nums">{suit.x} px</span>
                      </div>
                      <input
                        type="range"
                        min={-120}
                        max={120}
                        step={2}
                        value={suit.x}
                        onChange={(e) => setSuit((s) => ({ ...s, x: parseInt(e.target.value, 10) }))}
                        className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: A4 & 4R MULTI-COPY PRINT SHEET GENERATOR */}
            {activeTab === 'sheet' && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Paper Size (300 DPI)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'A4', label: 'A4 Sheet', sub: '210 × 297 mm' },
                        { id: '4R', label: '4R Photo', sub: '4 × 6 in (101.6×152.4mm)' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPaperType(p.id)}
                        className={`rounded-lg border p-2.5 text-left cursor-pointer ${
                          paperType === p.id
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81] dark:border-[#F4B400] dark:bg-[#F4B400]/10 dark:text-[#F4B400]'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold">{p.label}</div>
                        <div className="text-[11px] font-mono opacity-80">{p.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Copy Count &amp; Studio Packages
                  </label>
                  <div className="grid grid-cols-5 gap-1.5 mb-2">
                    {(
                      [
                        { id: '4p', label: '4' },
                        { id: '6p', label: '6' },
                        { id: '8p', label: '8' },
                        { id: '12p', label: '12' },
                        { id: '16p', label: '16' },
                      ] as const
                    ).map((cnt) => (
                      <button
                        key={cnt.id}
                        type="button"
                        onClick={() => handleSelectPackage(cnt.id)}
                        className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                          packagePreset === cnt.id
                            ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        {cnt.label}x
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: '6p4s', label: '6P + 4 Stamp' },
                        { id: '8p8s', label: '8P + 8 Stamp' },
                        { id: 'custom', label: 'Custom' },
                      ] as const
                    ).map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => handleSelectPackage(pkg.id)}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-medium text-center cursor-pointer whitespace-nowrap ${
                          packagePreset === pkg.id
                            ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        {pkg.label}
                      </button>
                    ))}
                  </div>
                </div>

                {packagePreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                        Main Photo Copies
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={customPassportCount}
                        onChange={(e) => setCustomPassportCount(Math.max(0, parseInt(e.target.value || '0', 10)))}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono dark:border-slate-600 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                        Stamp Copies (20×25mm)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={customStampCount}
                        onChange={(e) => setCustomStampCount(Math.max(0, parseInt(e.target.value || '0', 10)))}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono dark:border-slate-600 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">Photo Spacing</span>
                      <span className="font-mono tabular-nums">{sheetGapMm} mm</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={0.5}
                      value={sheetGapMm}
                      onChange={(e) => setSheetGapMm(parseFloat(e.target.value))}
                      className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">Sheet Margins</span>
                      <span className="font-mono tabular-nums">{sheetMarginMm} mm</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={18}
                      step={1}
                      value={sheetMarginMm}
                      onChange={(e) => setSheetMarginMm(parseInt(e.target.value, 10))}
                      className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer">
                  <span>Include Thin Cutting Crop Marks</span>
                  <input
                    type="checkbox"
                    checked={showCropMarks}
                    onChange={(e) => setShowCropMarks(e.target.checked)}
                    className="h-4 w-4 accent-[#0F4C81]"
                  />
                </label>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!hasImage}
                    onClick={handlePrintSheet}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    Direct Print {paperType} Sheet (300 DPI)
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={!hasImage || Boolean(exportingAction)}
                      onClick={() => void handleDownloadSheetJpg()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {exportingAction === 'sheet-jpg' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {exportingAction === 'sheet-jpg' ? '...' : 'JPG'}
                    </button>
                    <button
                      type="button"
                      disabled={!hasImage || Boolean(exportingAction)}
                      onClick={() => void handleDownloadSheetPng()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {exportingAction === 'sheet-png' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {exportingAction === 'sheet-png' ? '...' : 'PNG'}
                    </button>
                    <button
                      type="button"
                      disabled={!hasImage || Boolean(exportingAction)}
                      onClick={() => void handleDownloadSheetPdf()}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#0F4C81]/40 bg-[#0F4C81]/10 py-2 text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/20 disabled:opacity-50 dark:border-[#F4B400]/50 dark:bg-[#F4B400]/10 dark:text-[#F4B400] cursor-pointer"
                    >
                      {exportingAction === 'sheet-pdf' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileDown className="h-3.5 w-3.5" />
                      )}
                      {exportingAction === 'sheet-pdf' ? '...' : 'PDF'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Webcam Modal */}
      {webcamOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Studio Webcam Capture
              </h3>
              <button
                type="button"
                onClick={closeWebcam}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {webcamError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
                {webcamError}
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="aspect-[4/3] w-full -scale-x-100 object-cover"
                />
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeWebcam}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              {!webcamError && (
                <button
                  type="button"
                  onClick={captureWebcam}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Capture Photo
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
