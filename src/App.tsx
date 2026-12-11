import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CreditCard,
  FileCheck2,
  FileText,
  FileUser,
  Files,
  Home,
  Languages,
  Loader2,
  LogIn,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Receipt,
  ScanLine,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  AdminPermissions,
  BdToolkitTabId,
  CloudUserInfo,
  CustomerProfile,
  ExtraToolId,
  FirebaseConfigData,
  FrontPageTabId,
  IncomingQrPayload,
  LiveAnnouncementConfig,
  LiveSiteConfig,
  MemberInviteRecord,
  ModuleId,
  NidOcrData,
  PdfToolTabId,
  PrintJobPayload,
  ProcessedPhotoAsset,
  ShopBrandingConfig,
  StudioNavigateOptions,
  UserAccessRecord,
  UserPresenceRecord,
  UtilityTabId,
} from './types/studio';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudioAccessGate } from './components/auth/StudioAccessGate';
import { FrontPageHubModule } from './components/modules/FrontPageHubModule';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_LIVE_SITE_CONFIG,
  EMPTY_STAFF_PERMISSIONS,
  deleteCustomerProfileFromCloud,
  ensureUserAndStudioDocs,
  fetchAllPresenceForAdminOnce,
  fetchAllUsersForAdminOnce,
  fetchCustomerProfilesFromCloud,
  fetchMemberInvitesScopedOnce,
  fetchPresenceForUidsOnce,
  fetchScopedUsersForStaffOnce,
  fetchUserAccessOnce,
  hasAnyAdminPermission,
  heartbeatUserPresence,
  isAdminEmail,
  isTransientOfflineError,
  loadStoredFirebaseConfig,
  markUserPresenceOffline,
  normalizeAdminPermissions,
  saveCustomerProfileToCloud,
  signInWithGoogleCloud,
  signOutCloud,
  subscribeAllPresenceForAdmin,
  subscribeAllUsersForAdmin,
  subscribeAuthChanges,
  subscribeLiveSiteConfig,
  subscribeMemberInvitesScoped,
  subscribePendingInviteClaim,
  subscribePresenceForUids,
  subscribeScopedUsersForStaff,
  subscribeUserAccess,
} from './utils/firebaseClient';
import { syncUserToSql } from './utils/geminiApiClient';
import {
  formatBytesCompact,
  getActivityContext,
  logSilentActivity,
  setActivityContext,
} from './utils/activityLogger';
import {
  getModuleImporter,
  lazyWithRetry,
  preloadModule,
  scheduleIdleModulePrefetch,
} from './utils/modulePreloader';

const FirebaseSettingsModal = lazyWithRetry(() =>
  import('./components/modals/FirebaseSettingsModal').then((m) => ({
    default: m.FirebaseSettingsModal,
  }))
);
const DirectPrintModal = lazyWithRetry(() =>
  import('./components/modals/DirectPrintModal').then((m) => ({
    default: m.DirectPrintModal,
  }))
);
const LiveUpdatePopupModal = lazyWithRetry(() =>
  import('./components/modals/LiveUpdatePopupModal').then((m) => ({
    default: m.LiveUpdatePopupModal,
  }))
);
const PrintPortalContent = lazyWithRetry(() =>
  import('./components/print/PrintPortalContent').then((m) => ({
    default: m.PrintPortalContent,
  }))
);

const PassportStudioModule = lazyWithRetry(getModuleImporter('passport'));
const BatchPassportModule = lazyWithRetry(getModuleImporter('batchphoto'));
const IdScannerModule = lazyWithRetry(getModuleImporter('idscanner'));
const A4DocumentScannerModule = lazyWithRetry(getModuleImporter('a4scanner'));
const TeletalkResizerModule = lazyWithRetry(getModuleImporter('teletalk'));
const ReadyDocTemplatesModule = lazyWithRetry(getModuleImporter('doctemplates'));
const HandwritingOcrModule = lazyWithRetry(getModuleImporter('handwritingocr'));
const LetterheadStudioModule = lazyWithRetry(getModuleImporter('letterhead'));
const PdfStudioModule = lazyWithRetry(getModuleImporter('pdftools'));
const BdToolkitModule = lazyWithRetry(getModuleImporter('bdtoolkit'));
const ShopUtilitiesModule = lazyWithRetry(getModuleImporter('utilities'));
const AiCreativeStudioModule = lazyWithRetry(getModuleImporter('aistudio'));
const ThreeStudioSceneModule = lazyWithRetry(getModuleImporter('showcase3d'));
const ExtraToolsSuiteModule = lazyWithRetry(getModuleImporter('extratools'));
const AdminControlPanelModule = lazyWithRetry(getModuleImporter('admin'));

function ModuleSuspenseFallback({ toolName }: { toolName?: string }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-[#0F4C81] dark:bg-slate-800 dark:text-[#F4B400]">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">
        {toolName ? `${toolName} লোড হচ্ছে...` : 'টুল লোড হচ্ছে...'}
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        অপেক্ষা করুন — হালকা ও দ্রুত ওয়ার্কস্পেস প্রস্তুত হচ্ছে
      </p>
      <div className="mt-5 grid w-full max-w-md grid-cols-3 gap-2.5 opacity-60">
        <div className="h-2.5 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
        <div className="h-2.5 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
        <div className="h-2.5 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}

function ModalSuspenseBadge({ label }: { label: string }) {
  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-800 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81] dark:text-[#F4B400]" />
        <span>{label}</span>
      </div>
    </div>
  );
}

const STORAGE_CUSTOMERS_KEY = 'abirstudio_customers_v1';
const STORAGE_SHOP_BRANDING_KEY = 'abirstudio_front_branding_v1';
const STORAGE_DISMISSED_UPDATE_KEY = 'abirstudio_dismissed_update_v1';

const DEFAULT_SHOP_BRANDING: ShopBrandingConfig = {
  shopName: 'ABIR STUDIO AI',
  tagline: 'স্মার্ট ডিজিটাল শপ ও ফটো স্টুডিও · Photo Studio, NID, Ready Docs, CV & Handwriting OCR',
  noticeText:
    'সকল পাসপোর্ট ও যৌথ ছবি, এনআইডি স্ক্যান, রেডিমেড ফর্ম, সিভি মেকার ও হ্যান্ডরাইটিং OCR এখন একসাথে ABIR STUDIO AI-তে দ্রুত ও সুরক্ষিতভাবে কাজ করে।',
  logoDataUrl: null,
};

function normalizeShopNameDefault(name?: string | null): string {
  const trimmed = (name || '').trim();
  if (
    !trimmed ||
    trimmed.startsWith('StudioJoly') ||
    trimmed === 'AbirStudio AI — স্মার্ট ডিজিটাল স্টুডিও' ||
    trimmed === 'AbirStudio AI - Digital Studio Suite'
  ) {
    return DEFAULT_SHOP_BRANDING.shopName;
  }
  return trimmed;
}

const NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'home',
    label: 'Front Page Hub',
    shortLabel: 'Home Hub',
    icon: Home,
  },
  {
    id: 'passport',
    label: 'Passport & Stamp AI',
    shortLabel: 'Passport',
    icon: Camera,
  },
  {
    id: 'batchphoto',
    label: 'Batch & Joint Photo',
    shortLabel: 'Batch Photo',
    icon: Users,
  },
  {
    id: 'idscanner',
    label: 'Smart ID Scanner Pro',
    shortLabel: 'ID Scan',
    icon: CreditCard,
  },
  {
    id: 'a4scanner',
    label: 'A4 Page Scanner',
    shortLabel: 'A4 Scan',
    icon: ScanLine,
  },
  {
    id: 'teletalk',
    label: 'Govt Job Resizer',
    shortLabel: 'Teletalk',
    icon: FileCheck2,
  },
  {
    id: 'doctemplates',
    label: 'Ready Docs & Forms',
    shortLabel: 'Docs',
    icon: Files,
  },
  {
    id: 'handwritingocr',
    label: 'Handwriting to Word',
    shortLabel: 'OCR Word',
    icon: PenTool,
  },
  {
    id: 'letterhead',
    label: 'Pad & Letterhead',
    shortLabel: 'Letterhead',
    icon: ScrollText,
  },
  {
    id: 'pdftools',
    label: 'PDF Studio (Img↔PDF)',
    shortLabel: 'PDF Tools',
    icon: FileText,
  },
  {
    id: 'bdtoolkit',
    label: 'Bangla & BD Toolkit',
    shortLabel: 'BD Toolkit',
    icon: Languages,
  },
  {
    id: 'utilities',
    label: 'CV, POS Memo & QR',
    shortLabel: 'Utilities',
    icon: Store,
  },
  {
    id: 'aistudio',
    label: 'AI Creative & Voice',
    shortLabel: 'AI Studio',
    icon: Sparkles,
  },
  {
    id: 'extratools',
    label: 'Office, Calc & Daily Hub',
    shortLabel: 'Extra Tools',
    icon: Wrench,
  },
  {
    id: 'showcase3d',
    label: '3D Studio Showcase',
    shortLabel: '3D Studio',
    icon: Box,
  },
];

interface SidebarNavEntry {
  key: string;
  moduleId: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  options?: StudioNavigateOptions;
  matchMode?: 'cv' | 'pos';
}

