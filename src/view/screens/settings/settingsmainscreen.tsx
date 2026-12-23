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

import { useMemo, useState } from "react";
import { Button, ConnectRunView, useMd3e, type ConnectItem } from "../../../component";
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
      { id: "plugins", label: "插件", icon: "extension" },
      { id: "theme", label: "主题", icon: "palette" },
      { id: "appearance", label: "自定义外观", icon: "brush" },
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
      { id: "about", label: "关于本软件", icon: "info" },
    ],
  },
];

export type SettingsMainScreenProps = {
  /** 点左上角「返回」：回到作业板主界面 */
  onBack: () => void;
};

export function SettingsMainScreen({ onBack }: SettingsMainScreenProps) {
  const { palette } = useMd3e();
  const [section, setSection] = useState(NAV_GROUPS[0].items[0].id);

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
          cross: NAV_W,
          fill: it.id === section ? "secondaryContainer" : "surfaceContainerLow",
          onClick: () => setSection(it.id),
        })),
      })),
    [section],
  );

  const current = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === section);

  return (
    <div
      className="settings-screen"
      style={{ background: palette.surface, color: palette.onSurface }}
    >
      {/* 顶栏：左边返回按钮，右边空白当拖拽带 */}
      <div className="settings-bar">
        <Button variant="tonal" icon="arrow_back" onClick={onBack}>
          返回
        </Button>
        <div className="settings-title">设置</div>
        <div className="settings-drag" data-tauri-drag-region />
      </div>

      <div className="settings-body">
        {/* 左侧导航栏：每组一个连通组，组内列表项互相吸附 */}
        <nav className="settings-nav">
          {navGroups.map((g) => (
            <div className="settings-nav-group" key={g.title}>
              <div className="settings-nav-header" style={{ color: palette.onSurfaceVariant }}>
                {g.title}
              </div>
              <ConnectRunView axis="y" items={g.items} />
            </div>
          ))}
        </nav>

        {/* 右侧内容区 */}
        <section className="settings-content">
          <div className="settings-content-title">{current?.label}</div>
          <div className="settings-content-empty">该设置项待补充</div>
        </section>
      </div>
    </div>
  );
}

export default SettingsMainScreen;
