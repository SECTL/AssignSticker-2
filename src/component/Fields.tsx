"use client";

/**
 * 字段类控件：TextField / Select（下拉）。
 * 底层是官方 m3e 库的组件，对外 props 契约保持不变。
 */

import type { CSSProperties } from "react";
import { MtrlSelect, MtrlTextField } from "./mtrl";

export type TextFieldProps = {
  label?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  /** 前置图标 */
  icon?: string;
  /** 尾部图标（如清空） */
  trailingIcon?: string;
  onTrailingClick?: () => void;
  supportingText?: string;
  /** 出错时 label 与下划线变红 */
  error?: boolean;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  /** 只读展示（不接收输入） */
  readOnly?: boolean;
  width?: number;
  style?: CSSProperties;
  className?: string;
};

/** M3 文本框：outlined 有描边，filled 有底部下划线 */
export function TextField(props: TextFieldProps) {
  return <MtrlTextField {...props} />;
}

export type SelectOption = { label: string; value?: string };

export type SelectProps = {
  label?: string;
  options: SelectOption[];
  /** 当前选项下标；undefined 表示未选择 */
  selected?: number;
  onSelect?: (index: number, option: SelectOption) => void;
  icon?: string;
  supportingText?: string;
  variant?: "filled" | "tonal" | "outlined" | "elevated" | "text";
  width?: number;
  /** 下拉框高度，默认 56 */
  height?: number;
  /** 菜单向上展开（适合工具栏底部场景） */
  menuUp?: boolean;
  style?: CSSProperties;
  className?: string;
};

/** M3 下拉选择：闭合时是一行「值 + 箭头」，点开从下方展开菜单 */
export function Select(props: SelectProps) {
  return <MtrlSelect {...props} />;
}
