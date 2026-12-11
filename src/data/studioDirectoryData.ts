import { ModuleId, PrintableFormId, StudioNavigateOptions } from '../types/studio';

export type ServiceSectionKey =
  | 'trending'
  | 'studio'
  | 'pdf_code'
  | 'office_writers'
  | 'bangla_calc'
  | 'forms_portals';

export interface StudioServiceCardItem {
  id: string;
  section: ServiceSectionKey;
  title: string;
  subtitle: string;
  accentHex: string;
  iconKey:
    | 'camera'
    | 'idcard'
    | 'scan'
    | 'user_photo'
    | 'pen'
    | 'receipt'
    | 'cv'
    | 'qr'
    | 'letterhead'
    | 'wand'
    | 'compress'
    | 'pdf_up'
    | 'pdf_down'
    | 'bijoy'
    | 'circular'
    | 'whatsapp'
    | 'calendar'
    | 'globe'
    | 'sparkles'
    | 'card_reg'
    | 'mic'
    | 'tv'
    | 'phone'
    | 'table'
    | 'barcode'
    | 'calc'
    | 'keyboard'
    | 'users'
    | 'handwriting'
    | 'templates';
  action:
    | { kind: 'module'; moduleId: ModuleId; options?: StudioNavigateOptions }
    | { kind: 'form'; formId: PrintableFormId; title: string }
    | { kind: 'external'; url: string };
}

export const SERVICE_SECTION_META: Array<{
  key: ServiceSectionKey;
  heading: string;
  hint: string;
}> = [
  {
    key: 'trending',
    heading: 'ট্রেন্ডিং ও দৈনন্দিন স্মার্ট টুলস',
    hint: 'তাসবিহ · ভোটার স্লিপ · ভয়েস রাইটার · ফ্যামিলি শুমারি · ইমার্জেন্সি নাম্বার',
  },
  {
    key: 'studio',
    heading: 'ফটো স্টুডিও, এনআইডি, ভিসা ও স্ক্যান',
    hint: 'পাসপোর্ট · ৩০০×৩০০ · জয়েন্ট ফটো · বাংলা সাইন · A4 স্ক্যান · MB to KB',
  },
  {
    key: 'pdf_code',
    heading: 'পিডিএফ, ইমেজ কনভার্টার, QR ও বারকোড',
    hint: 'Image↔PDF · PDF কম্প্রেস · মার্জ/স্প্লিট · OCR · QR/Barcode',
  },
  {
    key: 'office_writers',
    heading: 'ব্যবসা, কার্ড, প্যাড ও ডকুমেন্ট রাইটার',
    hint: 'ক্যাশ মেমো · কোটেশন · স্ট্যাম্প রাইটার · Excel · OMR · হলফনামা · জিডি',
  },
  {
    key: 'bangla_calc',
    heading: 'বাংলা, ক্যালকুলেটর ও ফটোশপ গাইড',
    hint: 'বিজয়/ফোনেটিক · অনুবাদ · ডলার-টাকা · জমি/ফারায়েজ · শর্টকাট',
  },
  {
    key: 'forms_portals',
    heading: 'সরকারি প্রিন্ট ফরম ও অনলাইন পোর্টাল',
    hint: 'ফরম-১৩ · ওয়ারিশ/পারিবারিক সনদ · জন্ম/মৃত্যু নিবন্ধন · ভাতা পোর্টাল',
  },
];

