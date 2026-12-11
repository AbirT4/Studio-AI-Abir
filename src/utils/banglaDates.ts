// English Gregorian <-> Bangla Academy Revised Calendar (বঙ্গাব্দ) & Hijri Islamic Date Converter

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export const BANGLA_MONTHS = [
  'বৈশাখ',
  'জ্যৈষ্ঠ',
  'আষাঢ়',
  'শ্রাবণ',
  'ভাদ্র',
  'আশ্বিন',
  'কার্তিক',
  'অগ্রহায়ণ',
  'পৌষ',
  'মাঘ',
  'ফাল্গুন',
  'চৈত্র',
] as const;

export const BANGLA_SEASONS = [
  'গ্রীষ্ম',
  'বর্ষা',
  'শরৎ',
  'হেমন্ত',
  'শীত',
  'বসন্ত',
] as const;

export const BANGLA_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
] as const;

const EN_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const HIJRI_MONTHS_BN: Record<number, string> = {
  1: 'মহররম',
  2: 'সফর',
  3: 'রবিউল আউয়াল',
  4: 'রবিউস সানি',
  5: 'জমাদিউল আউয়াল',
  6: 'জমাদিউস সানি',
  7: 'রজব',
  8: 'শাবান',
  9: 'রমজান',
  10: 'শাওয়াল',
  11: 'জিলকদ',
  12: 'জিলহজ',
};

const HIJRI_MONTHS_EN: Record<number, string> = {
  1: 'Muharram',
  2: 'Safar',
  3: 'Rabi al-Awwal',
  4: 'Rabi al-Thani',
  5: 'Jumada al-Awwal',
  6: 'Jumada al-Thani',
  7: 'Rajab',
  8: "Sha'ban",
  9: 'Ramadan',
  10: 'Shawwal',
  11: "Dhu al-Qi'dah",
  12: 'Dhu al-Hijjah',
};

function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export interface ConvertedDateBundle {
  valid: boolean;
  isoDate: string;
  englishFormatted: string;
  englishWeekday: string;
  banglaFormatted: string;
  banglaDay: number;
  banglaMonth: string;
  banglaYear: number;
  banglaSeason: string;
  banglaWeekday: string;
  hijriFormattedEn: string;
  hijriFormattedBn: string;
  hijriYear: number;
  hijriMonthBn: string;
  hijriDay: number;
}

/**
 * Converts a Gregorian YYYY-MM-DD date string into English, Bangla Academy (2019 revised) & Hijri dates.
 */
export function convertGregorianToBanglaAndHijri(isoDate: string): ConvertedDateBundle {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (!isoDate || Number.isNaN(parsed.getTime())) {
    return {
      valid: false,
      isoDate,
      englishFormatted: 'Invalid Date',
      englishWeekday: '',
      banglaFormatted: 'সঠিক তারিখ নির্বাচন করুন',
      banglaDay: 0,
      banglaMonth: '',
      banglaYear: 0,
      banglaSeason: '',
      banglaWeekday: '',
      hijriFormattedEn: 'Invalid Date',
      hijriFormattedBn: 'সঠিক তারিখ নির্বাচন করুন',
      hijriYear: 0,
      hijriMonthBn: '',
      hijriDay: 0,
    };
  }

  const gYear = parsed.getFullYear();
  const gMonth = parsed.getMonth(); // 0..11
  const gDay = parsed.getDate();
  const weekdayIdx = parsed.getDay();

  // Bangla Academy Revised 2019 Calendar: Pohela Boishakh = April 14
  const pohelaCurrent = new Date(gYear, 3, 14, 12, 0, 0);
  const startOfBanglaYear =
    parsed.getTime() >= pohelaCurrent.getTime()
      ? pohelaCurrent
      : new Date(gYear - 1, 3, 14, 12, 0, 0);

  const banglaYear =
    parsed.getTime() >= pohelaCurrent.getTime() ? gYear - 593 : gYear - 594;

  // Falgun falls in Feb-March of (startOfBanglaYear.year + 1)
  const falgunGregorianYear = startOfBanglaYear.getFullYear() + 1;
  const monthLengths = [
    31, // বৈশাখ
    31, // জ্যৈষ্ঠ
    31, // আষাঢ়
    31, // শ্রাবণ
    31, // ভাদ্র
    31, // আশ্বিন
    30, // কার্তিক
    30, // অগ্রহায়ণ
    30, // পৌষ
    30, // মাঘ
    isGregorianLeapYear(falgunGregorianYear) ? 31 : 30, // ফাল্গুন
    30, // চৈত্র
  ];

  let daysSincePohela = Math.round(
    (parsed.getTime() - startOfBanglaYear.getTime()) / (1000 * 60 * 60 * 24)
  );
  let bmIndex = 0;
  while (bmIndex < 11 && daysSincePohela >= monthLengths[bmIndex]) {
    daysSincePohela -= monthLengths[bmIndex];
    bmIndex += 1;
  }
  const banglaDay = daysSincePohela + 1;
  const banglaMonth = BANGLA_MONTHS[bmIndex];
  const banglaSeason = BANGLA_SEASONS[Math.floor(bmIndex / 2)];
  const banglaWeekday = BANGLA_WEEKDAYS[weekdayIdx];

  // Hijri date via Umm al-Qura calendar
  let hijriDay = 1;
  let hijriMonthNum = 1;
  let hijriYear = 1446;
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }).formatToParts(parsed);
    const dayPart = parts.find((p) => p.type === 'day')?.value;
    const monthPart = parts.find((p) => p.type === 'month')?.value;
    const yearPart = parts.find((p) => p.type === 'year')?.value;
    if (dayPart) hijriDay = parseInt(dayPart, 10) || 1;
    if (monthPart) hijriMonthNum = parseInt(monthPart, 10) || 1;
    if (yearPart) hijriYear = parseInt(yearPart.replace(/\D/g, ''), 10) || 1446;
  } catch {
    // Fallback if browser omits islamic-umalqura locale support
  }

  const hijriMonthBn = HIJRI_MONTHS_BN[hijriMonthNum] || 'মহররম';
  const hijriMonthEn = HIJRI_MONTHS_EN[hijriMonthNum] || 'Muharram';

  return {
    valid: true,
    isoDate,
    englishFormatted: `${gDay} ${EN_MONTHS[gMonth]} ${gYear}`,
    englishWeekday: EN_WEEKDAYS[weekdayIdx],
    banglaFormatted: `${toBanglaDigits(banglaDay)} ${banglaMonth} ${toBanglaDigits(banglaYear)} বঙ্গাব্দ`,
    banglaDay,
    banglaMonth,
    banglaYear,
    banglaSeason,
    banglaWeekday,
    hijriFormattedEn: `${hijriDay} ${hijriMonthEn} ${hijriYear} AH`,
    hijriFormattedBn: `${toBanglaDigits(hijriDay)} ${hijriMonthBn} ${toBanglaDigits(hijriYear)} হিজরি`,
    hijriYear,
    hijriMonthBn,
    hijriDay,
  };
}
