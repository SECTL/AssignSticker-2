请帮我为这个项目编写**Github Actions工作流**，并且参考 GitHub 官方**最新文档**  
我需要以下产物

| Windows         | x86        | arm64          | x64 |
| --------------- | ---------- | -------------- | --- |
| macOS           | x86(intel) | apple sillicon | -   |
| Linux(deb rpm ) | x86        | arm64          | x64 |

注意事项：

- 当 GitHub actions 工作流运行成功时，则自动发行到 releases，使用 changelog.md。
- 一旦提交则自动启动构建
-


---

## 实现（已落地）

| 文件 | 触发 | 产物挂到哪 |
|---|---|---|
| `.github/workflows/release.yml` | 推 `v*` tag | 按版本号的正式/预发布 release |
| `.github/workflows/nightly.yml` | 推 `main`（+ 每天定时、手动） | 滚动 release「nightly」 |

两个工作流都用同一套矩阵，并且**构建成功即自动发行**（`releaseDraft: false`），
发布说明取自仓库根目录的 `CHANGELOG.md`。

### 产物矩阵对照

| | x86（32 位） | arm64 | x64 |
|---|---|---|---|
| Windows | ❌ Tauri v2 不产出 32 位 Windows 包 | ✅ `windows-11-arm` | ✅ `windows-latest` |
| macOS | —（Intel 即 x64） | ✅ `macos-latest` | ✅ `macos-latest --target x86_64-apple-darwin` |
| Linux（deb + rpm + AppImage） | ⚠️ 见下方说明 | ✅ `ubuntu-22.04-arm` | ✅ `ubuntu-22.04` |

- **Windows 32 位**：Tauri v2 已不支持 `i686-pc-windows-msvc`，装不出 32 位安装包，这条只能放弃。
- **Linux 32 位（i686）**：Tauri 支持这个 target，但 GitHub 没有 i686 runner，
  得在 x64 上交叉编译，还得装一堆 32 位依赖（`dpkg --add-architecture i386` +
  `libwebkit2gtk-4.1-dev:i386` 等），而且 AppImage 打包工具对 i686 已不维护。
  真要做，建议单独加一个 job 并加 `continue-on-error: true`，别挡住正式发版。

### 仓库 Secrets

| Secret | 内容 |
|---|---|
| `GITHUB_TOKEN` | 内置即可 |
| `TAURI_SIGNING_PRIVATE_KEY` | `~/.tauri/assignlite.key` 的**内容** |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | 私钥密码（本项目生成时留空） |

公钥已写进 `src-tauri/tauri.conf.json` 的 `plugins.updater.pubkey` ✓。

### 三条更新通道

| 通道 | 清单地址 |
|---|---|
| 正式版 | `https://github.com/SECTL/AssignSticker-2/releases/latest/download/latest.json` |
| 测试版 | `https://github.com/SECTL/AssignSticker-2/releases/download/beta/latest.json` |
| nightly | `https://github.com/SECTL/AssignSticker-2/releases/download/nightly/latest.json` |

- 正式通道不用管：GitHub 的 `releases/latest` 本身不返回预发布 ✓
- 测试通道：`release.yml` 最后一步把该次发布的 `latest.json` 覆盖到滚动 release「beta」✓
- nightly：滚动 release「nightly」每次重建，地址不变 ✓（重建是为了不让产物越攒越多）

### 发版步骤

```bash
# 正式版
npm run tauri version 0.2.0
git add -A && git commit -m "release: v0.2.0"
git tag v0.2.0 && git push origin main --tags

# 测试版
npm run tauri version 0.2.0-beta.1
git add -A && git commit -m "release: v0.2.0-beta.1"
git tag v0.2.0-beta.1 && git push origin main --tags
```

### 坑

1. **nightly 版本号必须大于当前正式版**：客户端用 semver 比 `清单版本 > 当前版本`，
   所以 nightly 要用「下一个次版本号」打头（0.1.0 → 0.2.0-nightly.xxx）✓
2. **滚动 release「nightly」必须标 pre-release**，否则正式通道会选到它 ✓
3. **`npm run tauri version` 会同时改 `tauri.conf.json` 和 `Cargo.toml`**，别只改一处 ✓
4. **Windows arm64 / Linux arm64 的 runner 只有公开仓库免费**，私有仓库要付费分钟数 ✓
