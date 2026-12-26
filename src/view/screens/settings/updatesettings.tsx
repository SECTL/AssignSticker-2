"use client";

/**
 * 更新
 * ------------------------------------------------------------------
 * 设置页「更新」分区的内容。按设计稿做了六种状态：
 *   已是最新 / 检查中 / 有新版本 / 下载中 / 部署中 / 待重启
 *
 * 结构：
 *   顶部   状态图标 + 状态标题 + 说明（下载中还有百分比与进度条）
 *   中间   操作按钮（检查更新 / 更新设置 / 历史更新日志，或「现在更新」「现在重启」）
 *   底部   当前版本的更新日志（读仓库根目录的 CHANGELOG.md）
 *
 * 检查与安装走我们自己的命令（src-tauri/src/lib.rs 的 updater_check /
 * updater_install），按「更新通道」读对应的清单。
 */

import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Dialog } from "material/react";
import {
  Button,
  CircularProgress,
  Divider,
  IconButton,
  LinearProgress,
  LoadingIndicator,
  RadioGroup,
  useMd3e,
} from "../../../component";
import {
  CHANNELS,
  checkUpdate,
  installUpdate,
  onUpdateProgress,
  type UpdateChannel,
  type UpdateInfo,
} from "../../../lib/updater";
import rawChangelog from "../../../../CHANGELOG.md?raw";

/** 内容区可用宽度（减去右侧滚动条余量） */
const CONTENT_W = 560;

/** 页面状态 */
type Phase = "latest" | "checking" | "available" | "downloading" | "installing" | "restart";

/** config.json 里的配置（这里只关心更新相关的两项） */
type AppConfig = {
  updateChannel?: string;
  lastUpdateCheck?: string;
};

/** 当前时间：yyyy/mm/dd hh:mm */
function nowStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export type UpdateSettingsProps = {
  /** 内容区宽度，由父级量出来 */
  width?: number;
};

