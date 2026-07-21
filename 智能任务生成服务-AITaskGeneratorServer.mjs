import http from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { 创建内置任务意图, 三轮生成闭环, 编译机械手能源项目 } from "./通用任务核心-UniversalTaskCore.mjs";
import { 打包项目 } from "./独立HTML打包器-StandaloneHtmlBundler.mjs";

const 目录 = dirname(fileURLToPath(import.meta.url));
const 端口 = Number(process.env.TASK_GENERATOR_PORT || 43127);
const 默认模型 = process.env.OPENAI_MODEL || "gpt-5.6-terra";
const [向导页面, 意图规范, 机械手模板] = await Promise.all([
  readFile(join(目录, "任务生成向导-TaskGeneratorWizard.html"), "utf8"),
  readFile(join(目录, "任务意图规范-TaskIntentSchema.json"), "utf8").then(JSON.parse),
  readFile(join(目录, "八轴机械手项目-EightAxisRobotProject.json"), "utf8").then(JSON.parse)
]);
const 输出目录 = join(目录, "生成结果-GeneratedResults");
await mkdir(输出目录, { recursive: true });

function 发JSON(响应, 状态码, 数据) {
  const 内容 = JSON.stringify(数据);
  响应.writeHead(状态码, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  响应.end(内容);
}

async function 读JSON(请求) {
  const 块 = []; let 大小 = 0;
  for await (const 数据 of 请求) { 大小 += 数据.length; if (大小 > 1024 * 1024) throw new Error("请求内容超过1兆字节"); 块.push(数据); }
  return JSON.parse(Buffer.concat(块).toString("utf8") || "{}");
}

function 提取输出文本(响应数据) {
  if (typeof 响应数据.output_text === "string") return 响应数据.output_text;
  return (响应数据.output || []).flatMap(项 => 项.content || []).map(项 => 项.text || "").join("");
}

async function 调用AI({ 描述, 设置, 密钥, 模型, 轮次 = 0, 上次意图, 验证错误 }) {
  if (!密钥) return 创建内置任务意图(描述, 设置);
  const 控制器 = new AbortController(); const 超时 = setTimeout(() => 控制器.abort(), 60000);
  const 系统提示 = `你是受控三维任务分析器。只输出符合给定结构的任务意图，不输出代码、网址或可执行脚本。首期只支持“无人机厂房巡检”和“八轴机械手能源核心更换”。信息不足且会影响关键尺寸、目标位置或成功条件时，状态设为“需要补充”并提出最多三个中文问题；否则明确列出假设。验证失败时只修正意图参数，不改验证规则。`;
  const 用户内容 = JSON.stringify({ 中文任务描述: 描述, 生成设置: 设置, 修正轮次: 轮次, 上次意图, 验证错误 });
  try {
    const 响应 = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", signal: 控制器.signal,
      headers: { "Authorization": `Bearer ${密钥}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: 模型 || 默认模型,
        input: [{ role: "system", content: [{ type: "input_text", text: 系统提示 }] }, { role: "user", content: [{ type: "input_text", text: 用户内容 }] }],
        text: { format: { type: "json_schema", name: "task_intent", strict: true, schema: 意图规范 } }
      })
    });
    const 数据 = await 响应.json();
    if (!响应.ok) throw new Error(数据.error?.message || `AI服务返回${响应.status}`);
    return JSON.parse(提取输出文本(数据));
  } finally { clearTimeout(超时); }
}

async function 分析一次(参数) {
  let 上次错误;
  for (let 次数 = 0; 次数 < 2; 次数++) {
    try { return await 调用AI(参数); } catch (错误) { 上次错误 = 错误; }
  }
  throw new Error(`AI输出无法解析：${上次错误?.message || "未知错误"}`);
}

function 安全名称(名称) { return String(名称 || "三维任务").replace(/[\\/:*?"<>|\s]+/g, "").slice(0, 28) || "三维任务"; }

async function 生成结果(主体) {
  const { 描述, 设置 = {}, apiKey = "", 模型 = 默认模型 } = 主体;
  const 分析器 = async 参数 => 分析一次({ ...参数, 密钥: apiKey, 模型 });
  const 首意图 = 主体.意图 || await 分析器({ 描述, 设置, 轮次: 0 });
  const 是机械手 = 首意图.执行者类型 === "关节链执行者";
  const 编译器 = 是机械手 ? (意图 => 编译机械手能源项目(意图, 机械手模板)) : undefined;
  const 结果 = await 三轮生成闭环({ 描述, 设置, 分析器: async 参数 => 参数.轮次 === 0 ? 首意图 : 分析器(参数), ...(编译器 ? { 编译器 } : {}) });
  if (结果.状态 !== "通过") return 结果;
  const 名称 = 安全名称(结果.项目.元数据.名称);
  const 标识 = 是机械手 ? "RobotAITask" : "DroneAITask";
  const 项目文件 = `${名称}项目-${标识}Project.json`;
  const 演示文件 = `${名称}演示-${标识}Demo.html`;
  const 报告文件 = `${名称}验证报告-${标识}Validation.md`;
  const 项目路径 = join(输出目录, 项目文件), 演示路径 = join(输出目录, 演示文件), 报告路径 = join(输出目录, 报告文件);
  await writeFile(项目路径, `${JSON.stringify(结果.项目, null, 2)}\n`, "utf8");
  await 打包项目({ 项目: 结果.项目, 输出路径: 演示路径, 目录 });
  const 报告 = `# ${结果.项目.元数据.名称}验证报告\n\n【已确认】数据结构、白名单与确定性运动检查已通过。\n\n- 任务原型：${结果.项目.任务[0].原型}\n- 实体数量：${结果.项目.实体.length}\n- 修正次数：${结果.项目.生成记录.修正次数}\n- AI假设：${结果.项目.生成记录.假设.join("；") || "无"}\n\n【建议】本演示不代表真实物理、制造精度或工业安全认证。\n`;
  await writeFile(报告路径, 报告, "utf8");
  return { ...结果, 文件: [项目文件, 演示文件, 报告文件].map(文件 => ({ 文件, 地址: `/result/${encodeURIComponent(文件)}` })) };
}

const 服务 = http.createServer(async (请求, 响应) => {
  try {
    const 地址 = new URL(请求.url, `http://${请求.headers.host || "127.0.0.1"}`);
    if (请求.method === "GET" && 地址.pathname === "/") { 响应.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }); return 响应.end(向导页面); }
    if (请求.method === "GET" && 地址.pathname === "/api/status") return 发JSON(响应, 200, { 状态: "就绪", 模型: 默认模型, 样例模式: true });
    if (请求.method === "POST" && 地址.pathname === "/api/analyze") {
      const 主体 = await 读JSON(请求); const 意图 = await 分析一次({ 描述: 主体.描述, 设置: 主体.设置 || {}, 密钥: 主体.apiKey || "", 模型: 主体.模型 || 默认模型 });
      return 发JSON(响应, 200, { 状态: 意图.补充问题?.length ? "需要补充" : "已分析", 意图, 模式: 主体.apiKey ? "AI联网生成" : "内置样例分析" });
    }
    if (请求.method === "POST" && 地址.pathname === "/api/generate") return 发JSON(响应, 200, await 生成结果(await 读JSON(请求)));
    if (请求.method === "GET" && 地址.pathname.startsWith("/result/")) {
      const 文件 = basename(decodeURIComponent(地址.pathname.slice(8))); const 路径 = join(输出目录, 文件); const 内容 = await readFile(路径);
      const 类型 = extname(文件) === ".html" ? "text/html; charset=utf-8" : extname(文件) === ".json" ? "application/json; charset=utf-8" : "text/markdown; charset=utf-8";
      响应.writeHead(200, { "Content-Type": 类型, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(文件)}` }); return 响应.end(内容);
    }
    发JSON(响应, 404, { 错误: "未找到请求地址" });
  } catch (错误) { 发JSON(响应, 500, { 状态: "失败", 错误: 错误.name === "AbortError" ? "AI请求超时" : 错误.message }); }
});

服务.listen(端口, "127.0.0.1", () => {
  const 地址 = `http://127.0.0.1:${端口}`;
  console.log(`中文任务生成器已启动：${地址}`);
  if (process.platform === "win32" && process.env.NO_BROWSER !== "1") execFile("cmd", ["/c", "start", "", 地址], { windowsHide: true });
});
