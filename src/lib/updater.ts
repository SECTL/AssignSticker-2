/**
 * 应用更新
 * ------------------------------------------------------------------
 * 走我们自己的两个命令（src-tauri/src/lib.rs）：
 *   updater_check(channel)   —— 按通道查有没有新版本
 *   updater_install(channel) —— 下载并安装，进度用 updater://progress 事件回报
 *
 * 通道决定读哪份清单：
 *   stable  正式版  releases/latest/download/latest.json
 *   beta    测试版  releases/download/beta/latest.json
 *   nightly nightly  releases/download/nightly/latest.json
 */

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

/** 更新通道 */
export type UpdateChannel = "stable" | "beta" | "nightly";

/** 通道的中文名与说明（设置页用） */
export const CHANNELS: { id: UpdateChannel; label: string; desc: string }[] = [
  { id: "stable", label: "正式版", desc: "只收正式发布的版本" },
  { id: "beta", label: "测试版", desc: "收预发布版本（beta / rc）" },
  { id: "nightly", label: "nightly", desc: "收每次提交的自动构建" },
];

/** 查到的更新信息 */
export type UpdateInfo = {
  /** 新版本号 */
  version: string;
  /** 当前版本号 */
  currentVersion: string;
  /** 更新说明 */
  notes?: string;
  /** 发布时间 */
  date?: string;
};

/** 下载进度 */
export type UpdateProgress = {
  /** download 下载中 / install 正在部署 */
  phase: "download" | "install";
  /** 已下载字节 */
  downloaded: number;
  /** 总字节 */
  total?: number;
};

/** 查有没有新版本；没有就返回 null */
export function checkUpdate(channel: UpdateChannel): Promise<UpdateInfo | null> {
  return invoke<UpdateInfo | null>("updater_check", { channel });
}

/** 下载并安装更新 */
export function installUpdate(channel: UpdateChannel): Promise<void> {
  return invoke<void>("updater_install", { channel });
}

/**
 * 订阅下载进度。
 * 返回取消订阅的函数。
 */
export function onUpdateProgress(cb: (p: UpdateProgress) => void): Promise<UnlistenFn> {
  return listen<UpdateProgress>("updater://progress", (e) => cb(e.payload));
}
