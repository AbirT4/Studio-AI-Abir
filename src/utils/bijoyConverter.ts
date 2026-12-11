// Bidirectional Bengali Unicode (Avro/Standard) <-> Bijoy ANSI (SutonnyMJ) Converter

const UNICODE_TO_BIJOY_CONJUNCTS: Array<[string, string]> = [
  ['ক্ষ্ম', '¶¥'],
  ['ক্ষ্ণ', '¶è'],
  ['ক্ষ', '¶'],
  ['জ্ঞ', 'Á'],
  ['ষ্ণ', 'ò'],
  ['ঞ্জ', 'Ä'],
  ['ঞ্ছ', 'Ã'],
  ['ঞ্চ', 'Â'],
  ['ঙ্ক্ষ', '•¶'],
  ['ঙ্ক', '¼'],
  ['ঙ্গ', '½'],
  ['ক্ত', '³'],
  ['ক্র', 'µ'],
  ['ত্র', 'Î'],
  ['ত্ত', 'Ë'],
  ['ত্থ', 'Ì'],
  ['দ্দ', 'Ï'],
  ['দ্ধ', '×'],
  ['দ্ব', 'Ø'],
  ['দ্ম', 'Ù'],
  ['ন্দ', '›`'],
  ['ন্ধ', 'Ü'],
  ['ন্ত', 'šÍ'],
  ['ন্থ', 'š’'],
  ['ন্ন', 'bœ'],
  ['ন্ম', 'b¥'],
  ['ম্প', '¤ú'],
  ['ম্ব', '¤^'],
  ['ম্ম', '¤§'],
  ['ম্ফ', '¤£'],
  ['স্ত', '¯Í'],
  ['স্থ', '¯’'],
  ['স্প', '¯ú'],
  ['স্ব', '¯^'],
  ['স্ক', '¯‹'],
  ['স্ম', '¯§'],
  ['স্ন', '¯œ'],
  ['স্ট', '÷'],
  ['ষ্ট', 'ó'],
  ['ষ্ঠ', 'ô'],
  ['ট্ট', 'Æ'],
  ['ড্ড', 'Ç'],
  ['ল্ল', 'jè'],
  ['ল্প', 'í'],
  ['ল্ক', 'é'],
  ['হ্ম', '²'],
  ['হৃ', 'ü'],
  ['হ্ণ', 'ý'],
  ['প্ত', 'ß'],
  ['প্ল', 'cø'],
  ['প্প', 'à'],
  ['ব্দ', 'ã'],
  ['ব্ধ', 'ä'],
  ['ব্ব', 'eŸ'],
  ['ভ্র', 'å'],
  ['শ্র', 'kÖ'],
  ['শ্ল', 'kè'],
  ['শ্চ', 'ð'],
  ['শ্ব', 'k¦'],
  ['গ্ন', 'Mœ'],
  ['গ্ধ', '»'],
  ['গ্ল', 'Mø'],
  ['ক্ক', '°'],
  ['ক্ট', '±'],
  ['ক্ল', 'K¬'],
  ['ক্স', '·'],
  ['জ্জ', '¾'],
  ['জ্ব', 'R¡'],
  ['ত্ম', 'Z¥'],
  ['ত্ব', 'Z¡'],
  ['থ্ব', '_¡'],
  ['ধ্ব', 'a¡'],
  ['ন্স', 'Ý'],
  ['ণ্ড', 'Ê'],
  ['ণ্ট', 'È'],
  ['ণ্ঠ', 'É'],
  ['শ্ম', 'k¥'],
  ['ষ্প', '®ú'],
  ['ষ্ক', '®‹'],
  ['ষ্ম', '®§'],
];

const UNICODE_SINGLE_MAP: Record<string, string> = {
  'অ': 'A',
  'আ': 'Av',
  'ই': 'B',
  'ঈ': 'C',
  'উ': 'D',
  'ঊ': 'E',
  'ঋ': 'F',
  'এ': 'G',
  'ঐ': 'H',
  'ও': 'I',
  'ঔ': 'J',
  'ক': 'K',
  'খ': 'L',
  'গ': 'M',
  'ঘ': 'N',
  'ঙ': 'O',
  'চ': 'P',
  'ছ': 'Q',
  'জ': 'R',
  'ঝ': 'S',
  'ঞ': 'T',
  'ট': 'U',
  'ঠ': 'V',
  'ড': 'W',
  'ঢ': 'X',
  'ণ': 'Y',
  'ত': 'Z',
  'থ': '_',
  'দ': '`',
  'ধ': 'a',
  'ন': 'b',
  'প': 'c',
  'ফ': 'd',
  'ব': 'e',
  'ভ': 'f',
  'ম': 'g',
  'য': 'h',
  'র': 'i',
  'ল': 'j',
  'শ': 'k',
  'ষ': 'l',
  'স': 'm',
  'হ': 'n',
  'ড়': 'o',
  'ড়': 'o',
  'ঢ়': 'p',
  'ঢ়': 'p',
  'য়': 'q',
  'য়': 'q',
  'ৎ': 'r',
  'ং': 's',
  'ঃ': 't',
  'ঁ': 'u',
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
  '।': '|',
  '৳': '$',
  '—': 'Ñ',
  '’': 'Õ',
  '‘': 'Ô',
  '”': 'Ó',
  '“': 'Ò',
};

