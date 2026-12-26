// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::UpdaterExt;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn get_system_fonts() -> Vec<String> {
    let mut fonts = std::collections::HashSet::new();
    let home = std::env::var("HOME").unwrap_or_default();
    let dirs: Vec<String> = vec![
        "/System/Library/Fonts".to_string(),
        "/Library/Fonts".to_string(),
        format!("{}/Library/Fonts", home),
    ];
    for dir in &dirs {
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if let Some(ext) = path.extension() {
                    let ext = ext.to_string_lossy().to_lowercase();
                    if ext == "ttf" || ext == "otf" || ext == "ttc" {
                        if let Some(stem) = path.file_stem() {
                            fonts.insert(stem.to_string_lossy().to_string());
                        }
                    }
                }
            }
        }
    }
    let mut result: Vec<String> = fonts.into_iter().collect();
    result.sort();
    result
}

/* ==================================================================
 * 作业持久化
 * ------------------------------------------------------------------
 * 每布置一条作业就在数据目录的 homework 子目录里存一份 json：
 *   <应用数据目录>/homework/2026-12-26 14:51:33 -1.json
 *
 * 规则：
 *   - 文件名 =「存档日期 存档时间 -当天第几份.json」，
 *     每次保存（新增或修改）都另存一份，当天的份数序号往后排；
 *   - 同一条作业（id 相同）当天可能有多个版本，读的时候只取最新的一份，
 *     展示顺序按它当天第一次出现的顺序排；
 *   - 过了零点，主界面自动清空，但旧文件保留存档。
 * ================================================================== */

/// 一条作业在磁盘上的记录：一份 json 对应一条作业的一个版本
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct HomeworkRecord {
    /// 作业 id：同一条作业无论改几次都是同一个 id
    pub id: String,
    /// 科目
    pub subject: String,
    /// 作业类型（字段名就叫 type）
    #[serde(rename = "type")]
    pub kind: String,
    /// 富文本 HTML
    pub html: String,
    /// 纯文本
    pub text: String,
    /// 存档日期（本地时间）yyyy-mm-dd
    #[serde(default)]
    pub date: String,
    /// 存档时间（本地时间）hh:mm:ss
    #[serde(default)]
    pub time: String,
    /// 当天第几份（同一天里序号越大越新）
    #[serde(default)]
    pub seq: u32,
    /// 是否已被删除（文件还在，只是当天不再显示，可以撤销）
    #[serde(default)]
    pub deleted: bool,
    /// 所在文件名（含 .json）
    #[serde(default)]
    pub file_name: String,
}

/// 某一天的作业板
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct HomeworkDay {
    /// 这一天的日期 yyyy-mm-dd
    pub date: String,
    /// 当天的作业（按布置先后排好）
    pub items: Vec<HomeworkRecord>,
}

/* ==================================================================
 * 数据目录
 * ------------------------------------------------------------------
 * 用户定的存储标准：
 *   <平台数据根>/data/
 *     config.json      应用配置
 *     homeworks/       每条作业一份 json
 *
 * 平台数据根：
 *   Windows     —— 应用所在目录（exe 旁边）
 *   macOS/Linux —— 系统应用数据目录
 *                  macOS: ~/Library/Application Support/<bundle-id>
 *                  Linux: ~/.local/share/<bundle-id>（或 $XDG_DATA_HOME）
 * ================================================================== */

/// 平台数据根目录
#[cfg(target_os = "windows")]
fn platform_data_root(app: &AppHandle) -> Result<PathBuf, String> {
    /* Windows：放在应用所在目录（exe 旁边），data 就在它下面 */
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let dir = dir.to_path_buf();
            /* 装在 Program Files 之类不可写的地方，就退回系统应用数据目录 */
            if fs::create_dir_all(&dir).is_ok() && dir_writable(&dir) {
                return Ok(dir);
            }
            eprintln!("应用目录不可写，数据改存到系统应用数据目录：{}", dir.display());
        }
    }
    app.path()
        .app_data_dir()
        .map_err(|e| format!("取不到应用数据目录：{e}"))
}

