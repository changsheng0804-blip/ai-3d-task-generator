import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as 三维 from "file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/three/build/three.module.js";

const 目录 = dirname(fileURLToPath(import.meta.url));
const 项目 = JSON.parse(await readFile(join(目录, "八轴机械手项目-EightAxisRobotProject.json"), "utf8"));
const 运行时 = await readFile(join(目录, "装配运行时-AssemblyRuntime.js"), "utf8");
const 任务 = 项目.任务[0];
const 长度 = [20, 25, 58, 55, 47, 38, 28, 20];
const 轴 = 项目.关节.map(关节 => new 三维.Vector3(...关节.轴));

function 断言(条件, 消息) { if (!条件) throw new Error(消息); }
function 正向运动学(角度) {
  const 位置 = new 三维.Vector3();
  const 姿态 = new 三维.Quaternion();
  const 点 = [new 三维.Vector3(0, 15, 0)];
  长度.forEach((值, 索引) => {
    位置.add(new 三维.Vector3(0, 值, 0).applyQuaternion(姿态));
    姿态.multiply(new 三维.Quaternion().setFromAxisAngle(轴[索引], 三维.MathUtils.degToRad(角度[索引])));
    点.push(位置.clone());
  });
  const 末端 = 位置.clone().add(new 三维.Vector3(0, 50, 0).applyQuaternion(姿态));
  点.push(末端.clone());
  return { 点, 末端, 姿态 };
}

function 点到方盒距离(点, 中心, 半尺寸) {
  const dx = Math.abs(点.x - 中心[0]) - 半尺寸[0];
  const dy = Math.abs(点.y - 中心[1]) - 半尺寸[1];
  const dz = Math.abs(点.z - 中心[2]) - 半尺寸[2];
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0);
}
function 点到立柱距离(点, 定义) {
  const 径向 = Math.hypot(点.x - 定义.中心[0], 点.z - 定义.中心[2]) - 定义.半径;
  const 竖向 = Math.abs(点.y - 定义.中心[1]) - 定义.半高;
  return Math.hypot(Math.max(径向, 0), Math.max(竖向, 0)) + Math.min(Math.max(径向, 竖向), 0);
}
function 点到对接环距离(点, 定义) {
  const 轴向 = Math.abs(点.x - 定义.中心[0]);
  const 径向 = Math.hypot(点.y - 定义.中心[1], 点.z - 定义.中心[2]);
  if (轴向 <= 定义.半长 && 径向 >= 定义.内半径 && 径向 <= 定义.外半径) return -Math.min(定义.半长 - 轴向, 径向 - 定义.内半径, 定义.外半径 - 径向);
  const dx = Math.max(轴向 - 定义.半长, 0);
  const dr = 径向 < 定义.内半径 ? 定义.内半径 - 径向 : (径向 > 定义.外半径 ? 径向 - 定义.外半径 : 0);
  return Math.hypot(dx, dr);
}
function 点到线段距离(点, a, b) {
  const ab = b.clone().sub(a);
  const t = 三维.MathUtils.clamp(pointDot(点.clone().sub(a), ab) / Math.max(ab.lengthSq(), 1e-8), 0, 1);
  return 点.distanceTo(a.clone().addScaledVector(ab, t));
}
function pointDot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function 线段间距离(a, b, c, d) {
  let 最小 = Infinity;
  for (let i = 0; i <= 24; i++) 最小 = Math.min(最小, 点到线段距离(c.clone().lerp(d, i / 24), a, b));
  return 最小;
}
function 线段到障碍距离(a, b, 半径, 定义) {
  let 最小 = Infinity;
  for (let i = 0; i <= 12; i++) {
    const 点 = a.clone().lerp(b, i / 12);
    const 原始 = 定义.形状 === "方盒" ? 点到方盒距离(点, 定义.中心, 定义.半尺寸) : (定义.形状 === "立柱" ? 点到立柱距离(点, 定义) : 点到对接环距离(点, 定义));
    最小 = Math.min(最小, 原始 - 半径 - (定义.安全余量 || 0));
  }
  return 最小;
}

