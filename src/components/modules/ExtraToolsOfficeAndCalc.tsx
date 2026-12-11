import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Keyboard,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ExtraToolId, PrintJobPayload } from '../../types/studio';
import { toBanglaDigits } from '../../utils/banglaDates';
import {
  banglaToBanglish,
  formatDateToWords,
  romanToBanglaPhonetic,
} from '../../utils/banglaPhonetic';
import { geminiMultiTurnChat } from '../../utils/geminiApiClient';
import { loadImageElement } from '../../utils/imageProcessing';

interface OfficeCalcProps {
  toolId: ExtraToolId;
  initialPreset?: string;
  onTriggerPrint: (payload: PrintJobPayload) => void;
}

const DOC_TEMPLATES: Record<
  string,
  { label: string; title: string; subtitle: string; body: string; stampGapMm: number }
> = {
  quotation: {
    label: 'Quotation Maker',
    title: 'PRICE QUOTATION / PROFORMA INVOICE',
    subtitle: 'ABIR STUDIO AI · Digital & IT Supply · Ref: QT-2026/041',
    stampGapMm: 0,
    body: `To,\nThe Procurement Officer,\n[Client Organization Name]\n\nSubject: Quotation for Supply of Printing & Office IT Items.\n\n1. Passport Photo & ID Laminating Package (100 pcs) — BDT 3,500/-\n2. A4 Color Laser Print & Binding (500 pages) — BDT 5,000/-\n3. Institutional ID Card with Ribbon (50 pcs) — BDT 4,000/-\n\nTotal Payable: BDT 12,500/- (Twelve Thousand Five Hundred Taka Only)\nValidity: 15 Days from issue date.\n\nAuthorized Signature`,
  },
  a4_typing: {
    label: 'A4 Page Typing',
    title: 'সরকারি / প্রাতিষ্ঠানিক আবেদনপত্র',
    subtitle: 'A4 Clean Compose Sheet',
    stampGapMm: 0,
    body: `তারিখ: ০১ ডিসেম্বর ২০২৬\n\nবরাবর,\nপ্রধান শিক্ষক / চেয়ারম্যান / কর্তৃপক্ষ,\n[প্রতিষ্ঠানের নাম ও ঠিকানা লিখুন]\n\nবিষয়: জরুরি প্রয়োজনীয় কাজের জন্য আবেদন।\n\nমহোদয়,\nবিনীত নিবেদন এই যে, আমি নিম্নস্বাক্ষরকারী অত্র এলাকার একজন স্থায়ী বাসিন্দা। [আপনার মূল বক্তব্য এখানে পরিষ্কারভাবে লিখুন]।\n\nঅতএব, মহোদয়ের নিকট বিনীত অনুরোধ, আমাকে উক্ত বিষয়ে প্রয়োজনীয় ব্যবস্থা গ্রহণের অনুমতি দান করে বাধিত করবেন।\n\nবিনীত নিবেদক,\nনাম:\nপিতা:\nমোবাইল:`,
  },
  legal_stamp: {
    label: 'Stamp / Legal Writer',
    title: 'হলফনামা / চুক্তিপত্র (নন-জুডিশিয়াল স্ট্যাম্প ফরম্যাট)',
    subtitle: 'উপরের স্ট্যাম্প হেডার জায়গা খালি রাখা হয়েছে',
    stampGapMm: 78,
    body: `আমি [নাম], পিতা: [পিতার নাম], মাতা: [মাতার নাম], গ্রাম/মহল্লা: [ঠিকানা], জাতীয় পরিচয়পত্র নং: [NID নং], পেশা: [পেশা], ধর্ম: [ধর্ম], জাতীয়তা: বাংলাদেশী।\n\nআমি সজ্ঞানে, সুস্থ মস্তিষ্কে ও বিনা প্ররোচনায় এই মর্মে হলফনামা ও অঙ্গীকার প্রদান করিতেছি যে:\n১. [শর্ত / বক্তব্য ১ এখানে লিখুন]\n২. [শর্ত / বক্তব্য ২ এখানে লিখুন]\n৩. অত্র বক্তব্য আমার জানামতে সম্পূর্ণ সত্য ও সঠিক।\n\nস্বাক্ষর (হলফকারী): ______________________\nতারিখ: ______________________`,
  },
  notice: {
    label: 'Ready Notice Maker',
    title: 'জরুরি বিজ্ঞপ্তি / নোটিশ',
    subtitle: 'কার্যালয় / শিক্ষা প্রতিষ্ঠান নোটিশ বোর্ড',
    stampGapMm: 0,
    body: `এতদ্বারা সংশ্লিষ্ট সকলের অবগতির জন্য জানানো যাচ্ছে যে, আগামী [তারিখ] হতে [বিষয়ের বিবরণ লিখুন] কার্যক্রম যথানিয়মে পরিচালিত হবে।\n\nসকলকে নির্ধারিত সময়ে প্রয়োজনীয় কাগজপত্রসহ উপস্থিত থাকার জন্য অনুরোধ করা হলো।\n\nআদেশক্রমে,\nকর্তৃপক্ষ / প্রধান`,
  },
  leaflet: {
    label: 'Leaflet Maker',
    title: 'আবির ডিজিটাল স্টুডিও এন্ড অনলাইন সার্ভিস',
    subtitle: 'এখানে সব ধরনের ডিজিটাল ও কম্পিউটার সেবা দ্রুত ও যত্নসহকারে করা হয়',
    stampGapMm: 0,
    body: `আমাদের প্রধান সেবাসমূহ:\n• ৫ মিনিটে জরুরি পাসপোর্ট, স্ট্যাম্প ও ভিসা ছবি তৈরি ও প্রিন্ট\n• স্মার্ট এনআইডি (NID) কার্ড স্ক্যান, সংশোধন ও লেমিনেটিং\n• সব সরকারি ও বেসরকারি চাকরির অনলাইন আবেদন (৩০০×৩০০ ছবি)\n• জন্ম নিবন্ধন, ভাতা আবেদন, জমির খতিয়ান ও পুলিশ ক্লিয়ারেন্স\n• কালার/সাদাকালো প্রিন্ট, ফটোকপি, স্ক্যানিং ও বাংলা-ইংরেজি টাইপিং\n\nযোগাযোগ: [দোকানের ঠিকানা] · মোবাইল: ০১৭০০-০০০০০০`,
  },
  cover_letter: {
    label: 'Job & Cover Letter',
    title: 'APPLICATION FOR EMPLOYMENT',
    subtitle: 'Formal Job Cover Letter Format',
    stampGapMm: 0,
    body: `Date: December 01, 2026\n\nTo,\nThe Human Resources Manager,\n[Company / Organization Name]\n\nSubject: Application for the post of [Post Name].\n\nDear Sir/Madam,\nIn response to your recent job advertisement, I would like to submit my candidature for the position of [Post Name]. I have completed my [Degree] and possess strong skills in MS Office, Bangla & English typing, and office administration.\n\nI kindly request you to consider my application and grant me an opportunity for an interview.\n\nSincerely yours,\n[Your Name]\nPhone: [Mobile No]`,
  },
  affidavit: {
    label: 'Affidavit Writer',
    title: 'নাম ও জন্ম তারিখ সংশোধনের হলফনামা (AFFIDAVIT)',
    subtitle: 'প্রথম শ্রেণির ম্যাজিস্ট্রেট / নোটারি পাবলিক ফরম্যাট',
    stampGapMm: 65,
    body: `আমি [নাম], পিতা: [পিতার নাম], মাতা: [মাতার নাম], জাতীয় পরিচয়পত্র নং: [NID], এই মর্মে হলফপূর্বক ঘোষণা করিতেছি যে, আমার শিক্ষাগত সনদপত্রে আমার নাম "[ভুল নাম]" লিপিবদ্ধ হইয়াছে, কিন্তু আমার প্রকৃত নাম "[সঠিক নাম]"। উভয় নামের ব্যক্তি একই ও অভিন্ন।\n\nসত্যপাঠ: অত্র হলফনামার সকল বিবরণ সত্য।\n\nহলফকারীর স্বাক্ষর: __________________`,
  },
  police_gd: {
    label: 'Police GD Writing',
    title: 'থানায় সাধারণ ডায়েরি (GD) করার আবেদন',
    subtitle: 'হারানো কাগজপত্র / এনআইডি / মোবাইল জিডি ফরম্যাট',
    stampGapMm: 0,
    body: `তারিখ: ০১ ডিসেম্বর ২০২৬\n\nবরাবর,\nঅফিসার ইনচার্জ (ওসি),\n[থানার নাম] থানা, [জেলা]।\n\nবিষয়: হারানো [এনআইডি / সার্টিফিকেট / মোবাইল] সংক্রান্ত সাধারণ ডায়েরি (GD) করার আবেদন।\n\nমহোদয়,\nবিনীত নিবেদন এই যে, আমি [আপনার নাম], পিতা: [পিতার নাম], ঠিকানা: [পূর্ণ ঠিকানা], মোবাইল: [নম্বর]। গত [তারিখ] আনুমানিক [সময়] ঘটিকায় [স্থান] যাওয়ার পথে আমার [জিনিসের বিবরণ ও নম্বর] টি হারিয়ে যায়। সম্ভাব্য সকল স্থানে খোঁজাখুঁজি করেও পাওয়া যায়নি।\n\nঅতএব, বিষয়টি আপনার থানায় সাধারণ ডায়েরি (GD) হিসেবে লিপিবদ্ধ করে প্রয়োজনীয় ব্যবস্থা গ্রহণের অনুরোধ করছি।\n\nবিনীত নিবেদক,\n[নাম ও স্বাক্ষর]`,
  },
  agreement: {
    label: 'Agreement Letter',
    title: 'দোকান / বাসা ভাড়ার দ্বিপাক্ষিক চুক্তিপত্র',
    subtitle: 'বাড়িওয়ালা ও ভাড়াটিয়ার চুক্তির নমুনা',
    stampGapMm: 70,
    body: `১ম পক্ষ (মালিক): [নাম, পিতা, এনআইডি ও ঠিকানা]\n২য় পক্ষ (ভাড়াটিয়া): [নাম, পিতা, এনআইডি ও ঠিকানা]\n\nউভয় পক্ষের সম্মতিতে নিম্নোক্ত শর্তে চুক্তিবদ্ধ হইলাম:\n১. মাসিক ভাড়া [টাকা]/- নির্ধারিত হইলো, যা প্রতি মাসের ১০ তারিখের মধ্যে পরিশোধযোগ্য।\n২. অগ্রিম জামানত বাবদ [টাকা]/- গ্রহণ করা হইলো।\n৩. উভয় পক্ষ ২ মাস পূর্বে নোটিশ দিয়ে চুক্তি বাতিল করিতে পারিবেন।\n\n১ম পক্ষের স্বাক্ষর: ___________    ২য় পক্ষের স্বাক্ষর: ___________`,
  },
  routine: {
    label: 'Class Routine Maker',
    title: 'ক্লাস ও পরীক্ষার রুটিন — ২০২৬',
    subtitle: '[বিদ্যালয় / কোচিং সেন্টারের নাম]',
    stampGapMm: 0,
    body: `শনিবার   | ০৯:০০ বাংলা    | ১০:০০ ইংরেজি  | ১১:০০ গণিত     | ১২:০০ বিজ্ঞান\nরবিবার   | ০৯:০০ ইংরেজি  | ১০:০০ গণিত    | ১১:০০ আইসিটি   | ১২:০০ সমাজ\nসোমবার   | ০৯:০০ গণিত    | ১০:০০ বাংলা   | ১১:০০ বিজ্ঞান  | ১২:০০ ধর্ম\nমঙ্গলবার | ০৯:০০ বিজ্ঞান | ১০:০০ আইসিটি  | ১১:০০ বাংলা    | ১২:০০ ইংরেজি\nবুধবার   | ০৯:০০ বাংলা   | ১০:০০ গণিত    | ১১:০০ ইংরেজি   | ১২:০০ রিভিশন`,
  },
  exam_paper: {
    label: 'Exam Question Maker',
    title: 'অর্ধবার্ষিক / মডেল টেস্ট পরীক্ষা — ২০২৬',
    subtitle: 'শ্রেণি: দশম · বিষয়: সাধারণ জ্ঞান ও তথ্যপ্রযুক্তি · সময়: ১ ঘণ্টা · পূর্ণমান: ৫০',
    stampGapMm: 0,
    body: `দ্রষ্টব্য: সকল প্রশ্নের উত্তর প্রদান বাধ্যতামূলক।\n\n১. সংক্ষিপ্ত প্রশ্ন (৫ × ৪ = ২০):\nক) বাংলাদেশের বিজয় দিবস কবে পালিত হয়?\nখ) কম্পিউটারের দুটি ইনপুট ডিভাইসের নাম লেখো।\nগ) ইউনিকোড ও বিজয় কী-বোর্ডের মূল পার্থক্য কী?\nঘ) পাসপোর্ট ছবির আদর্শ প্রিন্ট রেজোলিউশন কত DPI?\n\n২. রচনামূলক প্রশ্ন (২ × ১৫ = ৩০):\nক) ডিজিটাল নাগরিক সেবায় অনলাইন ফরম ও ডাটাবেজের ভূমিকা আলোচনা করো।\nখ) একটি আদর্শ বাংলা আবেদনপত্র লেখার নিয়মাবলী উদাহরণসহ লেখো।`,
  },
};

