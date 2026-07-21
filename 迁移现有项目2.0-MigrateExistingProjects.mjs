import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { 迁移旧项目, 验证项目2 } from "./通用任务核心-UniversalTaskCore.mjs";

const 目录 = dirname(fileURLToPath(import.meta.url));
for (const 文件 of ["八轴机械手项目-EightAxisRobotProject.json", "环形空间站项目-RingStationProject.json"]) {
  const 旧项目 = JSON.parse(await readFile(join(目录, 文件), "utf8"));
  const 项目 = 迁移旧项目(旧项目);
  const 结果 = 验证项目2(项目);
  if (!结果.通过) throw new Error(`${文件}迁移失败：${结果.错误.join("；")}`);
  await writeFile(join(目录, 文件), `${JSON.stringify(项目, null, 2)}\n`, "utf8");
  console.log(`已迁移：${文件}（${项目.实体.length}个实体）`);
}