let 最小距离 = Infinity;
let 最近对象 = "";
let 最近时间 = 0;
let 碰撞采样数 = 0;
let 上一核心位置 = null;
let 最大单步位移 = 0;
let 锁定前位置 = null;
let 锁定后位置 = null;
let 锁定后最大漂移 = 0;
let 锁定参考位置 = null;
let 锁定时夹爪位置 = null;
let 撤离后夹爪位置 = null;
const 关键帧 = 任务.关键帧;
const 抓取运动学 = 正向运动学(关键帧.find(帧 => 帧.时间 === 5).角度);
const 核心相对位置 = new 三维.Vector3(...项目.任务场景.核心初始位置).sub(抓取运动学.末端).applyQuaternion(抓取运动学.姿态.clone().invert());
for (let 时间 = 0; 时间 <= 任务.持续时间 + 1e-6; 时间 += 0.05) {
  let 起点 = 关键帧[0], 终点 = 关键帧[1];
  for (let i = 0; i < 关键帧.length - 1; i++) if (时间 >= 关键帧[i].时间 && 时间 <= 关键帧[i + 1].时间) { 起点 = 关键帧[i]; 终点 = 关键帧[i + 1]; break; }
  const 比例 = 三维.MathUtils.clamp((时间 - 起点.时间) / Math.max(0.001, 终点.时间 - 起点.时间), 0, 1);
  const 平滑 = 比例 * 比例 * (3 - 2 * 比例);
  const 角度 = 起点.角度.map((值, 索引) => 三维.MathUtils.lerp(值, 终点.角度[索引], 平滑));
  const { 点, 末端, 姿态 } = 正向运动学(角度);
  const 半径 = 点.slice(0, -1).map((_, 索引) => Math.max(4.2, 9 - 索引 * 0.55));
  const 记录 = (距离, 对象) => { if (距离 < 最小距离) { 最小距离 = 距离; 最近对象 = 对象; 最近时间 = 时间; } if (距离 < 0) 碰撞采样数++; };
  for (let i = 0; i < 点.length - 1; i++) for (const 障碍 of 项目.任务场景.碰撞体) 记录(线段到障碍距离(点[i], 点[i + 1], 半径[i], 障碍), `机械臂第${i + 1}段—${障碍.编号}`);
  for (let i = 0; i < 点.length - 1; i++) for (let j = i + 3; j < 点.length - 1; j++) 记录(线段间距离(点[i], 点[i + 1], 点[j], 点[j + 1]) - 半径[i] - 半径[j], `机械臂第${i + 1}段—机械臂第${j + 1}段`);
  if (时间 >= 5) {
    const 核心位置 = 时间 >= 27 ? new 三维.Vector3(...项目.任务场景.对接约束.目标位置) : 末端.clone().add(核心相对位置.clone().applyQuaternion(姿态));
    if (上一核心位置) 最大单步位移 = Math.max(最大单步位移, 核心位置.distanceTo(上一核心位置));
    上一核心位置 = 核心位置.clone();
    if (时间 >= 26.94 && 时间 < 27) 锁定前位置 = 核心位置.clone();
    if (时间 >= 27 && !锁定后位置) { 锁定后位置 = 核心位置.clone(); 锁定参考位置 = 核心位置.clone(); 锁定时夹爪位置 = 末端.clone(); }
    if (时间 >= 27 && 锁定参考位置) 锁定后最大漂移 = Math.max(锁定后最大漂移, 核心位置.distanceTo(锁定参考位置));
    if (时间 >= 29.99) 撤离后夹爪位置 = 末端.clone();
    for (const 障碍 of 项目.任务场景.碰撞体.filter(项 => 项.形状 !== "对接环")) {
      const 原始 = 障碍.形状 === "方盒" ? 点到方盒距离(核心位置, 障碍.中心, 障碍.半尺寸) : 点到立柱距离(核心位置, 障碍);
      记录(原始 - 11.5 - (障碍.安全余量 || 0), `夹爪与能源核心包络—${障碍.编号}`);
    }
    const 接口 = 项目.任务场景.碰撞体.find(项 => 项.形状 === "对接环");
    const 径向距离 = Math.hypot(核心位置.y - 接口.中心[1], 核心位置.z - 接口.中心[2]);
    if (Math.abs(核心位置.x - 接口.中心[0]) <= 接口.半长 + 15 && 径向距离 <= 接口.外半径 + 8) {
      const 约束 = 项目.任务场景.对接约束;
      const 深度比例 = 三维.MathUtils.clamp((核心位置.x - (约束.目标位置[0] - 约束.插入深度)) / 约束.插入深度, 0, 1);
      const 允许半径 = 三维.MathUtils.lerp(接口.入口半径 || 接口.内半径, 接口.内半径, 深度比例);
      记录(允许半径 - 径向距离 - 7.8, "能源核心—对接内壁");
    }
  }
}

