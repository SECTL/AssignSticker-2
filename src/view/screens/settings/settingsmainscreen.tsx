"use client";

/**
 * 设置主屏幕
 * ------------------------------------------------------------------
 * 从「更多」菜单的「设置」进入，以弹出层盖在作业板主界面上。
 * 左侧是分组导航栏：组标题行与列表项排在同一条连通组里，
 * 因此组与组之间的列表项同样是互相吸附的，整条导航是一个连贯的形状。
 * 左上角是 tonal 按钮（material icon 左箭头），点它回到作业板主界面。
 *
 * 用法：
 *   <SettingsMainScreen onBack={() => setSettingsOpen(false)} />
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, ConnectRunView, useMd3e, type ConnectItem } from "../../../component";
import { GeneralSettings } from "./generalsettings";
import { PrivacySettings } from "./privacysettings";
import { PluginSettings } from "./pluginsettings";
import { InfoSpaceSettings } from "./infospacesettings";
import { UpdateSettings } from "./updatesettings";
import "./settingsmainscreen.css";

/** 导航栏宽度 */
const NAV_W = 264;
/** 导航项的高度 */
const NAV_ITEM_H = 64;

type NavEntry = { id: string; label: string; icon: string };
type NavGroup = { title: string; items: NavEntry[] };

/** 设置页的分组与条目 */
const NAV_GROUPS: NavGroup[] = [
  {
    title: "通用",
    items: [
      { id: "general", label: "通用设置", icon: "tune" },
      { id: "privacy", label: "隐私", icon: "shield" },
      
    ],
  },
  {
    title: "自定义",
    items: [
      { id: "subanditem", label: "学科和作业模版", icon: "brush" },
      { id: "plugins", label: "插件", icon: "extension" },
      { id: "theme", label: "主题", icon: "palette" },
      { id: "appearance", label: "自定义外观", icon: "brush" },
      { id: "infospace", label: "信息显示空间", icon: "space_dashboard" },
      
    ],
  },
  {
    title: "存储",
    items: [
      { id: "cloud", label: "云同步服务", icon: "cloud_sync" },
      { id: "local", label: "本地存储", icon: "folder" },
      { id: "storage", label: "存储信息", icon: "storage" },
    ],
  },
  {
    title: "应用",
    items: [
      { id: "update", label: "更新", icon: "system_update_alt" },
      { id: "about", label: "关于本软件", icon: "info" },
    ],
  },
];

export type SettingsMainScreenProps = {
  /** 点左上角「返回」：回到作业板主界面 */
  onBack: () => void;
};

/**
 * 窄窗阈值：窗口宽度 ≤ 800 时只显示导航栏，
 * 点进某个设置页后整个窗口都让给它；宽窗才左右分栏。
 */
const NARROW_MAX = 800;

