/**
 * 天气简报
 * ------------------------------------------------------------------
 * 两个开放接口，都不需要 API key：
 *  - 地点：OpenStreetMap 的 Nominatim（地名精确到区/县，地址分级齐全）
 *  - 天气：Open-Meteo（实时天气 + 当天最高最低温）
 *
 * 流程：
 *  1. searchPlaces() 用地名搜地区，拿到经纬度（精确到区）
 *  2. fetchWeatherAt() 用经纬度取天气
 *
 * 天气代码是 WMO 标准码，translateWmo 把它翻成中文与 Material Symbols 图标。
 */

/** 一条天气简报 */
export type WeatherBrief = {
  /** 地点 */
  place: string;
  /** 当前温度（摄氏度） */
  temp: number;
  /** 体感温度（摄氏度） */
  feels: number;
  /** 天气状况（中文） */
  text: string;
  /** 天气状况对应的 Material Symbols 图标名 */
  icon: string;
  /** 今天最高温（摄氏度） */
  high: number;
  /** 今天最低温（摄氏度） */
  low: number;
  /** 风速 km/h */
  wind: number;
  /** 数据时间（本地） */
  time: string;
};

/** 一个可搜索的地区 */
export type Place = {
  /** 名称，比如「朝阳区」 */
  name: string;
  /** 完整说法：区 · 市 · 省 · 国家 */
  full: string;
  /** 省 / 州 */
  admin: string;
  /** 国家 */
  country: string;
  latitude: number;
  longitude: number;
};

/** 地点检索（Nominatim，区级更准，但有时连不上） */
const PLACE_URL = "https://nominatim.openstreetmap.org/search";
/** 地点检索备用（Open-Meteo 的地名接口，稳定但只到市） */
const PLACE_URL_ALT = "https://geocoding-api.open-meteo.com/v1/search";
/** 地点检索：阿里 DataV 的行政区划（国内免 key，全国省市区县 + 中心点） */
const AREA_URL = "https://geo.datav.aliyun.com/areas_v3/bound/all.json";
/** 天气接口（Open-Meteo） */
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
/** 检索超时：超了就用另一个源 */
const SEARCH_TIMEOUT = 3000;
/** 行政区划数据的加载超时（大文件，多给点时间） */
const AREA_TIMEOUT = 8000;

/** 带超时的 fetch */
async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** WMO 天气代码 → 中文说法 + 图标 */
export function translateWmo(code: number): { text: string; icon: string } {
  if (code === 0) return { text: "晴", icon: "wb_sunny" };
  if (code === 1) return { text: "大部晴朗", icon: "partly_cloudy_day" };
  if (code === 2) return { text: "多云", icon: "partly_cloudy_day" };
  if (code === 3) return { text: "阴", icon: "cloud" };
  if (code === 45 || code === 48) return { text: "有雾", icon: "foggy" };
  if (code >= 51 && code <= 57) return { text: "毛毛雨", icon: "rainy_light" };
  if (code >= 61 && code <= 67) return { text: "有雨", icon: "rainy" };
  if (code >= 71 && code <= 77) return { text: "有雪", icon: "ac_unit" };
  if (code >= 80 && code <= 82) return { text: "阵雨", icon: "rainy" };
  if (code === 85 || code === 86) return { text: "阵雪", icon: "ac_unit" };
  if (code >= 95) return { text: "雷阵雨", icon: "thunderstorm" };
  return { text: "未知", icon: "cloud" };
}

/** 摄氏度转华氏度 */
export function toFahrenheit(c: number): number {
  return Math.round((c * 9) / 5 + 32);
}

/** 拼一个能看的地名：名称 + 省/州 + 国家（重复的只留一次，国内不写「中国」） */
function placeName(name: string, admin: string, country: string): string {
  const parts: string[] = [];
  const push = (v: string) => {
    if (v && !parts.includes(v)) parts.push(v);
  };
  push(name);
  push(admin);
  if (country !== "中国") push(country);
  return parts.join(" · ");
}

