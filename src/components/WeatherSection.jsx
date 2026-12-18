import React, { useState, useEffect, useCallback } from 'react';
import {
  Waves,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Thermometer,
  Wind,
  Compass,
  ExternalLink,
  RefreshCw,
} from './Icons';
import { INITIAL_WEATHER_DATA } from '../constants/initialData';

function degToKoreanWindDir(deg) {
  if (deg === null || deg === undefined || Number.isNaN(Number(deg))) return '북서풍';
  const dirs = ['북풍', '북동풍', '동풍', '남동풍', '남풍', '남서풍', '서풍', '북서풍'];
  const idx = Math.round(((Number(deg) % 360) / 45)) % 8;
  return dirs[idx];
}

function evaluateSeaStatus(windSpeed, waveHeight) {
  if (windSpeed >= 11 || waveHeight >= 2.5) {
    return {
      status: '풍랑 주의',
      statusType: 'warning',
      summary: `현재 풍속 ${windSpeed}m/s, 파고 ${waveHeight}m로 강풍 및 높은 파도가 관측되어 소형 어선 출항에 주의가 필요합니다.`,
    };
  }
  if (windSpeed >= 8 || waveHeight >= 1.8) {
    return {
      status: '일부 주의',
      statusType: 'caution',
      summary: `현재 풍속 ${windSpeed}m/s, 파고 ${waveHeight}m로 먼바다 너울이 다소 있어 조업 시 기상 확인이 필요합니다.`,
    };
  }
  return {
    status: '조업 원활',
    statusType: 'good',
    summary: `현재 풍속 ${windSpeed}m/s, 파고 ${waveHeight}m로 해상이 비교적 잔잔하여 어선 입출항 및 조업이 원활합니다.`,
  };
}

