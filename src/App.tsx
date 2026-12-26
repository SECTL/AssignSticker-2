import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { invoke } from "@tauri-apps/api/core";
/* 删除确认与底部提示条直接用 md3.io（material 包）里的组件：
   原生 <dialog> / <m-snackbar>，自带遮罩、焦点陷阱与顶层展示 */
import { Dialog, Snackbar } from "material/react";
import "./App.css";
import {
  BottomSheet,
  Box,
  Button,
  ButtonGroup,
  ConnectRunView,
  Divider,
  Fab,
  Icon,
  IconButton,
  Select,
  Slider,
  type ConnectItem,
  type SelectOption,
} from "./component";
import { SettingsMainScreen } from "./view/screens/settings/settingsmainscreen";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

const SUBJECTS = ["语文", "数学", "英语", "物理", "道法", "政治", "习思想", "地理", "生物"];

const ASSIGN_TYPES = ["书面作业", "背诵作业", "阅读作业", "练习作业", "实践作业"];

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 48];

const ASSIGN_ROW_W = 348;
const ASSIGN_ROW_H = 72;

/** 作业列之间的横向间距，必须与 App.css 里的 column-gap 一致 */
const LIST_GAP = 20;

/** 缩放滑块的取值范围（百分比） */
const ZOOM_MIN = 50;
const ZOOM_MAX = 150;

/** 一条作业：正文是编辑器里带样式的富文本 */
type Assignment = {
  id: string;
  subject: string;
  type: string;
  /** 富文本 HTML（粗体 / 斜体 / 下划线 / 删除线 / 图片 / 链接…） */
  html: string;
  /** 纯文本，用于判空与无障碍标签 */
  text: string;
  /** 存档日期 yyyy-mm-dd */
  date: string;
  /** 存档时间 hh:mm:ss */
  time: string;
  /** 当天第几份 */
  seq: number;
  /** 所在的 json 文件名 */
  fileName: string;
};

/** 磁盘上的作业记录，字段与后端的 HomeworkRecord 一一对应 */
type HomeworkRecord = {
  id: string;
  subject: string;
  type: string;
  html: string;
  text: string;
  date: string;
  time: string;
  seq: number;
  fileName: string;
};

/** 本地日期：yyyy-mm-dd */
function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 本地时间：hh:mm:ss */
function localTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 距离下一个本地零点还有多少毫秒（多留半秒，躲开边界） */
function msUntilMidnight(d: Date): number {
  const next = new Date(d);
  next.setHours(24, 0, 0, 500);
  return next.getTime() - d.getTime();
}

/** 应用配置（data/config.json） */
type AppConfig = {
  version: number;
  autoLaunch: boolean;
  palette: string;
  scale: number;
  /** 信息显示空间里四张卡片的顺序 */
  infoOrder: string[];
  /** 信息显示空间里当前高亮的卡片 id */
  infoSelected: string;
  /** 每张信息卡片自己的设置值 */
  infoOptions: Record<string, Record<string, string>>;
};

/** 底部提示条：删除作业后 3 秒内可以撤销 */
type Snack = {
  /** 递增序号：换一条提示时让提示条重新挂载，计时重来 */
  key: number;
  message: string;
  action?: string;
  /** 撤销时放回的那条作业，以及它原来的位置 */
  undo?: { item: Assignment; index: number };
};