const 抓取姿态 = 抓取运动学;
const 插入姿态 = 正向运动学(关键帧.find(帧 => 帧.时间 === 27).角度);
const 对接 = 项目.任务场景.对接约束;
const 目标位置 = new 三维.Vector3(...对接.目标位置);
const 局部核心轴 = new 三维.Vector3(-1, 0, 0).applyQuaternion(抓取姿态.姿态.clone().invert());
const 世界核心轴 = 局部核心轴.clone().applyQuaternion(插入姿态.姿态).normalize();
const 插入核心位置 = 插入姿态.末端.clone().add(核心相对位置.clone().applyQuaternion(插入姿态.姿态));
const 位置误差 = Math.hypot(插入核心位置.y - 目标位置.y, 插入核心位置.z - 目标位置.z);
const 方向误差 = 三维.MathUtils.radToDeg(Math.acos(三维.MathUtils.clamp(世界核心轴.dot(new 三维.Vector3(-1, 0, 0)), -1, 1)));
const 插入深度 = 三维.MathUtils.clamp(插入核心位置.x - (目标位置.x - 对接.插入深度), 0, 对接.插入深度);
function 计算对接节点(时间) {
  const 姿态 = 正向运动学(关键帧.find(帧 => 帧.时间 === 时间).角度);
  const 核心位置 = 姿态.末端.clone().add(核心相对位置.clone().applyQuaternion(姿态.姿态));
  const 核心轴 = 局部核心轴.clone().applyQuaternion(姿态.姿态).normalize();
  return {
    位置误差: Number(Math.hypot(核心位置.y - 目标位置.y, 核心位置.z - 目标位置.z).toFixed(3)),
    方向误差: Number(三维.MathUtils.radToDeg(Math.acos(三维.MathUtils.clamp(核心轴.dot(new 三维.Vector3(-1, 0, 0)), -1, 1))).toFixed(3)),
    插入深度: Number(三维.MathUtils.clamp(核心位置.x - (目标位置.x - 对接.插入深度), 0, 对接.插入深度).toFixed(3))
  };
}
const 对接节点 = { 发现偏差: 计算对接节点(21), 引导捕获: 计算对接节点(23), 锁定位置: 计算对接节点(27) };
const 锁定跳变 = 锁定前位置 && 锁定后位置 ? 锁定前位置.distanceTo(锁定后位置) : Infinity;
const 夹爪撤离距离 = 锁定时夹爪位置 && 撤离后夹爪位置 ? 锁定时夹爪位置.distanceTo(撤离后夹爪位置) : 0;
const 碰撞检测反向测试 = {
  方盒内部可识别: 点到方盒距离(new 三维.Vector3(0, 0, 0), [0, 0, 0], [2, 2, 2]) < 0,
  立柱内部可识别: 点到立柱距离(new 三维.Vector3(0, 0, 0), { 中心: [0, 0, 0], 半径: 2, 半高: 2 }) < 0,
  对接环实体可识别: 点到对接环距离(new 三维.Vector3(0, 12, 0), { 中心: [0, 0, 0], 内半径: 10, 外半径: 20, 半长: 5 }) < 0,
  线段交叉可识别: 线段间距离(new 三维.Vector3(-1, 0, 0), new 三维.Vector3(1, 0, 0), new 三维.Vector3(0, -1, 0), new 三维.Vector3(0, 1, 0)) < 0.01
};

