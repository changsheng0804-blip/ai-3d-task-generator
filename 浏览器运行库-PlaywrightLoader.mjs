import { access } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Windows 下的 Codex 自带浏览器库可直接驱动已安装的 Edge；其余环境使用 npm 依赖。
const Codex库路径 = "C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs";
let 模块地址 = process.env.PLAYWRIGHT_MODULE || "playwright";
if (!process.env.PLAYWRIGHT_MODULE && process.platform === "win32") {
  try { await access(Codex库路径); 模块地址 = pathToFileURL(Codex库路径).href; } catch {}
}
export const { chromium } = await import(模块地址);
