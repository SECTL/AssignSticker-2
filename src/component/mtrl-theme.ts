/**
 * 官方 m3e（material）库的主题桥接。
 * ------------------------------------------------------------------
 * 官方库用 `--mtrl-sys-color-*` 自定义属性驱动配色，而本项目的调色板
 * 是一组自己的 hex 值（palette）。这里把两者对上：
 * 把 palette 的每个角色翻译成官方 CSS 变量，写进 Provider 根节点，
 * 官方组件就能直接继承项目配色，无需改动官方库本身。
 *
 * 官方变量的完整清单见 node_modules/material/dist/elements/css/*.css，
 * 凡是组件用到的角色都在下面列全；缺的角色按 M3 规范推导。
 */

import type { CSSProperties } from "react";
import { onColorFor } from "./color";
import type { Palette } from "./tokens";

/**
 * 官方库用的 CSS 变量前缀。material 的 core/config.js 里 PREFIX = "mtrl"，
 * 主题变量也随之带这个前缀（--mtrl-sys-color-*）。
 */
export const MTRL_PREFIX = "mtrl";

/**
 * 把项目 palette 翻译成官方库的 CSS 变量。
 *
 * 项目 palette 缺少一部分官方角色（tertiary / surfaceDim / surfaceBright 等），
 * 这里按 M3 规范从已有的角色推导，保证官方组件不会出现透明或缺色。
 */
export function paletteToMtrlVars(p: Palette): Record<string, string> {
  /* 项目没有的次级角色：从 primary 推一套协调的 tertiary */
  const tertiary = p.tertiaryContainer;
  const onTertiary = p.onTertiaryContainer;

  return {
    /* 主色 */
    "--mtrl-sys-color-primary": p.primary,
    "--mtrl-sys-color-on-primary": p.onPrimary,
    "--mtrl-sys-color-primary-container": p.primaryContainer,
    "--mtrl-sys-color-on-primary-container": p.onPrimaryContainer,
    "--mtrl-sys-color-inverse-primary": p.inversePrimary,

    /* 次色：项目 palette 的 secondary 可能为空（由 seed 推导） */
    "--mtrl-sys-color-secondary": p.secondary ?? p.primary,
    "--mtrl-sys-color-on-secondary": p.onPrimary,
    "--mtrl-sys-color-secondary-container": p.secondaryContainer,
    "--mtrl-sys-color-on-secondary-container": p.onSecondaryContainer,

    /* 第三色 */
    "--mtrl-sys-color-tertiary": p.primary,
    "--mtrl-sys-color-on-tertiary": p.onPrimary,
    "--mtrl-sys-color-tertiary-container": tertiary,
    "--mtrl-sys-color-on-tertiary-container": onTertiary,

    /* 表面 */
    "--mtrl-sys-color-surface": p.surface,
    "--mtrl-sys-color-surface-dim": p.surfaceContainer,
    "--mtrl-sys-color-surface-bright": p.surfaceContainerLow,
    "--mtrl-sys-color-surface-container-lowest": p.surface,
    "--mtrl-sys-color-surface-container-low": p.surfaceContainerLow,
    "--mtrl-sys-color-surface-container": p.surfaceContainer,
    "--mtrl-sys-color-surface-container-high": p.surfaceContainerHigh,
    "--mtrl-sys-color-surface-container-highest": p.surfaceContainerHighest,
    "--mtrl-sys-color-surface-variant": p.surfaceContainerHighest,
    "--mtrl-sys-color-on-surface": p.onSurface,
    "--mtrl-sys-color-on-surface-variant": p.onSurfaceVariant,

    /* 描边 */
    "--mtrl-sys-color-outline": p.outline,
    "--mtrl-sys-color-outline-variant": p.outlineVariant,

    /* 反色 */
    "--mtrl-sys-color-inverse-surface": p.inverseSurface,
    "--mtrl-sys-color-inverse-on-surface": p.inverseOnSurface,

    /* 错误色 */
    "--mtrl-sys-color-error": p.error,
    "--mtrl-sys-color-on-error": p.onError,
    "--mtrl-sys-color-error-container": p.errorContainer,
    "--mtrl-sys-color-on-error-container": p.onErrorContainer,

    /* 信息 / 成功 / 警告：官方组件的辅助状态色 */
    "--mtrl-sys-color-info": p.primary,
    "--mtrl-sys-color-on-info": p.onPrimary,
    "--mtrl-sys-color-success": p.primary,
    "--mtrl-sys-color-on-success": p.onPrimary,
    "--mtrl-sys-color-warning": p.error,
    "--mtrl-sys-color-on-warning": p.onError,

    /* 遮罩与阴影 */
    "--mtrl-sys-color-scrim": "#000000",
    "--mtrl-sys-color-shadow": "#000000",

    /* 形状刻度：官方组件的圆角默认值来自这里 */
    "--mtrl-sys-shape-corner-none": "0px",
    "--mtrl-sys-shape-corner-extra-small": "4px",
    "--mtrl-sys-shape-corner-small": "8px",
    "--mtrl-sys-shape-corner-medium": "12px",
    "--mtrl-sys-shape-corner-large": "16px",
    "--mtrl-sys-shape-corner-extra-large": "28px",
    "--mtrl-sys-shape-corner-full": "9999px",
  };
}

