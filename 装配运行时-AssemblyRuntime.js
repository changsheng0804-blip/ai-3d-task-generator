(() => {
  "use strict";

  let 项目 = window.__PROJECT__;
  const 三维 = window.THREE;
  if (!项目 || !三维) throw new Error("缺少项目数据或三维运行库");

  const 状态 = {
    参数: new Map(), 关节角度: new Map(), 部件: new Map(), 关节: new Map(),
    当前动画: null, 暂停: false, 低画质: false, 自动关节: null,
    显示连接臂: true, 显示编号: true, 显示坐标: false, 显示轨迹: false, 显示计划轨迹: false, 显示实际轨迹: false, 显示关键点: false,
    选择部件: null, 轨迹: [], 上次轨迹时间: 0, 动画开始: 0, 姿态目标: null,
    任务阶段: "等待任务开始", 任务时间: 0, 已执行事件: new Set(), 已执行镜头: new Set(), 核心已抓取: false, 核心已安装: false,
    安全距离: 999, 碰撞风险: false, 碰撞对象: "无", 对接状态: "等待任务", 位置误差: null, 方向误差: null, 插入深度: 0,
    夹爪开度: 24, 夹爪状态: "张开待命", 已完成目标: 0, 当前目标: "等待任务", 无人机安全距离: 999
  };

  const 视口 = document.getElementById("viewport");
  let 是否空间站 = 项目.项目类型 === "环形空间站";
  let 是否无人机 = 项目.项目类型 === "无人机厂房巡检";
  let 显示设置 = 项目.全局?.显示设置 || 项目.世界?.显示设置 || {};
  const 场景 = new 三维.Scene();
  场景.background = new 三维.Color(显示设置.背景颜色 || (是否空间站 ? 0x03070d : 0x0d151e));
  场景.fog = new 三维.FogExp2(场景.background, 显示设置.雾密度 ?? (是否空间站 ? 0.0018 : 0.00055));
  const 相机 = new 三维.PerspectiveCamera(42, 1, 0.1, 显示设置.相机最远距离 || 5000);
  const 渲染器 = new 三维.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  渲染器.outputColorSpace = 三维.SRGBColorSpace;
  渲染器.toneMapping = 三维.ACESFilmicToneMapping;
  渲染器.toneMappingExposure = 显示设置.曝光 || (是否空间站 ? 1.15 : 1.42);
  渲染器.shadowMap.enabled = true;
  渲染器.shadowMap.type = 三维.PCFSoftShadowMap;
  视口.insertBefore(渲染器.domElement, 视口.firstChild);

  const 世界 = new 三维.Group();
  世界.name = "世界";
  场景.add(世界);
  const 模型根 = new 三维.Group();
  模型根.name = 项目.元数据.名称;
  世界.add(模型根);

  场景.add(new 三维.HemisphereLight(是否空间站 ? 0xaedfff : 0xc8e8ff, 是否空间站 ? 0x101018 : 0x18212a, 显示设置.环境光强度 || (是否空间站 ? 1.45 : 2.15)));
  const 主光 = new 三维.DirectionalLight(是否空间站 ? 0xdff9ff : 0xf2fbff, 显示设置.主光强度 || (是否空间站 ? 3.2 : 4.4));
  主光.position.set(180, 260, 140);
  主光.castShadow = true;
  主光.shadow.mapSize.set(1024, 1024);
  主光.shadow.camera.left = 主光.shadow.camera.bottom = -260;
  主光.shadow.camera.right = 主光.shadow.camera.top = 260;
  场景.add(主光);
  const 轮廓光 = new 三维.PointLight(是否空间站 ? 0x168cff : 0x329dff, 显示设置.轮廓光强度 || (是否空间站 ? 90 : 165), 是否空间站 ? 700 : 1100);
  轮廓光.position.set(-140, 80, -100);
  场景.add(轮廓光);
  if (!是否空间站) {
    const 补光 = new 三维.DirectionalLight(0xffc99f, 显示设置.补光强度 || 2.1);
    补光.position.set(-220, 170, -180);
    场景.add(补光);
  }

  const 材质库 = {
    钛银: new 三维.MeshStandardMaterial({ color: 0xa8bcc8, metalness: 0.82, roughness: 0.28 }),
    结构银: new 三维.MeshStandardMaterial({ color: 0x728a98, metalness: 0.85, roughness: 0.34 }),
    深空合金: new 三维.MeshStandardMaterial({ color: 0x173244, metalness: 0.88, roughness: 0.24 }),
    舱体白: new 三维.MeshStandardMaterial({ color: 0xd7e3e8, metalness: 0.48, roughness: 0.32 }),
    能量蓝: new 三维.MeshStandardMaterial({ color: 0x167dff, emissive: 0x073872, emissiveIntensity: 1.35, metalness: 0.5, roughness: 0.23 }),
    导航青: new 三维.MeshStandardMaterial({ color: 0x4df2ff, emissive: 0x1cc9dc, emissiveIntensity: 2.2, metalness: 0.25, roughness: 0.2 }),
    石墨黑: new 三维.MeshStandardMaterial({ color: 0x263745, metalness: 0.68, roughness: 0.36 }),
    信号橙: new 三维.MeshStandardMaterial({ color: 0xff8738, emissive: 0x632406, emissiveIntensity: 0.72, metalness: 0.52, roughness: 0.3 }),
    工具银: new 三维.MeshStandardMaterial({ color: 0xb8c7ce, metalness: 0.9, roughness: 0.2 }),
    机械白: new 三维.MeshStandardMaterial({ color: 0xcbd7dc, metalness: 0.55, roughness: 0.3 })
  };

  const 克隆材质 = 名称 => (材质库[名称] || 材质库.钛银).clone();
  function 标记网格(对象, 部件编号) {
    对象.traverse(子项 => {
      if (!子项.isMesh) return;
      子项.castShadow = true;
      子项.receiveShadow = true;
      子项.userData.部件编号 = 部件编号;
      if (子项.material && !子项.material.userData.原颜色) {
        子项.material = 子项.material.clone();
        子项.material.userData.原颜色 = 子项.material.color.clone();
        if (子项.material.emissive) 子项.material.userData.原自发光 = 子项.material.emissive.clone();
      }
    });
    对象.userData.部件编号 = 部件编号;
    return 对象;
  }

  function 注册部件(编号, 名称, 对象) {
    对象.name = 名称;
    标记网格(对象, 编号);
    状态.部件.set(编号, { 编号, 名称, 对象, 可见: true });
    return 对象;
  }

  function 清空对象(对象) {
    while (对象.children.length) {
      const 子项 = 对象.children.pop();
      子项.traverse(节点 => {
        if (节点.geometry) 节点.geometry.dispose();
        if (节点.material && 节点.material.dispose) 节点.material.dispose();
      });
    }
  }

  function 创建星空() {
    let 种子 = 9137;
    const 随机 = () => ((种子 = (种子 * 16807) % 2147483647) - 1) / 2147483646;
    const 位置 = [];
    for (let i = 0; i < 1200; i++) {
      const 半径 = 500 + 随机() * 900;
      const 方位 = 随机() * Math.PI * 2;
      const 高度 = (随机() - 0.5) * 1000;
      位置.push(Math.cos(方位) * 半径, 高度, Math.sin(方位) * 半径);
    }
    const 几何 = new 三维.BufferGeometry();
    几何.setAttribute("position", new 三维.Float32BufferAttribute(位置, 3));
    const 星星 = new 三维.Points(几何, new 三维.PointsMaterial({ color: 0xb8ddff, size: 1.25, sizeAttenuation: true, transparent: true, opacity: 0.72 }));
    世界.add(星星);
  }

  let 坐标辅助 = null;
  function 创建环境() {
    if (项目.项目类型 === "环形空间站") 创建星空();
    else {
      const 地面 = new 三维.Mesh(new 三维.CircleGeometry(420, 96), new 三维.MeshStandardMaterial({ color: 0x132633, metalness: 0.32, roughness: 0.76 }));
      地面.rotation.x = -Math.PI / 2;
      地面.receiveShadow = true;
      地面.position.y = -0.2;
      世界.add(地面);
      const 网格 = new 三维.GridHelper(840, 42, 0x4387a1, 0x244656);
      网格.position.y = 0.1;
      世界.add(网格);
    }
    坐标辅助 = new 三维.AxesHelper(60);
    坐标辅助.visible = false;
    世界.add(坐标辅助);
  }

  let 空间站 = null;
  function 创建空间站() {
    const 总成 = 注册部件("空间站总成", "空间站总成", 模型根);
    const 固定核心 = 注册部件("中央固定核心", "中央固定核心", new 三维.Group());
    const 主舱 = new 三维.Mesh(new 三维.CylinderGeometry(12, 12, 30, 32), 克隆材质("钛银"));
    固定核心.add(主舱);
    const 端盖一 = new 三维.Mesh(new 三维.SphereGeometry(12.2, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), 克隆材质("钛银"));
    端盖一.position.y = 15;
    固定核心.add(端盖一);
    const 端盖二 = 端盖一.clone();
    端盖二.material = 克隆材质("钛银");
    端盖二.rotation.z = Math.PI;
    端盖二.position.y = -15;
    固定核心.add(端盖二);
    标记网格(固定核心, "中央固定核心");
    总成.add(固定核心);

    const 旋转核心 = 注册部件("中央旋转核心", "中央旋转核心", new 三维.Group());
    const 核心球 = new 三维.Mesh(new 三维.IcosahedronGeometry(9, 3), 克隆材质("能量蓝"));
    旋转核心.add(核心球);
    for (let i = 0; i < 3; i++) {
      const 能量环 = new 三维.Mesh(new 三维.TorusGeometry(18 + i * 2.4, 0.8, 10, 64), 克隆材质(i === 1 ? "导航青" : "能量蓝"));
      能量环.rotation.set(Math.PI / 2 + i * 0.55, i * 0.7, 0);
      旋转核心.add(能量环);
    }
    标记网格(旋转核心, "中央旋转核心");
    总成.add(旋转核心);

    const 外环旋转组 = new 三维.Group();
    总成.add(外环旋转组);
    const 连接臂 = 注册部件("连接臂阵列", "八条径向连接臂", new 三维.Group());
    const 外环 = 注册部件("外环骨架阵列", "八段外环骨架", new 三维.Group());
    const 舱段 = 注册部件("标准舱段阵列", "八个标准舱段", new 三维.Group());
    const 灯光 = 注册部件("灯光对接阵列", "八组灯光与对接结构", new 三维.Group());
    外环旋转组.add(连接臂, 外环, 舱段, 灯光);
    空间站 = { 总成, 固定核心, 旋转核心, 外环旋转组, 连接臂, 外环, 舱段, 灯光 };
    重建空间站阵列();
  }

  function 标签精灵(文字) {
    const 画布 = document.createElement("canvas");
    画布.width = 256; 画布.height = 64;
    const 上下文 = 画布.getContext("2d");
    上下文.fillStyle = "rgba(4,18,29,.82)"; 上下文.fillRect(2, 2, 252, 60);
    上下文.strokeStyle = "#3ee7f6"; 上下文.strokeRect(2, 2, 252, 60);
    上下文.fillStyle = "#eaffff"; 上下文.font = "28px Microsoft YaHei"; 上下文.textAlign = "center"; 上下文.textBaseline = "middle";
    上下文.fillText(文字, 128, 32);
    const 纹理 = new 三维.CanvasTexture(画布);
    const 精灵 = new 三维.Sprite(new 三维.SpriteMaterial({ map: 纹理, transparent: true, depthTest: false }));
    精灵.scale.set(26, 6.5, 1);
    return 精灵;
  }

  function 重建空间站阵列() {
    if (!空间站) return;
    [空间站.连接臂, 空间站.外环, 空间站.舱段, 空间站.灯光].forEach(清空对象);
    const 基础半径 = 状态.参数.get("环形半径");
    const 倍率 = 状态.参数.get("舱段倍率");
    const 爆炸 = 状态.参数.get("爆炸程度") / 100;
    const 半径 = 基础半径 + 爆炸 * 38;
    for (let i = 0; i < 8; i++) {
      const 角 = i * Math.PI / 4;
      const 余弦 = Math.cos(角), 正弦 = Math.sin(角);
      const 臂长 = Math.max(10, 半径 - 24);
      const 臂 = new 三维.Mesh(new 三维.BoxGeometry(臂长, 2.4, 3.2), 克隆材质("结构银"));
      臂.position.set(余弦 * (24 + 臂长 / 2), 0, 正弦 * (24 + 臂长 / 2));
      臂.rotation.y = -角;
      空间站.连接臂.add(臂);

      const 环段弧度 = Math.PI / 4 * 0.9;
      const 环段几何 = new 三维.TorusGeometry(半径, 2.3, 状态.低画质 ? 6 : 12, 状态.低画质 ? 10 : 22, 环段弧度);
      环段几何.rotateZ(角 - 环段弧度 / 2);
      环段几何.rotateX(Math.PI / 2);
      const 环段 = new 三维.Mesh(环段几何, 克隆材质("深空合金"));
      空间站.外环.add(环段);

      const 舱 = new 三维.Group();
      舱.position.set(余弦 * 半径, 0, 正弦 * 半径);
      舱.rotation.y = -角;
      const 舱体 = new 三维.Mesh(new 三维.BoxGeometry(24 * 倍率, 10 * 倍率, 13 * 倍率, 2, 2, 2), 克隆材质("舱体白"));
      舱体.rotation.y = Math.PI / 2;
      舱.add(舱体);
      const 窗带 = new 三维.Mesh(new 三维.BoxGeometry(3 * 倍率, 10.3 * 倍率, 13.3 * 倍率), 克隆材质("能量蓝"));
      窗带.rotation.y = Math.PI / 2;
      舱.add(窗带);
      const 对接口 = new 三维.Mesh(new 三维.CylinderGeometry(3.4 * 倍率, 3.4 * 倍率, 6 * 倍率, 20), 克隆材质("结构银"));
      对接口.rotation.z = Math.PI / 2;
      对接口.position.x = -10 * 倍率;
      舱.add(对接口);
      if (状态.显示编号) {
        const 标签 = 标签精灵(`舱段 ${i + 1}`);
        标签.position.y = 12 * 倍率;
        舱.add(标签);
      }
      空间站.舱段.add(舱);

      const 导航灯组 = new 三维.Group();
      导航灯组.position.set(余弦 * (半径 + 9 * 倍率), 0, 正弦 * (半径 + 9 * 倍率));
      const 导航灯 = new 三维.Mesh(new 三维.SphereGeometry(1.25, 14, 10), 克隆材质("导航青"));
      导航灯组.add(导航灯);
      空间站.灯光.add(导航灯组);
    }
    空间站.连接臂.visible = 状态.显示连接臂;
    [空间站.连接臂, 空间站.外环, 空间站.舱段, 空间站.灯光].forEach(组 => 标记网格(组, 组.userData.部件编号));
  }

  let 机械手 = null;
  function 创建机械手() {
    const 总成 = 注册部件("机械手总成", "机械手总成", 模型根);
    const 底座组 = 注册部件("固定底座", "固定底座", new 三维.Group());
    const 底盘 = new 三维.Mesh(new 三维.CylinderGeometry(38, 44, 15, 48), 克隆材质("石墨黑"));
    底盘.position.y = 7.5;
    底座组.add(底盘);
    const 底座环 = new 三维.Mesh(new 三维.TorusGeometry(32, 2, 10, 48), 克隆材质("信号橙"));
    底座环.rotation.x = Math.PI / 2; 底座环.position.y = 15;
    底座组.add(底座环);
    标记网格(底座组, "固定底座");
    总成.add(底座组);

    const 部件定义 = 项目.部件.filter(项 => /^第[一二三四五六七八]轴$/.test(项.编号));
    let 父组 = 底座组;
    const 关节组 = [];
    部件定义.forEach((定义, 索引) => {
      const 枢轴 = 注册部件(定义.编号, 定义.名称, new 三维.Group());
      枢轴.position.fromArray(定义.位置);
      父组.add(枢轴);
      const 关节外壳 = new 三维.Mesh(new 三维.SphereGeometry(Math.max(7, 13 - 索引 * 0.7), 状态.低画质 ? 16 : 28, 状态.低画质 ? 10 : 18), 克隆材质("信号橙"));
      关节外壳.scale.set(1.08, 0.85, 0.9);
      枢轴.add(关节外壳);
      const 轴环 = new 三维.Mesh(new 三维.TorusGeometry(Math.max(7, 12 - 索引 * 0.65), 1.35, 8, 32), 克隆材质("工具银"));
      轴环.rotation.y = Math.PI / 2;
      枢轴.add(轴环);
      if (索引 < 部件定义.length - 1) {
        const 下一长度 = 部件定义[索引 + 1].位置[1];
        const 连杆 = new 三维.Mesh(new 三维.CapsuleGeometry(Math.max(5, 8.5 - 索引 * 0.45), Math.max(8, 下一长度 - 16), 状态.低画质 ? 4 : 8, 状态.低画质 ? 10 : 20), 克隆材质(索引 % 2 ? "机械白" : "石墨黑"));
        连杆.position.y = 下一长度 / 2;
        枢轴.add(连杆);
      }
      标记网格(枢轴, 定义.编号);
      关节组.push(枢轴);
      父组 = 枢轴;
    });

    const 夹爪 = 注册部件("末端夹爪", "末端夹爪", new 三维.Group());
    夹爪.position.set(0, 18, 0);
    父组.add(夹爪);
    const 工具座 = new 三维.Mesh(new 三维.CylinderGeometry(7, 7, 12, 24), 克隆材质("工具银"));
    工具座.position.y = 5;
    夹爪.add(工具座);
    const 末端点 = new 三维.Object3D();
    末端点.position.y = 32;
    夹爪.add(末端点);
    const 夹持器 = new 三维.Group();
    夹持器.name = "双指夹持器";
    末端点.add(夹持器);
    const 掌座 = new 三维.Mesh(new 三维.BoxGeometry(25, 6, 18), 克隆材质("石墨黑"));
    掌座.position.y = 27;
    夹持器.add(掌座);
    const 夹爪手指 = [-1, 1].map(方向 => {
      const 手指组 = new 三维.Group();
      const 指身 = new 三维.Mesh(new 三维.BoxGeometry(4, 10, 6), 克隆材质("工具银"));
      指身.position.y = 18.5;
      手指组.add(指身);
      const 指尖 = new 三维.Mesh(new 三维.BoxGeometry(5.5, 6, 10), 克隆材质("信号橙"));
      指尖.position.y = 13.5;
      手指组.add(指尖);
      夹持器.add(手指组);
      return { 方向, 手指组 };
    });
    标记网格(夹爪, "末端夹爪");

    const 轨迹材质 = new 三维.LineBasicMaterial({ color: 0x45e7ff, transparent: true, opacity: 0.78 });
    const 轨迹线 = new 三维.Line(new 三维.BufferGeometry(), 轨迹材质);
    轨迹线.visible = false;
    世界.add(轨迹线);
    机械手 = { 总成, 底座组, 关节组, 夹爪, 末端点, 夹持器, 夹爪手指, 轨迹线 };

    项目.关节.forEach((定义, 索引) => {
      状态.关节.set(定义.编号, { 定义, 对象: 关节组[索引], 索引 });
      设置关节(定义.编号, 定义.默认角度, false);
    });
    创建任务场景();
  }

  let 无人机系统 = null;
  function 创建无人机() {
    const 实体列表 = 项目.实体 || [];
    const 执行者 = 实体列表.find(实体 => 实体.执行者类型 === "自由移动执行者");
    if (!执行者) throw new Error("无人机项目缺少自由移动执行者");
    const 总成 = 注册部件(执行者.编号, 执行者.名称, new 三维.Group());
    总成.position.fromArray(执行者.位置);
    模型根.add(总成);
    const 机身 = new 三维.Mesh(new 三维.SphereGeometry(10, 状态.低画质 ? 16 : 28, 状态.低画质 ? 10 : 18), 克隆材质("机械白"));
    机身.scale.set(1.35, 0.55, 1);
    总成.add(机身);
    const 腹舱 = new 三维.Mesh(new 三维.BoxGeometry(14, 7, 11), 克隆材质("石墨黑")); 腹舱.position.y = -6; 总成.add(腹舱);
    const 云台 = new 三维.Mesh(new 三维.SphereGeometry(4.5, 18, 12), 克隆材质("导航青")); 云台.position.set(0, -10, 5); 总成.add(云台);
    const 旋翼组 = [];
    [[-16,0,-16],[16,0,-16],[-16,0,16],[16,0,16]].forEach((位置, 索引) => {
      const 臂 = new 三维.Mesh(new 三维.BoxGeometry(22, 2.6, 3.2), 克隆材质("结构银"));
      臂.position.set(位置[0] / 2, 0, 位置[2] / 2); 臂.rotation.y = Math.atan2(位置[2], 位置[0]); 总成.add(臂);
      const 旋翼座 = new 三维.Group(); 旋翼座.position.fromArray(位置); 总成.add(旋翼座);
      const 电机 = new 三维.Mesh(new 三维.CylinderGeometry(3.4, 3.4, 4, 18), 克隆材质("信号橙")); 旋翼座.add(电机);
      const 旋翼 = new 三维.Mesh(new 三维.BoxGeometry(25, 0.8, 2.2), 克隆材质("工具银")); 旋翼.position.y = 3; 旋翼座.add(旋翼);
      const 旋翼二 = 旋翼.clone(); 旋翼二.material = 克隆材质("工具银"); 旋翼二.rotation.y = Math.PI / 2; 旋翼座.add(旋翼二);
      旋翼座.userData.旋转方向 = 索引 % 2 ? -1 : 1; 旋翼组.push(旋翼座);
    });
    const 状态灯 = new 三维.PointLight(0x47eaff, 38, 70); 状态灯.position.y = -3; 总成.add(状态灯);
    标记网格(总成, 执行者.编号);

    const 场景实体组 = new 三维.Group(); 场景实体组.name = "厂房任务场景"; 模型根.add(场景实体组);
    const 障碍 = [], 目标 = [];
    实体列表.filter(实体 => 实体.编号 !== 执行者.编号).forEach(实体 => {
      const 对象 = 创建通用实体对象(实体); 对象.position.fromArray(实体.位置); 场景实体组.add(对象);
      注册部件(实体.编号, 实体.名称, 对象); 标记网格(对象, 实体.编号);
      const 标签 = 标签精灵(实体.名称); 标签.position.y = (实体.几何?.尺寸?.[1] || 20) / 2 + 16; 对象.add(标签);
      if (实体.碰撞外形) 障碍.push(实体);
      if (实体.类别 === "检测目标") 目标.push({ 定义: 实体, 对象 });
    });
    const 任务 = 项目.任务[0];
    const 路径点 = 任务.路径.map(点 => new 三维.Vector3().fromArray(点.位置));
    const 计划轨迹线 = new 三维.Line(new 三维.BufferGeometry().setFromPoints(路径点), new 三维.LineBasicMaterial({ color: 0x45e7ff, transparent: true, opacity: 0.62 }));
    计划轨迹线.visible = false; 世界.add(计划轨迹线);
    const 实际轨迹线 = new 三维.Line(new 三维.BufferGeometry(), new 三维.LineBasicMaterial({ color: 0xff9a45, transparent: true, opacity: 0.9 }));
    实际轨迹线.visible = false; 世界.add(实际轨迹线);
    const 关键点组 = new 三维.Group(); 关键点组.visible = false; 世界.add(关键点组);
    路径点.forEach((点, 索引) => { if (索引 === 0 || 任务.路径[索引].类型 === "观察") { const 标记 = new 三维.Mesh(new 三维.SphereGeometry(2.2, 12, 8), 克隆材质("导航青")); 标记.position.copy(点); 关键点组.add(标记); } });
    无人机系统 = { 总成, 旋翼组, 场景实体组, 障碍, 目标, 任务, 计划轨迹线, 实际轨迹线, 关键点组 };
    应用轨迹显示();
    const 面板 = document.getElementById("task-hud"); if (面板) { 面板.hidden = false; document.getElementById("task-name").textContent = 任务.名称; }
  }

  function 创建通用实体对象(实体) {
    const 组 = new 三维.Group(), 几何 = 实体.几何 || {}, 尺寸 = 几何.尺寸 || [], 材质 = 克隆材质(几何.材质 || "结构银");
    let 网格;
    if (几何.类型 === "方盒") 网格 = new 三维.Mesh(new 三维.BoxGeometry(尺寸[0] || 30, 尺寸[1] || 30, 尺寸[2] || 30), 材质);
    else if (几何.类型 === "圆柱")网格 = new 三维.Mesh(new 三维.CylinderGeometry(尺寸[0] || 12, 尺寸[0] || 12, 尺寸[1] || 50, 28), 材质);
    else if (几何.类型 === "圆环") { 网格 = new 三维.Mesh(new 三维.TorusGeometry(尺寸[0] || 20, 尺寸[1] || 2, 10, 40), 材质); 网格.rotation.x = Math.PI / 2; }
    else if (几何.类型 === "检测标记") {
      const 半径 = 尺寸[0] || 8;
      网格 = new 三维.Mesh(new 三维.BoxGeometry(半径 * 1.45, 半径 * 1.9, 3.2), 材质);
      const 环 = new 三维.Mesh(new 三维.TorusGeometry(半径 * 1.3, 1.15, 8, 32), 克隆材质("导航青")); 环.position.z = 2.4; 组.add(环);
      const 中心 = new 三维.Mesh(new 三维.SphereGeometry(2.3, 12, 8), 克隆材质("信号橙")); 中心.position.z = 3; 组.add(中心);
    }
    else 网格 = new 三维.Mesh(new 三维.SphereGeometry(尺寸[0] || 8, 20, 14), 材质);
    if (实体.类别 === "区域") { 网格.material.transparent = true; 网格.material.opacity = 0.34; }
    组.add(网格); return 组;
  }

  let 任务场景 = null;
  function 创建任务场景() {
    const 配置 = 项目.任务场景;
    const 任务 = 项目.任务?.[0];
    if (!配置 || !任务 || !机械手) return;
    const 场景组 = new 三维.Group(); 场景组.name = "能源核心更换场景"; 世界.add(场景组);
    const 金属 = new 三维.MeshStandardMaterial({ color: 0x28485a, metalness: 0.72, roughness: 0.35 });
    const 深色 = new 三维.MeshStandardMaterial({ color: 0x10202b, metalness: 0.62, roughness: 0.48 });
    const 青光 = new 三维.MeshStandardMaterial({ color: 0x52efff, emissive: 0x0c91a3, emissiveIntensity: 1.8, metalness: 0.28, roughness: 0.23 });
    const 橙光 = new 三维.MeshStandardMaterial({ color: 0xff9a45, emissive: 0x7b2c06, emissiveIntensity: 1.25, metalness: 0.35, roughness: 0.28 });
    const 添加网格 = (几何, 材质, 位置, 父级 = 场景组) => { const 网格 = new 三维.Mesh(几何, 材质); 网格.position.fromArray(位置); 网格.castShadow = true; 网格.receiveShadow = true; 父级.add(网格); return 网格; };

    const 初始 = 配置.核心初始位置;
    const 供料台 = new 三维.Group(); 供料台.position.set(初始[0], 0, 初始[2]); 场景组.add(供料台);
    添加网格(new 三维.BoxGeometry(82, 5, 66), 深色, [0, -1.5, 0], 供料台);
    [-23, 23].forEach(z => 添加网格(new 三维.BoxGeometry(64, 5, 8), 金属, [0, 2.5, z], 供料台));
    [-28, 28].forEach(x => 添加网格(new 三维.BoxGeometry(8, 12, 52), 金属, [x, 6, 0], 供料台));
    const 供料标签 = 标签精灵("能源核心供料位"); 供料标签.position.set(0, 42, 0); 供料台.add(供料标签);

    const 核心 = new 三维.Group(); 核心.name = "能源核心"; 场景组.add(核心);
    const 核心体 = 添加网格(new 三维.CylinderGeometry(6.5, 6.5, 30, 28), 青光.clone(), [0, 0, 0], 核心);
    [-10, 10].forEach(y => { const 环 = 添加网格(new 三维.TorusGeometry(7.8, 1.25, 8, 28), 橙光.clone(), [0, y, 0], 核心); 环.rotation.x = Math.PI / 2; });
    const 核心光 = new 三维.PointLight(0x48eaff, 48, 95); 核心.add(核心光);

    const 门位置 = 配置.检测门位置;
    const 检测门 = new 三维.Group(); 检测门.position.fromArray(门位置); 场景组.add(检测门);
    [-85, 85].forEach(x => 添加网格(new 三维.BoxGeometry(11, 132, 13), 金属, [x, 66, 0], 检测门));
    添加网格(new 三维.BoxGeometry(181, 11, 13), 金属, [0, 132, 0], 检测门);
    const 扫描面 = 添加网格(new 三维.BoxGeometry(158, 108, 1.5), new 三维.MeshBasicMaterial({ color: 0x38e9ff, transparent: true, opacity: 0.12, side: 三维.DoubleSide }), [0, 72, 0], 检测门);
    扫描面.castShadow = false;
    const 门标签 = 标签精灵("姿态检测门"); 门标签.position.set(0, 153, 0); 检测门.add(门标签);

    const 障碍位置 = 配置.障碍柱位置;
    const 障碍组 = new 三维.Group(); 障碍组.position.fromArray(障碍位置); 场景组.add(障碍组);
    添加网格(new 三维.CylinderGeometry(19, 24, 95, 28), 深色, [0, 47.5, 0], 障碍组);
    const 警示环 = 添加网格(new 三维.TorusGeometry(25, 2.2, 8, 40), 橙光.clone(), [0, 46, 0], 障碍组); 警示环.rotation.x = Math.PI / 2;
    const 障碍标签 = 标签精灵("受限区域"); 障碍标签.position.set(0, 112, 0); 障碍组.add(障碍标签);

    const 接口位置 = 配置.安装接口位置;
    const 安装接口 = new 三维.Group(); 安装接口.position.fromArray(接口位置); 场景组.add(安装接口);
    const 接口壳体 = new 三维.Group(); 安装接口.add(接口壳体);
    [-13, 13].forEach(x => { const 外环 = 添加网格(new 三维.TorusGeometry(20.5, 3.2, 10, 42), 深色.clone(), [x, 0, 0], 接口壳体); 外环.rotation.y = Math.PI / 2; });
    [[0, 18, 0], [0, -18, 0], [0, 0, 18], [0, 0, -18]].forEach(位置 => 添加网格(new 三维.BoxGeometry(26, 5, 5), 金属.clone(), 位置, 接口壳体));
    const 引导筒 = 添加网格(new 三维.CylinderGeometry(10.5, 15, 26, 36, 1, true), new 三维.MeshStandardMaterial({ color: 0x2b8598, emissive: 0x064d5c, emissiveIntensity: 1.1, transparent: true, opacity: 0.32, side: 三维.DoubleSide }), [0, 0, 0], 安装接口); 引导筒.rotation.z = Math.PI / 2;
    const 对位环 = 添加网格(new 三维.TorusGeometry(12, 1.5, 10, 42), 青光.clone(), [-14, 0, 0], 安装接口); 对位环.rotation.y = Math.PI / 2;
    const 目标轴几何 = new 三维.BufferGeometry().setFromPoints([new 三维.Vector3(-54, 0, 0), new 三维.Vector3(18, 0, 0)]);
    const 目标轴 = new 三维.Line(目标轴几何, new 三维.LineDashedMaterial({ color: 0x79f7ff, dashSize: 4, gapSize: 3, transparent: true, opacity: 0.8 })); 目标轴.computeLineDistances(); 目标轴.visible = false; 安装接口.add(目标轴);
    const 接口标签 = 标签精灵("能源舱安装接口"); 接口标签.position.set(0, 38, 0); 安装接口.add(接口标签);

    const 计划点 = 生成计划轨迹(任务);
    const 计划材质 = new 三维.LineBasicMaterial({ color: new 三维.Color(配置.计划轨迹颜色), transparent: true, opacity: 0.5 });
    const 计划轨迹线 = new 三维.Line(new 三维.BufferGeometry().setFromPoints(计划点), 计划材质); 计划轨迹线.visible = false; 场景组.add(计划轨迹线);
    机械手.轨迹线.material.color.set(配置.实际轨迹颜色);
    机械手.轨迹线.material.opacity = 0.9;
    const 关键点组 = new 三维.Group(); 关键点组.visible = false; 场景组.add(关键点组);
    计划点.filter((_, 索引) => 索引 % 18 === 0).forEach(点 => 添加网格(new 三维.SphereGeometry(2.2, 10, 8), 青光.clone(), 点.toArray(), 关键点组));

    const 安全标记 = 添加网格(new 三维.SphereGeometry(4.2, 14, 10), new 三维.MeshBasicMaterial({ color: 0x63f2a5, transparent: true, opacity: 0.85 }), [0, 0, 0], 场景组); 安全标记.visible = false;
    任务场景 = { 场景组, 核心, 核心体, 核心光, 供料台, 检测门, 扫描面, 障碍组, 安装接口, 接口壳体, 引导筒, 对位环, 目标轴, 计划轨迹线, 关键点组, 安全标记, 任务 };
    重置任务核心();
    配置夹爪抓取姿态();
    const 面板 = document.getElementById("task-hud"); if (面板) { 面板.hidden = false; document.getElementById("task-name").textContent = 配置.任务名称; }
  }

  function 配置夹爪抓取姿态() {
    if (!机械手?.夹持器 || !任务场景?.核心) return;
    const 抓取帧 = 任务场景.任务.关键帧.find(帧 => 帧.时间 === 5) || 任务场景.任务.关键帧[0];
    const 保存角度 = 项目.关节.map(定义 => 状态.关节角度.get(定义.编号) ?? 定义.默认角度);
    项目.关节.forEach((定义, 索引) => 设置关节(定义.编号, 抓取帧.角度[索引]));
    模型根.updateMatrixWorld(true); 任务场景.核心.updateMatrixWorld(true);
    const 相对矩阵 = new 三维.Matrix4().copy(机械手.末端点.matrixWorld).invert().multiply(任务场景.核心.matrixWorld);
    相对矩阵.decompose(机械手.夹持器.position, 机械手.夹持器.quaternion, 机械手.夹持器.scale);
    项目.关节.forEach((定义, 索引) => 设置关节(定义.编号, 保存角度[索引]));
    设置夹爪开度(24, "张开待命");
  }

  function 设置夹爪开度(开度, 状态文字) {
    if (!机械手?.夹爪手指) return;
    const 限定开度 = 三维.MathUtils.clamp(开度, 14, 24);
    状态.夹爪开度 = 限定开度;
    状态.夹爪状态 = 状态文字;
    机械手.夹爪手指.forEach(({ 方向, 手指组 }) => {
      手指组.position.x = 方向 * (限定开度 / 2 + 2.5);
      手指组.rotation.z = 方向 * 三维.MathUtils.degToRad((限定开度 - 14) * 0.7);
    });
    const 开度输出 = document.getElementById("grip-gap");
    const 状态输出 = document.getElementById("grip-state");
    const 进度 = document.getElementById("grip-meter-bar");
    if (开度输出) 开度输出.textContent = `${限定开度.toFixed(1)} 毫米`;
    if (状态输出) 状态输出.textContent = 状态文字;
    if (进度) 进度.style.width = `${(24 - 限定开度) / 10 * 100}%`;
  }

  function 更新夹爪动作(当前时间) {
    if (当前时间 < 2) 设置夹爪开度(24, "张开待命");
    else if (当前时间 < 4) 设置夹爪开度(24, "接近能源核心");
    else if (当前时间 < 5) {
      const t = 当前时间 - 4;
      const 平滑 = t * t * (3 - 2 * t);
      设置夹爪开度(三维.MathUtils.lerp(24, 14, 平滑), "双指同步闭合");
    } else if (当前时间 < 6) 设置夹爪开度(14, "夹持锁定");
    else if (当前时间 < 27.2) 设置夹爪开度(14, "稳定夹持");
    else if (当前时间 < 27.8) {
      const t = (当前时间 - 27.2) / 0.6;
      const 平滑 = t * t * (3 - 2 * t);
      设置夹爪开度(三维.MathUtils.lerp(14, 24, 平滑), "释放能源核心");
    } else 设置夹爪开度(24, "已释放");
  }

  function 生成计划轨迹(任务) {
    const 保存角度 = 项目.关节.map(定义 => 状态.关节角度.get(定义.编号) ?? 定义.默认角度);
    const 点列 = [];
    for (let i = 0; i < 任务.关键帧.length - 1; i++) {
      const 起点 = 任务.关键帧[i], 终点 = 任务.关键帧[i + 1];
      for (let 步 = 0; 步 < 12; 步++) {
        const t = 步 / 12, 平滑 = t * t * (3 - 2 * t);
        项目.关节.forEach((定义, 索引) => 设置关节(定义.编号, 三维.MathUtils.lerp(起点.角度[索引], 终点.角度[索引], 平滑)));
        模型根.updateMatrixWorld(true);
        const 点 = new 三维.Vector3(); 机械手.末端点.getWorldPosition(点); 点列.push(点);
      }
    }
    项目.关节.forEach((定义, 索引) => 设置关节(定义.编号, 保存角度[索引]));
    return 点列;
  }

  function 应用轨迹显示() {
    if (机械手) 机械手.轨迹线.visible = 状态.显示轨迹 && 状态.显示实际轨迹;
    if (任务场景) {
      任务场景.计划轨迹线.visible = 状态.显示轨迹 && 状态.显示计划轨迹;
      任务场景.关键点组.visible = 状态.显示轨迹 && 状态.显示关键点;
      任务场景.目标轴.visible = 状态.显示轨迹 && 状态.显示计划轨迹;
      const 图例 = document.querySelector(".task-legend");
      if (图例) 图例.hidden = !状态.显示轨迹;
    }
    if (无人机系统) {
      无人机系统.计划轨迹线.visible = 状态.显示轨迹 && 状态.显示计划轨迹;
      无人机系统.实际轨迹线.visible = 状态.显示轨迹 && 状态.显示实际轨迹;
      无人机系统.关键点组.visible = 状态.显示轨迹 && 状态.显示关键点;
      const 图例 = document.querySelector(".task-legend"); if (图例) 图例.hidden = !状态.显示轨迹;
    }
  }

  function 设置全部轨迹显示(值) {
    状态.显示轨迹 = 值;
    状态.显示计划轨迹 = 值;
    状态.显示实际轨迹 = 值;
    状态.显示关键点 = 值;
    document.querySelectorAll('[data-toggle="轨迹总开关"], [data-toggle="计划轨迹开关"], [data-toggle="实际轨迹开关"], [data-toggle="关键点开关"]').forEach(输入 => { 输入.checked = 值; });
    应用轨迹显示();
  }

  function 点到方盒距离(点, 中心, 半尺寸) {
    const dx = Math.abs(点.x - 中心[0]) - 半尺寸[0];
    const dy = Math.abs(点.y - 中心[1]) - 半尺寸[1];
    const dz = Math.abs(点.z - 中心[2]) - 半尺寸[2];
    const 外部 = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
    return 外部 + Math.min(Math.max(dx, dy, dz), 0);
  }

  function 点到立柱距离(点, 定义) {
    const 径向 = Math.hypot(点.x - 定义.中心[0], 点.z - 定义.中心[2]) - 定义.半径;
    const 竖向 = Math.abs(点.y - 定义.中心[1]) - 定义.半高;
    return Math.hypot(Math.max(径向, 0), Math.max(竖向, 0)) + Math.min(Math.max(径向, 竖向), 0);
  }

  function 点到对接环距离(点, 定义) {
    const 轴向 = Math.abs(点.x - 定义.中心[0]);
    const 径向 = Math.hypot(点.y - 定义.中心[1], 点.z - 定义.中心[2]);
    const 位于实体 = 轴向 <= 定义.半长 && 径向 >= 定义.内半径 && 径向 <= 定义.外半径;
    if (位于实体) return -Math.min(定义.半长 - 轴向, 径向 - 定义.内半径, 定义.外半径 - 径向);
    const dx = Math.max(轴向 - 定义.半长, 0);
    const dr = 径向 < 定义.内半径 ? 定义.内半径 - 径向 : (径向 > 定义.外半径 ? 径向 - 定义.外半径 : 0);
    return Math.hypot(dx, dr);
  }

  function 线段到障碍距离(起点, 终点, 半径, 定义) {
    let 最小 = Infinity;
    for (let i = 0; i <= 8; i++) {
      const 点 = 起点.clone().lerp(终点, i / 8);
      let 距离 = Infinity;
      if (定义.形状 === "方盒") 距离 = 点到方盒距离(点, 定义.中心, 定义.半尺寸);
      if (定义.形状 === "立柱") 距离 = 点到立柱距离(点, 定义);
      if (定义.形状 === "对接环") 距离 = 点到对接环距离(点, 定义);
      最小 = Math.min(最小, 距离 - 半径 - (定义.安全余量 || 0));
    }
    return 最小;
  }

  function 线段间距离(a0, a1, b0, b1) {
    const u = a1.clone().sub(a0), v = b1.clone().sub(b0), w = a0.clone().sub(b0);
    const A = u.dot(u), B = u.dot(v), C = v.dot(v), D = u.dot(w), E = v.dot(w);
    const 分母 = A * C - B * B;
    let s = 分母 < 1e-6 ? 0 : 三维.MathUtils.clamp((B * E - C * D) / 分母, 0, 1);
    let t = C < 1e-6 ? 0 : 三维.MathUtils.clamp((B * s + E) / C, 0, 1);
    if (A > 1e-6) s = 三维.MathUtils.clamp((B * t - D) / A, 0, 1);
    return a0.clone().addScaledVector(u, s).distanceTo(b0.clone().addScaledVector(v, t));
  }

  function 获取机械手碰撞段() {
    if (!机械手) return [];
    const 点 = [new 三维.Vector3(0, 15, 0)];
    机械手.关节组.forEach(关节 => { const p = new 三维.Vector3(); 关节.getWorldPosition(p); 点.push(p); });
    const 末端 = new 三维.Vector3(); 机械手.末端点.getWorldPosition(末端); 点.push(末端);
    return 点.slice(0, -1).map((起点, 索引) => ({ 起点, 终点: 点[索引 + 1], 半径: Math.max(4.2, 9 - 索引 * 0.55), 编号: `机械臂第${索引 + 1}段` }));
  }

  function 检查运动安全() {
    if (!任务场景 || !项目.任务场景?.碰撞体) return;
    模型根.updateMatrixWorld(true); 任务场景.场景组.updateMatrixWorld(true);
    const 段列 = 获取机械手碰撞段();
    let 最小 = Infinity, 对象 = "无", 危险点 = null;
    for (const 段 of 段列) {
      for (const 障碍 of 项目.任务场景.碰撞体) {
        const 距离 = 线段到障碍距离(段.起点, 段.终点, 段.半径, 障碍);
        if (距离 < 最小) { 最小 = 距离; 对象 = `${段.编号}—${障碍.编号}`; 危险点 = 段.起点.clone().lerp(段.终点, 0.5); }
      }
    }
    for (let i = 0; i < 段列.length; i++) for (let j = i + 3; j < 段列.length; j++) {
      const 距离 = 线段间距离(段列[i].起点, 段列[i].终点, 段列[j].起点, 段列[j].终点) - 段列[i].半径 - 段列[j].半径;
      if (距离 < 最小) { 最小 = 距离; 对象 = `${段列[i].编号}—${段列[j].编号}`; 危险点 = 段列[i].终点.clone(); }
    }
    if (状态.核心已抓取 || 状态.核心已安装) {
      const 核心位置 = new 三维.Vector3(); 任务场景.核心.getWorldPosition(核心位置);
      for (const 障碍 of 项目.任务场景.碰撞体.filter(项 => 项.形状 !== "对接环")) {
        const 原始 = 障碍.形状 === "方盒" ? 点到方盒距离(核心位置, 障碍.中心, 障碍.半尺寸) : 点到立柱距离(核心位置, 障碍);
        const 距离 = 原始 - 11.5 - (障碍.安全余量 || 0);
        if (距离 < 最小) { 最小 = 距离; 对象 = `夹爪与能源核心包络—${障碍.编号}`; 危险点 = 核心位置.clone(); }
      }
      const 接口 = 项目.任务场景.碰撞体.find(项 => 项.形状 === "对接环");
      const 径向距离 = 接口 ? Math.hypot(核心位置.y - 接口.中心[1], 核心位置.z - 接口.中心[2]) : Infinity;
      if (接口 && Math.abs(核心位置.x - 接口.中心[0]) <= 接口.半长 + 15 && 径向距离 <= 接口.外半径 + 8) {
        const 约束 = 项目.任务场景.对接约束;
        const 深度比例 = 三维.MathUtils.clamp((核心位置.x - (约束.目标位置[0] - 约束.插入深度)) / 约束.插入深度, 0, 1);
        const 允许半径 = 三维.MathUtils.lerp(接口.入口半径 || 接口.内半径, 接口.内半径, 深度比例);
        const 径向间隙 = 允许半径 - 径向距离 - 7.8;
        if (径向间隙 < 最小) { 最小 = 径向间隙; 对象 = "能源核心—对接内壁"; 危险点 = 核心位置.clone(); }
      }
    }
    状态.安全距离 = Number.isFinite(最小) ? 最小 : 999;
    状态.碰撞风险 = 状态.安全距离 < 0;
    状态.碰撞对象 = 对象;
    if (任务场景.安全标记) {
      任务场景.安全标记.visible = 状态.碰撞风险 && Boolean(危险点);
      if (危险点) 任务场景.安全标记.position.copy(危险点);
    }
    if (状态.碰撞风险 && 状态.当前动画 === "能源核心更换" && !状态.暂停) {
      状态.暂停 = true;
      状态.任务阶段 = `安全暂停｜${对象}`;
      播报(`检测到碰撞风险，已在接触前暂停：${对象}`);
    }
  }

  function 更新对接测量(当前时间) {
    if (!任务场景) return;
    const 约束 = 项目.任务场景.对接约束; if (!约束) return;
    任务场景.核心.updateMatrixWorld(true);
    const 位置 = new 三维.Vector3(); 任务场景.核心.getWorldPosition(位置);
    const 轴 = new 三维.Vector3(0, 1, 0).transformDirection(任务场景.核心.matrixWorld);
    const 目标轴 = new 三维.Vector3().fromArray(约束.接近轴).normalize();
    状态.位置误差 = Math.hypot(位置.y - 约束.目标位置[1], 位置.z - 约束.目标位置[2]);
    状态.方向误差 = 三维.MathUtils.radToDeg(Math.acos(三维.MathUtils.clamp(轴.dot(目标轴), -1, 1)));
    const 插入起点 = 约束.目标位置[0] - 约束.插入深度;
    状态.插入深度 = 三维.MathUtils.clamp(位置.x - 插入起点, 0, 约束.插入深度);
    if (当前时间 < 18) 状态.对接状态 = "运输中";
    else if (当前时间 < 21) 状态.对接状态 = "粗接近";
    else if (当前时间 < 23) 状态.对接状态 = "搜索与校准";
    else if (当前时间 < 27) 状态.对接状态 = "低速插入";
    else if (!状态.核心已安装) 状态.对接状态 = "等待锁定判定";
    else 状态.对接状态 = "锁定完成";
  }

  function 重置任务核心() {
    if (!任务场景) return;
    任务场景.场景组.add(任务场景.核心);
    任务场景.核心.position.fromArray(项目.任务场景.核心初始位置);
    任务场景.核心.rotation.set(0, 0, Math.PI / 2);
    任务场景.核心.visible = true;
    任务场景.核心光.intensity = 48;
    任务场景.对位环.material.emissiveIntensity = 1.8;
    任务场景.对位环.material.color.set(0x52efff); 任务场景.对位环.material.emissive.set(0x0c91a3);
    状态.核心已抓取 = false; 状态.核心已安装 = false; 状态.安全距离 = 999; 状态.碰撞风险 = false; 状态.碰撞对象 = "无";
    状态.对接状态 = "等待任务"; 状态.任务时间 = 0; 状态.位置误差 = null; 状态.方向误差 = null; 状态.插入深度 = 0;
    任务场景.安装接口.visible = true;
    if (任务场景.安全标记) 任务场景.安全标记.visible = false;
    设置夹爪开度(24, "张开待命");
    const 上下文面板 = document.getElementById("context-hud"); if (上下文面板) 上下文面板.hidden = true;
  }

  function 创建部件(定义) {
    if (项目.项目类型 === "环形空间站") return 创建空间站(定义);
    if (项目.项目类型 === "无人机厂房巡检") return 创建无人机(定义);
    return 创建机械手(定义);
  }

  function 更新参数(编号, 数值, 通知 = false) {
    const 定义 = 项目.参数.find(项 => 项.编号 === 编号);
    if (!定义) return;
    const 限定值 = Math.max(定义.最小值, Math.min(定义.最大值, Number(数值)));
    状态.参数.set(编号, 限定值);
    const 输出 = document.querySelector(`[data-output="${编号}"]`);
    if (输出) 输出.textContent = `${格式数值(限定值)} ${定义.单位}`;
    if (项目.项目类型 === "环形空间站") 重建空间站阵列();
    if (通知) 播报(`${定义.名称}设为 ${格式数值(限定值)}${定义.单位}`);
  }

  function 设置关节(编号, 角度, 通知 = false) {
    const 关节 = 状态.关节.get(编号);
    if (!关节) return;
    const 定义 = 关节.定义;
    const 限定角度 = Math.max(定义.最小角度, Math.min(定义.最大角度, Number(角度)));
    状态.关节角度.set(编号, 限定角度);
    const 弧度 = 三维.MathUtils.degToRad(限定角度);
    关节.对象.rotation.set(定义.轴[0] * 弧度, 定义.轴[1] * 弧度, 定义.轴[2] * 弧度);
    const 输入 = document.querySelector(`[data-joint="${编号}"]`);
    const 输出 = document.querySelector(`[data-joint-output="${编号}"]`);
    if (输入 && Number(输入.value) !== 限定角度) 输入.value = 限定角度;
    if (输出) 输出.textContent = `${格式数值(限定角度)}°`;
    if (通知) 播报(`${定义.名称}设为 ${格式数值(限定角度)}度`);
  }

  function 播放动画(编号) {
    状态.当前动画 = 编号;
    状态.暂停 = false;
    状态.动画开始 = performance.now();
    状态.姿态目标 = null;
    if (编号 === "组装演示") 更新参数("爆炸程度", 100);
    if (编号 === "能源核心更换") 准备能源任务();
    if (编号 === "厂房巡检") 准备无人机任务();
    播报(`开始：${编号}`);
  }

  function 重置无人机任务() {
    if (!无人机系统) return;
    const 首点 = 无人机系统.任务.路径[0];
    无人机系统.总成.position.fromArray(首点.位置); 无人机系统.总成.rotation.set(0, 0, 0);
    无人机系统.目标.forEach(目标 => 目标.对象.scale.setScalar(1));
    无人机系统.实际轨迹线.geometry.setFromPoints([]);
    状态.轨迹 = []; 状态.任务时间 = 0; 状态.任务阶段 = "等待任务开始"; 状态.已完成目标 = 0; 状态.当前目标 = "等待任务"; 状态.无人机安全距离 = 999; 状态.碰撞风险 = false;
    应用轨迹显示(); 更新任务面板(0, 无人机系统.任务.持续时间, "等待任务开始"); 更新无人机信息面板(false);
  }

  function 准备无人机任务() {
    if (!无人机系统) return;
    重置无人机任务(); 状态.动画开始 = performance.now(); 状态.暂停 = false; 状态.任务阶段 = "起飞并进入巡航路线";
    更新无人机信息面板(true);
  }

  function 更新无人机任务(经过, 秒差, 帧时间) {
    const 系统 = 无人机系统, 任务 = 系统?.任务; if (!系统 || !任务) return;
    const 倍速 = 状态.参数.get("运动速度") || 1, 当前时间 = Math.min(任务.持续时间, 经过 * 倍速); 状态.任务时间 = 当前时间;
    const 路径 = 任务.路径; let 当前索引 = 0;
    for (let i = 0; i < 路径.length; i++) if (当前时间 >= 路径[i].时间) 当前索引 = i;
    const 当前 = 路径[当前索引], 下一 = 路径[Math.min(路径.length - 1, 当前索引 + 1)];
    if (当前时间 <= 当前.离开时间 || 当前索引 === 路径.length - 1) 系统.总成.position.fromArray(当前.位置);
    else {
      const 比例 = 三维.MathUtils.clamp((当前时间 - 当前.离开时间) / Math.max(0.001, 下一.时间 - 当前.离开时间), 0, 1);
      系统.总成.position.fromArray(当前.位置).lerp(new 三维.Vector3().fromArray(下一.位置), 比例);
    }
    const 朝向点 = 下一?.位置 || 当前.位置, dx = 朝向点[0] - 系统.总成.position.x, dz = 朝向点[2] - 系统.总成.position.z;
    if (Math.hypot(dx, dz) > 0.1) 系统.总成.rotation.y = Math.atan2(dx, dz);
    系统.旋翼组.forEach(旋翼 => 旋翼.rotation.y += 18 * 秒差 * 旋翼.userData.旋转方向);
    状态.已完成目标 = 路径.filter(点 => 点.类型 === "观察" && 当前时间 >= 点.离开时间).length;
    const 观察中 = 当前.类型 === "观察" && 当前时间 >= 当前.时间 && 当前时间 <= 当前.离开时间;
    状态.当前目标 = 观察中 ? 当前.目标 : (下一.目标 || "维护区");
    状态.任务阶段 = 观察中 ? `定点观察｜${当前.目标}` : (当前索引 >= 路径.length - 2 ? "完成巡检｜返回维护区" : `安全巡航｜前往${状态.当前目标}`);
    系统.目标.forEach((目标, 索引) => { const 完成 = 索引 < 状态.已完成目标; 目标.对象.scale.setScalar(完成 ? 0.72 : (目标.定义.编号 === 状态.当前目标 ? 1 + Math.sin(当前时间 * 5) * 0.12 : 1)); });
    更新无人机安全();
    if (状态.碰撞风险) { 状态.暂停 = true; 状态.任务阶段 = `安全暂停｜${状态.碰撞对象}`; 播报(`检测到碰撞风险：${状态.碰撞对象}`); }
    if (状态.显示轨迹 && 状态.显示实际轨迹 && 帧时间 - 状态.上次轨迹时间 > 90) { 状态.轨迹.push(系统.总成.position.clone()); if (状态.轨迹.length > 500) 状态.轨迹.shift(); 系统.实际轨迹线.geometry.setFromPoints(状态.轨迹); 状态.上次轨迹时间 = 帧时间; }
    更新任务面板(当前时间, 任务.持续时间, 状态.任务阶段); 更新无人机信息面板(true);
    if (当前时间 >= 任务.持续时间) { 状态.暂停 = true; 状态.任务阶段 = "任务完成｜全部目标已巡检并安全返回"; 更新任务面板(任务.持续时间, 任务.持续时间, 状态.任务阶段); 播报("厂房巡检任务完成"); }
  }

  function 更新无人机安全() {
    if (!无人机系统) return;
    const 点 = 无人机系统.总成.position, 无人机半径 = 8, 安全余量 = 状态.参数.get("安全距离") || 0;
    let 最小 = Infinity, 对象 = "无";
    for (const 实体 of 无人机系统.障碍) {
      const 碰撞 = 实体.碰撞外形, 中心 = 实体.位置; let 距离 = Infinity;
      if (碰撞.形状 === "方盒" || 碰撞.形状 === "禁入体积") {
        const h = 碰撞.半尺寸, dx = Math.max(Math.abs(点.x - 中心[0]) - h[0], 0), dy = Math.max(Math.abs(点.y - 中心[1]) - h[1], 0), dz = Math.max(Math.abs(点.z - 中心[2]) - h[2], 0); 距离 = Math.hypot(dx, dy, dz) - 无人机半径 - 安全余量;
      } else if (碰撞.形状 === "立柱") {
        const 径向 = Math.max(0, Math.hypot(点.x - 中心[0], 点.z - 中心[2]) - 碰撞.半径), 竖向 = Math.max(0, Math.abs(点.y - 中心[1]) - 碰撞.半高); 距离 = Math.hypot(径向, 竖向) - 无人机半径 - 安全余量;
      }
      if (距离 < 最小) { 最小 = 距离; 对象 = `${无人机系统.总成.name}—${实体.名称}`; }
    }
    状态.无人机安全距离 = 最小; 状态.安全距离 = 最小; 状态.碰撞对象 = 对象; 状态.碰撞风险 = 最小 < 0;
  }

  function 更新无人机信息面板(显示) {
    const 面板 = document.getElementById("context-hud"), 通用 = document.getElementById("generic-readings"), 夹取 = document.getElementById("grip-readings"), 对接 = document.getElementById("docking-readings");
    if (!面板 || !通用) return;
    面板.hidden = !显示; 通用.hidden = !显示; if (夹取) 夹取.hidden = true; if (对接) 对接.hidden = true;
    if (!显示) return;
    document.getElementById("context-title").textContent = "厂房巡检状态"; document.getElementById("context-message").textContent = "指标固定显示，不跟随无人机移动";
    document.getElementById("generic-clearance").textContent = 状态.无人机安全距离 >= 900 ? "待测" : `${Math.max(0, 状态.无人机安全距离).toFixed(1)} 米`;
    document.getElementById("generic-target").textContent = 状态.当前目标;
    document.getElementById("generic-completed").textContent = `${状态.已完成目标} / ${无人机系统.目标.length}`;
  }

  function 准备能源任务() {
    if (!任务场景) return;
    const 任务 = 任务场景.任务;
    状态.已执行事件.clear(); 状态.已执行镜头.clear(); 状态.轨迹 = []; 状态.上次轨迹时间 = 0;
    状态.任务阶段 = 任务.关键帧[0].阶段;
    机械手.轨迹线.geometry.setFromPoints([]);
    任务场景.场景组.visible = true;
    重置任务核心();
    应用轨迹显示();
    项目.关节.forEach((定义, 索引) => 设置关节(定义.编号, 任务.关键帧[0].角度[索引]));
    更新任务面板(0, 任务.持续时间, 状态.任务阶段);
  }

  function 更新能源任务(经过) {
    const 任务 = 任务场景?.任务; if (!任务) return;
    const 速度 = 状态.参数.get("运动速度") || 1;
    const 当前时间 = Math.min(任务.持续时间, 经过 * 速度);
    状态.任务时间 = 当前时间;
    let 起点 = 任务.关键帧[0], 终点 = 任务.关键帧[1];
    for (let i = 0; i < 任务.关键帧.length - 1; i++) {
      if (当前时间 >= 任务.关键帧[i].时间 && 当前时间 <= 任务.关键帧[i + 1].时间) { 起点 = 任务.关键帧[i]; 终点 = 任务.关键帧[i + 1]; break; }
    }
    const 跨度 = Math.max(0.001, 终点.时间 - 起点.时间);
    const t = Math.max(0, Math.min(1, (当前时间 - 起点.时间) / 跨度));
    const 平滑 = t * t * (3 - 2 * t);
    项目.关节.forEach((定义, 索引) => 设置关节(定义.编号, 三维.MathUtils.lerp(起点.角度[索引], 终点.角度[索引], 平滑)));
    状态.任务阶段 = t < 0.58 ? 起点.阶段 : 终点.阶段;
    模型根.updateMatrixWorld(true);
    更新夹爪动作(当前时间);
    更新对接测量(当前时间);
    检查运动安全();
    if (状态.碰撞风险) { 更新任务面板(当前时间, 任务.持续时间, 状态.任务阶段); 更新上下文面板(当前时间); return; }
    任务.事件.forEach(事件 => {
      const 键 = `${事件.时间}-${事件.类型}`;
      if (当前时间 >= 事件.时间 && !状态.已执行事件.has(键)) { 状态.已执行事件.add(键); 执行任务事件(事件); }
    });
    任务.镜头脚本.forEach(镜头 => {
      const 键 = `${镜头.时间}-${镜头.视角}`;
      if (当前时间 >= 镜头.时间 && !状态.已执行镜头.has(键)) { 状态.已执行镜头.add(键); 切换相机(镜头.视角, false); }
    });
    if (任务场景.扫描面) 任务场景.扫描面.material.opacity = 当前时间 >= 10 && 当前时间 < 14 ? 0.25 + Math.sin(当前时间 * 7) * 0.08 : 0.1;
    if (当前时间 >= 18 && 当前时间 < 27) 任务场景.对位环.scale.setScalar(1 + Math.sin(当前时间 * 8) * 0.06);
    else 任务场景.对位环.scale.setScalar(1);
    更新任务面板(当前时间, 任务.持续时间, 状态.任务阶段);
    更新上下文面板(当前时间);
    if (当前时间 >= 任务.持续时间) { 状态.暂停 = true; 状态.任务阶段 = "任务完成"; 更新任务面板(任务.持续时间, 任务.持续时间, "任务完成｜能源核心已锁定"); }
  }

  function 执行任务事件(事件) {
    if (!任务场景) return;
    if (事件.类型 === "重置核心") 重置任务核心();
    if (事件.类型 === "抓取核心") {
      机械手.末端点.attach(任务场景.核心);
      状态.核心已抓取 = true; 任务场景.核心光.intensity = 78;
    }
    if (事件.类型 === "开始检测") 任务场景.扫描面.material.color.set(0x38e9ff);
    if (事件.类型 === "检测通过") 任务场景.扫描面.material.color.set(0x65ffb4);
    if (事件.类型 === "开始对位") 任务场景.对位环.material.emissiveIntensity = 3.1;
    if (事件.类型 === "发现偏差") { 任务场景.对位环.material.color.set(0xffb35f); 任务场景.对位环.material.emissive.set(0x8b3809); }
    if (事件.类型 === "开始搜索") 状态.对接状态 = "搜索与校准";
    if (事件.类型 === "对位完成") { 任务场景.对位环.material.color.set(0x6dffc1); 任务场景.对位环.material.emissive.set(0x1aa568); }
    if (事件.类型 === "开始插入") 状态.对接状态 = "低速插入";
    if (事件.类型 === "安装核心") {
      const 约束 = 项目.任务场景.对接约束;
      const 合格 = 状态.位置误差 <= 约束.位置容差 && 状态.方向误差 <= 约束.角度容差 && 状态.插入深度 >= 约束.插入深度 - 0.8 && !状态.碰撞风险;
      if (!合格) {
        状态.暂停 = true; 状态.对接状态 = "锁定拒绝";
        状态.任务阶段 = `锁定拒绝｜位置${状态.位置误差.toFixed(1)}，方向${状态.方向误差.toFixed(1)}°`;
        播报("对接误差未达标，系统拒绝锁定"); return;
      }
      任务场景.安装接口.attach(任务场景.核心);
      状态.核心已抓取 = false; 状态.核心已安装 = true; 状态.对接状态 = "锁定完成";
      任务场景.核心光.intensity = 96; 任务场景.对位环.material.color.set(0x6dffc1); 任务场景.对位环.material.emissive.set(0x1aa568);
    }
    if (事件.类型 === "释放核心") 状态.核心已抓取 = false;
    状态.任务阶段 = 事件.文字;
    播报(事件.文字);
  }

  function 更新任务面板(当前时间, 总时间, 阶段) {
    const 面板 = document.getElementById("task-hud"); if (!面板) return;
    面板.hidden = false;
    document.getElementById("task-time").textContent = `${当前时间.toFixed(1)} / ${总时间.toFixed(1)} 秒`;
    document.getElementById("task-stage").textContent = 阶段;
    document.getElementById("task-progress-bar").style.width = `${Math.min(100, 当前时间 / 总时间 * 100)}%`;
    const 安全 = document.getElementById("task-clearance"), 位置 = document.getElementById("task-position-error"), 方向 = document.getElementById("task-angle-error"), 深度 = document.getElementById("task-depth"), 对接 = document.getElementById("task-docking-state");
    if (安全) { 安全.textContent = 状态.安全距离 >= 900 ? "待测" : `${Math.max(0, 状态.安全距离).toFixed(1)} 毫米`; 安全.classList.toggle("danger", 状态.碰撞风险); }
    if (位置) 位置.textContent = 状态.位置误差 == null ? "—" : `${状态.位置误差.toFixed(1)} 毫米`;
    if (方向) 方向.textContent = 状态.方向误差 == null ? "—" : `${状态.方向误差.toFixed(1)}°`;
    if (深度) 深度.textContent = `${状态.插入深度.toFixed(1)} / ${(项目.任务场景?.对接约束?.插入深度 || 0).toFixed(0)} 毫米`;
    if (对接) 对接.textContent = 状态.对接状态;
  }

  function 更新上下文面板(当前时间) {
    const 面板 = document.getElementById("context-hud"); if (!面板 || !任务场景) return;
    const 夹取读数 = document.getElementById("grip-readings");
    const 对接读数 = document.getElementById("docking-readings");
    const 通用读数 = document.getElementById("generic-readings"); if (通用读数) 通用读数.hidden = true;
    const 标题 = document.getElementById("context-title");
    const 说明 = document.getElementById("context-message");
    if (当前时间 >= 1.5 && 当前时间 <= 6.5) {
      面板.hidden = false; 夹取读数.hidden = false; 对接读数.hidden = true;
      标题.textContent = "能源核心夹取";
      说明.textContent = 当前时间 < 4 ? "夹爪张开并对准核心外形" : (当前时间 < 5 ? "双指同步闭合，避免推动核心" : "夹持力已建立，准备离开供料位");
    } else if (当前时间 >= 18 && 当前时间 <= 28.3) {
      面板.hidden = false; 夹取读数.hidden = true; 对接读数.hidden = false;
      标题.textContent = "能源舱精密对接";
      说明.textContent = 当前时间 < 21 ? "保持安全间距，沿接口轴线粗接近" : (当前时间 < 23 ? "检测位置与方向偏差，执行小范围校准" : (当前时间 < 27 ? "满足精度后低速插入" : "锁定完成，夹爪释放并撤离"));
    } else {
      面板.hidden = true;
    }
  }

  function 应用姿态(编号) {
    const 姿态 = 项目.姿态 && 项目.姿态.find(项 => 项.编号 === 编号);
    if (!姿态) return;
    状态.当前动画 = null;
    状态.姿态目标 = 姿态.角度.slice();
    状态.暂停 = false;
    播报(`切换到${姿态.名称}`);
  }

  function 重置项目() {
    项目.参数.forEach(定义 => {
      状态.参数.set(定义.编号, 定义.默认值);
      const 输入 = document.querySelector(`[data-parameter="${定义.编号}"]`);
      if (输入) 输入.value = 定义.默认值;
      更新参数(定义.编号, 定义.默认值);
    });
    项目.关节.forEach(定义 => 设置关节(定义.编号, 定义.默认角度));
    状态.当前动画 = null; 状态.暂停 = true; 状态.自动关节 = null; 状态.姿态目标 = null; 状态.轨迹 = [];
    if (空间站) { 空间站.旋转核心.rotation.set(0, 0, 0); 空间站.外环旋转组.rotation.set(0, 0, 0); }
    if (机械手) 机械手.轨迹线.geometry.setFromPoints([]);
    if (任务场景) { 重置任务核心(); 应用轨迹显示(); 更新任务面板(0, 任务场景.任务.持续时间, "等待任务开始"); }
    if (无人机系统) 重置无人机任务();
    切换相机("整体", false);
    播报("已恢复默认状态");
  }

  let 已加载 = false;
  function 加载项目(数据 = 项目) {
    校验项目(数据);
    if (已加载) {
      项目 = structuredClone(数据);
      if (机械手?.轨迹线) {
        世界.remove(机械手.轨迹线);
        机械手.轨迹线.geometry.dispose();
        机械手.轨迹线.material.dispose();
      }
      if (任务场景?.场景组) { 清空对象(任务场景.场景组); 世界.remove(任务场景.场景组); 任务场景 = null; }
      [无人机系统?.计划轨迹线, 无人机系统?.实际轨迹线, 无人机系统?.关键点组].filter(Boolean).forEach(对象 => 世界.remove(对象));
      清空对象(模型根); 清空对象(世界); 世界.add(模型根); 模型根.name = 项目.元数据.名称;
      状态.部件.clear(); 状态.关节.clear(); 状态.关节角度.clear(); 状态.参数.clear();
      空间站 = null; 机械手 = null; 无人机系统 = null; 是否空间站 = 项目.项目类型 === "环形空间站"; 是否无人机 = 项目.项目类型 === "无人机厂房巡检"; 显示设置 = 项目.全局?.显示设置 || 项目.世界?.显示设置 || {};
      场景.background = new 三维.Color(显示设置.背景颜色 || (是否空间站 ? 0x03070d : 0x0d151e)); 场景.fog = new 三维.FogExp2(场景.background, 显示设置.雾密度 ?? 0.0007); 渲染器.toneMappingExposure = 显示设置.曝光 || 1.35;
      项目.参数.forEach(定义 => 状态.参数.set(定义.编号, 定义.默认值));
      创建环境();
      创建部件(项目.部件[0]);
      重建动态界面();
      重置项目();
      return 项目;
    }
    项目 = 数据;
    项目.参数.forEach(定义 => 状态.参数.set(定义.编号, 定义.默认值));
    创建环境();
    创建部件(项目.部件[0]);
    构建界面();
    切换相机("整体", false);
    状态.暂停 = false;
    状态.当前动画 = 项目.项目类型 === "环形空间站" ? "正常运行" : null;
    已加载 = true;
    return 项目;
  }

  function 校验项目(数据) {
    if (!数据 || typeof 数据 !== "object") throw new Error("项目数据无效");
    ["部件", "参数", "关节", "动画", "相机预设"].forEach(键 => { if (!Array.isArray(数据[键])) throw new Error(`项目缺少${键}列表`); });
    const 编号集合 = new Set();
    数据.部件.forEach(部件 => {
      if (编号集合.has(部件.编号)) throw new Error(`部件编号重复：${部件.编号}`);
      编号集合.add(部件.编号);
    });
    数据.部件.forEach(部件 => { if (部件.父部件 && !编号集合.has(部件.父部件)) throw new Error(`父部件不存在：${部件.父部件}`); });
    数据.参数.forEach(参数 => { if (参数.默认值 < 参数.最小值 || 参数.默认值 > 参数.最大值) throw new Error(`参数超界：${参数.编号}`); });
    数据.关节.forEach(关节 => { if (!编号集合.has(关节.子部件)) throw new Error(`关节子部件不存在：${关节.子部件}`); });
    if (数据.格式版本 === "2.0") {
      const 实体编号 = new Set(), 几何白名单 = new Set(["装配组","方盒","圆柱","球体","圆环","胶囊","无人机","机械臂","空间站","检测标记"]), 动作白名单 = new Set(["接近","抓取","绑定","抬升","搬运","穿越","绕障","巡航","观察","停留","对准","搜索","插入","锁定","释放","撤离","返回","完成","安全暂停"]);
      if (!数据.世界?.边界 || !Array.isArray(数据.实体) || !Array.isArray(数据.约束) || !数据.表现 || !数据.生成记录) throw new Error("项目数据2.0结构不完整");
      数据.实体.forEach(实体 => { if (实体编号.has(实体.编号)) throw new Error(`实体编号重复：${实体.编号}`); 实体编号.add(实体.编号); if (!几何白名单.has(实体.几何?.类型)) throw new Error(`未知几何：${实体.几何?.类型}`); });
      数据.实体.forEach(实体 => { if (实体.父级 && !实体编号.has(实体.父级)) throw new Error(`实体父级不存在：${实体.父级}`); });
      数据.任务.forEach(任务 => (任务.阶段 || []).forEach(阶段 => { if (!动作白名单.has(阶段.动作?.类型)) throw new Error(`未知动作：${阶段.动作?.类型}`); }));
      const 文本 = JSON.stringify(数据); if (/(?:https?:\/\/|javascript:|data:text\/html)/i.test(文本)) throw new Error("项目数据包含禁止的网络或脚本地址");
    }
    return true;
  }

  function 验证项目(数据) { try { 校验项目(dataOrProject(数据)); return { 通过: true, 错误: [] }; } catch (错误) { return { 通过: false, 错误: [错误.message] }; } }
  function dataOrProject(数据) { return 数据 || 项目; }

  function 格式数值(数值) { return Number.isInteger(数值) ? String(数值) : Number(数值).toFixed(2).replace(/0+$/, "").replace(/\.$/, ""); }
  function 播报(消息) {
    const 元素 = document.getElementById("live-message");
    元素.textContent = 消息; 元素.classList.add("show");
    clearTimeout(播报.计时器); 播报.计时器 = setTimeout(() => 元素.classList.remove("show"), 1700);
  }

  function 构建界面() {
    重建动态界面();
    document.getElementById("play-button").addEventListener("click", () => {
      状态.暂停 = false;
      if (!状态.当前动画) 播放动画(项目.项目类型 === "环形空间站" ? "正常运行" : (项目.任务?.length ? 项目.任务[0].编号 : "全轴联动"));
      else 播报("继续播放");
    });
    document.getElementById("pause-button").addEventListener("click", () => { 状态.暂停 = true; 播报("动画已暂停"); });
    document.getElementById("reset-button").addEventListener("click", 重置项目);
    document.getElementById("quality-button").addEventListener("click", 切换画质);
    const 面板按钮 = document.getElementById("panel-toggle-button");
    if (面板按钮) 面板按钮.addEventListener("click", () => {
      const 工作区 = document.querySelector(".workspace");
      const 已收起 = 工作区.classList.toggle("panel-collapsed");
      面板按钮.setAttribute("aria-pressed", String(已收起));
      面板按钮.textContent = 已收起 ? "展开控制" : "收起控制";
      setTimeout(调整尺寸, 240);
    });
  }

  function 重建动态界面() {
    document.getElementById("app-title").textContent = 项目.元数据.名称;
    document.getElementById("project-name").textContent = 项目.元数据.名称;
    document.getElementById("project-description").textContent = 项目.元数据.说明;
    document.getElementById("part-count").textContent = 项目.部件.length;
    document.getElementById("joint-count").textContent = 项目.关节.length;
    document.getElementById("unit-label").textContent = 项目.全局?.单位 || 项目.世界?.单位 || "场景单位";
    ["camera-buttons", "flow-explanation", "parameter-controls", "joint-controls", "animation-controls", "part-tree"].forEach(编号 => { const 元素 = document.getElementById(编号); if (元素) 元素.replaceChildren(); });
    ["flow-section", "joint-section", "animation-section", "part-section"].forEach(编号 => { const 元素 = document.getElementById(编号); if (元素) 元素.hidden = false; });
    构建相机按钮(); 构建任务说明(); 构建参数控件(); 构建关节控件(); 构建动画控件(); 构建部件树();
  }

  function 构建任务说明() {
    const 区域 = document.getElementById("flow-section");
    const 容器 = document.getElementById("flow-explanation");
    const 流程 = 项目.任务场景?.任务流程 || 项目.表现?.阶段说明;
    if (!区域 || !容器 || !流程?.length) { if (区域) 区域.hidden = true; return; }
    区域.hidden = false; 容器.replaceChildren();
    流程.forEach(步骤 => {
      const 项 = document.createElement("div"); 项.className = "flow-item";
      项.innerHTML = `<strong>${步骤.阶段}｜${步骤.编号}</strong><small>${步骤.说明}</small>`;
      容器.appendChild(项);
    });
  }

  function 构建相机按钮() {
    const 容器 = document.getElementById("camera-buttons");
    项目.相机预设.filter(预设 => !预设.脚本专用).forEach(预设 => {
      const 按钮 = document.createElement("button"); 按钮.type = "button"; 按钮.textContent = 预设.名称;
      按钮.addEventListener("click", () => 切换相机(预设.编号)); 容器.appendChild(按钮);
    });
  }

  function 构建参数控件() {
    const 容器 = document.getElementById("parameter-controls");
    项目.参数.forEach(定义 => {
      const 控件 = document.createElement("div"); 控件.className = "control";
      控件.innerHTML = `<div class="control-head"><label for="parameter-${定义.编号}">${定义.名称}</label><output data-output="${定义.编号}">${格式数值(定义.默认值)} ${定义.单位}</output></div><input id="parameter-${定义.编号}" data-parameter="${定义.编号}" type="range" min="${定义.最小值}" max="${定义.最大值}" step="${定义.步长}" value="${定义.默认值}">`;
      控件.querySelector("input").addEventListener("input", 事件 => 更新参数(定义.编号, 事件.target.value));
      控件.querySelector("input").addEventListener("change", 事件 => 更新参数(定义.编号, 事件.target.value, true));
      容器.appendChild(控件);
    });
    if (项目.项目类型 === "环形空间站") {
      [{键:"显示连接臂",名:"显示连接臂"},{键:"显示编号",名:"显示舱段编号"},{键:"显示坐标",名:"显示辅助坐标"}].forEach(项 => 添加开关(容器, 项.名, 状态[项.键], 值 => { 状态[项.键] = 值; if (项.键 === "显示坐标") 坐标辅助.visible = 值; else 重建空间站阵列(); }));
    } else {
      添加开关(容器, "显示全部运动轨迹", 状态.显示轨迹, 值 => 设置全部轨迹显示(值), "轨迹总开关");
      添加开关(容器, "显示计划轨迹", 状态.显示计划轨迹, 值 => { 状态.显示计划轨迹 = 值; 应用轨迹显示(); }, "计划轨迹开关");
      添加开关(容器, "显示实际轨迹", 状态.显示实际轨迹, 值 => { 状态.显示实际轨迹 = 值; 应用轨迹显示(); }, "实际轨迹开关");
      添加开关(容器, "显示关键姿态点", 状态.显示关键点, 值 => { 状态.显示关键点 = 值; 应用轨迹显示(); }, "关键点开关");
    }
  }

  function 添加开关(容器, 名称, 初始值, 回调, 编号 = "") {
    const 行 = document.createElement("label"); 行.className = "toggle-row";
    行.innerHTML = `<span>${名称}</span><input type="checkbox" ${初始值 ? "checked" : ""} aria-label="${名称}" ${编号 ? `data-toggle="${编号}"` : ""}>`;
    行.querySelector("input").addEventListener("change", 事件 => { 回调(事件.target.checked); 播报(`${名称}${事件.target.checked ? "已开启" : "已关闭"}`); });
    容器.appendChild(行);
  }

  function 构建关节控件() {
    const 容器 = document.getElementById("joint-controls");
    const 区域 = document.getElementById("joint-section");
    if (!项目.关节.length || 项目.项目类型 === "环形空间站") { 区域.hidden = true; return; }
    项目.关节.forEach(定义 => {
      const 控件 = document.createElement("div"); 控件.className = "control";
      控件.innerHTML = `<div class="control-head"><label for="joint-${定义.编号}">${定义.名称}</label><output data-joint-output="${定义.编号}">${定义.默认角度}°</output></div><input id="joint-${定义.编号}" data-joint="${定义.编号}" type="range" min="${定义.最小角度}" max="${定义.最大角度}" step="1" value="${定义.默认角度}"><div class="control-row"><button type="button" data-auto-joint="${定义.编号}" aria-pressed="false">单轴自动</button></div>`;
      控件.querySelector("input").addEventListener("input", 事件 => { 状态.当前动画 = null; 状态.姿态目标 = null; 设置关节(定义.编号, 事件.target.value); });
      控件.querySelector("input").addEventListener("change", 事件 => 设置关节(定义.编号, 事件.target.value, true));
      控件.querySelector("button").addEventListener("click", 事件 => {
        const 是否同轴 = 状态.自动关节 === 定义.编号;
        document.querySelectorAll("[data-auto-joint]").forEach(按钮 => 按钮.setAttribute("aria-pressed", "false"));
        状态.自动关节 = 是否同轴 ? null : 定义.编号; 状态.当前动画 = 状态.自动关节 ? "单轴自动" : null; 状态.动画开始 = performance.now(); 状态.暂停 = false;
        事件.currentTarget.setAttribute("aria-pressed", String(!是否同轴));
        播报(是否同轴 ? "单轴自动已停止" : `${定义.名称}开始自动运动`);
      });
      容器.appendChild(控件);
    });
  }

  function 构建动画控件() {
    const 容器 = document.getElementById("animation-controls");
    const 动画网格 = document.createElement("div"); 动画网格.className = "preset-grid";
    项目.动画.forEach(动画 => {
      const 按钮 = document.createElement("button"); 按钮.type = "button"; 按钮.textContent = 动画.名称;
      按钮.addEventListener("click", () => 播放动画(动画.编号)); 动画网格.appendChild(按钮);
    });
    容器.appendChild(动画网格);
    if (项目.姿态) {
      const 标题 = document.createElement("p"); 标题.textContent = "预设姿态"; 标题.style.cssText = "font-size:12px;color:#9bb0bf;margin:13px 0 7px"; 容器.appendChild(标题);
      const 姿态网格 = document.createElement("div"); 姿态网格.className = "preset-grid";
      项目.姿态.forEach(姿态 => { const 按钮 = document.createElement("button"); 按钮.type = "button"; 按钮.textContent = 姿态.名称; 按钮.addEventListener("click", () => 应用姿态(姿态.编号)); 姿态网格.appendChild(按钮); });
      容器.appendChild(姿态网格);
    }
  }

  function 构建部件树() {
    const 容器 = document.getElementById("part-tree");
    项目.部件.forEach(定义 => {
      const 行 = document.createElement("div"); 行.className = "control-row";
      const 按钮 = document.createElement("button"); 按钮.type = "button"; 按钮.className = "tree-item";
      按钮.style.paddingLeft = `${10 + 12 * 获取深度(定义)}px`;
      按钮.innerHTML = `<span class="swatch"></span><span>${定义.名称}</span><small>选择</small>`;
      按钮.addEventListener("click", () => 选择部件(定义.编号));
      const 显隐 = document.createElement("button"); 显隐.type = "button"; 显隐.textContent = "隐藏"; 显隐.setAttribute("aria-label", `隐藏${定义.名称}`);
      显隐.addEventListener("click", () => { const 部件 = 状态.部件.get(定义.编号); if (!部件) return; 部件.可见 = !部件.可见; 部件.对象.visible = 部件.可见; 显隐.textContent = 部件.可见 ? "隐藏" : "显示"; });
      行.append(按钮, 显隐); 容器.appendChild(行);
    });
  }

  function 获取深度(定义) { let 深度 = 0, 当前 = 定义; while (当前 && 当前.父部件) { 深度++; 当前 = 项目.部件.find(项 => 项.编号 === 当前.父部件); } return 深度; }

  function 选择部件(编号) {
    if (状态.选择部件) 高亮部件(状态.选择部件, false);
    状态.选择部件 = 编号;
    高亮部件(编号, true);
    const 部件 = 状态.部件.get(编号);
    if (部件) 播报(`已选择：${部件.名称}`);
  }

  function 高亮部件(编号, 开启) {
    const 部件 = 状态.部件.get(编号); if (!部件) return;
    部件.对象.traverse(节点 => {
      if (!节点.isMesh || !节点.material) return;
      const 原颜色 = 节点.material.userData.原颜色;
      if (原颜色) 节点.material.color.copy(开启 ? new 三维.Color(0x7ef6ff) : 原颜色);
      if (节点.material.emissive) {
        const 原光 = 节点.material.userData.原自发光 || new 三维.Color(0x000000);
        节点.material.emissive.copy(开启 ? new 三维.Color(0x0c6372) : 原光);
      }
    });
  }

  const 相机状态 = { 目标: new 三维.Vector3(), 方位: 0.75, 仰角: 0.48, 距离: 300, 目标方位: null, 目标仰角: null, 目标距离: null, 目标点: null };
  function 切换相机(编号, 通知 = true) {
    const 预设 = 项目.相机预设.find(项 => 项.编号 === 编号) || 项目.相机预设[0];
    const 位置 = new 三维.Vector3().fromArray(预设.位置); const 目标 = new 三维.Vector3().fromArray(预设.目标);
    const 偏移 = 位置.clone().sub(目标); const 距离 = 偏移.length();
    相机状态.目标方位 = Math.atan2(偏移.z, 偏移.x); 相机状态.目标仰角 = Math.asin(偏移.y / 距离); 相机状态.目标距离 = 距离; 相机状态.目标点 = 目标;
    if (通知) 播报(`切换到${预设.名称}视角`);
  }

  function 更新相机() {
    if (相机状态.目标方位 !== null) {
      相机状态.方位 += (相机状态.目标方位 - 相机状态.方位) * 0.09;
      相机状态.仰角 += (相机状态.目标仰角 - 相机状态.仰角) * 0.09;
      相机状态.距离 += (相机状态.目标距离 - 相机状态.距离) * 0.09;
      相机状态.目标.lerp(相机状态.目标点, 0.09);
      if (Math.abs(相机状态.目标距离 - 相机状态.距离) < 0.1) 相机状态.目标方位 = null;
    }
    const 水平 = Math.cos(相机状态.仰角) * 相机状态.距离;
    相机.position.set(相机状态.目标.x + Math.cos(相机状态.方位) * 水平, 相机状态.目标.y + Math.sin(相机状态.仰角) * 相机状态.距离, 相机状态.目标.z + Math.sin(相机状态.方位) * 水平);
    相机.lookAt(相机状态.目标);
  }

  let 拖动 = false, 上次X = 0, 上次Y = 0, 移动量 = 0;
  渲染器.domElement.addEventListener("pointerdown", 事件 => { 拖动 = true; 移动量 = 0; 上次X = 事件.clientX; 上次Y = 事件.clientY; 渲染器.domElement.setPointerCapture(事件.pointerId); });
  渲染器.domElement.addEventListener("pointermove", 事件 => { if (!拖动) return; const dx = 事件.clientX - 上次X, dy = 事件.clientY - 上次Y; 移动量 += Math.abs(dx) + Math.abs(dy); 相机状态.目标方位 = null; 相机状态.方位 -= dx * 0.006; 相机状态.仰角 = Math.max(-1.35, Math.min(1.35, 相机状态.仰角 + dy * 0.006)); 上次X = 事件.clientX; 上次Y = 事件.clientY; });
  渲染器.domElement.addEventListener("pointerup", 事件 => { 拖动 = false; if (移动量 < 6) 射线选择(事件); });
  渲染器.domElement.addEventListener("wheel", 事件 => { 事件.preventDefault(); 相机状态.目标方位 = null; 相机状态.目标距离 = null; 相机状态.目标点 = null; const 最大距离 = 显示设置.最大缩放距离 || (是否空间站 ? 900 : 1600); 相机状态.距离 = Math.max(45, Math.min(最大距离, 相机状态.距离 * Math.exp(事件.deltaY * 0.001))); }, { passive: false });

  function 射线选择(事件) {
    const 矩形 = 渲染器.domElement.getBoundingClientRect();
    const 指针 = new 三维.Vector2((事件.clientX - 矩形.left) / 矩形.width * 2 - 1, -(事件.clientY - 矩形.top) / 矩形.height * 2 + 1);
    const 射线 = new 三维.Raycaster(); 射线.setFromCamera(指针, 相机);
    const 命中 = 射线.intersectObjects(模型根.children, true).find(项 => 项.object.userData.部件编号);
    if (命中) 选择部件(命中.object.userData.部件编号);
  }

  function 切换画质() {
    状态.低画质 = !状态.低画质;
    渲染器.setPixelRatio(状态.低画质 ? 1 : Math.min(devicePixelRatio, 2));
    渲染器.shadowMap.enabled = !状态.低画质;
    const 按钮 = document.getElementById("quality-button"); 按钮.textContent = 状态.低画质 ? "低耗模式" : "高画质"; 按钮.setAttribute("aria-pressed", String(状态.低画质));
    if (空间站) 重建空间站阵列();
    播报(状态.低画质 ? "已启用低耗模式" : "已启用高画质");
  }

  function 更新动画(时间, 秒差) {
    if (状态.暂停 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const 经过 = (时间 - 状态.动画开始) / 1000;
    if (空间站) {
      空间站.旋转核心.rotation.y += 三维.MathUtils.degToRad(状态.参数.get("核心速度")) * 秒差;
      空间站.外环旋转组.rotation.y += 三维.MathUtils.degToRad(状态.参数.get("外环速度")) * 秒差;
      if (状态.当前动画 === "组装演示") {
        const 进度 = Math.min(1, 经过 / 8); const 数值 = 100 * (1 - (进度 * 进度 * (3 - 2 * 进度)));
        更新参数("爆炸程度", 数值); const 输入 = document.querySelector('[data-parameter="爆炸程度"]'); if (输入) 输入.value = 数值;
        if (进度 >= 1) { 状态.当前动画 = "正常运行"; 播报("组装完成"); }
      } else if (状态.当前动画 === "舱段巡览") {
        相机状态.目标方位 = null; 相机状态.方位 = 经过 * 0.24; 相机状态.仰角 = 0.18 + Math.sin(经过 * 0.3) * 0.12; 相机状态.距离 = 状态.参数.get("环形半径") * 2.05;
      }
    }
    if (机械手) 更新机械手动画(经过, 秒差, 时间);
    if (无人机系统 && 状态.当前动画 === "厂房巡检") 更新无人机任务(经过, 秒差, 时间);
  }

  function 更新机械手动画(经过, 秒差, 时间) {
    const 速度 = 状态.参数.get("运动速度");
    if (状态.当前动画 === "能源核心更换") {
      更新能源任务(经过);
    } else if (状态.姿态目标) {
      let 完成 = true;
      项目.关节.forEach((关节, 索引) => { const 当前 = 状态.关节角度.get(关节.编号); const 目标 = 状态.姿态目标[索引]; const 下一 = 三维.MathUtils.lerp(当前, 目标, Math.min(1, 秒差 * 3 * 速度)); if (Math.abs(目标 - 下一) > 0.2) 完成 = false; 设置关节(关节.编号, 下一); });
      if (完成) 状态.姿态目标 = null;
    } else if (状态.当前动画 === "全轴联动") {
      项目.关节.forEach((关节, 索引) => { const 中心 = (关节.最小角度 + 关节.最大角度) / 2; const 振幅 = (关节.最大角度 - 关节.最小角度) * (索引 === 3 ? 0.3 : 0.22); 设置关节(关节.编号, 中心 + Math.sin(经过 * 速度 * 0.75 + 索引 * 0.72) * 振幅); });
    } else if (状态.当前动画 === "单轴自动" && 状态.自动关节) {
      const 关节 = 状态.关节.get(状态.自动关节).定义; const 中心 = (关节.最小角度 + 关节.最大角度) / 2; const 振幅 = (关节.最大角度 - 关节.最小角度) * 0.45; 设置关节(关节.编号, 中心 + Math.sin(经过 * 速度) * 振幅);
    }
    if (状态.显示轨迹 && 状态.显示实际轨迹 && 时间 - 状态.上次轨迹时间 > 90) {
      const 点 = new 三维.Vector3(); 机械手.末端点.getWorldPosition(点); 状态.轨迹.push(点);
      const 最大点 = 状态.参数.get("轨迹长度"); if (状态.轨迹.length > 最大点) 状态.轨迹.splice(0, 状态.轨迹.length - 最大点);
      机械手.轨迹线.geometry.setFromPoints(状态.轨迹); 状态.上次轨迹时间 = 时间;
    }
    if (状态.当前动画 !== "能源核心更换") 检查运动安全();
  }

  let 上帧 = performance.now(), 帧计数 = 0, 帧窗口 = 上帧;
  function 循环(时间) {
    requestAnimationFrame(循环);
    const 秒差 = Math.min(0.05, (时间 - 上帧) / 1000); 上帧 = 时间;
    更新动画(时间, 秒差); 更新相机(); 渲染器.render(场景, 相机);
    帧计数++;
    if (时间 - 帧窗口 > 700) { const fps = Math.round(帧计数 * 1000 / (时间 - 帧窗口)); document.getElementById("fps-status").textContent = `${fps} 帧/秒 · ${状态.低画质 ? "低耗" : "高画质"}`; window.__LAST_FPS__ = fps; 帧计数 = 0; 帧窗口 = 时间; }
  }

  function 调整尺寸() { const 矩形 = 视口.getBoundingClientRect(); const 宽 = Math.max(1, 矩形.width), 高 = Math.max(1, 矩形.height); 相机.aspect = 宽 / 高; 相机.updateProjectionMatrix(); 渲染器.setPixelRatio(状态.低画质 ? 1 : Math.min(devicePixelRatio, 2)); 渲染器.setSize(宽, 高, false); }
  new ResizeObserver(调整尺寸).observe(视口);
  addEventListener("resize", 调整尺寸);

  function 暂停任务() { 状态.暂停 = true; 播报("任务已暂停"); return 获取状态(); }
  function 播放任务(编号) {
    状态.暂停 = false;
    播放动画(编号 || 项目.任务?.[0]?.编号 || (是否空间站 ? "正常运行" : "全轴联动"));
    return 获取状态();
  }
  function 规划任务() {
    if (是否无人机) { const 路线 = 项目.任务?.[0]?.路径 || []; return { 类型: "自由移动路线", 路线, 观察点: 路线.filter(点 => 点.类型 === "观察") }; }
    if (机械手) return { 类型: "关节关键帧", 关键帧: 项目.任务?.[0]?.关键帧 || 项目.任务?.[0]?.轨迹关键帧 || [] };
    return { 类型: "旋转装配参数", 动画: 项目.动画 || [] };
  }
  function 创建场景() { return { 项目名称: 项目.元数据.名称, 项目类型: 项目.项目类型, 部件数: 状态.部件.size, 已创建: true }; }
  function 获取状态() {
      const 末端位置 = 机械手 ? new 三维.Vector3() : (无人机系统 ? 无人机系统.总成.position.clone() : null);
      if (机械手 && 末端位置) 机械手.末端点.getWorldPosition(末端位置);
      return {
        项目类型: 项目.项目类型,
        参数: Object.fromEntries(状态.参数),
        关节角度: Object.fromEntries(状态.关节角度),
        当前动画: 状态.当前动画,
        任务阶段: 状态.任务阶段,
        当前目标: 状态.当前目标,
        已完成目标: 状态.已完成目标,
        无人机安全距离: Number.isFinite(状态.无人机安全距离) ? Number(状态.无人机安全距离.toFixed(2)) : null,
        核心已抓取: 状态.核心已抓取,
        核心已安装: 状态.核心已安装,
        夹爪: { 开度: Number(状态.夹爪开度.toFixed(2)), 状态: 状态.夹爪状态 },
        轨迹显示: { 总开关: 状态.显示轨迹, 计划轨迹: Boolean(任务场景?.计划轨迹线.visible || 无人机系统?.计划轨迹线.visible), 实际轨迹: Boolean(机械手?.轨迹线.visible || 无人机系统?.实际轨迹线.visible), 关键点: Boolean(任务场景?.关键点组.visible || 无人机系统?.关键点组.visible), 对接目标轴: Boolean(任务场景?.目标轴.visible) },
        安全检查: { 最小距离: Number(状态.安全距离.toFixed(2)), 碰撞风险: 状态.碰撞风险, 对象: 状态.碰撞对象 },
        对接测量: { 状态: 状态.对接状态, 位置误差: 状态.位置误差 == null ? null : Number(状态.位置误差.toFixed(3)), 方向误差: 状态.方向误差 == null ? null : Number(状态.方向误差.toFixed(3)), 插入深度: Number(状态.插入深度.toFixed(3)) },
        帧率: window.__LAST_FPS__ || 0,
        相机距离: Number(相机状态.距离.toFixed(2)),
        末端位置: 末端位置 ? 末端位置.toArray() : null,
        轨迹点数: 状态.轨迹.length
      };
  }

  const 通用接口 = {
    加载项目,
    验证项目,
    创建场景,
    创建部件,
    规划任务,
    播放任务,
    暂停任务,
    更新参数,
    设置参数: 更新参数,
    设置关节,
    播放动画,
    重置项目,
    打包HTML: () => `<!doctype html>\n${document.documentElement.outerHTML}`,
    获取状态,
    获取部件世界变换: 编号 => {
      const 部件 = 状态.部件.get(编号); if (!部件) return null;
      const 位置 = new 三维.Vector3(), 四元数 = new 三维.Quaternion();
      部件.对象.getWorldPosition(位置); 部件.对象.getWorldQuaternion(四元数);
      return { 位置: 位置.toArray(), 四元数: 四元数.toArray() };
    }
  };
  window.三维任务 = 通用接口;
  window.三维装配 = 通用接口;

  加载项目(); 调整尺寸(); requestAnimationFrame(循环);
})();
