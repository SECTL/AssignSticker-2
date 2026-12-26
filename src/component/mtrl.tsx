"use client";

/**
 * 官方 m3e（material）库的 React 适配层。
 * ------------------------------------------------------------------
 * 项目原来的控件层是从 m3e-canvas 移植的手写实现。现在底层换成官方
 * `material` 包，但对外的 props 契约保持不变——页面代码一行都不用改，
 * 布局也不动。
 *
 * 几个关键适配点：
 *  - 尺寸：官方只有 xs/s/m/l/xl 五档，项目的 size 是任意 dp。
 *    官方用 `--mtrl-density` 连续调节高度（每单位 +4dp），这里用它
 *    把任意 dp 精确落到目标高度。
 *  - 图标：官方的 icon 属性收的是 HTML 字符串，用 iconHtml() 包成
 *    Material Symbols 连字；IconButton 没有 icon 属性，图标走 children。
 *  - 主题：官方组件读 --mtrl-sys-color-*，由 mtrl-theme.ts 桥接项目调色板。
 */

import { useMemo } from "react";
import {
  Button as MButton,
  IconButton as MIconButton,
  Fab as MFab,
  ExtendedFab as MExtendedFab,
  Checkbox as MCheckbox,
  Switch as MSwitch,
  Radio as MRadio,
  Radios as MRadios,
  Slider as MSlider,
  Divider as MDivider,
  TextField as MTextField,
  Select as MSelect,
  SelectOption as MSelectOption,
  Progress as MProgress,
  LoadingIndicator as MLoadingIndicator,
  Snackbar as MSnackbar,
  Chips as MChips,
  Chip as MChip,
  ButtonGroupItem as MButtonGroupItem,
} from "material/react";
import { iconHtml, MTRL_ICON_SIZE } from "./mtrl-theme";
/* 引入即生效：在任何 FAB 挂载前改写官方 FAB 样式，去掉投影 */
import "./mtrl-overrides";
import { BUTTON_SIZES, CHIP_SIZES } from "./tokens";

/* ---------- 尺寸换算 ---------- */

/** 官方五档的基准高度 */
const OFFICIAL_BASE: Record<string, number> = {
  xs: 32,
  s: 40,
  m: 56,
  l: 96,
  xl: 136,
};

/**
 * 把任意 dp 高度映射到「官方档位 + density 偏移」。
 *
 * 官方 CSS 里每档的高度是 `max(底, 底 + 4px * var(--mtrl-density))`，
 * density 每加 1 就长 4dp。先选不高于目标的最大档位，再用 density
 * 补齐差值，这样任何 dp 都能精确命中。
 */
export function sizeToOfficial(dp: number, tiers: readonly { key: string; h: number }[] = BUTTON_SIZES) {
  const target = Math.round(dp);
  /* 找最大的、不超过目标的档位 */
  let base = tiers[0];
  for (const t of tiers) {
    if (t.h <= target) base = t;
  }
  const key = base.key;
  const density = Math.max(0, Math.round((target - OFFICIAL_BASE[key]) / 4));
  return { size: key as "xs" | "s" | "m" | "l" | "xl", density };
}

/** 把 density 写进 style，供官方组件消费 */
export function densityStyle(density: number): Record<string, string> {
  return density > 0 ? { "--mtrl-density": String(density) } : {};
}

/**
 * FAB 的官方档位与按钮不同：small / default / medium / large，
 * 对应 40 / 56 / 80 / 96dp，图标分别是 24 / 24 / 28 / 36px。
 * 项目里 FAB 的 size 是直径（40..96），这里按直径落档。
 */
export function fabSizeToOfficial(diameter: number): "small" | "default" | "medium" | "large" {
  const d = Math.round(diameter);
  if (d <= 40) return "small";
  if (d <= 56) return "default";
  if (d <= 80) return "medium";
  return "large";
}

/**
 * Extended FAB 的官方档位：baseline / small / medium / large，
 * 对应 56 / 40 / 80 / 96dp 高。
 */