export function UpdateSettings({ width = CONTENT_W }: UpdateSettingsProps) {
  const { palette } = useMd3e();
  /** 当前处于哪种状态 */
  const [phase, setPhase] = useState<Phase>("latest");
  /** 查到的更新 */
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  /** 下载进度（0~100） */
  const [percent, setPercent] = useState(0);
  /** 上次检查更新的时间 */
  const [lastCheck, setLastCheck] = useState("");
  /** 更新通道 */
  const [channel, setChannel] = useState<UpdateChannel>("stable");
  /** 出错了就显示在这儿 */
  const [error, setError] = useState<string | null>(null);
  /** 「更新设置」对话框 */
  const [showSettings, setShowSettings] = useState(false);
  /** 「历史更新日志」对话框 */
  const [showLog, setShowLog] = useState(false);

  /** 读回来的配置，写回时要带上别的字段 */
  const config = useRef<AppConfig>({});
  /** 当前阶段：进度事件要靠它判断是不是迟到的 */
  const phaseRef = useRef<Phase>("latest");

  /** 切阶段（同时记到 ref 里） */
  function go(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  /* 读配置：更新通道与上次检查时间 */
  useEffect(() => {
    let alive = true;
    invoke<AppConfig>("config_load")
      .then((cfg) => {
        if (!alive) return;
        config.current = cfg ?? {};
        const ch = CHANNELS.find((c) => c.id === config.current.updateChannel);
        if (ch) setChannel(ch.id);
        setLastCheck(config.current.lastUpdateCheck ?? "");
      })
      .catch(() => {
        /* 没有 Tauri 环境时用默认值 */
      });
    return () => {
      alive = false;
    };
  }, []);

  /* 订阅下载进度 */
  useEffect(() => {
    let un: (() => void) | undefined;
    let alive = true;
    onUpdateProgress((p) => {
      if (!alive) return;
      /* 安装完成后可能还有迟到的进度事件，别把状态打回去 */
      if (phaseRef.current !== "downloading" && phaseRef.current !== "installing") return;
      if (p.phase === "install") {
        go("installing");
        return;
      }
      go("downloading");
      if (p.total) setPercent(Math.min(100, Math.round((p.downloaded / p.total) * 100)));
    })
      .then((f) => {
        if (alive) un = f;
        else f();
      })
      .catch(() => {});
    return () => {
      alive = false;
      un?.();
    };
  }, []);

  /** 把配置写回去（只改更新相关的两项，别把别的覆盖了） */
  function saveConfig(patch: AppConfig) {
    const merged = { ...config.current, ...patch };
    config.current = merged;
    invoke("config_save", { config: merged }).catch((e) => console.error("保存配置失败", e));
  }

  /** 检查更新 */
  async function doCheck() {
    go("checking");
    setError(null);
    const stamp = nowStamp();
    try {
      const found = await checkUpdate(channel);
      setLastCheck(stamp);
      saveConfig({ updateChannel: channel, lastUpdateCheck: stamp });
      setInfo(found);
      go(found ? "available" : "latest");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      go("latest");
    }
  }

  /** 现在更新：下载并安装 */
  async function doInstall() {
    setError(null);
    setPercent(0);
    go("downloading");
    try {
      await installUpdate(channel);
      /* 装好了要重启应用才生效 */
      go("restart");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      go(info ? "available" : "latest");
    }
  }

  /** 换通道 */
  function changeChannel(v: string) {
    const ch = CHANNELS.find((c) => c.id === v);
    if (!ch) return;
    setChannel(ch.id);
    saveConfig({ updateChannel: ch.id });
    /* 换完顺手重新查一次 */
    void doCheck();
  }

  /* ---------- 状态区 ---------- */

  const statusIcon = (() => {
    const box = { position: "relative" as const, width: 96, height: 96, flex: "0 0 96px" };
    switch (phase) {
      case "checking":
        return (
          <div style={box}>
            <LoadingIndicator
              size={96}
              color={palette.primary}
              contained
              containerColor={palette.primaryContainer}
            />
          </div>
        );
      case "available":
        return (
          <div style={box}>
            <IconButton icon="upload" variant="filled" size={76} title="下载更新" />
          </div>
        );
      case "downloading":
        return (
          <div style={box}>
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
              <CircularProgress
                size={96}
                color={palette.primary}
                trackColor={palette.surfaceContainerHighest}
                wavy
              />
            </div>
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
              <IconButton icon="download" variant="filled" size={76} title="正在下载" />
            </div>
          </div>
        );
      case "installing":
        return (
          <div style={box}>
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
              <CircularProgress
                size={96}
                color={palette.primary}
                trackColor={palette.surfaceContainerHighest}
              />
            </div>
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
              <IconButton icon="update" variant="tonal" size={76} title="正在部署" />
            </div>
          </div>
        );
      case "restart":
        return (
          <div style={box}>
            <IconButton icon="refresh" variant="filled" size={76} title="重启应用" />
          </div>
        );
      default:
        return (
          <div style={box}>
            <IconButton icon="check" variant="tonal" size={80} title="已是最新版本" />
          </div>
        );
    }
  })();

  const statusTitle = (() => {
    switch (phase) {
      case "checking":
        return "检查更新中";
      case "available":
        return "有新版本";
      case "downloading":
        return "正在下载更新";
      case "installing":
        return "正在部署更新";
      case "restart":
        return "请重启 AssignSticker";
      default:
        return "你用的是最新版本！";
    }
  })();

  const statusSub = (() => {
    switch (phase) {
      case "available":
      case "downloading":
      case "installing":
        return info ? `一个新版本：${info.version}` : "";
      case "restart":
        return "重启以更新到新版本。";
      default:
        return lastCheck ? `上次检查更新：${lastCheck}` : "还没有检查过更新";
    }
  })();

  const changelog = rawChangelog.trim();

  return (
    <div className="update-settings" style={{ color: palette.onSurface, width }}>
      {/* 状态区 */}
      <div className="update-status">
        {statusIcon}
        <div className="update-status-text">
          <div className="update-status-title">{statusTitle}</div>
          <div className="update-status-sub">{statusSub}</div>
        </div>
        {phase === "downloading" && <div className="update-percent">（{percent}%）</div>}
      </div>

      {/* 下载 / 部署进度条 */}
      {(phase === "downloading" || phase === "installing") && (
        <div className="update-progress">
          <LinearProgress
            width={width}
            color={palette.primary}
            trackColor={palette.surfaceContainerHighest}
            value={phase === "installing" ? undefined : percent / 100}
          />
        </div>
      )}

      {error && <div className="update-error">{error}</div>}

      {/* 操作按钮 */}
      <div className="update-actions">
        {phase === "available" ? (
          <Button variant="filled" size={40} icon="select_check_box" onClick={doInstall}>
            现在更新
          </Button>
        ) : phase === "restart" ? (
          <Button variant="filled" size={40} icon="refresh" onClick={() => window.location.reload()}>
            现在重启
          </Button>
        ) : (
          <>
            <Button
              variant="filled"
              size={40}
              icon="select_check_box"
              onClick={doCheck}
              disabled={phase === "checking"}
            >
              检查更新
            </Button>
            <Button variant="tonal" size={40} icon="settings" onClick={() => setShowSettings(true)}>
              更新设置
            </Button>
            <Button variant="tonal" size={40} icon="calendar_month" onClick={() => setShowLog(true)}>
              历史更新日志
            </Button>
          </>
        )}
      </div>

      <Divider width={width} />

      {/* 当前版本的更新日志 */}
      <div className="update-changelog-title">当前版本更新日志</div>
      <div className="update-changelog">
        {changelog ? (
          <pre className="update-changelog-text">{changelog}</pre>
        ) : (
          <span className="update-changelog-empty">还没有更新日志</span>
        )}
      </div>

      {/* 更新设置：选通道 */}
      <Dialog
        open={showSettings}
        size="medium"
        headline="更新设置"
        onClose={() => setShowSettings(false)}
        onCancel={() => setShowSettings(false)}
        actions={
          <Button variant="text" size={40} onClick={() => setShowSettings(false)}>
            关闭
          </Button>
        }
      >
        <p className="update-settings-hint">
          选一个更新通道，正式版通道只会收到正式发布的版本。
        </p>
        <RadioGroup
          options={CHANNELS.map((c) => ({ label: `${c.label} —— ${c.desc}`, value: c.id }))}
          value={channel}
          onChange={changeChannel}
        />
      </Dialog>

      {/* 历史更新日志 */}
      <Dialog
        open={showLog}
        size="medium"
        headline="历史更新日志"
        onClose={() => setShowLog(false)}
        onCancel={() => setShowLog(false)}
        actions={
          <Button variant="text" size={40} onClick={() => setShowLog(false)}>
            关闭
          </Button>
        }
      >
        <div className="update-log">
          {changelog ? (
            <pre className="update-changelog-text">{changelog}</pre>
          ) : (
            <span className="update-changelog-empty">还没有更新日志</span>
          )}
        </div>
      </Dialog>
    </div>
  );
}

export default UpdateSettings;
