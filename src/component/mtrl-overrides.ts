"use client";

/**
 * 官方 m3e（material）库样式的局部覆盖。
 * ------------------------------------------------------------------
 * 官方组件的阴影盒（shadow DOM）里写死了样式，外部 CSS 进不去，
 * 也没有暴露对应的自定义属性。但官方提供了正规扩展点：
 * `material/elements` 导出 `registerStyles`，同名的样式可以被重新
 * 注册覆盖（内部是 sources.set + 删掉缓存的 CSSStyleSheet）。
 *
 * 这里用它改写 FAB 的样式：去掉默认的投影。
 * 只影响 FAB，不动其它组件。
 */

import { registerStyles } from "material/elements";
/* ?inline：Vite 把 CSS 文件读成字符串（而不是注入样式） */
import fabCss from "material/elements/css/fab.css?inline";
/**
 * 去掉 FAB 的投影。
 *
 * 官方默认阴影是 `0 1px 3px rgba(0,0,0,.3), 0 4px 8px 3px rgba(0,0,0,.15)`，
 * 悬停与聚焦时还会加深。这里统一改成 none，各状态都不再投影。
 */
const NO_SHADOW = `
.mtrl-fab{box-shadow:none !important}
.mtrl-fab:hover{box-shadow:none !important}
.mtrl-fab:focus-visible{box-shadow:none !important}
.mtrl-fab:active{box-shadow:none !important}
.mtrl-fab.mtrl-fab--lowered{box-shadow:none !important}
.mtrl-fab.mtrl-fab--lowered:hover{box-shadow:none !important}
.mtrl-fab.mtrl-fab--lowered:focus-visible{box-shadow:none !important}
.mtrl-fab.mtrl-fab--lowered:active{box-shadow:none !important}
.mtrl-fab-menu__fab{box-shadow:none !important}
`;

/*
 * 官方把样式文本存在一张注册表里，组件在自己的 shadow root 里通过
 * adoptedStyleSheets 引用。这里的做法是：把官方原本的 fab 样式取出来，
 * 末尾拼上覆盖规则，再用同一个名字注册回去。
 *
 * 时机很关键：元素在首次挂载时才 define，shadow root 也是那时才建，
 * 而 adoptedStyleSheets 会拿走当时的样式。所以必须在任何 FAB 挂载之前
 * 完成覆盖——放在模块顶层，import 时就生效。
 */
registerStyles({ fab: fabCss + NO_SHADOW });
