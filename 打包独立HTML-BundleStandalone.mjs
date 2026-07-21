import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { 打包项目 } from "./独立HTML打包器-StandaloneHtmlBundler.mjs";

const 目录 = dirname(fileURLToPath(import.meta.url));
const 任务 = [
  ["环形空间站项目-RingStationProject.json", "环形空间站演示-RingStationDemo.html"],
  ["八轴机械手项目-EightAxisRobotProject.json", "八轴机械手演示-EightAxisRobotDemo.html"],
  ["无人机厂房巡检项目-DroneFactoryInspectionProject.json", "无人机厂房巡检演示-DroneFactoryInspectionDemo.html"]
];

for (const [项目文件, 输出文件] of 任务) {
  const 项目文本 = await readFile(join(目录, 项目文件), "utf8");
  const 项目 = JSON.parse(项目文本);
  const 结果 = await 打包项目({ 项目, 输出路径: join(目录, 输出文件), 目录 });
  console.log(`已生成：${输出文件}（${结果.字节数} 字节）`);
}
