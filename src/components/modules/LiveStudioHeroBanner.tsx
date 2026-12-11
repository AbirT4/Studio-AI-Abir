import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Crosshair,
  Droplets,
  Loader2,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { FrontPageTabId, ShopBrandingConfig } from '../../types/studio';
import { toBanglaDigits } from '../../utils/banglaDates';
import {
  BD_POPULAR_LOCATIONS,
  DEFAULT_STUDIO_LOCATION,
  fetchLiveWeatherForCoords,
  formatGreetingDisplayName,
  GeocodingCandidate,
  getLiveBanglaHeaderDateAndGreeting,
  LiveWeatherData,
  reverseGeocodePlaceName,
  searchLocationsOpenMeteo,
  StudioLocationConfig,
} from '../../utils/liveWeather';

interface LiveStudioHeroBannerProps {
  shopBranding: ShopBrandingConfig;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  activeTab: FrontPageTabId;
  onChangeTab: (tab: FrontPageTabId) => void;
  counts: {
    services: number;
    links: number;
    downloads: number;
    jobs: number;
  };
  onOpenShopSettings: () => void;
  onOpenSubmitModal: () => void;
}

const STORAGE_LOCATION_KEY = 'abirstudio_live_location_v1';

function WeatherConditionIcon({
  code,
  isDay = true,
  className = 'h-10 w-10',
}: {
  code: number;
  isDay?: boolean;
  className?: string;
}) {
  if (code === 0 || code === 1) {
    return isDay ? (
      <Sun className={`${className} text-amber-500 dark:text-amber-300`} />
    ) : (
      <Moon className={`${className} text-amber-500 dark:text-amber-200`} />
    );
  }
  if (code === 2) {
    return <CloudSun className={`${className} text-amber-500 dark:text-amber-200`} />;
  }
  if (code === 3) {
    return <Cloud className={`${className} text-slate-500 dark:text-sky-100`} />;
  }
  if (code === 45 || code === 48) {
    return <CloudFog className={`${className} text-slate-400 dark:text-slate-300`} />;
  }
  if (code >= 95) {
    return <CloudLightning className={`${className} text-amber-500 dark:text-amber-300`} />;
  }
  if (code >= 51) {
    return <CloudRain className={`${className} text-sky-600 dark:text-sky-300`} />;
  }
  return <Sun className={`${className} text-amber-500 dark:text-amber-300`} />;
}

