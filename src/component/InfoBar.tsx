"use client";

/**
 * 信息提示条（infobar）。
 * ------------------------------------------------------------------
 * 一条带边框的提示消息，用来在设置项下面补充说明
 * —— 比如某个选项在当前平台不可用时解释原因。
 *
 * 边框颜色跟着语义走：error 用 error 色，其余用 outline 色。
 */

import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./Icon";
import { useMd3e } from "./theme";
import { scaleR } from "./tokens";

export type InfoBarVariant = "error" | "info";

export type InfoBarProps = {
  /** 提示文字 */
  children?: ReactNode;
  /** 语义：error 是错误提示（红框），info 是普通说明 */
  variant?: InfoBarVariant;
  /** 前置图标；不传按 variant 取默认的 */
  icon?: string;
  /** 高度；不传按内容自适应 */
  height?: number;
  style?: CSSProperties;
  className?: string;
};

/** 各语义下的默认图标 */
const DEFAULT_ICON: Record<InfoBarVariant, string> = {
  error: "error",
  info: "info",
};

export function InfoBar({ children, variant = "info", icon, height, style, className }: InfoBarProps) {
  const { palette } = useMd3e();
  const isError = variant === "error";
  /* 错误提示：红字 + 红框；普通说明：弱化文字 + 淡框 */
  const borderColor = isError ? palette.error : palette.outlineVariant;
  const textColor = isError ? palette.error : palette.onSurfaceVariant;
  const iconName = icon ?? DEFAULT_ICON[variant];

  return (
    <div
      className={className}
      role={isError ? "alert" : "status"}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "12px 16px",
        /* border-box：传进来的 width / height 就是最终尺寸，
           不然 content-box 下 padding 和 border 会额外撑大 */
        boxSizing: "border-box",
        ...(height ? { height } : null),
        border: `1px solid ${borderColor}`,
        borderRadius: scaleR(12),
        color: textColor,
        fontSize: 13,
        lineHeight: 1.5,
        background: "transparent",
        ...style,
      }}
    >
      {iconName && <Icon name={iconName} size={18} color={textColor} style={{ flexShrink: 0 }} />}
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}