/// 平台数据根目录
#[cfg(not(target_os = "windows"))]
fn platform_data_root(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|e| format!("取不到应用数据目录：{e}"))
}

/// 目录能不能写：试着建一个临时文件
#[cfg(target_os = "windows")]
fn dir_writable(dir: &Path) -> bool {
    let probe = dir.join(".write-probe");
    match fs::write(&probe, b"") {
        Ok(()) => {
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

/// 数据目录：<平台数据根>/data
fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = platform_data_root(app)?.join("data");
    fs::create_dir_all(&dir).map_err(|e| format!("创建数据目录失败：{e}"))?;
    Ok(dir)
}

/// 作业目录：<数据目录>/homeworks
fn homeworks_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = data_dir(app)?.join("homeworks");
    fs::create_dir_all(&dir).map_err(|e| format!("创建作业目录失败：{e}"))?;
    Ok(dir)
}

/// 配置文件：<数据目录>/config.json
fn config_file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("config.json"))
}

/// 应用配置（data/config.json）
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct AppConfig {
    /// 配置版本
    pub version: u32,
    /// 开机自启
    pub auto_launch: bool,
    /// 调色板
    pub palette: String,
    /// 作业显示缩放（百分比）
    pub scale: u32,
    /// 信息显示空间里四张卡片的顺序（存卡片 id）
    pub info_order: Vec<String>,
    /// 信息显示空间里当前高亮的卡片 id（同一时刻只有一张）
    pub info_selected: String,
    /// 每张信息卡片自己的设置：{ 卡片 id: { 设置项 id: 值 } }
    pub info_options: serde_json::Value,
    /// 更新通道：stable 正式版 / beta 测试版 / nightly
    pub update_channel: String,
    /// 上次检查更新的时间（本地时间 yyyy/mm/dd hh:mm）
    pub last_update_check: String,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            version: 1,
            auto_launch: false,
            palette: "purple".to_string(),
            scale: 100,
            info_order: Vec::new(),
            info_selected: String::new(),
            info_options: serde_json::Value::Object(serde_json::Map::new()),
            update_channel: "stable".to_string(),
            last_update_check: String::new(),
        }
    }
}

/// 旧版目录：<应用数据目录>/homework —— 迁移到新目录用
fn legacy_homeworks_dir(app: &AppHandle) -> Option<PathBuf> {
    let base = app.path().app_data_dir().ok()?;
    let dir = base.join("homework");
    if dir.is_dir() {
        Some(dir)
    } else {
        None
    }
}

/// 把旧目录里的作业文件搬到新目录
fn migrate_legacy_homeworks(app: &AppHandle, homeworks: &Path) {
    let Some(legacy) = legacy_homeworks_dir(app) else {
        return;
    };
    let Ok(entries) = fs::read_dir(&legacy) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        let Some(name) = path.file_name() else { continue };
        let target = homeworks.join(name);
        if target.exists() {
            continue;
        }
        /* 跨设备时 rename 会失败，退化成复制 */
        if fs::rename(&path, &target).is_err() {
            let _ = fs::copy(&path, &target);
        }
    }
}

/// 启动时把目录结构准备好：data / homeworks / config.json
fn ensure_layout(app: &AppHandle) -> Result<PathBuf, String> {
    let homeworks = homeworks_dir(app)?;
    migrate_legacy_homeworks(app, &homeworks);
    let cfg = config_file(app)?;
    if !cfg.exists() {
        let text = serde_json::to_string_pretty(&AppConfig::default()).map_err(|e| e.to_string())?;
        fs::write(&cfg, text).map_err(|e| format!("写入配置文件失败：{e}"))?;
    }
    Ok(data_dir(app)?)
}

/// 读配置（没有就补一份默认的）
#[tauri::command]
fn config_load(app: AppHandle) -> Result<AppConfig, String> {
    let path = config_file(&app)?;
    if !path.exists() {
        ensure_layout(&app)?;
    }
    let Ok(text) = fs::read_to_string(&path) else {
        return Ok(AppConfig::default());
    };
    Ok(serde_json::from_str(&text).unwrap_or_default())
}

