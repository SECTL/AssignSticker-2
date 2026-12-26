"use client";

/**
 * 信息显示空间
 * ------------------------------------------------------------------
 * 设置页「信息显示空间」分区的内容。
 *
 * 这片空间在主界面的右上角：最多同时显示 4 个信息，横向排成一行。
 * 软件预制了四张信息卡片：
 *   天气简报 / 一言 / 噪声检测 / 倒计时（某一日）
 *
 * 上半部分：
 *  - 四张卡片横向排开，可以左右拖着换顺序（顺序存在 data/config.json 里）；
 *  - 任何时候只有一张是高亮的，点一下就选中它。
 * 下半部分：
 *  - 当前高亮那张卡片自己的设置项（也就是它在右上角显示信息时的设置）。
 */

import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Button,
  ConnectRunView,
  DatePicker,
  Icon,
  Select,
  Switch,
  TextField,
  useMd3e,
  type ConnectItem,
  type SelectOption,
} from "../../../component";
import { SideSheet } from "material/react";
import {
  fetchWeather,
  fetchWeatherAt,
  searchPlaces,
  toFahrenheit,
  type Place,
  type WeatherBrief,
} from "../../../lib/weather";

/** 内容区可用宽度（减去右侧滚动条余量） */
const CONTENT_W = 560;

/** 预制的四张信息卡片 */
const CARDS = [
  { id: "weather", name: "天气简报", desc: "今天的天气与气温", icon: "cloud" },
  { id: "quote", name: "一言", desc: "每天一句句子", icon: "format_quote" },
  { id: "noise", name: "噪声检测", desc: "环境噪声提醒", icon: "graphic_eq" },
  { id: "countdown", name: "倒计时", desc: "距离某一日还有几天", icon: "event" },
];

/** 一条设置项：标签 + 说明 + 右边一个控件 */
type Setting = {
  id: string;
  label: string;
  desc: string;
  /** 前置图标（Material Symbols 连字名） */
  icon: string;
  kind: "text" | "select" | "switch" | "date" | "city";
  /** select 的选项 */
  options?: { label: string; value: string }[];
  /** 默认值 */
  value: string;
};

/** 每张卡片自己的设置项 */
const SETTINGS: Record<string, Setting[]> = {
  weather: [
    { id: "city", label: "城市", desc: "点一下搜索要显示天气的地区", icon: "location_on", kind: "city", value: "北京" },
    {
      id: "unit",
      label: "温度单位",
      desc: "用摄氏度还是华氏度",
      icon: "thermostat",
      kind: "select",
      options: [
        { label: "摄氏度", value: "c" },
        { label: "华氏度", value: "f" },
      ],
      value: "c",
    },
  ],
  quote: [
    {
      id: "source",
      label: "来源",
      desc: "每天一句从哪里来",
      icon: "auto_stories",
      kind: "select",
      options: [
        { label: "随机一言", value: "random" },
        { label: "古诗词", value: "poem" },
        { label: "每日名句", value: "daily" },
      ],
      value: "random",
    },
    { id: "author", label: "显示作者", desc: "在句子下面标出作者", kind: "switch", value: "off", icon: "person" },
  ],
  noise: [
    {
      id: "level",
      label: "提醒阈值",
      desc: "环境超过多少分贝才提醒",
      icon: "graphic_eq",
      kind: "select",
      options: [
        { label: "安静（40 dB）", value: "40" },
        { label: "正常（50 dB）", value: "50" },
        { label: "嘈杂（60 dB）", value: "60" },
      ],
      value: "50",
    },
    { id: "repeat", label: "持续提醒", desc: "一直吵就反复提醒", kind: "switch", value: "off", icon: "notifications_active" },
  ],
  countdown: [
    { id: "date", label: "目标日期", desc: "距离这一天还有几天", kind: "date", value: "2026-12-31", icon: "event" },
    { id: "title", label: "显示标题", desc: "卡片上显示什么字", kind: "text", value: "期末考试", icon: "label" },
  ],
};

