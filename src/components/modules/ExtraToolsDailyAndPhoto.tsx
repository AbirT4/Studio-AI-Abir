import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Phone,
  Printer,
  RotateCcw,
  ScanBarcode,
  Search,
  Sparkles,
  Trash2,
  Tv,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  CustomerProfile,
  ExtraToolId,
  PrintJobPayload,
} from '../../types/studio';
import { toBanglaDigits } from '../../utils/banglaDates';
import { encodeCode128B } from '../../utils/code128Barcode';
import { geminiExtractImageText } from '../../utils/geminiApiClient';
import { loadImageElement } from '../../utils/imageProcessing';

interface DailyPhotoProps {
  toolId: ExtraToolId;
  customerProfiles: CustomerProfile[];
  onDeleteCustomerProfile: (id: string) => Promise<void>;
  onTriggerPrint: (payload: PrintJobPayload) => void;
}

const TASBIH_PRESETS = [
  { id: 'subhanallah', label: 'সুবহানাল্লাহ (Subhanallah)', target: 33, tradition: 'Islam' },
  { id: 'alhamdulillah', label: 'আলহামদুলিল্লাহ (Alhamdulillah)', target: 33, tradition: 'Islam' },
  { id: 'allahuakbar', label: 'আল্লাহু আকবার (Allahu Akbar)', target: 34, tradition: 'Islam' },
  { id: 'istighfar', label: 'আস্তাগফিরুল্লাহ (Istighfar)', target: 100, tradition: 'Islam' },
  { id: 'hareram', label: 'হরে কৃষ্ণ মহামন্ত্র / জপমালা (১০৮)', target: 108, tradition: 'Sanatan' },
  { id: 'buddha', label: 'নমো তস্স ভগবতো (১০৮)', target: 108, tradition: 'Buddhist' },
  { id: 'prayer', label: 'Peace & Gratitude Prayer (৫০)', target: 50, tradition: 'Universal' },
];

const BD_EMERGENCY_NUMBERS = [
  { number: '999', title: 'জাতীয় জরুরি সেবা (পুলিশ, ফায়ার, অ্যাম্বুলেন্স)', category: 'Emergency', note: '২৪ ঘণ্টা টোল-ফ্রি' },
  { number: '109', title: 'নারী ও শিশু নির্যাতন প্রতিরোধ হেল্পলাইন', category: 'Women & Child', note: 'মহিলা ও শিশু বিষয়ক মন্ত্রণালয়' },
  { number: '333', title: 'জাতীয় তথ্য ও নাগরিক সেবা (বাল্যবিবাহ/অভিযোগ)', category: 'Govt Info', note: 'সরকারি তথ্য ও সাহায্য' },
  { number: '16263', title: 'স্বাস্থ্য বাতায়ন (২৪ ঘণ্টা চিকিৎসক পরামর্শ)', category: 'Health', note: 'স্বাস্থ্য অধিদপ্তর' },
  { number: '16163', title: 'ফায়ার সার্ভিস ও সিভিল ডিফেন্স কন্ট্রোল রুম', category: 'Fire', note: 'জরুরি অগ্নিনির্বাপণ' },
  { number: '106', title: 'দুর্নীতি দমন কমিশন (দুদক হটলাইন)', category: 'Anti-Corruption', note: 'টোল-ফ্রি অভিযোগ' },
  { number: '105', title: 'জাতীয় পরিচয়পত্র (NID) তথ্য ও সেবা হটলাইন', category: 'NID', note: 'নির্বাচন কমিশন' },
  { number: '16122', title: 'ভূমি সেবা ও খতিয়ান হটলাইন', category: 'Land', note: 'ভূমি মন্ত্রণালয়' },
  { number: '1090', title: 'দুর্যোগের আগাম সতর্কবার্তা ও আবহাওয়া', category: 'Weather', note: 'দুর্যোগ ব্যবস্থাপনা' },
  { number: '16430', title: 'সরকারি আইনি সহায়তা (লিগ্যাল এইড)', category: 'Legal', note: 'বিনামূল্যে আইনি পরামর্শ' },
  { number: '16256', title: 'ইউনিয়ন পরিষদ ও নাগরিক তথ্য সেবা', category: 'Local Govt', note: 'পল্লী তথ্য সেবা' },
  { number: '1098', title: 'চাইল্ড হেল্পলাইন (শিশু সুরক্ষা)', category: 'Women & Child', note: 'সমাজসেবা অধিদপ্তর' },
];

const MASTER_PROMPTS = [
  {
    category: 'Passport & Retouch',
    title: 'Formal Passport Dress & Lighting',
    prompt:
      'Transform portrait into a crisp formal studio passport photo wearing a tailored navy suit, white shirt and tie, keeping facial identity 100% intact with soft balanced studio lighting and solid studio blue (#0052cc) background.',
  },
  {
    category: 'Old Photo Restore',
    title: 'Scratch Removal & Natural Colorization',
    prompt:
      'Restore damaged vintage portrait by removing scratches, dust, creases, and blur. Sharpen eyes and fabric cleanly, apply realistic natural skin tones while strictly preserving original facial likeness.',
  },
  {
    category: 'NID & Docs',
    title: 'Clear White Paper Scan Prompt',
    prompt:
      'Clean document scan: remove shadows, lamination glare, and uneven paper yellowing while preserving crisp ink legibility for all Bangla and English text, signatures, barcodes, and seals.',
  },
  {
    category: 'ChatGPT Office Drafting',
    title: 'Formal Bangla Office Application',
    prompt:
      'একজন অভিজ্ঞ বাংলা অফিস ড্রাফটিং সহকারীর মতো করে নিম্নোক্ত বিষয়ে সুন্দর, মার্জিত ও প্রমিত বাংলায় একটি আনুষ্ঠানিক আবেদনপত্র লিখে দাও (তারিখ, বরাবর, বিষয়, মূল বক্তব্য ও বিনীত নিবেদকসহ): [বিষয় লিখুন]',
  },
  {
    category: 'ChatGPT CV & Job',
    title: 'Bangladeshi Bank / Govt Job Career Objective',
    prompt:
      'Write a concise, formal 3-sentence Career Objective for a Bangladeshi graduate applying for a Bank / Govt Administrative Officer post, highlighting integrity, computer literacy (MS Office, Bangla/English typing), and analytical problem-solving.',
  },
  {
    category: 'Business Poster',
    title: 'Digital Studio Facebook Ad Caption (BN)',
    prompt:
      'আমাদের কম্পিউটার ও ফটো স্টুডিওর জন্য আকর্ষণীয় একটি ফেসবুক পোস্ট ক্যাপশন লিখে দাও যেখানে ৫ মিনিটে পাসপোর্ট ছবি, স্মার্ট এনআইডি লেমিনেটিং, সরকারি চাকরির আবেদন এবং কালার প্রিন্ট সার্ভিসের কথা উল্লেখ থাকবে।',
  },
];