export const LiveStudioHeroBanner: React.FC<LiveStudioHeroBannerProps> = ({
  shopBranding,
  darkMode,
  onToggleDarkMode,
  searchQuery,
  onChangeSearchQuery,
  activeTab,
  onChangeTab,
  counts,
  onOpenShopSettings,
  onOpenSubmitModal,
}) => {
  // Live clock tick (updates every 15s for accurate minute & greeting transitions)
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const { metaLine, timeBn, greetingBn } = getLiveBanglaHeaderDateAndGreeting(now);

  // Location configuration persisted locally
  const [locationConfig, setLocationConfig] = useState<StudioLocationConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LOCATION_KEY);
      if (raw) {
        return { ...DEFAULT_STUDIO_LOCATION, ...JSON.parse(raw) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_STUDIO_LOCATION;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOCATION_KEY, JSON.stringify(locationConfig));
    } catch {
      // ignore
    }
  }, [locationConfig]);

  // Live weather state
  const [weather, setWeather] = useState<LiveWeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');

  const refreshWeather = useCallback(async (lat: number, lon: number) => {
    setWeatherLoading(true);
    setWeatherError('');
    try {
      const live = await fetchLiveWeatherForCoords(lat, lon);
      setWeather(live);
    } catch {
      setWeatherError('লাইভ আবহাওয়া লোড করা যায়নি');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWeather(locationConfig.latitude, locationConfig.longitude);
    const interval = window.setInterval(() => {
      void refreshWeather(locationConfig.latitude, locationConfig.longitude);
    }, 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [locationConfig.latitude, locationConfig.longitude, refreshWeather]);

  // Location Picker Modal state
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [geoDetecting, setGeoDetecting] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [cityResults, setCityResults] = useState<GeocodingCandidate[]>([]);
  const [citySearching, setCitySearching] = useState(false);
  const [customLabelInput, setCustomLabelInput] = useState(locationConfig.displayName);

  useEffect(() => {
    setCustomLabelInput(locationConfig.displayName);
  }, [locationConfig.displayName]);

  const handleUseDeviceGps = () => {
    if (!navigator.geolocation) {
      setGeoError('এই ব্রাউজারে ডিভাইস লোকেশন (GPS) সাপোর্ট করে না।');
      return;
    }
    setGeoDetecting(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const resolvedName = await reverseGeocodePlaceName(lat, lon);
        const next: StudioLocationConfig = {
          mode: 'device',
          displayName: resolvedName,
          greetingSuffix: formatGreetingDisplayName(resolvedName),
          latitude: lat,
          longitude: lon,
        };
        setLocationConfig(next);
        setGeoDetecting(false);
        setLocationModalOpen(false);
      },
      () => {
        setGeoDetecting(false);
        setGeoError('ডিভাইস লোকেশন অনুমতি পাওয়া যায়নি। নিচ থেকে আপনার শহর নির্বাচন করুন।');
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  useEffect(() => {
    const q = citySearch.trim();
    if (q.length < 2) {
      setCityResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setCitySearching(true);
      try {
        const matches = await searchLocationsOpenMeteo(q);
        setCityResults(matches);
      } finally {
        setCitySearching(false);
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [citySearch]);

  const selectPresetLocation = (name: string, lat: number, lon: number) => {
    setLocationConfig({
      mode: 'custom',
      displayName: name,
      greetingSuffix: formatGreetingDisplayName(name),
      latitude: lat,
      longitude: lon,
    });
    setLocationModalOpen(false);
  };

  const applyCustomNameOnly = () => {
    const clean = customLabelInput.trim();
    if (!clean) return;
    setLocationConfig((prev) => ({
      ...prev,
      displayName: clean,
      greetingSuffix: formatGreetingDisplayName(clean),
    }));
    setLocationModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* ==================== TOP LIVE ATMOSPHERIC HERO + OVERLAPPING WEATHER CARD ==================== */}
      <div className="relative">
        {/* Top Official Executive Gradient Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-[#1a528a]/40 bg-gradient-to-br from-[#0A1F38] via-[#0F4C81] to-[#163D6B] px-4 pt-5 pb-24 text-white shadow-sm sm:px-7 sm:pt-6 dark:border-slate-700/60 dark:from-[#061120] dark:via-[#0B223D] dark:to-[#0F2F54]">
          {/* Subtle decorative studio light glows */}
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-sky-300/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-16 bottom-0 h-48 w-48 rounded-full bg-[#F4B400]/10 blur-2xl" />

          <div className="relative mx-auto max-w-4xl space-y-4">
            {/* Row 1: Live Date + Time + Location Pill + Studio Controls + Theme Switch */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-200">
                <span>{metaLine}</span>
                <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/25 px-2 py-0.5 font-mono text-[11px] text-[#F4B400] tabular-nums">
                  <Clock className="h-3 w-3" />
                  {timeBn}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="studio-btn inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                  title="Change Location or Detect Device GPS"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#F4B400]" />
                  <span>{locationConfig.displayName}</span>
                  <span className="text-[10px] text-slate-300">
                    ({locationConfig.mode === 'device' ? 'GPS' : 'পরিবর্তন'})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenShopSettings}
                  className="studio-btn inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                  title="Customize Shop Name & Logo"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">দোকান সেটিংস</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenSubmitModal}
                  className="studio-btn inline-flex items-center gap-1 rounded-full bg-[#F4B400] px-3 py-1.5 text-xs font-bold text-slate-950 shadow-xs hover:bg-[#e5a800] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">পোস্ট করুন</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  aria-label="Toggle Dark Mode"
                  className="studio-btn inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer shrink-0"
                >
                  {darkMode ? <Sun className="h-4 w-4 text-[#F4B400]" /> : <Moon className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Row 2: Clean Greeting (without place suffix) + Optional Shop Emblem */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {greetingBn}
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-200/90">
                  {shopBranding.shopName} · {shopBranding.tagline}
                </p>
              </div>

              {shopBranding.logoDataUrl && (
                <img
                  src={shopBranding.logoDataUrl}
                  alt={shopBranding.shopName}
                  className="h-12 w-12 rounded-xl border border-white/30 bg-white p-1 object-contain shadow-xs"
                />
              )}
            </div>

            {/* Row 3: Crisp Integrated Search Bar */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="কী খুঁজছেন? পাসপোর্ট ছবি, NID, ফরম, চাকরি বা বাংলা টুল..."
                className="w-full rounded-2xl border border-white/40 bg-white py-3.5 pl-11 pr-10 text-sm text-slate-900 placeholder:text-slate-500 shadow-md transition-shadow focus:border-amber-400 focus:shadow-lg focus:outline-none dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onChangeSearchQuery('')}
                  className="studio-btn absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Overlapping Live Weather Card (Official Porcelain & Slate Studio Card) */}
        <div className="relative z-10 mx-auto -mt-18 max-w-4xl px-3 sm:px-6">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 text-slate-900 shadow-lg transition-shadow duration-200 dark:border-slate-700/80 dark:bg-slate-900 dark:text-white">
            {/* Weather Header + Live Condition */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>{locationConfig.displayName} · আজকের লাইভ আবহাওয়া</span>
                  <button
                    type="button"
                    onClick={() =>
                      void refreshWeather(
                        locationConfig.latitude,
                        locationConfig.longitude
                      )
                    }
                    className="studio-btn inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    title="Refresh live weather"
                  >
                    <RefreshCw
                      className={`h-2.5 w-2.5 ${weatherLoading ? 'animate-spin' : ''}`}
                    />
                    রিফ্রেশ
                  </button>
                </div>

                {weatherLoading && !weather ? (
                  <div className="mt-2 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81] dark:text-[#F4B400]" />
                    <span>লাইভ আবহাওয়া তথ্য লোড হচ্ছে...</span>
                  </div>
                ) : weather ? (
                  <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                    <span className="font-display text-3xl sm:text-4xl font-extrabold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
                      {toBanglaDigits(Math.round(weather.tempC))}°সে
                    </span>
                    <span className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-100">
                      {weather.conditionBn}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      (অনুভূত {toBanglaDigits(Math.round(weather.apparentTempC))}°সে)
                    </span>
                  </div>
                ) : (
                  <div className="mt-2 text-xs text-amber-600 dark:text-amber-300">
                    {weatherError || 'আবহাওয়া তথ্য অনুপলব্ধ'}
                  </div>
                )}
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <WeatherConditionIcon
                  code={weather?.weatherCode ?? 0}
                  isDay={weather?.isDay ?? true}
                  className="h-11 w-11 sm:h-12 sm:w-12"
                />
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="text-[11px] font-semibold text-[#0F4C81] underline decoration-[#0F4C81]/35 underline-offset-2 hover:text-[#0a3861] dark:text-sky-300 dark:decoration-sky-300/40 dark:hover:text-white cursor-pointer"
                >
                  লোকেশন পরিবর্তন করুন
                </button>
              </div>
            </div>

            {/* 3 Telemetry Metrics Strip */}
            {weather && (
              <>
                <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 dark:border-slate-700/80 dark:bg-slate-800/70">
                  <div className="text-left sm:text-center">
                    <div className="flex items-center sm:justify-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <CloudRain className="h-3 w-3 text-[#0F4C81] dark:text-sky-300" />
                      <span>বৃষ্টির সম্ভাবনা</span>
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {toBanglaDigits(Math.round(weather.rainProb))}%
                    </div>
                  </div>
                  <div className="border-x border-slate-200 px-2 text-center dark:border-slate-700">
                    <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Droplets className="h-3 w-3 text-[#0F4C81] dark:text-sky-300" />
                      <span>আর্দ্রতা</span>
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {toBanglaDigits(Math.round(weather.humidity))}%
                    </div>
                  </div>
                  <div className="text-right sm:text-center">
                    <div className="flex items-center justify-end sm:justify-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Wind className="h-3 w-3 text-[#0F4C81] dark:text-sky-300" />
                      <span>বাতাস</span>
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {toBanglaDigits(Math.round(weather.windKmh))} কি.মি/ঘ
                    </div>
                  </div>
                </div>

                {/* 3-Day Forecast Bar */}
                {weather.forecast.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {weather.forecast.map((day) => (
                      <div
                        key={day.dateIso}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-2 text-xs transition-colors hover:border-[#0F4C81]/30 dark:border-slate-700/80 dark:bg-slate-800/60"
                      >
                        <span className="font-medium text-slate-600 dark:text-slate-300">{day.labelBn}</span>
                        <WeatherConditionIcon
                          code={day.weatherCode}
                          isDay
                          className="h-4 w-4 shrink-0"
                        />
                        <span className="font-mono font-bold text-[#0F4C81] dark:text-white tabular-nums">
                          {toBanglaDigits(day.maxTempC)}°
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* ==================== 4 DIRECTORY TABS ==================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'services', label: 'সার্ভিসেস', count: counts.services },
              { id: 'links', label: 'প্রয়োজনীয় লিংক', count: counts.links },
              { id: 'downloads', label: 'ফাইল ডাউনলোড', count: counts.downloads },
              { id: 'jobs', label: 'সকল চাকরি', count: counts.jobs },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`studio-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[#0F4C81] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeTab === tab.id ? 'text-[#F4B400]' : 'text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* ==================== LOCATION PICKER MODAL ==================== */}
      {locationModalOpen && (
        <div className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="studio-modal-enter w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  লাইভ লোকেশন ও আবহাওয়া অঞ্চল পরিবর্তন
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ডিভাইস GPS ব্যবহার করুন অথবা যেকোনো জেলা, উপজেলা বা কাস্টম নাম সেট করুন
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLocationModalOpen(false)}
                className="studio-btn rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 1. Device GPS Auto-Detect */}
            <button
              type="button"
              disabled={geoDetecting}
              onClick={handleUseDeviceGps}
              className="studio-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F4C81] py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
            >
              {geoDetecting ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#F4B400]" />
              ) : (
                <Crosshair className="h-4 w-4 text-[#F4B400]" />
              )}
              {geoDetecting
                ? 'আপনার ডিভাইস লোকেশন শনাক্ত হচ্ছে...'
                : 'আমার বর্তমান ডিভাইস লোকেশন (GPS) ব্যবহার করুন'}
            </button>

            {geoError && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
                {geoError}
              </div>
            )}

            {/* 2. Search Global / BD City or Upazila */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                যেকোনো শহর / উপজেলা খুঁজুন (ইংরেজিতে লিখুন, উদা: Bhaluka, Gazipur, Tangail)
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={citySearch}
                  onChange={(e) => setCitySearch(e.target.value)}
                  placeholder="Search city or upazila..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                {citySearching && (
                  <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#0F4C81]" />
                )}
              </div>

              {cityResults.length > 0 && (
                <div className="max-h-40 overflow-auto rounded-lg border border-slate-200 divide-y divide-slate-100 dark:border-slate-700 dark:divide-slate-800">
                  {cityResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectPresetLocation(c.name, c.latitude, c.longitude)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {c.name}
                        {c.admin1 ? `, ${c.admin1}` : ''}
                        {c.country ? ` · ${c.country}` : ''}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {c.latitude.toFixed(2)}, {c.longitude.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Quick Pick Popular Bangladesh Locations */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                জনপ্রিয় স্থানসমূহ (১ ক্লিকে নির্বাচন করুন)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BD_POPULAR_LOCATIONS.map((loc) => {
                  const selected =
                    Math.abs(locationConfig.latitude - loc.latitude) < 0.02 &&
                    Math.abs(locationConfig.longitude - loc.longitude) < 0.02;
                  return (
                    <button
                      key={loc.nameEn}
                      type="button"
                      onClick={() =>
                        selectPresetLocation(loc.displayName, loc.latitude, loc.longitude)
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        selected
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {loc.displayName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Custom Display Label in Bengali/English */}
            <div className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                কাস্টম এলাকার নাম / প্রদর্শনী নাম (লোকেশন ও আবহাওয়া কার্ডে দেখাবে)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customLabelInput}
                  onChange={(e) => setCustomLabelInput(e.target.value)}
                  placeholder="যেমন: ভালুকা, মিরপুর, উত্তরা..."
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={applyCustomNameOnly}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  Apply Name
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