/** config.json 里的配置 */
type AppConfig = {
  version: number;
  autoLaunch: boolean;
  palette: string;
  scale: number;
  /** 四张卡片的顺序 */
  infoOrder: string[];
  /** 当前高亮的卡片 id：同一时刻只有一张 */
  infoSelected: string;
  /** 每张卡片自己的设置：{ 卡片 id: { 设置项 id: 值 } } */
  infoOptions: Record<string, Record<string, string>>;
};

/** 拖动超过这个距离（px）才算换位置，避免误碰 */
const DRAG_THRESHOLD = 6;

/** 设置列表项高度 */
const ITEM_H = 72;

/** 日期 yyyy-mm-dd */
function fmtDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 把 yyyy-mm-dd 解析成 Date */
function parseDate(s: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return undefined;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export type InfoSpaceSettingsProps = {
  /** 内容区宽度，由父级量出来 */
  width?: number;
};

export function InfoSpaceSettings({ width = CONTENT_W }: InfoSpaceSettingsProps) {
  const { palette } = useMd3e();
  /** 卡片顺序（存卡片 id） */
  const [order, setOrder] = useState<string[]>(CARDS.map((c) => c.id));
  /** 每张卡片是否显示在主界面那片区域里 */
  const [on, setOn] = useState<Record<string, boolean>>({});
  /** 正在被拖的卡片 */
  const [dragging, setDragging] = useState<string | null>(null);
  /** 当前高亮的卡片：不管怎么换顺序，同一时刻只有一张是高亮的 */
  const [selected, setSelected] = useState<string>(CARDS[0].id);
  /** 每张卡片自己的设置值 */
  const [options, setOptions] = useState<Record<string, Record<string, string>>>({});
  /** 正在挑日期的那张卡片 */
  const [dateOpen, setDateOpen] = useState<string | null>(null);
  /** 日期选择器里正在挑的日期 */
  const [draftDate, setDraftDate] = useState<Date | undefined>(undefined);
  /** 天气简报：当前取到的天气 */
  const [weather, setWeather] = useState<{ brief?: WeatherBrief; error?: string; loading?: boolean }>({});
  /** 天气简报：手动刷新时自增 */
  const [weatherTick, setWeatherTick] = useState(0);
  /** 城市搜索对话框 */
  const [cityDialog, setCityDialog] = useState(false);
  /** 搜索框里的字 */
  const [query, setQuery] = useState("");
  /** 搜出来的地区 */
  const [places, setPlaces] = useState<Place[]>([]);
  /** 搜索中的状态 */
  const [searching, setSearching] = useState(false);
  /** 搜索失败的原因（要显示给用户，别只丢控制台） */
  const [searchError, setSearchError] = useState<string | null>(null);

  /** 拖动过程中的临时状态：起点、是否已经越过阈值、正在拖的卡片 */
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  /** 读回来的配置，写回时要把别的字段原样带上 */
  const config = useRef<AppConfig | null>(null);

  /* 读配置：拿回上次的卡片顺序、高亮项与设置值 */
  useEffect(() => {
    let alive = true;
    invoke<AppConfig>("config_load")
      .then((cfg) => {
        if (!alive) return;
        config.current = cfg;
        const saved = cfg.infoOrder ?? [];
        /* 只认还存在的卡片，少了的补到后面 */
        const valid = saved.filter((id) => CARDS.some((c) => c.id === id));
        const rest = CARDS.map((c) => c.id).filter((id) => !valid.includes(id));
        setOrder([...valid, ...rest]);
        /* 高亮的那张：配置里没有就落到第一张，保证任何时候都有且只有一张高亮 */
        const sel = cfg.infoSelected;
        setSelected(CARDS.some((c) => c.id === sel) ? sel : (valid[0] ?? rest[0] ?? CARDS[0].id));
        setOptions(cfg.infoOptions ?? {});
      })
      .catch(() => {
        /* 没有 Tauri 环境（比如在浏览器里看）就用默认顺序 */
      });
    return () => {
      alive = false;
    };
  }, []);

  /** 把配置写回 config.json（别的字段原样带上，别把别人覆盖了） */
  function saveConfig(patch: Partial<AppConfig>) {
    const merged: AppConfig = {
      version: config.current?.version ?? 1,
      autoLaunch: config.current?.autoLaunch ?? false,
      palette: config.current?.palette ?? "purple",
      scale: config.current?.scale ?? 100,
      infoOrder: config.current?.infoOrder ?? [],
      infoSelected: config.current?.infoSelected ?? "",
      infoOptions: config.current?.infoOptions ?? {},
      ...patch,
    };
    config.current = merged;
    invoke("config_save", { config: merged }).catch((e) => console.error("保存配置失败", e));
  }

  /** 把新顺序写回 config.json */
  function saveOrder(next: string[]) {
    saveConfig({ infoOrder: next });
  }

  /** 选中某张卡片：同一时刻只有一张是高亮的 */
  function select(id: string) {
    setSelected(id);
    saveConfig({ infoSelected: id });
  }

  /** 改某张卡片的一个设置值 */
  function setOption(cardId: string, key: string, value: string) {
    setOptions((prev) => {
      const next = { ...prev, [cardId]: { ...(prev[cardId] ?? {}), [key]: value } };
      saveConfig({ infoOptions: next });
      return next;
    });
  }

  /** 按下卡片：准备拖动 */
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>, id: string) {
    /* 点开关不算拖动 */
    if ((e.target as HTMLElement).closest("m-switch")) return;
    drag.current = { id, x: e.clientX, y: e.clientY, moved: false };
    setDragging(id);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  }

  /** 拖动中：指针压到哪张卡片上，就换到那个位置 */
  function onPointerMove(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) {
      /* 还没越过阈值，先不动 */
      if (Math.abs(e.clientX - d.x) < DRAG_THRESHOLD && Math.abs(e.clientY - d.y) < DRAG_THRESHOLD) return;
      d.moved = true;
    }
    /* 被拖的卡片 pointer-events: none，点不到它，命中的一定是旁边的卡片 */
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const card = hit ? (hit as HTMLElement).closest<HTMLElement>(".info-card") : null;
    const overId = card?.dataset.id;
    if (!overId || overId === d.id) return;
    setOrder((prev) => {
      const from = prev.indexOf(d.id);
      const to = prev.indexOf(overId);
      if (from < 0 || to < 0 || from === to) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  /** 松手：没挪动就是点击（选中这张），挪动了就是换顺序 */
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    setDragging(null);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    if (!d) return;
    if (d.moved) saveOrder(order);
    else select(d.id);
  }

  const cards = order
    .map((id) => CARDS.find((c) => c.id === id))
    .filter(Boolean) as (typeof CARDS)[number][];

  /** 当前高亮那张卡片的设置项 */
  const current = CARDS.find((c) => c.id === selected);
  const settings = SETTINGS[selected] ?? [];
  const values = options[selected] ?? {};
  const valueOf = (s: Setting) => values[s.id] ?? s.value;

  /* 天气简报：城市填好后自动去取（停 500ms 再请求，别每敲一个字都发一次） */
  const weatherCity = selected === "weather" ? valueOf(SETTINGS.weather[0]) : "";
  /* 选地区时存下了经纬度：有就直接用，精确到区 */
  const weatherLat = options.weather?.lat;
  const weatherLon = options.weather?.lon;
  /* 温度单位：c 摄氏度 / f 华氏度 */
  const weatherUnit = options.weather?.unit ?? SETTINGS.weather[1].value;
  const inF = weatherUnit === "f";
  useEffect(() => {
    if (!weatherCity.trim()) return;
    let alive = true;
    setWeather((w) => ({ ...w, loading: true, error: undefined }));
    const timer = window.setTimeout(() => {
      const req =
        weatherLat && weatherLon
          ? fetchWeatherAt({
              name: weatherCity,
              full: weatherCity,
              admin: "",
              country: "",
              latitude: Number(weatherLat),
              longitude: Number(weatherLon),
            })
          : fetchWeather(weatherCity);
      req.then((brief) => {
        if (alive) setWeather({ brief });
      })
        .catch((e) => {
          if (alive) setWeather({ error: e instanceof Error ? e.message : "取不到天气" });
        });
    }, 500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [weatherCity, weatherLat, weatherLon, weatherTick]);

  /* 搜索地区：输入停 400ms 再去搜 */
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setPlaces([]);
      return;
    }
    let alive = true;
    setSearching(true);
    setSearchError(null);
    const timer = window.setTimeout(() => {
      searchPlaces(q)
        .then((list) => {
          if (alive) {
            setPlaces(list);
            setSearching(false);
          }
        })
        .catch((e) => {
          if (alive) {
            setPlaces([]);
            setSearching(false);
            setSearchError(e instanceof Error ? e.message : "搜索失败");
            console.error("搜索地区失败", e);
          }
        });
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  /** 一个设置项右边的控件 */
  function renderControl(s: Setting) {
    const v = valueOf(s);
    if (s.kind === "text") {
      return (
        <TextField
          variant="outlined"
          width={220}
          value={v}
          onChange={(nv) => setOption(selected, s.id, nv)}
        />
      );
    }
    if (s.kind === "select") {
      const opts = s.options ?? [];
      const idx = Math.max(0, opts.findIndex((o) => o.value === v));
      return (
        <Select
          variant="outlined"
          width={220}
          options={opts as SelectOption[]}
          selected={idx}
          onSelect={(i) => setOption(selected, s.id, opts[i].value)}
        />
      );
    }
    if (s.kind === "switch") {
      return (
        <Switch
          checked={v === "on"}
          onChange={(nv) => setOption(selected, s.id, nv ? "on" : "off")}
          aria-label={s.label}
        />
      );
    }
    if (s.kind === "city") {
      return (
        <div className="info-city">
          <div className="info-city-value">{v}</div>
          <Icon name="chevron_right" size={20} />
        </div>
      );
    }
    /* 日期：行尾显示选好的日期，点「更改」在列表下面展开日历 */
    const d = parseDate(v);
    return (
      <div className="info-date">
        <div className="info-date-value">{d ? fmtDate(d) : "未设置"}</div>
        <Button
          variant="tonal"
          size={40}
          onClick={() => {
            setDraftDate(d);
            setDateOpen(selected);
          }}
        >
          更改
        </Button>
      </div>
    );
  }

  /* 当前高亮那张卡片的设置项：和别的设置分区一样用连通组列表 */
  const settingItems = settings.map<ConnectItem>((s) => ({
    id: s.id,
    kind: "listItem",
    label: s.label,
    supportingText: s.desc,
    icon: s.icon,
    iconFill: "none",
    icon2: "",
    fill: "surfaceContainerLow",
    main: ITEM_H,
    cross: width,
    trailing: renderControl(s),
    /* 城市那一项点了就弹搜索框 */
    onClick: s.kind === "city" ? () => setCityDialog(true) : undefined,
  }));

  /* 搜索结果：点一下就选中 */
  const placeItems = places.map<ConnectItem>((p) => ({
    id: `${p.name}-${p.latitude}-${p.longitude}`,
    kind: "listItem",
    label: p.name,
    supportingText: [p.admin, p.country]
      .filter(Boolean)
      .filter((v) => v !== p.name)
      .join(" · "),
    icon: "location_on",
    iconFill: "none",
    icon2: "",
    fill: "surfaceContainerLow",
    main: ITEM_H,
    cross: 328,
    onClick: () => {
      setOption("weather", "city", p.full);
      /* 经纬度一起存下来，天气直接按坐标取，不用再按名字猜一次 */
      setOption("weather", "lat", String(p.latitude));
      setOption("weather", "lon", String(p.longitude));
      setQuery("");
      setPlaces([]);
      setCityDialog(false);
    },
  }));

  return (
    <div className="info-space-settings" style={{ color: palette.onSurface, width }}>
      <p className="info-space-hint">
        主界面右上角的这片区域，最多同时显示 4 个信息，横向排成一行。下面是软件预制的四张卡片，
        按住可以左右拖着换顺序，点一下则选中它。
      </p>

      <div className="info-cards">
        {cards.map((c) => (
          <div
            className="info-card"
            key={c.id}
            data-id={c.id}
            data-selected={selected === c.id ? "true" : undefined}
            data-dragging={dragging === c.id ? "true" : undefined}
            onPointerDown={(e) => onPointerDown(e, c.id)}
          >
            <div
              className="info-card-icon"
              style={{
                background: selected === c.id ? palette.primary : palette.primaryContainer,
                color: selected === c.id ? palette.onPrimary : palette.onPrimaryContainer,
              }}
            >
              <Icon name={c.icon} size={22} />
            </div>
            <div className="info-card-name">{c.name}</div>
            <div className="info-card-desc">{c.desc}</div>
            <div className="info-card-switch">
              <Switch
                checked={!!on[c.id]}
                onChange={(v) => setOn((s) => ({ ...s, [c.id]: v }))}
                aria-label={c.name}
              />
            </div>
          </div>
        ))}
      </div>

      {/* 下半部分：当前高亮那张卡片自己的设置 */}
      {current && (
        <section className="info-settings">
          <div className="info-settings-title">
            <Icon name={current.icon} size={18} />
            {current.name} · 设置
          </div>
          <ConnectRunView axis="y" items={settingItems} />

          {/* 目标日期：展开的日历放在列表下面 */}
          {dateOpen === selected && (
            <div className="info-date-picker">
              <DatePicker
                layout="docked"
                width={328}
                value={draftDate}
                onChange={setDraftDate}
                onCancel={() => setDateOpen(null)}
                onConfirm={(nd) => {
                  const s = settings.find((x) => x.kind === "date");
                  if (s) setOption(selected, s.id, fmtDate(nd));
                  setDateOpen(null);
                }}
              />
            </div>
          )}

          {/* 天气简报：现取一份看看 */}
          {selected === "weather" && (
            <div className="weather-preview">
              {weather.loading && <div className="weather-preview-text">正在取天气…</div>}
              {weather.error && <div className="weather-preview-error">取不到天气：{weather.error}</div>}
              {weather.brief && (
                <>
                  <div className="weather-preview-main">
                    <Icon name={weather.brief.icon} size={36} />
                    <div className="weather-preview-temp">
                      {inF ? toFahrenheit(weather.brief.temp) : Math.round(weather.brief.temp)}°
                    </div>
                    <div className="weather-preview-text">{weather.brief.text}</div>
                  </div>
                  <div className="weather-preview-sub">
                    {weather.brief.place} · 体感{" "}
                    {inF ? toFahrenheit(weather.brief.feels) : Math.round(weather.brief.feels)}°
                    · 最高 {inF ? toFahrenheit(weather.brief.high) : Math.round(weather.brief.high)}° 最低{" "}
                    {inF ? toFahrenheit(weather.brief.low) : Math.round(weather.brief.low)}° · 风{" "}
                    {weather.brief.wind} km/h
                  </div>
                  <div className="weather-preview-foot">
                    <span className="weather-preview-time">{weather.brief.time.replace("T", " ")}</span>
                    <Button variant="text" size={40} onClick={() => setWeatherTick((t) => t + 1)}>
                      刷新
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* 当前地区：从右边伸出来的抽屉，点「城市」那一项打开 */}
      <SideSheet
        open={cityDialog}
        position="end"
        variant="modal"
        width={360}
        headline="设置当前地区"
        onClose={() => setCityDialog(false)}
      >
        <div className="city-search">
          <TextField
            variant="outlined"
            width={328}
            value={query}
            placeholder="搜索城市或地区"
            icon="search"
            onChange={setQuery}
          />
        </div>
        {searching && <div className="city-search-tip">正在搜索…</div>}
        {searchError && <div className="city-search-error">{searchError}</div>}
        {!searching && !searchError && query.trim() && places.length === 0 && (
          <div className="city-search-tip">没找到「{query.trim()}」</div>
        )}
        {placeItems.length > 0 && <ConnectRunView axis="y" items={placeItems} />}
        {!searching && !query.trim() && (
          <div className="city-search-tip">
            搜索城市或区县，比如「朝阳区 北京」「西湖区 杭州」。
          </div>
        )}
      </SideSheet>
    </div>
  );
}

export default InfoSpaceSettings;