export const STUDIO_SERVICE_CARDS: StudioServiceCardItem[] = [
  // ==================== SECTION 1: TRENDING ====================
  {
    id: 'tr-tasbih',
    section: 'trending',
    title: 'ডিজিটাল তাসবিহ ও জপমালা',
    subtitle: 'সব ধর্মের প্রার্থনা ও জপ গণনার অফলাইন ডিজিটাল কাউন্টার',
    accentHex: '#0F4C81',
    iconKey: 'calc',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'tasbih' } },
  },
  {
    id: 'tr-voter-slip',
    section: 'trending',
    title: 'নির্বাচন ভোটার স্লিপ মেকার',
    subtitle: 'প্রার্থীর নাম, প্রতীক ও ভোটার তথ্য দিয়ে A4 ভোটার স্লিপ কার্ড প্রিন্ট',
    accentHex: '#047857',
    iconKey: 'card_reg',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'voterslip' } },
  },
  {
    id: 'tr-live-tv',
    section: 'trending',
    title: 'ফ্রি লাইভ টিভি পোর্টাল',
    subtitle: 'বিটিভি, সময় টিভি, যমুনা, একাত্তরসহ সরাসরি নিউজ চ্যানেল পোর্টাল',
    accentHex: '#0D9488',
    iconKey: 'tv',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'livetv' } },
  },
  {
    id: 'tr-family-card-2026',
    section: 'trending',
    title: 'ফ্যামিলি কার্ড শুমারি ফর্ম-২০২৬',
    subtitle: 'টিসিবি ও পারিবারিক শুমারি তথ্য সংগ্রহ ও সরাসরি A4 প্রিন্ট ফর্ম',
    accentHex: '#6D28D9',
    iconKey: 'card_reg',
    action: {
      kind: 'form',
      formId: 'frm-family-card-2026',
      title: 'ফ্যামিলি কার্ড শুমারি ফর্ম-২০২৬',
    },
  },
  {
    id: 'tr-voice-writer',
    section: 'trending',
    title: 'স্মার্ট ভয়েস রাইটার',
    subtitle: 'মুখের কথায় লাইভ বাংলা ও ইংরেজি টাইপিং (Speech-to-Text)',
    accentHex: '#7C3AED',
    iconKey: 'mic',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'voicewriter' } },
  },
  {
    id: 'tr-studio-vault',
    section: 'trending',
    title: 'স্টুডিও ফটো ও ফাইল ডাটাবেজ',
    subtitle: 'স্ক্যান করা NID ও গ্রাহকের সেভ করা রেকর্ড ব্যাকআপ ভল্ট',
    accentHex: '#15803D',
    iconKey: 'letterhead',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'studiovault' } },
  },
  {
    id: 'tr-chatgpt-shortcode',
    section: 'trending',
    title: 'চ্যাটজিপিটি মাস্টার শর্টকোড',
    subtitle: 'ফটো রিটাচ, আবেদনপত্র ও অফিস কাজের রেডিমেড AI প্রম্পট শর্টকোড',
    accentHex: '#059669',
    iconKey: 'wand',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'prompthub' } },
  },
  {
    id: 'tr-emergency-bd',
    section: 'trending',
    title: 'বাংলাদেশ ইমার্জেন্সি নাম্বার',
    subtitle: '৯৯৯, ১০৯, ৩৩৩, ১৬২৬৩, ১৬১৬৩ ও সরকারি হেল্পলাইন ডিরেক্টরি',
    accentHex: '#DC2626',
    iconKey: 'phone',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'emergency' } },
  },

  // ==================== SECTION 2: PHOTO STUDIO, ID & SCAN ====================
  {
    id: 'srv-nid-scan',
    section: 'studio',
    title: 'ID Card Crop to PDF',
    subtitle: 'স্মার্ট এনআইডি স্ক্যান, অটো সোজা, Front↔Back অদলবদল ও প্রিন্ট/PDF',
    accentHex: '#0F4C81',
    iconKey: 'idcard',
    action: { kind: 'module', moduleId: 'idscanner' },
  },
  {
    id: 'srv-passport-crop-pdf',
    section: 'studio',
    title: 'Passport Crop to PDF',
    subtitle: 'পাসপোর্ট/স্ট্যাম্প/ভিসা ছবি ক্রপ করে A4 ও 4R শিট PDF প্রিন্ট',
    accentHex: '#0369A1',
    iconKey: 'camera',
    action: { kind: 'module', moduleId: 'passport' },
  },
  {
    id: 'srv-nid-joiner',
    section: 'studio',
    title: 'NID Front-Back Joiner',
    subtitle: 'এনআইডি সামনের ও পেছনের অংশ একসাথে A4 পেজে (85.6×54mm) মার্জ',
    accentHex: '#E11D48',
    iconKey: 'idcard',
    action: { kind: 'module', moduleId: 'idscanner' },
  },
  {
    id: 'srv-batch-passport-joint',
    section: 'studio',
    title: 'Batch Passport & Joint Photo',
    subtitle: 'একসাথে ১০+ ছবি AI BG রিমুভ, যৌথ ছবি মার্জ ও A4 প্রিন্ট শিট',
    accentHex: '#0F4C81',
    iconKey: 'users',
    action: { kind: 'module', moduleId: 'batchphoto' },
  },
  {
    id: 'srv-passport-maker',
    section: 'studio',
    title: 'Passport Photo Maker',
    subtitle: '৪০×৫০ মিমি প্রফেশনাল পাসপোর্ট, স্ট্যাম্প ও প্রিন্ট কপি তৈরি',
    accentHex: '#EA580C',
    iconKey: 'user_photo',
    action: { kind: 'module', moduleId: 'passport' },
  },
  {
    id: 'srv-ai-passport',
    section: 'studio',
    title: 'AI পাসপোর্ট ফটো মেকার',
    subtitle: 'AI ফরমাল স্যুট-টাই পরিবর্তন, ব্যাকগ্রাউন্ড রিমুভ ও পুরনো ছবি রিস্টোর',
    accentHex: '#4F46E5',
    iconKey: 'sparkles',
    action: { kind: 'module', moduleId: 'passport' },
  },
  {
    id: 'srv-studio-layout',
    section: 'studio',
    title: 'Studio Photo Print Layout',
    subtitle: '৪/৬/৮/১২/১৬ কপি A4 ও 4R গাইডলাইন-ক্রপ মার্ক প্রিন্ট শিট',
    accentHex: '#4338CA',
    iconKey: 'scan',
    action: { kind: 'module', moduleId: 'passport' },
  },
  {
    id: 'srv-joint-photo',
    section: 'studio',
    title: 'Joint Photo Maker',
    subtitle: '২ জনের আলাদা ছবি জুড়ে ৫০×৪০ মিমি (300 DPI) জয়েন্ট ফটো তৈরি',
    accentHex: '#BE185D',
    iconKey: 'user_photo',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'jointphoto' } },
  },
  {
    id: 'srv-visa-cropper',
    section: 'studio',
    title: 'Visa Photo Cropper',
    subtitle: 'Indian (2×2in), Schengen (35×45mm) এবং US ভিসা সাইজ প্রিসেট',
    accentHex: '#0284C7',
    iconKey: 'camera',
    action: { kind: 'module', moduleId: 'passport' },
  },
  {
    id: 'srv-teletalk',
    section: 'studio',
    title: 'Teletalk Photo & Sig Resizer',
    subtitle: 'সরকারি চাকরির ৩০০×৩০০ (<100KB) ছবি ও ৩০০×৮০ (<60KB) স্বাক্ষর',
    accentHex: '#7C3AED',
    iconKey: 'user_photo',
    action: { kind: 'module', moduleId: 'teletalk' },
  },
  {
    id: 'srv-photo-name-date',
    section: 'studio',
    title: 'Photo Name & Date Adder',
    subtitle: 'ছবির নিচে সাদা স্ট্রিপে নাম ও তারিখ যুক্ত করে 300 DPI JPG ডাউনলোড',
    accentHex: '#6366F1',
    iconKey: 'user_photo',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'photonamedate' } },
  },
  {
    id: 'srv-bangla-sign',
    section: 'studio',
    title: 'Bangla Sign Maker & Digital Pad',
    subtitle: 'হাতে আঁকা অথবা বাংলা/ইংরেজি ফন্টে স্বাক্ষর তৈরি ও Transparent PNG',
    accentHex: '#047857',
    iconKey: 'pen',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'signpad' } },
  },
  {
    id: 'srv-sig-bg-remove',
    section: 'studio',
    title: 'Signature BG Remover',
    subtitle: 'সাদা কাগজের স্বাক্ষরের ছায়া সরিয়ে একদম পরিষ্কার সাদা ব্যাকগ্রাউন্ড',
    accentHex: '#991B1B',
    iconKey: 'pen',
    action: { kind: 'module', moduleId: 'teletalk' },
  },
  {
    id: 'srv-bg-remove',
    section: 'studio',
    title: 'Image BG Remover & Crop',
    subtitle: 'ছবির ব্যাকগ্রাউন্ড পরিবর্তন, ফেইস রিটাচ ও কাস্টম রেশিও ক্রপ',
    accentHex: '#DB2777',
    iconKey: 'wand',
    action: { kind: 'module', moduleId: 'passport' },
  },
  {
    id: 'srv-img-enhancer',
    section: 'studio',
    title: 'Image Enhancer (Restore AI)',
    subtitle: 'ঘোলা বা পুরোনো ভাঙা ছবি ঝকঝকে ও রঙিন করার স্টুডিও টুল',
    accentHex: '#4F46E5',
    iconKey: 'sparkles',
    action: { kind: 'module', moduleId: 'passport' },
  },
  {
    id: 'srv-a4-doc-print',
    section: 'studio',
    title: 'A4 Document Scan',
    subtitle: 'দলিল বা কাগজের ছবি স্ক্যান করে পরিষ্কার সাদা A4 ডকুমেন্ট প্রিন্ট',
    accentHex: '#2563EB',
    iconKey: 'scan',
    action: { kind: 'module', moduleId: 'a4scanner' },
  },
  {
    id: 'srv-mb-to-kb',
    section: 'studio',
    title: 'Image Compressor & KB Limiter',
    subtitle: 'বড় সাইজের ছবি মুহূর্তেই টার্গেট KB (60KB/100KB/300KB) করুন',
    accentHex: '#D97706',
    iconKey: 'compress',
    action: { kind: 'module', moduleId: 'bdtoolkit', options: { bdTab: 'compressor' } },
  },
  {
    id: 'srv-ai-creative',
    section: 'studio',
    title: 'AI Editing Prompt Hub & Studio',
    subtitle: 'AI ছবি, পোস্টার জেনারেশন, ভয়েস ও ক্রিয়েটিভ স্টুডিও',
    accentHex: '#4338CA',
    iconKey: 'sparkles',
    action: { kind: 'module', moduleId: 'aistudio' },
  },

  // ==================== SECTION 3: PDF, CONVERTERS & BARCODE ====================
  {
    id: 'srv-img-to-pdf',
    section: 'pdf_code',
    title: 'Image to PDF / Multi-Image',
    subtitle: 'এক বা একাধিক ছবি সাজিয়ে মুহূর্তেই A4 / Letter PDF ফাইল তৈরি',
    accentHex: '#DC2626',
    iconKey: 'pdf_up',
    action: { kind: 'module', moduleId: 'pdftools', options: { pdfTab: 'img2pdf' } },
  },
  {
    id: 'srv-pdf-to-img',
    section: 'pdf_code',
    title: 'PDF to Image',
    subtitle: 'যেকোনো PDF এর সব পেজ হাই-কোয়ালিটি PNG / JPG ছবিতে রূপান্তর',
    accentHex: '#EA580C',
    iconKey: 'pdf_down',
    action: { kind: 'module', moduleId: 'pdftools', options: { pdfTab: 'pdf2img' } },
  },
  {
    id: 'srv-pdf-compress',
    section: 'pdf_code',
    title: 'PDF Compressor',
    subtitle: 'বড় সাইজের PDF ফাইল কম্প্রেস করে ফাইল সাইজ (KB/MB) কমান',
    accentHex: '#B91C1C',
    iconKey: 'compress',
    action: { kind: 'module', moduleId: 'pdftools', options: { pdfTab: 'compress' } },
  },
  {
    id: 'srv-pdf-merge-split',
    section: 'pdf_code',
    title: 'PDF Merge & Split',
    subtitle: 'একাধিক PDF একসাথে জোড়া দিন অথবা নির্দিষ্ট পেজ আলাদা করুন',
    accentHex: '#4F46E5',
    iconKey: 'pdf_up',
    action: { kind: 'module', moduleId: 'pdftools', options: { pdfTab: 'merge_split' } },
  },
  {
    id: 'srv-img-converter',
    section: 'pdf_code',
    title: 'Image & iPhone Photo Converter',
    subtitle: 'ব্যাচ ছবি ও iPhone ফরম্যাট থেকে মুহূর্তেই JPG / PNG / WebP রূপান্তর',
    accentHex: '#92400E',
    iconKey: 'camera',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'imgconvert' } },
  },
  {
    id: 'srv-img-to-text',
    section: 'pdf_code',
    title: 'Image to Text (Bangla & EN OCR)',
    subtitle: 'ছবি বা বইয়ের পাতা থেকে নির্ভুল বাংলা ও ইংরেজি লেখা এক্সট্র্যাক্ট',
    accentHex: '#3730A3',
    iconKey: 'scan',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'ocr' } },
  },
  {
    id: 'srv-qr',
    section: 'pdf_code',
    title: 'QR Code Generator',
    subtitle: 'কাস্টম রঙ ও মাঝখানে লোগো/আইকনসহ ব্যবসা ও সোশ্যাল QR কোড',
    accentHex: '#0F766E',
    iconKey: 'qr',
    action: { kind: 'module', moduleId: 'utilities', options: { utilityTab: 'qr' } },
  },
  {
    id: 'srv-barcode-gen',
    section: 'pdf_code',
    title: 'Barcode Generator (Code-128)',
    subtitle: 'পণ্যের নাম, মূল্য ও SKU সহ প্রিন্টযোগ্য বারকোড SVG/PNG তৈরি',
    accentHex: '#7E22CE',
    iconKey: 'barcode',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'barcode' } },
  },
  {
    id: 'srv-qr-scanner',
    section: 'pdf_code',
    title: 'QR & Barcode Scanner',
    subtitle: 'আপলোড করা ছবি থেকে QR ও বারকোড তথ্য দ্রুত স্ক্যান ও কপি',
    accentHex: '#B45309',
    iconKey: 'barcode',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'qrscanner' } },
  },

  // ==================== SECTION 4: OFFICE, CARDS & WRITERS ====================
  {
    id: 'srv-invoice',
    section: 'office_writers',
    title: 'Invoice & Cash Memo Maker',
    subtitle: 'দোকানের বিক্রয়, বাকি হিসাব ও প্রিন্টযোগ্য POS ক্যাশ মেমো তৈরি',
    accentHex: '#0F4C81',
    iconKey: 'receipt',
    action: { kind: 'module', moduleId: 'utilities', options: { utilityTab: 'pos' } },
  },
  {
    id: 'srv-quotation',
    section: 'office_writers',
    title: 'Quotation Maker',
    subtitle: 'প্রফেশনাল প্রাইস কোটেশন ও বিল ফরম্যাট তৈরি এবং প্রিন্ট',
    accentHex: '#1E40AF',
    iconKey: 'receipt',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'docwriter', extraPreset: 'quotation' } },
  },
  {
    id: 'srv-letterhead',
    section: 'office_writers',
    title: 'Pad & Letterhead Studio (300+)',
    subtitle: '৩০০+ ফ্রি প্যাড টেমপ্লেট, লেয়ার ও গ্রিড এডিটর এবং A4/A5 প্রিন্ট',
    accentHex: '#1D4ED8',
    iconKey: 'letterhead',
    action: { kind: 'module', moduleId: 'letterhead' },
  },
  {
    id: 'srv-ready-doc-templates',
    section: 'office_writers',
    title: 'Ready-Made Docs & Forms',
    subtitle: 'জমি নামজারি, ইউনিয়ন সনদ, হলফনামা, জিডি ও স্কুল ফর্ম লাইভ প্রিন্ট/PDF',
    accentHex: '#0F4C81',
    iconKey: 'templates',
    action: { kind: 'module', moduleId: 'doctemplates' },
  },
  {
    id: 'srv-handwriting-word-ocr',
    section: 'office_writers',
    title: 'Handwriting → Word (.docx)',
    subtitle: 'হাতের লেখা বাংলা ও ইংরেজি স্ক্যান থেকে এডিটেবল Word ফাইল তৈরি',
    accentHex: '#6D28D9',
    iconKey: 'handwriting',
    action: { kind: 'module', moduleId: 'handwritingocr' },
  },
  {
    id: 'srv-cv-maker',
    section: 'office_writers',
    title: 'Smart CV / Resume Builder',
    subtitle: 'অটো-ফটো যুক্ত করে চাকরির আধুনিক CV ও বায়োডাটা A4 PDF/প্রিন্ট',
    accentHex: '#047857',
    iconKey: 'cv',
    action: { kind: 'module', moduleId: 'utilities', options: { utilityTab: 'cv' } },
  },
  {
    id: 'srv-visiting-card',
    section: 'office_writers',
    title: 'Visiting Card Maker',
    subtitle: 'ব্যবসায়িক ভিজিটিং কার্ড ডিজাইন করে 300 DPI PNG ডাউনলোড ও প্রিন্ট',
    accentHex: '#1E293B',
    iconKey: 'idcard',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'cardmaker', extraPreset: 'visiting' } },
  },
  {
    id: 'srv-student-id',
    section: 'office_writers',
    title: 'Student ID Card Maker',
    subtitle: 'স্কুল-কলেজ শিক্ষার্থীর ফটোসহ স্ট্যান্ডার্ড CR80 আইডি কার্ড মেকার',
    accentHex: '#0F766E',
    iconKey: 'idcard',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'cardmaker', extraPreset: 'student_id' } },
  },
  {
    id: 'srv-wedding-card',
    section: 'office_writers',
    title: 'Wedding Memento Card Maker',
    subtitle: 'বিয়ের শুভেচ্ছা ও স্মারক কার্ড বাংলায় ডিজাইন এবং প্রিন্ট',
    accentHex: '#E11D48',
    iconKey: 'sparkles',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'cardmaker', extraPreset: 'wedding' } },
  },
  {
    id: 'srv-a4-typing',
    section: 'office_writers',
    title: 'A4 Page Typing',
    subtitle: 'বাংলা ও ইংরেজি দরখাস্ত বা নোট লিখে সরাসরি A4 পেজে প্রিন্ট',
    accentHex: '#0284C7',
    iconKey: 'pen',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'docwriter', extraPreset: 'a4_typing' } },
  },
  {
    id: 'srv-stamp-writer',
    section: 'office_writers',
    title: 'Stamp or Document Writer',
    subtitle: 'নন-জুডিশিয়াল স্ট্যাম্প পেপারের উপরের গ্যাপ মিলিয়ে চুক্তিপত্র প্রিন্ট',
    accentHex: '#6D28D9',
    iconKey: 'letterhead',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'docwriter', extraPreset: 'legal_stamp' } },
  },
  {
    id: 'srv-excel-table',
    section: 'office_writers',
    title: 'Excel Table & Salary Sheet',
    subtitle: 'সম্পাদনাযোগ্য টেবিল, বেতন শীট, CSV এক্সপোর্ট ও সরাসরি A4 প্রিন্ট',
    accentHex: '#15803D',
    iconKey: 'table',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'exceltable' } },
  },
  {
    id: 'srv-notice-leaflet',
    section: 'office_writers',
    title: 'Ready Notice & Leaflet Maker',
    subtitle: 'প্রতিষ্ঠানের নোটিশ বোর্ড বিজ্ঞপ্তি ও দোকানের প্রচার লিফলেট মেকার',
    accentHex: '#DC2626',
    iconKey: 'circular',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'docwriter', extraPreset: 'notice' } },
  },
  {
    id: 'srv-affidavit-gd',
    section: 'office_writers',
    title: 'Affidavit, Police GD & Agreement',
    subtitle: 'হলফনামা, হারানো জিনিসের জিডি, চাকরির কভার লেটার ও ভাড়া চুক্তি',
    accentHex: '#4338CA',
    iconKey: 'pen',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'docwriter', extraPreset: 'police_gd' } },
  },
  {
    id: 'srv-routine-exam',
    section: 'office_writers',
    title: 'Class Routine & Exam Question Maker',
    subtitle: 'স্কুল/কোচিং ক্লাস রুটিন ও পরীক্ষার প্রশ্নপত্র কম্পোজ ও প্রিন্ট',
    accentHex: '#4F46E5',
    iconKey: 'cv',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'docwriter', extraPreset: 'exam_paper' } },
  },
  {
    id: 'srv-omr-sheet',
    section: 'office_writers',
    title: 'OMR Sheet Generator (MCQ)',
    subtitle: '২৫ / ৫০ / ১০০ প্রশ্নের বৃত্ত ভরাটযোগ্য A4 OMR উত্তরপত্র প্রিন্ট',
    accentHex: '#2563EB',
    iconKey: 'card_reg',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'omr' } },
  },
  {
    id: 'srv-circular-maker',
    section: 'office_writers',
    title: 'নিয়োগ বিজ্ঞপ্তি তৈরি (Job Circular)',
    subtitle: 'প্রতিষ্ঠানের জন্য প্রফেশনাল A4 নিয়োগ বিজ্ঞপ্তি সারণী ও প্রিন্ট',
    accentHex: '#B45309',
    iconKey: 'circular',
    action: { kind: 'module', moduleId: 'bdtoolkit', options: { bdTab: 'circular' } },
  },

  // ==================== SECTION 5: BANGLA, CALCULATORS & GUIDES ====================
  {
    id: 'srv-unicode-bijoy',
    section: 'bangla_calc',
    title: 'বাংলা ফন্ট কনভার্টার (Unicode ↔ Bijoy)',
    subtitle: 'ইউনিকোড (অভ্র) থেকে বিজয় ANSI (SutonnyMJ) ও বিজয় থেকে ইউনিকোড',
    accentHex: '#0369A1',
    iconKey: 'bijoy',
    action: { kind: 'module', moduleId: 'bdtoolkit', options: { bdTab: 'bijoy' } },
  },
  {
    id: 'srv-en-bn-phonetic',
    section: 'bangla_calc',
    title: 'English to Bengali Phonetic & Banglish',
    subtitle: 'ইংরেজি অক্ষরে বাংলা টাইপিং (অভ্র স্টাইল) ও বাংলা থেকে বাংলিশ',
    accentHex: '#16A34A',
    iconKey: 'bijoy',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'phonetic' } },
  },
  {
    id: 'srv-translator',
    section: 'bangla_calc',
    title: 'EN/BN Text Translator',
    subtitle: 'দাপ্তরিক বা সাধারণ ইংরেজি থেকে বাংলা এবং বাংলা থেকে ইংরেজি অনুবাদ',
    accentHex: '#4F46E5',
    iconKey: 'bijoy',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'translator' } },
  },
  {
    id: 'srv-whatsapp-link',
    section: 'bangla_calc',
    title: 'WhatsApp Link & Text Formatter',
    subtitle: 'ডিরেক্ট WhatsApp চ্যাট লিঙ্ক, QR কোড ও Bold/Italic ফরম্যাটার',
    accentHex: '#16A34A',
    iconKey: 'whatsapp',
    action: { kind: 'module', moduleId: 'bdtoolkit', options: { bdTab: 'whatsapp' } },
  },
  {
    id: 'srv-wa-formatter',
    section: 'bangla_calc',
    title: 'WhatsApp Txt Formatter',
    subtitle: 'মেসেজ *Bold*, _Italic_, ~Strike~ ফরম্যাট করে সরাসরি শেয়ার করুন',
    accentHex: '#15803D',
    iconKey: 'whatsapp',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'waformatter' } },
  },
  {
    id: 'srv-usd-bdt',
    section: 'bangla_calc',
    title: 'USD to BDT Converter',
    subtitle: 'ডলার, ইউরো, রিয়াল, দিরহাম থেকে বাংলাদেশী টাকায় লাইভ হিসাব',
    accentHex: '#0284C7',
    iconKey: 'calc',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'currency' } },
  },
  {
    id: 'srv-age-taka',
    section: 'bangla_calc',
    title: 'Age Calculator & Taka in Words',
    subtitle: 'সরকারি চাকরির বয়স ক্যালকুলেটর ও টাকাকে বাংলা/ইংরেজি কথায় রূপান্তর',
    accentHex: '#0D9488',
    iconKey: 'calc',
    action: { kind: 'module', moduleId: 'utilities', options: { utilityTab: 'calculators' } },
  },
  {
    id: 'srv-date-words',
    section: 'bangla_calc',
    title: 'Date to Words (BN-EN)',
    subtitle: 'যেকোনো তারিখ আনুষ্ঠানিক বাংলা ও ইংরেজি কথায় (অক্ষরে) লিখুন',
    accentHex: '#0369A1',
    iconKey: 'calendar',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'datewords' } },
  },
  {
    id: 'srv-date-converter',
    section: 'bangla_calc',
    title: 'Date Converter & Bengali Calendar',
    subtitle: 'ইংরেজি, বাংলা বঙ্গাব্দ ও আরবি হিজরি তারিখ রূপান্তর ও পঞ্জিকা',
    accentHex: '#6D28D9',
    iconKey: 'calendar',
    action: { kind: 'module', moduleId: 'bdtoolkit', options: { bdTab: 'dates' } },
  },
  {
    id: 'srv-land-calc',
    section: 'bangla_calc',
    title: 'Land Area Calculator (জমির মাপ)',
    subtitle: 'দৈর্ঘ্য-প্রস্থ থেকে বর্গফুট, শতাংশ, কাঠা ও বিঘা সঠিক হিসাব',
    accentHex: '#15803D',
    iconKey: 'calc',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'unitcalc', extraPreset: 'land' } },
  },
  {
    id: 'srv-faraidh',
    section: 'bangla_calc',
    title: 'Property Distribution (ফারায়েজ হিসাব)',
    subtitle: 'ইসলামী উত্তরাধিকার আইন অনুযায়ী স্বামী/স্ত্রী, পুত্র ও কন্যার বণ্টন হিসাব',
    accentHex: '#047857',
    iconKey: 'calc',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'unitcalc', extraPreset: 'faraidh' } },
  },
  {
    id: 'srv-height-weight',
    section: 'bangla_calc',
    title: 'Height, Weight & Photocopy Cost',
    subtitle: 'ফুট-ইঞ্চি থেকে সে.মি., কেজি-পাউন্ড, BMI এবং ফটোকপি বিল ক্যালকুলেটর',
    accentHex: '#0D9488',
    iconKey: 'calc',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'unitcalc', extraPreset: 'height_weight' } },
  },
  {
    id: 'srv-ps-shortcuts',
    section: 'bangla_calc',
    title: 'Photoshop Shortcuts Cheat Sheet',
    subtitle: 'ফটো স্টুডিও কাজের দ্রুত কীবোর্ড শর্টকাট ও কালার ব্যালেন্স গাইড',
    accentHex: '#1E3A8A',
    iconKey: 'keyboard',
    action: { kind: 'module', moduleId: 'extratools', options: { extraTool: 'shortcuts' } },
  },

  // ==================== SECTION 6: OFFICIAL FORMS & CITIZEN PORTALS ====================
  {
    id: 'frm-voter-transfer-card',
    section: 'forms_portals',
    title: 'ভোটার স্থানান্তর ফরম (ফরম-১৩)',
    subtitle: 'ভোটার এলাকা পরিবর্তনের প্রিন্টযোগ্য নির্বাচন কমিশন আবেদন ফরম',
    accentHex: '#0F4C81',
    iconKey: 'card_reg',
    action: { kind: 'form', formId: 'frm-voter-transfer-13', title: 'ভোটার স্থানান্তর ফরম (ফরম-১৩)' },
  },
  {
    id: 'frm-nid-corr-card',
    section: 'forms_portals',
    title: 'এনআইডি সংশোধন ফরম',
    subtitle: 'জাতীয় পরিচয়পত্র সংশোধন ও অঙ্গীকারনামা প্রিন্টযোগ্য ছক',
    accentHex: '#B45309',
    iconKey: 'idcard',
    action: { kind: 'form', formId: 'frm-nid-correction', title: 'এনআইডি সংশোধন ফরম' },
  },
  {
    id: 'frm-warish-card',
    section: 'forms_portals',
    title: 'ওয়ারিশ সনদ আবেদন ফরম',
    subtitle: 'ইউনিয়ন ও পৌরসভার জন্য ওয়ারিশ তালিকা ও আবেদন ছক',
    accentHex: '#047857',
    iconKey: 'card_reg',
    action: { kind: 'form', formId: 'frm-warish-sanad', title: 'ওয়ারিশ সনদ আবেদন' },
  },
  {
    id: 'frm-paribarik-card',
    section: 'forms_portals',
    title: 'পারিবারিক সনদ আবেদন ফরম',
    subtitle: 'পরিবারের সব সদস্যের বিবরণসহ প্রিন্টযোগ্য পারিবারিক সনদ ছক',
    accentHex: '#0369A1',
    iconKey: 'card_reg',
    action: { kind: 'form', formId: 'frm-family-sanad', title: 'পারিবারিক সনদ আবেদন' },
  },
  {
    id: 'frm-birth-card',
    section: 'forms_portals',
    title: 'জন্ম নিবন্ধন আবেদন ফরম',
    subtitle: 'নতুন জন্ম নিবন্ধন ও তথ্য সংশোধনের খসড়া প্রিন্ট ফরম',
    accentHex: '#15803D',
    iconKey: 'card_reg',
    action: { kind: 'form', formId: 'frm-birth-reg', title: 'জন্ম নিবন্ধন আবেদন' },
  },
  {
    id: 'frm-death-card',
    section: 'forms_portals',
    title: 'মৃত্যু নিবন্ধন আবেদন ফরম',
    subtitle: 'BDRIS মৃত্যু নিবন্ধনের প্রিন্টযোগ্য আবেদন তথ্য ছক',
    accentHex: '#991B1B',
    iconKey: 'card_reg',
    action: { kind: 'form', formId: 'frm-death-reg', title: 'মৃত্যু নিবন্ধন আবেদন' },
  },
  {
    id: 'frm-fuel-card',
    section: 'forms_portals',
    title: 'জ্বালানি তেলের আবেদন ফরম',
    subtitle: 'কৃষি সেচ ও জেনারেটরের জ্বালানি তেল বরাদ্দের প্রিন্ট ফরম',
    accentHex: '#6D28D9',
    iconKey: 'receipt',
    action: { kind: 'form', formId: 'frm-fuel-application', title: 'জ্বালানি তেলের আবেদন ফরম' },
  },
  {
    id: 'pt-bdris-verify',
    section: 'forms_portals',
    title: 'জন্ম ও মৃত্যু নিবন্ধন অনলাইন যাচাই ✓',
    subtitle: 'BDRIS সরকারি সার্ভার থেকে জন্ম/মৃত্যু সনদ সরাসরি যাচাই করুন',
    accentHex: '#16A34A',
    iconKey: 'globe',
    action: { kind: 'external', url: 'https://everify.bdris.gov.bd/' },
  },
  {
    id: 'pt-bhata-portal',
    section: 'forms_portals',
    title: 'সামাজিক ভাতা পোর্টাল (MIS)',
    subtitle: 'বয়স্ক, বিধবা ও প্রতিবন্ধী ভাতা অনলাইন আবেদন পোর্টাল',
    accentHex: '#047857',
    iconKey: 'globe',
    action: { kind: 'external', url: 'https://mis.bhata.gov.bd/onlineApplication' },
  },
  {
    id: 'pt-exam-result',
    section: 'forms_portals',
    title: 'Exam Result Check BD',
    subtitle: 'SSC, HSC ও বোর্ড পরীক্ষার ফলাফল ও মার্কশিট পোর্টাল',
    accentHex: '#4F46E5',
    iconKey: 'globe',
    action: { kind: 'external', url: 'http://www.educationboardresults.gov.bd/' },
  },
  {
    id: 'pt-job-finder',
    section: 'forms_portals',
    title: 'Job Circular Finder BD (Teletalk)',
    subtitle: 'বাংলাদেশ সব সরকারি চাকরির আবেদন ও প্রবেশপত্র পোর্টাল',
    accentHex: '#2563EB',
    iconKey: 'circular',
    action: { kind: 'external', url: 'https://alljobs.teletalk.com.bd/' },
  },
  {
    id: 'pt-mygov',
    section: 'forms_portals',
    title: 'Online Services Apply BD (myGov)',
    subtitle: 'আমার সরকার — সরকারি সব অনলাইন নাগরিক সেবার একীভূত পোর্টাল',
    accentHex: '#059669',
    iconKey: 'globe',
    action: { kind: 'external', url: 'https://www.mygov.bd/' },
  },
  {
    id: 'pt-airline-visa',
    section: 'forms_portals',
    title: 'Airline Ticket & Online Visa Check',
    subtitle: 'বাংলাদেশ বিমান ফ্লাইট টিকিট ও ই-ভিসা যাচাই পোর্টাল',
    accentHex: '#0284C7',
    iconKey: 'globe',
    action: { kind: 'external', url: 'https://www.biman-airlines.com/' },
  },
  {
    id: 'pt-travel-ticket',
    section: 'forms_portals',
    title: 'Travel Ticket Booking (BD Railway)',
    subtitle: 'বাংলাদেশ রেলওয়ে অনলাইন ই-টিকিট বুকিং পোর্টাল',
    accentHex: '#0369A1',
    iconKey: 'globe',
    action: { kind: 'external', url: 'https://eticket.railway.gov.bd/' },
  },
];