const LIVE_TV_CHANNELS = [
  { name: 'BTV (বাংলাদেশ টেলিভিশন)', category: 'National', url: 'https://www.btv.gov.bd/' },
  { name: 'Somoy TV Live (সময় টিভি)', category: 'News 24/7', url: 'https://www.somoynews.tv/live' },
  { name: 'Jamuna TV Live (যমুনা টিভি)', category: 'News 24/7', url: 'https://jamuna.tv/' },
  { name: 'Ekattor TV (একাত্তর টিভি)', category: 'News', url: 'https://ekattor.tv/' },
  { name: 'Channel 24 Live', category: 'News & Sports', url: 'https://www.channel24bd.tv/' },
  { name: 'Independent TV', category: 'News', url: 'https://www.independent24.com/' },
  { name: 'News24 BD', category: 'News', url: 'https://www.news24bd.tv/' },
  { name: 'DBC News Live', category: 'News', url: 'https://dbcnews.tv/' },
];

export const ExtraToolsDailyAndPhoto: React.FC<DailyPhotoProps> = ({
  toolId,
  customerProfiles,
  onDeleteCustomerProfile,
  onTriggerPrint,
}) => {
  // ---------------- 1. TASBIH & JOPMALA ----------------
  const [tasbihPresetId, setTasbihPresetId] = useState('subhanallah');
  const [tasbihCount, setTasbihCount] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('abirstudio_tasbih_count') || 0);
    } catch {
      return 0;
    }
  });
  const [tasbihTotal, setTasbihTotal] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('abirstudio_tasbih_total') || 0);
    } catch {
      return 0;
    }
  });
  const [tasbihTarget, setTasbihTarget] = useState(33);
  const currentPreset = TASBIH_PRESETS.find((p) => p.id === tasbihPresetId) || TASBIH_PRESETS[0];

  useEffect(() => {
    try {
      localStorage.setItem('abirstudio_tasbih_count', String(tasbihCount));
      localStorage.setItem('abirstudio_tasbih_total', String(tasbihTotal));
    } catch {
      // ignore
    }
  }, [tasbihCount, tasbihTotal]);

  // ---------------- 2. VOICE WRITER ----------------
  const [voiceLang, setVoiceLang] = useState<'bn-BD' | 'en-US'>('bn-BD');
  const [voiceText, setVoiceText] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceCopied, setVoiceCopied] = useState(false);
  const recognitionRef = useRef<any>(null);

  const toggleVoiceRecognition = () => {
    setVoiceError('');
    if (voiceListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setVoiceListening(false);
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError(
        'আপনার ব্রাউজারে লাইভ ভয়েস টাইপিং সাপোর্ট করছে না। Chrome / Edge ব্যবহার করুন অথবা AI Studio -> Voice ট্যাবে অডিও ট্রান্সক্রাইব ব্যবহার করুন।'
      );
      return;
    }
    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      let chunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        if (ev.results[i].isFinal) {
          chunk += ev.results[i][0].transcript + ' ';
        }
      }
      if (chunk.trim()) {
        setVoiceText((prev) => (prev ? `${prev.trimEnd()} ${chunk.trim()}` : chunk.trim()));
      }
    };
    rec.onerror = (ev: any) => {
      setVoiceError(`ভয়েস রেকগনিশন বন্ধ হয়েছে: ${ev?.error || 'microphone permission'}`);
      setVoiceListening(false);
    };
    rec.onend = () => setVoiceListening(false);
    recognitionRef.current = rec;
    rec.start();
    setVoiceListening(true);
  };

  // ---------------- 3. EMERGENCY DIRECTORY & PROMPT HUB ----------------
  const [emergSearch, setEmergSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const copyText = async (txt: string, key: string) => {
    await navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  // ---------------- 4. VOTER SLIP DESIGNER (CANDIDATE PRINT CARD) ----------------
  const [slipCandidate, setSlipCandidate] = useState('মোঃ আবির হোসেন (কাউন্সিলর / মেম্বার পদপ্রার্থী)');
  const [slipArea, setSlipArea] = useState('ওয়ার্ড নং ০৪, ভালুকা পৌরসভা');
  const [slipSymbol, setSlipSymbol] = useState('প্রতীক: তালা / আনারস · সিরিয়াল নং ০৩');
  const [slipCenter, setSlipCenter] = useState('ভালুকা সরকারি প্রাথমিক বিদ্যালয় কেন্দ্র');
  const [slipRows, setSlipRows] = useState([
    { id: '1', voterName: 'মোঃ রফিকুল ইসলাম', voterNo: '612045891201', serial: '০১৪২', holding: 'হোল্ডিং নং- ৪৫' },
    { id: '2', voterName: 'মোছাঃ আনোয়ারা বেগম', voterNo: '612045891202', serial: '০১৪৩', holding: 'হোল্ডিং নং- ৪৫' },
    { id: '3', voterName: 'মোঃ করিম উদ্দিন', voterNo: '612045891288', serial: '০২১৫', holding: 'হোল্ডিং নং- ৭২' },
    { id: '4', voterName: 'তানজিনা আক্তার', voterNo: '612045891311', serial: '০২৮৯', holding: 'হোল্ডিং নং- ১৮' },
  ]);
  const [slipSheetUrl, setSlipSheetUrl] = useState<string | null>(null);

  useEffect(() => {
    if (toolId !== 'voterslip') return;
    const canvas = document.createElement('canvas');
    canvas.width = 1240;
    canvas.height = 1754;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cols = 2;
    const rowsPerPage = 2;
    const margin = 44;
    const gap = 30;
    const cardW = (canvas.width - margin * 2 - gap) / cols;
    const cardH = 380;

    slipRows.slice(0, 6).forEach((row, i) => {
      const col = i % cols;
      const r = Math.floor(i / cols);
      const x = margin + col * (cardW + gap);
      const y = margin + r * (cardH + gap);
      ctx.strokeStyle = '#0F4C81';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = '#0F4C81';
      ctx.fillRect(x, y, cardW, 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(slipCandidate.slice(0, 42), x + 18, y + 32);
      ctx.fillStyle = '#F4B400';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(slipSymbol, x + 18, y + 56);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`ভোটারের নাম: ${row.voterName}`, x + 18, y + 115);
      ctx.font = '18px monospace';
      ctx.fillText(`ভোটার নং: ${row.voterNo}`, x + 18, y + 155);
      ctx.font = '18px sans-serif';
      ctx.fillText(`ক্রমিক নং: ${row.serial}   |   ${row.holding}`, x + 18, y + 195);
      ctx.fillText(`ভোট কেন্দ্র: ${slipCenter}`, x + 18, y + 235);
      ctx.fillStyle = '#475569';
      ctx.font = '15px sans-serif';
      ctx.fillText(`এলাকা: ${slipArea}`, x + 18, y + 275);
      ctx.fillStyle = '#0F4C81';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('ভোট প্রদানের সময় ভোটার স্লিপ ও NID কার্ড সাথে রাখুন।', x + 18, y + 345);
    });
    setSlipSheetUrl(canvas.toDataURL('image/png'));
  }, [toolId, slipCandidate, slipArea, slipSymbol, slipCenter, slipRows]);

  // ---------------- 5. STUDIO PHOTO & CUSTOMER VAULT ----------------
  const [vaultSearch, setVaultSearch] = useState('');

  // ---------------- 6. PHOTO NAME & DATE ADDER ----------------
  const [pndSource, setPndSource] = useState<string | null>(null);
  const [pndName, setPndName] = useState('MD. ABIR HOSSAIN');
  const [pndDate, setPndDate] = useState(() => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  });
  const [pndFontSize, setPndFontSize] = useState(26);
  const [pndBgColor, setPndBgColor] = useState('#ffffff');
  const [pndTextColor, setPndTextColor] = useState('#0f172a');
  const [pndOutput, setPndOutput] = useState<string | null>(null);
  const pndInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (toolId !== 'photonamedate' || !pndSource) return;
    let active = true;
    loadImageElement(pndSource)
      .then((img) => {
        if (!active) return;
        // Target 40x50mm @ 300 DPI = 472 x 591 px
        const w = 472;
        const h = 591;
        const stripH = 82;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = pndBgColor;
        ctx.fillRect(0, 0, w, h);

        const photoAreaH = h - stripH;
        const scale = Math.max(w / img.naturalWidth, photoAreaH / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, photoAreaH);
        ctx.clip();
        ctx.drawImage(img, (w - dw) / 2, (photoAreaH - dh) / 2, dw, dh);
        ctx.restore();

        ctx.fillStyle = pndBgColor;
        ctx.fillRect(0, photoAreaH, w, stripH);
        ctx.strokeStyle = pndTextColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, photoAreaH);
        ctx.lineTo(w, photoAreaH);
        ctx.stroke();

        ctx.fillStyle = pndTextColor;
        ctx.textAlign = 'center';
        ctx.font = `bold ${pndFontSize}px sans-serif`;
        ctx.fillText(pndName.toUpperCase(), w / 2, photoAreaH + 34, w - 20);
        ctx.font = `600 ${Math.max(16, pndFontSize - 4)}px monospace`;
        ctx.fillText(pndDate, w / 2, photoAreaH + 66, w - 20);
        setPndOutput(canvas.toDataURL('image/jpeg', 0.96));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [toolId, pndSource, pndName, pndDate, pndFontSize, pndBgColor, pndTextColor]);

  // ---------------- 7. DIGITAL SIGNATURE PAD & BANGLA SIGN MAKER ----------------
  const [signMode, setSignMode] = useState<'draw' | 'type'>('draw');
  const [penColor, setPenColor] = useState('#0f172a');
  const [penSize, setPenSize] = useState(3);
  const [typedSignName, setTypedSignName] = useState('আবির হোসেন / Abir Hossain');
  const signCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const clearSignPad = () => {
    const c = signCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
  };

  useEffect(() => {
    if (toolId !== 'signpad' || signMode !== 'type') return;
    const c = signCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = penColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = "italic 600 44px 'Georgia', 'Noto Sans Bengali', serif";
    ctx.fillText(typedSignName || 'Signature', c.width / 2, c.height / 2, c.width - 40);
  }, [toolId, signMode, typedSignName, penColor]);

  const exportSignature = (bg: 'transparent' | 'white') => {
    const c = signCanvasRef.current;
    if (!c) return;
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    if (bg === 'white') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.drawImage(c, 0, 0);
    const a = document.createElement('a');
    a.href = bg === 'white' ? out.toDataURL('image/jpeg', 0.95) : out.toDataURL('image/png');
    a.download = bg === 'white' ? 'signature-white.jpg' : 'signature-transparent.png';
    a.click();
  };

  // ---------------- 8. JOINT PASSPORT PHOTO MAKER ----------------
  const [jointLeftUrl, setJointLeftUrl] = useState<string | null>(null);
  const [jointRightUrl, setJointRightUrl] = useState<string | null>(null);
  const [jointBg, setJointBg] = useState('#1d70b8');
  const [jointOutUrl, setJointOutUrl] = useState<string | null>(null);
  const jointLRef = useRef<HTMLInputElement | null>(null);
  const jointRRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (toolId !== 'jointphoto' || (!jointLeftUrl && !jointRightUrl)) return;
    let active = true;
    Promise.all([
      jointLeftUrl ? loadImageElement(jointLeftUrl) : Promise.resolve(null),
      jointRightUrl ? loadImageElement(jointRightUrl) : Promise.resolve(null),
    ])
      .then(([imgL, imgR]) => {
        if (!active) return;
        // 50mm x 40mm @ 300 DPI -> 591 x 472 px (landscape joint photo)
        const w = 591;
        const h = 472;
        const halfW = w / 2;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = jointBg;
        ctx.fillRect(0, 0, w, h);

        const drawSlot = (img: HTMLImageElement | null, sx: number) => {
          if (!img) return;
          const sc = Math.max(halfW / img.naturalWidth, h / img.naturalHeight);
          const dw = img.naturalWidth * sc;
          const dh = img.naturalHeight * sc;
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx, 0, halfW, h);
          ctx.clip();
          ctx.drawImage(img, sx + (halfW - dw) / 2, (h - dh) / 2, dw, dh);
          ctx.restore();
        };
        drawSlot(imgL, 0);
        drawSlot(imgR, halfW);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, w - 4, h - 4);
        setJointOutUrl(c.toDataURL('image/jpeg', 0.96));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [toolId, jointLeftUrl, jointRightUrl, jointBg]);

  // ---------------- 9. IMAGE CONVERTER (JPG/PNG/WEBP/HEIC-READY) ----------------
  const [convFiles, setConvFiles] = useState<Array<{ id: string; name: string; src: string; w: number; h: number }>>([]);
  const [convFormat, setConvFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [convQuality, setConvQuality] = useState(0.92);
  const convInputRef = useRef<HTMLInputElement | null>(null);

  const convertAndDownloadImage = async (item: { name: string; src: string; w: number; h: number }) => {
    const img = await loadImageElement(item.src);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (convFormat === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0);
    const ext = convFormat === 'image/png' ? 'png' : convFormat === 'image/webp' ? 'webp' : 'jpg';
    const a = document.createElement('a');
    a.href = c.toDataURL(convFormat, convQuality);
    a.download = `${item.name.replace(/\.[^.]+$/, '')}.${ext}`;
    a.click();
  };

  // ---------------- 10. IMAGE TO TEXT (OCR) ----------------
  const [ocrSrc, setOcrSrc] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrErr, setOcrErr] = useState('');
  const ocrInputRef = useRef<HTMLInputElement | null>(null);

  // ---------------- 11. BARCODE GENERATOR & QR/BARCODE SCANNER ----------------
  const [barCodeVal, setBarCodeVal] = useState('ABIR-2026-001');
  const [barTitle, setBarTitle] = useState('ABIR STUDIO AI');
  const [barPrice, setBarPrice] = useState('TK 120');
  const [barShowText, setBarShowText] = useState(true);
  const encodedBarcode = useMemo(() => encodeCode128B(barCodeVal), [barCodeVal]);

  const [scanDecoded, setScanDecoded] = useState<string>('');
  const [scanError, setScanError] = useState<string>('');
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const handleScanUploadedCode = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    setScanError('');
    setScanDecoded('');
    const reader = new FileReader();
    reader.onload = async () => {
      const url = String(reader.result || '');
      const img = await loadImageElement(url);
      const Detector = (window as any).BarcodeDetector;
      if (!Detector) {
        setScanError(
          'এই ব্রাউজারে নেটিভ BarcodeDetector API সক্রিয় নেই। স্ক্যান করার জন্য Chrome/Edge (Android বা Desktop) ব্যবহার করুন।'
        );
        return;
      }
      try {
        const detector = new Detector();
        const found = await detector.detect(img);
        if (found && found.length > 0) {
          setScanDecoded(found.map((f: any) => `[${f.format}] ${f.rawValue}`).join('\n'));
        } else {
          setScanError('ছবিতে কোনো স্পষ্ট QR বা Barcode পাওয়া যায়নি। আরও স্পষ্ট ছবি আপলোড করুন।');
        }
      } catch {
        setScanError('QR / Barcode ডিকোড করা যায়নি।');
      }
    };
    reader.readAsDataURL(files[0]);
  };

  // ==================== RENDER SWITCH ====================
  if (toolId === 'tasbih') {
    const pct = Math.min(100, Math.round((tasbihCount / Math.max(1, tasbihTarget)) * 100));
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ডিজিটাল তাসবিহ ও জপমালা কাউন্টার
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              সব ধর্মের প্রার্থনা ও জপ গণনার জন্য অফলাইন ডিজিটাল কাউন্টার
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
            সর্বমোট: {toBanglaDigits(tasbihTotal)}
          </span>
        </div>

        <select
          value={tasbihPresetId}
          onChange={(e) => {
            const p = TASBIH_PRESETS.find((x) => x.id === e.target.value);
            setTasbihPresetId(e.target.value);
            if (p) setTasbihTarget(p.target);
          }}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
        >
          {TASBIH_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} · {p.tradition}
            </option>
          ))}
        </select>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-700 dark:bg-slate-950">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {currentPreset.label}
          </div>
          <div className="mt-2 font-mono text-6xl font-extrabold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
            {toBanglaDigits(tasbihCount)}
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            লক্ষ্য: {toBanglaDigits(tasbihCount)} / {toBanglaDigits(tasbihTarget)} ({toBanglaDigits(pct)}%)
          </div>

          <button
            type="button"
            onClick={() => {
              setTasbihCount((c) => (c + 1 >= tasbihTarget ? 0 : c + 1));
              setTasbihTotal((t) => t + 1);
            }}
            className="mt-5 inline-flex h-28 w-28 items-center justify-center rounded-full bg-[#0F4C81] text-base font-bold text-white shadow-lg active:scale-95 hover:bg-[#0c3d68] cursor-pointer"
          >
            গণনা (+১)
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-600 dark:text-slate-300">টার্গেট:</label>
            <input
              type="number"
              min={1}
              max={10000}
              value={tasbihTarget}
              onChange={(e) => setTasbihTarget(Math.max(1, parseInt(e.target.value, 10) || 33))}
              className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTasbihCount((c) => Math.max(0, c - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
              -1
            </button>
            <button
              type="button"
              onClick={() => setTasbihCount(0)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 dark:border-red-900/50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Cycle
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'voicewriter') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              স্মার্ট ভয়েস রাইটার (মুখের কথায় বাংলা ও ইংরেজি টাইপিং)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              মাইক্রোফোনে বলুন, অটোমেটিক লেখা টাইপ হবে — দ্রুত চিঠি বা নোট লেখার জন্য
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as 'bn-BD' | 'en-US')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="bn-BD">বাংলা (Bangladesh)</option>
              <option value="en-US">English (US)</option>
            </select>
            <button
              type="button"
              onClick={toggleVoiceRecognition}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer ${
                voiceListening ? 'bg-red-600 hover:bg-red-700' : 'bg-[#0F4C81] hover:bg-[#0c3d68]'
              }`}
            >
              {voiceListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-[#F4B400]" />}
              {voiceListening ? 'Stop Listening' : 'Start Voice Typing'}
            </button>
          </div>
        </div>

        {voiceError && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            {voiceError}
          </div>
        )}

        <textarea
          rows={10}
          value={voiceText}
          onChange={(e) => setVoiceText(e.target.value)}
          placeholder="Start Voice Typing বাটনে ক্লিক করে কথা বলুন অথবা এখানে এডিট করুন..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed dark:border-slate-700 dark:bg-slate-800"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {['। ', ', ', '?\n', '\n'].map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setVoiceText((prev) => prev + p)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
              >
                {p === '\n' ? 'New Line' : `Add "${p.trim()}"`}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(voiceText).catch(() => {});
                setVoiceCopied(true);
                setTimeout(() => setVoiceCopied(false), 1500);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {voiceCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {voiceCopied ? 'Copied!' : 'Copy Text'}
            </button>
            <button
              type="button"
              onClick={() => setVoiceText('')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-red-600 dark:border-slate-700 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'emergency') {
    const q = emergSearch.trim().toLowerCase();
    const list = BD_EMERGENCY_NUMBERS.filter(
      (n) =>
        !q ||
        n.number.includes(q) ||
        n.title.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              বাংলাদেশ ইমার্জেন্সি ও সরকারি হেল্পলাইন ডিরেক্টরি
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              জরুরি পুলিশ, ফায়ার সার্ভিস, অ্যাম্বুলেন্স, স্বাস্থ্য ও নাগরিক সেবা নাম্বার
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={emergSearch}
              onChange={(e) => setEmergSearch(e.target.value)}
              placeholder="নাম্বার বা সেবা খুঁজুন..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((item) => (
            <div
              key={item.number}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-extrabold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
                    {item.number}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">{item.category}</span>
                </div>
                <div className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  {item.title}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {item.note}
                </div>
              </div>
              <div className="mt-3 flex gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <a
                  href={`tel:${item.number}`}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call {item.number}
                </a>
                <button
                  type="button"
                  onClick={() => void copyText(item.number, item.number)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700 cursor-pointer"
                >
                  {copiedKey === item.number ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (toolId === 'prompthub') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
            চ্যাটজিপিটি মাস্টার শর্টকোড &amp; AI স্টুডিও প্রম্পট হাব
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            ফটো এডিটিং, পাসপোর্ট ড্রেস, পুরনো ছবি রিস্টোর এবং অফিস ড্রাফটিং-এর রেডিমেড শর্টকোড কপি করুন
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {MASTER_PROMPTS.map((p, idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="text-[11px] font-semibold text-[#0F4C81] dark:text-[#F4B400]">
                  {p.category}
                </div>
                <h4 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                  {p.title}
                </h4>
                <p className="mt-1.5 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {p.prompt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText(p.prompt, `p-${idx}`)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                {copiedKey === `p-${idx}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === `p-${idx}` ? 'Prompt Copied!' : 'Copy Master Shortcode'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (toolId === 'livetv') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Tv className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
            ফ্রি লাইভ টিভি ও নিউজ পোর্টাল ডিরেক্টরি (অফিশিয়াল চ্যানেল)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            সরাসরি বাংলাদেশের জনপ্রিয় সংবাদ ও জাতীয় টেলিভিশন চ্যানেলগুলোর লাইভ ওয়েব পোর্টাল খুলুন
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LIVE_TV_CHANNELS.map((ch) => (
            <a
              key={ch.name}
              href={ch.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 hover:border-[#0F4C81] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#F4B400]"
            >
              <div>
                <div className="text-[11px] font-semibold text-[#0F4C81] dark:text-[#F4B400]">
                  {ch.category}
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {ch.name}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <span>Watch Official Live</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </div>
            </a>
          ))}
        </div>
      </div>
    );
  }

  if (toolId === 'voterslip') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              নির্বাচন ভোটার স্লিপ কার্ড মেকার (A4 Print)
            </h3>
            {slipSheetUrl && (
              <button
                type="button"
                onClick={() =>
                  onTriggerPrint({
                    type: 'sheet-image',
                    title: 'Voter Slip A4 Sheet',
                    dataUrl: slipSheetUrl,
                    pageSize: 'A4',
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
                Print A4
              </button>
            )}
          </div>
          <div className="space-y-2 text-xs">
            <input
              value={slipCandidate}
              onChange={(e) => setSlipCandidate(e.target.value)}
              placeholder="প্রার্থীর নাম"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              value={slipSymbol}
              onChange={(e) => setSlipSymbol(e.target.value)}
              placeholder="প্রতীক ও ক্রমিক"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              value={slipCenter}
              onChange={(e) => setSlipCenter(e.target.value)}
              placeholder="ভোট কেন্দ্রের নাম"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              value={slipArea}
              onChange={(e) => setSlipArea(e.target.value)}
              placeholder="ওয়ার্ড / এলাকা"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>স্লিপ তালিকা ({slipRows.length})</span>
              <button
                type="button"
                onClick={() =>
                  setSlipRows((prev) => [
                    ...prev,
                    { id: String(Date.now()), voterName: '', voterNo: '', serial: '', holding: '' },
                  ])
                }
                className="rounded bg-slate-100 px-2 py-1 text-[11px] dark:bg-slate-800 cursor-pointer"
              >
                + Add Slip
              </button>
            </div>
            {slipRows.map((row) => (
              <div key={row.id} className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                <input
                  value={row.voterName}
                  onChange={(e) =>
                    setSlipRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, voterName: e.target.value } : r)))
                  }
                  placeholder="ভোটারের নাম"
                  className="rounded border border-slate-200 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  value={row.voterNo}
                  onChange={(e) =>
                    setSlipRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, voterNo: e.target.value } : r)))
                  }
                  placeholder="ভোটার নং"
                  className="rounded border border-slate-200 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  value={row.serial}
                  onChange={(e) =>
                    setSlipRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, serial: e.target.value } : r)))
                  }
                  placeholder="সিরিয়াল নং"
                  className="rounded border border-slate-200 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  value={row.holding}
                  onChange={(e) =>
                    setSlipRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, holding: e.target.value } : r)))
                  }
                  placeholder="হোল্ডিং নং"
                  className="rounded border border-slate-200 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {slipSheetUrl && (
            <img src={slipSheetUrl} alt="Voter Slip A4 Sheet" className="mx-auto w-full max-w-[520px] rounded border border-slate-200" />
          )}
        </div>
      </div>
    );
  }

  if (toolId === 'studiovault') {
    const q = vaultSearch.trim().toLowerCase();
    const list = customerProfiles.filter(
      (p) => !q || p.fullName.toLowerCase().includes(q) || p.nidNo.includes(q) || p.phone.includes(q)
    );
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              স্টুডিও ফটো ও কাস্টমার ডাটাবেজ ({customerProfiles.length} Records)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              স্ক্যান করা NID ও সেভ করা কাস্টমার প্রোফাইল ব্যাকআপ ও দ্রুত অ্যাক্সেস
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={vaultSearch}
              onChange={(e) => setVaultSearch(e.target.value)}
              placeholder="নাম বা NID নং দিয়ে খুঁজুন..."
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([JSON.stringify(customerProfiles, null, 2)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `abirstudio-customer-vault-${Date.now()}.json`;
                a.click();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export Backup JSON
            </button>
          </div>
        </div>
        {list.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            কোনো সেভ করা কাস্টমার ডাটা পাওয়া যায়নি। ID Card Scanner অথবা CV Maker থেকে তথ্য সেভ করলে এখানে জমা থাকবে।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">NID No</th>
                  <th className="py-2 pr-3">DOB</th>
                  <th className="py-2 pr-3">Address</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {list.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{c.fullName}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">{c.nidNo || '—'}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">{c.dob || '—'}</td>
                    <td className="py-2.5 pr-3 text-slate-500 max-w-xs truncate">{c.address || '—'}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteCustomerProfile(c.id)}
                        className="text-red-500 hover:text-red-700 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (toolId === 'photonamedate') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
            Photo Name &amp; Date Adder (40×50mm · 300 DPI)
          </h3>
          <input
            ref={pndInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => setPndSource(String(r.result || ''));
              r.readAsDataURL(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => pndInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            <ImagePlus className="h-4 w-4 text-[#F4B400]" />
            {pndSource ? 'Change Portrait Photo' : 'Upload Passport Photo'}
          </button>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Name on Photo
            </label>
            <input
              value={pndName}
              onChange={(e) => setPndName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Date Taken (DD-MM-YYYY)
            </label>
            <input
              value={pndDate}
              onChange={(e) => setPndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">Strip Color</label>
              <input type="color" value={pndBgColor} onChange={(e) => setPndBgColor(e.target.value)} className="h-8 w-full rounded border" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">Text Color</label>
              <input type="color" value={pndTextColor} onChange={(e) => setPndTextColor(e.target.value)} className="h-8 w-full rounded border" />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Font Size</span>
              <span className="font-mono">{pndFontSize}px</span>
            </div>
            <input
              type="range"
              min={18}
              max={38}
              value={pndFontSize}
              onChange={(e) => setPndFontSize(parseInt(e.target.value, 10))}
              className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
            />
          </div>
        </div>
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-900">
          {pndOutput ? (
            <div className="space-y-4">
              <img src={pndOutput} alt="Photo with Name and Date" className="mx-auto max-h-80 rounded border border-slate-300 shadow-sm" />
              <button
                type="button"
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = pndOutput;
                  a.download = `passport-name-date-${Date.now()}.jpg`;
                  a.click();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C81] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#F4B400]" />
                Download 300 DPI Photo (472×591 px)
              </button>
            </div>
          ) : (
            <div className="py-16 text-xs text-slate-500">
              ছবি আপলোড করুন, স্বয়ংক্রিয়ভাবে নিচে নাম ও তারিখসহ চাকরির পরীক্ষার উপযোগী ছবি তৈরি হবে।
            </div>
          )}
        </div>
      </div>
    );
  }

  if (toolId === 'signpad') {
    const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (signMode !== 'draw') return;
      const c = signCanvasRef.current;
      if (!c) return;
      const rect = c.getBoundingClientRect();
      const ctx = c.getContext('2d');
      if (!ctx) return;
      isDrawingRef.current = true;
      ctx.beginPath();
      ctx.moveTo(((e.clientX - rect.left) / rect.width) * c.width, ((e.clientY - rect.top) / rect.height) * c.height);
    };
    const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || signMode !== 'draw') return;
      const c = signCanvasRef.current;
      if (!c) return;
      const rect = c.getBoundingClientRect();
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(((e.clientX - rect.left) / rect.width) * c.width, ((e.clientY - rect.top) / rect.height) * c.height);
      ctx.stroke();
    };

    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Digital Signature Pad &amp; Bangla Sign Maker
          </h3>
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setSignMode('draw');
                clearSignPad();
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${signMode === 'draw' ? 'bg-[#0F4C81] text-white' : ''}`}
            >
              হাতে স্বাক্ষর আঁকুন (Draw)
            </button>
            <button
              type="button"
              onClick={() => setSignMode('type')}
              className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${signMode === 'type' ? 'bg-[#0F4C81] text-white' : ''}`}
            >
              বাংলা/ইংরেজি টাইপ সাইন
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span>Ink Color:</span>
          {['#0f172a', '#0F4C81', '#1d4ed8', '#991b1b'].map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setPenColor(hex)}
              className={`h-6 w-6 rounded-full border-2 cursor-pointer ${penColor === hex ? 'border-amber-400 scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: hex }}
            />
          ))}
          {signMode === 'draw' ? (
            <div className="flex items-center gap-2 ml-2">
              <span>Stroke:</span>
              <input type="range" min={1} max={8} value={penSize} onChange={(e) => setPenSize(parseInt(e.target.value, 10))} />
            </div>
          ) : (
            <input
              value={typedSignName}
              onChange={(e) => setTypedSignName(e.target.value)}
              placeholder="স্বাক্ষরের নাম লিখুন..."
              className="flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          )}
        </div>

        <div className="overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white">
          <canvas
            ref={signCanvasRef}
            width={780}
            height={220}
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={() => { isDrawingRef.current = false; }}
            onPointerLeave={() => { isDrawingRef.current = false; }}
            className="w-full h-52 touch-none cursor-crosshair bg-white"
          />
        </div>

        <div className="flex flex-wrap justify-between gap-2">
          <button
            type="button"
            onClick={clearSignPad}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-red-600 dark:border-slate-700 cursor-pointer"
          >
            Clear Pad
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportSignature('transparent')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#F4B400]" />
              Download Transparent PNG
            </button>
            <button
              type="button"
              onClick={() => exportSignature('white')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              Download White JPG
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'jointphoto') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
            Joint Photo Maker (২ জন একসাথে জয়েন্ট ছবি · 300 DPI)
          </h3>
          <input
            ref={jointLRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => setJointLeftUrl(String(r.result || ''));
              r.readAsDataURL(f);
            }}
          />
          <input
            ref={jointRRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => setJointRightUrl(String(r.result || ''));
              r.readAsDataURL(f);
            }}
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => jointLRef.current?.click()}
              className="rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              {jointLeftUrl ? 'Change Left Photo' : 'Upload Left Photo'}
            </button>
            <button
              type="button"
              onClick={() => jointRRef.current?.click()}
              className="rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              {jointRightUrl ? 'Change Right Photo' : 'Upload Right Photo'}
            </button>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-600 dark:text-slate-300">Background Color</label>
            <div className="flex gap-2">
              {['#1d70b8', '#0284c7', '#ffffff', '#e2e8f0'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setJointBg(hex)}
                  className={`h-7 w-7 rounded-md border-2 cursor-pointer ${jointBg === hex ? 'border-amber-500 scale-110' : 'border-slate-300'}`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-900">
          {jointOutUrl ? (
            <div className="space-y-4">
              <img src={jointOutUrl} alt="Joint Studio Photo" className="mx-auto max-h-72 rounded border border-slate-300 shadow" />
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = jointOutUrl;
                    a.download = `joint-photo-300dpi-${Date.now()}.jpg`;
                    a.click();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#F4B400]" />
                  Download 300 DPI JPG
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onTriggerPrint({
                      type: 'sheet-image',
                      title: 'Joint Photo Print',
                      dataUrl: jointOutUrl,
                      pageSize: '4R',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  Print 4R
                </button>
              </div>
            </div>
          ) : (
            <div className="py-16 text-xs text-slate-500">
              বাম ও ডান পাশের ২টি ছবি আপলোড করলে পাশাপাশি 50×40mm (300 DPI) জয়েন্ট ফটো তৈরি হবে।
            </div>
          )}
        </div>
      </div>
    );
  }

  if (toolId === 'imgconvert') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Image &amp; iPhone Photo Format Converter (JPG / PNG / WebP)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              একাধিক ছবি একবারে JPG, PNG বা WebP ফরম্যাটে রূপান্তর করুন
            </p>
          </div>
          <input
            ref={convInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            className="hidden"
            onChange={async (e) => {
              const files = e.target.files;
              if (!files) return;
              for (const f of Array.from(files)) {
                const reader = new FileReader();
                reader.onload = async () => {
                  try {
                    const src = String(reader.result || '');
                    const img = await loadImageElement(src);
                    setConvFiles((prev) => [
                      ...prev,
                      { id: `${Date.now()}-${Math.random()}`, name: f.name, src, w: img.naturalWidth, h: img.naturalHeight },
                    ]);
                  } catch {
                    // skip unsupported image container
                  }
                };
                reader.readAsDataURL(f);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => convInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[#F4B400]" />
            Select Images
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium">Target Format:</span>
          {(
            [
              { id: 'image/jpeg', label: 'JPG (Universal)' },
              { id: 'image/png', label: 'PNG (Lossless)' },
              { id: 'image/webp', label: 'WebP (Web Optimized)' },
            ] as const
          ).map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              onClick={() => setConvFormat(fmt.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                convFormat === fmt.id
                  ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              {fmt.label}
            </button>
          ))}
          {convFormat !== 'image/png' && (
            <div className="flex items-center gap-2 text-xs">
              <span>Quality: {Math.round(convQuality * 100)}%</span>
              <input
                type="range"
                min={0.5}
                max={1}
                step={0.05}
                value={convQuality}
                onChange={(e) => setConvQuality(parseFloat(e.target.value))}
              />
            </div>
          )}
        </div>

        {convFiles.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            ছবি সিলেক্ট করুন এবং ১ ক্লিকে JPG/PNG/WebP হিসেবে ডাউনলোড করুন।
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {convFiles.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                <img src={item.src} alt={item.name} className="h-36 w-full rounded object-contain bg-slate-50 dark:bg-slate-800" />
                <div className="truncate text-xs font-medium">{item.name}</div>
                <div className="text-[11px] font-mono text-slate-500">{item.w}×{item.h} px</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void convertAndDownloadImage(item)}
                    className="flex-1 rounded-lg bg-[#0F4C81] py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Convert &amp; Download
                  </button>
                  <button
                    type="button"
                    onClick={() => setConvFiles((prev) => prev.filter((x) => x.id !== item.id))}
                    className="rounded-lg border border-slate-200 p-1.5 text-red-500 dark:border-slate-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (toolId === 'ocr') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
            Image to Text (বাংলা ও ইংরেজি OCR স্ক্যানার)
          </h3>
          <input
            ref={ocrInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => setOcrSrc(String(r.result || ''));
              r.readAsDataURL(f);
            }}
          />
          <button
            type="button"
            onClick={() => ocrInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            <FileText className="h-4 w-4 text-[#F4B400]" />
            {ocrSrc ? 'Change Document Image' : 'Upload Image with Text'}
          </button>
          {ocrSrc && (
            <img src={ocrSrc} alt="OCR source" className="max-h-60 w-full rounded border border-slate-200 object-contain" />
          )}
          <button
            type="button"
            disabled={!ocrSrc || ocrLoading}
            onClick={async () => {
              if (!ocrSrc) return;
              setOcrLoading(true);
              setOcrErr('');
              try {
                const txt = await geminiExtractImageText({ imageDataUrl: ocrSrc });
                setOcrResult(txt);
              } catch (err: any) {
                setOcrErr(err?.message || 'OCR extraction failed.');
              } finally {
                setOcrLoading(false);
              }
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white disabled:opacity-45 cursor-pointer"
          >
            {ocrLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {ocrLoading ? 'Extracting Text...' : 'Extract Bangla & English Text'}
          </button>
          {ocrErr && <p className="text-xs text-red-600">{ocrErr}</p>}
        </div>
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Extracted Editable Text</span>
            {ocrResult && (
              <button
                type="button"
                onClick={() => void copyText(ocrResult, 'ocr-copy')}
                className="inline-flex items-center gap-1 rounded-md bg-[#0F4C81] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
              >
                {copiedKey === 'ocr-copy' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                Copy Text
              </button>
            )}
          </div>
          <textarea
            rows={14}
            value={ocrResult}
            onChange={(e) => setOcrResult(e.target.value)}
            placeholder="ডকুমেন্ট বা বইয়ের ছবি আপলোড করে Extract বাটনে ক্লিক করলে এখানে সম্পাদনাযোগ্য টেক্সট চলে আসবে..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>
    );
  }

  if (toolId === 'barcode') {
    const unitPx = 3;
    const svgW = encodedBarcode.totalUnits * unitPx + 40;
    const svgH = 150;
    let curX = 20;
    const rects: Array<{ x: number; w: number }> = [];
    encodedBarcode.widths.forEach((w, idx) => {
      if (idx % 2 === 0) rects.push({ x: curX, w: w * unitPx });
      curX += w * unitPx;
    });

    const downloadBarcodePng = () => {
      const c = document.createElement('canvas');
      c.width = svgW;
      c.height = svgH;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#0f172a';
      if (barTitle) {
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${barTitle} ${barPrice ? `· ${barPrice}` : ''}`, c.width / 2, 22);
      }
      for (const r of rects) {
        ctx.fillRect(r.x, 34, r.w, 84);
      }
      if (barShowText) {
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(encodedBarcode.safeText, c.width / 2, 138);
      }
      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = `barcode-${encodedBarcode.safeText}.png`;
      a.click();
    };

    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
            Code-128 Barcode Generator
          </h3>
          <div>
            <label className="mb-1 block text-xs font-medium">Barcode Value (ASCII / SKU)</label>
            <input
              value={barCodeVal}
              onChange={(e) => setBarCodeVal(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Product Title</label>
              <input
                value={barTitle}
                onChange={(e) => setBarTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Price Tag</label>
              <input
                value={barPrice}
                onChange={(e) => setBarPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={barShowText} onChange={(e) => setBarShowText(e.target.checked)} />
            Show code label below bars
          </label>
        </div>
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 text-center space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="inline-block rounded-xl border border-slate-200 bg-white p-4">
            <svg width={Math.min(480, svgW)} viewBox={`0 0 ${svgW} ${svgH}`}>
              <rect width={svgW} height={svgH} fill="#ffffff" />
              {barTitle && (
                <text x={svgW / 2} y={22} textAnchor="middle" fontSize="14" fontWeight="bold" fill="#0f172a">
                  {barTitle} {barPrice ? `· ${barPrice}` : ''}
                </text>
              )}
              {rects.map((r, i) => (
                <rect key={i} x={r.x} y={34} width={r.w} height={84} fill="#0f172a" />
              ))}
              {barShowText && (
                <text x={svgW / 2} y={138} textAnchor="middle" fontSize="15" fontWeight="bold" fontFamily="monospace" fill="#0f172a">
                  {encodedBarcode.safeText}
                </text>
              )}
            </svg>
          </div>
          <div>
            <button
              type="button"
              onClick={downloadBarcodePng}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#F4B400]" />
              Download Barcode PNG
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Fallback for qrscanner
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
        QR &amp; Barcode Scanner (ছবি থেকে কোড রিডার)
      </h3>
      <input
        ref={scanInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleScanUploadedCode(e.target.files);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => scanInputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-3 text-xs font-semibold text-white cursor-pointer"
      >
        <ScanBarcode className="h-4 w-4 text-[#F4B400]" />
        Upload QR / Barcode Image to Decode
      </button>
      {scanError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          {scanError}
        </div>
      )}
      {scanDecoded && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-2 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">Decoded Content:</div>
          <pre className="whitespace-pre-wrap break-all font-mono text-xs">{scanDecoded}</pre>
          <button
            type="button"
            onClick={() => void copyText(scanDecoded, 'scan-copy')}
            className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Result
          </button>
        </div>
      )}
    </div>
  );
};
