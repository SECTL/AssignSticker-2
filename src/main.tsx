import React from "react";
import ReactDOM from "react-dom/client";
import "./assets/fonts/misans.css";
import { Md3eProvider } from "./component";
import App from "./App";

/**
 * 屏蔽 WebView 自带的右键菜单。
 * Tauri v2 没有对应的配置项（官方 discussion #11808），只能在前端拦住
 * contextmenu 事件。输入框和可编辑区域放行，否则编辑器里就没法
 * 右键粘贴、选中文字了。
 */
document.addEventListener("contextmenu", (e) => {
  const el = e.target as HTMLElement | null;
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el?.isContentEditable
  ) {
    return;
  }
  e.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Md3eProvider palette="purple">
      <App />
    </Md3eProvider>
  </React.StrictMode>,
);
