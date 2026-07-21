import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { 创建内置任务意图, 编译无人机项目, 验证项目2, 验证无人机运动 } from "./通用任务核心-UniversalTaskCore.mjs";

const 目录 = dirname(fileURLToPath(import.meta.url));
const 描述 = "无人机从维护区起飞，穿过中型厂房，避开固定设备和禁入区域，依次观察三个目标并安全返回。";
const 意图 = 创建内置任务意图(描述, { 场景规模: "中型", 演示时长: 32, 画质: "高画质" });
const 项目 = 编译无人机项目(意图);
const 数据验证 = 验证项目2(项目);
const 运动验证 = 验证无人机运动(项目);
if (!数据验证.通过 || !运动验证.通过) throw new Error([...数据验证.错误, ...运动验证.错误].join("；"));
await writeFile(join(目录, "无人机厂房巡检项目-DroneFactoryInspectionProject.json"), `${JSON.stringify(项目, null, 2)}\n`, "utf8");
await writeFile(join(目录, "无人机厂房巡检验证报告-DroneInspectionValidation.json"), `${JSON.stringify({ 数据验证, 运动验证 }, null, 2)}\n`, "utf8");
console.log(`已生成无人机项目：${项目.实体.length}个实体，${项目.任务[0].路径.length}个路线点，最小安全距离${运动验证.最小安全距离}米。`);