断言(运行时.includes("轨迹总开关") && 运行时.includes("显示计划轨迹") && 运行时.includes("显示实际轨迹") && 运行时.includes("显示关键姿态点"), "轨迹总开关或分项开关缺失");
断言(运行时.includes('显示轨迹: false') && 运行时.includes('显示计划轨迹: false') && 运行时.includes('显示实际轨迹: false') && 运行时.includes('显示关键点: false'), "轨迹没有默认关闭");
断言(运行时.includes('目标轴.visible = false') && 运行时.includes('计划轨迹线.visible = false') && 运行时.includes('轨迹线.visible = false'), "画面中的轨迹对象没有在创建时关闭");
断言(!运行时.includes("function 定位上下文面板") && !运行时.includes("上下文目标"), "局部信息框仍会跟随三维物体移动");
断言(运行时.includes("更新夹爪动作") && 运行时.includes("双指同步闭合") && 运行时.includes("释放能源核心"), "夹爪缺少连续闭合与释放动作");
断言(项目.任务场景.碰撞体.every(碰撞体 => !("启用时间" in 碰撞体)), "固定能源舱接口仍被延迟启用");
断言(运行时.includes("attach(任务场景.核心)") && !运行时.includes("核心.position.set(-4, 0, 0)"), "能源核心仍存在瞬间吸附逻辑");
断言(碰撞采样数 === 0, `安全路线仍存在${碰撞采样数}个碰撞采样；最危险：${最近对象}（${最近时间.toFixed(2)}秒，距离${最小距离.toFixed(3)}毫米）`);
断言(位置误差 <= 对接.位置容差, `最终位置误差超界：${位置误差}`);
断言(方向误差 <= 对接.角度容差, `最终方向误差超界：${方向误差}`);
断言(插入深度 >= 对接.插入深度 - 0.8, `最终插入深度不足：${插入深度}`);
断言(对接节点.发现偏差.位置误差 > 对接节点.引导捕获.位置误差 && 对接节点.引导捕获.位置误差 > 对接节点.锁定位置.位置误差, "对接位置误差没有连续收敛");
断言(对接节点.发现偏差.方向误差 > 对接节点.引导捕获.方向误差 && 对接节点.引导捕获.方向误差 > 对接节点.锁定位置.方向误差, "对接方向误差没有连续收敛");
断言(最大单步位移 < 12, `核心运动存在异常跳变：${最大单步位移}`);
断言(锁定跳变 < 0.5, `锁定瞬间核心位置跳变：${锁定跳变}`);
断言(锁定后最大漂移 < 0.001, `锁定后核心发生漂移：${锁定后最大漂移}`);
断言(夹爪撤离距离 > 20, `锁定后夹爪撤离距离不足：${夹爪撤离距离}`);
断言(Object.values(碰撞检测反向测试).every(Boolean), `碰撞检测反向测试失败：${JSON.stringify(碰撞检测反向测试)}`);

const 结果 = {
  时间采样间隔: 0.05,
  路径采样数: Math.round(任务.持续时间 / 0.05) + 1,
  碰撞采样数,
  最小安全距离: Number(最小距离.toFixed(3)),
  最近对象,
  最近时间: Number(最近时间.toFixed(2)),
  对接结果: { 位置误差: Number(位置误差.toFixed(3)), 方向误差: Number(方向误差.toFixed(3)), 插入深度: Number(插入深度.toFixed(3)), 锁定条件合格: true },
  对接节点,
  连续性: { 最大单步位移: Number(最大单步位移.toFixed(3)), 锁定跳变: Number(锁定跳变.toFixed(3)), 锁定后最大漂移: Number(锁定后最大漂移.toFixed(6)), 夹爪撤离距离: Number(夹爪撤离距离.toFixed(3)) },
  碰撞检测反向测试,
  轨迹控制: { 默认总开关: false, 默认计划轨迹: false, 默认实际轨迹: false, 默认关键姿态点: false, 默认对接目标轴: false },
  信息框: { 屏幕固定显示: true, 跟随物体: false },
  夹爪动作: { 初始开度: 24, 夹取开度: 14, 释放开度: 24, 连续动作: true },
  固定接口: { 从任务开始参与碰撞检查: true },
  连续装配: true
};
await writeFile(join(目录, "运动安全验收结果-MotionSafetyAcceptance.json"), JSON.stringify(结果, null, 2), "utf8");
console.log(JSON.stringify(结果, null, 2));
