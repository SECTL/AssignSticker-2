"use client";

/**
 * 操作类控件：Button / IconButton / FAB / Extended FAB。
 *
 * 底层是官方 m3e（material）库的组件，度量档位与官方一致；
 * 对外的 props 契约保持不变，页面代码无需改动。
 */

import type { CSSProperties, ReactNode } from "react";
import { MtrlButton, MtrlExtendedFab, MtrlFab, MtrlIconButton } from "./mtrl";

export type ButtonProps = {
  children?: ReactNode;
  label?: string;
  /** Material Symbols 名称 */
  icon?: string;
  variant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  /** M3 命名尺寸或任意高度（32..136dp） */
  size?: number;
  /** 固定宽度；不设时按内容自适应 */
  width?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  /** 开关型按钮的选中态 */
  selected?: boolean;
  selectedVariant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  fullWidth?: boolean;
  style?: CSSProperties;
  className?: string;
  "aria-label"?: string;
};

/** M3E 按钮：五档尺寸，图标 + 文字，圆角始终是高度的半径 */
export function Button(props: ButtonProps) {
  return <MtrlButton {...props} />;
}

export type IconButtonProps = {
  icon: string;
  variant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  /** 直径，也就是按钮高度（32..136dp） */
  size?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  /** 选中态：图标填充 + 换 variant */
  selected?: boolean;
  selectedVariant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  /** 是否是可切换按钮 */
  toggle?: boolean;
  title?: string;
  style?: CSSProperties;
  className?: string;
};

/** M3 Icon Button：一个圆形，里面只有一个图标 */
export function IconButton(props: IconButtonProps) {
  return <MtrlIconButton {...props} />;
}

export type FabProps = {
  icon: string;
  variant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  /** 直径（40 / 56 / 96dp，或其间任意值） */
  size?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  title?: string;
  style?: CSSProperties;
  className?: string;
};

/** M3 FAB：圆形，图标随直径缩放 */
export function Fab(props: FabProps) {
  return <MtrlFab {...props} />;
}

export type ExtendedFabProps = {
  label: string;
  icon?: string;
  variant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  /** 高度 56..96dp */
  size?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  style?: CSSProperties;
  className?: string;
};

/** M3 Extended FAB：带文字的 FAB，内边距与字号随高度增长 */
export function ExtendedFab(props: ExtendedFabProps) {
  return <MtrlExtendedFab {...props} />;
}

/**
 * 一组按钮连成的紧邻按钮组。
 * 官方库提供了 ButtonGroup，但它的结构（ButtonGroupItem 包裹）会改变
 * 现有页面的 DOM 层级，这里保留原来的分组容器，只让内部按钮用官方实现。
 */
export function ButtonGroup({
  children,
  gap = 3,
  style,
}: {
  children: ReactNode;
  gap?: number;
  style?: CSSProperties;
}) {
  return (
    <div
      className="m3-size-ease"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap,
        ["--md3e-press-scale" as string]: 0.96,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