/// 写配置
#[tauri::command]
fn config_save(app: AppHandle, config: AppConfig) -> Result<AppConfig, String> {
    let path = config_file(&app)?;
    let text = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    fs::write(&path, text).map_err(|e| format!("写入配置文件失败：{e}"))?;
    Ok(config)
}

/// 文件名里的冒号在 Windows 上非法，别的平台按原样保留
fn safe_file_name(name: &str) -> String {
    if cfg!(target_os = "windows") {
        name.chars()
            .map(|c| if "<>:\"/\\|?*".contains(c) { '-' } else { c })
            .collect()
    } else {
        name.to_string()
    }
}

/// 读出目录里所有作业文件，按「日期 + 序号」排好
fn read_records(dir: &Path) -> Vec<HomeworkRecord> {
    let mut out: Vec<HomeworkRecord> = Vec::new();
    let Ok(entries) = fs::read_dir(dir) else {
        return out;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        let Ok(text) = fs::read_to_string(&path) else {
            continue;
        };
        match serde_json::from_str::<HomeworkRecord>(&text) {
            Ok(mut rec) => {
                /* 以磁盘上的真实文件名为准 */
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    rec.file_name = name.to_string();
                }
                out.push(rec);
            }
            Err(e) => eprintln!("跳过读不懂的作业文件 {path:?}：{e}"),
        }
    }
    out.sort_by(|a, b| a.date.cmp(&b.date).then(a.seq.cmp(&b.seq)));
    out
}

/// 读某天的作业板：同一条作业当天存了多份时，只留最新的一份
fn load_day(dir: &Path, date: &str) -> HomeworkDay {
    let all = read_records(dir);

    /* 同一条作业当天可能存了多份（改一次存一份），取序号最大的那份 */
    let mut latest: HashMap<String, HomeworkRecord> = HashMap::new();
    for rec in all.iter().filter(|r| r.date == date) {
        match latest.get(&rec.id) {
            Some(old) if old.seq >= rec.seq => {}
            _ => {
                latest.insert(rec.id.clone(), rec.clone());
            }
        }
    }
    let mut items: Vec<HomeworkRecord> = latest.into_values().collect();

    /* 展示顺序：按这条作业当天第一次出现的序号排，
       这样改过的作业不会因为存了新版本而掉到列表末尾 */
    let mut first_seq: HashMap<String, u32> = HashMap::new();
    for rec in all.iter().filter(|r| r.date == date) {
        first_seq
            .entry(rec.id.clone())
            .and_modify(|seq| {
                if rec.seq < *seq {
                    *seq = rec.seq
                }
            })
            .or_insert(rec.seq);
    }
    items.sort_by_key(|r| first_seq.get(&r.id).copied().unwrap_or(r.seq));

    /* 被删掉的（文件留着，可以撤销）不显示 */
    items.retain(|r| !r.deleted);

    HomeworkDay {
        date: date.to_string(),
        items,
    }
}

/// 存一条作业：每次保存都另存一份新的 json（当天加一份）
fn save_record(dir: &Path, record: HomeworkRecord) -> Result<HomeworkRecord, String> {
    let all = read_records(dir);

    let mut rec = record;
    /* 当天已经存了几份，新的一份排在后面 */
    rec.seq = all
        .iter()
        .filter(|r| r.date == rec.date)
        .map(|r| r.seq)
        .max()
        .unwrap_or(0)
        + 1;
    rec.file_name = format!("{} {} -{}.json", rec.date, rec.time, rec.seq);

    let file_name = safe_file_name(&rec.file_name);
    let path = dir.join(&file_name);
    let json = serde_json::to_string_pretty(&rec).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| format!("写入作业文件失败：{e}"))?;

    rec.file_name = file_name;
    Ok(rec)
}

/// 删掉一条作业：它的所有版本文件一起删
fn delete_by_id(dir: &Path, id: &str) -> usize {
    let all = read_records(dir);
    let mut removed = 0usize;
    for rec in all.iter().filter(|r| r.id == id) {
        let path = dir.join(safe_file_name(&rec.file_name));
        match fs::remove_file(&path) {
            Ok(()) => removed += 1,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => eprintln!("删不掉作业文件 {path:?}：{e}"),
        }
    }
    removed
}