export function SettingsMainScreen({ onBack }: SettingsMainScreenProps) {
  const { palette } = useMd3e();
  const [section, setSection] = useState(NAV_GROUPS[0].items[0].id);
  /* 窄窗下是否正看着某个设置页（false = 停在导航栏） */
  const [narrowDetail, setNarrowDetail] = useState(false);

  /* 窗口宽度：窄窗切换布局 */
  const [windowW, setWindowW] = useState(() => (typeof window === "undefined" ? 1024 : window.innerWidth));
  useEffect(() => {
    const onResize = () => setWindowW(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const narrow = windowW <= NARROW_MAX;

  /* 从窄窗切回宽窗时收起详情，免得宽屏也只剩一个页面 */
  useEffect(() => {
    if (!narrow) setNarrowDetail(false);
  }, [narrow]);

  /* 内容区宽度：列表项要按它铺满，窗口一变就重算。
     用 callback ref 而不是 useRef + effect：窄窗下内容区会随详情页
     反复挂载/卸载，ref 版的 effect 不会跟着重新执行，宽度会一直是旧值。 */
  const [contentW, setContentW] = useState(0);
  const contentRef = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      /* clientWidth 含 padding，减去左右内边距才是真正能铺满的宽度。
         元素刚挂载、还没布局时 clientWidth 是 0，这时算出来的宽度是负的，
         得挡住，否则列表项会塌掉。 */
      const w = el.clientWidth - parseFloat(cs.paddingLeft || "0") - parseFloat(cs.paddingRight || "0");
      if (w > 0) setContentW(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* 导航栏宽度：宽窗固定 264，窄窗铺满整个窗口。同样用 callback ref */
  const [navW, setNavW] = useState(NAV_W);
  const navRef = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft || "0") - parseFloat(cs.paddingRight || "0");
      if (w > 0) setNavW(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* 每个分组一条连通组：组内的列表项互相吸附，
     组首上角、组尾下角都是全圆角，组与组之间断开 */
  const navGroups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        title: g.title,
        items: g.items.map<ConnectItem>((it) => ({
          id: it.id,
          kind: "listItem",
          label: it.label,
          icon: it.icon,
          icon2: "",
          iconFill: "none",
          main: NAV_ITEM_H,
          cross: navW,
          fill: it.id === section ? "secondaryContainer" : "surfaceContainerLow",
          onClick: () => {
            setSection(it.id);
            /* 窄窗：点进去就整个窗口显示这个设置页 */
            if (narrow) setNarrowDetail(true);
          },
        })),
      })),
    [section, narrow, navW],
  );

  const current = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === section);

  /* 窄窗下正看着设置页时，顶栏的返回键先回到导航栏 */
  const inDetail = narrow && narrowDetail;
  const showNav = !narrow || !narrowDetail;
  const showContent = !narrow || narrowDetail;

  return (
    <div
      className="settings-screen"
      data-narrow={narrow ? "true" : undefined}
      style={{ background: palette.surface, color: palette.onSurface }}
    >
      {/* 顶栏：左边返回按钮，右边空白当拖拽带 */}
      <div className="settings-bar">
        {inDetail ? (
          /* 窄窗详情页：返回键退回导航栏 */
          <Button variant="tonal" icon="arrow_back" onClick={() => setNarrowDetail(false)}>
            返回
          </Button>
        ) : (
          /* 宽窗 / 窄窗导航：返回键退出设置 */
          <Button variant="tonal" icon="arrow_back" onClick={onBack}>
            返回
          </Button>
        )}
        <div className="settings-title">{inDetail ? current?.label : "设置"}</div>
        <div className="settings-drag" data-tauri-drag-region />
      </div>

      <div className="settings-body">
        {/* 左侧导航栏：每组一个连通组，组内列表项互相吸附 */}
        {showNav && (
          <nav className="settings-nav" ref={navRef}>
            {navGroups.map((g) => (
              <div className="settings-nav-group" key={g.title}>
                <div className="settings-nav-header" style={{ color: palette.onSurfaceVariant }}>
                  {g.title}
                </div>
                <ConnectRunView axis="y" items={g.items} />
              </div>
            ))}
          </nav>
        )}

        {/* 右侧内容区 */}
        {showContent && (
          <section className="settings-content" ref={contentRef}>
            {!narrow && <div className="settings-content-title">{current?.label}</div>}
            {(() => {
              /* 各分区自己的内容；没写的分区先显示占位 */
              if (section === "general") return <GeneralSettings width={contentW || undefined} />;
              if (section === "privacy") return <PrivacySettings width={contentW || undefined} />;
              if (section === "plugins") return <PluginSettings width={contentW || undefined} />;
              if (section === "infospace") return <InfoSpaceSettings width={contentW || undefined} />;
              if (section === "update") return <UpdateSettings width={contentW || undefined} />;
              return <div className="settings-content-empty">该设置项待补充</div>;
            })()}
          </section>
        )}
      </div>
    </div>
  );
}

export default SettingsMainScreen;
