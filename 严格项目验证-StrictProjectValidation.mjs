const 禁止内容 = /(?:https?|wss?|ftp|file|javascript|data|blob):/i;
const 禁止字段 = /(?:api[_-]?key|secret|password|token|密钥|口令|令牌)/i;
function 断言(条件, 错误, 信息) { if (!条件) 错误.push(信息); }
function 有效向量(值) { return Array.isArray(值) && 值.length === 3 && 值.every(Number.isFinite); }
function 扫描(值, 错误, 路径 = "项目") {
  if (typeof 值 === "string") { if (禁止内容.test(值)) 错误.push(`${路径}包含禁止协议`); }
  if (!值 || typeof 值 !== "object") return;
  if (Array.isArray(值)) 值.forEach((项, i) => 扫描(项, 错误, `${路径}[${i}]`));
  else Object.entries(值).forEach(([键, 子]) => { if (禁止字段.test(键)) 错误.push(`${路径}.${键}禁止出现`); 扫描(子, 错误, `${路径}.${键}`); });
}
function 检查编号(列表, 名称, 错误) {
  const 集合 = new Set();
  for (const 项 of 列表 || []) { 断言(typeof 项.编号 === "string" && 项.编号.length > 0, 错误, `${名称}编号为空`); if (集合.has(项.编号)) 错误.push(`${名称}编号重复:${项.编号}`); 集合.add(项.编号); }
}
export function 严格验证项目(项目) {
 const 错误=[];
 扫描(项目,错误);
 断言(项目?.格式版本 === "2.0",错误,"格式版本错误");
 const 边界=项目?.世界?.边界;
 断言(Array.isArray(边界?.最小)&&Array.isArray(边界?.最大),错误,"世界边界缺失");
 if(边界?.最小&&边界?.最大) 边界.最小.forEach((值,i)=>断言(值<边界.最大[i],错误,`边界轴${i}错误`));
 检查编号(项目?.实体,"实体",错误); 检查编号(项目?.任务,"任务",错误); 检查编号(项目?.约束,"约束",错误);
 const 实体=new Set((项目?.实体||[]).map(x=>x.编号));
 for(const x of 项目?.实体||[]) { 断言(有效向量(x.位置),错误,`实体位置错误:${x.编号}`); if(x.父级)断言(实体.has(x.父级),错误,`父级不存在:${x.父级}`); }
 for(const t of 项目?.任务||[]) for(const s of t.阶段||[]) { const a=s.动作||{};断言(实体.has(a.执行者),错误,`执行者不存在:${a.执行者}`);if(a.目标)断言(实体.has(a.目标),错误,`目标不存在:${a.目标}`); }
 return {通过:错误.length===0,错误:[...new Set(错误)]};
}
export function 断言严格项目通过(项目){const r=严格验证项目(项目);if(!r.通过)throw new Error(r.错误.join("；"));return r;}
