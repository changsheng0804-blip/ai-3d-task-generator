import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
for (const file of process.argv.slice(2)) {
  const html = await readFile(file, "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  for (let index = 0; index < scripts.length; index++) {
    try { new Script(scripts[index], { filename: `${file}-script-${index + 1}.js` }); }
    catch (error) { throw new Error(`${file} 第${index + 1}段脚本语法错误：${error.stack || error.message}`); }
  }
  console.log(`通过：${file}，共${scripts.length}段脚本`);
}
