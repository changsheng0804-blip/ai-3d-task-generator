# AI 驱动三维任务生成器

面向非专业用户的本机三维任务演示框架：输入中文任务描述，在受控数据规范内生成场景、部件、运动路线、碰撞检查、中文界面和可离线运行的 HTML。

当前项目不是制造级 CAD，也不承诺真实物理、工业安全认证或任意机械臂逆向运动学。它的目标是让复杂三维任务的结构、约束和过程可以被快速构建、验证和讲清楚。

## 已包含的案例

| 案例 | 执行者 | 重点 |
|---|---|---|
| 环形空间站 | 旋转装配体 | 参数化阵列、半径、分解与旋转 |
| 八轴机械手 | 关节链执行者 | 父子联动、抓取、绕障、精密插入与锁定 |
| 无人机厂房巡检 | 自由移动执行者 | 三维路线、禁入区、巡检停留与安全返回 |

## 先快速体验

1. 双击 `无人机厂房巡检演示-DroneFactoryInspectionDemo.html`、`八轴机械手演示-EightAxisRobotDemo.html` 或 `环形空间站演示-RingStationDemo.html`。
2. 要从中文描述生成任务，请双击 `启动任务生成器-StartTaskGenerator.cmd`。
3. 向导不填写 API 密钥时仍可运行内置样例；填写密钥后才会调用 AI 分析任务。密钥不会写进项目数据、日志或离线 HTML。

## 项目结构

| 文件或目录 | 作用 |
|---|---|
| `通用任务核心-UniversalTaskCore.mjs` | 数据验证、旧项目迁移、任务编译、无人机规划与三轮修正闭环 |
| `装配运行时-AssemblyRuntime.js` | 浏览器内通用场景、执行者适配器、交互与动画运行时 |
| `任务项目规范-TaskProjectSchema.json` | 项目数据2.0的白名单结构 |
| `任务意图规范-TaskIntentSchema.json` | AI 可输出的受控任务意图 |
| `独立HTML打包器-StandaloneHtmlBundler.mjs` | 将运行时、项目数据和 Three.js 合并为单文件 |
| `智能任务生成服务-AITaskGeneratorServer.mjs` | 本机中文生成向导服务 |
| `装配测试报告-AssemblyTestReport.md` | 功能、约束与验收证据 |

## 开发与验收

需要 Node.js 22 或更高版本。执行下列命令前，请先在此目录打开终端并安装项目依赖。

```powershell
npm.cmd install
npm run 生成
npm run 验证
npm run 浏览器验收
```

`npm run 验证` 不依赖网络，覆盖项目数据、机械手运动安全、无人机路线和通用生成链。`npm run 浏览器验收` 会启动本机 Edge，检查离线运行、控制台错误、桌面与手机布局和帧率。

在非 Codex 的 Windows 环境中，如浏览器库自动识别失败，可先执行 `npx playwright install`，再设置环境变量 `PLAYWRIGHT_MODULE=playwright` 后运行浏览器验收。

## 给 ChatGPT / Codex 的审查入口

请先阅读：

1. `审查循环-ReviewLoop.md`：每轮审查的范围、命令和完成条件。
2. `CONTRIBUTING.md`：改动边界与提交要求。
3. `装配测试报告-AssemblyTestReport.md`：已验证事实和仍未承诺的能力。

审查时必须保留：中文界面、离线 HTML、数据白名单、密钥不落盘、旧案例兼容，以及“验证失败不伪造成功”的原则。

## 许可证

本仓库暂以 MIT 许可证发布；演示内容仅用于可视化、教学和原型验证。
