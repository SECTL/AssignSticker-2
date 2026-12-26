"use client";

/**
 * 通用设置
 * ------------------------------------------------------------------
 * 设置页「通用」分区的内容。列表用项目自己的 m3e 连通组
 * （ConnectRunView + listItem），和左侧导航栏是同一套形状语言：
 * 组内列表项互相吸附，首尾全圆角，中间内凹。
 *
 * 行尾有两种形态：
 *  - 开关（switch）：整行可点，开关在右侧；
 *  - 箭头（chevron）：点进去是更细的设置页，尾部带一个箭头。
 */

import { useMemo, useState } from "react";
import { ConnectRunView, InfoBar, Switch, useMd3e, type ConnectItem } from "../../../component";
import { currentPlatform, type Platform } from "../../../component/platform";

/** 列表项高度 */
const ITEM_H = 72;
/** 内容区可用宽度（减去右侧滚动条余量） */
const CONTENT_W = 560;

/** 一个设置项 */
type SettingItem = {
  id: string;
  label: string;
  /** 副标题：说明这一项是做什么的 */
  desc?: string;
  /** 前置图标（Material Symbols 连字名） */
  icon?: string;
  /** 行尾是开关 */
  switch?: boolean;
  /** 行尾是箭头：点进去是更细的设置页 */
  chevron?: boolean;
  /** 只在某些平台可用；不传表示全平台可用 */
  platforms?: Platform[];
};

export type GeneralSettingsProps = {
  /** 内容区宽度，由父级量出来 */
  width?: number;
};

/** 通用分区的设置项清单 */
const ITEMS: SettingItem[] = [
  {
    id: "autostart",
    label: "开机自启",
    desc: "在计算机进入桌面后自动启动AssignSticker",
    icon: "power_settings_new",
    switch: true,
  },
  {
    id: "windowHide",
    label: "窗口隐藏",
    desc: "点我设置窗口隐藏规则",
    icon: "visibility_off",
    chevron: true,
    /* 窗口隐藏只在 Windows 上做得到，macOS / Linux 上置灰 */
    platforms: ["windows"],
  },
  
];

export function GeneralSettings({ width = CONTENT_W }: GeneralSettingsProps) {
  const { palette } = useMd3e();
  /* 开关项的状态：目前只有开机自启，功能还没接 */
  const [switches, setSwitches] = useState<Record<string, boolean>>({});
  const platform = currentPlatform();

  /* 每一行是一个 listItem；开关放 trailing，箭头项放一个 chevron */
  const items = useMemo<ConnectItem[]>(
    () =>
      ITEMS.map((it) => {
        /* 不在可用平台里就整项禁用 */
        const disabled = !!it.platforms && !it.platforms.includes(platform);

        const row: ConnectItem = {
          id: it.id,
          kind: "listItem",
          label: it.label,
          supportingText: it.desc,
          icon: it.icon,
          iconFill: "none",
          fill: "surfaceContainerLow",
          main: ITEM_H,
          cross: width,
          disabled,
        };

        if (it.switch) {
          const on = !!switches[it.id];
          const flip = () => setSwitches((s) => ({ ...s, [it.id]: !s[it.id] }));
          row.onClick = flip;
          row.icon2 = "";
          row.trailing = (
            <Switch
              checked={on}
              onChange={(v) => setSwitches((s) => ({ ...s, [it.id]: v }))}
              aria-label={it.label}
              disabled={disabled}
              /* 点开关时别把整行也触发一次 */
              onClick={(e) => e.stopPropagation()}
            />
          );
        } else if (it.chevron) {
          /* 箭头项：点进去是更细的设置页，尾部留个箭头提示 */
          row.icon2 = "chevron_right";
          row.onClick = () => {
            /* 规则页还没做，先留个位置 */
          };
        }

        return row;
      }),
    [width, switches, platform],
  );

  /* 平台不支持的项，在列表下面补一条红框提示说明原因 */
  const unsupported = ITEMS.filter(
    (it) => !!it.platforms && !it.platforms.includes(platform),
  );

  return (
    <div className="general-settings" style={{ color: palette.onSurface }}>
      <ConnectRunView axis="y" items={items} />
      {unsupported.map((it) => (
        <InfoBar
          key={it.id}
          variant="error"
          /* 跟列表项用同一个宽度，两条边正好对齐 */
          style={{ marginTop: 12, width }}
        >
          注意：{it.label}在此平台上不可用，开机自启在此平台上可能不稳定。
        </InfoBar>
      ))}
    </div>
  );
}

export default GeneralSettings;