/** 源一：Nominatim，能精确到区/县 */
async function searchNominatim(q: string): Promise<Place[]> {
  const params = new URLSearchParams({
    q,
    format: "jsonv2",
    addressdetails: "1",
    limit: "8",
    "accept-language": "zh",
  });
  const res = await fetchWithTimeout(`${PLACE_URL}?${params.toString()}`, SEARCH_TIMEOUT);
  if (!res.ok) throw new Error("地点服务暂时不可用");
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  return data.map((r: Record<string, unknown>) => {
    const addr = (r.address ?? {}) as Record<string, string>;
    const parts = String(r.display_name ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      name: parts[0] ?? addr.city ?? addr.district ?? "",
      full: parts.join(" · "),
      admin: addr.state ?? parts[1] ?? "",
      country: addr.country ?? parts[parts.length - 1] ?? "",
      latitude: Number(r.lat ?? 0),
      longitude: Number(r.lon ?? 0),
    };
  });
}

/** 源二：Open-Meteo 的地名接口，稳定，但一般只到市 */
async function searchOpenMeteo(q: string): Promise<Place[]> {
  const params = new URLSearchParams({
    name: q,
    count: "8",
    language: "zh",
    format: "json",
  });
  const res = await fetchWithTimeout(`${PLACE_URL_ALT}?${params.toString()}`, SEARCH_TIMEOUT);
  if (!res.ok) throw new Error("地名服务暂时不可用");
  const data = await res.json();
  const results = Array.isArray(data?.results) ? (data.results as Record<string, unknown>[]) : [];
  return results.map((r) => {
    const name = String(r.name ?? "");
    const admin = String(r.admin1 ?? "");
    const country = String(r.country ?? "");
    return {
      name,
      full: placeName(name, admin, country),
      admin,
      country,
      latitude: Number(r.latitude ?? 0),
      longitude: Number(r.longitude ?? 0),
    };
  });
}

/** 行政区划里的一条（DataV 的格式） */
type AreaNode = {
  adcode: number;
  name: string;
  level: "country" | "province" | "city" | "district" | string;
  parent: number | null;
  lng: number;
  lat: number;
};

/** 行政区划数据缓存：一次拉全，之后本地查 */
let areasCache: { list: AreaNode[]; byCode: Map<number, AreaNode> } | null = null;

/** 拉取全国行政区划（阿里 DataV，免 key） */
async function loadAreas(): Promise<{ list: AreaNode[]; byCode: Map<number, AreaNode> }> {
  if (areasCache) return areasCache;
  const res = await fetchWithTimeout(AREA_URL, AREA_TIMEOUT);
  if (!res.ok) throw new Error("行政区划数据暂时不可用");
  const data = await res.json();
  const list: AreaNode[] = Array.isArray(data) ? data : [];
  areasCache = { list, byCode: new Map(list.map((x) => [x.adcode, x])) };
  return areasCache;
}

/**
 * 源三：国内行政区划（阿里 DataV）。
 *
 * all.json 一次给全全国省市区县，带中心点经纬度和父子关系，
 * 所以「朝阳区 北京」这种写法能准确定位到北京的朝阳区
 * （全国有七个朝阳区，靠父链里的上级名字区分）。
 */