const SIDEBAR_CATEGORY_GROUPS: Array<{
  title: string;
  items: SidebarNavEntry[];
}> = [
  {
    title: 'Photo Studio',
    items: [
      { key: 'passport', moduleId: 'passport', label: 'Passport & Stamp AI', icon: Camera },
      { key: 'batchphoto', moduleId: 'batchphoto', label: 'Batch & Joint Photo', icon: Users },
      { key: 'teletalk', moduleId: 'teletalk', label: 'Govt Job Resizer', icon: FileCheck2 },
      { key: 'aistudio', moduleId: 'aistudio', label: 'AI Creative & Voice', icon: Sparkles },
    ],
  },
  {
    title: 'ID & Cards',
    items: [
      { key: 'idscanner', moduleId: 'idscanner', label: 'Smart ID Scanner Pro', icon: CreditCard },
      { key: 'a4scanner', moduleId: 'a4scanner', label: 'A4 Page Scanner', icon: ScanLine },
    ],
  },
  {
    title: 'Documents & OCR',
    items: [
      { key: 'doctemplates', moduleId: 'doctemplates', label: 'Ready Docs & Forms', icon: Files },
      {
        key: 'cvbuilder',
        moduleId: 'utilities',
        label: 'Smart CV Builder',
        icon: FileUser,
        options: { utilityTab: 'cv' },
        matchMode: 'cv',
      },
      { key: 'handwritingocr', moduleId: 'handwritingocr', label: 'Handwriting to Word', icon: PenTool },
      { key: 'letterhead', moduleId: 'letterhead', label: 'Pad & Letterhead', icon: ScrollText },
      { key: 'pdftools', moduleId: 'pdftools', label: 'PDF Studio (Img↔PDF)', icon: FileText },
    ],
  },
  {
    title: 'Shop & BD Tools',
    items: [
      { key: 'bdtoolkit', moduleId: 'bdtoolkit', label: 'Bangla & BD Toolkit', icon: Languages },
      {
        key: 'posmemo',
        moduleId: 'utilities',
        label: 'Cash Memo, Calc & QR',
        icon: Store,
        options: { utilityTab: 'pos' },
        matchMode: 'pos',
      },
      { key: 'extratools', moduleId: 'extratools', label: 'Office, Calc & Daily Hub', icon: Wrench },
      { key: 'showcase3d', moduleId: 'showcase3d', label: '3D Studio Showcase', icon: Box },
    ],
  },
];

const UTILITY_SUBTAB_LABELS: Record<UtilityTabId, string> = {
  cv: 'CV & Marriage Biodata Maker',
  calculators: 'Business & Loan Calculators',
  pos: 'Cash Memo & POS Receipt',
  qr: 'QR Code & vCard Studio',
};

const PDF_SUBTAB_LABELS: Record<PdfToolTabId, string> = {
  img2pdf: 'Image to PDF Builder',
  pdf2img: 'PDF to High-Res Image',
  compress: 'PDF & Image Size Compressor',
  merge_split: 'PDF Merge & Split',
};

const BD_SUBTAB_LABELS: Record<BdToolkitTabId, string> = {
  bijoy: 'Bijoy ↔ Unicode Converter',
  dates: 'Bengali Date & Age Tools',
  whatsapp: 'WhatsApp & Social Formatter',
  circular: 'Job Circular Designer',
  compressor: 'Document KB Compressor',
};

const EXTRA_TOOL_LABELS: Record<ExtraToolId, string> = {
  tasbih: 'Digital Tasbih & Prayer',
  voicewriter: 'Bangla Voice Writer',
  emergency: 'BD Emergency Contacts',
  prompthub: 'AI Prompt Library',
  livetv: 'Live TV & News Links',
  voterslip: 'Voter Slip & NID Info',
  studiovault: 'Customer Data Vault',
  photonamedate: 'Photo Name & Date Stamp',
  signpad: 'Signature Clean & Pad',
  jointphoto: 'Joint Passport Photo Maker',
  imgconvert: 'Image Format Converter',
  ocr: 'Image to Text (OCR)',
  barcode: 'Barcode & Label Generator',
  qrscanner: 'QR Code Scanner',
  cardmaker: 'Visiting & ID Card Maker',
  docwriter: 'Official Application Writer',
  exceltable: 'Sheet & Invoice Table',
  omr: 'OMR Answer Sheet Checker',
  phonetic: 'Avro Phonetic Typing',
  translator: 'Bangla ↔ English Translator',
  waformatter: 'WhatsApp Message Formatter',
  currency: 'Currency & Taka Words',
  datewords: 'Date in Words Converter',
  unitcalc: 'Land & Unit Calculator',
  shortcuts: 'Computer Keyboard Shortcuts',
};

function resolveActivityMeta(
  moduleId: ModuleId,
  utilitySubTab: UtilityTabId,
  pdfSubTab: PdfToolTabId,
  bdSubTab: BdToolkitTabId,
  extraToolId: ExtraToolId
): { moduleName: string; section: string } {
  if (moduleId === 'admin') {
    return { moduleName: 'Admin Control Panel', section: 'Admin Control Panel' };
  }
  const navMatch = NAV_ITEMS.find((item) => item.id === moduleId);
  const moduleName = navMatch ? navMatch.label : 'Front Page Hub';
  let section = moduleName;
  if (moduleId === 'utilities') {
    section = UTILITY_SUBTAB_LABELS[utilitySubTab] || moduleName;
  } else if (moduleId === 'pdftools') {
    section = PDF_SUBTAB_LABELS[pdfSubTab] || moduleName;
  } else if (moduleId === 'bdtoolkit') {
    section = BD_SUBTAB_LABELS[bdSubTab] || moduleName;
  } else if (moduleId === 'extratools') {
    section = EXTRA_TOOL_LABELS[extraToolId] || moduleName;
  }
  return { moduleName, section };
}

interface StudioHistorySnapshot {
  __abirstudio: true;
  moduleId: ModuleId;
  homeTab: FrontPageTabId;
  utilityTab: UtilityTabId;
  pdfTab: PdfToolTabId;
  bdTab: BdToolkitTabId;
  extraTool: ExtraToolId;
  extraPreset?: string;
}

const VALID_HOME_TABS: Record<FrontPageTabId, true> = {
  services: true,
  links: true,
  downloads: true,
  jobs: true,
};

function isValidModuleId(val: unknown): val is ModuleId {
  return (
    typeof val === 'string' &&
    (val === 'admin' || NAV_ITEMS.some((item) => item.id === val))
  );
}

function parseNavFromHash(hash: string): Partial<StudioHistorySnapshot> {
  const cleaned = (hash || '').replace(/^#\/?/, '').trim();
  if (!cleaned) return {};
  const [seg0, seg1] = cleaned.split('/');
  if (!isValidModuleId(seg0)) return {};

  const out: Partial<StudioHistorySnapshot> = { moduleId: seg0 };
  if (seg0 === 'home' && seg1 && seg1 in VALID_HOME_TABS) {
    out.homeTab = seg1 as FrontPageTabId;
  } else if (seg0 === 'utilities' && seg1 && seg1 in UTILITY_SUBTAB_LABELS) {
    out.utilityTab = seg1 as UtilityTabId;
  } else if (seg0 === 'pdftools' && seg1 && seg1 in PDF_SUBTAB_LABELS) {
    out.pdfTab = seg1 as PdfToolTabId;
  } else if (seg0 === 'bdtoolkit' && seg1 && seg1 in BD_SUBTAB_LABELS) {
    out.bdTab = seg1 as BdToolkitTabId;
  } else if (seg0 === 'extratools' && seg1 && seg1 in EXTRA_TOOL_LABELS) {
    out.extraTool = seg1 as ExtraToolId;
  }
  return out;
}

function sanitizeHistoryState(raw: unknown): Partial<StudioHistorySnapshot> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  if (obj.__abirstudio !== true) return {};

  const out: Partial<StudioHistorySnapshot> = {};
  if (isValidModuleId(obj.moduleId)) out.moduleId = obj.moduleId;
  if (typeof obj.homeTab === 'string' && obj.homeTab in VALID_HOME_TABS) {
    out.homeTab = obj.homeTab as FrontPageTabId;
  }
  if (typeof obj.utilityTab === 'string' && obj.utilityTab in UTILITY_SUBTAB_LABELS) {
    out.utilityTab = obj.utilityTab as UtilityTabId;
  }
  if (typeof obj.pdfTab === 'string' && obj.pdfTab in PDF_SUBTAB_LABELS) {
    out.pdfTab = obj.pdfTab as PdfToolTabId;
  }
  if (typeof obj.bdTab === 'string' && obj.bdTab in BD_SUBTAB_LABELS) {
    out.bdTab = obj.bdTab as BdToolkitTabId;
  }
  if (typeof obj.extraTool === 'string' && obj.extraTool in EXTRA_TOOL_LABELS) {
    out.extraTool = obj.extraTool as ExtraToolId;
  }
  if (typeof obj.extraPreset === 'string') {
    out.extraPreset = obj.extraPreset;
  }
  return out;
}

