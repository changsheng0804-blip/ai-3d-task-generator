import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import("file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs");
const 目录 = dirname(fileURLToPath(import.meta.url));
const 浏览器 = await chromium.launch({
  channel: "msedge",
  headless: false,
  args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion"]
});
const 页面 = await 浏览器.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await 页面.goto(pathToFileURL(join(目录, "环形空间站演示-RingStationDemo.html")).href);
await 页面.waitForFunction(() => window.三维装配?.获取状态().帧率 > 0);
await 页面.waitForTimeout(2200);
const 高画质 = await 页面.evaluate(() => window.三维装配.获取状态().帧率);
await 页面.getByRole("button", { name: "高画质" }).click();
await 页面.waitForTimeout(2200);
const 低耗模式 = await 页面.evaluate(() => window.三维装配.获取状态().帧率);
const 图形信息 = await 页面.evaluate(() => {
  const gl = document.querySelector("canvas").getContext("webgl2");
  const 扩展 = gl.getExtension("WEBGL_debug_renderer_info");
  return {
    设备像素比: devicePixelRatio,
    绘图尺寸: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    渲染器: 扩展 ? gl.getParameter(扩展.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  };
});
console.log(JSON.stringify({ 高画质, 低耗模式, 图形信息 }, null, 2));
await 浏览器.close();
