"use client";

/**
 * Chip：可选中 / 可点击的标签。
 * 底层是官方 m3e 库的 Chip（放在 Chips 容器里），对外 props 不变。
 */

import type { CSSProperties } from "react";
import { MtrlChip } from "./mtrl";

export type ChipProps = {
  label: string;
  /** 未选中时显示的图标；选中时自动换成对勾 */
  icon?: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  /** 高度 32..56dp */
  size?: number;
  /** 选中态（受控） */
  checked?: boolean;
  /** 非受控初始值 */
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  style?: CSSProperties;
  className?: string;
};

/** M3 输入／筛选 Chip */
export function Chip(props: ChipProps) {
  return <MtrlChip {...props} />;
}