const PHOTOSHOP_SHORTCUTS = [
  { keys: 'Ctrl + N', action: 'New Canvas (পাসপোর্ট/A4 নতুন পেজ খুলুন)' },
  { keys: 'Ctrl + O', action: 'Open Image (ছবি ওপেন করুন)' },
  { keys: 'Ctrl + J', action: 'Duplicate Layer (লেয়ার কপি করুন)' },
  { keys: 'Ctrl + T', action: 'Free Transform (ছবি ছোট-বড় বা রোটেট)' },
  { keys: 'Ctrl + L', action: 'Levels (আলো ও কনট্রাস্ট ঠিক করুন)' },
  { keys: 'Ctrl + M', action: 'Curves (স্কিন ও ব্রাইটনেস উজ্জ্বল করুন)' },
  { keys: 'Ctrl + U', action: 'Hue / Saturation (রঙ ও ব্যাকগ্রাউন্ড টিউন)' },
  { keys: 'Ctrl + Shift + L', action: 'Auto Tone (১ ক্লিকে অটো কালার ব্যালেন্স)' },
  { keys: 'C', action: 'Crop Tool (পাসপোর্ট 40x50mm @ 300 DPI ক্রপ)' },
  { keys: 'W', action: 'Quick Selection / Magic Wand (ব্যাকগ্রাউন্ড সিলেক্ট)' },
  { keys: 'J', action: 'Spot Healing Brush (মুখের দাগ বা স্ক্র্যাচ রিমুভ)' },
  { keys: 'Shift + F6', action: 'Feather Selection (স্মুথ সিলেকশন এজ)' },
  { keys: 'Ctrl + Alt + S', action: 'Save As / Export JPG' },
  { keys: 'Ctrl + P', action: 'Print Dialog' },
];

