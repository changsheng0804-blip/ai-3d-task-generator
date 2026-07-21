import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { 创建内置任务意图, 编译无人机项目, 编译机械手能源项目, 验证项目2, 验证无人机运动, 三轮生成闭环 } from "./通用任务核心-UniversalTaskCore.mjs";

const 目录 = dirname(fileURLToPath(import.meta.url));
const 机械手模板 = JSON.parse(await readFile(join(目录, "八轴机械手项目-EightAxisRobotProject.json"), "utf8"));
const 结果 = { 时间: new Date().toISOString(), 通过: [], 指标: {} };
function 断言(条件, 消息) { if (!条件) throw new Error(消息); 结果.通过.push(消息); }

const 描述列表 = [
  "无人机从维护区起飞，避开固定设备，观察两个管道目标后返回。",
  "无人机在大型厂房内低速巡检四个设备，避开禁入区域后返回。",
  "无人机穿过狭窄厂房，依次观察六个巡检点并安全返回。"
];
const 项目列表 = 描述列表.map(描述 => 编译无人机项目(创建内置任务意图(描述, { 场景规模: 描述.includes("大型") ? "大型" : "中型", 演示时长: 40 })));
const 目标数 = 项目列表.map(项目 => 项目.实体.filter(实体 => 实体.类别 === "检测目标").length);
断言(JSON.stringify(目标数) === JSON.stringify([2,4,6]), "三种描述无需改代码即可改变巡检点数量");
项目列表.forEach((项目, 索引) => { const 数据 = 验证项目2(项目), 运动 = 验证无人机运动(项目); 断言(数据.通过 && 运动.通过, `无人机案例${索引 + 1}通过同一数据与运动验证`); });
断言(new Set(项目列表.map(项目 => JSON.stringify(项目.任务[0].路径))).size === 3, "三种描述生成不同路线");

const 机械手意图 = 创建内置任务意图("八轴机械手抓取能源核心，绕障后完成精密插入和锁定。", {});
const 机械手项目 = 编译机械手能源项目(机械手意图, 机械手模板);
断言(验证项目2(机械手项目).通过, "机械手案例可由任务意图重新生成");
const 标准动作 = new Set(机械手项目.任务[0].阶段.map(阶段 => 阶段.动作.类型));
for (const 动作 of ["抓取","穿越","绕障","对准","搜索","插入","锁定","释放","完成"]) 断言(标准动作.has(动作), `机械手任务包含标准动作：${动作}`);

for (const [名称, 修改, 关键词] of [
  ["重复编号", 项目 => 项目.实体[1].编号 = 项目.实体[0].编号, "重复"],
  ["父子循环", 项目 => { 项目.实体[0].父级 = 项目.实体[1].编号; 项目.实体[1].父级 = 项目.实体[0].编号; }, "循环"],
  ["未知动作", 项目 => 项目.任务[0].阶段[0].动作.类型 = "执行任意代码", "未知动作"],
  ["未知几何", 项目 => 项目.实体[0].几何.类型 = "外部模型", "未知几何"],
  ["网络地址", 项目 => 项目.元数据.外部网址 = "https://example.com", "允许的数据字段"]
]) {
  const 坏项目 = structuredClone(项目列表[0]); 修改(坏项目); const 验证 = 验证项目2(坏项目);
  断言(!验证.通过 && 验证.错误.some(错误 => 错误.includes(关键词)), `拒绝${名称}`);
}

let 修正调用 = 0;
const 闭环 = await 三轮生成闭环({ 描述: 描述列表[0], 分析器: async ({ 轮次 }) => { 修正调用++; const 意图 = 创建内置任务意图(描述列表[0], {}); if (轮次 === 0) 意图.目标数量 = 99; return 意图; } });
断言(闭环.状态 === "通过" && 修正调用 === 2 && 闭环.项目.生成记录.修正次数 === 1, "验证失败后自动修正并在三轮限制内通过");

const 输出文本 = JSON.stringify([...项目列表, 机械手项目]);
断言(!/(?:sk-[A-Za-z0-9_-]{8,}|apiKey)/.test(输出文本), "项目数据不包含API密钥");
结果.指标 = { 无人机案例数: 项目列表.length, 目标数量: 目标数, 自动修正调用: 修正调用, 机械手实体数: 机械手项目.实体.length };
await writeFile(join(目录, "通用生成链验收结果-UniversalPipelineAcceptance.json"), `${JSON.stringify(结果, null, 2)}\n`, "utf8");
console.log(JSON.stringify(结果, null, 2));