export interface UsefulLinkItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Govt Service' | 'Education' | 'Job Portal' | 'Citizen';
  url: string;
  isCustom?: boolean;
}

export const INITIAL_USEFUL_LINKS: UsefulLinkItem[] = [
  {
    id: 'lnk-nid',
    title: 'NID Service (জাতীয় পরিচয়পত্র সেবা)',
    subtitle: 'নতুন ভোটার, এনআইডি সংশোধন, রি-ইস্যু ও কার্ড ডাউনলোড পোর্টাল',
    category: 'Govt Service',
    url: 'https://services.nidw.gov.bd/nid-pub/',
  },
  {
    id: 'lnk-bdris',
    title: 'BDRIS (জন্ম ও মৃত্যু নিবন্ধন)',
    subtitle: 'নতুন জন্ম নিবন্ধন আবেদন, সংশোধন ও যাচাই পোর্টাল',
    category: 'Govt Service',
    url: 'https://bdris.gov.bd/',
  },
  {
    id: 'lnk-bdris-verify',
    title: 'জন্ম ও মৃত্যু নিবন্ধন অনলাইন যাচাই ✓',
    subtitle: 'সরাসরি BDRIS সার্ভারে নিবন্ধন সনদ নম্বর দিয়ে তথ্য যাচাই',
    category: 'Govt Service',
    url: 'https://everify.bdris.gov.bd/',
  },
  {
    id: 'lnk-epassport',
    title: 'E-Passport Portal (ই-পাসপোর্ট)',
    subtitle: 'অনলাইন ই-পাসপোর্ট আবেদন ও স্ট্যাটাস চেক',
    category: 'Govt Service',
    url: 'https://www.epassport.gov.bd/',
  },
  {
    id: 'lnk-mygov',
    title: 'myGov (আমার সরকার নাগরিক সেবা)',
    subtitle: 'সরকারি সব মন্ত্রণালয় ও দপ্তরের অনলাইন আবেদন পোর্টাল',
    category: 'Citizen',
    url: 'https://www.mygov.bd/',
  },
  {
    id: 'lnk-alljobs',
    title: 'Teletalk All Jobs (টেলিটক অল জবস)',
    subtitle: 'সব সরকারি চাকরির বিজ্ঞপ্তি, আবেদন ও প্রবেশপত্র পোর্টাল',
    category: 'Job Portal',
    url: 'https://alljobs.teletalk.com.bd/',
  },
  {
    id: 'lnk-edu-board',
    title: 'Education Board Results (বোর্ড রেজাল্ট)',
    subtitle: 'SSC, HSC, দাখিল, আলিম ও কারিগরি পরীক্ষার মার্কশিটসহ ফলাফল',
    category: 'Education',
    url: 'http://www.educationboardresults.gov.bd/',
  },
  {
    id: 'lnk-nu',
    title: 'National University Admission & Result',
    subtitle: 'জাতীয় বিশ্ববিদ্যালয়ের অনার্স, ডিগ্রি ও মাস্টার্স ভর্তি এবং রেজাল্ট',
    category: 'Education',
    url: 'https://www.nu.ac.bd/',
  },
  {
    id: 'lnk-land',
    title: 'ভূমি সেবা (e-Porcha ও নামজারি)',
    subtitle: 'খতিয়ান / পর্চা আবেদন, ভূমি উন্নয়ন কর ও ই-নামজারি পোর্টাল',
    category: 'Govt Service',
    url: 'https://land.gov.bd/',
  },
  {
    id: 'lnk-tin',
    title: 'e-TIN Registration (জাতীয় রাজস্ব বোর্ড)',
    subtitle: 'নতুন ই-টিআইএন সার্টিফিকেট রেজিস্ট্রেশন ও আয়কর রিটার্ন',
    category: 'Govt Service',
    url: 'https://secure.incometax.gov.bd/TINHome',
  },
  {
    id: 'lnk-pcc',
    title: 'Police Clearance Certificate (পুলিশ ক্লিয়ারেন্স)',
    subtitle: 'বিদেশ গমন বা চাকরির জন্য অনলাইন পুলিশ ক্লিয়ারেন্স আবেদন',
    category: 'Citizen',
    url: 'https://pcc.police.gov.bd/',
  },
  {
    id: 'lnk-brta',
    title: 'BRTA Service Portal (ড্রাইভিং লাইসেন্স)',
    subtitle: 'লার্নার, স্মার্ট কার্ড ড্রাইভিং লাইসেন্স ও যানবাহনের ট্যাক্স টোকেন',
    category: 'Citizen',
    url: 'https://bsp.brta.gov.bd/',
  },
  {
    id: 'lnk-bhata',
    title: 'সামাজিক নিরাপত্তা ভাতা আবেদন (MIS)',
    subtitle: 'বয়স্ক ভাতা, বিধবা ভাতা ও প্রতিবন্ধী ভাতা অনলাইন আবেদন পোর্টাল',
    category: 'Govt Service',
    url: 'https://mis.bhata.gov.bd/onlineApplication',
  },
  {
    id: 'lnk-proteyton',
    title: 'প্রত্যয়ন / নাগরিক সনদ পোর্টাল (Prottoyon)',
    subtitle: 'ইউনিয়ন ও পৌরসভা থেকে অনলাইন নাগরিক ও ওয়ারিশ সনদ আবেদন',
    category: 'Citizen',
    url: 'https://prottoyon.gov.bd/',
  },
  {
    id: 'lnk-railway',
    title: 'Bangladesh Railway E-Ticket (ট্রেনের টিকিট)',
    subtitle: 'অনলাইন ট্রেন টিকিট বুকিং ও যাচাই পোর্টাল',
    category: 'Citizen',
    url: 'https://eticket.railway.gov.bd/',
  },
  {
    id: 'lnk-biman',
    title: 'Biman Airlines & Visa Portal',
    subtitle: 'ফ্লাইট টিকিট স্ট্যাটাস ও অনলাইন ভিসা তথ্য যাচাই',
    category: 'Citizen',
    url: 'https://www.biman-airlines.com/',
  },
];

