"use client";

/**
 * 进度类控件：LoadingIndicator / LinearProgress / CircularProgress。
 * 底层是官方 m3e 库的组件（含 M3E 的波浪形态与停止指示点）。
 */

import type { CSSProperties } from "react";
import { MtrlLoadingIndicator, MtrlProgress } from "./mtrl";

/* ---------- Loading Indicator（形状变形） ---------- */

export type LoadingIndicatorProps = {
  /** 直径 */
  size?: number;
  color: string;
  /** 是否带底色圆 */
  contained?: boolean;
  containerColor?: string;
  style?: CSSProperties;
  className?: string;
};

/** M3E loading 指示器：官方组件在形状之间弹性变形并旋转 */
export function LoadingIndicator({
  size = 48,
  color,
  contained,
  containerColor,
  style,
  className,
}: LoadingIndicatorProps) {
  return (
    <MtrlLoadingIndicator
      size={size}
      color={color}
      contained={contained}
      containerColor={containerColor}
      style={style}
      className={className}
    />
  );
}

/* ---------- Linear Progress（平直 / 波浪） ---------- */

export type LinearProgressProps = {
  width?: number;
  color: string;
  trackColor: string;
  /** 波浪轨道（M3E 的 style） */
  wavy?: boolean;
  /** 0..1；undefined 表示不确定进度 */
  value?: number;
  trackThickness?: number;
  style?: CSSProperties;
};

/** M3 线性进度条 */
export function LinearProgress({
  width = 320,
  color,
  trackColor,
  wavy,
  value,
  trackThickness = 4,
  style,
}: LinearProgressProps) {
  return (
    <MtrlProgress
      variant="linear"
      value={value}
      indeterminate={value === undefined}
      shape={wavy ? "wavy" : "flat"}
      thickness={thicknessKey(trackThickness)}
      style={{
        width,
        ...(color ? { color } : null),
        ...(trackColor ? { "--mtrl-sys-color-surface-container-highest": trackColor } : null),
        ...style,
      }}
    />
  );
}

/* ---------- Circular Progress（平直 / 波浪） ---------- */

export type CircularProgressProps = {
  size?: number;
  color: string;
  trackColor: string;
  wavy?: boolean;
  /** 0..1；undefined 表示不确定进度 */
  value?: number;
  trackThickness?: number;
  style?: CSSProperties;
};

/** M3 环形进度 */
export function CircularProgress({
  size = 48,
  color,
  trackColor,
  wavy,
  value,
  trackThickness = 4,
  style,
}: CircularProgressProps) {
  return (
    <MtrlProgress
      variant="circular"
      value={value}
      indeterminate={value === undefined}
      shape={wavy ? "wavy" : "flat"}
      thickness={thicknessKey(trackThickness)}
      size={size}
      style={{
        ...(color ? { color } : null),
        ...(trackColor ? { "--mtrl-sys-color-surface-container-highest": trackColor } : null),
        ...style,
      }}
    />
  );
}

/** 官方厚度档位：thin / medium / thick */
function thicknessKey(px: number): "thin" | "medium" | "thick" {
  if (px <= 3) return "thin";
  if (px <= 6) return "medium";
  return "thick";
}
