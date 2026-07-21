import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const 目录 = dirname(fileURLToPath(import.meta.url));
for (const [文件, 标记] of [
  ["八轴机械手演示-EightAxisRobotDemo.html", ["轨迹总开关", "task-clearance", "task-position-error", "入口半径", "双指夹持器", "window.三维任务"]],
  ["无人机厂房巡检演示-DroneFactoryInspectionDemo.html", ["厂房巡检", "generic-clearance", "自由移动执行者", "window.三维任务"]],
  ["环形空间站演示-RingStationDemo.html", ["环形空间站", "旋转装配体", "window.三维任务"]]
]) {
  const 页面 = await readFile(join(目录, 文件), "utf8");
  for (const 项 of 标记) if (!页面.includes(项)) throw new Error(`${文件}缺少新功能：${项}`);
  const 外部资源 = [...页面.matchAll(/<(?:script|link)[^>]+(?:src|href)=["'](https?:[^"']+)/gi)].map(匹配 => 匹配[1]);
  if (外部资源.length) throw new Error(`${文件}存在外部资源：${外部资源.join("，")}`);
  console.log(`独立HTML离线检查通过：${文件}（${Buffer.byteLength(页面)} 字节）`);
}
