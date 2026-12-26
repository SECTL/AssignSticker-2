"use client";

/**
 * 隐私
 * ------------------------------------------------------------------
 * 设置页「隐私」分区的内容：
 *  - 上方是多行说明文字（来自 contents.txt，用 ?raw 读进来）
 *  - 下方是一条带开关的列表项：匿名使用情况分析（遥测）
 */

import { useMemo, useState } from "react";
import { ConnectRunView, Switch, useMd3e, type ConnectItem } from "../../../component";
import rawText from "./contents.txt?raw";

/** 列表项高度 */
const ITEM_H = 72;

/** 说明文字：按原文换行 */
const TEXT = rawText.trim();

export type PrivacySettingsProps = {
  /** 内容区宽度，由父级量出来 */
  width?: number;
};

export function PrivacySettings({ width }: PrivacySettingsProps) {
  const { palette } = useMd3e();
  /* 匿名使用情况分析的开关状态（功能还没接） */
  const [telemetry, setTelemetry] = useState(true);

  const items = useMemo<ConnectItem[]>(
    () => [
      {
        id: "telemetry",
        kind: "listItem",
        label: "匿名使用情况分析",
        supportingText: "启用/禁用遥测",
        icon: "analytics",
        iconFill: "none",
        icon2: "",
        fill: "surfaceContainerLow",
        main: ITEM_H,
        cross: width,
        onClick: () => setTelemetry((v) => !v),
        trailing: (
          <Switch
            checked={telemetry}
            onChange={setTelemetry}
            aria-label="匿名使用情况分析"
            /* 点开关时别把整行也触发一次 */
            onClick={(e) => e.stopPropagation()}
          />
        ),
      },
    ],
    [width, telemetry],
  );

  return (
    <div className="privacy-settings" style={{ color: palette.onSurface }}>
      {/* 说明文字：保留原文的换行 */}
      <p className="privacy-text">{TEXT}</p>

      <ConnectRunView axis="y" items={items} />
    </div>
  );
}

export default PrivacySettings;
