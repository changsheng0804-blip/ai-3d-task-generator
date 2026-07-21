import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import("file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs");
const 目录 = dirname(fileURLToPath(import.meta.url));
const 缓存目录 = join(目录, "录像缓存-VideoCache");
const 输出文件 = join(目录, "八轴机械手能源核心任务-EightAxisRobotCoreMission.webm");
await mkdir(缓存目录, { recursive: true });

const 浏览器 = await chromium.launch({
  channel: "msedge",
  headless: false,
  args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion"]
});
const 上下文 = await 浏览器.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 缓存目录, size: { width: 1280, height: 720 } } });
const 页面 = await 上下文.newPage();
await 页面.goto(pathToFileURL(join(目录, "八轴机械手演示-EightAxisRobotDemo.html")).href, { waitUntil: "load" });
await 页面.waitForFunction(() => window.三维装配?.获取状态().帧率 >= 25, null, { timeout: 15000 });
await 页面.getByRole("button", { name: "能源核心更换任务", exact: true }).click();
await 页面.waitForTimeout(31200);
const 录像 = 页面.video();
await 页面.close();
await 录像.saveAs(输出文件);
await 录像.delete();
await 上下文.close();
await 浏览器.close();
console.log(`已生成：${输出文件}`);
