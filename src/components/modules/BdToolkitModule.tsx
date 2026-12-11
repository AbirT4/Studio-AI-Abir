import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  ImageDown,
  Languages,
  MessageCircle,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { BdToolkitTabId, JobCircularPrintData, PrintJobPayload } from '../../types/studio';
import {
  BIJOY_SAMPLE_UNICODE,
  bijoyToUnicode,
  unicodeToBijoy,
} from '../../utils/bijoyConverter';
import {
  convertGregorianToBanglaAndHijri,
  toBanglaDigits,
} from '../../utils/banglaDates';
import { calculateExactAge } from '../../utils/bdHelpers';
import {
  compressToTargetSize,
  imageToCanvas,
  loadImageElement,
} from '../../utils/imageProcessing';
import { JobCircularPrintableSheet } from '../print/StudioPrintableDocuments';

interface BdToolkitModuleProps {
  activeSubTab: BdToolkitTabId;
  onChangeSubTab: (tab: BdToolkitTabId) => void;
  onTriggerPrint: (payload: PrintJobPayload) => void;
}

interface CircularPostRow {
  id: string;
  postTitle: string;
  vacancies: string;
  gradeSalary: string;
  qualification: string;
}

export const BdToolkitModule: React.FC<BdToolkitModuleProps> = ({
  activeSubTab,
  onChangeSubTab,
  onTriggerPrint,
}) => {
  // ==================== 1. UNICODE <-> BIJOY CONVERTER ====================
  const [bijoyDirection, setBijoyDirection] = useState<'u2b' | 'b2u'>('u2b');
  const [converterInput, setConverterInput] = useState<string>(BIJOY_SAMPLE_UNICODE);
  const [copiedConverted, setCopiedConverted] = useState(false);

  const converterOutput = useMemo(() => {
    if (!converterInput.trim()) return '';
    return bijoyDirection === 'u2b'
      ? unicodeToBijoy(converterInput)
      : bijoyToUnicode(converterInput);
  }, [bijoyDirection, converterInput]);

  const handleSwapBijoyDirection = () => {
    const nextDir = bijoyDirection === 'u2b' ? 'b2u' : 'u2b';
    setConverterInput(converterOutput);
    setBijoyDirection(nextDir);
  };

  const handleCopyConverted = async () => {
    if (!converterOutput) return;
    await navigator.clipboard?.writeText(converterOutput).catch(() => {});
    setCopiedConverted(true);
    setTimeout(() => setCopiedConverted(false), 1800);
  };

  // ==================== 2. ENGLISH, BANGLA & HIJRI DATE CONVERTER ====================
  const [selectedIsoDate, setSelectedIsoDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [dobForEligibility, setDobForEligibility] = useState<string>('1998-08-15');
  const convertedDates = useMemo(
    () => convertGregorianToBanglaAndHijri(selectedIsoDate),
    [selectedIsoDate]
  );
  const ageAtDate = useMemo(
    () => calculateExactAge(dobForEligibility, selectedIsoDate),
    [dobForEligibility, selectedIsoDate]
  );

  // ==================== 3. WHATSAPP LINK & QR GENERATOR ====================
  const [waPhone, setWaPhone] = useState('01700000000');
  const [waText, setWaText] = useState(
    'আসসালামু আলাইকুম, আমি আপনাদের স্টুডিও থেকে পাসপোর্ট ছবি ও প্রিন্ট সার্ভিস নিতে চাই।'
  );
  const [waQrDataUrl, setWaQrDataUrl] = useState('');
  const [copiedWaLink, setCopiedWaLink] = useState(false);

  const waFinalUrl = useMemo(() => {
    const digits = waPhone.replace(/\D/g, '');
    let normalized = digits || '8801700000000';
    if (normalized.startsWith('01') && normalized.length === 11) {
      normalized = `88${normalized}`;
    } else if (normalized.startsWith('1') && normalized.length === 10) {
      normalized = `880${normalized}`;
    }
    const base = `https://wa.me/${normalized}`;
    return waText.trim() ? `${base}?text=${encodeURIComponent(waText.trim())}` : base;
  }, [waPhone, waText]);

  useEffect(() => {
    if (activeSubTab !== 'whatsapp') return;
    let active = true;
    void import('qrcode')
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(waFinalUrl, {
          width: 440,
          margin: 2,
          color: { dark: '#065F46', light: '#FFFFFF' },
        })
      )
      .then((url) => {
        if (active) setWaQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeSubTab, waFinalUrl]);

  // ==================== 4. JOB CIRCULAR MAKER ====================
  const [circOrg, setCircOrg] = useState('আবির ডিজিটাল স্টুডিও এন্ড কম্পিউটার');
  const [circAddress, setCircAddress] = useState('স্টেশন রোড, সদর, ঢাকা-১২০০');
  const [circMemo, setCircMemo] = useState('স্মারক নং: স্টুডিও/নিয়োগ/২০২৬/০৪');
  const [circDate, setCircDate] = useState(() =>
    convertGregorianToBanglaAndHijri(new Date().toISOString().slice(0, 10)).englishFormatted
  );
  const [circHeading, setCircHeading] = useState('জরুরী নিয়োগ বিজ্ঞপ্তি');
  const [circIntro, setCircIntro] = useState(
    'অত্র প্রতিষ্ঠানের ডিজিটাল সার্ভিস ও কম্পিউটার কম্পোজ শাখায় জরুরী ভিত্তিতে দক্ষ জনবল নিয়োগ দেওয়া হবে। আগ্রহী ও যোগ্য প্রার্থীদের নিকট থেকে আবেদনপত্র আহ্বান করা যাচ্ছে।'
  );
  const [circDeadline, setCircDeadline] = useState('৩০ ডিসেম্বর ২০২৬');
  const [circInstructions, setCircInstructions] = useState(
    'আগ্রহী প্রার্থীদের সদ্য তোলা ২ কপি পাসপোর্ট সাইজের ছবি, এনআইডি ফটোকপি, শিক্ষাগত যোগ্যতার সনদ ও পূর্ণাঙ্গ জীবনবৃত্তান্তসহ (CV) সরাসরি অফিসে অথবা ইমেইলে আবেদন করার জন্য অনুরোধ করা হলো।'
  );
  const [circColor, setCircColor] = useState('#0F4C81');
  const [circRows, setCircRows] = useState<CircularPostRow[]>([
    {
      id: 'r1',
      postTitle: 'কম্পিউটার অপারেটর ও গ্রাফিক্স ডিজাইনার',
      vacancies: '০২ জন',
      gradeSalary: 'আলোচনা সাপেক্ষে (১২,০০০–১৮,০০০/-)',
      qualification: 'এইচএসসি / স্নাতক; ফটোশপ, ইলাস্ট্রেটর ও দ্রুত বাংলা-ইংরেজি টাইপিং দক্ষতা।',
    },
    {
      id: 'r2',
      postTitle: 'অনলাইন সার্ভিস ও প্রিন্ট সহকারী',
      vacancies: '০১ জন',
      gradeSalary: '৯,০০০–১২,০০০/-',
      qualification: 'এসএসসি / এইচএসসি; অনলাইন ফরম পূরণ ও প্রিন্টার পরিচালনার প্রাথমিক অভিজ্ঞতা।',
    },
  ]);

  const addCircRow = () => {
    setCircRows((prev) => [
      ...prev,
      {
        id: `r-${Date.now()}`,
        postTitle: '',
        vacancies: '০১ জন',
        gradeSalary: 'আলোচনা সাপেক্ষে',
        qualification: '',
      },
    ]);
  };

  const circularPayload: JobCircularPrintData = {
    org: circOrg,
    address: circAddress,
    memo: circMemo,
    date: circDate,
    heading: circHeading,
    intro: circIntro,
    deadline: circDeadline,
    instructions: circInstructions,
    color: circColor,
    rows: circRows,
  };

  // ==================== 5. CONVERT MB TO KB IMAGE COMPRESSOR ====================
  const [compSourceUrl, setCompSourceUrl] = useState<string | null>(null);
  const [compOrigSizeKB, setCompOrigSizeKB] = useState<number>(0);
  const [compOrigDims, setCompOrigDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [compTargetKB, setCompTargetKB] = useState<number>(95);
  const [compDimPreset, setCompDimPreset] = useState<'original' | 'max1200' | '300x300' | '300x80'>('original');
  const [compResult, setCompResult] = useState<{
    dataUrl: string;
    sizeKB: number;
    quality: number;
    w: number;
    h: number;
  } | null>(null);
  const compInputRef = useRef<HTMLInputElement | null>(null);

  const runCompressor = async (
    srcUrl: string,
    targetKb: number,
    preset: 'original' | 'max1200' | '300x300' | '300x80'
  ) => {
    const img = await loadImageElement(srcUrl);
    let tw = img.naturalWidth;
    let th = img.naturalHeight;
    if (preset === 'max1200') {
      const ratio = Math.min(1, 1200 / Math.max(tw, th));
      tw = Math.max(1, Math.round(tw * ratio));
      th = Math.max(1, Math.round(th * ratio));
    } else if (preset === '300x300') {
      tw = 300;
      th = 300;
    } else if (preset === '300x80') {
      tw = 300;
      th = 80;
    }

    const canvas = imageToCanvas(img, Math.max(tw, th));
    const res = await compressToTargetSize(canvas, tw, th, targetKb * 1024);
    setCompResult({
      dataUrl: res.dataUrl,
      sizeKB: res.sizeKB,
      quality: res.quality,
      w: tw,
      h: th,
    });
  };

  const handleUploadForCompress = (files: FileList | null) => {
    if (!files || !files[0]) return;
    const file = files[0];
    setCompOrigSizeKB(Math.round((file.size / 1024) * 10) / 10);
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const img = await loadImageElement(reader.result);
        setCompOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
        setCompSourceUrl(reader.result);
        await runCompressor(reader.result, compTargetKB, compDimPreset);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (compSourceUrl && activeSubTab === 'compressor') {
      void runCompressor(compSourceUrl, compTargetKB, compDimPreset);
    }
  }, [compSourceUrl, compTargetKB, compDimPreset, activeSubTab]);

  return (
    <div className="space-y-4">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            বাংলাদেশ স্মার্ট স্টুডিও টুলকিট
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Unicode ↔ Bijoy · বাংলা-হিজরি তারিখ · হোয়াটসঅ্যাপ লিঙ্ক · নিয়োগ বিজ্ঞপ্তি · MB to KB কম্প্রেসর
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'bijoy', label: 'Unicode ↔ Bijoy', icon: Languages },
              { id: 'dates', label: 'তারিখ কনভার্টার', icon: Calendar },
              { id: 'whatsapp', label: 'WhatsApp লিঙ্ক', icon: MessageCircle },
              { id: 'circular', label: 'নিয়োগ বিজ্ঞপ্তি', icon: Briefcase },
              { id: 'compressor', label: 'MB to KB', icon: ImageDown },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0F4C81] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------------- 1. UNICODE <-> BIJOY CONVERTER ---------------- */}
      {activeSubTab === 'bijoy' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {bijoyDirection === 'u2b'
                  ? 'Unicode (Avro / অভ্র) → Bijoy ANSI (SutonnyMJ)'
                  : 'Bijoy ANSI (SutonnyMJ) → Unicode (Avro / অভ্র)'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSwapBijoyDirection}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
                Swap Direction
              </button>
              <button
                type="button"
                onClick={() => {
                  setBijoyDirection('u2b');
                  setConverterInput(BIJOY_SAMPLE_UNICODE);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Sample Text
              </button>
              <button
                type="button"
                onClick={() => setConverterInput('')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:border-slate-700 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {bijoyDirection === 'u2b'
                  ? 'ইউনিকোড বাংলা টেক্সট এখানে লিখুন বা পেস্ট করুন:'
                  : 'বিজয় ANSI (SutonnyMJ) টেক্সট এখানে পেস্ট করুন:'}
              </label>
              <textarea
                rows={9}
                value={converterInput}
                onChange={(e) => setConverterInput(e.target.value)}
                placeholder="বাংলা লেখা লিখুন..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {bijoyDirection === 'u2b'
                    ? 'রূপান্তরিত বিজয় (Bijoy ANSI — SutonnyMJ-তে পেস্ট করুন):'
                    : 'রূপান্তরিত ইউনিকোড বাংলা:'}
                </label>
                <button
                  type="button"
                  onClick={handleCopyConverted}
                  className="inline-flex items-center gap-1 rounded-md bg-[#0F4C81] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                >
                  {copiedConverted ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedConverted ? 'Copied!' : 'Copy Output'}
                </button>
              </div>
              <textarea
                rows={9}
                readOnly
                value={converterOutput}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-sm leading-relaxed text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 2. ENGLISH, BANGLA & HIJRI DATE CONVERTER ---------------- */}
      {activeSubTab === 'dates' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    তারিখ নির্বাচন করুন (Select English Date)
                  </label>
                  <input
                    type="date"
                    value={selectedIsoDate}
                    onChange={(e) => setSelectedIsoDate(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIsoDate(new Date().toISOString().slice(0, 10))}
                  className="rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
                >
                  আজকের তারিখ (Today)
                </button>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                বাংলা একাডেমি সংশোধিত পঞ্জিকা ও হিজরি উম্মুল কুরা অনুসারে হিসাবকৃত
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  ইংরেজি তারিখ (Gregorian)
                </div>
                <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                  {convertedDates.englishFormatted}
                </div>
                <div className="mt-1 text-xs font-medium text-[#0F4C81] dark:text-[#F4B400]">
                  {convertedDates.englishWeekday} · {convertedDates.banglaWeekday}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  বাংলা তারিখ (বঙ্গাব্দ)
                </div>
                <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                  {convertedDates.banglaFormatted}
                </div>
                <div className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  ঋতু: {convertedDates.banglaSeason} কাল
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  আরবি / হিজরি তারিখ (Hijri)
                </div>
                <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                  {convertedDates.hijriFormattedBn}
                </div>
                <div className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                  {convertedDates.hijriFormattedEn}
                </div>
              </div>
            </div>

            {/* Quick Age Calculator against selected date */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-700 dark:bg-slate-950/50">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    বয়স যাচাই (জন্ম তারিখ দিলে উপরের তারিখে বয়স দেখাবে)
                  </label>
                  <input
                    type="date"
                    value={dobForEligibility}
                    onChange={(e) => setDobForEligibility(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                {ageAtDate.isValid && (
                  <div className="font-mono text-sm font-bold tabular-nums text-[#0F4C81] dark:text-[#F4B400]">
                    {toBanglaDigits(ageAtDate.years)} বছর {toBanglaDigits(ageAtDate.months)} মাস{' '}
                    {toBanglaDigits(ageAtDate.days)} দিন ({ageAtDate.years}y {ageAtDate.months}m{' '}
                    {ageAtDate.days}d)
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 3. WHATSAPP LINK & QR GENERATOR ---------------- */}
      {activeSubTab === 'whatsapp' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
              হোয়াটসঅ্যাপ ডিরেক্ট চ্যাট লিঙ্ক তৈরি
            </h3>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                হোয়াটসঅ্যাপ নম্বর (017... অথবা +88017... লিখুন)
              </label>
              <input
                type="text"
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                placeholder="01712345678"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                প্রি-ফিল্ড মেসেজ (ঐচ্ছিক)
              </label>
              <textarea
                rows={3}
                value={waText}
                onChange={(e) => setWaText(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  'আসসালামু আলাইকুম, আমি পাসপোর্ট সাইজের ছবি ও প্রিন্ট অর্ডার করতে চাই।',
                  'Hello! Please send my NID scan / document file.',
                  'আমি নতুন চাকরির আবেদন ও CV তৈরি করতে চাচ্ছি।',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWaText(preset)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                  >
                    {preset.slice(0, 34)}...
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-[11px] font-semibold text-slate-500">তৈরিকৃত লিঙ্ক (Generated Link):</div>
              <div className="break-all font-mono text-xs text-[#0F4C81] dark:text-[#F4B400]">
                {waFinalUrl}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(waFinalUrl).catch(() => {});
                    setCopiedWaLink(true);
                    setTimeout(() => setCopiedWaLink(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                >
                  {copiedWaLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedWaLink ? 'Copied!' : 'Copy Link'}
                </button>
                <a
                  href={waFinalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Test Open WhatsApp
                </a>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-center dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              স্ক্যান করে হোয়াটসঅ্যাপ করুন (QR Code)
            </h3>
            {waQrDataUrl && (
              <div className="mx-auto inline-block rounded-xl border border-slate-200 bg-white p-3">
                <img src={waQrDataUrl} alt="WhatsApp QR Code" className="h-52 w-52" />
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              দোকানের ভিজিটিং কার্ড, পোস্টার বা ক্যাশ মেমোতে যুক্ত করতে QR কোড ডাউনলোড করুন।
            </p>
            {waQrDataUrl && (
              <button
                type="button"
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = waQrDataUrl;
                  a.download = `whatsapp-qr-${waPhone.replace(/\D/g, '') || 'studio'}.png`;
                  a.click();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download WhatsApp QR PNG
              </button>
            )}
          </div>
        </div>
      )}

      {/* ---------------- 4. JOB CIRCULAR MAKER ---------------- */}
      {activeSubTab === 'circular' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                নিয়োগ বিজ্ঞপ্তি তথ্য এডিটর
              </h3>
              <button
                type="button"
                onClick={() =>
                  onTriggerPrint({
                    type: 'circular-html',
                    circular: circularPayload,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
                Direct Print A4
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  প্রতিষ্ঠানের নাম
                </label>
                <input
                  type="text"
                  value={circOrg}
                  onChange={(e) => setCircOrg(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  ঠিকানা
                </label>
                <input
                  type="text"
                  value={circAddress}
                  onChange={(e) => setCircAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  স্মারক নং
                </label>
                <input
                  type="text"
                  value={circMemo}
                  onChange={(e) => setCircMemo(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  প্রকাশের তারিখ
                </label>
                <input
                  type="text"
                  value={circDate}
                  onChange={(e) => setCircDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  শিরোনাম (Heading)
                </label>
                <input
                  type="text"
                  value={circHeading}
                  onChange={(e) => setCircHeading(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  থিম রঙ
                </label>
                <div className="flex items-center gap-1.5 pt-1">
                  {['#0F4C81', '#065F46', '#991B1B', '#1E293B'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCircColor(hex)}
                      className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                        circColor === hex ? 'border-amber-400 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                বিজ্ঞপ্তির সূচনা বিবরণ
              </label>
              <textarea
                rows={2}
                value={circIntro}
                onChange={(e) => setCircIntro(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  পদের তালিকা ({circRows.length})
                </span>
                <button
                  type="button"
                  onClick={addCircRow}
                  className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Add Post
                </button>
              </div>
              <div className="space-y-2 max-h-60 overflow-auto pr-1">
                {circRows.map((row) => (
                  <div
                    key={row.id}
                    className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <div className="flex gap-1.5">
                      <input
                        placeholder="পদের নাম"
                        value={row.postTitle}
                        onChange={(e) =>
                          setCircRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, postTitle: e.target.value } : r
                            )
                          )
                        }
                        className="flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                      />
                      <input
                        placeholder="সংখ্যা"
                        value={row.vacancies}
                        onChange={(e) =>
                          setCircRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, vacancies: e.target.value } : r
                            )
                          )
                        }
                        className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCircRows((prev) => prev.filter((r) => r.id !== row.id))
                        }
                        className="text-red-500 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        placeholder="বেতন / গ্রেড"
                        value={row.gradeSalary}
                        onChange={(e) =>
                          setCircRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, gradeSalary: e.target.value } : r
                            )
                          )
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                      />
                      <input
                        placeholder="শিক্ষাগত যোগ্যতা"
                        value={row.qualification}
                        onChange={(e) =>
                          setCircRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, qualification: e.target.value } : r
                            )
                          )
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  আবেদন প্রক্রিয়া ও ঠিকানা
                </label>
                <textarea
                  rows={2}
                  value={circInstructions}
                  onChange={(e) => setCircInstructions(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  আবেদনের শেষ তারিখ
                </label>
                <input
                  type="text"
                  value={circDeadline}
                  onChange={(e) => setCircDeadline(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Live A4 নিয়োগ বিজ্ঞপ্তি প্রিভিউ
              </span>
              <button
                type="button"
                onClick={() =>
                  onTriggerPrint({
                    type: 'circular-html',
                    circular: circularPayload,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
                Print A4 Poster
              </button>
            </div>
            <div className="overflow-auto rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-slate-700 dark:bg-slate-950">
              <div className="mx-auto max-w-[794px] bg-white shadow-sm">
                <JobCircularPrintableSheet data={circularPayload} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 5. CONVERT MB TO KB IMAGE COMPRESSOR ---------------- */}
      {activeSubTab === 'compressor' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 pb-2.5 dark:border-slate-800">
              ছবির সাইজ কমান (Convert MB to Exact KB)
            </h3>

            <input
              ref={compInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleUploadForCompress(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => compInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
            >
              <ImageDown className="h-4 w-4 text-[#F4B400]" />
              {compSourceUrl ? 'Upload Another Image' : 'Upload Large Image (MB)'}
            </button>

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span>Target Max File Size</span>
                  <span className="font-mono font-bold text-[#0F4C81] dark:text-[#F4B400]">
                    &le; {compTargetKB} KB
                  </span>
                </div>
                <div className="mb-2 grid grid-cols-4 gap-1.5">
                  {[60, 100, 200, 300].map((kb) => (
                    <button
                      key={kb}
                      type="button"
                      onClick={() => setCompTargetKB(kb)}
                      className={`rounded-md border py-1 text-xs font-mono font-semibold cursor-pointer ${
                        compTargetKB === kb
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {kb} KB
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={20}
                  max={1000}
                  step={5}
                  value={compTargetKB}
                  onChange={(e) => setCompTargetKB(parseInt(e.target.value, 10))}
                  className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Dimension Mode
                </label>
                <select
                  value={compDimPreset}
                  onChange={(e) =>
                    setCompDimPreset(
                      e.target.value as 'original' | 'max1200' | '300x300' | '300x80'
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="original">Keep Original Pixel Resolution</option>
                  <option value="max1200">Optimize Web/Docs (Max 1200 px)</option>
                  <option value="300x300">Exact 300 × 300 px (Teletalk Photo)</option>
                  <option value="300x80">Exact 300 × 80 px (Teletalk Signature)</option>
                </select>
              </div>
            </div>

            {compResult && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2 dark:border-emerald-900/40 dark:bg-emerald-950/30">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <span>Original Size: {compOrigSizeKB} KB</span>
                  <span>New Size: {compResult.sizeKB} KB</span>
                </div>
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  {compOrigDims.w}×{compOrigDims.h} → {compResult.w}×{compResult.h} px · JPEG Q
                  {compResult.quality}%
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = compResult.dataUrl;
                    a.download = `compressed-${compResult.sizeKB}kb.jpg`;
                    a.click();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Download Compressed JPG ({compResult.sizeKB} KB)
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 border-b border-slate-100 pb-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:text-slate-200">
              Compressed Preview
            </div>
            {compResult ? (
              <div className="flex max-h-[460px] items-center justify-center overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
                <img
                  src={compResult.dataUrl}
                  alt="Compressed output"
                  className="max-h-[400px] max-w-full rounded object-contain shadow-sm"
                />
              </div>
            ) : (
              <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
                <ImageDown className="mb-2 h-8 w-8 text-[#0F4C81] dark:text-[#F4B400]" />
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  বড় MB সাইজের ছবি বা স্ক্যান আপলোড করে সহজেই নির্ধারিত KB সাইজে রূপান্তর করুন।
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
