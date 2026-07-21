import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const { chromium } = await import("file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs");
const 目录 = dirname(fileURLToPath(import.meta.url));
const [机械手, 空间站, 无人机] = await Promise.all(["八轴机械手项目-EightAxisRobotProject.json", "环形空间站项目-RingStationProject.json", "无人机厂房巡检项目-DroneFactoryInspectionProject.json"].map(文件 => readFile(join(目录, 文件), "utf8").then(JSON.parse)));
const 浏览器 = await chromium.launch({ channel: "msedge", headless: false });
const 结果 = { 时间: new Date().toISOString(), 错误: [], 顺序: [] };
try {
  const 页面 = await 浏览器.newPage({ viewport: { width: 1200, height: 760 } });
  页面.on("pageerror", 错误 => 结果.错误.push(错误.message));
  页面.on("console", 消息 => { if (消息.type() === "error") 结果.错误.push(消息.text()); });
  await 页面.goto(pathToFileURL(join(目录, "无人机厂房巡检演示-DroneFactoryInspectionDemo.html")).href);
  await 页面.waitForFunction(() => Boolean(window.三维任务));
  for (const 项目 of [机械手, 空间站, 无人机]) {
    const 状态 = await 页面.evaluate(数据 => { window.三维任务.加载项目(数据); return window.三维任务.获取状态(); }, 项目);
    if (状态.项目类型 !== 项目.项目类型) throw new Error(`跨类型加载失败：${项目.项目类型}`);
    结果.顺序.push({ 类型: 状态.项目类型, 关节数: Object.keys(状态.关节角度).length, 参数数: Object.keys(状态.参数).length });
  }
  if (结果.错误.length) throw new Error(结果.错误.join("；"));
} finally { await 浏览器.close(); await writeFile(join(目录, "跨类型加载验收结果-CrossTypeLoadingAcceptance.json"), `${JSON.stringify(结果, null, 2)}\n`, "utf8"); }
console.log(JSON.stringify(结果, null, 2));
