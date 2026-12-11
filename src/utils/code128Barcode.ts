// Minimal, standards-compliant Code 128 Set B encoder (ASCII 32..126)
// Returns array of bar/space widths starting with bar (always starts with 2,1,1,2,1,4 for Start B)

const CODE128_PATTERNS: string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

export function encodeCode128B(rawText: string): {
  widths: number[];
  totalUnits: number;
  safeText: string;
} {
  const safeText = (rawText || 'ABIR-1001')
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126;
    })
    .join('') || 'ABIR-1001';

  const startCodeB = 104;
  let checksum = startCodeB;
  const codes: number[] = [startCodeB];

  for (let i = 0; i < safeText.length; i += 1) {
    const val = safeText.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }

  const checkDigit = checksum % 103;
  codes.push(checkDigit);
  codes.push(106); // Stop pattern

  const widths: number[] = [];
  let totalUnits = 0;
  for (const code of codes) {
    const pat = CODE128_PATTERNS[code] || CODE128_PATTERNS[0];
    for (let j = 0; j < pat.length; j += 1) {
      const w = parseInt(pat[j], 10);
      widths.push(w);
      totalUnits += w;
    }
  }

  return { widths, totalUnits, safeText };
}
