"use client";

/**
 * Material Symbols Outlined 图标。
 * 用连字方式渲染：<Icon name="add" /> → 一个显示 "add" 连字的 span。
 *
 * 字体与连字设置写成内联样式而不靠 class：
 * 这个组件也会被塞进官方 m3e 组件的 Shadow DOM 里（官方组件用
 * setHTML 注入图标），light DOM 的样式表进不去 shadow root，
 * 只有内联样式能一路带进去。用 class 的话图标会退化成普通文字。
 */

export type IconProps = {
  /** Material Symbols 的连字名，例如 "add"、"check"、"chevron_right" */
  name: string;
  size?: number;
  color?: string;
  /** 填充变体（选中态常用） */
  fill?: boolean;
  /** 字重 400..700 */
  weight?: number;
  className?: string;
  style?: React.CSSProperties;
};

/** Material Symbols 连字的基础样式（内联，随元素进 shadow root） */
const ICON_BASE: React.CSSProperties = {
  fontFamily: "'Material Symbols Outlined'",
  fontWeight: 400,
  fontStyle: "normal",
  lineHeight: 1,
  letterSpacing: "normal",
  textTransform: "none",
  display: "inline-block",
  /* 在字体加载前先保留字形盒子，而不是连字文本的宽度 */
  width: "1em",
  height: "1em",
  flexShrink: 0,
  overflow: "hidden",
  whiteSpace: "nowrap",
  wordWrap: "normal",
  direction: "ltr",
  WebkitFontFeatureSettings: "'liga'",
  WebkitFontSmoothing: "antialiased",
};

export function Icon({ name, size = 24, color, fill, weight, className, style }: IconProps) {
  return (
    <span
      className={className}
      /* 连字是一张图，不是单词：读屏软件不该把名字拼出来 */
      aria-hidden
      style={{
        ...ICON_BASE,
        fontSize: size,
        color,
        fontVariationSettings: `"FILL" ${fill ? 1 : 0}, "wght" ${weight ?? 400}, "GRAD" 0, "opsz" 24`,
        ...style,
      }}
    >
      {name}
    </span>
  );
}
