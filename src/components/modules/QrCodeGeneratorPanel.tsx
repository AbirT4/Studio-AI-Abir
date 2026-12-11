import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  Check,
  Copy,
  Download,
  FileCode2,
  Globe,
  ImagePlus,
  Link2,
  MapPin,
  MessageCircle,
  PenTool,
  Phone,
  QrCode,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  UserSquare2,
  Wifi,
  X,
} from 'lucide-react';
import { IncomingQrPayload, ShopProfile } from '../../types/studio';

type QrPresetType =
  | 'url'
  | 'whatsapp'
  | 'social'
  | 'vcard'
  | 'wifi'
  | 'maps'
  | 'contact';

type SocialPlatform = 'Facebook' | 'Instagram' | 'YouTube' | 'LinkedIn' | 'TikTok';
type CenterMode = 'none' | 'icon' | 'logo' | 'text';
type CenterShape = 'rounded' | 'circle';
type CenterIconId =
  | 'globe'
  | 'whatsapp'
  | 'phone'
  | 'share'
  | 'map'
  | 'wifi'
  | 'store'
  | 'camera'
  | 'star'
  | 'check';

interface SavedQrItem {
  id: string;
  title: string;
  presetType: QrPresetType;
  payload: string;
  fgColor: string;
  bgColor: string;
  caption: string;
  centerBadge: string;
  centerMode?: CenterMode;
  centerIcon?: CenterIconId;
  centerLogoUrl?: string | null;
  centerShape?: CenterShape;
  centerSizePct?: number;
  centerColorOverride?: string | null;
  showCenterFrame?: boolean;
  createdAt: string;
}

interface QrCodeGeneratorPanelProps {
  shopProfile: ShopProfile;
  onAddQrToLetterhead?: (qr: IncomingQrPayload) => void;
}

const STORAGE_QR_HISTORY_KEY = 'abirstudio_qr_history_v1';

const FG_SWATCHES = [
  '#000000',
  '#0F4C81',
  '#0F766E',
  '#1E293B',
  '#991B1B',
  '#6D28D9',
  '#065F46',
  '#FFFFFF',
];

const BG_SWATCHES = [
  '#FFFFFF',
  '#FFFBEB',
  '#F0F9FF',
  '#ECFDF5',
  '#F1F5F9',
  '#0F172A',
  '#0F4C81',
];

// Clean 24x24 stroke-based vector paths used identically on HTML5 Canvas (Path2D) and Vector SVG exports
const CENTER_ICONS: Array<{
  id: CenterIconId;
  label: string;
  paths: string[];
}> = [
  {
    id: 'globe',
    label: 'Web',
    paths: [
      'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z',
      'M2 12h20',
      'M12 2a15.3 15.3 0 0 1 4 10a15.3 15.3 0 0 1-4 10a15.3 15.3 0 0 1-4-10a15.3 15.3 0 0 1 4-10z',
    ],
  },
  {
    id: 'whatsapp',
    label: 'Chat',
    paths: [
      'M7.9 20A9 9 0 1 0 4 16.1L2 22z',
      'M8.5 10.5c.4 1.6 1.9 3.1 3.5 3.5l1.2-.8c.4-.2.8-.1 1.1.2l1.1 1.1c.3.3.2.8-.1 1.1c-.9.7-2.2.9-3.6.3c-2.2-1-4.1-2.9-5.1-5.1c-.6-1.4-.4-2.7.3-3.6c.3-.3.8-.4 1.1-.1l1.1 1.1c.3.3.4.7.2 1.1z',
    ],
  },
  {
    id: 'phone',
    label: 'Call',
    paths: [
      'M22 16.92v3a2 2 0 0 1-2.18 2a19.79 19.79 0 0 1-8.63-3.07a19.5 19.5 0 0 1-6-6a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z',
    ],
  },
  {
    id: 'share',
    label: 'Social',
    paths: [
      'M18 2a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
      'M6 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
      'M18 16a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
      'M8.59 13.51l6.83 3.98',
      'M15.41 6.51l-6.82 3.98',
    ],
  },
  {
    id: 'map',
    label: 'Map',
    paths: [
      'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z',
      'M12 7a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
    ],
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    paths: [
      'M5 12.55a11 11 0 0 1 14.08 0',
      'M1.42 9a16 16 0 0 1 21.16 0',
      'M8.53 16.11a6 6 0 0 1 6.95 0',
      'M12 20h.01',
    ],
  },
  {
    id: 'store',
    label: 'Shop',
    paths: [
      'M3 9l1-5h16l1 5',
      'M3 9a3 3 0 0 0 6 0a3 3 0 0 0 6 0a3 3 0 0 0 6 0',
      'M5 12v8h14v-8',
      'M9 20v-5h6v5',
    ],
  },
  {
    id: 'camera',
    label: 'Studio',
    paths: [
      'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z',
      'M12 10a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
    ],
  },
  {
    id: 'star',
    label: 'Brand',
    paths: [
      'M12 2l3.09 6.26L22 9.27l-5 4.87l1.18 6.88L12 17.77l-6.18 3.25L7 14.14L2 9.27l6.91-1.01z',
    ],
  },
  {
    id: 'check',
    label: 'Verify',
    paths: [
      'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z',
      'M9 12l2 2l4-4',
    ],
  },
];