async function searchAreas(query: string): Promise<Place[]> {
  const { list, byCode } = await loadAreas();
  const tokens = query.split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];

  /* 名字里有查询词就算命中 */
  const hits = list.filter(
    (a) => a.level !== "country" && tokens.some((t) => a.name.includes(t) || t.includes(a.name)),
  );
  if (!hits.length) return [];

  /* 用父链（区 → 市 → 省）算匹配度：其它词要能在上级里找到 */
  const scored = hits.map((a) => {
    const chain: AreaNode[] = [];
    let p: AreaNode | undefined = a;
    while (p) {
      chain.push(p);
      p = p.parent ? byCode.get(p.parent) : undefined;
    }
    const chainText = chain.map((x) => x.name).join(" ");
    const score = tokens.filter((t) => chainText.includes(t)).length;
    return { a, chain, score };
  });

  /* 取匹配度最高的；同级里按名称长度短的优先（"北京" 优于 "北京市"） */
  const best = Math.max(...scored.map((x) => x.score));
  const levelRank = { district: 0, city: 1, province: 2 } as Record<string, number>;
  return scored
    .filter((x) => x.score === best)
    .sort((x, y) => {
      const l = (levelRank[x.a.level] ?? 3) - (levelRank[y.a.level] ?? 3);
      if (l !== 0) return l;
      return x.a.name.length - y.a.name.length;
    })
    .slice(0, 8)
    .map(({ a, chain }) => {
      /* 显示名：区 · 市 · 省（去掉国家） */
      const names = chain
        .filter((x) => x.level !== "country")
        .map((x) => x.name)
        .filter((v, i, arr) => arr.indexOf(v) === i);
      return {
        name: a.name,
        full: names.join(" · "),
        admin: chain[1]?.name ?? "",
        country: "中国",
        latitude: a.lat,
        longitude: a.lng,
      };
    });
}

/**
 * 搜地区：能精确到区/县。
 *
 * 三个源：
 *  - 阿里 DataV 行政区划（国内最快最准，只覆盖中国）
 *  - Nominatim（全球，区级更准，但有时连不上）
 *  - Open-Meteo 地名接口（全球，稳定但只到市）
 * 完整查询没结果时，再用第一个词搜一次。
 */
export async function searchPlaces(query: string): Promise<Place[]> {
  const q = query.trim();
  if (!q) return [];

  /* 国内源优先：命中就是它 */
  const domestic = await searchAreas(q).catch(() => [] as Place[]);
  if (domestic.length) return domestic;

  const [nominatim, fallback] = await Promise.all([
    searchNominatim(q).catch(() => [] as Place[]),
    searchOpenMeteo(q).catch(() => [] as Place[]),
  ]);
  if (nominatim.length) return nominatim;
  if (fallback.length) return fallback;

  /* 「朝阳区 北京」这种写法有时搜不到，退一步只搜第一个词 */
  const first = q.split(/\s+/)[0];
  if (first && first !== q) {
    const loose = await searchAreas(first).catch(() => [] as Place[]);
    if (loose.length) return loose;
    const other = await Promise.all([
      searchNominatim(first).catch(() => [] as Place[]),
      searchOpenMeteo(first).catch(() => [] as Place[]),
    ]);
    const hit = other.find((x) => x.length);
    if (hit?.length) return hit;
  }

  throw new Error("搜不到这个地区，换个写法试试（比如「朝阳区 北京」或「海淀」）");
}

/** 已知经纬度时取天气 */
export async function fetchWeatherAt(place: Place): Promise<WeatherBrief> {
  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m",
    daily: "temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: "1",
  });
  const res = await fetch(`${FORECAST_URL}?${params.toString()}`);
  if (!res.ok) throw new Error("天气服务暂时不可用");
  const data = await res.json();

  const current = data?.current ?? {};
  const daily = data?.daily ?? {};
  const wmo = translateWmo(Number(current.weather_code ?? -1));

  return {
    place: place.full || place.name,
    temp: Number(current.temperature_2m ?? 0),
    feels: Number(current.apparent_temperature ?? 0),
    text: wmo.text,
    icon: wmo.icon,
    high: Number(daily.temperature_2m_max?.[0] ?? 0),
    low: Number(daily.temperature_2m_min?.[0] ?? 0),
    wind: Number(current.wind_speed_10m ?? 0),
    time: String(current.time ?? ""),
  };
}

/** 只知道地名时：先搜地区，再取天气 */
export async function fetchWeather(city: string): Promise<WeatherBrief> {
  const places = await searchPlaces(city);
  if (!places.length) throw new Error(`找不到「${city}」`);
  return fetchWeatherAt(places[0]);
}
