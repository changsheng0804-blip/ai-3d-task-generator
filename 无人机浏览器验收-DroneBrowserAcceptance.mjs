import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeFile } from "node:fs/promises";

const { chromium } = await import("file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs");
const 目录 = dirname(fileURLToPath(import.meta.url));
const 浏览器 = await chromium.launch({ channel: "msedge", headless: false, args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion"] });
const 结果 = { 时间: new Date().toISOString(), 错误: [], 网络请求: [], 检查: {} };
function 断言(条件, 消息) { if (!条件) throw new Error(消息); }

try {
  for (const [设备, 视口, 图片] of [
    ["桌面", { width: 1440, height: 900 }, "无人机厂房巡检桌面预览-DroneFactoryInspectionDesktop.png"],
    ["手机", { width: 390, height: 844 }, "无人机厂房巡检手机预览-DroneFactoryInspectionMobile.png"]
  ]) {
    const 页面 = await 浏览器.newPage({ viewport: 视口, deviceScaleFactor: 1 });
    页面.on("pageerror", 错误 => 结果.错误.push(`${设备}：${错误.message}`));
    页面.on("console", 消息 => { if (消息.type() === "error") 结果.错误.push(`${设备}控制台：${消息.text()}`); });
    页面.on("request", 请求 => { if (!请求.url().startsWith("file:")) 结果.网络请求.push(请求.url()); });
    await 页面.goto(pathToFileURL(join(目录, "无人机厂房巡检演示-DroneFactoryInspectionDemo.html")).href, { waitUntil: "load" });
    await 页面.waitForFunction(() => Boolean(window.三维任务?.获取状态), null, { timeout: 20000 });
    await 页面.waitForFunction(() => window.三维任务.获取状态().帧率 > 0, null, { timeout: 30000 });
    const 初始 = await 页面.evaluate(() => ({ 验证: window.三维任务.验证项目(window.__PROJECT__), 状态: window.三维任务.获取状态(), 规划: window.三维任务.规划任务() }));
    断言(初始.验证.通过, `${设备}项目浏览器验证未通过`);
    断言(初始.规划.观察点.length === 3, `${设备}规划未包含三个观察点`);
    断言(!初始.状态.轨迹显示.总开关 && !初始.状态.轨迹显示.计划轨迹, `${设备}轨迹没有默认关闭`);
    const 布局 = await 页面.evaluate(() => ({ 页面宽: document.documentElement.scrollWidth, 窗口宽: innerWidth, 中文按钮: [...document.querySelectorAll("button")].every(按钮 => !/[A-Za-z]{3,}/.test(按钮.textContent)) }));
    断言(布局.页面宽 <= 布局.窗口宽 + 2, `${设备}存在横向溢出`); 断言(布局.中文按钮, `${设备}存在英文按钮`);
    结果.检查[`${设备}响应式`] = true;
    if (设备 === "桌面") {
      await 页面.evaluate(() => { window.三维任务.设置参数("运动速度", 2); window.三维任务.播放任务("厂房巡检"); });
      await 页面.waitForTimeout(4200);
      await 页面.screenshot({ path: join(目录, 图片), fullPage: true, animations: "disabled" });
      const 运动中 = await 页面.evaluate(() => window.三维任务.获取状态());
      断言(运动中.末端位置?.length === 3 && !运动中.安全检查.碰撞风险, "无人机运动中状态或碰撞检查异常");
      await 页面.waitForFunction(() => window.三维任务.获取状态().任务阶段.includes("任务完成"), null, { timeout: 25000 });
      const 完成 = await 页面.evaluate(() => window.三维任务.获取状态());
      断言(完成.已完成目标 === 3 && 完成.安全检查.最小距离 >= 0, `无人机未安全完成三个巡检点：${JSON.stringify(完成)}`);
      断言(完成.帧率 >= 30, `桌面帧率低于30：${完成.帧率}`);
      结果.检查.任务完成 = true; 结果.检查.无碰撞 = true; 结果.检查.帧率 = 完成.帧率;
    } else await 页面.screenshot({ path: join(目录, 图片), fullPage: true, animations: "disabled" });
    await 页面.close();
  }
  断言(结果.错误.length === 0, `浏览器错误：${结果.错误.join("；")}`);
  断言(结果.网络请求.length === 0, `存在外部网络请求：${结果.网络请求.join("；")}`);
  结果.检查.控制台无错误 = true; 结果.检查.完全离线 = true;
} finally {
  await 浏览器.close();
  await writeFile(join(目录, "无人机浏览器验收结果-DroneBrowserAcceptance.json"), `${JSON.stringify(结果, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(结果, null, 2));