/// 把一批作业记录重写回磁盘
fn rewrite_records(dir: &Path, records: Vec<HomeworkRecord>) -> Result<usize, String> {
    let mut n = 0usize;
    for rec in records.iter() {
        let path = dir.join(safe_file_name(&rec.file_name));
        let json = serde_json::to_string_pretty(rec).map_err(|e| e.to_string())?;
        fs::write(&path, json).map_err(|e| format!("写入作业文件失败：{e}"))?;
        n += 1;
    }
    Ok(n)
}

/// 标记一条作业为已删除：文件留着，当天不再显示，可以撤销
fn set_deleted(dir: &Path, id: &str, deleted: bool) -> Result<usize, String> {
    let mut all = read_records(dir);
    all.iter_mut()
        .filter(|r| r.id == id)
        .for_each(|r| r.deleted = deleted);
    rewrite_records(dir, all.into_iter().filter(|r| r.id == id).collect())
}

/// 标记删除（文件还在，可以撤销）
#[tauri::command]
fn homework_hide(app: AppHandle, id: String) -> Result<usize, String> {
    let dir = homeworks_dir(&app)?;
    set_deleted(&dir, &id, true)
}

/// 撤销删除
#[tauri::command]
fn homework_restore(app: AppHandle, id: String) -> Result<usize, String> {
    let dir = homeworks_dir(&app)?;
    set_deleted(&dir, &id, false)
}

/// 读某天的作业板
#[tauri::command]
fn homework_load_today(app: AppHandle, date: String) -> Result<HomeworkDay, String> {
    let dir = homeworks_dir(&app)?;
    Ok(load_day(&dir, &date))
}

/// 存一条作业
#[tauri::command]
fn homework_save(app: AppHandle, record: HomeworkRecord) -> Result<HomeworkRecord, String> {
    let dir = homeworks_dir(&app)?;
    save_record(&dir, record)
}

/// 删掉一条作业
#[tauri::command]
fn homework_delete(app: AppHandle, id: String) -> Result<usize, String> {
    let dir = homeworks_dir(&app)?;
    Ok(delete_by_id(&dir, &id))
}

/// 更新通道对应的清单地址（latest.json）
const MANIFEST_STABLE: &str =
    "https://github.com/SECTL/AssignSticker-2/releases/latest/download/latest.json";
const MANIFEST_BETA: &str =
    "https://github.com/SECTL/AssignSticker-2/releases/download/beta/latest.json";
const MANIFEST_NIGHTLY: &str =
    "https://github.com/SECTL/AssignSticker-2/releases/download/nightly/latest.json";

/// 按通道取清单地址
fn manifest_url(channel: &str) -> &str {
    match channel {
        "beta" => MANIFEST_BETA,
        "nightly" => MANIFEST_NIGHTLY,
        _ => MANIFEST_STABLE,
    }
}

/// 查到的更新信息
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    /// 新版本号
    pub version: String,
    /// 当前版本号
    pub current_version: String,
    /// 更新说明（release 的正文）
    pub notes: Option<String>,
    /// 发布时间
    pub date: Option<String>,
}

/// 下载进度（发给前端）
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
    /// "download" 下载中 / "install" 正在部署
    pub phase: String,
    /// 已下载字节
    pub downloaded: u64,
    /// 总字节（不知道时是 None）
    pub total: Option<u64>,
}

/// 按通道检查有没有新版本
#[tauri::command]
async fn updater_check(app: AppHandle, channel: String) -> Result<Option<UpdateInfo>, String> {
    let url = manifest_url(&channel);
    let endpoint = url.parse::<tauri::Url>().map_err(|e| e.to_string())?;
    let updater = app
        .updater_builder()
        .endpoints(vec![endpoint])
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?;
    let update = updater.check().await.map_err(|e| e.to_string())?;
    Ok(update.map(|u| UpdateInfo {
        version: u.version,
        current_version: u.current_version,
        notes: u.body,
        date: u.date.map(|d| {
            format!(
                "{:04}-{:02}-{:02} {:02}:{:02}",
                d.year(),
                u8::from(d.month()),
                d.day(),
                d.hour(),
                d.minute()
            )
        }),
    }))
}