/**
 * 官方组件里的图标是 HTML 字符串（官方库内部走 setHTML）。
 *
 * 关键点：官方组件用 Shadow DOM 渲染，注入到 shadow root 里的 HTML
 * 匹配不到 light DOM 的 `.msr` class——样式进不去 shadow root，
 * 字形就退化成普通文字（"add" 会直接显示成 add 四个字）。
 * 所以这里把字体与连字设置写成**内联样式**，随 HTML 一起进入
 * shadow root，不依赖任何外部 CSS 规则。
 *
 * 尺寸：Material Symbols 是字体字形，字形大小由 font-size 决定，
 * 不会像 svg 那样自动撑满容器。所以必须显式给 font-size，
 * 否则图标会按继承来的字号（按钮里只有 14~16px）渲染，
 * 看起来又小又偏上。px 由调用方按官方各档的图标容器尺寸传入。
 */
export function iconHtml(name: string, fill = false, size?: number): string {
  const variation = fill
    ? "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24"
    : "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24";
  /* 给了尺寸就用固定字号，字形正好撑满容器；没给则退回 1em */
  const sizing = size
    ? `width:${size}px;height:${size}px;font-size:${size}px;line-height:${size}px;`
    : `width:1em;height:1em;font-size:1em;line-height:1;`;
  return (
    `<span style="font-family:'Material Symbols Outlined';font-weight:normal;font-style:normal;` +
    `letter-spacing:normal;text-transform:none;display:inline-flex;align-items:center;justify-content:center;` +
    `${sizing}` +
    `flex-shrink:0;overflow:hidden;white-space:nowrap;word-wrap:normal;` +
    `direction:ltr;-webkit-font-feature-settings:'liga';-webkit-font-smoothing:antialiased;` +
    `font-variation-settings:${variation};">${name}</span>`
  );
}

/**
 * 官方各组件的图标容器尺寸（px）。
 * 图标必须按这个尺寸渲染，否则和官方规格对不上。
 */
export const MTRL_ICON_SIZE = {
  /** Button: xs/s 20, m 24, l 32, xl 40 */
  button: { xs: 20, s: 20, m: 24, l: 32, xl: 40 } as Record<string, number>,
  /** IconButton: xs 20, s 24, m 24, l 32, xl 40 */
  iconButton: { xs: 20, s: 24, m: 24, l: 32, xl: 40 } as Record<string, number>,
  /** Fab: small/default 24, medium 28, large 36 */
  fab: { small: 24, default: 24, medium: 28, large: 36 } as Record<string, number>,
  /** ExtendedFab */
  extendedFab: { small: 24, baseline: 24, medium: 28, large: 36 } as Record<string, number>,
  /** Chip */
  chip: 18,
  /** TextField 的前后置图标 */
  textField: 24,
  /** FabMenu 条目图标 */
  fabMenu: 24,
} as const;

/**
 * 官方组件的字体族。官方默认是 Google Sans，这里沿用项目的 MiSans，
 * 保持页面字体不因换库而改变。
 */
export function mtrlFontVars(fontFamily?: string): Record<string, string> {
  const family = fontFamily ?? '"MiSans", system-ui, -apple-system, "Segoe UI", sans-serif';
  return {
    "--mtrl-ref-typeface-plain": family,
    "--mtrl-ref-typeface-brand": family,
  };
}

/** 把官方主题变量合成为可直接铺到 style 上的对象 */
export function mtrlThemeStyle(p: Palette, fontFamily?: string): CSSProperties {
  return {
    ...(paletteToMtrlVars(p) as Record<string, string>),
    ...(mtrlFontVars(fontFamily) as Record<string, string>),
  } as CSSProperties;
}

/** 供外部按需取某个 token 的前景色（官方组件的 on-* 角色） */
export function mtrlOnColor(hex: string): string {
  return onColorFor(hex);
}
