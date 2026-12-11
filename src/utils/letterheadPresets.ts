import {
  LetterheadData,
  LetterheadDataFieldKey,
  LetterheadFontFamily,
  LetterheadLayer,
  LetterheadLayerKind,
  LetterheadTemplateStyle,
} from '../types/studio';

export const PAPER_DIMENSIONS_MM: Record<'A4' | 'A5', { widthMm: number; heightMm: number }> = {
  A4: { widthMm: 210, heightMm: 297 },
  A5: { widthMm: 148, heightMm: 210 },
};

export const DATA_FIELD_LABELS: Record<LetterheadDataFieldKey, string> = {
  custom: 'Static Design Element',
  organizationName: 'Organization / Shop Name',
  subtitle: 'Subtitle / Department',
  tagline: 'Tagline / Services',
  address: 'Office Address',
  phone: 'Phone Number',
  email: 'Email Address',
  website: 'Website',
  contactCombined: 'Combined Contact Block',
  refFull: 'Reference Number (Ref)',
  letterDate: 'Letter Date',
  recipient: 'To / Recipient',
  subject: 'Subject Line',
  body: 'Main Letter Body',
  signatoryName: 'Signatory Name',
  signatoryTitle: 'Signatory Designation',
  footerNote: 'Footer Note',
  logo: 'Logo / Monogram Crest',
  watermark: 'Watermark Text',
};