const POST_VOWEL_TO_BIJOY: Record<string, string> = {
  'া': 'v',
  'ী': 'x',
  'ু': 'y',
  'ূ': '~',
  'ৃ': '…',
};

const PRE_VOWEL_TO_BIJOY: Record<string, string> = {
  'ি': 'w',
  'ে': '‡',
  'ৈ': '‰',
};

const SPLIT_VOWEL_TO_BIJOY: Record<string, [string, string]> = {
  'ো': ['‡', 'v'],
  'ৌ': ['‡', 'Š'],
};

const BENGALI_CONSONANTS = new Set([
  'ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ', 'ছ', 'জ', 'ঝ', 'ঞ',
  'ট', 'ঠ', 'ড', 'ঢ', 'ণ', 'ত', 'থ', 'দ', 'ধ', 'ন',
  'প', 'ফ', 'ব', 'ভ', 'ম', 'য', 'র', 'ল', 'শ', 'ষ',
  'স', 'হ', 'ড়', 'ঢ়', 'য়', 'ড়', 'ঢ়', 'য়',
]);

function normalizeNukta(input: string): string {
  return input
    .replace(/ড\u09BC/g, 'ড়')
    .replace(/ঢ\u09BC/g, 'ঢ়')
    .replace(/য\u09BC/g, 'য়');
}

export function unicodeToBijoy(input: string): string {
  if (!input) return '';
  const src = normalizeNukta(input);
  let out = '';
  let i = 0;

  while (i < src.length) {
    // Check for Reph (র + ্ + consonant...)
    let hasReph = false;
    if (
      src[i] === 'র' &&
      src[i + 1] === '\u09CD' &&
      i + 2 < src.length &&
      BENGALI_CONSONANTS.has(src[i + 2])
    ) {
      hasReph = true;
      i += 2;
    }

    // Parse a full consonant cluster (or conjunct) if starts with consonant
    if (BENGALI_CONSONANTS.has(src[i])) {
      let clusterEnd = i + 1;
      let hasRoPhola = false;
      let hasJoPhola = false;

      // Consume conjuncts chained with Virama (\u09CD)
      while (clusterEnd + 1 < src.length && src[clusterEnd] === '\u09CD') {
        const nextChar = src[clusterEnd + 1];
        if (nextChar === 'র') {
          hasRoPhola = true;
          clusterEnd += 2;
          break;
        } else if (nextChar === 'য') {
          hasJoPhola = true;
          clusterEnd += 2;
          break;
        } else if (BENGALI_CONSONANTS.has(nextChar)) {
          clusterEnd += 2;
        } else {
          break;
        }
      }

      // Extract pure consonant sequence excluding trailing rophola/jophola
      const rawCore = src.slice(
        i,
        clusterEnd - (hasRoPhola || hasJoPhola ? 2 : 0)
      );

      // Convert core conjunct via longest-match dictionary or & fallback
      let mappedCore = '';
      let k = 0;
      while (k < rawCore.length) {
        let matched = false;
        for (const [uni, bij] of UNICODE_TO_BIJOY_CONJUNCTS) {
          if (rawCore.startsWith(uni, k)) {
            mappedCore += bij;
            k += uni.length;
            matched = true;
            break;
          }
        }
        if (!matched) {
          const ch = rawCore[k];
          if (ch === '\u09CD') {
            mappedCore += '&';
          } else {
            mappedCore += UNICODE_SINGLE_MAP[ch] ?? ch;
          }
          k += 1;
        }
      }

      if (hasRoPhola) mappedCore += 'ª';
      if (hasJoPhola) mappedCore += '¨';

      // Collect vowel kar after cluster
      let preKar = '';
      let postKar = '';
      if (clusterEnd < src.length) {
        const vk = src[clusterEnd];
        if (PRE_VOWEL_TO_BIJOY[vk]) {
          preKar = PRE_VOWEL_TO_BIJOY[vk];
          clusterEnd += 1;
        } else if (POST_VOWEL_TO_BIJOY[vk]) {
          postKar = POST_VOWEL_TO_BIJOY[vk];
          clusterEnd += 1;
        } else if (SPLIT_VOWEL_TO_BIJOY[vk]) {
          preKar = SPLIT_VOWEL_TO_BIJOY[vk][0];
          postKar = SPLIT_VOWEL_TO_BIJOY[vk][1];
          clusterEnd += 1;
        }
      }

      // Check Chandrabindu / Anusvara / Visarga attached after vowel
      let chandrabindu = '';
      if (clusterEnd < src.length && src[clusterEnd] === 'ঁ') {
        chandrabindu = 'u';
        clusterEnd += 1;
      }

      const rephStr = hasReph ? '©' : '';
      out += preKar + mappedCore + rephStr + postKar + chandrabindu;
      i = clusterEnd;
      continue;
    }

    if (hasReph) {
      out += 'i&';
      continue;
    }

    // Independent vowels or punctuation
    const ch = src[i];
    if (PRE_VOWEL_TO_BIJOY[ch]) {
      out += PRE_VOWEL_TO_BIJOY[ch];
    } else if (POST_VOWEL_TO_BIJOY[ch]) {
      out += POST_VOWEL_TO_BIJOY[ch];
    } else if (SPLIT_VOWEL_TO_BIJOY[ch]) {
      out += SPLIT_VOWEL_TO_BIJOY[ch][0] + SPLIT_VOWEL_TO_BIJOY[ch][1];
    } else if (ch === '\u09CD') {
      out += '&';
    } else {
      out += UNICODE_SINGLE_MAP[ch] ?? ch;
    }
    i += 1;
  }

  return out;
}

