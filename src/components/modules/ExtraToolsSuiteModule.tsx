import React, { Suspense, useEffect } from 'react';
import { ArrowLeft, Loader2, Wrench } from 'lucide-react';
import {
  CustomerProfile,
  ExtraToolId,
  PrintJobPayload,
} from '../../types/studio';
import { lazyWithRetry } from '../../utils/modulePreloader';

const ExtraToolsDailyAndPhoto = lazyWithRetry(() =>
  import('./ExtraToolsDailyAndPhoto').then((m) => ({
    default: m.ExtraToolsDailyAndPhoto,
  }))
);
const ExtraToolsOfficeAndCalc = lazyWithRetry(() =>
  import('./ExtraToolsOfficeAndCalc').then((m) => ({
    default: m.ExtraToolsOfficeAndCalc,
  }))
);

interface ExtraToolsSuiteModuleProps {
  activeTool: ExtraToolId;
  activePreset?: string;
  onSelectTool: (tool: ExtraToolId, preset?: string) => void;
  onBackToHome: () => void;
  customerProfiles: CustomerProfile[];
  onDeleteCustomerProfile: (id: string) => Promise<void>;
  onTriggerPrint: (payload: PrintJobPayload) => void;
}

const DAILY_PHOTO_IDS = new Set<ExtraToolId>([
  'tasbih',
  'voicewriter',
  'emergency',
  'prompthub',
  'livetv',
  'voterslip',
  'studiovault',
  'photonamedate',
  'signpad',
  'jointphoto',
  'imgconvert',
  'ocr',
  'barcode',
  'qrscanner',
]);

const TOOL_CATALOG: Array<{ id: ExtraToolId; label: string; group: string }> = [
  { id: 'tasbih', label: 'ডিজিটাল তাসবিহ', group: 'Trending' },
  { id: 'voicewriter', label: 'ভয়েস রাইটার', group: 'Trending' },
  { id: 'emergency', label: 'ইমার্জেন্সি নাম্বার', group: 'Trending' },
  { id: 'prompthub', label: 'মাস্টার শর্টকোড', group: 'Trending' },
  { id: 'livetv', label: 'লাইভ টিভি', group: 'Trending' },
  { id: 'voterslip', label: 'ভোটার স্লিপ কার্ড', group: 'Trending' },
  { id: 'studiovault', label: 'কাস্টমার ডাটাবেজ', group: 'Trending' },
  { id: 'photonamedate', label: 'Photo Name & Date', group: 'Photo & Sign' },
  { id: 'signpad', label: 'Sign Pad & Maker', group: 'Photo & Sign' },
  { id: 'jointphoto', label: 'Joint Photo', group: 'Photo & Sign' },
  { id: 'imgconvert', label: 'Image Converter', group: 'Photo & Sign' },
  { id: 'ocr', label: 'Image to Text', group: 'Photo & Sign' },
  { id: 'barcode', label: 'Barcode Gen', group: 'Code' },
  { id: 'qrscanner', label: 'QR/Bar Scanner', group: 'Code' },
  { id: 'cardmaker', label: 'Visiting/ID/Wedding Card', group: 'Office' },
  { id: 'docwriter', label: 'Document / Stamp Writer', group: 'Office' },
  { id: 'exceltable', label: 'Excel / Salary Sheet', group: 'Office' },
  { id: 'omr', label: 'OMR Sheet Gen', group: 'Office' },
  { id: 'phonetic', label: 'Phonetic / Banglish', group: 'Bangla' },
  { id: 'translator', label: 'EN/BN Translator', group: 'Bangla' },
  { id: 'waformatter', label: 'WhatsApp Formatter', group: 'Bangla' },
  { id: 'currency', label: 'USD to BDT', group: 'Calc' },
  { id: 'datewords', label: 'Date to Words', group: 'Calc' },
  { id: 'unitcalc', label: 'Land / ফারায়েজ / BMI', group: 'Calc' },
  { id: 'shortcuts', label: 'Photoshop Shortcuts', group: 'Guide' },
];

export const ExtraToolsSuiteModule: React.FC<ExtraToolsSuiteModuleProps> = ({
  activeTool,
  activePreset,
  onSelectTool,
  onBackToHome,
  customerProfiles,
  onDeleteCustomerProfile,
  onTriggerPrint,
}) => {
  const activeMeta = TOOL_CATALOG.find((t) => t.id === activeTool) || TOOL_CATALOG[0];
  const isDailyPhoto = DAILY_PHOTO_IDS.has(activeTool);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (isDailyPhoto) {
        void import('./ExtraToolsOfficeAndCalc');
      } else {
        void import('./ExtraToolsDailyAndPhoto');
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [isDailyPhoto]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home Hub
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Wrench className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
              {activeMeta.label}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              All-in-One Studio Utility Suite · {activeMeta.group}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300 hidden sm:inline">
            Quick Switch Tool:
          </label>
          <select
            value={activeTool}
            onChange={(e) => onSelectTool(e.target.value as ExtraToolId)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {TOOL_CATALOG.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.group}] {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex min-h-[220px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-6 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81] dark:text-[#F4B400]" />
            <span>{activeMeta.label} লোড হচ্ছে...</span>
          </div>
        }
      >
        {isDailyPhoto ? (
          <ExtraToolsDailyAndPhoto
            toolId={activeTool}
            customerProfiles={customerProfiles}
            onDeleteCustomerProfile={onDeleteCustomerProfile}
            onTriggerPrint={onTriggerPrint}
          />
        ) : (
          <ExtraToolsOfficeAndCalc
            toolId={activeTool}
            initialPreset={activePreset}
            onTriggerPrint={onTriggerPrint}
          />
        )}
      </Suspense>
    </div>
  );
};