export function getInitialsCrest(orgName: string): string {
  const words = (orgName || 'AS')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'AS';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export const LETTERHEAD_FONT_OPTIONS: Array<{
  id: LetterheadFontFamily;
  label: string;
  category: 'English' | 'Bengali';
}> = [
  { id: 'display', label: 'Plus Jakarta Sans (Modern)', category: 'English' },
  { id: 'sans', label: 'DM Sans (Clean Body)', category: 'English' },
  { id: 'editorial_serif', label: 'Playfair Display (Royal)', category: 'English' },
  { id: 'serif', label: 'Georgia Classic Serif', category: 'English' },
  { id: 'condensed', label: 'Oswald Condensed (Bold)', category: 'English' },
  { id: 'mono', label: 'JetBrains Mono (Code/Ref)', category: 'English' },
  { id: 'bengali', label: 'Noto Sans Bengali (বাংলা)', category: 'Bengali' },
  { id: 'siliguri', label: 'Hind Siliguri (বাংলা স্টাইল)', category: 'Bengali' },
  { id: 'bengali_serif', label: 'Noto Serif Bengali (বাংলা অফিশিয়াল)', category: 'Bengali' },
];

export function getFontCssStack(family?: LetterheadFontFamily): string {
  switch (family) {
    case 'display':
      return "'Plus Jakarta Sans', 'Noto Sans Bengali', system-ui, sans-serif";
    case 'editorial_serif':
      return "'Playfair Display', Georgia, 'Noto Serif Bengali', serif";
    case 'serif':
      return "Georgia, 'Times New Roman', 'Noto Serif Bengali', serif";
    case 'condensed':
      return "'Oswald', 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    case 'mono':
      return "'JetBrains Mono', ui-monospace, monospace";
    case 'bengali':
      return "'Noto Sans Bengali', 'DM Sans', system-ui, sans-serif";
    case 'siliguri':
      return "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif";
    case 'bengali_serif':
      return "'Noto Serif Bengali', 'Noto Sans Bengali', Georgia, serif";
    default:
      return "'DM Sans', 'Noto Sans Bengali', system-ui, sans-serif";
  }
}

export function resolveLayerText(layer: LetterheadLayer, data: LetterheadData): string {
  switch (layer.dataKey) {
    case 'organizationName':
      return data.organizationName || 'Organization Name';
    case 'subtitle':
      return data.subtitle || '';
    case 'tagline':
      return data.tagline || '';
    case 'address':
      return data.address || '';
    case 'phone':
      return data.phone ? `Tel: ${data.phone}` : '';
    case 'email':
      return data.email ? `Email: ${data.email}` : '';
    case 'website':
      return data.website || '';
    case 'contactCombined': {
      const lines: string[] = [];
      if (data.address.trim()) lines.push(data.address.trim());
      if (data.phone.trim()) lines.push(`Tel: ${data.phone.trim()}`);
      if (data.email.trim()) lines.push(data.email.trim());
      if (data.website.trim()) lines.push(data.website.trim());
      return lines.join('\n');
    }
    case 'refFull': {
      const refVal = [data.refPrefix, data.refNo].filter(Boolean).join('');
      return `Ref: ${refVal || '__________________'}`;
    }
    case 'letterDate':
      return `Date: ${data.letterDate || '____________'}`;
    case 'recipient':
      return data.recipient || '';
    case 'subject':
      return data.subject.trim() ? `Subject: ${data.subject.trim()}` : '';
    case 'body':
      return data.body || '';
    case 'signatoryName':
      return data.signatoryName || '';
    case 'signatoryTitle':
      return data.signatoryTitle || '';
    case 'footerNote': {
      const parts = [
        data.footerNote.trim() || data.organizationName.trim(),
        data.phone.trim(),
        data.email.trim(),
        data.website.trim(),
      ].filter(Boolean);
      return parts.join('  ·  ');
    }
    case 'watermark':
      return data.watermarkText || data.organizationName || '';
    case 'custom':
    default:
      return layer.text || '';
  }
}

export function getEditableLayerText(layer: LetterheadLayer, data: LetterheadData): string {
  if (layer.dataKey === 'footerNote') {
    return data.footerNote || data.organizationName || '';
  }
  return resolveLayerText(layer, data);
}

export function applyEditedLayerText(
  layer: LetterheadLayer,
  rawText: string,
  prevData: LetterheadData,
  prevLayers: LetterheadLayer[]
): { nextDataPatch: Partial<LetterheadData>; nextLayers?: LetterheadLayer[] } {
  const trimmed = rawText.trim();
  switch (layer.dataKey) {
    case 'organizationName':
      return { nextDataPatch: { organizationName: rawText } };
    case 'subtitle':
      return { nextDataPatch: { subtitle: rawText } };
    case 'tagline':
      return { nextDataPatch: { tagline: rawText } };
    case 'address':
      return { nextDataPatch: { address: rawText } };
    case 'phone':
      return {
        nextDataPatch: { phone: trimmed.replace(/^tel\s*:\s*/i, '').trim() },
      };
    case 'email':
      return {
        nextDataPatch: { email: trimmed.replace(/^e-?mail\s*:\s*/i, '').trim() },
      };
    case 'website':
      return { nextDataPatch: { website: trimmed } };
    case 'contactCombined': {
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const addrLines: string[] = [];
      let nextPhone = '';
      let nextEmail = '';
      let nextWeb = '';
      for (const line of lines) {
        if (/^tel\s*:/i.test(line)) {
          nextPhone = line.replace(/^tel\s*:\s*/i, '').trim();
        } else if (/@/.test(line) && !/\s/.test(line)) {
          nextEmail = line.replace(/^e-?mail\s*:\s*/i, '').trim();
        } else if (/^(https?:\/\/|www\.)/i.test(line)) {
          nextWeb = line;
        } else {
          addrLines.push(line);
        }
      }
      return {
        nextDataPatch: {
          address: addrLines.join(', '),
          phone: nextPhone || prevData.phone,
          email: nextEmail || prevData.email,
          website: nextWeb || prevData.website,
        },
      };
    }
    case 'refFull': {
      const cleaned = trimmed.replace(/^ref(?:erence)?\s*:\s*/i, '').trim();
      if (prevData.refPrefix && cleaned.startsWith(prevData.refPrefix)) {
        return {
          nextDataPatch: { refNo: cleaned.slice(prevData.refPrefix.length) },
        };
      }
      return {
        nextDataPatch: { refPrefix: '', refNo: cleaned },
      };
    }
    case 'letterDate':
      return {
        nextDataPatch: {
          letterDate: trimmed.replace(/^date\s*:\s*/i, '').trim(),
        },
      };
    case 'recipient':
      return { nextDataPatch: { recipient: rawText } };
    case 'subject':
      return {
        nextDataPatch: {
          subject: trimmed.replace(/^subject\s*:\s*/i, '').trim(),
        },
      };
    case 'body':
      return { nextDataPatch: { body: rawText } };
    case 'signatoryName':
      return { nextDataPatch: { signatoryName: rawText } };
    case 'signatoryTitle':
      return { nextDataPatch: { signatoryTitle: rawText } };
    case 'footerNote': {
      const parts = rawText.split('·').map((p) => p.trim());
      return {
        nextDataPatch: { footerNote: parts[0] || trimmed },
      };
    }
    case 'watermark':
      return { nextDataPatch: { watermarkText: rawText } };
    case 'custom':
    default:
      return {
        nextDataPatch: {},
        nextLayers: prevLayers.map((l) =>
          l.id === layer.id ? { ...l, text: rawText } : l
        ),
      };
  }
}

function roundMm(val: number): number {
  return Math.round(val * 10) / 10;
}

export function compilePresetLayers(
  style: LetterheadTemplateStyle,
  paperSize: 'A4' | 'A5',
  accentColor = '#0F4C81'
): LetterheadLayer[] {
  const { widthMm, heightMm } = PAPER_DIMENSIONS_MM[paperSize];
  const isA5 = paperSize === 'A5';
  const m = isA5 ? 10 : 14; // clean margin mm
  const contentW = widthMm - m * 2;
  const s = isA5 ? 0.78 : 1; // font scale factor

  const watermarkLayer: LetterheadLayer = {
    id: 'layer_watermark',
    name: 'Watermark Emblem',
    kind: 'text',
    dataKey: 'watermark',
    xMm: roundMm(widthMm * 0.12),
    yMm: roundMm(heightMm * 0.44),
    wMm: roundMm(widthMm * 0.76),
    hMm: isA5 ? 24 : 32,
    rotation: -30,
    opacity: 0.06,
    visible: true,
    locked: false,
    fontFamily: 'display',
    fontSizePt: isA5 ? 24 : 36,
    fontWeight: 800,
    textAlign: 'center',
    letterSpacingEm: 0.18,
    uppercase: true,
    useAccentColor: true,
  };

  const ruledBodyLayer: LetterheadLayer = {
    id: 'layer_ruled_lines',
    name: 'Ruled Pad Lines',
    kind: 'ruled_lines',
    dataKey: 'custom',
    xMm: m,
    yMm: isA5 ? 74 : 102,
    wMm: contentW,
    hMm: isA5 ? 92 : 138,
    rotation: 0,
    opacity: 0.85,
    visible: true,
    locked: false,
    borderColor: '#cbd5e1',
    borderWidthMm: 0.25,
    lineSpacingMm: isA5 ? 7.5 : 8.5,
  };

  const commonBodyLayers = (headerBottomY: number): LetterheadLayer[] => {
    const refY = headerBottomY + (isA5 ? 3 : 4);
    const recY = refY + (isA5 ? 8 : 11);
    const subY = recY + (isA5 ? 18 : 24);
    const bodyY = subY + (isA5 ? 9 : 12);
    const sigY = heightMm - (isA5 ? 30 : 38);
    const bodyH = Math.max(40, sigY - bodyY - (isA5 ? 4 : 6));
    const footerY = heightMm - (isA5 ? 14 : 17);

    return [
      {
        id: 'layer_ref',
        name: 'Reference No',
        kind: 'text',
        dataKey: 'refFull',
        xMm: m,
        yMm: refY,
        wMm: roundMm(contentW * 0.58),
        hMm: 6,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'mono',
        fontSizePt: roundMm(9.5 * s),
        fontWeight: 600,
        textAlign: 'left',
        color: '#1e293b',
      },
      {
        id: 'layer_date',
        name: 'Date',
        kind: 'text',
        dataKey: 'letterDate',
        xMm: roundMm(m + contentW * 0.6),
        yMm: refY,
        wMm: roundMm(contentW * 0.4),
        hMm: 6,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'mono',
        fontSizePt: roundMm(9.5 * s),
        fontWeight: 600,
        textAlign: 'right',
        color: '#1e293b',
      },
      {
        id: 'layer_meta_rule',
        name: 'Ref Divider Line',
        kind: 'line',
        dataKey: 'custom',
        xMm: m,
        yMm: refY + (isA5 ? 5.5 : 6.5),
        wMm: contentW,
        hMm: 1,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        borderColor: '#e2e8f0',
        borderWidthMm: 0.3,
        lineStyle: 'solid',
      },
      {
        id: 'layer_recipient',
        name: 'To / Recipient',
        kind: 'text',
        dataKey: 'recipient',
        xMm: m,
        yMm: recY,
        wMm: roundMm(contentW * 0.72),
        hMm: isA5 ? 16 : 21,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(10.5 * s),
        fontWeight: 500,
        textAlign: 'left',
        lineHeight: 1.45,
        color: '#1e293b',
      },
      {
        id: 'layer_subject',
        name: 'Subject Line',
        kind: 'text',
        dataKey: 'subject',
        xMm: m,
        yMm: subY,
        wMm: contentW,
        hMm: isA5 ? 8 : 10,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(10.5 * s),
        fontWeight: 700,
        textAlign: 'left',
        lineHeight: 1.35,
        color: '#0f172a',
      },
      {
        ...ruledBodyLayer,
        yMm: bodyY,
        hMm: bodyH,
      },
      {
        id: 'layer_body',
        name: 'Letter Body',
        kind: 'text',
        dataKey: 'body',
        xMm: m,
        yMm: bodyY,
        wMm: contentW,
        hMm: bodyH,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(10.5 * s),
        fontWeight: 400,
        textAlign: 'justify',
        lineHeight: 1.65,
        color: '#1e293b',
      },
      {
        id: 'layer_sig_line',
        name: 'Signature Rule',
        kind: 'line',
        dataKey: 'custom',
        xMm: widthMm - m - (isA5 ? 46 : 56),
        yMm: sigY,
        wMm: isA5 ? 46 : 56,
        hMm: 1,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        borderColor: '#64748b',
        borderWidthMm: 0.35,
        lineStyle: 'solid',
      },
      {
        id: 'layer_sig_name',
        name: 'Signatory Name',
        kind: 'text',
        dataKey: 'signatoryName',
        xMm: widthMm - m - (isA5 ? 50 : 62),
        yMm: sigY + 1.5,
        wMm: isA5 ? 50 : 62,
        hMm: 5.5,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'display',
        fontSizePt: roundMm(10 * s),
        fontWeight: 700,
        textAlign: 'center',
        color: '#0f172a',
      },
      {
        id: 'layer_sig_title',
        name: 'Signatory Title',
        kind: 'text',
        dataKey: 'signatoryTitle',
        xMm: widthMm - m - (isA5 ? 50 : 62),
        yMm: sigY + 6.5,
        wMm: isA5 ? 50 : 62,
        hMm: 5,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(8.5 * s),
        fontWeight: 500,
        textAlign: 'center',
        color: '#475569',
      },
      {
        id: 'layer_footer_rule',
        name: 'Footer Accent Rule',
        kind: 'line',
        dataKey: 'custom',
        xMm: m,
        yMm: footerY - 2,
        wMm: contentW,
        hMm: 1,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        useAccentColor: true,
        borderColor: accentColor,
        borderWidthMm: 0.45,
        lineStyle: 'solid',
      },
      {
        id: 'layer_footer_note',
        name: 'Footer Note',
        kind: 'text',
        dataKey: 'footerNote',
        xMm: m,
        yMm: footerY,
        wMm: contentW,
        hMm: 6,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(8 * s),
        fontWeight: 500,
        textAlign: 'center',
        color: '#64748b',
      },
    ];
  };

  if (style === 'modern_band') {
    const bandH = isA5 ? 29 : 38;
    return [
      watermarkLayer,
      {
        id: 'layer_header_band',
        name: 'Header Accent Band',
        kind: 'rect',
        dataKey: 'custom',
        xMm: 0,
        yMm: 0,
        wMm: widthMm,
        hMm: bandH,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        useAccentColor: true,
        fillColor: accentColor,
        borderRadiusMm: 0,
      },
      {
        id: 'layer_logo',
        name: 'Logo / Crest',
        kind: 'crest',
        dataKey: 'logo',
        xMm: m,
        yMm: isA5 ? 5.5 : 7.5,
        wMm: isA5 ? 16 : 21,
        hMm: isA5 ? 16 : 21,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fillColor: '#ffffff',
        useAccentColor: true,
        borderRadiusMm: 2.5,
      },
      {
        id: 'layer_org_name',
        name: 'Organization Name',
        kind: 'text',
        dataKey: 'organizationName',
        xMm: m + (isA5 ? 19 : 25),
        yMm: isA5 ? 5.5 : 7.5,
        wMm: roundMm(contentW * 0.54),
        hMm: isA5 ? 8 : 10,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'display',
        fontSizePt: roundMm(17 * s),
        fontWeight: 800,
        textAlign: 'left',
        color: '#ffffff',
      },
      {
        id: 'layer_subtitle',
        name: 'Subtitle',
        kind: 'text',
        dataKey: 'subtitle',
        xMm: m + (isA5 ? 19 : 25),
        yMm: isA5 ? 13 : 17.5,
        wMm: roundMm(contentW * 0.54),
        hMm: 5.5,
        rotation: 0,
        opacity: 0.92,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(9.5 * s),
        fontWeight: 600,
        textAlign: 'left',
        color: '#ffffff',
      },
      {
        id: 'layer_tagline',
        name: 'Tagline',
        kind: 'text',
        dataKey: 'tagline',
        xMm: m + (isA5 ? 19 : 25),
        yMm: isA5 ? 18.5 : 23.5,
        wMm: roundMm(contentW * 0.54),
        hMm: 6,
        rotation: 0,
        opacity: 0.85,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(8 * s),
        fontWeight: 400,
        textAlign: 'left',
        color: '#ffffff',
      },
      {
        id: 'layer_contact',
        name: 'Contact Block',
        kind: 'text',
        dataKey: 'contactCombined',
        xMm: roundMm(widthMm - m - contentW * 0.36),
        yMm: isA5 ? 5.5 : 7.5,
        wMm: roundMm(contentW * 0.36),
        hMm: isA5 ? 19 : 25,
        rotation: 0,
        opacity: 0.95,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(8 * s),
        fontWeight: 500,
        textAlign: 'right',
        lineHeight: 1.45,
        color: '#ffffff',
      },
      ...commonBodyLayers(bandH + 1),
    ];
  }

  if (style === 'executive_minimal') {
    const stripeW = isA5 ? 3.5 : 5;
    const leftX = m + 3;
    const adjW = widthMm - leftX - m;
    const headerBottom = isA5 ? 34 : 44;

    return [
      watermarkLayer,
      {
        id: 'layer_left_stripe',
        name: 'Architectural Side Bar',
        kind: 'rect',
        dataKey: 'custom',
        xMm: 0,
        yMm: 0,
        wMm: stripeW,
        hMm: heightMm,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        useAccentColor: true,
        fillColor: accentColor,
        borderRadiusMm: 0,
      },
      {
        id: 'layer_logo',
        name: 'Monogram / Logo',
        kind: 'crest',
        dataKey: 'logo',
        xMm: leftX,
        yMm: isA5 ? 8 : 11,
        wMm: isA5 ? 13 : 16,
        hMm: isA5 ? 13 : 16,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fillColor: '#ffffff',
        borderColor: accentColor,
        borderWidthMm: 0.6,
        useAccentColor: true,
        borderRadiusMm: 1.5,
      },
      {
        id: 'layer_org_name',
        name: 'Organization Name',
        kind: 'text',
        dataKey: 'organizationName',
        xMm: leftX + (isA5 ? 16 : 20),
        yMm: isA5 ? 8 : 11,
        wMm: roundMm(adjW * 0.56),
        hMm: 10,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'display',
        fontSizePt: roundMm(17 * s),
        fontWeight: 700,
        textAlign: 'left',
        useAccentColor: true,
        color: accentColor,
      },
      {
        id: 'layer_subtitle',
        name: 'Subtitle',
        kind: 'text',
        dataKey: 'subtitle',
        xMm: leftX + (isA5 ? 16 : 20),
        yMm: isA5 ? 15.5 : 20.5,
        wMm: roundMm(adjW * 0.56),
        hMm: 5.5,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(9.5 * s),
        fontWeight: 600,
        textAlign: 'left',
        color: '#334155',
      },
      {
        id: 'layer_tagline',
        name: 'Tagline',
        kind: 'text',
        dataKey: 'tagline',
        xMm: leftX + (isA5 ? 16 : 20),
        yMm: isA5 ? 21 : 26.5,
        wMm: roundMm(adjW * 0.56),
        hMm: 6,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(8 * s),
        fontWeight: 400,
        textAlign: 'left',
        color: '#64748b',
      },
      {
        id: 'layer_contact',
        name: 'Contact Info',
        kind: 'text',
        dataKey: 'contactCombined',
        xMm: roundMm(widthMm - m - adjW * 0.34),
        yMm: isA5 ? 8 : 11,
        wMm: roundMm(adjW * 0.34),
        hMm: 24,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'mono',
        fontSizePt: roundMm(7.5 * s),
        fontWeight: 400,
        textAlign: 'right',
        lineHeight: 1.5,
        color: '#475569',
      },
      {
        id: 'layer_header_line',
        name: 'Header Accent Hairline',
        kind: 'line',
        dataKey: 'custom',
        xMm: leftX,
        yMm: headerBottom - 2,
        wMm: adjW,
        hMm: 1,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        useAccentColor: true,
        borderColor: accentColor,
        borderWidthMm: 0.45,
        lineStyle: 'solid',
      },
      ...commonBodyLayers(headerBottom).map((l) =>
        l.xMm === m
          ? {
              ...l,
              xMm: leftX,
              wMm: l.wMm === contentW ? adjW : roundMm(l.wMm * (adjW / contentW)),
            }
          : l
      ),
    ];
  }

  if (style === 'govt_official') {
    const headerBottom = isA5 ? 40 : 50;
    return [
      watermarkLayer,
      {
        id: 'layer_logo',
        name: 'Official Seal / Crest',
        kind: 'crest',
        dataKey: 'logo',
        xMm: roundMm(widthMm / 2 - (isA5 ? 6.5 : 8.5)),
        yMm: isA5 ? 6 : 8,
        wMm: isA5 ? 13 : 17,
        hMm: isA5 ? 13 : 17,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fillColor: '#ffffff',
        borderColor: accentColor,
        borderWidthMm: 0.65,
        useAccentColor: true,
        borderRadiusMm: 99,
      },
      {
        id: 'layer_subtitle',
        name: 'Department / Wing',
        kind: 'text',
        dataKey: 'subtitle',
        xMm: m,
        yMm: isA5 ? 20 : 26.5,
        wMm: contentW,
        hMm: 5,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'display',
        fontSizePt: roundMm(9 * s),
        fontWeight: 700,
        textAlign: 'center',
        letterSpacingEm: 0.12,
        uppercase: true,
        useAccentColor: true,
        color: accentColor,
      },
      {
        id: 'layer_org_name',
        name: 'Organization Name',
        kind: 'text',
        dataKey: 'organizationName',
        xMm: m,
        yMm: isA5 ? 24.5 : 31.5,
        wMm: contentW,
        hMm: 9,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'serif',
        fontSizePt: roundMm(18 * s),
        fontWeight: 800,
        textAlign: 'center',
        color: '#0f172a',
      },
      {
        id: 'layer_contact',
        name: 'Address & Contact',
        kind: 'text',
        dataKey: 'address',
        xMm: m,
        yMm: isA5 ? 32 : 40.5,
        wMm: contentW,
        hMm: 5.5,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fontFamily: 'sans',
        fontSizePt: roundMm(8.5 * s),
        fontWeight: 500,
        textAlign: 'center',
        color: '#475569',
      },
      {
        id: 'layer_govt_double_rule',
        name: 'Official Double Rule',
        kind: 'line',
        dataKey: 'custom',
        xMm: m,
        yMm: headerBottom - 2,
        wMm: contentW,
        hMm: 2,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        useAccentColor: true,
        borderColor: accentColor,
        borderWidthMm: 0.7,
        lineStyle: 'double',
      },
      ...commonBodyLayers(headerBottom),
    ];
  }

  // classic_ruled (default)
  const headerBottom = isA5 ? 34 : 43;
  return [
    watermarkLayer,
    {
      id: 'layer_logo',
      name: 'Brand Crest / Logo',
      kind: 'crest',
      dataKey: 'logo',
      xMm: m,
      yMm: isA5 ? 8 : 10,
      wMm: isA5 ? 15 : 19,
      hMm: isA5 ? 15 : 19,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      useAccentColor: true,
      fillColor: accentColor,
      borderRadiusMm: 2.5,
    },
    {
      id: 'layer_org_name',
      name: 'Organization Name',
      kind: 'text',
      dataKey: 'organizationName',
      xMm: m + (isA5 ? 18 : 23),
      yMm: isA5 ? 7.5 : 9.5,
      wMm: roundMm(contentW * 0.56),
      hMm: 9,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontFamily: 'display',
      fontSizePt: roundMm(17.5 * s),
      fontWeight: 800,
      textAlign: 'left',
      useAccentColor: true,
      color: accentColor,
    },
    {
      id: 'layer_subtitle',
      name: 'Subtitle',
      kind: 'text',
      dataKey: 'subtitle',
      xMm: m + (isA5 ? 18 : 23),
      yMm: isA5 ? 15 : 19,
      wMm: roundMm(contentW * 0.56),
      hMm: 5.5,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontFamily: 'sans',
      fontSizePt: roundMm(9.5 * s),
      fontWeight: 600,
      textAlign: 'left',
      color: '#334155',
    },
    {
      id: 'layer_tagline',
      name: 'Tagline',
      kind: 'text',
      dataKey: 'tagline',
      xMm: m + (isA5 ? 18 : 23),
      yMm: isA5 ? 20.5 : 25,
      wMm: roundMm(contentW * 0.56),
      hMm: 6.5,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontFamily: 'sans',
      fontSizePt: roundMm(8 * s),
      fontWeight: 400,
      textAlign: 'left',
      color: '#64748b',
    },
    {
      id: 'layer_contact',
      name: 'Contact Block',
      kind: 'text',
      dataKey: 'contactCombined',
      xMm: roundMm(widthMm - m - contentW * 0.34),
      yMm: isA5 ? 8 : 10,
      wMm: roundMm(contentW * 0.34),
      hMm: 22,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontFamily: 'sans',
      fontSizePt: roundMm(8 * s),
      fontWeight: 500,
      textAlign: 'right',
      lineHeight: 1.45,
      color: '#475569',
    },
    {
      id: 'layer_header_thick_rule',
      name: 'Header Bold Rule',
      kind: 'line',
      dataKey: 'custom',
      xMm: m,
      yMm: headerBottom - 2.5,
      wMm: contentW,
      hMm: 1.5,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      useAccentColor: true,
      borderColor: accentColor,
      borderWidthMm: 0.9,
      lineStyle: 'solid',
    },
    ...commonBodyLayers(headerBottom),
  ];
}

export function rescaleLayersForPaper(
  layers: LetterheadLayer[],
  fromPaper: 'A4' | 'A5',
  toPaper: 'A4' | 'A5'
): LetterheadLayer[] {
  if (fromPaper === toPaper) return layers;
  const fromDim = PAPER_DIMENSIONS_MM[fromPaper];
  const toDim = PAPER_DIMENSIONS_MM[toPaper];
  const sx = toDim.widthMm / fromDim.widthMm;
  const sy = toDim.heightMm / fromDim.heightMm;

  return layers.map((l) => ({
    ...l,
    xMm: roundMm(l.xMm * sx),
    yMm: roundMm(l.yMm * sy),
    wMm: roundMm(Math.max(4, l.wMm * sx)),
    hMm: roundMm(Math.max(1, l.hMm * sy)),
    fontSizePt: l.fontSizePt ? roundMm(Math.max(6, l.fontSizePt * ((sx + sy) / 2))) : l.fontSizePt,
  }));
}

export function createQuickLayer(
  kind: LetterheadLayerKind,
  dataKey: LetterheadDataFieldKey,
  paperSize: 'A4' | 'A5',
  accentColor: string
): LetterheadLayer {
  const { widthMm, heightMm } = PAPER_DIMENSIONS_MM[paperSize];
  const id = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const name = DATA_FIELD_LABELS[dataKey] || 'Element';

  if (kind === 'rect') {
    return {
      id,
      name: dataKey === 'custom' ? 'Accent Shape / Band' : name,
      kind: 'rect',
      dataKey: 'custom',
      xMm: 14,
      yMm: 48,
      wMm: widthMm - 28,
      hMm: 12,
      rotation: 0,
      opacity: 0.14,
      visible: true,
      locked: false,
      useAccentColor: true,
      fillColor: accentColor,
      borderColor: accentColor,
      borderWidthMm: 0.3,
      borderRadiusMm: 2,
    };
  }

  if (kind === 'line') {
    return {
      id,
      name: 'Divider Line',
      kind: 'line',
      dataKey: 'custom',
      xMm: 14,
      yMm: roundMm(heightMm * 0.35),
      wMm: widthMm - 28,
      hMm: 1.5,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      useAccentColor: true,
      borderColor: accentColor,
      borderWidthMm: 0.5,
      lineStyle: 'solid',
    };
  }

  if (kind === 'crest') {
    return {
      id,
      name: 'Logo / Crest Box',
      kind: 'crest',
      dataKey: 'logo',
      xMm: roundMm(widthMm / 2 - 10),
      yMm: 14,
      wMm: 20,
      hMm: 20,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      useAccentColor: true,
      fillColor: accentColor,
      borderRadiusMm: 2.5,
    };
  }

  if (kind === 'ruled_lines') {
    return {
      id,
      name: 'Ruled Writing Lines',
      kind: 'ruled_lines',
      dataKey: 'custom',
      xMm: 14,
      yMm: 95,
      wMm: widthMm - 28,
      hMm: 90,
      rotation: 0,
      opacity: 0.9,
      visible: true,
      locked: false,
      borderColor: '#cbd5e1',
      borderWidthMm: 0.25,
      lineSpacingMm: 8.5,
    };
  }

  const isBody = dataKey === 'body';
  const isTitle = dataKey === 'organizationName';
  return {
    id,
    name,
    kind: 'text',
    dataKey,
    xMm: 14,
    yMm: isTitle ? 12 : isBody ? 102 : 60,
    wMm: isTitle || isBody ? widthMm - 28 : 75,
    hMm: isBody ? 95 : isTitle ? 11 : 8,
    rotation: 0,
    opacity: dataKey === 'watermark' ? 0.06 : 1,
    visible: true,
    locked: false,
    text: dataKey === 'custom' ? 'Custom Static Text' : undefined,
    fontFamily: isTitle ? 'display' : dataKey === 'refFull' || dataKey === 'letterDate' ? 'mono' : 'sans',
    fontSizePt: isTitle ? 18 : dataKey === 'watermark' ? 34 : 10.5,
    fontWeight: isTitle || dataKey === 'subject' ? 700 : 400,
    textAlign: dataKey === 'watermark' ? 'center' : isBody ? 'justify' : 'left',
    lineHeight: isBody ? 1.65 : 1.35,
    color: '#0f172a',
    useAccentColor: isTitle || dataKey === 'watermark',
  };
}

export function sanitizeLayersForCloud(layers: LetterheadLayer[]): LetterheadLayer[] {
  return (layers || []).slice(0, 60).map((l, idx) => {
    const out: Record<string, unknown> = {
      id: String(l.id || `layer_${idx}`).slice(0, 64),
      name: String(l.name || 'Layer').slice(0, 80),
      kind:
        l.kind === 'rect' ||
        l.kind === 'line' ||
        l.kind === 'crest' ||
        l.kind === 'ruled_lines' ||
        l.kind === 'qr'
          ? l.kind
          : 'text',
      dataKey: String(l.dataKey || 'custom').slice(0, 40),
      xMm: Number.isFinite(Number(l.xMm)) ? roundMm(Number(l.xMm)) : 0,
      yMm: Number.isFinite(Number(l.yMm)) ? roundMm(Number(l.yMm)) : 0,
      wMm: Number.isFinite(Number(l.wMm)) ? Math.max(1, roundMm(Number(l.wMm))) : 20,
      hMm: Number.isFinite(Number(l.hMm)) ? Math.max(0.5, roundMm(Number(l.hMm))) : 8,
      rotation: Number.isFinite(Number(l.rotation)) ? Number(l.rotation) : 0,
      opacity: Number.isFinite(Number(l.opacity)) ? Math.max(0, Math.min(1, Number(l.opacity))) : 1,
      visible: Boolean(l.visible),
      locked: Boolean(l.locked),
    };
    if (l.text !== undefined) out.text = String(l.text).slice(0, 2000);
    if (l.imageUrl) out.imageUrl = String(l.imageUrl).slice(0, 80000);
    if (l.qrPayload) out.qrPayload = String(l.qrPayload).slice(0, 800);
    if (l.fontFamily) out.fontFamily = l.fontFamily;
    if (l.fontSizePt !== undefined) out.fontSizePt = Number(l.fontSizePt) || 10;
    if (l.fontWeight !== undefined) out.fontWeight = Number(l.fontWeight) || 400;
    if (l.textAlign) out.textAlign = l.textAlign;
    if (l.letterSpacingEm !== undefined) out.letterSpacingEm = Number(l.letterSpacingEm) || 0;
    if (l.lineHeight !== undefined) out.lineHeight = Number(l.lineHeight) || 1.4;
    if (l.uppercase !== undefined) out.uppercase = Boolean(l.uppercase);
    if (l.color) out.color = String(l.color).slice(0, 24);
    if (l.fillColor) out.fillColor = String(l.fillColor).slice(0, 24);
    if (l.borderColor) out.borderColor = String(l.borderColor).slice(0, 24);
    if (l.borderWidthMm !== undefined) out.borderWidthMm = Number(l.borderWidthMm) || 0;
    if (l.borderRadiusMm !== undefined) out.borderRadiusMm = Number(l.borderRadiusMm) || 0;
    if (l.lineStyle) out.lineStyle = l.lineStyle;
    if (l.lineSpacingMm !== undefined) out.lineSpacingMm = Number(l.lineSpacingMm) || 8;
    if (l.useAccentColor !== undefined) out.useAccentColor = Boolean(l.useAccentColor);
    return out as unknown as LetterheadLayer;
  });
}