// Build reverse tables for Bijoy ANSI -> Unicode
const BIJOY_TO_UNICODE_CONJUNCTS_RAW: Array<[string, string]> = [
  ...UNICODE_TO_BIJOY_CONJUNCTS.map(([uni, bij]): [string, string] => [bij, uni]),
  ['kÖ', 'শ্র'],
  ['cø', 'প্ল'],
  ['eŸ', 'ব্ব'],
  ['bœ', 'ন্ন'],
  ['b¥', 'ন্ম'],
  ['jè', 'ল্ল'],
];
const BIJOY_TO_UNICODE_CONJUNCTS = [...BIJOY_TO_UNICODE_CONJUNCTS_RAW].sort(
  (a, b) => b[0].length - a[0].length
);

const BIJOY_SINGLE_REVERSE_RAW: Array<[string, string]> = [
  ['Av', 'আ'],
  ...Object.entries(UNICODE_SINGLE_MAP)
    .filter(([u]) => u !== 'আ' && u !== 'ড়' && u !== 'ঢ়' && u !== 'য়')
    .map(([u, b]): [string, string] => [b, u]),
  ['v', 'া'],
  ['w', 'ি'],
  ['x', 'ী'],
  ['y', 'ু'],
  ['~', 'ূ'],
  ['…', 'ৃ'],
  ['‡', 'ে'],
  ['‰', 'ৈ'],
  ['Š', 'ৌ'],
  ['ª', '্র'],
  ['¨', '্য'],
  ['&', '্'],
];
const BIJOY_SINGLE_REVERSE = [...BIJOY_SINGLE_REVERSE_RAW].sort(
  (a, b) => b[0].length - a[0].length
);

export function bijoyToUnicode(input: string): string {
  if (!input) return '';

  // Step 1: Replace multi-char Bijoy conjuncts and single chars cleanly left-to-right
  let raw = '';
  let i = 0;

  while (i < input.length) {
    let matched = false;
    for (const [bij, uni] of BIJOY_TO_UNICODE_CONJUNCTS) {
      if (input.startsWith(bij, i)) {
        raw += uni;
        i += bij.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    for (const [bij, uni] of BIJOY_SINGLE_REVERSE) {
      if (input.startsWith(bij, i)) {
        raw += uni;
        i += bij.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    if (input[i] === '©') {
      raw += '©';
      i += 1;
      continue;
    }

    raw += input[i];
    i += 1;
  }

  // Step 2: Reorder pre-base vowels (ি, ে, ৈ) placed before consonant clusters in Bijoy
  // Match pre-kar before a consonant (optionally chained by ্ + consonant + ্র/্য)
  const clusterPattern = '([ক-হড়ঢ়য়](?:\\u09CD[ক-হড়ঢ়য়যর])*)';
  let result = raw
    .replace(new RegExp(`ে${clusterPattern}া`, 'g'), '$1ো')
    .replace(new RegExp(`ে${clusterPattern}ৌ`, 'g'), '$1ৌ')
    .replace(new RegExp(`([িেৈ])${clusterPattern}`, 'g'), '$2$1');

  // Step 3: Reorder Reph marker (©) placed after consonant/cluster to র্ before cluster
  result = result.replace(
    new RegExp(`${clusterPattern}©`, 'g'),
    'র্$1'
  );

  // Step 4: Clean any stray ্র/্য that decoded without virama inside conjunct edges
  result = result.replace(/\u09CD্র/g, '\u09CDর').replace(/\u09CD্য/g, '\u09CDয');

  return result;
}

export const BIJOY_SAMPLE_UNICODE =
  'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার\nআমার সোনার বাংলা, আমি তোমায় ভালোবাসি।\nনতুন উদ্যোক্তা ও ডিজিটাল স্টুডিও সেবার জন্য স্মার্ট বাংলা কনভার্টার।';
