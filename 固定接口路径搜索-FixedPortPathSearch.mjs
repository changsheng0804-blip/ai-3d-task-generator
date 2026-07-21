import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as 三维 from "file:///C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/three/build/three.module.js";

const 目录 = dirname(fileURLToPath(import.meta.url));
const 项目 = JSON.parse(await readFile(join(目录, "八轴机械手项目-EightAxisRobotProject.json"), "utf8"));
const 任务 = 项目.任务[0];
const 长度 = [20, 25, 58, 55, 47, 38, 28, 20];
const 轴 = 项目.关节.map(关节 => new 三维.Vector3(...关节.轴));
const 范围 = 项目.关节.map(关节 => [关节.最小角度, 关节.最大角度]);

function 正向运动学(角度) {
  const 位置 = new 三维.Vector3(), 姿态 = new 三维.Quaternion(), 点 = [new 三维.Vector3(0, 15, 0)];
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
  const dx = Math.abs(点.x - 中心[0]) - 半尺寸[0], dy = Math.abs(点.y - 中心[1]) - 半尺寸[1], dz = Math.abs(点.z - 中心[2]) - 半尺寸[2];
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0);
}
function 点到立柱距离(点, 定义) {
  const 径向 = Math.hypot(点.x - 定义.中心[0], 点.z - 定义.中心[2]) - 定义.半径, 竖向 = Math.abs(点.y - 定义.中心[1]) - 定义.半高;
  return Math.hypot(Math.max(径向, 0), Math.max(竖向, 0)) + Math.min(Math.max(径向, 竖向), 0);
}
function 点到对接环距离(点, 定义) {
  const 轴向 = Math.abs(点.x - 定义.中心[0]), 径向 = Math.hypot(点.y - 定义.中心[1], 点.z - 定义.中心[2]);
  if (轴向 <= 定义.半长 && 径向 >= 定义.内半径 && 径向 <= 定义.外半径) return -Math.min(定义.半长 - 轴向, 径向 - 定义.内半径, 定义.外半径 - 径向);
  const dx = Math.max(轴向 - 定义.半长, 0), dr = 径向 < 定义.内半径 ? 定义.内半径 - 径向 : (径向 > 定义.外半径 ? 径向 - 定义.外半径 : 0);
  return Math.hypot(dx, dr);
}
function 点到线段距离(点, a, b) {
  const ab = b.clone().sub(a), t = 三维.MathUtils.clamp(点.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 1e-8), 0, 1);
  return 点.distanceTo(a.clone().addScaledVector(ab, t));
}
function 线段间距离(a, b, c, d) {
  let 最小 = Infinity;
  for (let i = 0; i <= 12; i++) 最小 = Math.min(最小, 点到线段距离(c.clone().lerp(d, i / 12), a, b));
  return 最小;
}
function 线段到障碍距离(a, b, 半径, 定义) {
  let 最小 = Infinity;
  for (let i = 0; i <= 7; i++) {
    const 点 = a.clone().lerp(b, i / 7);
    const 原始 = 定义.形状 === "方盒" ? 点到方盒距离(点, 定义.中心, 定义.半尺寸) : (定义.形状 === "立柱" ? 点到立柱距离(点, 定义) : 点到对接环距离(点, 定义));
    最小 = Math.min(最小, 原始 - 半径 - (定义.安全余量 || 0));
  }
  return 最小;
}

