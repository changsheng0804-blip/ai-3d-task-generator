import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import("file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs");
const 目录 = dirname(fileURLToPath(import.meta.url));
const 浏览器 = await chromium.launch({ channel: "msedge", headless: true });
const 页面 = await 浏览器.newPage({ viewport: { width: 1200, height: 800 } });
await 页面.goto(pathToFileURL(join(目录, "八轴机械手演示-EightAxisRobotDemo.html")).href);
await 页面.waitForFunction(() => window.三维装配?.获取状态().帧率 > 0);

const 候选姿态 = {
  待命: [0, 25, 0, 75, 0, -35, 0, 0],
  取件接近: [-55, 48, -15, 92, 20, -46, 25, 0],
  取件锁定: [-55, 58, -15, 105, 20, -58, 25, 0],
  垂直抬升: [-45, 36, -5, 82, 15, -32, 20, 0],
  检测门前: [-15, 22, 18, 68, -30, -22, 55, 35],
  穿门收束: [12, 38, 42, 112, -55, -66, 85, 70],
  绕障转向: [48, 24, -38, 88, 62, -42, 110, 110],
  安装接近: [72, 44, -55, 103, 78, -60, 125, 145],
  精密插入: [72, 55, -55, 116, 78, -72, 125, 145],
  撤离: [60, 30, -20, 82, 40, -38, 65, 30]
};

const 结果 = await 页面.evaluate(候选 => {
  const 编号 = ["关节一", "关节二", "关节三", "关节四", "关节五", "关节六", "关节七", "关节八"];
  const 输出 = {};
  for (const [名称, 角度] of Object.entries(候选)) {
    编号.forEach((关节, 索引) => window.三维装配.设置关节(关节, 角度[索引]));
    输出[名称] = { 夹爪: window.三维装配.获取部件世界变换("末端夹爪"), 末端位置: window.三维装配.获取状态().末端位置 };
  }
  return 输出;
}, 候选姿态);

console.log(JSON.stringify({ 候选姿态, 结果 }, null, 2));
await 浏览器.close();
