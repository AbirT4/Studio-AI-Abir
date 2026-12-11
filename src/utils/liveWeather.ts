import { BANGLA_WEEKDAYS, convertGregorianToBanglaAndHijri, toBanglaDigits } from './banglaDates';

export interface StudioLocationConfig {
  mode: 'device' | 'custom';
  displayName: string;
  greetingSuffix: string; // e.g. 'ভালুকাবাসী'
  latitude: number;
  longitude: number;
}

export interface DailyForecastItem {
  dateIso: string;
  labelBn: string;
  weatherCode: number;
  maxTempC: number;
  minTempC: number;
}

export interface LiveWeatherData {
  tempC: number;
  apparentTempC: number;
  humidity: number;
  rainProb: number;
  windKmh: number;
  weatherCode: number;
  conditionBn: string;
  isDay: boolean;
  fetchedAtIso: string;
  forecast: DailyForecastItem[];
}

export interface GeocodingCandidate {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export const BD_POPULAR_LOCATIONS: Array<{
  nameEn: string;
  displayName: string;
  latitude: number;
  longitude: number;
}> = [
  { nameEn: 'Bhaluka', displayName: 'ভালুকা', latitude: 24.374, longitude: 90.382 },
  { nameEn: 'Dhaka', displayName: 'ঢাকা', latitude: 23.8103, longitude: 90.4125 },
  { nameEn: 'Mymensingh', displayName: 'ময়মনসিংহ', latitude: 24.7471, longitude: 90.4203 },
  { nameEn: 'Chattogram', displayName: 'চট্টগ্রাম', latitude: 22.3569, longitude: 91.7832 },
  { nameEn: 'Sylhet', displayName: 'সিলেট', latitude: 24.8949, longitude: 91.8687 },
  { nameEn: 'Rajshahi', displayName: 'রাজশাহী', latitude: 24.3745, longitude: 88.6042 },
  { nameEn: 'Khulna', displayName: 'খুলনা', latitude: 22.8456, longitude: 89.5403 },
  { nameEn: 'Rangpur', displayName: 'রংপুর', latitude: 25.7439, longitude: 89.2752 },
  { nameEn: 'Barishal', displayName: 'বরিশাল', latitude: 22.701, longitude: 90.3535 },
  { nameEn: 'Cumilla', displayName: 'কুমিল্লা', latitude: 23.4607, longitude: 91.1809 },
];

export const DEFAULT_STUDIO_LOCATION: StudioLocationConfig = {
  mode: 'custom',
  displayName: 'ভালুকা',
  greetingSuffix: 'ভালুকাবাসী',
  latitude: 24.374,
  longitude: 90.382,
};

const EN_GREGORIAN_MONTHS_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function formatGreetingDisplayName(placeName: string): string {
  const clean = placeName.trim();
  if (!clean) return 'বন্ধু';
  if (clean.endsWith('বাসী')) return clean;
  // Append বাসী if Bengali text, else keep clean
  return /[\u0980-\u09FF]/.test(clean) ? `${clean}বাসী` : clean;
}

export function getLiveBanglaHeaderDateAndGreeting(now: Date): {
  metaLine: string;
  timeBn: string;
  greetingBn: string;
} {
  const weekdayBn = BANGLA_WEEKDAYS[now.getDay()];
  const dayBn = toBanglaDigits(now.getDate());
  const monthBn = EN_GREGORIAN_MONTHS_BN[now.getMonth()];
  const yearBn = toBanglaDigits(now.getFullYear());

  const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const converted = convertGregorianToBanglaAndHijri(isoDate);

  const hour24 = now.getHours();
  const min = String(now.getMinutes()).padStart(2, '0');
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const amPmBn =
    hour24 < 5
      ? 'রাত'
      : hour24 < 12
      ? 'সকাল'
      : hour24 < 16
      ? 'দুপুর'
      : hour24 < 18
      ? 'বিকাল'
      : hour24 < 20
      ? 'সন্ধ্যা'
      : 'রাত';
  const timeBn = `${amPmBn} ${toBanglaDigits(hour12)}:${toBanglaDigits(min)}`;

  let greetingBn = 'শুভ সকাল';
  if (hour24 >= 5 && hour24 < 12) greetingBn = 'শুভ সকাল';
  else if (hour24 >= 12 && hour24 < 16) greetingBn = 'শুভ দুপুর';
  else if (hour24 >= 16 && hour24 < 18) greetingBn = 'শুভ বিকাল';
  else if (hour24 >= 18 && hour24 < 20) greetingBn = 'শুভ সন্ধ্যা';
  else greetingBn = 'শুভ রাত্রি';

  const banglaCalPart = converted.valid ? ` · ${converted.banglaFormatted}` : '';
  const metaLine = `${weekdayBn} · ${dayBn} ${monthBn} ${yearBn}${banglaCalPart}`;

  return { metaLine, timeBn, greetingBn };
}

export function describeWeatherCodeBn(code: number, isDay = true): string {
  if (code === 0) return isDay ? 'পরিষ্কার আকাশ' : 'পরিষ্কার রাত';
  if (code === 1) return 'প্রায় পরিষ্কার আকাশ';
  if (code === 2) return 'আংশিক মেঘলা';
  if (code === 3) return 'মেঘলা আকাশ';
  if (code === 45 || code === 48) return 'হালকা কুয়াশা';
  if (code === 51 || code === 53 || code === 55) return 'গুঁড়ি গুঁড়ি বৃষ্টি';
  if (code === 61 || code === 63) return 'হালকা থেকে মাঝারি বৃষ্টি';
  if (code === 65) return 'ভারী বৃষ্টিপাত';
  if (code === 80 || code === 81 || code === 82) return 'দমকা বৃষ্টি';
  if (code >= 95) return 'বজ্রসহ বৃষ্টি';
  return 'স্বাভাবিক আবহাওয়া';
}

export async function fetchLiveWeatherForCoords(
  lat: number,
  lon: number
): Promise<LiveWeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation_probability,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=4`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Weather API error (${res.status})`);
  }
  const data = await res.json();
  const cur = data.current || {};
  const daily = data.daily || {};

  const tempC = typeof cur.temperature_2m === 'number' ? cur.temperature_2m : 25;
  const apparentTempC =
    typeof cur.apparent_temperature === 'number' ? cur.apparent_temperature : tempC;
  const humidity =
    typeof cur.relative_humidity_2m === 'number' ? cur.relative_humidity_2m : 58;
  const rainProb =
    typeof cur.precipitation_probability === 'number'
      ? cur.precipitation_probability
      : Array.isArray(daily.precipitation_probability_max)
      ? daily.precipitation_probability_max[0] ?? 0
      : 0;
  const windKmh = typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : 9;
  const weatherCode = typeof cur.weather_code === 'number' ? cur.weather_code : 0;
  const isDay = cur.is_day !== 0;

  const times: string[] = Array.isArray(daily.time) ? daily.time : [];
  const codes: number[] = Array.isArray(daily.weather_code) ? daily.weather_code : [];
  const maxTemps: number[] = Array.isArray(daily.temperature_2m_max)
    ? daily.temperature_2m_max
    : [];
  const minTemps: number[] = Array.isArray(daily.temperature_2m_min)
    ? daily.temperature_2m_min
    : [];

  const forecast: DailyForecastItem[] = [];
  for (let i = 1; i <= 3; i += 1) {
    const dateIso = times[i];
    if (!dateIso) continue;
    const d = new Date(`${dateIso}T12:00:00`);
    const labelBn = i === 1 ? 'কাল' : BANGLA_WEEKDAYS[d.getDay()] || 'আগামী';
    forecast.push({
      dateIso,
      labelBn,
      weatherCode: codes[i] ?? 0,
      maxTempC: Math.round(maxTemps[i] ?? tempC),
      minTempC: Math.round(minTemps[i] ?? tempC - 6),
    });
  }

  return {
    tempC,
    apparentTempC,
    humidity,
    rainProb,
    windKmh,
    weatherCode,
    conditionBn: describeWeatherCodeBn(weatherCode, isDay),
    isDay,
    fetchedAtIso: new Date().toISOString(),
    forecast,
  };
}

export async function searchLocationsOpenMeteo(
  query: string
): Promise<GeocodingCandidate[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    q
  )}&count=6&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json();
  if (!Array.isArray(json.results)) return [];
  return json.results.map((r: Record<string, unknown>) => ({
    id: Number(r.id) || Math.random(),
    name: String(r.name || ''),
    admin1: r.admin1 ? String(r.admin1) : undefined,
    country: r.country ? String(r.country) : undefined,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
  }));
}

export async function reverseGeocodePlaceName(
  lat: number,
  lon: number
): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&accept-language=bn,en`;
    const res = await fetch(url);
    if (!res.ok) return 'আপনার এলাকা';
    const data = await res.json();
    const addr = data.address || {};
    const candidate =
      addr.town ||
      addr.city ||
      addr.suburb ||
      addr.village ||
      addr.county ||
      addr.state_district ||
      addr.state;
    return candidate ? String(candidate).replace(/ জেলা| District/gi, '').trim() : 'আপনার এলাকা';
  } catch {
    return 'আপনার এলাকা';
  }
}
