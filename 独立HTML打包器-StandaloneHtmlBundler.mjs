import { access, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const 默认目录 = dirname(fileURLToPath(import.meta.url));

async function 查找三维代码() {
  const 候选 = [
    process.env.THREE_PATH,
    join(默认目录, "node_modules", "three", "build", "three.min.js"),
    "C:/Users/Administrator/.codex/skills/implicit-cad/scripts/packages/implicitjs/node_modules/three/build/three.min.js"
  ].filter(Boolean);
  for (const 路径 of 候选) {
    try { await access(路径); return readFile(路径, "utf8"); } catch {}
  }
  throw new Error("找不到 Three.js，请通过 THREE_PATH 指定 three.min.js");
}

export async function 打包项目({ 项目, 输出路径, 目录 = 默认目录 }) {
  const [模板, 运行时, 三维代码] = await Promise.all([
    readFile(join(目录, "独立页面模板-StandaloneTemplate.html"), "utf8"),
    readFile(join(目录, "装配运行时-AssemblyRuntime.js"), "utf8"),
    查找三维代码()
  ]);
  const 安全数据 = JSON.stringify(项目).replaceAll("<", "\\u003c");
  const 页面 = 模板
    .replace("__TITLE__", () => `${项目.元数据.名称}｜离线三维任务演示`)
    .replace("/*__THREE__*/", () => 三维代码)
    .replace("/*__PROJECT__*/", () => 安全数据)
    .replace("/*__RUNTIME__*/", () => 运行时);
  await writeFile(输出路径, 页面, "utf8");
  return { 输出路径, 字节数: Buffer.byteLength(页面) };
}