export function extendedFabSizeToOfficial(height: number): "baseline" | "small" | "medium" | "large" {
  const h = Math.round(height);
  if (h <= 40) return "small";
  if (h <= 56) return "baseline";
  if (h <= 80) return "medium";
  return "large";
}

/* ---------- 变体换算 ---------- */

/**
 * 官方 IconButton 的变体是 filled/tonal/outlined/standard，
 * 项目的 Variant 多一个 text，对应官方的 standard。
 */
export function iconButtonVariant(v: string): "filled" | "tonal" | "outlined" | "standard" {
  if (v === "text") return "standard";
  if (v === "filled" || v === "tonal" || v === "outlined") return v;
  return "standard";
}

/* ---------- Button ---------- */

export type MtrlButtonProps = {
  children?: React.ReactNode;
  label?: string;
  icon?: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  size?: number;
  width?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  selected?: boolean;
  selectedVariant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  fullWidth?: boolean;
  style?: React.CSSProperties;
  className?: string;
  "aria-label"?: string;
};

/** 官方 Button：图标走 icon 属性（HTML 字符串），文字走 children */
export function MtrlButton({
  children,
  label,
  icon,
  variant = "filled",
  size = 56,
  width,
  onClick,
  disabled,
  selected,
  selectedVariant,
  fullWidth,
  style,
  className,
  "aria-label": ariaLabel,
}: MtrlButtonProps) {
  const { size: sz, density } = useMemo(() => sizeToOfficial(size), [size]);
  const useVariant = selected && selectedVariant ? selectedVariant : variant;
  const text = label ?? (typeof children === "string" ? children : undefined);

  return (
    <MButton
      variant={useVariant}
      size={sz}
      disabled={disabled}
      selected={selected}
      icon={icon ? iconHtml(icon, useVariant === "filled", MTRL_ICON_SIZE.button[sz]) : undefined}
      onClick={onClick}
      aria-label={ariaLabel ?? (!text ? icon : undefined)}
      className={className}
      style={{
        ...densityStyle(density),
        ...(width ? { width } : null),
        ...(fullWidth ? { width: "100%" } : null),
        ...style,
      }}
    >
      {text}
    </MButton>
  );
}

/* ---------- Icon Button ---------- */

export type MtrlIconButtonProps = {
  icon: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  size?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  selected?: boolean;
  selectedVariant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  toggle?: boolean;
  title?: string;
  style?: React.CSSProperties;
  className?: string;
};

/**
 * 官方 IconButton：图标走 icon 属性（HTML 字符串，内联样式自带字体）。
 * 选中态用 selected + toggle。
 */
export function MtrlIconButton({
  icon,
  variant = "tonal",
  size = 56,
  onClick,
  disabled,
  selected,
  selectedVariant,
  toggle,
  title,
  style,
  className,
}: MtrlIconButtonProps) {
  const { size: sz, density } = useMemo(() => sizeToOfficial(size), [size]);
  const useVariant = toggle && selected ? (selectedVariant ?? "filled") : variant;

  return (
    <MIconButton
      variant={iconButtonVariant(useVariant)}
      size={sz}
      disabled={disabled}
      selected={toggle ? selected : undefined}
      icon={iconHtml(icon, useVariant === "filled", MTRL_ICON_SIZE.iconButton[sz])}
      onClick={onClick}
      aria-label={title ?? icon}
      title={title}
      className={className}
      style={{ ...densityStyle(density), ...style }}
    />
  );
}

/* ---------- FAB ---------- */

