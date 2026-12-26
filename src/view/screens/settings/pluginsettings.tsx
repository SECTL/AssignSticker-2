"use client";

/**
 * 插件
 * ------------------------------------------------------------------
 * 设置页「插件」分区的内容。
 *
 * 顶部是 primary 样式的标签行（md3.io 的 Tabs，variant="primary"）：
 *   已安装插件 —— 本机已经装上的
 *   插件市场   —— 可以安装的
 *
 * 列表沿用项目自己的 m3e 连通组（ConnectRunView + listItem），
 * 和左侧导航栏、其它设置分区是同一套形状语言。
 * 插件系统本身还没做，这里先用一份清单占位，安装状态记在内存里。
 */

import { useMemo, useState } from "react";
/* 标签行用 md3.io 的 Tabs：variant="primary" 是粗指示器那款 */
import { Tab, Tabs } from "material/react";
import { Button, ConnectRunView, useMd3e, type ConnectItem } from "../../../component";

/** 列表项高度 */
const ITEM_H = 72;
/** 内容区可用宽度（减去右侧滚动条余量） */
const CONTENT_W = 560;

/** 两个标签 */
const TABS = [
  { value: "installed", label: "已安装插件" },
  { value: "market", label: "插件市场" },
] as const;

/** 市场里的插件清单（占位数据） */
const MARKET = [
  { id: "weather", name: "天气", desc: "在作业板上方显示今天的天气", icon: "cloud" },
  { id: "pomodoro", name: "番茄钟", desc: "计时复习，专注时显示倒计时", icon: "timer" },
  { id: "dictionary", name: "英语助手", desc: "单词一键查询与朗读", icon: "translate" },
];

export type PluginSettingsProps = {
  /** 内容区宽度，由父级量出来 */
  width?: number;
};

export function PluginSettings({ width = CONTENT_W }: PluginSettingsProps) {
  const { palette } = useMd3e();
  /** 当前选中的标签 */
  const [tab, setTab] = useState<string>("installed");
  /** 已经装上的插件 id（插件系统还没接，先记在内存里） */
  const [installed, setInstalled] = useState<string[]>([]);

  const install = (id: string) => setInstalled((prev) => (prev.includes(id) ? prev : [...prev, id]));
  const uninstall = (id: string) => setInstalled((prev) => prev.filter((x) => x !== id));

  const items = useMemo<ConnectItem[]>(() => {
    /* 已安装：只留装上的，行尾是「卸载」 */
    if (tab === "installed") {
      return MARKET.filter((p) => installed.includes(p.id)).map<ConnectItem>((p) => ({
        id: p.id,
        kind: "listItem",
        label: p.name,
        supportingText: p.desc,
        icon: p.icon,
        iconFill: "none",
        icon2: "",
        fill: "surfaceContainerLow",
        main: ITEM_H,
        cross: width,
        trailing: (
          <Button variant="text" size={40} onClick={() => uninstall(p.id)}>
            卸载
          </Button>
        ),
      }));
    }

    /* 插件市场：行尾是「安装」，装过的置灰 */
    return MARKET.map<ConnectItem>((p) => {
      const done = installed.includes(p.id);
      return {
        id: p.id,
        kind: "listItem",
        label: p.name,
        supportingText: p.desc,
        icon: p.icon,
        iconFill: "none",
        icon2: "",
        fill: "surfaceContainerLow",
        main: ITEM_H,
        cross: width,
        trailing: (
          <Button
            variant="tonal"
            size={40}
            disabled={done}
            onClick={() => install(p.id)}
          >
            {done ? "已安装" : "安装"}
          </Button>
        ),
      };
    });
  }, [tab, installed, width]);

  return (
    <div className="plugin-settings" style={{ color: palette.onSurface }}>
      <Tabs
        className="plugin-tabs"
        variant="primary"
        /* 关掉可滚动：固定标签每个平分一半宽度 */
        scrollable={false}
        value={tab}
        onChange={(e) => setTab(e.detail.value ?? "installed")}
      >
        {TABS.map((t) => (
          <Tab key={t.value} label={t.label} value={t.value} />
        ))}
      </Tabs>

      {items.length > 0 ? (
        <ConnectRunView axis="y" items={items} />
      ) : (
        <p className="plugin-empty">还没有安装任何插件，去「插件市场」看看。</p>
      )}
    </div>
  );
}

export default PluginSettings;
