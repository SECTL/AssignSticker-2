"use client";

/**
 * 输入类控件：Switch / Checkbox / Radio / Slider。
 * 底层是官方 m3e 库的组件，对外 props 契约保持不变。
 */

import { useState, type CSSProperties } from "react";
import { MtrlCheckbox, MtrlRadio, MtrlSlider, MtrlSwitch } from "./mtrl";

export type SwitchProps = {
  label?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  /** 固定宽度；设置后标签在左、开关在右两端对齐 */
  width?: number;
  /** 点开关本身时触发；用来阻止事件冒泡到外层列表项 */
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  "aria-label"?: string;
  style?: CSSProperties;
  className?: string;
};

/** M3 开关：52 × 32 轨道 + 会变大并显示对勾的手柄 */
export function Switch(props: SwitchProps) {
  return <MtrlSwitch {...props} />;
}

export type CheckboxProps = {
  label?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  /** 三态：画出短横而不是对勾 */
  indeterminate?: boolean;
  style?: CSSProperties;
  className?: string;
};

/** M3 复选框（带 40dp 触摸区） */
export function Checkbox(props: CheckboxProps) {
  return <MtrlCheckbox {...props} />;
}

export type RadioProps = {
  label?: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  /** 组名，同组内互斥（用原生 input 语义） */
  name?: string;
  style?: CSSProperties;
  className?: string;
};

/** M3 单选按钮 */
export function Radio(props: RadioProps) {
  return <MtrlRadio {...props} />;
}

export type RadioGroupProps = {
  options: { label: string; value: string }[];
  value?: string;
  onChange?: (value: string) => void;
  style?: CSSProperties;
  className?: string;
};

/** 便捷的单选组：内部管理选中项 */
export function RadioGroup({ options, value, onChange, style, className }: RadioGroupProps) {
  const [inner, setInner] = useState(options[0]?.value);
  const cur = value !== undefined ? value : inner;
  return (
    <div className={className} role="radiogroup" style={{ display: "flex", flexDirection: "column", ...style }}>
      {options.map((o) => (
        <Radio
          key={o.value}
          label={o.label}
          name={o.value}
          checked={cur === o.value}
          onChange={() => {
            if (value === undefined) setInner(o.value);
            onChange?.(o.value);
          }}
        />
      ))}
    </div>
  );
}

export type SliderProps = {
  /** 当前值，落在 [min, max] 内 */
  value?: number;
  defaultValue?: number;
  /** 取值下限，默认 0 */
  min?: number;
  /** 取值上限，默认 100 */
  max?: number;
  onChange?: (v: number) => void;
  width?: number;
  disabled?: boolean;
  /** 是否显示右侧的停止指示点 */
  showStopIndicator?: boolean;
  style?: CSSProperties;
  className?: string;
};

/** M3 滑块：方形轨道 + 长条手柄（非圆形，符合 M3E 的表达性风格） */
export function Slider(props: SliderProps) {
  return <MtrlSlider {...props} />;
}