export type MtrlFabProps = {
  icon: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  size?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  title?: string;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 FAB：图标走 icon 属性（HTML 字符串，内联样式自带字体） */
export function MtrlFab({
  icon,
  variant = "tonal",
  size = 56,
  onClick,
  disabled,
  title,
  style,
  className,
}: MtrlFabProps) {
  const sz = fabSizeToOfficial(size);
  return (
    <MFab
      variant={iconButtonVariant(variant)}
      size={sz}
      disabled={disabled}
      icon={iconHtml(icon, variant === "filled", MTRL_ICON_SIZE.fab[sz])}
      onClick={onClick}
      aria-label={title ?? icon}
      title={title}
      className={className}
      style={style}
    />
  );
}

/* ---------- Extended FAB ---------- */

export type MtrlExtendedFabProps = {
  label: string;
  icon?: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  size?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 Extended FAB：文字走 children，图标走 icon 属性 */
export function MtrlExtendedFab({
  label,
  icon,
  variant = "tonal",
  size = 56,
  onClick,
  disabled,
  style,
  className,
}: MtrlExtendedFabProps) {
  const sz = extendedFabSizeToOfficial(size);
  return (
    <MExtendedFab
      variant={variant}
      size={sz}
      disabled={disabled}
      icon={icon ? iconHtml(icon, variant === "filled", MTRL_ICON_SIZE.extendedFab[sz]) : undefined}
      onClick={onClick}
      aria-label={label}
      className={className}
      style={style}
    >
      {label}
    </MExtendedFab>
  );
}

/* ---------- Chip ---------- */

export type MtrlChipProps = {
  label: string;
  icon?: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  size?: number;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  style?: React.CSSProperties;
  className?: string;
};

/**
 * 官方 Chip 是声明式组件，必须放在 <m-chips> 里才渲染。
 * 这里用 display:inline-flex + fit-content 把容器收到内容宽度，
 * 这样 Chip 依旧能像原来那样单独使用。
 */
export function MtrlChip({
  label,
  icon,
  variant = "outlined",
  size = 32,
  checked,
  defaultChecked,
  onChange,
  onClick,
  disabled,
  style,
  className,
}: MtrlChipProps) {
  const { density } = useMemo(() => sizeToOfficial(size, CHIP_SIZES), [size]);
  const on = checked ?? defaultChecked ?? false;
  const lead = on ? "check" : icon;

  return (
    <MChips
      className={className}
      style={{ display: "inline-flex", width: "fit-content", ...densityStyle(density), ...style }}
    >
      <MChip
        label={label}
        variant={variant === "outlined" || variant === "text" ? "filter" : "assist"}
        icon={lead ? iconHtml(lead, false, MTRL_ICON_SIZE.chip) : undefined}
        selected={on || undefined}
        disabled={disabled}
        onClick={(e) => {
          onChange?.(!on);
          onClick?.(e);
        }}
      />
    </MChips>
  );
}

/* ---------- 选择控件 ---------- */

export type MtrlSwitchProps = {
  label?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  width?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  "aria-label"?: string;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 Switch：受控/非受控语义与项目一致 */
export function MtrlSwitch({
  label,
  checked,
  defaultChecked,
  onChange,
  disabled,
  width,
  onClick,
  "aria-label": ariaLabel,
  style,
  className,
}: MtrlSwitchProps) {
  return (
    <MSwitch
      checked={checked}
      defaultChecked={defaultChecked}
      disabled={disabled}
      onChange={(e) => onChange?.(!!e.detail?.checked)}
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      className={className}
      style={{ ...(width ? { width } : null), ...style }}
    >
      {label}
    </MSwitch>
  );
}

export type MtrlCheckboxProps = {
  label?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  indeterminate?: boolean;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 Checkbox：indeterminate 走 aria-checked="mixed" */
export function MtrlCheckbox({
  label,
  checked,
  defaultChecked,
  onChange,
  disabled,
  indeterminate,
  style,
  className,
}: MtrlCheckboxProps) {
  return (
    <MCheckbox
      checked={indeterminate ? undefined : checked}
      defaultChecked={indeterminate ? undefined : defaultChecked}
      disabled={disabled}
      aria-checked={indeterminate ? "mixed" : undefined}
      onChange={(e: CustomEvent) => onChange?.(!!e.detail?.checked)}
      className={className}
      style={style}
    >
      {label}
    </MCheckbox>
  );
}

export type MtrlRadioProps = {
  label?: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  name?: string;
  value?: string;
  style?: React.CSSProperties;
  className?: string;
};

/**
 * 官方 Radio：必须放在 Radios 里，所以单独渲染时自带一个 Radios 容器。
 * 官方 Radio 没有 name 属性，组名由 Radios 的 value 承担；
 * 官方 Radio 的 onChange 走 React 的 ChangeEvent，选中态从 checked 读。
 */
export function MtrlRadio({ label, checked, onChange, disabled, name, value, style, className }: MtrlRadioProps) {
  return (
    <MRadios
      className={className}
      style={style}
      value={checked ? (value ?? name ?? label) : undefined}
      onChange={() => onChange?.(true)}
    >
      <MRadio
        value={value ?? name ?? label}
        disabled={disabled}
        onChange={() => onChange?.(true)}
      >
        {label}
      </MRadio>
    </MRadios>
  );
}

export type MtrlSliderProps = {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  onChange?: (v: number) => void;
  width?: number;
  disabled?: boolean;
  showStopIndicator?: boolean;
  style?: React.CSSProperties;
  className?: string;
};

/**
 * 官方 Slider：有两个事件——
 * `input` 在拖动过程中持续触发，`change` 到松手才触发。
 * 项目的滑块是实时回调（拖动时数值跟着变），所以必须监听 input；
 * 只听 change 的话，拖动过程中值一动不动。
 */
export function MtrlSlider({
  value,
  defaultValue,
  min = 0,
  max = 100,
  onChange,
  width,
  disabled,
  style,
  className,
}: MtrlSliderProps) {
  return (
    <MSlider
      value={value}
      defaultValue={defaultValue}
      min={min}
      max={max}
      disabled={disabled}
      onInput={(e) => onChange?.(Number(e.detail?.value))}
      onChange={(e) => onChange?.(Number(e.detail?.value))}
      className={className}
      style={{ ...(width ? { width } : null), ...style }}
    />
  );
}

/* ---------- 其它 ---------- */

export type MtrlDividerProps = {
  width?: number;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 Divider */
export function MtrlDivider({ width, style, className }: MtrlDividerProps) {
  return <MDivider className={className} style={{ ...(width ? { width } : null), ...style }} />;
}

export type MtrlTextFieldProps = {
  label?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  icon?: string;
  trailingIcon?: string;
  onTrailingClick?: () => void;
  supportingText?: string;
  error?: boolean;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  readOnly?: boolean;
  width?: number;
  style?: React.CSSProperties;
  className?: string;
};

/**
 * 官方 TextField：input 事件在每次按键时触发，change 到提交才触发。
 * 项目的输入框是实时回调（输入即回传），所以要监听 input；
 * 只听 change 的话，失焦前拿不到新值。
 */
export function MtrlTextField({
  label,
  value,
  defaultValue,
  onChange,
  placeholder,
  icon,
  trailingIcon,
  supportingText,
  error,
  variant = "outlined",
  readOnly,
  width,
  style,
  className,
}: MtrlTextFieldProps) {
  return (
    <MTextField
      label={label}
      value={value}
      defaultValue={defaultValue}
      placeholder={placeholder}
      supportingText={supportingText}
      leadingIcon={icon ? iconHtml(icon, false, MTRL_ICON_SIZE.textField) : undefined}
      trailingIcon={trailingIcon ? iconHtml(trailingIcon, false, MTRL_ICON_SIZE.textField) : undefined}
      readonly={readOnly || undefined}
      error={error || undefined}
      variant={variant === "filled" ? "filled" : "outlined"}
      onInput={(e) => onChange?.(String(e.detail?.value ?? ""))}
      onChange={(e) => onChange?.(String(e.detail?.value ?? ""))}
      aria-label={label}
      className={className}
      style={{ ...(width ? { width } : null), ...style }}
    />
  );
}

export type MtrlSelectOption = { label: string; value?: string };

export type MtrlSelectProps = {
  label?: string;
  options: MtrlSelectOption[];
  selected?: number;
  onSelect?: (index: number, option: MtrlSelectOption) => void;
  icon?: string;
  supportingText?: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  width?: number;
  height?: number;
  menuUp?: boolean;
  style?: React.CSSProperties;
  className?: string;
};

/**
 * 官方 Select：选项是子元素（SelectOption），选中值用 value。
 * 项目的 API 是「下标 + onSelect(index)」，这里做一次转换。
 * 官方 Select 没有前置图标属性，图标由内层 TextField 承担，这里忽略。
 */
export function MtrlSelect({
  label,
  options,
  selected,
  onSelect,
  supportingText,
  variant = "outlined",
  width,
  height,
  style,
  className,
}: MtrlSelectProps) {
  const current = selected === undefined ? undefined : options[selected]?.value ?? options[selected]?.label;

  return (
    <MSelect
      label={label}
      value={current}
      supportingText={supportingText}
      variant={variant === "filled" ? "filled" : "outlined"}
      onChange={(e) => {
        const v = String(e.detail?.value ?? "");
        const idx = options.findIndex((o) => (o.value ?? o.label) === v);
        if (idx >= 0) onSelect?.(idx, options[idx]);
      }}
      aria-label={label}
      className={className}
      style={{ ...(width ? { width } : null), ...(height ? { height } : null), ...style }}
    >
      {options.map((o, i) => (
        <MSelectOption key={i} value={o.value ?? o.label} label={o.label} />
      ))}
    </MSelect>
  );
}

export type MtrlProgressProps = {
  variant?: "linear" | "circular";
  value?: number;
  indeterminate?: boolean;
  shape?: "flat" | "wavy";
  thickness?: "thin" | "medium" | "thick";
  size?: number;
  color?: string;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 Progress：value 为 0..1 */
export function MtrlProgress({
  variant = "linear",
  value,
  indeterminate,
  shape,
  thickness,
  size,
  color,
  style,
  className,
}: MtrlProgressProps) {
  return (
    <MProgress
      variant={variant}
      value={value}
      indeterminate={indeterminate || undefined}
      shape={shape}
      thickness={thickness}
      size={size}
      style={{ ...(color ? { color } : null), ...style }}
      className={className}
    />
  );
}

export type MtrlLoadingIndicatorProps = {
  size?: number;
  color?: string;
  contained?: boolean;
  containerColor?: string;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 LoadingIndicator */
export function MtrlLoadingIndicator({
  size,
  color,
  contained,
  containerColor,
  style,
  className,
}: MtrlLoadingIndicatorProps) {
  return (
    <MLoadingIndicator
      /* size 是官方组件的属性：控制指示器本身的大小，
         只改外框宽高的话里面的图形还是默认那么小 */
      size={size}
      contained={contained}
      style={{
        ...(color ? { color } : null),
        ...(containerColor ? { "--mtrl-sys-color-primary-container": containerColor } : null),
        ...style,
      }}
      className={className}
    />
  );
}

export type MtrlSnackbarProps = {
  message: string;
  actionText?: string;
  onAction?: () => void;
  width?: number;
  style?: React.CSSProperties;
  className?: string;
};

/** 官方 Snackbar：正文走 message 属性，动作按钮走 action 属性 */
export function MtrlSnackbar({ message, actionText, onAction, width, style, className }: MtrlSnackbarProps) {
  return (
    <MSnackbar
      className={className}
      style={{ ...(width ? { width } : null), ...style }}
      message={message}
      action={actionText}
      onAction={onAction ? (() => onAction()) : undefined}
    />
  );
}

/** 官方 ButtonGroup 的单项：项目里的按钮组直接放按钮，这里做薄封装 */
export function MtrlButtonGroupItem(props: React.ComponentProps<typeof MButtonGroupItem>) {
  return <MButtonGroupItem {...props} />;
}
