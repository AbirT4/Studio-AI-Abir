export type ModuleId =
  | 'home'
  | 'passport'
  | 'batchphoto'
  | 'idscanner'
  | 'a4scanner'
  | 'teletalk'
  | 'doctemplates'
  | 'handwritingocr'
  | 'letterhead'
  | 'pdftools'
  | 'bdtoolkit'
  | 'utilities'
  | 'aistudio'
  | 'showcase3d'
  | 'extratools'
  | 'admin';

export interface ProcessedPhotoAsset {
  id: string;
  label: string;
  dataUrl: string;
  createdAt: string;
}

export type UtilityTabId = 'cv' | 'calculators' | 'pos' | 'qr';
export type PdfToolTabId = 'img2pdf' | 'pdf2img' | 'compress' | 'merge_split';
export type BdToolkitTabId = 'bijoy' | 'dates' | 'whatsapp' | 'circular' | 'compressor';
export type FrontPageTabId = 'services' | 'links' | 'downloads' | 'jobs';

export type ExtraToolId =
  | 'tasbih'
  | 'voicewriter'
  | 'emergency'
  | 'prompthub'
  | 'livetv'
  | 'voterslip'
  | 'studiovault'
  | 'photonamedate'
  | 'signpad'
  | 'jointphoto'
  | 'imgconvert'
  | 'ocr'
  | 'barcode'
  | 'qrscanner'
  | 'cardmaker'
  | 'docwriter'
  | 'exceltable'
  | 'omr'
  | 'phonetic'
  | 'translator'
  | 'waformatter'
  | 'currency'
  | 'datewords'
  | 'unitcalc'
  | 'shortcuts';

export interface ShopBrandingConfig {
  shopName: string;
  tagline: string;
  noticeText: string;
  logoDataUrl: string | null;
}

export interface StudioNavigateOptions {
  utilityTab?: UtilityTabId;
  pdfTab?: PdfToolTabId;
  bdTab?: BdToolkitTabId;
  extraTool?: ExtraToolId;
  extraPreset?: string;
}

export interface IncomingQrPayload {
  id: string;
  dataUrl: string;
  label: string;
  payload: string;
}

export type AiStudioTabId = 'image' | 'video' | 'chat' | 'voice';