function normalizeHex(input: string, fallback: string): string {
  const cleaned = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [, r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function getRelativeLuminance(hex: string): number {
  const norm = normalizeHex(hex, '#000000');
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const linear = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return (bright + 0.05) / (dark + 0.05);
}

function getReadableTextOnColor(hex: string): string {
  return getRelativeLuminance(hex) > 0.48 ? '#0F172A' : '#FFFFFF';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function resizeLogoFileToDataUrl(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

  const img = await loadImage(rawUrl);
  const maxDim = 180;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const targetW = Math.max(1, Math.round((img.width || maxDim) * scale));
  const targetH = Math.max(1, Math.round((img.height || maxDim) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/png');
}

function buildSocialUrl(platform: SocialPlatform, handleOrUrl: string): string {
  const val = handleOrUrl.trim();
  if (!val) return 'https://facebook.com';
  if (/^https?:\/\//i.test(val)) return val;
  const clean = val.replace(/^@/, '');
  switch (platform) {
    case 'Facebook':
      return `https://facebook.com/${clean}`;
    case 'Instagram':
      return `https://instagram.com/${clean}`;
    case 'YouTube':
      return `https://youtube.com/@${clean}`;
    case 'LinkedIn':
      return `https://linkedin.com/in/${clean}`;
    case 'TikTok':
      return `https://tiktok.com/@${clean}`;
  }
}

function formatBdWhatsApp(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const normalized = digits.startsWith('0') ? `88${digits}` : digits || '8801700000000';
  const base = `https://wa.me/${normalized}`;
  return message.trim() ? `${base}?text=${encodeURIComponent(message.trim())}` : base;
}

export const QrCodeGeneratorPanel: React.FC<QrCodeGeneratorPanelProps> = ({
  shopProfile,
  onAddQrToLetterhead,
}) => {
  const [presetType, setPresetType] = useState<QrPresetType>('url');

  // Form states per preset
  const [urlValue, setUrlValue] = useState('https://abirstudio.com');
  const [waPhone, setWaPhone] = useState(shopProfile.phone || '+880 1700-000000');
  const [waMessage, setWaMessage] = useState('Hello, I would like to inquire about your studio services.');
  const [socialPlatform, setSocialPlatform] = useState<SocialPlatform>('Facebook');
  const [socialHandle, setSocialHandle] = useState('abirstudio.bd');

  const [vcardName, setVcardName] = useState('Md. Abir Hossain');
  const [vcardOrg, setVcardOrg] = useState(shopProfile.shopName || 'ABIR STUDIO AI');
  const [vcardTitle, setVcardTitle] = useState('Proprietor & Coordinator');
  const [vcardPhone, setVcardPhone] = useState(shopProfile.phone || '+880 1700-000000');
  const [vcardEmail, setVcardEmail] = useState('contact@abirstudio.com');
  const [vcardWeb, setVcardWeb] = useState('https://abirstudio.com');
  const [vcardAddr, setVcardAddr] = useState(shopProfile.address || 'Dhaka, Bangladesh');

  const [wifiSsid, setWifiSsid] = useState('ABIR_STUDIO_AI_5G');
  const [wifiPass, setWifiPass] = useState('studio2026');
  const [wifiSecurity, setWifiSecurity] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');

  const [mapsQuery, setMapsQuery] = useState('New Market Road, Dhaka 1205');
  const [contactMode, setContactMode] = useState<'tel' | 'mailto' | 'text'>('tel');
  const [contactValue, setContactValue] = useState(shopProfile.phone || '+8801700000000');

  // Visual styling
  const [fgColor, setFgColor] = useState('#0F4C81');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [fgHexInput, setFgHexInput] = useState('#0F4C81');
  const [bgHexInput, setBgHexInput] = useState('#FFFFFF');
  const [errorLevel, setErrorLevel] = useState<'L' | 'M' | 'Q' | 'H'>('Q');
  const [quietMargin, setQuietMargin] = useState<number>(2);
  const [caption, setCaption] = useState('Scan to Visit');

  // Center Logo / Icon customization
  const [centerMode, setCenterMode] = useState<CenterMode>('none');
  const [centerIcon, setCenterIcon] = useState<CenterIconId>('globe');
  const [centerLogoUrl, setCenterLogoUrl] = useState<string | null>(null);
  const [centerBadge, setCenterBadge] = useState('AS');
  const [centerShape, setCenterShape] = useState<CenterShape>('rounded');
  const [centerSizePct, setCenterSizePct] = useState<number>(20);
  const [centerColorOverride, setCenterColorOverride] = useState<string | null>(null);
  const [showCenterFrame, setShowCenterFrame] = useState<boolean>(true);
  const [logoUploadError, setLogoUploadError] = useState<string>('');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Outputs
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [sentNotice, setSentNotice] = useState(false);

  const [savedList, setSavedList] = useState<SavedQrItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_QR_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_QR_HISTORY_KEY, JSON.stringify(savedList.slice(0, 12)));
    } catch {
      // ignore
    }
  }, [savedList]);

  useEffect(() => {
    setFgHexInput(fgColor.toUpperCase());
  }, [fgColor]);

  useEffect(() => {
    setBgHexInput(bgColor.toUpperCase());
  }, [bgColor]);

  const hasActiveCenter = useMemo(() => {
    if (centerMode === 'icon') return true;
    if (centerMode === 'logo') return Boolean(centerLogoUrl);
    if (centerMode === 'text') return Boolean(centerBadge.trim());
    return false;
  }, [centerBadge, centerLogoUrl, centerMode]);

  const contrastRatio = useMemo(
    () => getContrastRatio(fgColor, bgColor),
    [bgColor, fgColor]
  );

  const encodedPayload = useMemo(() => {
    switch (presetType) {
      case 'url': {
        const raw = urlValue.trim();
        if (!raw) return 'https://abirstudio.com';
        return /^[a-z]+:/i.test(raw) ? raw : `https://${raw}`;
      }
      case 'whatsapp':
        return formatBdWhatsApp(waPhone, waMessage);
      case 'social':
        return buildSocialUrl(socialPlatform, socialHandle);
      case 'vcard':
        return [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `FN:${vcardName.trim() || 'Business Contact'}`,
          vcardOrg.trim() ? `ORG:${vcardOrg.trim()}` : '',
          vcardTitle.trim() ? `TITLE:${vcardTitle.trim()}` : '',
          vcardPhone.trim() ? `TEL;TYPE=CELL:${vcardPhone.trim()}` : '',
          vcardEmail.trim() ? `EMAIL:${vcardEmail.trim()}` : '',
          vcardWeb.trim() ? `URL:${vcardWeb.trim()}` : '',
          vcardAddr.trim() ? `ADR:;;${vcardAddr.trim()};;;;` : '',
          'END:VCARD',
        ]
          .filter(Boolean)
          .join('\n');
      case 'wifi':
        return `WIFI:T:${wifiSecurity};S:${wifiSsid.trim()};P:${
          wifiSecurity === 'nopass' ? '' : wifiPass
        };;`;
      case 'maps': {
        const q = mapsQuery.trim();
        if (/^https?:\/\//i.test(q)) return q;
        return `https://maps.google.com/?q=${encodeURIComponent(q || 'Dhaka, Bangladesh')}`;
      }
      case 'contact':
        if (contactMode === 'tel') {
          return `tel:${contactValue.trim().replace(/\s+/g, '')}`;
        }
        if (contactMode === 'mailto') {
          return `mailto:${contactValue.trim()}`;
        }
        return contactValue.trim() || 'ABIR STUDIO AI';
    }
  }, [
    contactMode,
    contactValue,
    mapsQuery,
    presetType,
    socialHandle,
    socialPlatform,
    urlValue,
    vcardAddr,
    vcardEmail,
    vcardName,
    vcardOrg,
    vcardPhone,
    vcardTitle,
    vcardWeb,
    waMessage,
    waPhone,
    wifiPass,
    wifiSecurity,
    wifiSsid,
  ]);

  // Render crisp high-resolution QR PNG + Vector SVG whenever inputs, colors, or center logo/icon change
  useEffect(() => {
    let cancelled = false;

    const generate = async () => {
      const cleanText = encodedPayload || 'https://abirstudio.com';
      const safeFg = normalizeHex(fgColor, '#000000');
      const safeBg = normalizeHex(bgColor, '#FFFFFF');
      const effectiveLevel = hasActiveCenter ? 'H' : errorLevel;

      try {
        const size = 600;
        const qrCanvas = document.createElement('canvas');
        await QRCode.toCanvas(qrCanvas, cleanText, {
          width: size,
          margin: quietMargin,
          errorCorrectionLevel: effectiveLevel,
          color: {
            dark: safeFg,
            light: safeBg,
          },
        });

        if (cancelled) return;

        const cleanCaption = caption.trim().slice(0, 36);
        const hasCaption = Boolean(cleanCaption);
        const captionH = hasCaption ? 74 : 0;
        const totalH = size + captionH;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = size;
        outCanvas.height = totalH;
        const ctx = outCanvas.getContext('2d');

        const clampedPct = Math.min(26, Math.max(14, centerSizePct));
        const boxSize = Math.round(size * (clampedPct / 100));
        const bx = Math.round((size - boxSize) / 2);
        const by = Math.round((size - boxSize) / 2);
        const centerX = size / 2;
        const centerY = size / 2;
        const radius = centerShape === 'circle' ? boxSize / 2 : Math.round(boxSize * 0.22);
        const pad = 7;
        const badgeFill = normalizeHex(
          centerColorOverride || (centerMode === 'logo' ? safeBg : safeFg),
          safeFg
        );
        const iconSpec = CENTER_ICONS.find((ic) => ic.id === centerIcon) || CENTER_ICONS[0];
        const cleanBadge = centerBadge.trim().slice(0, 4).toUpperCase();

        // Preload uploaded logo if active
        let loadedLogo: HTMLImageElement | null = null;
        if (centerMode === 'logo' && centerLogoUrl) {
          try {
            loadedLogo = await loadImage(centerLogoUrl);
          } catch {
            loadedLogo = null;
          }
        }
        if (cancelled) return;

        if (ctx) {
          ctx.fillStyle = safeBg;
          ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
          ctx.drawImage(qrCanvas, 0, 0);

          if (hasActiveCenter) {
            ctx.save();

            // Protective outer border ring using QR background color
            if (showCenterFrame) {
              ctx.fillStyle = safeBg;
              ctx.beginPath();
              if (centerShape === 'circle') {
                ctx.arc(centerX, centerY, boxSize / 2 + pad, 0, Math.PI * 2);
              } else {
                ctx.roundRect(bx - pad, by - pad, boxSize + pad * 2, boxSize + pad * 2, radius + 5);
              }
              ctx.fill();
            }

            if (centerMode === 'logo' && loadedLogo) {
              // Clip center shape and draw uploaded logo
              ctx.save();
              ctx.beginPath();
              if (centerShape === 'circle') {
                ctx.arc(centerX, centerY, boxSize / 2, 0, Math.PI * 2);
              } else {
                ctx.roundRect(bx, by, boxSize, boxSize, radius);
              }
              ctx.clip();

              ctx.fillStyle = badgeFill;
              ctx.fillRect(bx, by, boxSize, boxSize);

              const innerPad = Math.round(boxSize * 0.08);
              const availW = boxSize - innerPad * 2;
              const availH = boxSize - innerPad * 2;
              const ratio = Math.min(availW / loadedLogo.width, availH / loadedLogo.height);
              const drawW = loadedLogo.width * ratio;
              const drawH = loadedLogo.height * ratio;
              ctx.drawImage(
                loadedLogo,
                centerX - drawW / 2,
                centerY - drawH / 2,
                drawW,
                drawH
              );
              ctx.restore();
            } else if (centerMode === 'icon') {
              ctx.fillStyle = badgeFill;
              ctx.beginPath();
              if (centerShape === 'circle') {
                ctx.arc(centerX, centerY, boxSize / 2, 0, Math.PI * 2);
              } else {
                ctx.roundRect(bx, by, boxSize, boxSize, radius);
              }
              ctx.fill();

              const iconTarget = boxSize * 0.56;
              const iconScale = iconTarget / 24;
              ctx.save();
              ctx.translate(centerX - iconTarget / 2, centerY - iconTarget / 2);
              ctx.scale(iconScale, iconScale);
              ctx.strokeStyle = getReadableTextOnColor(badgeFill);
              ctx.lineWidth = 2.1;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              iconSpec.paths.forEach((p) => {
                ctx.stroke(new Path2D(p));
              });
              ctx.restore();
            } else if (centerMode === 'text' && cleanBadge) {
              ctx.fillStyle = badgeFill;
              ctx.beginPath();
              if (centerShape === 'circle') {
                ctx.arc(centerX, centerY, boxSize / 2, 0, Math.PI * 2);
              } else {
                ctx.roundRect(bx, by, boxSize, boxSize, radius);
              }
              ctx.fill();

              ctx.fillStyle = getReadableTextOnColor(badgeFill);
              const fontFactor = cleanBadge.length >= 4 ? 0.31 : cleanBadge.length === 3 ? 0.36 : 0.43;
              ctx.font = `700 ${Math.round(boxSize * fontFactor)}px "Plus Jakarta Sans", system-ui, sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(cleanBadge, centerX, centerY + 2);
            }

            ctx.restore();
          }

          // Optional Caption Footer
          if (hasCaption) {
            ctx.fillStyle = safeFg;
            ctx.font = '700 28px "Plus Jakarta Sans", "Noto Sans Bengali", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cleanCaption, size / 2, size + captionH / 2 - 4);
          }

          setPreviewDataUrl(outCanvas.toDataURL('image/png'));
        }

        // Build matching Vector SVG with center badge/icon/logo + caption
        const rawQrSvg = await QRCode.toString(cleanText, {
          type: 'svg',
          width: size,
          margin: quietMargin,
          errorCorrectionLevel: effectiveLevel,
          color: {
            dark: safeFg,
            light: safeBg,
          },
        });

        if (cancelled) return;

        const nestedQrSvg = rawQrSvg.replace(
          '<svg ',
          `<svg x="0" y="0" width="${size}" height="${size}" `
        );

        let centerSvgGroup = '';
        if (hasActiveCenter) {
          const frameShapeSvg = showCenterFrame
            ? centerShape === 'circle'
              ? `<circle cx="${centerX}" cy="${centerY}" r="${boxSize / 2 + pad}" fill="${safeBg}" />`
              : `<rect x="${bx - pad}" y="${by - pad}" width="${boxSize + pad * 2}" height="${boxSize + pad * 2}" rx="${radius + 5}" fill="${safeBg}" />`
            : '';

          const badgeShapeSvg =
            centerShape === 'circle'
              ? `<circle cx="${centerX}" cy="${centerY}" r="${boxSize / 2}" fill="${badgeFill}" />`
              : `<rect x="${bx}" y="${by}" width="${boxSize}" height="${boxSize}" rx="${radius}" fill="${badgeFill}" />`;

          if (centerMode === 'logo' && centerLogoUrl) {
            const innerPad = Math.round(boxSize * 0.08);
            const logoBox = boxSize - innerPad * 2;
            const clipShape =
              centerShape === 'circle'
                ? `<circle cx="${centerX}" cy="${centerY}" r="${boxSize / 2}" />`
                : `<rect x="${bx}" y="${by}" width="${boxSize}" height="${boxSize}" rx="${radius}" />`;
            centerSvgGroup = `
              <g>
                ${frameShapeSvg}
                <defs><clipPath id="qr-center-clip">${clipShape}</clipPath></defs>
                <g clip-path="url(#qr-center-clip)">
                  ${badgeShapeSvg}
                  <image href="${escapeXml(centerLogoUrl)}" x="${bx + innerPad}" y="${by + innerPad}" width="${logoBox}" height="${logoBox}" preserveAspectRatio="xMidYMid meet" />
                </g>
              </g>`;
          } else if (centerMode === 'icon') {
            const iconTarget = boxSize * 0.56;
            const iconStroke = getReadableTextOnColor(badgeFill);
            const pathsMarkup = iconSpec.paths
              .map((p) => `<path d="${p}" />`)
              .join('');
            centerSvgGroup = `
              <g>
                ${frameShapeSvg}
                ${badgeShapeSvg}
                <svg x="${centerX - iconTarget / 2}" y="${centerY - iconTarget / 2}" width="${iconTarget}" height="${iconTarget}" viewBox="0 0 24 24" fill="none" stroke="${iconStroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  ${pathsMarkup}
                </svg>
              </g>`;
          } else if (centerMode === 'text' && cleanBadge) {
            const fontFactor = cleanBadge.length >= 4 ? 0.31 : cleanBadge.length === 3 ? 0.36 : 0.43;
            const fontSize = Math.round(boxSize * fontFactor);
            const textColor = getReadableTextOnColor(badgeFill);
            centerSvgGroup = `
              <g>
                ${frameShapeSvg}
                ${badgeShapeSvg}
                <text x="${centerX}" y="${centerY + 2}" text-anchor="middle" dominant-baseline="central" fill="${textColor}" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-weight="700" font-size="${fontSize}">${escapeXml(cleanBadge)}</text>
              </g>`;
          }
        }

        const captionSvg = hasCaption
          ? `<text x="${size / 2}" y="${size + captionH / 2 - 4}" text-anchor="middle" dominant-baseline="central" fill="${safeFg}" font-family="Plus Jakarta Sans, Noto Sans Bengali, system-ui, sans-serif" font-weight="700" font-size="28">${escapeXml(cleanCaption)}</text>`
          : '';

        const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${totalH}" viewBox="0 0 ${size} ${totalH}">
  <rect width="${size}" height="${totalH}" fill="${safeBg}" />
  ${nestedQrSvg}
  ${centerSvgGroup}
  ${captionSvg}
</svg>`;

        setSvgMarkup(fullSvg);
      } catch {
        // ignore transient generation errors
      }
    };

    void generate();

    return () => {
      cancelled = true;
    };
  }, [
    bgColor,
    caption,
    centerBadge,
    centerColorOverride,
    centerIcon,
    centerLogoUrl,
    centerMode,
    centerShape,
    centerSizePct,
    encodedPayload,
    errorLevel,
    fgColor,
    hasActiveCenter,
    quietMargin,
    showCenterFrame,
  ]);

  const handleSwapColors = () => {
    setFgColor(bgColor);
    setBgColor(fgColor);
  };

  const handleFgHexCommit = (val: string) => {
    setFgHexInput(val);
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim())) {
      setFgColor(normalizeHex(val, fgColor));
    }
  };

  const handleBgHexCommit = (val: string) => {
    setBgHexInput(val);
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim())) {
      setBgColor(normalizeHex(val, bgColor));
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLogoUploadError('');
    try {
      const resized = await resizeLogoFileToDataUrl(file);
      setCenterLogoUrl(resized);
      setCenterMode('logo');
    } catch {
      setLogoUploadError('Could not load that image. Please choose a valid PNG, JPG, or SVG file.');
    }
  };

  const handleDownloadPng = () => {
    if (!previewDataUrl) return;
    const a = document.createElement('a');
    a.href = previewDataUrl;
    a.download = `abirstudio-qr-${presetType}.png`;
    a.click();
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `abirstudio-qr-${presetType}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(encodedPayload);
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyImage = async () => {
    if (!previewDataUrl) return;
    try {
      const res = await fetch(previewDataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopiedImage(true);
      setTimeout(() => setCopiedImage(false), 1800);
    } catch {
      handleDownloadPng();
    }
  };

  const handleSavePreset = () => {
    const label =
      caption.trim() ||
      (presetType === 'vcard'
        ? vcardOrg || vcardName
        : presetType === 'social'
        ? `${socialPlatform}: ${socialHandle}`
        : presetType === 'whatsapp'
        ? `WhatsApp ${waPhone}`
        : encodedPayload.slice(0, 32));

    const item: SavedQrItem = {
      id: `qr_${Date.now()}`,
      title: label,
      presetType,
      payload: encodedPayload,
      fgColor,
      bgColor,
      caption,
      centerBadge,
      centerMode,
      centerIcon,
      centerLogoUrl,
      centerShape,
      centerSizePct,
      centerColorOverride,
      showCenterFrame,
      createdAt: new Date().toISOString(),
    };
    setSavedList((prev) => [item, ...prev].slice(0, 12));
  };

  const handleLoadSaved = (item: SavedQrItem) => {
    setFgColor(item.fgColor);
    setBgColor(item.bgColor);
    setCaption(item.caption);
    setCenterBadge(item.centerBadge || '');
    setCenterMode(item.centerMode ?? (item.centerBadge ? 'text' : 'none'));
    if (item.centerIcon) setCenterIcon(item.centerIcon);
    setCenterLogoUrl(item.centerLogoUrl ?? null);
    if (item.centerShape) setCenterShape(item.centerShape);
    if (typeof item.centerSizePct === 'number') setCenterSizePct(item.centerSizePct);
    setCenterColorOverride(item.centerColorOverride ?? null);
    if (typeof item.showCenterFrame === 'boolean') setShowCenterFrame(item.showCenterFrame);
    setPresetType('contact');
    setContactMode('text');
    setContactValue(item.payload);
  };

  const handleSendToLetterhead = () => {
    if (!previewDataUrl || !onAddQrToLetterhead) return;
    onAddQrToLetterhead({
      id: `qr_${Date.now()}`,
      dataUrl: previewDataUrl,
      label: caption.trim() ? `QR: ${caption.trim()}` : 'Business QR Code',
      payload: encodedPayload,
    });
    setSentNotice(true);
    setTimeout(() => setSentNotice(false), 2500);
  };

  const PRESET_TABS: Array<{
    id: QrPresetType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'url', label: 'Website URL', icon: Globe },
    { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
    { id: 'social', label: 'Social Links', icon: Share2 },
    { id: 'vcard', label: 'Business vCard', icon: UserSquare2 },
    { id: 'maps', label: 'Location Map', icon: MapPin },
    { id: 'wifi', label: 'Shop Wi-Fi', icon: Wifi },
    { id: 'contact', label: 'Call / Email / Text', icon: Phone },
  ];

  const activeBadgeColor = normalizeHex(
    centerColorOverride || (centerMode === 'logo' ? bgColor : fgColor),
    fgColor
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
      {/* LEFT: QR Builder & Styling (7 cols) */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <QrCode className="h-4.5 w-4.5 text-[#0F4C81] dark:text-[#F4B400]" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Business &amp; Social QR Code Generator
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Create custom colored PNG or vector SVG QR codes with a center logo or icon.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSavePreset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
              Save Preset
            </button>
          </div>

          {/* QR Type Selector */}
          <div className="flex flex-wrap gap-1.5">
            {PRESET_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = presetType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setPresetType(tab.id);
                    if (tab.id === 'whatsapp') setCaption('Scan for WhatsApp');
                    else if (tab.id === 'social') setCaption(`Follow on ${socialPlatform}`);
                    else if (tab.id === 'vcard') setCaption('Save Business Contact');
                    else if (tab.id === 'wifi') setCaption('Scan to Join Wi-Fi');
                    else if (tab.id === 'maps') setCaption('Get Directions');
                    else setCaption('Scan to Visit');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F4C81] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Preset-Specific Inputs */}
          {presetType === 'url' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Business Website, Portfolio, or Landing Page URL
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={urlValue}
                  onChange={(e) => setUrlValue(e.target.value)}
                  placeholder="https://yourbusiness.com"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          )}

          {presetType === 'whatsapp' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  WhatsApp Number (with country code)
                </label>
                <input
                  type="text"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="+880 1700-000000"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Pre-filled Greeting Message
                </label>
                <input
                  type="text"
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  placeholder="Hello, I want to place an order..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}

          {presetType === 'social' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Platform
                </label>
                <select
                  value={socialPlatform}
                  onChange={(e) => {
                    const p = e.target.value as SocialPlatform;
                    setSocialPlatform(p);
                    setCaption(`Follow on ${p}`);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Facebook">Facebook Page</option>
                  <option value="Instagram">Instagram</option>
                  <option value="YouTube">YouTube Channel</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="TikTok">TikTok</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Username / Handle or Full Profile Link
                </label>
                <input
                  type="text"
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="e.g. abirstudio.bd or https://..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}

          {presetType === 'vcard' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={vcardName}
                onChange={(e) => setVcardName(e.target.value)}
                placeholder="Full Name"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={vcardOrg}
                onChange={(e) => setVcardOrg(e.target.value)}
                placeholder="Company / Studio Name"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={vcardTitle}
                onChange={(e) => setVcardTitle(e.target.value)}
                placeholder="Designation / Role"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={vcardPhone}
                onChange={(e) => setVcardPhone(e.target.value)}
                placeholder="Mobile Phone"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="email"
                value={vcardEmail}
                onChange={(e) => setVcardEmail(e.target.value)}
                placeholder="Email Address"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={vcardWeb}
                onChange={(e) => setVcardWeb(e.target.value)}
                placeholder="Website URL"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={vcardAddr}
                onChange={(e) => setVcardAddr(e.target.value)}
                placeholder="Shop / Office Address"
                className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          )}

          {presetType === 'maps' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Shop / Office Address or Google Maps Share URL
              </label>
              <input
                type="text"
                value={mapsQuery}
                onChange={(e) => setMapsQuery(e.target.value)}
                placeholder="New Market Road, Dhaka or https://maps.app.goo.gl/..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          )}

          {presetType === 'wifi' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Wi-Fi Name (SSID)
                </label>
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Password
                </label>
                <input
                  type="text"
                  disabled={wifiSecurity === 'nopass'}
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Security
                </label>
                <select
                  value={wifiSecurity}
                  onChange={(e) => setWifiSecurity(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="WPA">WPA / WPA2</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">Open (No Password)</option>
                </select>
              </div>
            </div>
          )}

          {presetType === 'contact' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Action Type
                </label>
                <select
                  value={contactMode}
                  onChange={(e) => setContactMode(e.target.value as 'tel' | 'mailto' | 'text')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="tel">Direct Phone Call</option>
                  <option value="mailto">Direct Email</option>
                  <option value="text">Plain Text / Verification</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {contactMode === 'tel'
                    ? 'Phone Number'
                    : contactMode === 'mailto'
                    ? 'Email Address'
                    : 'Custom Text'}
                </label>
                <input
                  type="text"
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}

          {/* Colors: Foreground & Background */}
          <div className="border-t border-slate-100 pt-3.5 space-y-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                QR Colors &amp; Contrast
              </span>
              <button
                type="button"
                onClick={handleSwapColors}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3 w-3" />
                Swap Colors
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Foreground Color Card */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2 dark:border-slate-700/80 dark:bg-slate-800/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Foreground (QR Dots)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={normalizeHex(fgColor, '#0F4C81')}
                      onChange={(e) => setFgColor(e.target.value.toUpperCase())}
                      aria-label="QR foreground color"
                      className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={fgHexInput}
                      maxLength={7}
                      onChange={(e) => handleFgHexCommit(e.target.value)}
                      onBlur={() => setFgHexInput(fgColor.toUpperCase())}
                      className="w-[70px] rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] uppercase text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {FG_SWATCHES.map((hex) => (
                    <button
                      key={`fg-${hex}`}
                      type="button"
                      onClick={() => setFgColor(hex)}
                      title={hex}
                      className={`h-5 w-5 rounded border cursor-pointer ${
                        fgColor.toUpperCase() === hex
                          ? 'ring-2 ring-offset-1 ring-[#0F4C81] dark:ring-[#F4B400]'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Background Color Card */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2 dark:border-slate-700/80 dark:bg-slate-800/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Background Color
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={normalizeHex(bgColor, '#FFFFFF')}
                      onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                      aria-label="QR background color"
                      className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={bgHexInput}
                      maxLength={7}
                      onChange={(e) => handleBgHexCommit(e.target.value)}
                      onBlur={() => setBgHexInput(bgColor.toUpperCase())}
                      className="w-[70px] rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] uppercase text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BG_SWATCHES.map((hex) => (
                    <button
                      key={`bg-${hex}`}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      title={hex}
                      className={`h-5 w-5 rounded border cursor-pointer ${
                        bgColor.toUpperCase() === hex
                          ? 'ring-2 ring-offset-1 ring-[#0F4C81] dark:ring-[#F4B400]'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {contrastRatio < 3 && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Low color contrast ({contrastRatio.toFixed(1)}:1). Keep strong contrast between foreground and background for fast camera scanning.
                </span>
              </div>
            )}
          </div>

          {/* Center Logo or Icon */}
          <div className="border-t border-slate-100 pt-3.5 space-y-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Center Logo or Icon
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                {(
                  [
                    { id: 'none', label: 'None' },
                    { id: 'icon', label: 'Built-in Icon' },
                    { id: 'logo', label: 'Upload Logo' },
                    { id: 'text', label: 'Monogram' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setCenterMode(mode.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      centerMode === mode.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {centerMode === 'icon' && (
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {CENTER_ICONS.map((ic) => {
                  const selected = centerIcon === ic.id;
                  return (
                    <button
                      key={ic.id}
                      type="button"
                      onClick={() => setCenterIcon(ic.id)}
                      title={ic.label}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-2 px-1 text-[10px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81] dark:border-[#F4B400] dark:bg-[#F4B400]/15 dark:text-[#F4B400]'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        {ic.paths.map((p, idx) => (
                          <path key={idx} d={p} />
                        ))}
                      </svg>
                      <span className="truncate">{ic.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {centerMode === 'logo' && (
              <div className="space-y-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => void handleLogoFileChange(e)}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                  {centerLogoUrl ? (
                    <img
                      src={centerLogoUrl}
                      alt="Center logo preview"
                      className="h-11 w-11 rounded-lg border border-slate-200 bg-white object-contain p-1 dark:border-slate-600"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      {centerLogoUrl ? 'Custom center logo active' : 'Upload a small brand logo'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      PNG, JPG, or SVG — automatically centered with 30% error recovery.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {centerLogoUrl ? 'Change' : 'Choose Image'}
                    </button>
                    {centerLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setCenterLogoUrl(null)}
                        title="Remove logo"
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {logoUploadError && (
                  <p className="text-[11px] text-red-600 dark:text-red-400">{logoUploadError}</p>
                )}
              </div>
            )}

            {centerMode === 'text' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Center Monogram Text (Max 4 characters)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={centerBadge}
                  onChange={(e) => setCenterBadge(e.target.value)}
                  placeholder="e.g. AS"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs uppercase dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            {centerMode !== 'none' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Shape</span>
                  <div className="inline-flex rounded border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                    {(['rounded', 'circle'] as const).map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() => setCenterShape(shape)}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize cursor-pointer whitespace-nowrap ${
                          centerShape === shape
                            ? 'bg-[#0F4C81] text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {shape}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Size ({centerSizePct}%)
                  </span>
                  <input
                    type="range"
                    min={14}
                    max={26}
                    value={centerSizePct}
                    onChange={(e) => setCenterSizePct(Number(e.target.value))}
                    className="w-20 accent-[#0F4C81]"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {centerMode === 'logo' ? 'Backing' : 'Badge'}
                  </span>
                  <input
                    type="color"
                    value={activeBadgeColor}
                    onChange={(e) => setCenterColorOverride(e.target.value.toUpperCase())}
                    className="h-5 w-6 cursor-pointer rounded border border-slate-300 p-0"
                  />
                  {centerColorOverride && (
                    <button
                      type="button"
                      onClick={() => setCenterColorOverride(null)}
                      className="text-[10px] font-medium text-[#0F4C81] hover:underline dark:text-[#F4B400] cursor-pointer"
                    >
                      Auto
                    </button>
                  )}
                </div>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCenterFrame}
                    onChange={(e) => setShowCenterFrame(e.target.checked)}
                    className="rounded border-slate-300 accent-[#0F4C81]"
                  />
                  Border Ring
                </label>
              </div>
            )}
          </div>

          {/* Caption, Margin & Error Correction */}
          <div className="border-t border-slate-100 pt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-12 items-end dark:border-slate-800">
            <div className="sm:col-span-6">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Bottom Caption Label (Optional)
              </label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="e.g. Scan for Menu / WhatsApp"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Quiet Margin
              </label>
              <select
                value={quietMargin}
                onChange={(e) => setQuietMargin(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={1}>Tight</option>
                <option value={2}>Normal</option>
                <option value={3}>Wide</option>
                <option value={4}>Print Safe</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Error Fix {hasActiveCenter ? '(Auto H)' : ''}
              </label>
              <select
                value={hasActiveCenter ? 'H' : errorLevel}
                disabled={hasActiveCenter}
                onChange={(e) => setErrorLevel(e.target.value as 'L' | 'M' | 'Q' | 'H')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="L">L (7%)</option>
                <option value="M">M (15%)</option>
                <option value="Q">Q (25%)</option>
                <option value="H">H (30%)</option>
              </select>
            </div>
          </div>

          {/* Encoded Payload Readout */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-600 dark:text-slate-300">
              {encodedPayload}
            </div>
            <button
              type="button"
              onClick={() => void handleCopyPayload()}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 shrink-0 cursor-pointer whitespace-nowrap"
            >
              {copiedPayload ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copiedPayload ? 'Copied' : 'Copy Data'}
            </button>
          </div>
        </div>

        {/* Saved QR Presets */}
        {savedList.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h4 className="mb-2.5 text-xs font-bold text-slate-900 dark:text-white">
              Saved Business QR Presets ({savedList.length})
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {savedList.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/70"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSaved(item)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs border border-black/15"
                        style={{ backgroundColor: item.fgColor }}
                      />
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs border border-black/15"
                        style={{ backgroundColor: item.bgColor }}
                      />
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </span>
                    </div>
                    <div className="truncate font-mono text-[10px] text-slate-500">
                      {item.payload}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSavedList((prev) => prev.filter((x) => x.id !== item.id))
                    }
                    className="rounded p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Live Preview & Export Actions (5 cols) */}
      <div className="lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Print-Ready QR Preview
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
              {hasActiveCenter && <Sparkles className="h-3 w-3 text-[#F4B400]" />}
              600px · PNG &amp; SVG
            </span>
          </div>

          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 dark:border-slate-800 dark:bg-slate-950/70">
            {previewDataUrl ? (
              <div
                className="rounded-xl border border-slate-200/80 p-2 shadow-md dark:border-slate-700"
                style={{ backgroundColor: normalizeHex(bgColor, '#FFFFFF') }}
              >
                <img
                  src={previewDataUrl}
                  alt="Generated QR Code"
                  className="h-56 w-56 object-contain"
                />
              </div>
            ) : (
              <div className="flex h-56 w-56 items-center justify-center text-xs text-slate-400">
                Generating QR...
              </div>
            )}
          </div>

          {/* Primary Integration Button: Add to Letterhead / Pad */}
          {onAddQrToLetterhead && (
            <button
              type="button"
              onClick={handleSendToLetterhead}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
            >
              <PenTool className="h-4 w-4 text-[#F4B400]" />
              {sentNotice
                ? 'Added to Pad & Letterhead!'
                : 'Add QR Directly to Pad & Letterhead'}
            </button>
          )}

          {/* Export Grid */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
              PNG
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <FileCode2 className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
              Vector SVG
            </button>
            <button
              type="button"
              onClick={() => void handleCopyImage()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              {copiedImage ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedImage ? 'Copied' : 'Copy PNG'}
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Both <strong>PNG</strong> and <strong>Vector SVG</strong> exports preserve your chosen foreground/background colors, center logo or icon, and caption.
          </p>
        </div>
      </div>
    </div>
  );
};