export const ExtraToolsOfficeAndCalc: React.FC<OfficeCalcProps> = ({
  toolId,
  initialPreset,
  onTriggerPrint,
}) => {
  const [copiedKey, setCopiedKey] = useState('');
  const copyText = async (txt: string, key: string) => {
    await navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1400);
  };

  // ---------------- 1. CARD MAKER (VISITING / STUDENT ID / WEDDING) ----------------
  const [cardMode, setCardMode] = useState<'visiting' | 'student_id' | 'wedding'>(
    initialPreset === 'student_id' || initialPreset === 'wedding' ? initialPreset : 'visiting'
  );
  useEffect(() => {
    if (initialPreset === 'visiting' || initialPreset === 'student_id' || initialPreset === 'wedding') {
      setCardMode(initialPreset);
    }
  }, [initialPreset]);

  const [cardTitle, setCardTitle] = useState('ABIR DIGITAL STUDIO');
  const [cardPerson, setCardPerson] = useState('Md. Abir Hossain');
  const [cardSub, setCardSub] = useState('Proprietor & Graphic Designer');
  const [cardLine1, setCardLine1] = useState('Phone: +880 1712-345678 · ID: STD-2026-04');
  const [cardLine2, setCardLine2] = useState('Station Road, Bhaluka, Mymensingh');
  const [cardColor, setCardColor] = useState('#0F4C81');
  const [cardPhotoUrl, setCardPhotoUrl] = useState<string | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const cardPhotoRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (toolId !== 'cardmaker') return;
    let active = true;
    const render = async () => {
      const c = document.createElement('canvas');
      c.width = cardMode === 'student_id' ? 638 : 1063;
      c.height = cardMode === 'student_id' ? 1011 : cardMode === 'wedding' ? 750 : 638;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = cardMode === 'wedding' ? '#fffbeb' : '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);

      if (cardMode === 'visiting') {
        ctx.fillStyle = cardColor;
        ctx.fillRect(0, 0, c.width, 165);
        ctx.fillStyle = '#F4B400';
        ctx.fillRect(0, 165, c.width, 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 42px sans-serif';
        ctx.fillText(cardTitle, 52, 85);
        ctx.font = '24px sans-serif';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(cardSub, 52, 130);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 46px sans-serif';
        ctx.fillText(cardPerson, 52, 300);
        ctx.fillStyle = '#334155';
        ctx.font = '28px sans-serif';
        ctx.fillText(cardLine1, 52, 410);
        ctx.fillText(cardLine2, 52, 465);
      } else if (cardMode === 'student_id') {
        ctx.fillStyle = cardColor;
        ctx.fillRect(0, 0, c.width, 200);
        ctx.fillStyle = '#F4B400';
        ctx.fillRect(0, 200, c.width, 12);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText(cardTitle, c.width / 2, 95, c.width - 40);
        ctx.font = 'bold 22px sans-serif';
        ctx.fillStyle = '#F4B400';
        ctx.fillText('STUDENT IDENTITY CARD', c.width / 2, 155);

        const px = c.width / 2 - 125;
        const py = 250;
        ctx.strokeStyle = cardColor;
        ctx.lineWidth = 6;
        ctx.strokeRect(px, py, 250, 300);
        if (cardPhotoUrl) {
          try {
            const img = await loadImageElement(cardPhotoUrl);
            ctx.drawImage(img, px + 4, py + 4, 242, 292);
          } catch {
            // ignore
          }
        } else {
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(px + 4, py + 4, 242, 292);
        }

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText(cardPerson, c.width / 2, 625, c.width - 40);
        ctx.fillStyle = cardColor;
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(cardSub, c.width / 2, 675, c.width - 40);
        ctx.fillStyle = '#334155';
        ctx.font = '22px sans-serif';
        ctx.fillText(cardLine1, c.width / 2, 745, c.width - 40);
        ctx.fillText(cardLine2, c.width / 2, 795, c.width - 40);

        ctx.fillStyle = cardColor;
        ctx.fillRect(0, c.height - 70, c.width, 70);
        ctx.fillStyle = '#ffffff';
        ctx.font = '20px sans-serif';
        ctx.fillText('Valid Academic Session · Principal Signature', c.width / 2, c.height - 28);
      } else {
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 14;
        ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
        ctx.lineWidth = 3;
        ctx.strokeRect(42, 42, c.width - 84, c.height - 84);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 32px serif';
        ctx.fillText('বিসমিল্লাহির রাহমানির রাহিম · শুভ বিবাহ স্মারক', c.width / 2, 130);
        ctx.fillStyle = '#0F4C81';
        ctx.font = 'bold 52px serif';
        ctx.fillText(cardPerson, c.width / 2, 275, c.width - 140);
        ctx.fillStyle = '#475569';
        ctx.font = '28px sans-serif';
        ctx.fillText(cardSub, c.width / 2, 355, c.width - 140);
        ctx.fillText(cardLine1, c.width / 2, 460, c.width - 140);
        ctx.fillText(cardLine2, c.width / 2, 520, c.width - 140);
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 26px serif';
        ctx.fillText(cardTitle, c.width / 2, 625, c.width - 140);
      }

      if (active) setCardPreviewUrl(c.toDataURL('image/png'));
    };
    void render();
    return () => {
      active = false;
    };
  }, [toolId, cardMode, cardTitle, cardPerson, cardSub, cardLine1, cardLine2, cardColor, cardPhotoUrl]);

  // ---------------- 2. DOCUMENT WRITER (11 A4 TEMPLATES) ----------------
  const [docTplKey, setDocTplKey] = useState(
    initialPreset && DOC_TEMPLATES[initialPreset] ? initialPreset : 'quotation'
  );
  const [docTitle, setDocTitle] = useState(DOC_TEMPLATES.quotation.title);
  const [docSub, setDocSub] = useState(DOC_TEMPLATES.quotation.subtitle);
  const [docBody, setDocBody] = useState(DOC_TEMPLATES.quotation.body);
  const [docStampGapMm, setDocStampGapMm] = useState(0);

  useEffect(() => {
    if (initialPreset && DOC_TEMPLATES[initialPreset]) {
      const t = DOC_TEMPLATES[initialPreset];
      setDocTplKey(initialPreset);
      setDocTitle(t.title);
      setDocSub(t.subtitle);
      setDocBody(t.body);
      setDocStampGapMm(t.stampGapMm);
    }
  }, [initialPreset]);

  const buildDocPrintDataUrl = (): string => {
    const c = document.createElement('canvas');
    c.width = 1240;
    c.height = 1754;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);

    const topPx = 90 + docStampGapMm * 5.9;
    ctx.fillStyle = '#0F4C81';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(docTitle, c.width / 2, topPx, c.width - 140);
    ctx.fillStyle = '#475569';
    ctx.font = '20px sans-serif';
    ctx.fillText(docSub, c.width / 2, topPx + 36, c.width - 140);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(85, topPx + 56);
    ctx.lineTo(c.width - 85, topPx + 56);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = '22px sans-serif';
    let y = topPx + 105;
    for (const para of docBody.split('\n')) {
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > c.width - 170) {
          ctx.fillText(line, 85, y);
          y += 34;
          line = word;
        } else {
          line = test;
        }
      }
      ctx.fillText(line, 85, y);
      y += 36;
    }
    return c.toDataURL('image/png');
  };

  // ---------------- 3. EXCEL TABLE & SALARY SHEET ----------------
  const [sheetTitle, setSheetTitle] = useState(
    initialPreset === 'salary' ? 'MONTHLY SALARY SHEET — DECEMBER 2026' : 'OFFICE DATA & BILLING TABLE SHEET'
  );
  const [tableCols, setTableCols] = useState<string[]>(
    initialPreset === 'salary'
      ? ['SL', 'Employee Name', 'Designation', 'Basic (TK)', 'Allowance', 'Net Payable']
      : ['SL', 'Item / Particular', 'Qty', 'Unit Price', 'Total (TK)']
  );
  const [tableRows, setTableRows] = useState<string[][]>(
    initialPreset === 'salary'
      ? [
          ['01', 'Md. Abir Hossain', 'Senior Operator', '15000', '3500', '18500'],
          ['02', 'Sadia Akter', 'Office Assistant', '12000', '2500', '14500'],
          ['03', 'Karim Uddin', 'Print Technician', '11000', '2000', '13000'],
        ]
      : [
          ['01', 'Passport Size Photo (8 Copies)', '10', '60', '600'],
          ['02', 'Smart NID Scan & Laminate', '15', '30', '450'],
          ['03', 'A4 Color Print', '40', '15', '600'],
        ]
  );

  const exportTablePrintUrl = (): string => {
    const c = document.createElement('canvas');
    c.width = 1240;
    c.height = 1754;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#0F4C81';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(sheetTitle, 60, 80);

    const startX = 60;
    const startY = 120;
    const colW = (c.width - 120) / Math.max(1, tableCols.length);
    const rowH = 44;

    ctx.fillStyle = '#0F4C81';
    ctx.fillRect(startX, startY, c.width - 120, rowH);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    tableCols.forEach((col, ci) => ctx.fillText(col, startX + ci * colW + 10, startY + 28, colW - 16));

    tableRows.forEach((row, ri) => {
      const y = startY + (ri + 1) * rowH;
      ctx.fillStyle = ri % 2 === 0 ? '#f8fafc' : '#ffffff';
      ctx.fillRect(startX, y, c.width - 120, rowH);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(startX, y, c.width - 120, rowH);
      ctx.fillStyle = '#0f172a';
      ctx.font = '18px sans-serif';
      row.forEach((cell, ci) => ctx.fillText(cell, startX + ci * colW + 10, y + 28, colW - 16));
    });
    return c.toDataURL('image/png');
  };

  // ---------------- 4. OMR SHEET GENERATOR ----------------
  const [omrTitle, setOmrTitle] = useState('MODEL TEST / MCQ EXAM — OMR ANSWER SHEET');
  const [omrCount, setOmrCount] = useState<25 | 50 | 100>(50);
  const [omrPreviewUrl, setOmrPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (toolId !== 'omr') return;
    const c = document.createElement('canvas');
    c.width = 1240;
    c.height = 1754;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, c.width - 84, c.height - 84);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(omrTitle, c.width / 2, 100, c.width - 120);
    ctx.font = '18px sans-serif';
    ctx.fillText('Name: __________________________________   Roll: [ ][ ][ ][ ][ ][ ]   Set: [A] [B] [C] [D]', c.width / 2, 145);

    const cols = omrCount === 25 ? 2 : 4;
    const rowsPerCol = Math.ceil(omrCount / cols);
    const colW = (c.width - 140) / cols;
    const startY = 210;
    const rowGap = omrCount === 100 ? 52 : 62;
    const opts = ['A', 'B', 'C', 'D'];

    ctx.textAlign = 'left';
    for (let q = 1; q <= omrCount; q += 1) {
      const col = Math.floor((q - 1) / rowsPerCol);
      const r = (q - 1) % rowsPerCol;
      const x = 80 + col * colW;
      const y = startY + r * rowGap;
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(String(q).padStart(2, '0'), x, y + 6);

      opts.forEach((opt, oi) => {
        const bx = x + 46 + oi * 46;
        ctx.beginPath();
        ctx.arc(bx, y, 14, 0, Math.PI * 2);
        ctx.strokeStyle = '#0F4C81';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0F4C81';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(opt, bx - 5, y + 5);
      });
    }
    setOmrPreviewUrl(c.toDataURL('image/png'));
  }, [toolId, omrTitle, omrCount]);

  // ---------------- 5. PHONETIC & BANGLISH / TRANSLATOR / WA FORMATTER ----------------
  const [phoneticMode, setPhoneticMode] = useState<'en2bn' | 'bn2en'>(
    initialPreset === 'bn2en' ? 'bn2en' : 'en2bn'
  );
  const [phoneticInput, setPhoneticInput] = useState(
    initialPreset === 'bn2en' ? 'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।' : 'amar sonar bangla, ami tomay bhalobashi.'
  );
  const phoneticOutput = useMemo(
    () => (phoneticMode === 'en2bn' ? romanToBanglaPhonetic(phoneticInput) : banglaToBanglish(phoneticInput)),
    [phoneticMode, phoneticInput]
  );

  const [trDir, setTrDir] = useState<'en2bn' | 'bn2en'>('en2bn');
  const [trSource, setTrSource] = useState('Please bring two passport size photos and your original National ID card.');
  const [trOutput, setTrOutput] = useState('');
  const [trLoading, setTrLoading] = useState(false);

  const [waRaw, setWaRaw] = useState('ABIR STUDIO AI — আপনার পাসপোর্ট ছবি ও প্রিন্ট অর্ডার প্রস্তুত।');

  // ---------------- 6. CURRENCY / DATE WORDS / UNIT & LAND / FARAIDH / PHOTOCOPY ----------------
  const [usdAmount, setUsdAmount] = useState('100');
  const [baseCurrency, setBaseCurrency] = useState<'USD' | 'EUR' | 'GBP' | 'SAR' | 'AED' | 'MYR' | 'INR'>('USD');
  const [rateMap, setRateMap] = useState<Record<string, number>>({
    USD: 119.5,
    EUR: 129.0,
    GBP: 151.0,
    SAR: 31.8,
    AED: 32.5,
    MYR: 26.8,
    INR: 1.42,
  });
  const [rateSourceLabel, setRateSourceLabel] = useState('Standard Reference Rate');

  useEffect(() => {
    if (toolId !== 'currency') return;
    fetch('https://open.er-api.com/v6/latest/USD')
      .then((r) => r.json())
      .then((data) => {
        const bdt = data?.rates?.BDT;
        if (bdt && data?.rates) {
          setRateMap({
            USD: Number(bdt.toFixed(2)),
            EUR: Number((bdt / data.rates.EUR).toFixed(2)),
            GBP: Number((bdt / data.rates.GBP).toFixed(2)),
            SAR: Number((bdt / data.rates.SAR).toFixed(2)),
            AED: Number((bdt / data.rates.AED).toFixed(2)),
            MYR: Number((bdt / data.rates.MYR).toFixed(2)),
            INR: Number((bdt / data.rates.INR).toFixed(2)),
          });
          setRateSourceLabel('Live Market Exchange Rate');
        }
      })
      .catch(() => {});
  }, [toolId]);

  const [dwIsoDate, setDwIsoDate] = useState(() => new Date().toISOString().slice(0, 10));
  const dwResult = useMemo(() => formatDateToWords(dwIsoDate), [dwIsoDate]);

  const [calcTab, setCalcTab] = useState<'land' | 'faraidh' | 'height_weight' | 'photocopy'>(
    initialPreset === 'faraidh' || initialPreset === 'height_weight' || initialPreset === 'photocopy'
      ? initialPreset
      : 'land'
  );
  useEffect(() => {
    if (
      initialPreset === 'land' ||
      initialPreset === 'faraidh' ||
      initialPreset === 'height_weight' ||
      initialPreset === 'photocopy'
    ) {
      setCalcTab(initialPreset);
    }
  }, [initialPreset]);

  const [landLenFt, setLandLenFt] = useState('66');
  const [landWidFt, setLandWidFt] = useState('33');
  const landSqFt = Math.max(0, (parseFloat(landLenFt) || 0) * (parseFloat(landWidFt) || 0));
  const landDecimal = landSqFt / 435.6;
  const landKatha = landSqFt / 720;
  const landBigha = landKatha / 20;

  const [farTotal, setFarTotal] = useState('100');
  const [farSpouse, setFarSpouse] = useState<'none' | 'wife' | 'husband'>('wife');
  const [farSons, setFarSons] = useState(2);
  const [farDaughters, setFarDaughters] = useState(1);

  const farCalc = useMemo(() => {
    const total = Math.max(0, parseFloat(farTotal) || 0);
    const hasKids = farSons + farDaughters > 0;
    let spouseShare = 0;
    if (farSpouse === 'wife') spouseShare = hasKids ? 1 / 8 : 1 / 4;
    if (farSpouse === 'husband') spouseShare = hasKids ? 1 / 4 : 1 / 2;
    const rem = Math.max(0, 1 - spouseShare);
    const units = farSons * 2 + farDaughters;
    const perUnit = units > 0 ? rem / units : 0;
    return {
      spouseAmt: total * spouseShare,
      eachSon: units > 0 ? total * perUnit * 2 : 0,
      eachDaughter: units > 0 ? total * perUnit : 0,
    };
  }, [farTotal, farSpouse, farSons, farDaughters]);

  const [htFeet, setHtFeet] = useState('5');
  const [htInch, setHtInch] = useState('7');
  const [wtKg, setWtKg] = useState('65');
  const totalCm = ((parseFloat(htFeet) || 0) * 12 + (parseFloat(htInch) || 0)) * 2.54;
  const bmi = totalCm > 0 ? (parseFloat(wtKg) || 0) / Math.pow(totalCm / 100, 2) : 0;

  const [copyBwPages, setCopyBwPages] = useState(20);
  const [copyBwRate, setCopyBwRate] = useState(3);
  const [copyColorPages, setCopyColorPages] = useState(4);
  const [copyColorRate, setCopyColorRate] = useState(15);
  const [copyLaminate, setCopyLaminate] = useState(1);
  const [copyLamRate, setCopyLamRate] = useState(30);
  const copyGrand = copyBwPages * copyBwRate + copyColorPages * copyColorRate + copyLaminate * copyLamRate;

  const [shortcutSearch, setShortcutSearch] = useState('');

  // ==================== VIEWS ====================
  if (toolId === 'cardmaker') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'visiting', lbl: 'Visiting Card' },
                { id: 'student_id', lbl: 'Student ID Card' },
                { id: 'wedding', lbl: 'Wedding Card' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setCardMode(m.id)}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                  cardMode === m.id ? 'bg-[#0F4C81] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.lbl}
              </button>
            ))}
          </div>

          <input
            value={cardTitle}
            onChange={(e) => setCardTitle(e.target.value)}
            placeholder="Organization / Institution / Header"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={cardPerson}
            onChange={(e) => setCardPerson(e.target.value)}
            placeholder="Name / Bride & Groom"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={cardSub}
            onChange={(e) => setCardSub(e.target.value)}
            placeholder="Designation / Class / Event Date"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={cardLine1}
            onChange={(e) => setCardLine1(e.target.value)}
            placeholder="Phone / ID / Details"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={cardLine2}
            onChange={(e) => setCardLine2(e.target.value)}
            placeholder="Address / Venue"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {['#0F4C81', '#047857', '#991B1B', '#1E293B', '#6D28D9'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCardColor(hex)}
                  className={`h-6 w-6 rounded-full border-2 cursor-pointer ${cardColor === hex ? 'border-amber-400 scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {cardMode === 'student_id' && (
              <>
                <input
                  ref={cardPhotoRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setCardPhotoUrl(String(r.result || ''));
                    r.readAsDataURL(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => cardPhotoRef.current?.click()}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium dark:bg-slate-800 cursor-pointer"
                >
                  Upload Student Photo
                </button>
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 text-center space-y-4 dark:border-slate-800 dark:bg-slate-900">
          {cardPreviewUrl && (
            <img src={cardPreviewUrl} alt="Card Preview" className="mx-auto max-h-80 rounded border border-slate-300 shadow" />
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {cardPreviewUrl && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = cardPreviewUrl;
                    a.download = `${cardMode}-300dpi-${Date.now()}.png`;
                    a.click();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#F4B400]" />
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onTriggerPrint({
                      type: 'sheet-image',
                      title: 'Card Print',
                      dataUrl: cardPreviewUrl,
                      pageSize: 'A4',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  Print A4
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'docwriter') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Select Ready Document Template (১১টি অফিস ও স্ট্যাম্প ফরম্যাট)
          </label>
          <select
            value={docTplKey}
            onChange={(e) => {
              const t = DOC_TEMPLATES[e.target.value];
              setDocTplKey(e.target.value);
              if (t) {
                setDocTitle(t.title);
                setDocSub(t.subtitle);
                setDocBody(t.body);
                setDocStampGapMm(t.stampGapMm);
              }
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            {Object.entries(DOC_TEMPLATES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <input
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Document Title"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={docSub}
            onChange={(e) => setDocSub(e.target.value)}
            placeholder="Subtitle / Reference"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Top Stamp Paper Margin (নন-জুডিশিয়াল স্ট্যাম্প গ্যাপ)</span>
              <span className="font-mono">{docStampGapMm} mm</span>
            </div>
            <input
              type="range"
              min={0}
              max={110}
              value={docStampGapMm}
              onChange={(e) => setDocStampGapMm(parseInt(e.target.value, 10))}
              className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
            />
          </div>
          <textarea
            rows={11}
            value={docBody}
            onChange={(e) => setDocBody(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <span className="text-xs font-semibold">Live A4 Print Preview</span>
            <button
              type="button"
              onClick={() =>
                onTriggerPrint({
                  type: 'sheet-image',
                  title: docTitle,
                  dataUrl: buildDocPrintDataUrl(),
                  pageSize: 'A4',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
              Print A4 / Stamp Page
            </button>
          </div>

          <div
            className="mx-auto max-w-[640px] rounded border border-slate-300 bg-white p-8 text-slate-900 shadow-xs"
            style={{ paddingTop: `${Math.max(24, 24 + docStampGapMm * 1.4)}px` }}
          >
            <div className="text-center border-b border-slate-300 pb-2 mb-4">
              <div className="text-base font-bold text-[#0F4C81]">{docTitle}</div>
              <div className="text-xs text-slate-500">{docSub}</div>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
              {docBody}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'exceltable') {
    const exportCsv = () => {
      const lines = [tableCols, ...tableRows].map((r) =>
        r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')
      );
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `studio-sheet-${Date.now()}.csv`;
      a.click();
    };
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <input
            value={sheetTitle}
            onChange={(e) => setSheetTitle(e.target.value)}
            className="min-w-[260px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setTableRows((prev) => [
                  ...prev,
                  tableCols.map((_, ci) => (ci === 0 ? String(prev.length + 1).padStart(2, '0') : '')),
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerPrint({
                  type: 'sheet-image',
                  title: sheetTitle,
                  dataUrl: exportTablePrintUrl(),
                  pageSize: 'A4',
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
              Print A4 Sheet
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F4C81] text-white">
                {tableCols.map((c, ci) => (
                  <th key={ci} className="border border-slate-300 p-1.5">
                    <input
                      value={c}
                      onChange={(e) =>
                        setTableCols((prev) => prev.map((x, idx) => (idx === ci ? e.target.value : x)))
                      }
                      className="w-full bg-transparent text-left font-bold focus:outline-none"
                    />
                  </th>
                ))}
                <th className="w-8 border border-slate-300" />
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row, ri) => (
                <tr key={ri} className="odd:bg-slate-50 dark:odd:bg-slate-800/40">
                  {row.map((val, ci) => (
                    <td key={ci} className="border border-slate-200 p-1 dark:border-slate-700">
                      <input
                        value={val}
                        onChange={(e) =>
                          setTableRows((prev) =>
                            prev.map((r, rIdx) =>
                              rIdx === ri ? r.map((v, cIdx) => (cIdx === ci ? e.target.value : v)) : r
                            )
                          )
                        }
                        className="w-full bg-transparent px-1.5 py-1 focus:outline-none"
                      />
                    </td>
                  ))}
                  <td className="border border-slate-200 text-center dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setTableRows((prev) => prev.filter((_, idx) => idx !== ri))}
                      className="text-red-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (toolId === 'omr') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            OMR Sheet Generator (MCQ)
          </h3>
          <input
            value={omrTitle}
            onChange={(e) => setOmrTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="grid grid-cols-3 gap-1.5">
            {([25, 50, 100] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setOmrCount(cnt)}
                className={`rounded-lg border py-1.5 text-xs font-mono font-semibold cursor-pointer ${
                  omrCount === cnt ? 'border-[#0F4C81] bg-[#0F4C81] text-white' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {cnt} MCQ
              </button>
            ))}
          </div>
          {omrPreviewUrl && (
            <button
              type="button"
              onClick={() =>
                onTriggerPrint({
                  type: 'sheet-image',
                  title: `OMR ${omrCount} Questions`,
                  dataUrl: omrPreviewUrl,
                  pageSize: 'A4',
                })
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Printer className="h-4 w-4 text-[#F4B400]" />
              Print A4 OMR Sheet
            </button>
          )}
        </div>
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-4 text-center dark:border-slate-800 dark:bg-slate-900">
          {omrPreviewUrl && (
            <img src={omrPreviewUrl} alt="OMR Preview" className="mx-auto max-h-[600px] rounded border border-slate-300" />
          )}
        </div>
      </div>
    );
  }

  if (toolId === 'phonetic') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {phoneticMode === 'en2bn'
              ? 'English to Bengali Phonetic (ইংরেজি অক্ষরে বাংলা টাইপিং)'
              : 'Bangla to Banglish Transliteration'}
          </h3>
          <button
            type="button"
            onClick={() => {
              const next = phoneticMode === 'en2bn' ? 'bn2en' : 'en2bn';
              setPhoneticMode(next);
              setPhoneticInput(phoneticOutput);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
            Switch Mode ({phoneticMode === 'en2bn' ? 'EN → বাংলা' : 'বাংলা → Banglish'})
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <textarea
            rows={8}
            value={phoneticInput}
            onChange={(e) => setPhoneticInput(e.target.value)}
            placeholder={phoneticMode === 'en2bn' ? 'amar sonar bangla...' : 'বাংলা লিখুন...'}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="space-y-2">
            <textarea
              rows={8}
              readOnly
              value={phoneticOutput}
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => void copyText(phoneticOutput, 'ph-copy')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedKey === 'ph-copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy Output
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'translator') {
    const runTranslate = async () => {
      if (!trSource.trim()) return;
      setTrLoading(true);
      try {
        const res = await geminiMultiTurnChat({
          model: 'gemini-4-hydrogen',
          systemInstruction: 'You are an accurate formal English-Bengali translator. Output only the translated text cleanly.',
          history: [],
          message:
            trDir === 'en2bn'
              ? `Translate cleanly to formal Bengali:\n${trSource}`
              : `Translate cleanly to natural formal English:\n${trSource}`,
        });
        setTrOutput(res.reply);
      } catch (err: any) {
        setTrOutput(err?.message || 'Translation failed.');
      } finally {
        setTrLoading(false);
      }
    };
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            EN / BN Text Translator (ইংরেজি ↔ বাংলা অনুবাদ)
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTrDir((d) => (d === 'en2bn' ? 'bn2en' : 'en2bn'))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700 cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {trDir === 'en2bn' ? 'English → বাংলা' : 'বাংলা → English'}
            </button>
            <button
              type="button"
              disabled={trLoading}
              onClick={() => void runTranslate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {trLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-[#F4B400]" />}
              Translate Now
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <textarea
            rows={7}
            value={trSource}
            onChange={(e) => setTrSource(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <textarea
            rows={7}
            readOnly
            value={trOutput}
            placeholder="অনুবাদ এখানে দেখাবে..."
            className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>
    );
  }

  if (toolId === 'waformatter') {
    const wrapSelection = (sym: string) => setWaRaw((p) => `${sym}${p.trim()}${sym}`);
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          WhatsApp Text Formatter (*Bold*, _Italic_, ~Strike~, ```Mono```)
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => wrapSelection('*')} className="rounded border px-3 py-1 text-xs font-bold cursor-pointer">*Bold*</button>
          <button type="button" onClick={() => wrapSelection('_')} className="rounded border px-3 py-1 text-xs italic cursor-pointer">_Italic_</button>
          <button type="button" onClick={() => wrapSelection('~')} className="rounded border px-3 py-1 text-xs line-through cursor-pointer">~Strike~</button>
          <button type="button" onClick={() => wrapSelection('```')} className="rounded border px-3 py-1 text-xs font-mono cursor-pointer">```Mono```</button>
        </div>
        <textarea
          rows={6}
          value={waRaw}
          onChange={(e) => setWaRaw(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copyText(waRaw, 'wa-fmt')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {copiedKey === 'wa-fmt' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            Copy Formatted Message
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(waRaw)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Share to WhatsApp
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  if (toolId === 'currency') {
    const amt = parseFloat(usdAmount) || 0;
    const rate = rateMap[baseCurrency] || 119.5;
    const bdtTotal = amt * rate;
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            USD &amp; Foreign Currency to BDT Converter
          </h3>
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{rateSourceLabel}</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs">Currency</label>
            <select
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {Object.keys(rateMap).map((c) => (
                <option key={c} value={c}>{c} → BDT</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs">Amount ({baseCurrency})</label>
            <input
              type="number"
              value={usdAmount}
              onChange={(e) => setUsdAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-slate-950">
          <div className="text-xs text-slate-500">1 {baseCurrency} = {rate} BDT</div>
          <div className="mt-1 font-mono text-3xl font-extrabold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
            ৳ {bdtTotal.toLocaleString('en-US', { maximumFractionDigits: 2 })} BDT
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'datewords') {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Date to Words Converter (তারিখ কথায় রূপান্তর · BN &amp; EN)
        </h3>
        <input
          type="date"
          value={dwIsoDate}
          onChange={(e) => setDwIsoDate(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
            <div className="text-[11px] text-slate-500">বাংলা কথায়:</div>
            <div className="mt-1 text-base font-bold text-[#0F4C81] dark:text-[#F4B400]">{dwResult.bn}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
            <div className="text-[11px] text-slate-500">In English Words:</div>
            <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">{dwResult.en}</div>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'unitcalc') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'land', lbl: 'জমির মাপ (Land Area)' },
              { id: 'faraidh', lbl: 'ফারায়েজ হিসাব (Property)' },
              { id: 'height_weight', lbl: 'Height, Weight & BMI' },
              { id: 'photocopy', lbl: 'Photocopy & Print Cost' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCalcTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                calcTab === t.id ? 'bg-[#0F4C81] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.lbl}
            </button>
          ))}
        </div>

        {calcTab === 'land' && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">জমি পরিমাপ ক্যালকুলেটর (শতাংশ, কাঠা, বিঘা, বর্গফুট)</h3>
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <div>
                <label className="mb-1 block text-xs">গড় দৈর্ঘ্য (ফুট / Feet)</label>
                <input type="number" value={landLenFt} onChange={(e) => setLandLenFt(e.target.value)} className="w-full rounded-lg border px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs">গড় প্রস্থ (ফুট / Feet)</label>
                <input type="number" value={landWidFt} onChange={(e) => setLandWidFt(e.target.value)} className="w-full rounded-lg border px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { lbl: 'বর্গফুট (Sq Ft)', val: landSqFt.toFixed(1) },
                { lbl: 'শতাংশ (Decimal)', val: landDecimal.toFixed(3) },
                { lbl: 'কাঠা (Katha)', val: landKatha.toFixed(3) },
                { lbl: 'বিঘা (Bigha)', val: landBigha.toFixed(4) },
              ].map((m) => (
                <div key={m.lbl} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-[11px] text-slate-500">{m.lbl}</div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">{m.val}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {calcTab === 'faraidh' && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">সম্পত্তি বণ্টন / ফারায়েজ ক্যালকুলেটর (স্বামী/স্ত্রী, পুত্র ও কন্যা)</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs">মোট সম্পত্তি (শতাংশ/টাকা)</label>
                <input type="number" value={farTotal} onChange={(e) => setFarTotal(e.target.value)} className="w-full rounded-lg border px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs">জীবিত স্বামী / স্ত্রী</label>
                <select value={farSpouse} onChange={(e) => setFarSpouse(e.target.value as any)} className="w-full rounded-lg border px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <option value="wife">স্ত্রী (Wife)</option>
                  <option value="husband">স্বামী (Husband)</option>
                  <option value="none">কেউ নয়</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs">পুত্র (Sons)</label>
                <input type="number" min={0} value={farSons} onChange={(e) => setFarSons(Math.max(0, parseInt(e.target.value, 10) || 0))} className="w-full rounded-lg border px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs">কন্যা (Daughters)</label>
                <input type="number" min={0} value={farDaughters} onChange={(e) => setFarDaughters(Math.max(0, parseInt(e.target.value, 10) || 0))} className="w-full rounded-lg border px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                <div className="text-[11px] text-slate-500">স্বামী/স্ত্রীর অংশ</div>
                <div className="font-mono text-lg font-bold tabular-nums">{farCalc.spouseAmt.toFixed(2)}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                <div className="text-[11px] text-slate-500">প্রতি পুত্র পাবেন</div>
                <div className="font-mono text-lg font-bold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">{farCalc.eachSon.toFixed(2)}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                <div className="text-[11px] text-slate-500">প্রতি কন্যা পাবেন</div>
                <div className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{farCalc.eachDaughter.toFixed(2)}</div>
              </div>
            </div>
          </div>
        )}

        {calcTab === 'height_weight' && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">উচ্চতা ও ওজন কনভার্টার (Feet/Inch ↔ CM · KG ↔ Lbs · BMI)</h3>
            <div className="grid grid-cols-3 gap-3 max-w-md">
              <div><label className="text-xs">Feet</label><input type="number" value={htFeet} onChange={(e) => setHtFeet(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
              <div><label className="text-xs">Inches</label><input type="number" value={htInch} onChange={(e) => setHtInch(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
              <div><label className="text-xs">Weight (KG)</label><input type="number" value={wtKg} onChange={(e) => setWtKg(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800" /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border p-3 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"><div className="text-[11px] text-slate-500">Height (CM)</div><div className="font-mono text-lg font-bold tabular-nums">{totalCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl border p-3 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"><div className="text-[11px] text-slate-500">Weight (LBS)</div><div className="font-mono text-lg font-bold tabular-nums">{((parseFloat(wtKg) || 0) * 2.20462).toFixed(1)} lbs</div></div>
              <div className="rounded-xl border p-3 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"><div className="text-[11px] text-slate-500">BMI Score</div><div className="font-mono text-lg font-bold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">{bmi.toFixed(1)}</div></div>
            </div>
          </div>
        )}

        {calcTab === 'photocopy' && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Photocopy &amp; Print Billing Cost Calculator</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border p-3 space-y-1.5 dark:border-slate-700">
                <div className="font-semibold">B&amp;W Photocopy</div>
                <div className="flex gap-2">
                  <input type="number" value={copyBwPages} onChange={(e) => setCopyBwPages(parseInt(e.target.value, 10) || 0)} className="w-1/2 rounded border px-2 py-1 font-mono dark:bg-slate-800" placeholder="Pages" />
                  <input type="number" value={copyBwRate} onChange={(e) => setCopyBwRate(parseFloat(e.target.value) || 0)} className="w-1/2 rounded border px-2 py-1 font-mono dark:bg-slate-800" placeholder="Rate" />
                </div>
              </div>
              <div className="rounded-lg border p-3 space-y-1.5 dark:border-slate-700">
                <div className="font-semibold">Color Print Pages</div>
                <div className="flex gap-2">
                  <input type="number" value={copyColorPages} onChange={(e) => setCopyColorPages(parseInt(e.target.value, 10) || 0)} className="w-1/2 rounded border px-2 py-1 font-mono dark:bg-slate-800" />
                  <input type="number" value={copyColorRate} onChange={(e) => setCopyColorRate(parseFloat(e.target.value) || 0)} className="w-1/2 rounded border px-2 py-1 font-mono dark:bg-slate-800" />
                </div>
              </div>
              <div className="rounded-lg border p-3 space-y-1.5 dark:border-slate-700">
                <div className="font-semibold">Laminating / Binding</div>
                <div className="flex gap-2">
                  <input type="number" value={copyLaminate} onChange={(e) => setCopyLaminate(parseInt(e.target.value, 10) || 0)} className="w-1/2 rounded border px-2 py-1 font-mono dark:bg-slate-800" />
                  <input type="number" value={copyLamRate} onChange={(e) => setCopyLamRate(parseFloat(e.target.value) || 0)} className="w-1/2 rounded border px-2 py-1 font-mono dark:bg-slate-800" />
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-slate-950">
              <div className="text-xs text-slate-500">মোট বিল (Estimated Shop Total)</div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
                ৳ {toBanglaDigits(copyGrand)} টাকা ({copyGrand} BDT)
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Photoshop Shortcuts Cheat Sheet
  const scQ = shortcutSearch.trim().toLowerCase();
  const scList = PHOTOSHOP_SHORTCUTS.filter(
    (s) => !scQ || s.keys.toLowerCase().includes(scQ) || s.action.toLowerCase().includes(scQ)
  );
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Keyboard className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
          Adobe Photoshop &amp; Studio Shortcuts Cheat Sheet
        </h3>
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={shortcutSearch}
            onChange={(e) => setShortcutSearch(e.target.value)}
            placeholder="শর্টকাট খুঁজুন..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {scList.map((item) => (
          <div key={item.keys} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800">
            <span className="text-xs text-slate-700 dark:text-slate-200">{item.action}</span>
            <kbd className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F4C81] dark:border-slate-600 dark:bg-slate-900 dark:text-[#F4B400] shrink-0">
              {item.keys}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  );
};