export interface PrintableFormItem {
  id: PrintableFormId;
  title: string;
  category: string;
  description: string;
  pageNote: string;
}

export const PRINTABLE_FORMS_DIRECTORY: PrintableFormItem[] = [
  {
    id: 'frm-family-card-2026',
    title: 'ফ্যামিলি কার্ড ও টিসিবি শুমারি তথ্য ফরম-২০২৬',
    category: 'শুমারি ও টিসিবি ফরম',
    description: 'পরিবার প্রধান ও সদস্যদের NID সহ শুমারি তথ্য সংগ্রহ ও সরাসরি A4 প্রিন্ট ফরম।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-voter-transfer-13',
    title: 'ভোটার স্থানান্তর আবেদন ফরম (ফরম-১৩)',
    category: 'NID ও ভোটার ফরম',
    description: 'ভোটার এলাকা স্থানান্তর (মাইগ্রেশন) আবেদনের জন্য নির্ধারিত ফরম-১৩ ছক।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-nid-correction',
    title: 'জাতীয় পরিচয়পত্র (NID) সংশোধন আবেদন ও অঙ্গীকারনামা ছক',
    category: 'NID ও ভোটার ফরম',
    description: 'নাম, পিতা/মাতার নাম, জন্ম তারিখ বা ঠিকানা সংশোধনের জন্য সরাসরি প্রিন্টযোগ্য A4 ফরম্যাট।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-warish-sanad',
    title: 'ওয়ারিশ সনদ আবেদন ও তালিকা ছক',
    category: 'সনদ ও প্রত্যয়নপত্র',
    description: 'ইউনিয়ন পরিষদ বা পৌরসভায় দাখিলের জন্য মৃত ব্যক্তির আইনানুগ ওয়ারিশ তালিকা ফরম।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-family-sanad',
    title: 'পারিবারিক সনদ আবেদন ও সদস্য বিবরণ ফরম',
    category: 'সনদ ও প্রত্যয়নপত্র',
    description: 'পারিবারিক সনদ উত্তোলনের জন্য পরিবারের সকল সদস্যের তথ্য সংগ্রহ ছক।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-birth-reg',
    title: 'নতুন জন্ম নিবন্ধন ও তথ্য সংশোধন আবেদন ফরম',
    category: 'জন্ম ও মৃত্যু নিবন্ধন',
    description: 'ইউনিয়ন পরিষদ, পৌরসভা বা সিটি কর্পোরেশনে জমা দেওয়ার উপযোগী জন্ম নিবন্ধন তথ্য ফরম।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-death-reg',
    title: 'মৃত্যু নিবন্ধন আবেদন ফরম (BDRIS)',
    category: 'জন্ম ও মৃত্যু নিবন্ধন',
    description: 'মৃত্যু সনদ উত্তোলনের জন্য প্রয়োজনীয় তথ্য ও দাখিল ছক।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-bhata',
    title: 'বয়স্ক / বিধবা / প্রতিবন্ধী ভাতা আবেদন তথ্য ফরম',
    category: 'সমাজসেবা ভাতা',
    description: 'সমাজসেবা অধিদপ্তরের অনলাইন ভাতা আবেদনের পূর্বে গ্রাহকের তথ্য সংগ্রহ ও কাগজপত্র যাচাই ফরম।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-character-cert',
    title: 'চারিত্রিক ও নাগরিকত্ব সনদপত্র ফরম্যাট (বাংলা)',
    category: 'সনদ ও প্রত্যয়নপত্র',
    description: 'ইউনিয়ন পরিষদ, পৌরসভা বা শিক্ষা প্রতিষ্ঠানে ব্যবহারের জন্য প্রিন্টযোগ্য সনদপত্র ফরম্যাট।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-trade-license',
    title: 'ট্রেড লাইসেন্স আবেদন ও ব্যবসা তথ্য ফরম',
    category: 'ব্যবসা ও লাইসেন্স',
    description: 'দোকান, স্টুডিও ও ক্ষুদ্র ব্যবসার নতুন ট্রেড লাইসেন্স ও নবায়নের তথ্য সংগ্রহ ফরম।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
  {
    id: 'frm-fuel-application',
    title: 'কৃষি সেচ ও জ্বালানি তেলের আবেদন ফরম',
    category: 'নাগরিক আবেদন',
    description: 'কৃষি যন্ত্র ও জেনারেটরের জন্য জ্বালানি তেল বরাদ্দের প্রিন্টযোগ্য আবেদন ছক।',
    pageNote: 'A4 Portrait · Ready to Print',
  },
];

export interface JobCircularItem {
  id: string;
  title: string;
  organization: string;
  category: 'Govt' | 'Bank' | 'NGO / Private' | 'Teaching';
  postsCount: string;
  qualification: string;
  deadline: string;
  applyUrl: string;
  isCustom?: boolean;
}

export const INITIAL_JOB_CIRCULARS: JobCircularItem[] = [
  {
    id: 'job-teletalk-all',
    title: 'সকল মন্ত্রণালয় ও অধিদপ্তর নিয়োগ বিজ্ঞপ্তি (Teletalk)',
    organization: 'বাংলাদেশ সরকারি কর্ম কমিশন ও টেলিটক পোর্টাল',
    category: 'Govt',
    postsCount: 'চলমান সব পদ',
    qualification: '৮ম শ্রেণি / এসএসসি / এইচএসসি / স্নাতক',
    deadline: 'সর্বশেষ আপডেট দেখুন',
    applyUrl: 'https://alljobs.teletalk.com.bd/',
  },
  {
    id: 'job-dpe',
    title: 'সরকারি প্রাথমিক বিদ্যালয় সহকারী শিক্ষক ও অফিস সহায়ক',
    organization: 'প্রাথমিক শিক্ষা অধিদপ্তর (DPE)',
    category: 'Teaching',
    postsCount: 'বৃহৎ নিয়োগ সার্কুলার',
    qualification: 'স্নাতক / এইচএসসি (পদ অনুযায়ী)',
    deadline: 'পোর্টাল অনুযায়ী',
    applyUrl: 'http://dpe.teletalk.com.bd/',
  },
  {
    id: 'job-bb-bank',
    title: 'সমন্বিত ব্যাংক অফিসার (সাধারণ ও ক্যাশ)',
    organization: 'ব্যাংকার্স সিলেকশন কমিটি, বাংলাদেশ ব্যাংক',
    category: 'Bank',
    postsCount: 'একাধিক সরকারি ব্যাংক',
    qualification: 'যেকোনো বিষয়ে স্নাতক / স্নাতকোত্তর',
    deadline: 'আবেদন চলমান',
    applyUrl: 'https://erecruitment.bb.org.bd/',
  },
  {
    id: 'job-police',
    title: 'বাংলাদেশ পুলিশ (টিআরসি কনস্টেবল ও অফিস সহকারী)',
    organization: 'বাংলাদেশ পুলিশ হেডকোয়ার্টার্স',
    category: 'Govt',
    postsCount: 'জেলা ভিত্তিক কোটা',
    qualification: 'এসএসসি / এইচএসসি পাশ',
    deadline: 'অফিশিয়াল পোর্টাল',
    applyUrl: 'http://police.teletalk.com.bd/',
  },
  {
    id: 'job-ntrca',
    title: 'বেসরকারি শিক্ষক নিবন্ধন ও প্রভাষক আবেদন (NTRCA)',
    organization: 'বেসরকারি শিক্ষক নিবন্ধন ও প্রত্যয়ন কর্তৃপক্ষ',
    category: 'Teaching',
    postsCount: 'স্কুল-কলেজ-মাদ্রাসা',
    qualification: 'স্নাতক / ফাজিল / মাস্টার্স',
    deadline: 'পোর্টাল অনুযায়ী',
    applyUrl: 'http://ntrca.teletalk.com.bd/',
  },
  {
    id: 'job-brac-ngo',
    title: 'ব্র্যাক ও দেশের শীর্ষস্থানীয় এনজিও ফিল্ড অফিসার',
    organization: 'BRAC / ASA / গ্রামীণ ব্যাংক',
    category: 'NGO / Private',
    postsCount: 'সারাদেশে নিয়োগ',
    qualification: 'এইচএসসি / স্নাতক পাশ',
    deadline: 'নিয়মিত আবেদন',
    applyUrl: 'https://careers.brac.net/',
  },
];