/// 下载并安装更新，进度通过 updater://progress 事件报给前端
#[tauri::command]
async fn updater_install(app: AppHandle, channel: String) -> Result<(), String> {
    let url = manifest_url(&channel);
    let endpoint = url.parse::<tauri::Url>().map_err(|e| e.to_string())?;
    let updater = app
        .updater_builder()
        .endpoints(vec![endpoint])
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?;
    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Err("没有可安装的新版本".to_string());
    };

    let handle = app.clone();
    let mut downloaded: u64 = 0;
    let handle2 = app.clone();
    update
        .download_and_install(
            move |chunk, total| {
                downloaded += chunk as u64;
                let _ = handle.emit(
                    "updater://progress",
                    UpdateProgress {
                        phase: "download".to_string(),
                        downloaded,
                        total,
                    },
                );
            },
            move || {
                let _ = handle2.emit(
                    "updater://progress",
                    UpdateProgress {
                        phase: "install".to_string(),
                        downloaded: 0,
                        total: None,
                    },
                );
            },
        )
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// 作业数据目录的路径（设置页「本地存储」用得上）
#[tauri::command]
fn data_dir_path(app: AppHandle) -> Result<String, String> {
    Ok(data_dir(&app)?.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 测试用的作业记录
    fn rec(id: &str, date: &str, time: &str, text: &str) -> HomeworkRecord {
        HomeworkRecord {
            id: id.to_string(),
            subject: "语文".to_string(),
            kind: "书面作业".to_string(),
            html: format!("<p>{text}</p>"),
            text: text.to_string(),
            date: date.to_string(),
            time: time.to_string(),
            seq: 0,
            deleted: false,
            file_name: String::new(),
        }
    }

    /// 在 crate 的 target 目录下开一个独立文件夹当数据目录。
    /// 每次跑用带时间戳的新目录：旧目录里残留的文件会让序号接下去，
    /// 测试就不能重复跑了。
    fn test_dir(name: &str) -> PathBuf {
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .expect("取不到当前时间")
            .as_nanos();
        let dir = std::env::current_dir()
            .expect("取不到当前目录")
            .join("target")
            .join("homework-test")
            .join(format!("{name}-{stamp}"));
        let _ = fs::create_dir_all(&dir);
        dir
    }

    #[test]
    fn 存进去的文件名带日期时间与当天份数() {
        let dir = test_dir("naming");
        let saved = save_record(&dir, rec("a1", "2026-12-26", "14:51:33", "第一题")).unwrap();
        assert_eq!(saved.file_name, "2026-12-26 14:51:33 -1.json");
        assert_eq!(saved.seq, 1);
        assert!(dir.join(&saved.file_name).exists());

        /* 当天再存两份，序号往后排 */
        let saved2 = save_record(&dir, rec("a2", "2026-12-26", "15:02:00", "第二题")).unwrap();
        assert_eq!(saved2.file_name, "2026-12-26 15:02:00 -2.json");
        let saved3 = save_record(&dir, rec("a3", "2026-12-26", "15:03:00", "第三题")).unwrap();
        assert_eq!(saved3.file_name, "2026-12-26 15:03:00 -3.json");

        /* 换一天，序号从头开始 */
        let saved4 = save_record(&dir, rec("a4", "2026-12-27", "09:00:00", "昨天的")).unwrap();
        assert_eq!(saved4.file_name, "2026-12-27 09:00:00 -1.json");
    }

    #[test]
    fn 读出来只认当天且同一条作业只留最新版本() {
        let dir = test_dir("load");
        save_record(&dir, rec("a1", "2026-12-26", "14:00:00", "原稿")).unwrap();
        save_record(&dir, rec("a2", "2026-12-26", "14:30:00", "另一条")).unwrap();
        /* 同一条作业改一次：当天多一份 */
        save_record(&dir, rec("a1", "2026-12-26", "16:00:00", "改过的")).unwrap();
        /* 昨天的一份 */
        save_record(&dir, rec("a3", "2026-12-25", "10:00:00", "昨天的")).unwrap();

        let day = load_day(&dir, "2026-12-26");
        assert_eq!(day.items.len(), 2);
        /* a1 只出现一次，内容是最新那版 */
        let a1 = day.items.iter().find(|r| r.id == "a1").unwrap();
        assert_eq!(a1.text, "改过的");
        /* 展示顺序按当天第一次出现的顺序：a1 在 a2 前面 */
        assert_eq!(day.items[0].id, "a1");
        assert_eq!(day.items[1].id, "a2");

        /* 昨天的那天，只读得到昨天自己的 */
        let yesterday = load_day(&dir, "2026-12-25");
        assert_eq!(yesterday.items.len(), 1);
        assert_eq!(yesterday.items[0].text, "昨天的");
    }

    #[test]
    fn 删一条作业会把它的所有版本都删掉() {
        let dir = test_dir("delete");
        let a = save_record(&dir, rec("a1", "2026-12-26", "14:00:00", "原稿")).unwrap();
        let b = save_record(&dir, rec("a1", "2026-12-26", "16:00:00", "改过的")).unwrap();
        save_record(&dir, rec("a2", "2026-12-26", "14:30:00", "另一条")).unwrap();

        let removed = delete_by_id(&dir, "a1");
        assert_eq!(removed, 2);
        assert!(!dir.join(&a.file_name).exists());
        assert!(!dir.join(&b.file_name).exists());
        /* 别的作业还在 */
        assert_eq!(load_day(&dir, "2026-12-26").items.len(), 1);
    }

    #[test]
    fn 配置里的卡片顺序能存能取() {
        let cfg = AppConfig {
            info_order: vec!["quote".to_string(), "weather".to_string()],
            ..AppConfig::default()
        };
        let text = serde_json::to_string_pretty(&cfg).unwrap();
        /* 字段名对前端是 camelCase */
        assert!(text.contains("\"infoOrder\""), "字段名不对：{text}");
        let back: AppConfig = serde_json::from_str(&text).unwrap();
        assert_eq!(back.info_order, cfg.info_order);

        /* 老配置文件没有这个字段也能读 */
        let old: AppConfig = serde_json::from_str("{\"version\":1,\"scale\":100}").unwrap();
        assert!(old.info_order.is_empty());
        assert_eq!(old.scale, 100);
    }

    #[test]
    fn 标记删除后当天不显示_撤销后回来() {        let dir = test_dir("undo");
        save_record(&dir, rec("a1", "2026-12-26", "14:00:00", "要删的")).unwrap();
        save_record(&dir, rec("a2", "2026-12-26", "14:30:00", "另一条")).unwrap();

        /* 标记删除：文件还在，但当天列表里没有了 */
        assert_eq!(set_deleted(&dir, "a1", true).unwrap(), 1);
        let day = load_day(&dir, "2026-12-26");
        assert_eq!(day.items.len(), 1);
        assert_eq!(day.items[0].text, "另一条");
        /* 文件没被删掉 */
        assert_eq!(read_records(&dir).len(), 2);

        /* 撤销：又回来了 */
        assert_eq!(set_deleted(&dir, "a1", false).unwrap(), 1);
        let day = load_day(&dir, "2026-12-26");
        assert_eq!(day.items.len(), 2);
        assert_eq!(day.items[0].text, "要删的");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        /* 应用更新：检查新版本、下载并安装 */
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            /* 启动就把 data / homeworks / config.json 准备好 */
            if let Err(e) = ensure_layout(app.handle()) {
                eprintln!("准备数据目录失败：{e}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            get_system_fonts,
            homework_load_today,
            homework_save,
            homework_hide,
            homework_restore,
            homework_delete,
            data_dir_path,
            config_load,
            config_save,
            updater_check,
            updater_install
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
