const 禁止协议 = /(?:https?|wss?|ftp|file|javascript|data|blob):/i;
const 禁止字段 = /(?:api[_-]?key|secret|password|token|密钥|口令|令牌|可执行脚本|执行代码)/i;
const 几何白名单 = new Set(["装配组", "方盒", "圆柱", "球体", "圆环", "胶囊", "无人机", "机械臂", "空间站", "检测标记"]);
const 动作白名单 = new Set(["接近", "抓取", "绑定", "抬升", "搬运", "穿越", "绕障", "巡航", "观察", "停留", "对准", "搜索", "插入", "