const 抓取帧 = 任务.关键帧.find(帧 => 帧.时间 === 5);
const 抓取运动学 = 正向运动学(抓取帧.角度);
const 核心相对位置 = new 三维.Vector3(...项目.任务场景.核心初始位置).sub(抓取运动学.末端).applyQuaternion(抓取运动学.姿态.clone().invert());
function 姿态安全距离(角度) {
  const { 点, 末端, 姿态 } = 正向运动学(角度);
  const 半径 = 点.slice(0, -1).map((_, 索引) => Math.max(4.2, 9 - 索引 * 0.55));
  let 最小 = Infinity;
  for (let i = 0; i < 点.length - 1; i++) for (const 障碍 of 项目.任务场景.碰撞体) 最小 = Math.min(最小, 线段到障碍距离(点[i], 点[i + 1], 半径[i], 障碍));
  for (let i = 0; i < 点.length - 1; i++) for (let j = i + 3; j < 点.length - 1; j++) 最小 = Math.min(最小, 线段间距离(点[i], 点[i + 1], 点[j], 点[j + 1]) - 半径[i] - 半径[j]);
  const 核心位置 = 末端.clone().add(核心相对位置.clone().applyQuaternion(姿态));
  for (const 障碍 of 项目.任务场景.碰撞体.filter(项 => 项.形状 !== "对接环")) {
    const 原始 = 障碍.形状 === "方盒" ? 点到方盒距离(核心位置, 障碍.中心, 障碍.半尺寸) : 点到立柱距离(核心位置, 障碍);
    最小 = Math.min(最小, 原始 - 11.5 - (障碍.安全余量 || 0));
  }
  const 接口 = 项目.任务场景.碰撞体.find(项 => 项.形状 === "对接环"), 径向距离 = Math.hypot(核心位置.y - 接口.中心[1], 核心位置.z - 接口.中心[2]);
  if (Math.abs(核心位置.x - 接口.中心[0]) <= 接口.半长 + 15 && 径向距离 <= 接口.外半径 + 8) {
    const 约束 = 项目.任务场景.对接约束, 深度比例 = 三维.MathUtils.clamp((核心位置.x - (约束.目标位置[0] - 约束.插入深度)) / 约束.插入深度, 0, 1);
    最小 = Math.min(最小, 三维.MathUtils.lerp(接口.入口半径 || 接口.内半径, 接口.内半径, 深度比例) - 径向距离 - 7.8);
  }
  return 最小;
}
function 边安全距离(a, b, 步数 = 20) {
  let 最小 = Infinity;
  for (let i = 0; i <= 步数; i++) {
    const t = i / 步数, 平滑 = t * t * (3 - 2 * t), q = a.map((值, 索引) => 三维.MathUtils.lerp(值, b[索引], 平滑));
    最小 = Math.min(最小, 姿态安全距离(q));
    if (最小 < -0.2) return 最小;
  }
  return 最小;
}

const 起点 = 任务.关键帧.find(帧 => 帧.时间 === 14).角度;
const 终点 = 任务.关键帧.find(帧 => 帧.时间 === 17).角度;
console.log("直接路径最小距离", 边安全距离(起点, 终点, 60).toFixed(3));
let 种子 = 20260721;
const 随机 = () => ((种子 = (种子 * 16807) % 2147483647) - 1) / 2147483646;
let 最佳 = null;
for (let 次数 = 0; 次数 < 30000; 次数++) {
  const 候选 = 起点.map((值, 索引) => {
    const 中间 = (值 + 终点[索引]) / 2;
    const 扰动 = (随机() - 0.5) * (索引 === 3 || 索引 === 5 ? 110 : 150);
    return 三维.MathUtils.clamp(中间 + 扰动, 范围[索引][0], 范围[索引][1]);
  });
  const 第一段 = 边安全距离(起点, 候选, 14);
  if (第一段 < 0.5) continue;
  const 第二段 = 边安全距离(候选, 终点, 14);
  if (第二段 < 0.5) continue;
  const 路程 = 起点.reduce((和, 值, 索引) => 和 + Math.abs(候选[索引] - 值) + Math.abs(终点[索引] - 候选[索引]), 0);
  const 评分 = Math.min(第一段, 第二段) - 路程 * 0.001;
  if (!最佳 || 评分 > 最佳.评分) 最佳 = { 候选: 候选.map(值 => Number(值.toFixed(3))), 第一段, 第二段, 路程, 评分 };
}
console.log(JSON.stringify(最佳, null, 2));
