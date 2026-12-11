import { toBanglaDigits } from './banglaDates';

const CONSONANT_MAP: Array<[string, string]> = [
  ['ksh', 'ক্ষ'],
  ['chh', 'ছ'],
  ['sh', 'শ'],
  ['ch', 'চ'],
  ['kh', 'খ'],
  ['gh', 'ঘ'],
  ['ng', 'ঙ'],
  ['jh', 'ঝ'],
  ['th', 'থ'],
  ['dh', 'ধ'],
  ['ph', 'ফ'],
  ['bh', 'ভ'],
  ['Th', 'ঠ'],
  ['Dh', 'ঢ'],
  ['Sh', 'ষ'],
  ['Ng', 'ং'],
  ['rh', 'ঢ়'],
  ['Rh', 'ড়'],
  ['ny', 'ঞ'],
  ['k', 'ক'],
  ['g', 'গ'],
  ['c', 'চ'],
  ['j', 'জ'],
  ['T', 'ট'],
  ['D', 'ড'],
  ['N', 'ণ'],
  ['t', 'ত'],
  ['d', 'দ'],
  ['n', 'ন'],
  ['p', 'প'],
  ['f', 'ফ'],
  ['b', 'ব'],
  ['v', 'ভ'],
  ['m', 'ম'],
  ['z', 'য'],
  ['y', 'য়'],
  ['r', 'র'],
  ['l', 'ল'],
  ['s', 'স'],
  ['S', 'ষ'],
  ['h', 'হ'],
  ['R', 'ড়'],
  ['w', 'ও'],
  ['q', 'ক'],
  ['x', 'ক্স'],
];

const VOWEL_FULL: Array<[string, string]> = [
  ['oi', 'ঐ'],
  ['ou', 'ঔ'],
  ['aa', 'আ'],
  ['ee', 'ঈ'],
  ['oo', 'উ'],
  ['ri', 'ঋ'],
  ['a', 'আ'],
  ['o', 'অ'],
  ['i', 'ই'],
  ['I', 'ঈ'],
  ['u', 'উ'],
  ['U', 'ঊ'],
  ['e', 'এ'],
  ['O', 'ও'],
];

const VOWEL_KAR: Array<[string, string]> = [
  ['oi', 'ৈ'],
  ['ou', 'ৌ'],
  ['aa', 'া'],
  ['ee', 'ী'],
  ['oo', 'ু'],
  ['ri', 'ৃ'],
  ['a', 'া'],
  ['i', 'ি'],
  ['I', 'ী'],
  ['u', 'ু'],
  ['U', 'ূ'],
  ['e', 'ে'],
  ['O', 'ো'],
  ['o', ''],
];

const DIGITS_BN: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

