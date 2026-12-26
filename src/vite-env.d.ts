/// <reference types="vite/client" />

/**
 * 官方库把部分样式以 CSS 文件的形式发布（如 material/elements/css/fab.css），
 * 这些文件可以用 ?inline 读成字符串（Vite 5+ 的能力）。
 *
 * 这里要写全路径：包的 exports 里 "./elements/css/*" 会把带后缀的
 * 路径也匹配过去，通配声明反而盖不住，所以补一条精确的。
 */
declare module "material/elements/css/fab.css?inline" {
  const content: string;
  export default content;
}

/**
 * Vite 内置的 ?raw：把任意文件读成字符串。
 * 项目里用它读设置页的多行文本（contents.txt）。
 */
declare module "*?raw" {
  const content: string;
  export default content;
}