export default function WeatherSection({
  weatherMap,
  weatherData,
  selectedSea = 'busan',
  setSelectedSea,
  windyOverlay = 'wind',
  setWindyOverlay,
}) {
  const baseWeatherMap =
    weatherMap || weatherData || INITIAL_WEATHER_DATA || {};
  const [liveWeatherMap, setLiveWeatherMap] = useState(baseWeatherMap);
  const [isRefreshingWeather, setIsRefreshingWeather] = useState(false);

  const fetchLiveMarineWeather = useCallback(async () => {
    const entries = Object.entries(baseWeatherMap);
    if (entries.length === 0) return;

    setIsRefreshingWeather(true);
    try {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const updatedLabel = `실시간 ${hh}:${mm} 기준`;

      const updatedEntries = await Promise.all(
        entries.map(async ([key, item]) => {
          try {
            const cacheBust = Date.now();
            const [forecastRes, marineRes] = await Promise.all([
              fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${item.lat}&longitude=${item.lon}&current=temperature_2m,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=Asia%2FSeoul&_t=${cacheBust}`,
                { cache: 'no-store' }
              ),
              fetch(
                `https://marine-api.open-meteo.com/v1/marine?latitude=${item.lat}&longitude=${item.lon}&current=wave_height,sea_surface_temperature&timezone=Asia%2FSeoul&_t=${cacheBust}`,
                { cache: 'no-store' }
              ),
            ]);

            const forecastJson = forecastRes.ok ? await forecastRes.json() : null;
            const marineJson = marineRes.ok ? await marineRes.json() : null;

            const curF = forecastJson?.current;
            const curM = marineJson?.current;

            const airTemp =
              curF?.temperature_2m !== undefined
                ? Number(Number(curF.temperature_2m).toFixed(1))
                : item.airTemp;
            const windSpeed =
              curF?.wind_speed_10m !== undefined
                ? Number(Number(curF.wind_speed_10m).toFixed(1))
                : item.windSpeed;
            const windDir =
              curF?.wind_direction_10m !== undefined
                ? degToKoreanWindDir(curF.wind_direction_10m)
                : item.windDir;
            const waveHeight =
              curM?.wave_height !== undefined && curM?.wave_height !== null
                ? Number(Number(curM.wave_height).toFixed(1))
                : item.waveHeight;
            const waterTemp =
              curM?.sea_surface_temperature !== undefined &&
              curM?.sea_surface_temperature !== null
                ? Number(Number(curM.sea_surface_temperature).toFixed(1))
                : item.waterTemp;

            const evaluated = evaluateSeaStatus(windSpeed, waveHeight);

            return [
              key,
              {
                ...item,
                airTemp,
                waterTemp,
                windSpeed,
                windDir,
                waveHeight,
                status: evaluated.status,
                statusType: evaluated.statusType,
                summary: evaluated.summary,
                updatedAt: updatedLabel,
              },
            ];
          } catch {
            return [key, item];
          }
        })
      );

      setLiveWeatherMap(Object.fromEntries(updatedEntries));
    } finally {
      setIsRefreshingWeather(false);
    }
  }, [baseWeatherMap]);

  useEffect(() => {
    fetchLiveMarineWeather();
  }, [fetchLiveMarineWeather]);

  const safeWeatherMap = liveWeatherMap;
  const currentWeather =
    safeWeatherMap[selectedSea] ||
    safeWeatherMap.busan ||
    Object.values(safeWeatherMap)[0];

  if (!currentWeather) return null;

  const isMobileViewport =
    typeof window !== 'undefined' &&
    (window.innerWidth < 640 ||
      (typeof navigator !== 'undefined' &&
        /SamsungBrowser|Android|iPhone|iPad/i.test(navigator.userAgent)));
  const embedWidth = isMobileViewport ? 360 : 650;
  const embedHeight = isMobileViewport ? 300 : 450;

  const windyEmbedUrl = `https://embed.windy.com/embed2.html?lat=${currentWeather.lat}&lon=${currentWeather.lon}&detailLat=${currentWeather.lat}&detailLon=${currentWeather.lon}&width=${embedWidth}&height=${embedHeight}&zoom=${currentWeather.zoom}&level=surface&overlay=${windyOverlay}&product=ecmwf&menu=&message=true&marker=true&calendar=now&pressure=&type=map&location=coordinates&detail=&metricWind=m%2Fs&metricTemp=%C2%B0C&radarRange=-1`;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-5 py-3.5 bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Waves className="w-5 h-5 text-sky-400" />
          <span className="font-bold text-sm sm:text-base">
            Windy.com 실시간 해상 기상 및 조업 여건
          </span>
          <span className="text-xs text-sky-300">
            ({currentWeather.updatedAt})
          </span>
          <button
            type="button"
            onClick={fetchLiveMarineWeather}
            disabled={isRefreshingWeather}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-sky-200 disabled:opacity-50 transition-colors cursor-pointer"
            title="실시간 해상 기상 새로고침"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshingWeather ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isRefreshingWeather ? '갱신중' : '새로고침'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-xl">
          {Object.values(safeWeatherMap).map((sea) => (
            <button
              key={sea.id}
              onClick={() => setSelectedSea && setSelectedSea(sea.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedSea === sea.id
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {sea.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 relative bg-slate-900 min-h-[240px] sm:min-h-[300px] lg:min-h-[340px] border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="absolute top-3 left-3 z-10 flex items-center gap-1 bg-slate-900/85 backdrop-blur px-2 py-1.5 rounded-xl border border-slate-700 shadow-md">
            <Layers className="w-3.5 h-3.5 text-sky-400 mr-1" />
            {[
              { id: 'wind', label: '바람' },
              { id: 'waves', label: '파도' },
              { id: 'temp', label: '기온' },
              { id: 'pressure', label: '기압' },
            ].map((layer) => (
              <button
                key={layer.id}
                onClick={() => setWindyOverlay && setWindyOverlay(layer.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  windyOverlay === layer.id
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>

          <iframe
            key={windyEmbedUrl}
            title={`Windy 해상 기상 - ${currentWeather.name}`}
            src={windyEmbedUrl}
            className="w-full h-full min-h-[300px] sm:min-h-[340px] border-0"
            loading="eager"
            referrerPolicy="no-referrer-when-downgrade"
            allow="geolocation"
          />
        </div>

        <div className="lg:col-span-5 p-5 flex flex-col justify-between bg-white">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs font-semibold text-sky-600">
                  선택 해역 브리핑
                </span>
                <h3 className="text-lg font-bold text-slate-900">
                  {currentWeather.name}
                </h3>
              </div>

              {currentWeather.statusType === 'good' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {currentWeather.status}
                </span>
              )}
              {currentWeather.statusType === 'caution' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {currentWeather.status}
                </span>
              )}
              {currentWeather.statusType === 'warning' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {currentWeather.status}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                  <Thermometer className="w-3.5 h-3.5 text-rose-500" />
                  <span>기온 / 표층 수온</span>
                </div>
                <div className="text-base font-bold text-slate-900">
                  {currentWeather.airTemp}°C{' '}
                  <span className="text-xs font-semibold text-sky-600">
                    / 수온 {currentWeather.waterTemp}°C
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                  <Wind className="w-3.5 h-3.5 text-teal-600" />
                  <span>풍속 및 풍향</span>
                </div>
                <div className="text-base font-bold text-slate-900">
                  {currentWeather.windSpeed} m/s{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({currentWeather.windDir})
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 col-span-2 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-0.5">
                    <Compass className="w-3.5 h-3.5 text-indigo-600" />
                    <span>유의 파고 (물결 높이)</span>
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {currentWeather.waveHeight} m
                  </div>
                </div>
                <a
                  href={`https://www.windy.com/${currentWeather.lat}/${currentWeather.lon}?${windyOverlay},${currentWeather.lat},${currentWeather.lon},${currentWeather.zoom}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 bg-sky-50 px-3 py-1.5 rounded-lg border border-sky-200"
                >
                  Windy 크게 보기
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 text-xs text-slate-700 leading-relaxed">
            <span className="font-bold text-sky-800 mr-1.5">[조업 가이드]</span>
            {currentWeather.summary}
          </div>
        </div>
      </div>
    </section>
  );
}