function readSnapshotFromWindow(rawState?: unknown): StudioHistorySnapshot {
  const defaults: StudioHistorySnapshot = {
    __abirstudio: true,
    moduleId: 'home',
    homeTab: 'services',
    utilityTab: 'cv',
    pdfTab: 'img2pdf',
    bdTab: 'bijoy',
    extraTool: 'tasbih',
  };
  const fromState = sanitizeHistoryState(
    rawState !== undefined ? rawState : typeof window !== 'undefined' ? window.history.state : null
  );
  if (fromState.moduleId) {
    return { ...defaults, ...fromState };
  }
  const fromHash =
    typeof window !== 'undefined' ? parseNavFromHash(window.location.hash) : {};
  return { ...defaults, ...fromHash };
}

function buildStudioHash(s: StudioHistorySnapshot): string {
  switch (s.moduleId) {
    case 'home':
      return s.homeTab === 'services' ? '#home' : `#home/${s.homeTab}`;
    case 'utilities':
      return `#utilities/${s.utilityTab}`;
    case 'pdftools':
      return `#pdftools/${s.pdfTab}`;
    case 'bdtoolkit':
      return `#bdtoolkit/${s.bdTab}`;
    case 'extratools':
      return `#extratools/${s.extraTool}`;
    default:
      return `#${s.moduleId}`;
  }
}

function getRouteKey(s: StudioHistorySnapshot): string {
  switch (s.moduleId) {
    case 'home':
      return `home:${s.homeTab}`;
    case 'utilities':
      return `utilities:${s.utilityTab}`;
    case 'pdftools':
      return `pdftools:${s.pdfTab}`;
    case 'bdtoolkit':
      return `bdtoolkit:${s.bdTab}`;
    case 'extratools':
      return `extratools:${s.extraTool}:${s.extraPreset || ''}`;
    default:
      return s.moduleId;
  }
}

