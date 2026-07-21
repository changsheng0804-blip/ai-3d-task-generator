import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import("file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs");
const 目录 = dirname(fileURLToPath(import.meta.url));
const 浏览器 = await chromium.launch({
  channel: "msedge",
  headless: false,
  args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion"]
});

const 任务 = [
  {
    文件: "环形空间站演示-RingStationDemo.html",
    名称: "环形空间站",
    英文: "RingStation",
    运动按钮: "正常运行"
  },
  {
    文件: "八轴机械手演示-EightAxisRobotDemo.html",
    名称: "八轴机械手",
    英文: "EightAxisRobot",
    运动按钮: "能源核心更换任务"
  }
];

for (const 任务项 of 任务) {
  const 页面 = await 浏览器.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await 页面.goto(pathToFileURL(join(目录, 任务项.文件)).href, { waitUntil: "load" });
  await 页面.waitForFunction(() => window.三维装配?.获取状态().帧率 >= 30, null, { timeout: 15000 });
  for (const [按钮名, 中文视角, 英文视角] of [["整体", "整体视角", "Overall"], ["正面", "正面视角", "Front"], ["顶部", "顶部视角", "Top"]]) {
    await 页面.getByRole("button", { name: 按钮名, exact: true }).click();
    await 页面.waitForTimeout(650);
    await 页面.screenshot({ path: join(目录, `${任务项.名称}${中文视角}-${任务项.英文}${英文视角}.png`), fullPage: true });
  }
  await 页面.getByRole("button", { name: "整体", exact: true }).click();
  if (任务项.名称 === "八轴机械手") await 页面.locator('[data-parameter="运动速度"]').evaluate(输入 => { 输入.value = "2"; 输入.dispatchEvent(new Event("input", { bubbles: true })); });
  await 页面.getByRole("button", { name: 任务项.运动按钮, exact: true }).click();
  await 页面.waitForTimeout(任务项.名称 === "八轴机械手" ? 5500 : 1200);
  await 页面.screenshot({ path: join(目录, `${任务项.名称}运动状态-${任务项.英文}Motion.png`), fullPage: true });
  if (任务项.名称 === "八轴机械手") {
    await 页面.getByRole("button", { name: "重置", exact: true }).click();
    await 页面.getByRole("button", { name: "整体", exact: true }).click();
    await 页面.waitForTimeout(500);
    await 页面.locator("canvas").evaluate(画布 => 画布.dispatchEvent(new WheelEvent("wheel", { deltaY: 5000, bubbles: true, cancelable: true })));
    await 页面.waitForTimeout(300);
    await 页面.screenshot({ path: join(目录, "八轴机械手远景测试-EightAxisRobotLongRange.png"), fullPage: true });
  }
  await 页面.close();
  console.log(`已生成：${任务项.名称}四种视觉检查截图`);
}

await 浏览器.close();