export interface FirebaseConfigData {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface CloudUserInfo {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export type UserRole = 'admin' | 'moderator' | 'user';
export type UserApprovalStatus = 'approved' | 'pending' | 'rejected';

export type AdminPermissionKey =
  | 'approveUsers'
  | 'rejectBlockUsers'
  | 'viewLivePresence'
  | 'viewActivityLogs'
  | 'clearActivityLogs'
  | 'manageFeatures'
  | 'managePopup'
  | 'manageBranding';

export interface AdminPermissions {
  approveUsers: boolean;
  rejectBlockUsers: boolean;
  viewLivePresence: boolean;
  viewActivityLogs: boolean;
  clearActivityLogs: boolean;
  manageFeatures: boolean;
  managePopup: boolean;
  manageBranding: boolean;
}

export type MemberInviteStatus = 'active' | 'claimed' | 'revoked';

export interface MemberInviteRecord {
  id: string;
  email: string;
  emailLower: string;
  displayName: string;
  note: string;
  addedByUid: string;
  addedByEmail: string;
  status: MemberInviteStatus;
  claimedUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserAccessRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  approvalStatus: UserApprovalStatus;
  note: string;
  adminPermissions?: AdminPermissions;
  managedByUid?: string;
  inviteId?: string;
  createdAt: string;
  updatedAt: string;
  docExists?: boolean;
}

export interface PresenceSessionInterval {
  startMs: number;
  endMs: number;
}

export interface UserPresenceRecord {
  uid: string;
  email: string;
  displayName: string;
  isOnline: boolean;
  lastSeenMs: number;
  currentSessionStartMs: number;
  sessions: PresenceSessionInterval[];
  updatedAt: string;
}

export type UserActivityCategory =
  | 'tool_open'
  | 'feature_click'
  | 'file_upload'
  | 'export_download'
  | 'print'
  | 'ai_action'
  | 'cloud_save';

export interface UserActivityLogRecord {
  id: string;
  uid: string;
  userEmail: string;
  category: UserActivityCategory;
  moduleId: string;
  moduleName: string;
  section: string;
  actionTitle: string;
  details: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  clientTimeIso: string;
  createdAt: string;
}

export type CustomFeatureSectionKey =
  | 'trending'
  | 'studio'
  | 'pdf_code'
  | 'office_writers'
  | 'bangla_calc'
  | 'forms_portals';

export interface CustomStudioFeature {
  id: string;
  section: CustomFeatureSectionKey;
  title: string;
  subtitle: string;
  accentHex: string;
  iconKey: string;
  actionType: 'url' | 'module' | 'popup_info';
  targetUrl: string;
  moduleId: string;
  popupBody: string;
  enabled: boolean;
}

export interface LiveAnnouncementConfig {
  enabled: boolean;
  alwaysShow: boolean;
  versionId: string;
  badge: string;
  title: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  updatedAtIso: string;
}

export interface LiveSiteConfig {
  id: 'main';
  disabledFeatureIds: string[];
  disabledModuleIds: string[];
  customFeatures: CustomStudioFeature[];
  announcement: LiveAnnouncementConfig;
  shopBranding: {
    shopName: string;
    tagline: string;
    noticeText: string;
  };
  updatedByEmail: string;
  updatedAt: string;
}

export interface AiCreationRecord {
  id: string;
  kind: 'image' | 'video' | 'chat' | 'transcribe' | 'search';
  model: string;
  title: string;
  prompt: string;
  summary: string;
  createdAt: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatTurnMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  sources?: GroundingSource[];
  createdAt: string;
}

export interface SqlStudioRecord {
  id: number;
  recordType: string;
  title: string;
  model: string;
  prompt: string;
  resultText: string;
  metadataJson: string;
  createdAt: string;
}

export interface NidOcrData {
  nameEn: string;
  nameBn: string;
  fatherName: string;
  motherName: string;
  dob: string;
  nidNo: string;
  address: string;
  bloodGroup: string;
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  fatherName: string;
  motherName: string;
  dob: string;
  nidNo: string;
  phone: string;
  address: string;
  bloodGroup: string;
  updatedAt: string;
}

export type PrintJobPayload =
  | {
      type: 'sheet-image';
      title: string;
      dataUrl: string;
      pageSize: 'A4' | '4R';
    }
  | {
      type: 'cv-html';
      cvData: CVData;
      template: CvTemplateMode;
    }
  | {
      type: 'receipt-html';
      receipt: PosTransaction;
      shopProfile: ShopProfile;
    }
  | {
      type: 'letterhead-html';
      letterhead: LetterheadData;
      logoUrl?: string | null;
    }
  | {
      type: 'circular-html';
      circular: JobCircularPrintData;
    }
  | {
      type: 'bd-form-html';
      formId: PrintableFormId;
      title: string;
    }
  | {
      type: 'ready-doc-html';
      doc: ReadyDocPrintData;
    };

export interface ReadyDocPrintData {
  templateId: string;
  title: string;
  headerBanner?: string;
  recipientBlock: string;
  dateText: string;
  subject: string;
  bodyParagraphs: string[];
  signatureLeftLabel?: string;
  signatureRightLabel: string;
  stampPaperTopGapMm?: number;
  fontFamily?: 'bengali' | 'sans' | 'serif';
}

export type PrintableFormId =
  | 'frm-nid-correction'
  | 'frm-birth-reg'
  | 'frm-death-reg'
  | 'frm-bhata'
  | 'frm-character-cert'
  | 'frm-trade-license'
  | 'frm-family-card-2026'
  | 'frm-voter-transfer-13'
  | 'frm-warish-sanad'
  | 'frm-family-sanad'
  | 'frm-fuel-application';

export interface CircularPostRowData {
  id: string;
  postTitle: string;
  vacancies: string;
  gradeSalary: string;
  qualification: string;
}

export interface JobCircularPrintData {
  org: string;
  address: string;
  memo: string;
  date: string;
  heading: string;
  intro: string;
  deadline: string;
  instructions: string;
  color: string;
  rows: CircularPostRowData[];
}

export type PassportCropPreset =
  | 'passport'
  | 'stamp'
  | 'indian_visa'
  | 'schengen_visa'
  | 'us_visa'
  | 'teletalk_photo';

export interface PassportAdjustments {
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // -50 to 50
  warmth: number; // -50 to 50
  exposure: number; // -50 to 50
  smoothing: number; // 0 to 100
  sharpness: number; // 0 to 100
  shadowLift?: number; // 0 to 50 (studio key-light shadow recovery / glow)
}

export interface SuitOverlayState {
  id: 'none' | 'navy_suit' | 'charcoal_suit' | 'panjabi' | 'female_blazer';
  x: number;
  y: number;
  scale: number;
}

export type SheetPaperType = 'A4' | '4R';
export type SheetPackagePreset =
  | '4p'
  | '6p'
  | '8p'
  | '12p'
  | '16p'
  | '6p4s'
  | '8p8s'
  | 'custom';

export interface CornerPoint {
  x: number; // normalized 0..1 relative to image width
  y: number; // normalized 0..1 relative to image height
}

export type ScannerFilterMode = 'magic_pro' | 'magic' | 'bw' | 'grayscale' | 'original';

export interface IdSideState {
  originalUrl: string | null;
  imageWidth: number;
  imageHeight: number;
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint]; // TL, TR, BR, BL
  rotation?: 0 | 90 | 180 | 270;
  flattenedCanvas: HTMLCanvasElement | null;
  filteredUrl: string | null;
  filterMode: ScannerFilterMode;
  brightness: number; // -40 to 40
  contrast: number; // -40 to 40
}

export interface EducationRow {
  id: string;
  exam: string;
  group: string;
  board: string;
  year: string;
  gpa: string;
}

export type CvTemplateMode = 'job_cv' | 'biodata';

export interface CVData {
  fullName: string;
  fatherName: string;
  motherName: string;
  dob: string;
  nidNo: string;
  religion: string;
  maritalStatus: string;
  nationality: string;
  bloodGroup: string;
  height?: string;
  occupation?: string;
  phone: string;
  email: string;
  presentAddress: string;
  permanentAddress: string;
  careerObjective: string;
  computerSkills: string;
  languages: string;
  experience: string;
  photoUrl: string | null;
  educations: EducationRow[];
}

export interface PosLineItem {
  id: string;
  name: string;
  rate: number;
  qty: number;
}

export interface PosTransaction {
  id: string;
  invoiceNo: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  items: PosLineItem[];
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  due: number;
  paymentMethod: 'Cash' | 'bKash' | 'Nagad';
}

export interface ShopProfile {
  shopName: string;
  tagline: string;
  address: string;
  phone: string;
}

export type LetterheadTemplateStyle =
  | 'classic_ruled'
  | 'modern_band'
  | 'executive_minimal'
  | 'govt_official'
  | 'custom_canvas';

export type LetterheadMemoryType = 'header_preset' | 'letter_draft' | 'blank_pad';

export type LetterheadDataFieldKey =
  | 'custom'
  | 'organizationName'
  | 'subtitle'
  | 'tagline'
  | 'address'
  | 'phone'
  | 'email'
  | 'website'
  | 'contactCombined'
  | 'refFull'
  | 'letterDate'
  | 'recipient'
  | 'subject'
  | 'body'
  | 'signatoryName'
  | 'signatoryTitle'
  | 'footerNote'
  | 'logo'
  | 'watermark';

export type LetterheadLayerKind = 'text' | 'rect' | 'line' | 'crest' | 'ruled_lines' | 'qr';

export type LetterheadFontFamily =
  | 'sans'
  | 'display'
  | 'serif'
  | 'editorial_serif'
  | 'condensed'
  | 'mono'
  | 'bengali'
  | 'siliguri'
  | 'bengali_serif';

export interface LetterheadLayer {
  id: string;
  name: string;
  kind: LetterheadLayerKind;
  dataKey: LetterheadDataFieldKey;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  text?: string;
  imageUrl?: string;
  qrPayload?: string;
  fontFamily?: LetterheadFontFamily;
  fontSizePt?: number;
  fontWeight?: 400 | 500 | 600 | 700 | 800;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  letterSpacingEm?: number;
  lineHeight?: number;
  uppercase?: boolean;
  color?: string;
  fillColor?: string;
  borderColor?: string;
  borderWidthMm?: number;
  borderRadiusMm?: number;
  lineStyle?: 'solid' | 'double' | 'dashed';
  lineSpacingMm?: number;
  useAccentColor?: boolean;
}

export interface LetterheadData {
  templateStyle: LetterheadTemplateStyle;
  paperSize: 'A4' | 'A5';
  accentColor: string;
  organizationName: string;
  subtitle: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  refPrefix: string;
  refNo: string;
  letterDate: string;
  recipient: string;
  subject: string;
  body: string;
  signatoryName: string;
  signatoryTitle: string;
  footerNote: string;
  watermarkText: string;
  showWatermark: boolean;
  showRuledLines: boolean;
  layers?: LetterheadLayer[];
}

export interface LetterheadMemoryRecord extends LetterheadData {
  id: string;
  memoryType: LetterheadMemoryType;
  memoryTitle: string;
  isPinned: boolean;
  layers: LetterheadLayer[];
  createdAt: string;
  updatedAt: string;
}