export function romanToBanglaPhonetic(input: string): string {
  let out = '';
  let i = 0;
  let afterConsonant = false;

  while (i < input.length) {
    const ch = input[i];

    if (ch === '^') {
      out += 'ঁ';
      afterConsonant = false;
      i += 1;
      continue;
    }
    if (ch === ':') {
      out += 'ঃ';
      afterConsonant = false;
      i += 1;
      continue;
    }
    if (ch === '.') {
      if (input.slice(i, i + 2) === '..') {
        out += '.';
        i += 2;
      } else {
        out += '।';
        i += 1;
      }
      afterConsonant = false;
      continue;
    }
    if (DIGITS_BN[ch]) {
      out += DIGITS_BN[ch];
      afterConsonant = false;
      i += 1;
      continue;
    }
    if (/[\s,!?;"'()\-\n\r/]/.test(ch)) {
      out += ch;
      afterConsonant = false;
      i += 1;
      continue;
    }

    // Check explicit virama (hasant) or conjunct '+' shortcut
    if (ch === '+' && afterConsonant) {
      out += '্';
      afterConsonant = false;
      i += 1;
      continue;
    }

    // Try vowel match
    const vowelList = afterConsonant ? VOWEL_KAR : VOWEL_FULL;
    let matchedVowel = false;
    for (const [pat, bn] of vowelList) {
      if (input.startsWith(pat, i)) {
        out += bn;
        i += pat.length;
        afterConsonant = false;
        matchedVowel = true;
        break;
      }
    }
    if (matchedVowel) continue;

    // Try consonant match
    let matchedCons = false;
    for (const [pat, bn] of CONSONANT_MAP) {
      if (input.startsWith(pat, i)) {
        if (afterConsonant) {
          // Handle natural conjunct when two consonants are joined via 'r'/'l'/'y' or no vowel
          // Keep clean readable spacing/virama for common combos
          const prevChar = out[out.length - 1];
          if (
            prevChar &&
            prevChar !== 'ং' &&
            prevChar !== 'ঙ' &&
            (pat === 'r' || pat === 'l' || pat === 'y')
          ) {
            out += '্' + (pat === 'y' ? 'য' : bn);
            i += pat.length;
            afterConsonant = true;
            matchedCons = true;
            break;
          }
        }
        out += bn;
        i += pat.length;
        afterConsonant = true;
        matchedCons = true;
        break;
      }
    }
    if (matchedCons) continue;

    out += ch;
    afterConsonant = false;
    i += 1;
  }

  return out;
}

const BN_TO_EN_MAP: Record<string, string> = {
  'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'ee', 'উ': 'u', 'ঊ': 'oo', 'ঋ': 'ri',
  'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'া': 'a', 'ি': 'i', 'ী': 'ee', 'ু': 'u', 'ূ': 'oo', 'ৃ': 'ri',
  'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
  'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
  'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
  'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
  'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ৎ': 't', 'ং': 'ng', 'ঃ': 'h', 'ঁ': 'n',
  '।': '.',
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

const BN_CONSONANT_SET = new Set([
  'ক','খ','গ','ঘ','ঙ','চ','ছ','জ','ঝ','ঞ','ট','ঠ','ড','ঢ','ণ',
  'ত','থ','দ','ধ','ন','প','ফ','ব','ভ','ম','য','র','ল','শ','ষ',
  'স','হ','ড়','ঢ়','য়',
]);

const BN_KAR_SET = new Set(['া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ', '্']);

export function banglaToBanglish(input: string): string {
  let out = '';
  const chars = Array.from(input);
  for (let i = 0; i < chars.length; i += 1) {
    const c = chars[i];
    if (c === '্') continue;
    const mapped = BN_TO_EN_MAP[c];
    if (mapped !== undefined) {
      out += mapped;
      if (BN_CONSONANT_SET.has(c)) {
        const next = chars[i + 1];
        if (next && !BN_KAR_SET.has(next) && BN_TO_EN_MAP[next] && next !== '।' && !/\s/.test(next)) {
          out += 'o';
        }
      }
    } else {
      out += c;
    }
  }
  return out;
}

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const BN_MONTHS_EN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

const EN_ORDINALS = [
  '', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth',
  'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth', 'Twentieth',
  'Twenty-First', 'Twenty-Second', 'Twenty-Third', 'Twenty-Fourth', 'Twenty-Fifth', 'Twenty-Sixth', 'Twenty-Seventh', 'Twenty-Eighth', 'Twenty-Ninth', 'Thirtieth', 'Thirty-First',
];

const BN_DAYS_WORDS = [
  '', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
  'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ',
  'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ', 'একত্রিশ',
];

function numberToEnWordsUnder100(n: number): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if (n < 20) return ones[n];
  return tens[Math.floor(n / 10)] + (n % 10 ? `-${ones[n % 10]}` : '');
}

function yearToEnWords(year: number): string {
  if (year < 1900 || year > 2199) return String(year);
  const thousands = Math.floor(year / 1000);
  const rem = year % 1000;
  const hundreds = Math.floor(rem / 100);
  const tail = rem % 100;
  const parts: string[] = [];
  if (thousands > 0) parts.push(`${numberToEnWordsUnder100(thousands)} Thousand`);
  if (hundreds > 0) parts.push(`${numberToEnWordsUnder100(hundreds)} Hundred`);
  if (tail > 0) parts.push(numberToEnWordsUnder100(tail));
  return parts.join(' ');
}

function yearToBnWords(year: number): string {
  const bnNums: Record<number, string> = {
    1: 'এক', 2: 'দুই', 3: 'তিন', 4: 'চার', 5: 'পাঁচ', 6: 'ছয়', 7: 'সাত', 8: 'আট', 9: 'নয়',
    10: 'দশ', 20: 'বিশ', 21: 'একুশ', 22: 'বাইশ', 23: 'তেইশ', 24: 'চব্বিশ', 25: 'পঁচিশ',
    26: 'ছাব্বিশ', 27: 'সাতাশ', 28: 'আটাশ', 29: 'ঊনত্রিশ', 30: 'ত্রিশ', 19: 'উনিশ',
  };
  const thou = Math.floor(year / 1000);
  const rem = year % 1000;
  const hund = Math.floor(rem / 100);
  const tail = rem % 100;
  const parts: string[] = [];
  if (thou > 0) parts.push(`${bnNums[thou] || toBanglaDigits(thou)} হাজার`);
  if (hund > 0) parts.push(`${bnNums[hund] || toBanglaDigits(hund)}শত`);
  if (tail > 0) parts.push(bnNums[tail] || BN_DAYS_WORDS[tail] || toBanglaDigits(tail));
  return parts.join(' ');
}

export function formatDateToWords(isoDate: string): {
  en: string;
  bn: string;
  bnNumeric: string;
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
  if (!m) {
    return { en: 'Select a valid date', bn: 'সঠিক তারিখ নির্বাচন করুন', bnNumeric: '' };
  }
  const year = parseInt(m[1], 10);
  const monthIdx = parseInt(m[2], 10) - 1;
  const day = parseInt(m[3], 10);
  const enMonth = EN_MONTHS[monthIdx] || '';
  const bnMonth = BN_MONTHS_EN[monthIdx] || '';
  const enDay = EN_ORDINALS[day] || String(day);
  const bnDay = BN_DAYS_WORDS[day] || toBanglaDigits(day);

  return {
    en: `${enDay} ${enMonth}, ${yearToEnWords(year)}`,
    bn: `${bnDay} ${bnMonth}, ${yearToBnWords(year)} খ্রিস্টাব্দ`,
    bnNumeric: `${toBanglaDigits(day)} ${bnMonth}, ${toBanglaDigits(year)}`,
  };
}
