/**
 * 运行平台判断。
 * ------------------------------------------------------------------
 * 只用浏览器自带的 navigator.userAgent，不额外引入插件：
 * Tauri 各平台的 UA 特征明确（Windows / Macintosh / X11），
 * 而插件版本在纯浏览器里跑不起来。
 */

/** 当前运行的平台 */
export type Platform = "windows" | "macos" | "linux" | "unknown";

/** 从 UA 串判断平台 */
export function platformFromUserAgent(ua: string): Platform {
  if (/windows|win32|win64/i.test(ua)) return "windows";
  if (/macintosh|mac os x|macintel/i.test(ua)) return "macos";
  if (/x11|linux/i.test(ua)) return "linux";
  return "unknown";
}

/** 当前平台 */
export function currentPlatform(): Platform {
  if (typeof navigator === "undefined") return "unknown";
  return platformFromUserAgent(navigator.userAgent);
}

/** 是否 macOS */
export function isMacOS(): boolean {
  return currentPlatform() === "macos";
}

/** 是否 Linux */
export function isLinux(): boolean {
  return currentPlatform() === "linux";
}

/** 是否 Windows */
export function isWindows(): boolean {
  return currentPlatform() === "windows";
}