export default function App() {
  const [initialNav] = useState<StudioHistorySnapshot>(() => readSnapshotFromWindow());
  const [activeModule, setActiveModule] = useState<ModuleId>(initialNav.moduleId);
  const [homeSubTab, setHomeSubTab] = useState<FrontPageTabId>(initialNav.homeTab);
  // Keep up to 5 recent non-home, non-3d tools mounted for fast switching while capping RAM
  const [recentTools, setRecentTools] = useState<ModuleId[]>([]);
  const [utilitySubTab, setUtilitySubTab] = useState<UtilityTabId>(initialNav.utilityTab);
  const [pdfSubTab, setPdfSubTab] = useState<PdfToolTabId>(initialNav.pdfTab);
  const [bdSubTab, setBdSubTab] = useState<BdToolkitTabId>(initialNav.bdTab);
  const [extraToolId, setExtraToolId] = useState<ExtraToolId>(initialNav.extraTool);
  const [extraToolPreset, setExtraToolPreset] = useState<string | undefined>(
    initialNav.extraPreset
  );

  // History coordination refs so browser Back/Forward & mobile Back key restore cleanly without duplicate pushes
  const isApplyingPopStateRef = useRef(false);
  const replaceHistoryOnNextSyncRef = useRef(true);
  const lastCommittedRouteKeyRef = useRef<string | null>(null);

  // Signal pre-boot guard in index.html that React mounted cleanly
  useEffect(() => {
    (window as any).__ABIR_APP_BOOTED__ = true;
  }, []);

  // Maintain bounded LRU (up to 5 recent tools) for instant 0ms switching back and forth
  useEffect(() => {
    if (activeModule === 'home' || activeModule === 'showcase3d') return;
    setRecentTools((prev) => {
      if (prev[0] === activeModule && prev.length <= 5) return prev;
      return [activeModule, ...prev.filter((id) => id !== activeModule)].slice(0, 5);
    });
  }, [activeModule]);

  const isToolMounted = (id: ModuleId) =>
    activeModule === id || recentTools.includes(id);

  const [shopBranding, setShopBranding] = useState<ShopBrandingConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SHOP_BRANDING_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SHOP_BRANDING,
          ...parsed,
          shopName: normalizeShopNameDefault(parsed?.shopName),
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_SHOP_BRANDING;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SHOP_BRANDING_KEY, JSON.stringify(shopBranding));
    } catch {
      // ignore
    }
  }, [shopBranding]);

  const handleNavigateModule = useCallback(
    (moduleId: ModuleId, options?: StudioNavigateOptions) => {
      preloadModule(moduleId);
      setActiveModule(moduleId);
      if (options?.utilityTab) setUtilitySubTab(options.utilityTab);
      if (options?.pdfTab) setPdfSubTab(options.pdfTab);
      if (options?.bdTab) setBdSubTab(options.bdTab);
      if (options?.extraTool) {
        setExtraToolId(options.extraTool);
        setExtraToolPreset(options.extraPreset);
      } else if (moduleId === 'extratools' && options?.extraPreset !== undefined) {
        setExtraToolPreset(options.extraPreset);
      }
      window.scrollTo(0, 0);
    },
    []
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('abirstudio_sidebar_hidden_v1') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('abirstudio_sidebar_hidden_v1', sidebarHidden ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sidebarHidden]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [importedCvPhoto, setImportedCvPhoto] = useState<string | null>(null);
  const [processedPhotos, setProcessedPhotos] = useState<ProcessedPhotoAsset[]>([]);
  const [incomingLetterheadQr, setIncomingLetterheadQr] = useState<IncomingQrPayload | null>(null);
  const [extractedNidOcr, setExtractedNidOcr] = useState<NidOcrData | null>(null);
  const [printJob, setPrintJob] = useState<PrintJobPayload | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const printPortalRef = useRef<HTMLDivElement | null>(null);

  // Firebase Auth + Role Access + Live Site Config state
  const [firebaseConfig] = useState<FirebaseConfigData | null>(() =>
    loadStoredFirebaseConfig()
  );
  const [cloudUser, setCloudUser] = useState<CloudUserInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userAccess, setUserAccess] = useState<UserAccessRecord | null>(null);
  const [accessLoading, setAccessLoading] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [liveSiteConfig, setLiveSiteConfig] = useState<LiveSiteConfig>(DEFAULT_LIVE_SITE_CONFIG);
  const [allUsersForAdmin, setAllUsersForAdmin] = useState<UserAccessRecord[]>([]);
  const [memberInvites, setMemberInvites] = useState<MemberInviteRecord[]>([]);
  const [adminUsersError, setAdminUsersError] = useState<string | null>(null);
  const [presenceByUid, setPresenceByUid] = useState<Record<string, UserPresenceRecord>>({});
  const [presenceError, setPresenceError] = useState<string | null>(null);
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [previewAnnouncement, setPreviewAnnouncement] = useState<LiveAnnouncementConfig | null>(
    null
  );
  const autoShownVersionRef = useRef<string | null>(null);
  const [firebaseModalOpen, setFirebaseModalOpen] = useState(false);

  const isOwner = Boolean(cloudUser && isAdminEmail(cloudUser.email));
  const staffRole: 'owner' | 'admin' | 'moderator' | null = isOwner
    ? 'owner'
    : userAccess?.approvalStatus === 'approved' &&
        (userAccess.role === 'admin' || userAccess.role === 'moderator')
      ? userAccess.role
      : null;
  const staffPermissions: AdminPermissions = isOwner
    ? DEFAULT_ADMIN_PERMISSIONS
    : staffRole === 'admin' || staffRole === 'moderator'
      ? normalizeAdminPermissions(userAccess?.adminPermissions, staffRole, false)
      : EMPTY_STAFF_PERMISSIONS;
  const isAdmin = Boolean(
    cloudUser && (isOwner || (staffRole !== null && hasAnyAdminPermission(staffPermissions)))
  );
  const canListUsers =
    isOwner ||
    staffPermissions.approveUsers ||
    staffPermissions.rejectBlockUsers ||
    staffPermissions.viewLivePresence ||
    staffPermissions.viewActivityLogs;
  const canViewPresence = isOwner || staffPermissions.viewLivePresence;
  const pendingUsersCount =
    isOwner || staffPermissions.approveUsers
      ? allUsersForAdmin.filter((u) => u.approvalStatus === 'pending').length +
        memberInvites.filter((inv) => inv.status === 'active').length
      : 0;
  const hasVerifiedAccess = Boolean(
    cloudUser &&
      (isOwner || (!accessLoading && userAccess?.approvalStatus === 'approved'))
  );

  const [customerProfiles, setCustomerProfiles] = useState<CustomerProfile[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOMERS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOMERS_KEY, JSON.stringify(customerProfiles));
    } catch {
      // ignore
    }
  }, [customerProfiles]);

  // Subscribe to persistent Firebase Auth changes
  useEffect(() => {
    return subscribeAuthChanges(
      (user) => {
        setCloudUser(user);
        setAuthLoading(false);
        if (user) {
          setRegistrationError(null);
          syncUserToSql().catch(() => {});
        } else {
          setUserAccess(null);
          setAccessLoading(false);
          setRegistrationError(null);
        }
      },
      (syncErr) => {
        if (!isTransientOfflineError(syncErr)) {
          setRegistrationError(syncErr.message || 'Could not register your account request.');
        }
      }
    );
  }, []);

  // Subscribe to signed-in user's live role & approval status
  useEffect(() => {
    if (!cloudUser) {
      setUserAccess(null);
      setAccessLoading(false);
      return;
    }
    setAccessLoading(true);
    return subscribeUserAccess(
      cloudUser,
      (record) => {
        setUserAccess(record);
        if (record.docExists !== false) {
          setRegistrationError(null);
        }
        setAccessLoading(false);
      },
      (err) => {
        if (!isTransientOfflineError(err)) {
          setRegistrationError(err.message || 'Could not sync approval status.');
        }
        setAccessLoading(false);
      }
    );
  }, [cloudUser]);

  // Subscribe to global live site configuration (features, branding, update popup) for all visitors
  useEffect(() => {
    return subscribeLiveSiteConfig((cfg) => {
      setLiveSiteConfig(cfg);
    });
  }, []);

  // Keep global branding synced from /siteConfig/main whenever admin updates it live
  useEffect(() => {
    if (!liveSiteConfig.updatedAt) return;
    setShopBranding((prev) => ({
      ...prev,
      shopName: normalizeShopNameDefault(liveSiteConfig.shopBranding.shopName || prev.shopName),
      tagline: liveSiteConfig.shopBranding.tagline || prev.tagline,
      noticeText: liveSiteConfig.shopBranding.noticeText ?? prev.noticeText,
    }));
  }, [
    liveSiteConfig.updatedAt,
    liveSiteConfig.shopBranding.shopName,
    liveSiteConfig.shopBranding.tagline,
    liveSiteConfig.shopBranding.noticeText,
  ]);

  // Auto-display live update popup when enabled by Admin
  useEffect(() => {
    const ann = liveSiteConfig.announcement;
    if (!ann.enabled || !ann.title.trim()) return;
    const versionKey = `${ann.versionId}_${ann.updatedAtIso}`;
    if (autoShownVersionRef.current === versionKey) return;

    let dismissedVersion = '';
    try {
      dismissedVersion = localStorage.getItem(STORAGE_DISMISSED_UPDATE_KEY) || '';
    } catch {
      // ignore
    }
    if (ann.alwaysShow || dismissedVersion !== ann.versionId) {
      autoShownVersionRef.current = versionKey;
      setPreviewAnnouncement(null);
      setAnnouncementModalOpen(true);
    }
  }, [liveSiteConfig.announcement]);

  // Auto-claim an active staff/owner Gmail invite live if the user is currently waiting on pending gate
  useEffect(() => {
    if (
      !cloudUser ||
      isOwner ||
      !userAccess ||
      userAccess.role !== 'user' ||
      userAccess.approvalStatus !== 'pending' ||
      Boolean(userAccess.managedByUid)
    ) {
      return;
    }
    return subscribePendingInviteClaim(cloudUser);
  }, [
    cloudUser,
    isOwner,
    userAccess?.role,
    userAccess?.approvalStatus,
    userAccess?.managedByUid,
  ]);

  // Subscribe to users & invites: Main Owner sees ALL; delegated Admin/Moderator sees ONLY self + members they added
  useEffect(() => {
    if (!isAdmin || !canListUsers || !cloudUser?.uid) {
      setAllUsersForAdmin([]);
      setMemberInvites([]);
      setAdminUsersError(null);
      return;
    }
    setAdminUsersError(null);
    const scopeUid = isOwner ? null : cloudUser.uid;
    const unsubUsers = isOwner
      ? subscribeAllUsersForAdmin(
          (list) => setAllUsersForAdmin(list),
          (err) => setAdminUsersError(err.message || 'Could not load approval waiting list.')
        )
      : subscribeScopedUsersForStaff(
          cloudUser.uid,
          (list) => setAllUsersForAdmin(list),
          (err) => setAdminUsersError(err.message || 'Could not load your member list.')
        );
    const unsubInvites = subscribeMemberInvitesScoped(
      scopeUid,
      (list) => setMemberInvites(list),
      () => {
        // Non-blocking fallback for invite stream
      }
    );
    return () => {
      unsubUsers();
      unsubInvites();
    };
  }, [isAdmin, canListUsers, isOwner, cloudUser?.uid]);

  const scopedPresenceUidKey = !cloudUser?.uid
    ? ''
    : Array.from(
        new Set([
          cloudUser.uid,
          ...allUsersForAdmin
            .filter(
              (u) =>
                !isAdminEmail(u.email) &&
                (u.uid === cloudUser.uid || (u.role === 'user' && u.managedByUid === cloudUser.uid))
            )
            .map((u) => u.uid),
        ])
      )
        .sort()
        .join('|');

  // Subscribe to live presence & 24h activity intervals (Owner sees all; Staff sees ONLY self + members they added)
  useEffect(() => {
    if (!isAdmin || !canViewPresence || !cloudUser?.uid) {
      setPresenceByUid({});
      setPresenceError(null);
      return;
    }
    setPresenceError(null);
    if (isOwner) {
      return subscribeAllPresenceForAdmin(
        (map) => setPresenceByUid(map),
        (err) => setPresenceError(err.message || 'Could not load user activity status.')
      );
    }
    const scopedUids = scopedPresenceUidKey ? scopedPresenceUidKey.split('|').filter(Boolean) : [cloudUser.uid];
    return subscribePresenceForUids(
      scopedUids,
      (map) => setPresenceByUid(map),
      (err) => setPresenceError(err.message || 'Could not load user activity status.')
    );
  }, [isAdmin, canViewPresence, isOwner, cloudUser?.uid, scopedPresenceUidKey]);

  // Live heartbeat & 24h session logging for verified / approved users
  useEffect(() => {
    if (!hasVerifiedAccess || !cloudUser) return;

    void heartbeatUserPresence(cloudUser);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void heartbeatUserPresence(cloudUser);
      }
    }, 30_000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void heartbeatUserPresence(cloudUser);
      }
    };

    const handlePageHide = () => {
      void markUserPresenceOffline(cloudUser);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [hasVerifiedAccess, cloudUser]);

  // Idle background preloading of core tool chunks after login so tool clicks open instantaneously
  useEffect(() => {
    if (!hasVerifiedAccess) return;
    return scheduleIdleModulePrefetch(isAdmin);
  }, [hasVerifiedAccess, isAdmin]);

  // Silent background activity context & module/section switch tracking (zero UI impact)
  const prevTrackedRouteRef = useRef<string | null>(null);
  useEffect(() => {
    if (!hasVerifiedAccess || !cloudUser) {
      setActivityContext(null);
      prevTrackedRouteRef.current = null;
      return;
    }

    const { moduleName, section } = resolveActivityMeta(
      activeModule,
      utilitySubTab,
      pdfSubTab,
      bdSubTab,
      extraToolId
    );

    setActivityContext({
      uid: cloudUser.uid,
      email: cloudUser.email || `${cloudUser.uid}@studio.local`,
      moduleId: activeModule,
      moduleName,
      section,
    });

    const routeKey = `${activeModule}|${section}`;
    const prevKey = prevTrackedRouteRef.current;
    prevTrackedRouteRef.current = routeKey;

    // Skip initial default 'home' mount and never track inside Admin Panel
    if (activeModule === 'admin') return;
    if (!prevKey && activeModule === 'home') return;

    logSilentActivity({
      category: 'tool_open',
      moduleId: activeModule,
      moduleName,
      section,
      actionTitle: section !== moduleName ? `Opened ${section}` : `Opened ${moduleName}`,
      details: `Section: ${section}`,
    });
  }, [
    hasVerifiedAccess,
    cloudUser,
    activeModule,
    utilitySubTab,
    pdfSubTab,
    bdSubTab,
    extraToolId,
  ]);

  // Silent capture of file uploads (input[type="file"] & drag-drop) and file downloads (<a download>)
  useEffect(() => {
    if (!hasVerifiedAccess || !cloudUser) return;

    const recordSelectedFiles = (files: FileList | null | undefined, sourceLabel: string) => {
      if (!files || files.length === 0) return;
      const ctx = getActivityContext();
      if (!ctx || ctx.moduleId === 'admin') return;

      const list = Array.from(files);
      const totalBytes = list.reduce((acc, f) => acc + (f.size || 0), 0);
      const first = list[0];
      const namesSummary =
        list.length === 1
          ? first.name || 'Unnamed file'
          : `${first.name || 'file'} (+${list.length - 1} more)`;
      const mimeSummary = first.type || (first.name?.split('.').pop()?.toUpperCase() || 'FILE');

      logSilentActivity({
        category: 'file_upload',
        actionTitle:
          list.length === 1
            ? `Uploaded file: ${first.name || 'file'}`
            : `Uploaded ${list.length} files`,
        details: `${sourceLabel} · ${list.map((f) => f.name).slice(0, 5).join(', ')} (${formatBytesCompact(totalBytes)})`,
        fileName: namesSummary,
        fileType: mimeSummary,
        fileSizeBytes: totalBytes,
      });
    };

    const handleFileInputChange = (e: Event) => {
      const target = e.target as HTMLInputElement | null;
      if (!target || target.tagName !== 'INPUT' || target.type !== 'file') return;
      recordSelectedFiles(target.files, 'File Picker');
    };

    const handleDropUpload = (e: DragEvent) => {
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        recordSelectedFiles(files, 'Drag & Drop');
      }
    };

    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function patchedAnchorClick(this: HTMLAnchorElement) {
      try {
        const dlName = (this.getAttribute('download') || this.download || '').trim();
        const ctx = getActivityContext();
        if (dlName && ctx && ctx.moduleId !== 'admin') {
          const ext = dlName.includes('.') ? dlName.split('.').pop()?.toUpperCase() || 'FILE' : 'FILE';
          logSilentActivity({
            category: 'export_download',
            actionTitle: `Downloaded: ${dlName}`,
            details: `Section: ${ctx.section}`,
            fileName: dlName,
            fileType: ext,
          });
        }
      } catch {
        // Silent
      }
      return origAnchorClick.apply(this);
    };

    document.addEventListener('change', handleFileInputChange, true);
    document.addEventListener('drop', handleDropUpload, true);

    return () => {
      document.removeEventListener('change', handleFileInputChange, true);
      document.removeEventListener('drop', handleDropUpload, true);
      HTMLAnchorElement.prototype.click = origAnchorClick;
    };
  }, [hasVerifiedAccess, cloudUser]);

  // Sync active module/sub-tab transitions with browser history (desktop Back/Forward & mobile Back key)
  useEffect(() => {
    if (!hasVerifiedAccess) {
      lastCommittedRouteKeyRef.current = null;
      replaceHistoryOnNextSyncRef.current = true;
      return;
    }

    const snapshot: StudioHistorySnapshot = {
      __abirstudio: true,
      moduleId: activeModule,
      homeTab: homeSubTab,
      utilityTab: utilitySubTab,
      pdfTab: pdfSubTab,
      bdTab: bdSubTab,
      extraTool: extraToolId,
      extraPreset: extraToolPreset,
    };
    const routeKey = getRouteKey(snapshot);
    const targetUrl =
      window.location.pathname + window.location.search + buildStudioHash(snapshot);

    if (isApplyingPopStateRef.current) {
      isApplyingPopStateRef.current = false;
      lastCommittedRouteKeyRef.current = routeKey;
      return;
    }

    if (replaceHistoryOnNextSyncRef.current || lastCommittedRouteKeyRef.current === null) {
      replaceHistoryOnNextSyncRef.current = false;
      lastCommittedRouteKeyRef.current = routeKey;
      try {
        window.history.replaceState(snapshot, '', targetUrl);
      } catch {
        // ignore restricted history environments
      }
      return;
    }

    if (routeKey !== lastCommittedRouteKeyRef.current) {
      lastCommittedRouteKeyRef.current = routeKey;
      try {
        window.history.pushState(snapshot, '', targetUrl);
      } catch {
        // ignore restricted history environments
      }
    }
  }, [
    hasVerifiedAccess,
    activeModule,
    homeSubTab,
    utilitySubTab,
    pdfSubTab,
    bdSubTab,
    extraToolId,
    extraToolPreset,
  ]);

  // Listen to browser Back/Forward & Android/iOS mobile hardware/gesture Back key (popstate)
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (!hasVerifiedAccess) return;
      const candidate = readSnapshotFromWindow(event.state);

      // Guard restricted/disabled destinations when navigating via history
      const blockedForUser =
        !isAdmin &&
        (candidate.moduleId === 'admin' ||
          liveSiteConfig.disabledModuleIds.includes(candidate.moduleId));

      const resolved: StudioHistorySnapshot = blockedForUser
        ? { ...candidate, moduleId: 'home', homeTab: 'services' }
        : candidate;

      if (blockedForUser) {
        isApplyingPopStateRef.current = false;
        replaceHistoryOnNextSyncRef.current = true;
      } else {
        isApplyingPopStateRef.current = true;
      }

      setMobileMenuOpen(false);
      setFirebaseModalOpen(false);
      setPrintModalOpen(false);
      setAnnouncementModalOpen(false);

      preloadModule(resolved.moduleId);
      setActiveModule(resolved.moduleId);
      setHomeSubTab(resolved.homeTab);
      setUtilitySubTab(resolved.utilityTab);
      setPdfSubTab(resolved.pdfTab);
      setBdSubTab(resolved.bdTab);
      setExtraToolId(resolved.extraTool);
      setExtraToolPreset(resolved.extraPreset);
      window.scrollTo(0, 0);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [hasVerifiedAccess, isAdmin, liveSiteConfig.disabledModuleIds]);

  // Protect disabled modules or admin-only view when config updates live
  useEffect(() => {
    if (activeModule === 'admin' && !isAdmin) {
      replaceHistoryOnNextSyncRef.current = true;
      setActiveModule('home');
      setHomeSubTab('services');
      return;
    }
    if (
      activeModule !== 'home' &&
      activeModule !== 'admin' &&
      !isAdmin &&
      liveSiteConfig.disabledModuleIds.includes(activeModule)
    ) {
      replaceHistoryOnNextSyncRef.current = true;
      setActiveModule('home');
      setHomeSubTab('services');
    }
  }, [activeModule, isAdmin, liveSiteConfig.disabledModuleIds]);

  const handleCloseAnnouncement = useCallback(() => {
    setAnnouncementModalOpen(false);
    if (!previewAnnouncement && liveSiteConfig.announcement.versionId) {
      try {
        localStorage.setItem(
          STORAGE_DISMISSED_UPDATE_KEY,
          liveSiteConfig.announcement.versionId
        );
      } catch {
        // ignore
      }
    }
    setPreviewAnnouncement(null);
  }, [previewAnnouncement, liveSiteConfig.announcement.versionId]);

  const isSidebarEntryAllowed = useCallback(
    (moduleId: ModuleId) =>
      moduleId === 'home' ||
      isAdmin ||
      !liveSiteConfig.disabledModuleIds.includes(moduleId),
    [isAdmin, liveSiteConfig.disabledModuleIds]
  );

  const isSidebarEntryActive = useCallback(
    (entry: SidebarNavEntry) => {
      if (activeModule !== entry.moduleId) return false;
      if (entry.matchMode === 'cv') return utilitySubTab === 'cv';
      if (entry.matchMode === 'pos') return utilitySubTab !== 'cv';
      return true;
    },
    [activeModule, utilitySubTab]
  );

  // Load saved customer profiles from Firestore when signed in
  useEffect(() => {
    if (!cloudUser?.uid) return;
    let active = true;
    fetchCustomerProfilesFromCloud(cloudUser.uid)
      .then((cloudList) => {
        if (!active || cloudList.length === 0) return;
        setCustomerProfiles((prev) => {
          const map = new Map<string, CustomerProfile>();
          for (const p of prev) map.set(p.id, p);
          for (const p of cloudList) map.set(p.id, p);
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

  const handleSaveCustomerProfile = async (
    profileData: Omit<CustomerProfile, 'id' | 'updatedAt'>
  ) => {
    const profile: CustomerProfile = {
      ...profileData,
      id: profileData.nidNo
        ? `nid_${profileData.nidNo.replace(/[^a-zA-Z0-9_-]/g, '')}`
        : `cust_${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    setCustomerProfiles((prev) => [
      profile,
      ...prev.filter((p) => p.id !== profile.id),
    ]);
    if (cloudUser?.uid) {
      await saveCustomerProfileToCloud(cloudUser.uid, profile).catch(() => {});
    }
  };

  const handleDeleteCustomerProfile = async (id: string) => {
    setCustomerProfiles((prev) => prev.filter((p) => p.id !== id));
    if (cloudUser?.uid) {
      await deleteCustomerProfileFromCloud(cloudUser.uid, id).catch(() => {});
    }
  };

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('abirstudio_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('abirstudio_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Execute direct print with exact @page size injection + lazy print portal & directPrint load
  const executeDirectPrint = useCallback(async (payload: PrintJobPayload, allowModalFallback: boolean) => {
    setPreparingPrint(true);
    try {
      let styleEl = document.getElementById('abirstudio-dynamic-page') as HTMLStyleElement | null;
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'abirstudio-dynamic-page';
        document.head.appendChild(styleEl);
      }

      if (payload.type === 'sheet-image' && payload.pageSize === '4R') {
        styleEl.textContent = '@page { size: 4in 6in; margin: 0; }';
      } else if (payload.type === 'sheet-image') {
        styleEl.textContent = '@page { size: A4 portrait; margin: 0; }';
      } else if (payload.type === 'letterhead-html' && payload.letterhead.paperSize === 'A5') {
        styleEl.textContent = '@page { size: A5 portrait; margin: 0; }';
      } else if (payload.type === 'letterhead-html') {
        styleEl.textContent = '@page { size: A4 portrait; margin: 0; }';
      } else {
        styleEl.textContent = '@page { size: A4 portrait; margin: 10mm; }';
      }

      const { printHtmlContentDirect, printSheetImageDirect } = await import(
        './utils/directPrint'
      );

      let openedNativeDialog = false;

      if (payload.type === 'sheet-image') {
        const res = await printSheetImageDirect(
          payload.dataUrl,
          payload.pageSize,
          payload.title
        );
        openedNativeDialog = res.openedNativeDialog;
      } else {
        // Wait for lazy PrintPortalContent chunk & React commit before cloning HTML
        for (let attempt = 0; attempt < 120; attempt++) {
          await new Promise<void>((resolve) =>
            attempt === 0
              ? requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
              : setTimeout(resolve, 40)
          );
          if (printPortalRef.current?.querySelector('[data-print-ready="1"]')) {
            break;
          }
        }
        const html = printPortalRef.current?.innerHTML || '';
        const docTitle =
          payload.type === 'cv-html'
            ? payload.template === 'biodata'
              ? 'Marriage Biodata'
              : 'Curriculum Vitae'
            : payload.type === 'letterhead-html'
            ? `${payload.letterhead.organizationName || 'Letterhead'} Pad`
            : payload.type === 'circular-html'
            ? payload.circular.heading || 'Job Circular'
            : payload.type === 'bd-form-html'
            ? payload.title
            : payload.type === 'ready-doc-html'
            ? payload.doc.title || 'Ready Document'
            : `Cash Memo #${payload.receipt.invoiceNo}`;
        const pageMarginMm =
          payload.type === 'letterhead-html' ||
          payload.type === 'circular-html' ||
          payload.type === 'bd-form-html' ||
          payload.type === 'ready-doc-html'
            ? 0
            : 10;

        if (html.trim()) {
          const res = await printHtmlContentDirect(html, docTitle, pageMarginMm);
          openedNativeDialog = res.openedNativeDialog;
        }
      }

      // Fallback to top-level window.print() if hidden iframe print did not open a native dialog
      if (!openedNativeDialog) {
        try {
          const t0 = performance.now();
          window.focus();
          window.print();
          if (performance.now() - t0 > 80) {
            openedNativeDialog = true;
          }
        } catch {
          // Ignore if sandboxed iframe suppresses window.print()
        }
      }

      // If embedded preview sandbox suppressed native print(), open Direct Print Studio Modal
      if (!openedNativeDialog && allowModalFallback) {
        setPrintModalOpen(true);
      }
    } finally {
      setPreparingPrint(false);
    }
  }, []);

  const handleTriggerPrint = useCallback(
    (payload: PrintJobPayload) => {
      const printTitle =
        payload.type === 'sheet-image'
          ? `${payload.title} (${payload.pageSize})`
          : payload.type === 'cv-html'
          ? payload.template === 'biodata'
            ? 'Marriage Biodata Print'
            : 'Curriculum Vitae Print'
          : payload.type === 'letterhead-html'
          ? `${payload.letterhead.organizationName || 'Letterhead'} Pad (${payload.letterhead.paperSize})`
          : payload.type === 'circular-html'
          ? payload.circular.heading || 'Job Circular Print'
          : payload.type === 'bd-form-html'
          ? payload.title
          : payload.type === 'ready-doc-html'
          ? payload.doc.title || 'Ready Document Print'
          : `Cash Memo #${payload.receipt.invoiceNo}`;
      logSilentActivity({
        category: 'print',
        actionTitle: `Printed: ${printTitle}`,
        details: `Print job type: ${payload.type}`,
      });
      setPrintJob(payload);
      void executeDirectPrint(payload, true);
    },
    [executeDirectPrint]
  );

  const registerProcessedPhoto = useCallback((dataUrl: string, label: string) => {
    if (!dataUrl || !dataUrl.startsWith('data:image')) return;
    setProcessedPhotos((prev) => {
      const filtered = prev.filter((p) => p.dataUrl !== dataUrl);
      const next: ProcessedPhotoAsset = {
        id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: label || 'Studio Photo',
        dataUrl,
        createdAt: new Date().toISOString(),
      };
      return [next, ...filtered].slice(0, 12);
    });
  }, []);

  const handleUseInCv = (dataUrl: string) => {
    registerProcessedPhoto(dataUrl, 'Studio Processed Photo');
    setImportedCvPhoto(dataUrl);
    handleNavigateModule('utilities', { utilityTab: 'cv' });
  };

  const activeAnnouncement = previewAnnouncement || liveSiteConfig.announcement;

  const handleGoogleSignInAction = async () => {
    setRegistrationError(null);
    const user = await signInWithGoogleCloud();
    setCloudUser(user);
    await syncUserToSql().catch(() => {});
  };

  const handleSignOutAction = async () => {
    if (cloudUser) {
      await markUserPresenceOffline(cloudUser).catch(() => {});
    }
    await signOutCloud();
    setCloudUser(null);
    setUserAccess(null);
    setRegistrationError(null);
    setAllUsersForAdmin([]);
    setPresenceByUid({});
    setPresenceError(null);
    replaceHistoryOnNextSyncRef.current = true;
    lastCommittedRouteKeyRef.current = null;
    setActiveModule('home');
    setHomeSubTab('services');
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {!hasVerifiedAccess ? (
        <StudioAccessGate
          authLoading={authLoading}
          accessLoading={accessLoading}
          cloudUser={cloudUser}
          userAccess={userAccess}
          registrationError={registrationError}
          shopName={shopBranding.shopName}
          tagline={shopBranding.tagline}
          liveSiteConfig={liveSiteConfig}
          hasActiveAnnouncement={Boolean(liveSiteConfig.announcement.enabled)}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onOpenAnnouncement={() => {
            setPreviewAnnouncement(null);
            setAnnouncementModalOpen(true);
          }}
          onGoogleSignIn={handleGoogleSignInAction}
          onSignOut={handleSignOutAction}
          onRefreshStatus={async () => {
            if (!cloudUser) return;
            setRegistrationError(null);
            await ensureUserAndStudioDocs(cloudUser);
            const rec = await fetchUserAccessOnce(cloudUser);
            setUserAccess(rec);
          }}
        />
      ) : (
      <>
      {/* SCREEN UI SHELL (Hidden during @media print) */}
      <div className="no-print flex min-h-screen min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Desktop Collapsible & Hideable Sidebar */}
        <aside
          className={`${
            sidebarHidden ? 'hidden' : 'hidden md:flex'
          } flex-col border-r border-slate-200/90 bg-white transition-[width] duration-200 ease-out dark:border-slate-800 dark:bg-slate-900 shrink-0 ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
          }`}
        >
          {/* Brand Crest (click returns to Front Page Hub) */}
          <div className="flex h-14 items-center justify-between border-b border-slate-200/90 px-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleNavigateModule('home')}
              className="studio-btn flex items-center gap-2.5 overflow-hidden text-left cursor-pointer rounded-lg py-0.5 pr-1"
              title="Go to Front Page Studio Hub"
            >
              {shopBranding.logoDataUrl ? (
                <img
                  src={shopBranding.logoDataUrl}
                  alt={shopBranding.shopName}
                  className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 object-contain bg-white p-0.5 shadow-2xs"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0F4C81] to-[#163D6B] text-sm font-bold text-[#F4B400] shadow-2xs">
                  AS
                </div>
              )}
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                    ABIR STUDIO AI
                  </div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Digital Shop Assistant
                  </div>
                </div>
              )}
            </button>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                className="studio-btn rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {sidebarCollapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSidebarHidden(true)}
                className="studio-btn rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                title="Hide left sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Categorized Navigation Items */}
          <nav className="studio-scroll flex-1 overflow-y-auto space-y-2.5 p-2.5">
            <button
              type="button"
              onMouseEnter={() => preloadModule('home')}
              onTouchStart={() => preloadModule('home')}
              onFocus={() => preloadModule('home')}
              onClick={() => handleNavigateModule('home')}
              title="Front Page Hub"
              className={`studio-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                activeModule === 'home'
                  ? 'bg-[#0F4C81] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/80 dark:hover:text-white'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            >
              <Home className={`h-4 w-4 shrink-0 ${activeModule === 'home' ? 'text-[#F4B400]' : ''}`} />
              {!sidebarCollapsed && <span className="truncate">Front Page Hub</span>}
            </button>

            {SIDEBAR_CATEGORY_GROUPS.map((group) => {
              const allowed = group.items.filter((entry) => isSidebarEntryAllowed(entry.moduleId));
              if (allowed.length === 0) return null;
              return (
                <div key={group.title} className="space-y-1">
                  {!sidebarCollapsed ? (
                    <div className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {group.title}
                    </div>
                  ) : (
                    <div className="mx-2 my-1 border-t border-slate-100 dark:border-slate-800" />
                  )}
                  {allowed.map((entry) => {
                    const Icon = entry.icon;
                    const isActive = isSidebarEntryActive(entry);
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onMouseEnter={() => preloadModule(entry.moduleId)}
                        onTouchStart={() => preloadModule(entry.moduleId)}
                        onFocus={() => preloadModule(entry.moduleId)}
                        onClick={() => handleNavigateModule(entry.moduleId, entry.options)}
                        title={entry.label}
                        className={`studio-btn flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-[#0F4C81] text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                        } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                            isActive ? 'text-[#F4B400] scale-105' : ''
                          }`}
                        />
                        {!sidebarCollapsed && <span className="truncate">{entry.label}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}

            {isAdmin && (
              <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onMouseEnter={() => preloadModule('admin')}
                  onTouchStart={() => preloadModule('admin')}
                  onFocus={() => preloadModule('admin')}
                  onClick={() => handleNavigateModule('admin')}
                  title={staffRole === 'moderator' ? 'Moderator Control Panel' : 'Admin Control Panel'}
                  className={`studio-btn flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                    activeModule === 'admin'
                      ? 'bg-[#0F4C81] text-white shadow-xs'
                      : 'bg-amber-50/90 text-[#0F4C81] hover:bg-amber-100 dark:bg-amber-950/30 dark:text-[#F4B400] dark:hover:bg-amber-950/50'
                  } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ShieldCheck
                      className={`h-4 w-4 shrink-0 ${
                        activeModule === 'admin'
                          ? 'text-[#F4B400]'
                          : 'text-[#0F4C81] dark:text-[#F4B400]'
                      }`}
                    />
                    {!sidebarCollapsed && (
                      <span className="truncate">
                        {staffRole === 'moderator' ? 'Moderator Panel' : 'Admin Panel'}
                      </span>
                    )}
                  </span>
                  {!sidebarCollapsed && pendingUsersCount > 0 && (
                    <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-950 tabular-nums">
                      {pendingUsersCount}
                    </span>
                  )}
                </button>
              </div>
            )}
          </nav>

          {/* Sidebar Settings & Cloud Sync Footer */}
          <div className="border-t border-slate-200 p-2.5 space-y-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFirebaseModalOpen(true)}
              title="Firebase Cloud & Account Settings"
              className={`flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap ${
                sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            >
              {cloudUser ? (
                <Cloud className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Settings className="h-4 w-4 shrink-0 text-[#0F4C81] dark:text-[#F4B400]" />
              )}
              {!sidebarCollapsed && (
                <span className="truncate">
                  {cloudUser ? 'Cloud Synced' : 'Cloud Sign-In'}
                </span>
              )}
            </button>

            {!sidebarCollapsed && (
              <div className="px-1 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="font-medium text-slate-700 dark:text-slate-300">
                  ABIR STUDIO AI · BD Shop Suite
                </div>
                <div className="mt-0.5">100% Free AI · 300 DPI · A4 &amp; Word</div>
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="studio-overlay-enter fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="studio-drawer-enter relative z-10 flex w-72 max-w-[85vw] flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl">
              <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  ABIR STUDIO AI
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="studio-btn rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="studio-scroll flex-1 overflow-y-auto space-y-2.5 p-3">
                <button
                  type="button"
                  onTouchStart={() => preloadModule('home')}
                  onClick={() => {
                    handleNavigateModule('home');
                    setMobileMenuOpen(false);
                  }}
                  className={`studio-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold ${
                    activeModule === 'home'
                      ? 'bg-[#0F4C81] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <Home className={`h-4 w-4 ${activeModule === 'home' ? 'text-[#F4B400]' : ''}`} />
                  <span>Front Page Hub</span>
                </button>

                {SIDEBAR_CATEGORY_GROUPS.map((group) => {
                  const allowed = group.items.filter((entry) =>
                    isSidebarEntryAllowed(entry.moduleId)
                  );
                  if (allowed.length === 0) return null;
                  return (
                    <div key={group.title} className="space-y-1">
                      <div className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {group.title}
                      </div>
                      {allowed.map((entry) => {
                        const Icon = entry.icon;
                        const isActive = isSidebarEntryActive(entry);
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            onTouchStart={() => preloadModule(entry.moduleId)}
                            onClick={() => {
                              handleNavigateModule(entry.moduleId, entry.options);
                              setMobileMenuOpen(false);
                            }}
                            className={`studio-btn flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium ${
                              isActive
                                ? 'bg-[#0F4C81] text-white shadow-xs'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Icon className={`h-4 w-4 ${isActive ? 'text-[#F4B400]' : ''}`} />
                            <span>{entry.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
                {isAdmin && (
                  <button
                    type="button"
                    onTouchStart={() => preloadModule('admin')}
                    onClick={() => {
                      handleNavigateModule('admin');
                      setMobileMenuOpen(false);
                    }}
                    className={`studio-btn mt-2 flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-bold ${
                      activeModule === 'admin'
                        ? 'bg-[#0F4C81] text-white shadow-xs'
                        : 'bg-amber-50 text-[#0F4C81] dark:bg-amber-950/40 dark:text-[#F4B400]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <ShieldCheck className="h-4 w-4" />
                      <span>
                        {staffRole === 'moderator'
                          ? 'Moderator Control Panel'
                          : 'Admin Control Panel'}
                      </span>
                    </span>
                    {pendingUsersCount > 0 && (
                      <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-950 tabular-nums">
                        {pendingUsersCount}
                      </span>
                    )}
                  </button>
                )}
              </nav>
              <div className="border-t border-slate-200 p-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setFirebaseModalOpen(true);
                  }}
                  className="studio-btn flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Settings className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                  <span>{cloudUser ? 'Cloud Sync Settings' : 'Firebase Settings'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 px-3 sm:px-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="studio-btn rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarHidden((h) => !h)}
                title={sidebarHidden ? 'Show left sidebar' : 'Hide left sidebar'}
                aria-label={sidebarHidden ? 'Show left sidebar' : 'Hide left sidebar'}
                className="studio-btn hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer shrink-0"
              >
                {sidebarHidden ? (
                  <PanelLeftOpen className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
                {sidebarHidden && <span className="hidden lg:inline">Show Menu</span>}
              </button>
              <button
                type="button"
                onClick={() => handleNavigateModule('home')}
                className="truncate font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 transition-colors hover:text-[#0F4C81] dark:text-white dark:hover:text-[#F4B400] cursor-pointer text-left"
              >
                {shopBranding.shopName || 'ABIR STUDIO AI'}
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeModule !== 'home' && (
                <button
                  type="button"
                  onClick={() => handleNavigateModule('home')}
                  className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
                  <span className="hidden sm:inline">All Tools Home</span>
                </button>
              )}

              {liveSiteConfig.announcement.enabled && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewAnnouncement(null);
                    setAnnouncementModalOpen(true);
                  }}
                  title="View latest studio updates"
                  className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Updates</span>
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onMouseEnter={() => preloadModule('admin')}
                  onTouchStart={() => preloadModule('admin')}
                  onClick={() => handleNavigateModule('admin')}
                  className={`studio-btn inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    activeModule === 'admin'
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                      : 'border-[#0F4C81]/30 bg-sky-50 text-[#0F4C81] hover:bg-sky-100 dark:border-[#F4B400]/40 dark:bg-slate-800 dark:text-[#F4B400]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {staffRole === 'moderator' ? 'Moderator Panel' : 'Admin Panel'}
                  </span>
                  {pendingUsersCount > 0 && (
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-950 tabular-nums">
                      {pendingUsersCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setFirebaseModalOpen(true)}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {cloudUser ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="hidden sm:inline max-w-[120px] truncate">
                      {cloudUser.displayName || 'Synced'}
                    </span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
                    <span className="hidden sm:inline">Sign In</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onMouseEnter={() => preloadModule('utilities')}
                onTouchStart={() => preloadModule('utilities')}
                onClick={() => handleNavigateModule('utilities', { utilityTab: 'pos' })}
                className="studio-btn hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Receipt className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
                Quick Cash Memo
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label="Toggle color theme"
                className="studio-btn inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 cursor-pointer"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Active Module Viewport (on-demand lazy mount + state preservation across switches) */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 p-3 sm:p-5">
            {isAdmin && pendingUsersCount > 0 && activeModule !== 'admin' && (
              <div className="studio-panel-enter mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-xs dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
                <div className="flex items-center gap-2.5 font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F4C81] dark:text-[#F4B400]" />
                  <span>
                    নতুন {pendingUsersCount} জন ইউজার অ্যাক্সেস অনুমোদনের অপেক্ষায় আছেন (Waiting List)।
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleNavigateModule('admin')}
                  className="studio-btn rounded-lg bg-[#0F4C81] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
                >
                  Admin Panel-এ দেখুন ও Approve করুন
                </button>
              </div>
            )}

            <div className={activeModule === 'home' ? 'block studio-panel-enter' : 'hidden'}>
              <ErrorBoundary>
                <Suspense fallback={<ModuleSuspenseFallback toolName="Front Page Hub" />}>
                  <FrontPageHubModule
                    shopBranding={shopBranding}
                    onUpdateShopBranding={setShopBranding}
                    onNavigateModule={handleNavigateModule}
                    onTriggerPrint={handleTriggerPrint}
                    darkMode={darkMode}
                    onToggleDarkMode={() => setDarkMode((d) => !d)}
                    liveSiteConfig={liveSiteConfig}
                    isAdmin={isAdmin}
                    onOpenAdminPanel={() => handleNavigateModule('admin')}
                    activeHomeTab={homeSubTab}
                    onChangeHomeTab={setHomeSubTab}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>

            {isToolMounted('passport') && (
              <div className={activeModule === 'passport' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Passport & Stamp AI" />}>
                    <PassportStudioModule
                      onTriggerPrint={handleTriggerPrint}
                      onUseInCv={handleUseInCv}
                      onRegisterProcessedPhoto={registerProcessedPhoto}
                      onOpenTeletalkTool={() => handleNavigateModule('teletalk')}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('batchphoto') && (
              <div className={activeModule === 'batchphoto' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Batch Passport & Joint Photo" />}>
                    <BatchPassportModule
                      onTriggerPrint={handleTriggerPrint}
                      onUseInCv={handleUseInCv}
                      onRegisterProcessedPhoto={registerProcessedPhoto}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('idscanner') && (
              <div className={activeModule === 'idscanner' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Smart ID Scanner Pro" />}>
                    <IdScannerModule
                      onTriggerPrint={handleTriggerPrint}
                      onNidExtractedToCv={(ocr) => {
                        setExtractedNidOcr(ocr);
                        handleNavigateModule('utilities', { utilityTab: 'cv' });
                      }}
                      onSaveCustomerProfile={(ocr) => {
                        handleSaveCustomerProfile({
                          fullName: ocr.nameEn || ocr.nameBn || 'NID Customer',
                          fatherName: ocr.fatherName,
                          motherName: ocr.motherName,
                          dob: ocr.dob,
                          nidNo: ocr.nidNo,
                          phone: '',
                          address: ocr.address,
                          bloodGroup: ocr.bloodGroup,
                        });
                      }}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('a4scanner') && (
              <div className={activeModule === 'a4scanner' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="A4 Page Scanner" />}>
                    <A4DocumentScannerModule onTriggerPrint={handleTriggerPrint} />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('teletalk') && (
              <div className={activeModule === 'teletalk' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Govt Job Resizer" />}>
                    <TeletalkResizerModule onTriggerPrint={handleTriggerPrint} />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('doctemplates') && (
              <div className={activeModule === 'doctemplates' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Ready-Made Document & Form Templates" />}>
                    <ReadyDocTemplatesModule
                      customerProfiles={customerProfiles}
                      onTriggerPrint={handleTriggerPrint}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('handwritingocr') && (
              <div className={activeModule === 'handwritingocr' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Handwriting-to-Word OCR" />}>
                    <HandwritingOcrModule onTriggerPrint={handleTriggerPrint} />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('letterhead') && (
              <div className={activeModule === 'letterhead' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Pad & Letterhead" />}>
                    <LetterheadStudioModule
                      cloudUser={cloudUser}
                      onTriggerPrint={handleTriggerPrint}
                      incomingQrLayer={incomingLetterheadQr}
                      onOpenQrGenerator={() =>
                        handleNavigateModule('utilities', { utilityTab: 'qr' })
                      }
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('pdftools') && (
              <div className={activeModule === 'pdftools' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="PDF Studio" />}>
                    <PdfStudioModule
                      activeSubTab={pdfSubTab}
                      onChangeSubTab={setPdfSubTab}
                      onTriggerPrint={handleTriggerPrint}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('bdtoolkit') && (
              <div className={activeModule === 'bdtoolkit' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Bangla & BD Toolkit" />}>
                    <BdToolkitModule
                      activeSubTab={bdSubTab}
                      onChangeSubTab={setBdSubTab}
                      onTriggerPrint={handleTriggerPrint}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('utilities') && (
              <div className={activeModule === 'utilities' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="CV, POS Memo & QR" />}>
                    <ShopUtilitiesModule
                      activeSubTab={utilitySubTab}
                      onChangeSubTab={setUtilitySubTab}
                      importedCvPhoto={importedCvPhoto}
                      processedPhotos={processedPhotos}
                      onTriggerPrint={handleTriggerPrint}
                      onAddQrToLetterhead={(qr) => {
                        setIncomingLetterheadQr(qr);
                        handleNavigateModule('letterhead');
                      }}
                      cloudUser={cloudUser}
                      isFirebaseConfigured={Boolean(firebaseConfig)}
                      onOpenFirebaseSettings={() => setFirebaseModalOpen(true)}
                      incomingOcrData={extractedNidOcr}
                      customerProfiles={customerProfiles}
                      onSaveCustomerProfile={handleSaveCustomerProfile}
                      onDeleteCustomerProfile={handleDeleteCustomerProfile}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('aistudio') && (
              <div className={activeModule === 'aistudio' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="AI Creative & Voice" />}>
                    <AiCreativeStudioModule
                      cloudUser={cloudUser}
                      onUseImageInCv={handleUseInCv}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isToolMounted('extratools') && (
              <div className={activeModule === 'extratools' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Office, Calc & Daily Hub" />}>
                    <ExtraToolsSuiteModule
                      activeTool={extraToolId}
                      activePreset={extraToolPreset}
                      onSelectTool={(tool, preset) => {
                        setExtraToolId(tool);
                        setExtraToolPreset(preset);
                      }}
                      onBackToHome={() => handleNavigateModule('home')}
                      customerProfiles={customerProfiles}
                      onDeleteCustomerProfile={handleDeleteCustomerProfile}
                      onTriggerPrint={handleTriggerPrint}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {activeModule === 'showcase3d' && (
              <div className="studio-panel-enter">
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="3D Studio Showcase" />}>
                    <ThreeStudioSceneModule />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}

            {isAdmin && isToolMounted('admin') && (
              <div className={activeModule === 'admin' ? 'block studio-panel-enter' : 'hidden'}>
                <ErrorBoundary>
                  <Suspense fallback={<ModuleSuspenseFallback toolName="Admin Control Panel" />}>
                    <AdminControlPanelModule
                      adminUid={cloudUser?.uid || ''}
                      adminEmail={cloudUser?.email || ''}
                      isOwner={isOwner}
                      staffRole={staffRole || 'moderator'}
                      staffPermissions={staffPermissions}
                      users={allUsersForAdmin}
                      memberInvites={memberInvites}
                      usersError={adminUsersError}
                      presenceByUid={presenceByUid}
                      presenceError={presenceError}
                      liveConfig={liveSiteConfig}
                      onPreviewAnnouncement={(draft) => {
                        setPreviewAnnouncement(draft);
                        setAnnouncementModalOpen(true);
                      }}
                      onRefreshUsers={async () => {
                        const staffUid = cloudUser?.uid || '';
                        const scopedUids = scopedPresenceUidKey
                          ? scopedPresenceUidKey.split('|').filter(Boolean)
                          : staffUid
                          ? [staffUid]
                          : [];
                        const [list, invites, presenceMap] = await Promise.all([
                          canListUsers
                            ? isOwner
                              ? fetchAllUsersForAdminOnce()
                              : fetchScopedUsersForStaffOnce(staffUid)
                            : Promise.resolve([]),
                          canListUsers
                            ? fetchMemberInvitesScopedOnce(isOwner ? null : staffUid)
                            : Promise.resolve([]),
                          canViewPresence
                            ? isOwner
                              ? fetchAllPresenceForAdminOnce()
                              : fetchPresenceForUidsOnce(scopedUids)
                            : Promise.resolve({}),
                        ]);
                        setAllUsersForAdmin(list);
                        setMemberInvites(invites);
                        setPresenceByUid(presenceMap);
                        setAdminUsersError(null);
                        setPresenceError(null);
                      }}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}
          </main>

          {/* Global Studio Copyright & Contact Footer */}
          <footer className="border-t border-slate-200 bg-white/90 px-4 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
            <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
              <div className="font-semibold tracking-wide text-slate-800 dark:text-slate-100">
                ALL RIGHTS RESERVED &ldquo;ABIR STUDIO AI&rdquo; 2027
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                <a
                  href="https://wa.me/8801824221511"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp: 01824221511</span>
                </a>
                <span className="hidden text-slate-300 sm:inline dark:text-slate-700">|</span>
                <a
                  href="mailto:gfx.rabiul@gmail.com"
                  className="inline-flex items-center gap-1.5 font-medium text-[#0F4C81] hover:underline dark:text-[#F4B400]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Mail: gfx.rabiul@gmail.com</span>
                </a>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Non-blocking Print Preparation Indicator */}
      {preparingPrint && (
        <div className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-xl border border-[#0F4C81]/30 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81] dark:text-[#F4B400]" />
          <span>প্রিন্ট ডকুমেন্ট প্রস্তুত হচ্ছে...</span>
        </div>
      )}

      {/* Firebase Account & Google Sign-In Modal (Lazy loaded on open) */}
      {firebaseModalOpen && (
        <Suspense fallback={<ModalSuspenseBadge label="সেটিংস লোড হচ্ছে..." />}>
          <FirebaseSettingsModal
            open={firebaseModalOpen}
            onClose={() => setFirebaseModalOpen(false)}
            config={firebaseConfig}
            cloudUser={cloudUser}
            isAdmin={isAdmin}
            onGoogleSignIn={handleGoogleSignInAction}
            onSignOut={handleSignOutAction}
          />
        </Suspense>
      )}

      {/* Direct Print Preview & Auto-Print PDF Fallback Modal (Lazy loaded on open) */}
      {printModalOpen && (
        <Suspense fallback={<ModalSuspenseBadge label="প্রিন্ট স্টুডিও লোড হচ্ছে..." />}>
          <DirectPrintModal
            open={printModalOpen}
            job={printJob}
            onClose={() => setPrintModalOpen(false)}
            onRetryDirectPrint={async () => {
              if (printJob) {
                await executeDirectPrint(printJob, false);
              }
            }}
          />
        </Suspense>
      )}

      {/* DEDICATED @media print PORTAL (Lazy loaded only when a print job exists) */}
      <div
        ref={printPortalRef}
        className="print-portal print-only bg-white"
      >
        {printJob && (
          <Suspense fallback={null}>
            <PrintPortalContent printJob={printJob} />
          </Suspense>
        )}
      </div>
      </>
      )}

      {/* Live Studio Update Popup Announcement (Lazy loaded when opened) */}
      {announcementModalOpen && (
        <Suspense fallback={<ModalSuspenseBadge label="আপডেট নোটিশ লোড হচ্ছে..." />}>
          <LiveUpdatePopupModal
            open={announcementModalOpen}
            announcement={activeAnnouncement}
            onClose={handleCloseAnnouncement}
          />
        </Suspense>
      )}
    </>
  );
}