function App() {
  const [now, setNow] = useState(() => new Date());
  const [moreSelected, setMoreSelected] = useState(false);
  const [closing, setClosing] = useState(false);
  /** 设置屏幕是否打开（盖在作业板主界面上） */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 作业显示缩放（百分比） */
  const [scale, setScale] = useState(100);
  /** 作业列表容器，用来量它能占的横向宽度 */
  const listRef = useRef<HTMLDivElement>(null);
  /** 作业列表的可用宽度（外层容器的内容宽） */
  const [listAvail, setListAvail] = useState(0);
  const [stacked, setStacked] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorClosing, setEditorClosing] = useState(false);
  const [editorSubjectIdx, setEditorSubjectIdx] = useState(0);
  const [editorTypeIdx, setEditorTypeIdx] = useState(0);
  const [editorContent, setEditorContent] = useState("");
  const [fonts, setFonts] = useState<string[]>(["MiSans"]);
  const [fontFamilyIdx, setFontFamilyIdx] = useState(0);
  const [fontSizeIdx, setFontSizeIdx] = useState(2);
  const editorAreaRef = useRef<HTMLDivElement>(null);
  const [Watermark, setWatermark] = useState<ComponentType | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  /** 正在从磁盘读今天的作业（读完之前不显示「还没有作业」） */
  const [loading, setLoading] = useState(true);
  /** 底部提示条 */
  const [snack, setSnack] = useState<Snack | null>(null);
  /** 应用配置（存在 data/config.json 里） */
  const [config, setConfig] = useState<AppConfig>({
    version: 1,
    autoLaunch: false,
    palette: "purple",
    scale: 100,
    infoOrder: [],
    infoSelected: "",
    infoOptions: {},
  });
  /** 正在编辑的作业 id；null 表示新建 */
  const [editingId, setEditingId] = useState<string | null>(null);
  /** 待确认删除的作业 id（弹确认对话框） */
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  /** 编辑器打开时要写进 contentEditable 的富文本（新建为空字符串） */
  const pendingHtml = useRef<string>("");

  /* 「更多」菜单的条目：只有「设置」现在有动作 */
  const menuItems = useMemo<ConnectItem[]>(
    () => [
      {
        id: "m1",
        kind: "listItem",
        label: "设置",
        supportingText: "打开作业板设置",
        icon: "settings",
        fill: "surface",
        cross: 348,
        main: 72,
        onClick: () => {
          /* 收起菜单，同时把设置屏幕推上来 */
          setClosing(true);
          setSettingsOpen(true);
        },
      },
      { id: "m2", kind: "listItem", label: "云端", supportingText: "从云端同步作业、调取作业", icon: "cloud_sync", fill: "surface", cross: 348, main: 72 },
      { id: "m3", kind: "listItem", label: "存储", supportingText: "时光机、导出、导入作业", icon: "save", fill: "surface", cross: 348, main: 72 },
      { id: "m4", kind: "listItem", label: "电源", supportingText: "重启退出作业看板", icon: "power_settings_new", fill: "surface", cross: 348, main: 72 },
    ],
    [],
  );

  useEffect(() => {
    const onResize = () => setStacked(window.innerWidth <= 750);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /* 量出作业列表能占的宽度：栏数要按它算，窗口一变就得重算 */
  useEffect(() => {
    const host = listRef.current?.parentElement;
    if (!host) return;
    const measure = () => {
      const cs = getComputedStyle(host);
      const w = host.clientWidth - parseFloat(cs.paddingLeft || "0") - parseFloat(cs.paddingRight || "0");
      setListAvail(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    import("./Watermark")
      .then((m) => setWatermark(() => m.default))
      .catch(() => {});
  }, []);

  useEffect(() => {
    invoke<string[]>("get_system_fonts")
      .then((list) => { if (list.length > 0) setFonts(list); })
      .catch(() => setFonts(["MiSans", "Arial", "Helvetica", "PingFang SC", "Times New Roman", "Georgia"]));
  }, []);

  /* 启动时把今天的作业从磁盘读回来：
     当天布置的作业，当天启动多少次应用都原样显示 */
  useEffect(() => {
    let alive = true;
    invoke<{ date: string; items: HomeworkRecord[] }>("homework_load_today", {
      date: localDate(new Date()),
    })
      .then((day) => {
        if (!alive) return;
        setAssignments(day.items);
        setLoading(false);
      })
      .catch((e) => {
        console.error("读取今天的作业失败", e);
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  /* 过了零点自动清除：昨天的作业从主界面消失，
     磁盘上的旧文件保留存档。到点后再排下一次 */
  useEffect(() => {
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(() => {
        setAssignments([]);
        setNow(new Date());
        schedule();
      }, msUntilMidnight(new Date()));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  /* 启动时把配置读回来 */
  useEffect(() => {
    let alive = true;
    invoke<AppConfig>("config_load")
      .then((cfg) => {
        if (!alive) return;
        setConfig(cfg);
        if (cfg.scale >= ZOOM_MIN && cfg.scale <= ZOOM_MAX) setScale(cfg.scale);
      })
      .catch((e) => console.error("读取配置失败", e));
    return () => { alive = false; };
  }, []);

  /* 配置变了写回 config.json：停 600ms 再写，拖滑块时别写太频繁 */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      invoke<AppConfig>("config_save", { config }).catch((e) => console.error("保存配置失败", e));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [config]);

  /* 提示条 3 秒后自动消失：官方 Snackbar 自己也会计时，这里兜个底 */
  useEffect(() => {
    if (!snack) return;
    const timer = window.setTimeout(() => setSnack(null), 3200);
    return () => window.clearTimeout(timer);
  }, [snack]);

  /* 编辑器挂载后，把待编辑的富文本写进 contentEditable */
  useEffect(() => {
    if (!editorOpen) return;
    const el = editorAreaRef.current;
    if (!el) return;
    el.innerHTML = pendingHtml.current;
    setEditorContent(el.innerText);
  }, [editorOpen]);

  function execFmt(cmd: string) {
    editorAreaRef.current?.focus();
    document.execCommand(cmd);
    setEditorContent(editorAreaRef.current?.innerText ?? "");
  }

  function applyFontFamily(idx: number) {
    setFontFamilyIdx(idx);
    editorAreaRef.current?.focus();
    document.execCommand("fontName", false, fonts[idx] ?? "MiSans");
    setEditorContent(editorAreaRef.current?.innerText ?? "");
  }

  function applyFontSize(idx: number) {
    setFontSizeIdx(idx);
    const size = FONT_SIZES[idx];
    editorAreaRef.current?.focus();
    document.execCommand("fontSize", false, "7");
    const editor = editorAreaRef.current;
    if (editor) {
      editor.querySelectorAll('font[size="7"]').forEach((el) => {
        const span = document.createElement("span");
        span.style.fontSize = `${size}px`;
        while (el.firstChild) span.appendChild(el.firstChild);
        el.parentNode?.replaceChild(span, el);
      });
    }
    setEditorContent(editorAreaRef.current?.innerText ?? "");
  }

  function insertImage() {
    const url = window.prompt("输入图片链接");
    if (url) {
      editorAreaRef.current?.focus();
      document.execCommand("insertImage", false, url);
      setEditorContent(editorAreaRef.current?.innerText ?? "");
    }
  }

  function insertLink() {
    const url = window.prompt("输入链接地址");
    if (url) {
      editorAreaRef.current?.focus();
      document.execCommand("createLink", false, url);
      setEditorContent(editorAreaRef.current?.innerText ?? "");
    }
  }

  function closeMenu() {
    setClosing(true);
  }

  function onSheetExit(e: React.AnimationEvent<HTMLDivElement>) {
    if (e.animationName === "more-sheet-slide-down") {
      setMoreSelected(false);
      setClosing(false);
    }
  }

  function openEditor(assignment?: Assignment) {
    setEditingId(assignment?.id ?? null);
    setEditorSubjectIdx(assignment ? Math.max(0, SUBJECTS.indexOf(assignment.subject)) : 0);
    setEditorTypeIdx(assignment ? Math.max(0, ASSIGN_TYPES.indexOf(assignment.type)) : 0);
    setEditorContent(assignment?.text ?? "");
    /* 富文本要等编辑器挂载后才能写进去，先存起来 */
    pendingHtml.current = assignment?.html ?? "";
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorClosing(true);
  }

  function onEditorExit(e: React.AnimationEvent<HTMLDivElement>) {
    if (e.animationName === "editor-sheet-slide-down") {
      setEditorOpen(false);
      setEditorClosing(false);
    }
  }

  /** 把一条作业存到磁盘：每次保存都另存一份新的 json */
  function saveHomework(record: HomeworkRecord) {
    invoke<HomeworkRecord>("homework_save", { record })
      .then((saved) => {
        /* 回填后端给的序号与文件名 */
        setAssignments((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
      })
      .catch((e) => console.error("保存作业失败", e));
  }

  /** 布置 / 保存修改：把编辑器的富文本连同科目、类型一起写进作业列表 */
  function handleAssign() {
    const html = editorAreaRef.current?.innerHTML ?? "";
    const text = editorAreaRef.current?.innerText ?? "";
    if (!text.trim()) return;
    const subject = SUBJECTS[editorSubjectIdx];
    const type = ASSIGN_TYPES[editorTypeIdx];
    const stamp = new Date();
    if (editingId) {
      /* 改动：当天再加存一份新的 json，旧的那份留作存档 */
      const record: HomeworkRecord = {
        id: editingId,
        subject,
        type,
        html,
        text,
        date: localDate(stamp),
        time: localTime(stamp),
        seq: 0,
        fileName: "",
      };
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === editingId
            ? { ...a, subject, type, html, text, date: record.date, time: record.time }
            : a,
        ),
      );
      saveHomework(record);
    } else {
      const id = `a${Date.now()}${Math.round(Math.random() * 1000)}`;
      const record: HomeworkRecord = {
        id,
        subject,
        type,
        html,
        text,
        date: localDate(stamp),
        time: localTime(stamp),
        seq: 0,
        fileName: "",
      };
      setAssignments((prev) => [...prev, record]);
      saveHomework(record);
    }
    setEditorClosing(true);
  }

  /** 删除一条作业：磁盘上只标记为已删除，文件留着，3 秒内能撤销 */
  function deleteAssignment(id: string) {
    const index = assignments.findIndex((a) => a.id === id);
    if (index < 0) return;
    const item = assignments[index];
    setAssignments((prev) => prev.filter((a) => a.id !== id));
    invoke("homework_hide", { id }).catch((e) => console.error("删除作业失败", e));
    setSnack((prev) => ({
      key: (prev?.key ?? 0) + 1,
      message: "1 项作业被删除",
      action: "撤销",
      undo: { item, index },
    }));
  }

  /** 撤销删除：把作业放回原来的位置，磁盘上的标记也一并撤掉 */
  function undoDelete() {
    const undo = snack?.undo;
    setSnack(null);
    if (!undo) return;
    setAssignments((prev) => {
      if (prev.some((a) => a.id === undo.item.id)) return prev;
      const next = [...prev];
      next.splice(Math.min(undo.index, next.length), 0, undo.item);
      return next;
    });
    invoke("homework_restore", { id: undo.item.id }).catch((e) => console.error("撤销删除失败", e));
  }

  /** 按学科把作业分组：同一学科合成一条吸附 run */
  const assignGroups = useMemo(() => {
    const map = new Map<string, Assignment[]>();
    for (const a of assignments) {
      const list = map.get(a.subject);
      if (list) list.push(a);
      else map.set(a.subject, [a]);
    }
    return [...map.entries()];
  }, [assignments]);

  /* ---------- 作业显示缩放 ---------- */
  /** 缩放系数：1 = 原始大小 */
  const zoom = scale / 100;
  /** 缩放后单条作业的宽度 */
  const rowW = ASSIGN_ROW_W * zoom;
  /* 多栏布局默认会把栏宽拉宽撑满，导致作业行右边空一大块。
     这里反过来先算出「刚好排得下几栏」，再把容器收到那个宽度，
     栏宽就正好等于作业行宽度，缩放时不会忽宽忽窄。 */
  const listCols = listAvail > 0 ? Math.max(1, Math.floor((listAvail + LIST_GAP) / (rowW + LIST_GAP))) : 0;
  const listWidth = listCols > 0 ? listCols * rowW + (listCols - 1) * LIST_GAP : undefined;

  return (
    <main className="container">
      <div className="titlebar" data-tauri-drag-region></div>
      <p className="date-text">
        {now.getMonth() + 1} 月 {now.getDate()} 日 星期{WEEKDAYS[now.getDay()]}
      </p>
      <h1 className="title-text">作业</h1>

      {loading ? (
        <div className="empty-state">
          <p className="empty-text">正在读今天的作业…</p>
        </div>
      ) : assignments.length === 0 ? (
        <div className="empty-state">
          <Icon name="assignment" size={72} className="empty-icon" />
          <p className="empty-text">
            还没有作业哦，快点击右下角"+"布置吧！
          </p>
        </div>
      ) : (
        <div
          className="assign-list"
          ref={listRef}
          style={{
            columnWidth: `${rowW}px`,
            width: listWidth,
          }}
        >
          {assignGroups.map(([subject, list]) => (
            <div className="assign-group" key={subject} style={{ zoom, width: "100%" }}>
              <div className="assign-group-title">{subject}</div>
              <ConnectRunView
                axis="y"
                items={list.map<ConnectItem>((a) => ({
                  id: a.id,
                  kind: "listItem",
                  label: a.text,
                  html: a.html,
                  supportingText: a.type,
                  fill: "surfaceContainerLow",
                  cross: ASSIGN_ROW_W,
                  main: ASSIGN_ROW_H,
                  trailing: (
                    <span className="assign-actions">
                      <IconButton
                        icon="edit"
                        variant="text"
                        size={36}
                        title="修改"
                        onClick={() => openEditor(a)}
                      />
                      <IconButton
                        icon="delete"
                        variant="text"
                        size={36}
                        title="删除"
                        onClick={() => setPendingDeleteId(a.id)}
                      />
                    </span>
                  ),
                }))}
              />
            </div>
          ))}
        </div>
      )}

      {editorOpen && (
        <div
          className={`editor-sheet-overlay${editorClosing ? " closing" : ""}`}
          onClick={closeEditor}
        >
          <div
            className={`editor-sheet${editorClosing ? " closing" : ""}`}
            onClick={(e) => e.stopPropagation()}
            onAnimationEnd={onEditorExit}
          >
            <BottomSheet width={stacked ? 420 : 840} height={stacked ? 680 : 620}>
              <div className="editor-sheet-content">
                <div className="editor-sheet-title">{editingId ? "修改作业" : "布置作业"}</div>
                <div className="editor-sheet-row">
                  <Select
                    label="科目"
                    options={SUBJECTS.map((s) => ({ label: s, value: s })) as SelectOption[]}
                    selected={editorSubjectIdx}
                    onSelect={(i) => setEditorSubjectIdx(i)}
                    width={stacked ? 388 : 388}
                  />
                  <Select
                    label="作业类型"
                    options={ASSIGN_TYPES.map((t) => ({ label: t, value: t })) as SelectOption[]}
                    selected={editorTypeIdx}
                    onSelect={(i) => setEditorTypeIdx(i)}
                    width={stacked ? 388 : 388}
                  />
                </div>
                <Divider width={stacked ? 388 : 792} />
                <div className="editor-toolbar-top">
                  <ButtonGroup>
                    <IconButton icon="format_bold" toggle title="粗体" size={40} onClick={() => execFmt("bold")} />
                    <IconButton icon="format_strikethrough" toggle title="删除线" size={40} onClick={() => execFmt("strikeThrough")} />
                    <IconButton icon="format_underlined" toggle title="下划线" size={40} onClick={() => execFmt("underline")} />
                    <IconButton icon="format_italic" toggle title="斜体" size={40} onClick={() => execFmt("italic")} />
                    <IconButton icon="image" title="插入图片" size={40} onClick={insertImage} />
                    <IconButton icon="link" title="链接" size={40} onClick={insertLink} />
                  </ButtonGroup>
                  <Select
                    label="字体"
                    options={fonts.map((f) => ({ label: f, value: f })) as SelectOption[]}
                    selected={fontFamilyIdx}
                    onSelect={(i) => applyFontFamily(i)}
                    width={stacked ? 140 : 200}
                    height={44}
                  />
                  <Select
                    label="字号"
                    options={FONT_SIZES.map((s) => ({ label: `${s}px`, value: String(s) })) as SelectOption[]}
                    selected={fontSizeIdx}
                    onSelect={(i) => applyFontSize(i)}
                    width={100}
                    height={44}
                  />
                </div>
                <div className="editor-area">
                  <div
                    className="editor-area-input"
                    ref={editorAreaRef}
                    contentEditable
                    data-placeholder="在此输入作业内容..."
                    onInput={() => setEditorContent(editorAreaRef.current?.innerText ?? "")}
                  ></div>
                </div>
                <div className="editor-actions">
                  <button className="editor-btn editor-btn-text" onClick={closeEditor}>
                    取消
                  </button>
                  <button
                    className="editor-btn editor-btn-filled"
                    disabled={!editorContent.trim()}
                    onClick={handleAssign}
                  >
                    {editingId ? "保存" : "布置"}
                  </button>
                </div>
              </div>
            </BottomSheet>
          </div>
        </div>
      )}

      {moreSelected && (
        <div
          className={`more-sheet-overlay${closing ? " closing" : ""}`}
          onClick={closeMenu}
        >
          <div
            className={`more-sheet${closing ? " closing" : ""}`}
            onClick={(e) => e.stopPropagation()}
            onAnimationEnd={onSheetExit}
          >
            <BottomSheet
              width={stacked ? 380 : 720}
              height={stacked ? 660 : 404}
              style={{ transition: "width 220ms cubic-bezier(0.2,0,0,1), height 220ms cubic-bezier(0.2,0,0,1)" }}
            >
              <div className="more-sheet-content">
                <div className="more-sheet-title">菜单</div>
                <div className={`more-sheet-body${stacked ? " stacked" : ""}`}>
                  <ConnectRunView axis="y" items={menuItems} />
                  <Box
                    fill="surfaceContainer"
                    width={stacked ? 348 : 300}
                    height={stacked ? 160 : 297}
                    radius={28}
                    style={{ padding: 24, boxSizing: "border-box", transition: "width 220ms cubic-bezier(0.2,0,0,1), height 220ms cubic-bezier(0.2,0,0,1)" }}
                  >
                    <div className="more-slider-panel">
                      <div className="more-slider-label">作业缩放</div>
                      <div className="more-slider-row">
                        <Slider
                          value={scale}
                          min={ZOOM_MIN}
                          max={ZOOM_MAX}
                          onChange={(v) => {
                            setScale(v);
                            setConfig((c) => ({ ...c, scale: v }));
                          }}
                          width={stacked ? 244 : 196}
                          style={{ transition: "width 220ms cubic-bezier(0.2,0,0,1)" }}
                        />
                        <span className="more-slider-value">{scale}%</span>
                      </div>
                    </div>
                  </Box>
                </div>
              </div>
            </BottomSheet>
          </div>
        </div>
      )}

      {/* 删除确认：md3.io 的 Dialog，自带遮罩，页面不用再套一层 */}
      <Dialog
        open={pendingDeleteId !== null}
        size="small"
        headline="确认删除作业？"
        onClose={() => setPendingDeleteId(null)}
        onCancel={() => setPendingDeleteId(null)}
        actions={
          <>
            <Button variant="text" size={40} onClick={() => setPendingDeleteId(null)}>
              取消
            </Button>
            <Button variant="text" size={40} onClick={() => {
              if (pendingDeleteId) deleteAssignment(pendingDeleteId);
              setPendingDeleteId(null);
            }}>
              删除
            </Button>
          </>
        }
      >
        你可以在今天晚上 12 点整前恢复被删除的作业。
      </Dialog>

      {/* 底部提示条：删除后 3 秒内可以撤销 */}
      {snack && (
        <Snackbar
          key={snack.key}
          message={snack.message}
          action={snack.action}
          duration="3000"
          position="center"
          open
          onAction={undoDelete}
          onClose={() => setSnack(null)}
        />
      )}

      <div className="corner-actions">
        <Fab icon="add" variant="filled" title="新建" onClick={() => openEditor()} />
        <IconButton
          icon="more_vert"
          variant="text"
          size={48}
          toggle
          selected={moreSelected}
          title="更多"
          onClick={() => (moreSelected ? closeMenu() : setMoreSelected(true))}
        />
      </div>

      {Watermark && <Watermark />}

      {/* 设置屏幕：盖在作业板主界面上，点「返回」收起来 */}
      {settingsOpen && <SettingsMainScreen onBack={() => setSettingsOpen(false)} />}
    </main>
  );
}

export default App;