/**
 * 写入版本号
 * ------------------------------------------------------------------
 * Tauri CLI v2 没有 `tauri version` 子命令，所以自己改：
 *   src-tauri/tauri.conf.json  的 version（打包与更新判断用这个）
 *   src-tauri/Cargo.toml       的 [package] version（crate 版本）
 *
 * 用法：node .github/scripts/set-version.mjs 0.2.0-nightly.20261226220000
 */
import { readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2];
if (!version) {
  console.error("用法：node set-version.mjs <版本号>");
  process.exit(1);
}
if (!/^\d+\.\d+\.\d+/.test(version)) {
  console.error(`版本号不像样：${version}`);
  process.exit(1);
}

/* tauri.conf.json：只替换第一个 version 字段，其余格式保持原样 */
const confPath = "src-tauri/tauri.conf.json";
const conf = readFileSync(confPath, "utf8");
const nextConf = conf.replace(/("version"\s*:\s*)"[^"]*"/, `$1"${version}"`);
if (nextConf === conf) {
  console.error(`没在 ${confPath} 里找到 version 字段`);
  process.exit(1);
}
writeFileSync(confPath, nextConf);

/* Cargo.toml：只替换 [package] 里的那一个 version（行首的） */
const cargoPath = "src-tauri/Cargo.toml";
const cargo = readFileSync(cargoPath, "utf8");
const nextCargo = cargo.replace(/^version\s*=\s*"[^"]*"/m, `version = "${version}"`);
if (nextCargo === cargo) {
  console.error(`没在 ${cargoPath} 里找到 version 字段`);
  process.exit(1);
}
writeFileSync(cargoPath, nextCargo);

console.log(`版本号已设为 ${version}`);
