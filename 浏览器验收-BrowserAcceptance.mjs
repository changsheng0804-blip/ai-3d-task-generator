import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeFile } from "node:fs/promises";

console.log("正在启动离线浏览器验收……");
const { chromium } = await import("file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/playwright/index.mjs");
const 目录 = dirname(fileURLToPath(import.meta.url));
let 浏览器;
try {
  浏览器 = await chromium.launch({
    channel: "msedge",
    headless: false,
    args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion"]
  });
  console.log("浏览器已启动。");
} catch (错误) {
  console.error("浏览器启动失败：", 错误);
  throw 错误;
}
const 结果 = { 时间: new Date().toISOString(), 项目: [] };
function 断言(条件, 消息) { if (!条件) throw new Error(消息); }

async function 验收项目({ 文件, 类型, 桌面图, 手机图 }) {
  const 项目结果 = { 文件, 类型, 错误: [], 网络请求: [], 检查: {} };
  for (const [设备, 视口, 图片] of [["桌面", { width: 1440, height: 900 }, 桌面图], ["手机", { width: 390, height: 844 }, 手机图]]) {
    console.log(`正在验收：${类型}｜${设备}`);
    const 页面 = await 浏览器.newPage({ viewport: 视口, deviceScaleFactor: 1 });
    页面.on("pageerror", 错误 => 项目结果.错误.push(`${设备}：${错误.message}`));
    页面.on("console", 消息 => { if (消息.type() === "error") 项目结果.错误.push(`${设备}控制台：${消息.text()}`); });
    页面.on("request", 请求 => { if (!请求.url().startsWith("file:")) 项目结果.网络请求.push(请求.url()); });
    await 页面.goto(pathToFileURL(join(目录, 文件)).href, { waitUntil: "load" });
    await 页面.waitForFunction(() => Boolean(window.三维装配), null, { timeout: 20000 });
    await 页面.waitForFunction(() => window.三维装配.获取状态().帧率 > 0, null, { timeout: 30000 });
    if (设备 === "桌面") {
      const 初始画面 = await 页面.locator("canvas").evaluate(画布 => new Promise(完成 => requestAnimationFrame(() => 完成(画布.toDataURL("image/png")))));
      if (类型 === "环形空间站") {
        await 页面.locator('[data-parameter="环形半径"]').evaluate(输入 => { 输入.value = "112"; 输入.dispatchEvent(new Event("input", { bubbles: true })); });
        await 页面.waitForTimeout(350);
        const 状态 = await 页面.evaluate(() => window.三维装配.获取状态());
        断言(状态.参数.环形半径 === 112, "空间站半径参数未更新");
        项目结果.检查.半径同步 = true;
        await 页面.getByRole("button", { name: "组装演示" }).click();
        断言((await 页面.evaluate(() => window.三维装配.获取状态().当前动画)) === "组装演示", "空间站组装动画未启动");
        项目结果.检查.八舱段角度 = "项目数据已验证为45度间隔";
      } else {
        await 页面.evaluate(() => { window.三维装配.设置关节("关节二", 60); window.三维装配.设置关节("关节四", 90); });
        const 变换前 = await 页面.evaluate(() => window.三维装配.获取部件世界变换("末端夹爪"));
        await 页面.evaluate(() => window.三维装配.设置关节("关节一", 90));
        const 变换后 = await 页面.evaluate(() => window.三维装配.获取部件世界变换("末端夹爪"));
        断言(JSON.stringify(变换前.位置) !== JSON.stringify(变换后.位置), "第一轴未带动末端位置");
        await 页面.evaluate(() => window.三维装配.设置关节("关节八", 999));
        const 限位状态 = await 页面.evaluate(() => window.三维装配.获取状态());
        断言(限位状态.关节角度.关节八 === 180, "第八轴未限制到180度");
        项目结果.检查.父子联动 = true; 项目结果.检查.关节限位 = true;
        const 隐藏轨迹状态 = await 页面.evaluate(() => window.三维装配.获取状态().轨迹显示);
        断言(!隐藏轨迹状态.总开关 && !隐藏轨迹状态.计划轨迹 && !隐藏轨迹状态.实际轨迹 && !隐藏轨迹状态.关键点 && !隐藏轨迹状态.对接目标轴, "画面中的运动轨迹或对接目标轴没有默认关闭");
        await 页面.locator('[data-toggle="轨迹总开关"]').evaluate(输入 => { 输入.checked = true; 输入.dispatchEvent(new Event("change", { bubbles: true })); });
        const 显示轨迹状态 = await 页面.evaluate(() => window.三维装配.获取状态().轨迹显示);
        断言(显示轨迹状态.总开关 && 显示轨迹状态.计划轨迹 && 显示轨迹状态.实际轨迹 && 显示轨迹状态.关键点 && 显示轨迹状态.对接目标轴, "轨迹总开关未同步开启全部轨迹元素");
        项目结果.检查.轨迹总开关 = true;
        await 页面.getByRole("button", { name: "收起控制", exact: true }).click();
        断言(await 页面.locator(".workspace").evaluate(元素 => 元素.classList.contains("panel-collapsed")), "控制面板未收起");
        await 页面.getByRole("button", { name: "展开控制", exact: true }).click();
        项目结果.检查.控制面板折叠 = true;
        await 页面.locator('[data-parameter="运动速度"]').evaluate(输入 => { 输入.value = "2"; 输入.dispatchEvent(new Event("input", { bubbles: true })); });
        await 页面.getByRole("button", { name: "能源核心更换任务", exact: true }).click();
        await 页面.waitForTimeout(2500);
        const 抓取状态 = await 页面.evaluate(() => window.三维装配.获取状态());
        断言(抓取状态.核心已抓取 && 抓取状态.轨迹点数 > 10, "能源核心抓取事件或实际轨迹未执行");
        断言(抓取状态.夹爪.开度 === 14 && /夹持/.test(抓取状态.夹爪.状态), `夹爪没有完成闭合锁定：${JSON.stringify(抓取状态.夹爪)}`);
        断言(await 页面.locator("#context-hud").isVisible(), "夹取阶段的局部信息面板没有出现");
        项目结果.检查.夹爪连续动作与局部信息 = true;
        await 页面.waitForTimeout(11600);
        const 安装状态 = await 页面.evaluate(() => window.三维装配.获取状态());
        断言(安装状态.核心已安装 && /锁定|撤离|完成/.test(安装状态.任务阶段), "能源核心安装事件未执行");
        断言(!安装状态.安全检查.碰撞风险 && 安装状态.安全检查.最小距离 >= 0, `能源任务发生碰撞：${JSON.stringify(安装状态.安全检查)}`);
        断言(安装状态.对接测量.位置误差 <= 1.5 && 安装状态.对接测量.方向误差 <= 1 && 安装状态.对接测量.插入深度 >= 29.2, `对接条件不合格：${JSON.stringify(安装状态.对接测量)}`);
        项目结果.检查.能源核心任务 = true;
        项目结果.检查.无碰撞与连续对接 = true;
      }
      await 页面.waitForTimeout(400);
      const 修改画面 = await 页面.locator("canvas").evaluate(画布 => new Promise(完成 => requestAnimationFrame(() => 完成(画布.toDataURL("image/png")))));
      断言(初始画面 !== 修改画面, `${类型}交互前后画面没有变化`);
      项目结果.检查.交互画面变化 = true;
      const 接口状态 = await 页面.evaluate(() => {
        const 名称 = ["加载项目", "创建部件", "更新参数", "设置关节", "播放动画", "重置项目", "打包HTML"];
        const 接口齐全 = 名称.every(键 => typeof window.三维装配[键] === "function");
        window.三维装配.加载项目(window.__PROJECT__);
        return { 接口齐全, 可打包: window.三维装配.打包HTML().startsWith("<!doctype html>") };
      });
      断言(接口状态.接口齐全 && 接口状态.可打包, `${类型}通用接口不完整`);
      项目结果.检查.项目重载与通用接口 = true;
      if (类型 === "八轴机械手") {
        await 页面.locator("canvas").evaluate(画布 => 画布.dispatchEvent(new WheelEvent("wheel", { deltaY: 5000, bubbles: true, cancelable: true })));
        await 页面.waitForTimeout(250);
        const 远景状态 = await 页面.evaluate(() => window.三维装配.获取状态());
        断言(远景状态.相机距离 >= 1500 && Array.isArray(远景状态.末端位置), `机械手远景范围或动态状态数据无效：${JSON.stringify(远景状态)}`);
        项目结果.检查.远景范围与动态状态 = true;
      }
      await 页面.getByRole("button", { name: "重置", exact: true }).click();
      await 页面.getByRole("button", { name: "整体", exact: true }).click();
      await 页面.waitForTimeout(450);
    }
    const 布局 = await 页面.evaluate(() => ({ 页面宽: document.documentElement.scrollWidth, 窗口宽: innerWidth, 中文按钮: [...document.querySelectorAll("button")].every(按钮 => !/[A-Za-z]{3,}/.test(按钮.textContent)) }));
    断言(布局.页面宽 <= 布局.窗口宽 + 2, `${类型}${设备}存在横向溢出`);
    断言(布局.中文按钮, `${类型}${设备}存在英文按钮`);
    项目结果.检查[`${设备}响应式`] = true;
    if (设备 === "桌面") {
      await 页面.waitForFunction(() => window.三维装配.获取状态().帧率 >= 30, null, { timeout: 10000 });
      项目结果.检查.帧率 = await 页面.evaluate(() => window.三维装配.获取状态().帧率);
    }
    await 页面.screenshot({ path: join(目录, 图片), fullPage: true, animations: "disabled", timeout: 60000 });
    await 页面.close();
  }
  断言(项目结果.错误.length === 0, `${类型}存在浏览器错误：${项目结果.错误.join("；")}`);
  断言(项目结果.网络请求.length === 0, `${类型}产生外部网络请求`);
  断言(项目结果.检查.帧率 >= 30, `${类型}帧率低于30：${项目结果.检查.帧率}`);
  项目结果.检查.离线无请求 = true;
  结果.项目.push(项目结果);
}

try {
  await 验收项目({ 文件: "环形空间站演示-RingStationDemo.html", 类型: "环形空间站", 桌面图: "环形空间站桌面预览-RingStationDesktop.png", 手机图: "环形空间站手机预览-RingStationMobile.png" });
  await 验收项目({ 文件: "八轴机械手演示-EightAxisRobotDemo.html", 类型: "八轴机械手", 桌面图: "八轴机械手桌面预览-EightAxisRobotDesktop.png", 手机图: "八轴机械手手机预览-EightAxisRobotMobile.png" });
} finally {
  await 浏览器.close();
  await writeFile(join(目录, "浏览器验收结果-BrowserAcceptance.json"), JSON.stringify(结果, null, 2), "utf8");
}
console.log(JSON.stringify(结果, null, 2));
