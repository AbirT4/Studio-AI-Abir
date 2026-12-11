import React from 'react';
import {
  Briefcase,
  Calculator,
  Calendar,
  Camera,
  CreditCard,
  FileCheck2,
  FileImage,
  FilePlus2,
  Files,
  FileText,
  Globe,
  ImageDown,
  Keyboard,
  Languages,
  Mic,
  PenTool,
  Phone,
  QrCode,
  Receipt,
  ScanBarcode,
  ScanLine,
  ScrollText,
  Sparkles,
  Table2,
  Tv,
  UserCheck,
  Users,
  Wand2,
} from 'lucide-react';
import { CustomStudioFeature, LiveSiteConfig, ModuleId } from '../types/studio';
import { STUDIO_SERVICE_CARDS, StudioServiceCardItem } from '../data/studioDirectoryData';

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL((raw || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const VALID_ICON_KEYS = new Set<StudioServiceCardItem['iconKey']>([
  'camera',
  'idcard',
  'scan',
  'user_photo',
  'pen',
  'receipt',
  'cv',
  'qr',
  'letterhead',
  'wand',
  'compress',
  'pdf_up',
  'pdf_down',
  'bijoy',
  'circular',
  'whatsapp',
  'calendar',
  'globe',
  'sparkles',
  'card_reg',
  'mic',
  'tv',
  'phone',
  'table',
  'barcode',
  'calc',
  'keyboard',
  'users',
  'handwriting',
  'templates',
]);

export type MergedServiceCard =
  | { type: 'builtin'; card: StudioServiceCardItem }
  | { type: 'custom'; custom: CustomStudioFeature; card: StudioServiceCardItem };

export function ServiceCardIcon({
  iconKey,
  className = 'h-5 w-5',
}: {
  iconKey: StudioServiceCardItem['iconKey'];
  className?: string;
}) {
  switch (iconKey) {
    case 'camera':
      return <Camera className={className} />;
    case 'idcard':
      return <CreditCard className={className} />;
    case 'scan':
      return <ScanLine className={className} />;
    case 'user_photo':
      return <UserCheck className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    case 'receipt':
      return <Receipt className={className} />;
    case 'cv':
      return <FileText className={className} />;
    case 'qr':
      return <QrCode className={className} />;
    case 'letterhead':
      return <ScrollText className={className} />;
    case 'wand':
      return <Wand2 className={className} />;
    case 'compress':
      return <ImageDown className={className} />;
    case 'pdf_up':
      return <FilePlus2 className={className} />;
    case 'pdf_down':
      return <FileImage className={className} />;
    case 'bijoy':
      return <Languages className={className} />;
    case 'circular':
      return <Briefcase className={className} />;
    case 'whatsapp':
      return <Globe className={className} />;
    case 'calendar':
      return <Calendar className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'card_reg':
      return <FileCheck2 className={className} />;
    case 'mic':
      return <Mic className={className} />;
    case 'tv':
      return <Tv className={className} />;
    case 'phone':
      return <Phone className={className} />;
    case 'table':
      return <Table2 className={className} />;
    case 'barcode':
      return <ScanBarcode className={className} />;
    case 'calc':
      return <Calculator className={className} />;
    case 'keyboard':
      return <Keyboard className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'handwriting':
      return <PenTool className={className} />;
    case 'templates':
      return <Files className={className} />;
    default:
      return <Globe className={className} />;
  }
}

export function getLiveMergedStudioFeatures(
  liveSiteConfig?: LiveSiteConfig
): MergedServiceCard[] {
  const disabledFeat = new Set(liveSiteConfig?.disabledFeatureIds || []);
  const disabledMods = new Set(liveSiteConfig?.disabledModuleIds || []);

  const customList: MergedServiceCard[] = (liveSiteConfig?.customFeatures || [])
    .filter((f) => {
      if (!f.enabled) return false;
      if (disabledFeat.has(f.id)) return false;
      if (f.actionType === 'module' && f.moduleId && disabledMods.has(f.moduleId)) {
        return false;
      }
      return true;
    })
    .map((f) => {
      const iconKey = VALID_ICON_KEYS.has(f.iconKey as StudioServiceCardItem['iconKey'])
        ? (f.iconKey as StudioServiceCardItem['iconKey'])
        : 'sparkles';
      const modId = (f.moduleId || 'home') as ModuleId;
      const card: StudioServiceCardItem = {
        id: f.id,
        section: f.section,
        title: f.title,
        subtitle: f.subtitle,
        accentHex: f.accentHex || '#0F4C81',
        iconKey,
        action:
          f.actionType === 'url'
            ? {
                kind: 'external',
                url: isSafeHttpUrl(f.targetUrl) ? f.targetUrl : 'https://bangladesh.gov.bd',
              }
            : { kind: 'module', moduleId: modId },
      };
      return { type: 'custom', custom: f, card };
    });

  const builtInList: MergedServiceCard[] = STUDIO_SERVICE_CARDS.filter((c) => {
    if (disabledFeat.has(c.id)) return false;
    if (c.action.kind === 'module' && disabledMods.has(c.action.moduleId)) {
      return false;
    }
    return true;
  }).map((card) => ({ type: 'builtin', card }));

  return [...customList, ...builtInList];
}
