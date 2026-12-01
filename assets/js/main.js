/* ============================================================
   星空背景 + 页面交互
   画布只做一件事：分层星场、闪烁、视差、流星。
   ============================================================ */
(() => {
  "use strict";

  /* ---------------------- 星空 ----------------------
     四层景深：远（海量微光）、中（主体）、近（亮星）、锚点（少量带星芒）。
     节律：一部分星按位置参与一道约 20 秒扫过天空的缓慢亮度波；
     流星以「阵雨」为单位成组出现，而不是随时随机单发。
     -------------------------------------------------- */
  const canvas = document.getElementById("starfield");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;

    const LAYERS = [
      { depth: 0.10, share: 0.56, rMin: 0.30, rMax: 0.70, aMin: 0.10, aMax: 0.32, drift: 0.006, twMin: 0.10, twMax: 0.22, spdMin: 0.0004, spdMax: 0.0009, wave: 0.30 },
      { depth: 0.30, share: 0.27, rMin: 0.50, rMax: 1.00, aMin: 0.20, aMax: 0.52, drift: 0.013, twMin: 0.14, twMax: 0.30, spdMin: 0.0006, spdMax: 0.0012, wave: 0.40 },
      { depth: 0.62, share: 0.12, rMin: 0.80, rMax: 1.50, aMin: 0.32, aMax: 0.70, drift: 0.024, twMin: 0.18, twMax: 0.34, spdMin: 0.0008, spdMax: 0.0016, wave: 0.55 },
      { depth: 1.00, share: 0.05, rMin: 1.20, rMax: 2.10, aMin: 0.50, aMax: 0.92, drift: 0.038, twMin: 0.22, twMax: 0.40, spdMin: 0.0010, spdMax: 0.0018, wave: 0.00 }
    ];
    const WAVE_SPEED = 0.0003;
    const WAVE_LEN = Math.PI * 2.5;

    const state = {
      w: 0, h: 0, dpr: 1,
      stars: [],
      meteors: [],
      raf: 0,
      last: 0,
      nextTrain: 0,
      px: 0, py: 0, tx: 0, ty: 0,
      scroll: 0, scrollTarget: 0
    };

    const rand = (a, b) => a + Math.random() * (b - a);

    function buildStars() {
      const area = state.w * state.h;
      const total = Math.round(Math.min(520, Math.max(150, area / 5200)));
      state.stars = [];

      LAYERS.forEach((layer, li) => {
        const count = Math.round(total * layer.share);
        for (let i = 0; i < count; i++) {
          const x = Math.random() * state.w;
          const y = Math.random() * state.h;
          const warm = li >= 2 && Math.random() < 0.12;
          state.stars.push({
            x, y,
            r: rand(layer.rMin, layer.rMax),
            a: rand(layer.aMin, layer.aMax),
            depth: layer.depth,
            drift: layer.drift,
            twDepth: rand(layer.twMin, layer.twMax),
            spd: rand(layer.spdMin, layer.spdMax),
            phase: Math.random() * Math.PI * 2,
            wave: Math.random() < layer.wave,
            wavePhase: (x / state.w) * WAVE_LEN,
            warm,
            flare: false
          });
        }
      });

      // 亮星锚点：取近层最亮的少数几颗，加微弱十字星芒
      const anchors = state.stars
        .filter((s) => s.depth >= 1)
        .sort((a, b) => b.r - a.r)
        .slice(0, 6);
      anchors.forEach((s) => (s.flare = true));
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      state.w = w;
      state.h = h;
      state.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
      if (reduceMotion) drawStatic();
    }

    function drawStar(s, now, ox, oy) {
      let alpha = s.a * (1 - s.twDepth + s.twDepth * Math.sin(now * s.spd + s.phase));
      if (s.wave) {
        alpha *= 0.72 + 0.28 * Math.sin(now * WAVE_SPEED + s.wavePhase);
      }
      const x = s.x + ox * s.depth;
      const y = s.y + oy * s.depth;

      if (s.r > 1.1) {
        ctx.beginPath();
        ctx.fillStyle = s.warm
          ? "rgba(255, 228, 196, " + (alpha * 0.10).toFixed(3) + ")"
          : "rgba(160, 200, 255, " + (alpha * 0.11).toFixed(3) + ")";
        ctx.arc(x, y, s.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.fillStyle = s.warm
        ? "rgba(255, 232, 205, " + alpha.toFixed(3) + ")"
        : "rgba(214, 230, 255, " + alpha.toFixed(3) + ")";
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.flare) {
        ctx.beginPath();
        ctx.strokeStyle = s.warm
          ? "rgba(255, 225, 190, " + (alpha * 0.28).toFixed(3) + ")"
          : "rgba(210, 230, 255, " + (alpha * 0.28).toFixed(3) + ")";
        ctx.lineWidth = 0.6;
        ctx.moveTo(x - s.r * 2.6, y);
        ctx.lineTo(x + s.r * 2.6, y);
        ctx.moveTo(x, y - s.r * 2.6);
        ctx.lineTo(x, y + s.r * 2.6);
        ctx.stroke();
      }
    }

    function drawStatic() {
      ctx.clearRect(0, 0, state.w, state.h);
      state.stars.forEach((s) => drawStar(s, 0, 0, 0));
    }

    function scheduleTrain(now) {
      state.nextTrain = now + rand(26000, 42000);
    }

    function spawnTrain() {
      if (state.meteors.length >= 4) return;
      const dir = Math.random() > 0.5 ? 1 : -1;
      const baseX = dir > 0 ? rand(-0.05, 0.35) * state.w : rand(0.65, 1.05) * state.w;
      const baseY = rand(-0.05, 0.22) * state.h;
      const speed = rand(0.5, 0.82);
      const slope = rand(0.55, 0.78);
      const count = Math.round(rand(2, 4));
      for (let i = 0; i < count; i++) {
        state.meteors.push({
          x: baseX + rand(-30, 30) * dir,
          y: baseY + rand(-14, 14),
          vx: dir * speed * rand(0.88, 1.08),
          vy: speed * slope * rand(0.9, 1.1),
          len: rand(100, 220),
          delay: i * rand(220, 420),
          life: 0,
          ttl: rand(950, 1500)
        });
      }
    }

    function drawMeteors(dt) {
      state.meteors = state.meteors.filter((m) => m.life < m.ttl + m.delay);
      state.meteors.forEach((m) => {
        m.life += dt;
        if (m.life < m.delay) return;
        const step = dt * 0.9;
        m.x += m.vx * step;
        m.y += m.vy * step;

        const progress = (m.life - m.delay) / m.ttl;
        const f = Math.sin(Math.PI * Math.min(1, progress));
        const fade = Math.pow(f, 1.6) * 0.85;
        const tailX = m.x - m.vx * m.len;
        const tailY = m.y - m.vy * m.len;

        const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
        grad.addColorStop(0, "rgba(255, 255, 255, " + (fade * 0.9).toFixed(3) + ")");
        grad.addColorStop(0.35, "rgba(160, 205, 255, " + (fade * 0.35).toFixed(3) + ")");
        grad.addColorStop(1, "rgba(120, 170, 255, 0)");

        ctx.beginPath();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
      });
    }

    function frame(now) {
      state.raf = requestAnimationFrame(frame);
      if (!state.last) state.last = now;
      const dt = Math.min(48, now - state.last);
      state.last = now;

      state.px += (state.tx - state.px) * 0.05;
      state.py += (state.ty - state.py) * 0.05;
      state.scroll += (state.scrollTarget - state.scroll) * 0.06;

      const ox = state.px * 16;
      const oy = state.py * 14 - state.scroll * 0.02;

      ctx.clearRect(0, 0, state.w, state.h);

      for (let i = 0; i < state.stars.length; i++) {
        const s = state.stars[i];
        s.x -= s.drift * 0.35 * dt * 0.06;
        s.y -= s.drift * dt * 0.06;
        if (s.y < -4) {
          s.y = state.h + 4;
          s.x = Math.random() * state.w;
        }
        if (s.x < -4) s.x = state.w + 4;
        drawStar(s, now, ox, oy);
      }

      if (!reduceMotion && now > state.nextTrain) {
        spawnTrain();
        scheduleTrain(now);
      }
      drawMeteors(dt);
    }

    function start() {
      cancelAnimationFrame(state.raf);
      state.last = 0;
      state.raf = requestAnimationFrame(frame);
    }

    window.addEventListener(
      "pointermove",
      (e) => {
        if (!finePointer) return;
        state.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        state.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );

    window.addEventListener(
      "scroll",
      () => {
        state.scrollTarget = Math.min(
          window.scrollY || document.documentElement.scrollTop || 0,
          window.innerHeight * 1.25
        );
      },
      { passive: true }
    );

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 180);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(state.raf);
      } else if (!reduceMotion) {
        start();
      }
    });

    resize();
    if (!reduceMotion) {
      scheduleTrain(performance.now() + rand(9000, 14000));
      start();
    }
  }

  /* ---------------------- 项目详情 ---------------------- */
  const PROJECTS = {
    campus: {
      title: "CampusWorkLink 校园兼职平台",
      meta: ["毕业设计", "2026", "独立开发"],
      lead: "面向校园场景的兼职信息撮合平台：解决兼职信息分散、信任成本高、报名流程混乱三个问题，把「发布 → 审核 → 报名 → 录用 → 到岗 → 结算」做成一条可追溯的闭环。",
      stack: ["uni-app", "Vue 3", "uniCloud", "云数据库", "微信小程序"],
      blocks: [
        {
          h: "背景与目标",
          items: [
            "校园兼职信息分散在群聊、朋友圈和公告栏，学生担心遇到虚假岗位，发布者也难以快速招满人。",
            "目标是做一个双向可信、可追溯的撮合平台：信息撮合 + 录用审核 + 过程管理，而不是简单贴帖。"
          ]
        },
        {
          h: "核心功能",
          items: [
            "学生与用工发布者双身份绑定与切换，同一账号两种身份看到不同的首页与服务入口。",
            "兼职分类浏览、关键词搜索、薪资区间与结算方式筛选，列表分页触底加载。",
            "报名 → 录用 → 确认接岗 → 到岗打卡 → 结算评价的状态机，每一步都可回溯。",
            "管理端：发布审核、违规下架、入驻审核、申诉仲裁与后台任务管理。"
          ]
        },
        {
          h: "设计思路",
          items: [
            "权限不画在界面上，而是前置到路由和数据层：三角色权限模型由云函数统一校验，客户端不直连数据库，避免越权读写。",
            "隐私默认脱敏：昵称、手机号、微信 ID 不直接展示，报名联系方式仅对已录用方可见。",
            "用统一的请求层封装登录态与错误提示，页面代码只关心自己的业务，减少重复逻辑。"
          ]
        },
        {
          h: "成果与价值",
          items: [
            "整条业务闭环可完整演示，作为毕业设计覆盖了产品闭环、权限体系与平台治理三件事，而不只是做一个页面漂亮的作业。",
            "隐私与审核机制按真实平台的思路设计，而不是演示之后才补的补丁。"
          ]
        }
      ]
    },
    lvgl: {
      title: "基于 LVGL 的 AI 车载导航对话系统",
      meta: ["嵌入式 / Linux", "2026", "个人项目"],
      lead: "在 RK3568 开发板上用 C 与 LVGL v9.4 从零构建一套车载 HMI：界面框架、地图导航、AI 助手与棋类游戏都在同一块屏幕里运行，识别到目的地后自动切换路线。",
      stack: ["C", "LVGL 9.4", "Linux", "CMake / Makefile", "交叉编译", "OpenSSL", "百度地图 API", "DeepSeek API"],
      preview: {
        title: "交互式界面预览",
        note: "按 RK3568 实机界面复刻的静态演示：左侧导航、车控胶囊、AI 助手、地图与棋类对弈均可点击。云端 AI 与局域网对战在预览中为本地模拟。",
        src: "hmi/index.html",
        linkLabel: "全屏打开预览 ↗"
      },
      gallery: {
        title: "RK3568 开发板实机运行",
        note: "以下均为开发板实拍，非模拟器截图。",
        items: [
          { src: "assets/img/lvgl-login.jpg", w: 1500, h: 910, alt: "实机运行登录页：左侧用户名密码表单与记住密码、登录按钮，右侧快捷键盘支持字母模式与大小写切换", cap: "登录 · 虚拟键盘与记住密码" },
          { src: "assets/img/lvgl-vehicle.jpg", w: 1361, h: 783, alt: "实机运行车辆中心：车辆模型、续航与胎压数据，车门锁、后备箱、除霜、座椅加热等常用控制，左侧 Dock 与底部车控栏", cap: "车辆中心 · 车辆状态与常用控制" },
          { src: "assets/img/lvgl-nav2.jpg", w: 1496, h: 819, alt: "实机运行地图导航：蓝色路线从广州塔延伸到北京，顶部提示已加载本地地图，右下角缩放与刷新控件", cap: "地图导航 · 路线规划与缩放" },
          { src: "assets/img/lvgl-chat.jpg", w: 1488, h: 877, alt: "实机运行 AI 车载助手对话：用户问「我是谁」助手说明无法获知身份信息，用户说「去北京」助手回复已规划到北京的路线并切换地图", cap: "AI 助手 · 语义交互联动导航" },
          { src: "assets/img/lvgl-gomoku.jpg", w: 1496, h: 830, alt: "实机运行五子棋界面：左侧棋盘，右侧对局状态与设置，可切换为围棋九路，提供挑战 Agnes AI 与 DeepSeek AI 按钮", cap: "棋类对弈 · Agnes / DeepSeek 双模型" }
        ]
      },
      blocks: [
        {
          h: "背景与目标",
          items: [
            "课程期间的车载 HMI 项目，不用现成框架，用 C 和 LVGL v9.4 在 RK3568 开发板上从零搭建。",
            "目标是做一套「看得见、走得通、接得上」的完整系统：界面好看、交互顺畅、能联网调用真实服务，而不是只画一张静态界面。",
            "验收标准定在实机运行——上图集全部来自开发板实拍，不是模拟器截图。"
          ]
        },
        {
          h: "核心功能",
          items: [
            "登录页：用户名密码表单、记住密码、注册入口，右侧快捷键盘支持字母模式与大小写切换。",
            "车辆中心：车辆模型、续航与胎压数据，门锁、后备箱、除霜、座椅加热等常用控制一目了然。",
            "应用中心：导航、音乐、AI 助手、车辆、游戏、空调、设置七个应用，左侧 Dock 与底部车控栏全局复用。",
            "地图导航：路线解析、地图缩放平移，瓦片图片异步下载队列。",
            "AI 助手：多轮对话，识别到目的地后直接联动地图切换路线。",
            "棋类游戏：围棋（9 路）与五子棋两种棋盘，可挑战 Agnes AI 或 DeepSeek AI，支持悔棋、认输、退出，也可搜索局域网设备对战。",
            "控制中心与全局深浅色主题切换。"
          ]
        },
        {
          h: "实现亮点",
          items: [
            "地图瓦片在主线程下载会卡顿，改为队列 + 本地缓存目录，只渲染可视区域，滑动不再掉帧。",
            "通过 HTTPS + OpenSSL 完成证书校验接入大模型，识别到目的地语义后主动切换地图。",
            "棋类模块由状态机驱动：对局状态、执子方、悔棋回溯都可回退，Agnes 与 DeepSeek 两个模型可随时切换对手。",
            "触屏点击与滑动与 LVGL 手势识别对齐，调整输入设备读取周期；图片按需解码、及时释放，避免长时间运行后内存碎片化。"
          ]
        },
        {
          h: "设计思路",
          items: [
            "布局统一：左侧 Dock + 内容区 + 底部车控栏，所有应用共用同一套骨架，新增应用不用重写页面结构。",
            "卡片、按钮、列表抽成组件，颜色与尺寸走主题变量，深浅色主题一处切换全局生效。",
            "能算的状态一律状态机化：棋局、导航、登录流程都允许回退和恢复，而不是散在各处的布尔变量。"
          ]
        },
        {
          h: "成果与价值",
          items: [
            "登录、车辆中心、应用中心、地图导航、AI 助手、棋类游戏等核心界面全部在实机可演示，见上方图集。",
            "证明了从 0 到 1 做完整车载 UI 的能力：组件体系、网络接入、状态管理、交叉编译与部署一条线走完，思路可直接复用到智能家居中控、工业 HMI 等嵌入式界面。"
          ]
        }
      ]
    },
    xianyu: {
      title: "XianYuAssistant 闲鱼自动化管理系统",
      meta: ["全栈 Web", "2026", "独立开发"],
      lead: "把闲鱼店铺的重复劳动交给程序：自动发货、自动回复、卡密仓库与订单看板，一套本地部署即可运行的管理系统。",
      stack: ["Java 21", "Spring Boot 3.5", "MyBatis-Plus", "SQLite", "Vue 3", "TypeScript", "Vite", "Element Plus"],
      blocks: [
        {
          h: "背景与目标",
          items: [
            "闲鱼店铺的消息回复和发货是高频重复劳动，人工盯窗口成本高、出错率高。",
            "目标是做一套本地部署即可运行的管理系统，把重复流程交给程序，同时保留人工随时介入的余地。"
          ]
        },
        {
          h: "核心功能",
          items: [
            "自动发货：按卡密仓库轮询取用，失败重试并记录完整发货日志。",
            "自动回复：关键词规则叠加消息意图识别，减少固定关键词的误判。",
            "消息与订单管理：聊天记录查看、快速回复、消息筛选。",
            "数据面板与桌面 / 平板 / 手机三档响应式后台。"
          ]
        },
        {
          h: "实现亮点",
          items: [
            "用 Java-WebSocket 维持长连接接收消息，MessagePack 解密后进入自动回复与自动发货流程。",
            "用 Playwright 完成扫码登录并维护 Cookie，ZXing 生成本地登录二维码。",
            "SQLite 单文件存储，整个系统拷走即可跑，不需要装数据库。"
          ]
        },
        {
          h: "成果与价值",
          items: [
            "发货、回复、订单全流程可查，异常能定位到具体订单，而不是事后翻日志猜。",
            "前后端统一错误码与提示，人工介入有明确的接管点。"
          ]
        }
      ]
    },
    agnes: {
      title: "Agnes 创作室 · dsh-agnes-media",
      meta: ["开源插件", "2026", "已发布 npm"],
      lead: "DeepSeek Harness 的侧边栏创作插件：在宿主进程里直接调用 Agnes 的生图 / 生视频接口，支持节点画布与分镜短剧，API Key 全程不下发到浏览器。",
      stack: ["Node.js", "JavaScript", "Canvas 节点图", "插件体系", "npm"],
      blocks: [
        {
          h: "背景与目标",
          items: [
            "DeepSeek Harness 的模型调用统一走 chat 端点，而 Agnes 的生图、生视频接口在另外的端点上，协议里够不着。",
            "目标是做一套侧边栏插件补齐媒体能力，且 API Key 只留在宿主进程，浏览器全程接触不到。"
          ]
        },
        {
          h: "核心功能",
          items: [
            "生视频 / 生图两个主面板：提示词、模型、时长、分辨率、参考图，提交后由宿主进程执行并落盘。",
            "ComfyUI 式节点画布：拖线连接、类型端口校验、多选框选、撤销重做与节点检查器。",
            "分镜短剧模式：镜头表、角色三视图、静帧审片，整集可按镜头批量生成。",
            "任务跑在宿主进程，关闭页面也不中断。"
          ]
        },
        {
          h: "实现亮点",
          items: [
            "媒体端点不在 chat 协议内，单独封装 /v1/images/generations 与 /v1/videos 的提交与轮询。",
            "节点图的执行顺序由连线决定，改图即改跑法，不用维护两套流程定义。",
            "附带 node --check 与节点图单元测试，发布前统一跑一遍。"
          ]
        },
        {
          h: "成果与价值",
          items: [
            "已发布到 npm（10 个版本）并在 GitHub 开源，可在插件市场直接安装使用。",
            "证明了把「宿主侧执行 + 浏览器侧交互」这套插件形态完整跑通的能力。"
          ]
        }
      ],
      links: [
        { label: "GitHub 仓库 ↗", href: "https://github.com/zzsszz1122/dsh-agnes-media" },
        { label: "npm 包 ↗", href: "https://www.npmjs.com/package/dsh-agnes-media" }
      ]
    },
    cleaner: {
      title: "去水印 + AI 生成小程序",
      meta: ["小程序 / 全栈", "2026", "个人项目"],
      lead: "一个工具型小程序：粘贴短视频分享链接就能拿到无水印视频，配合激励视频解锁每日权益，同时提供 AI 生图与生视频试用。",
      stack: ["uni-app", "Vue 3", "uniCloud 云函数", "云数据库", "云存储", "广告组件"],
      blocks: [
        {
          h: "背景与目标",
          items: [
            "短视频去水印是高频工具需求，但常见实现要么收费、要么把用户导到网页广告里。",
            "目标是做一个粘贴即解析的工具小程序，用激励视频做权益体系，同时叠一层 AI 生成的增值功能。"
          ]
        },
        {
          h: "核心功能",
          items: [
            "链接解析：从分享文案中提取地址，走三通道（自定义 POST / 通用 GET / 备用源）并做失败降级。",
            "解析结果转存云存储，避免第三方直链过期；本地维护最近 50 条解析记录。",
            "激励视频：看广告解锁 1 天去水印权益，以及 AI 生图 / 生视频各 2 次。",
            "AI 生成：对接第三方图片与视频接口，前端轮询任务状态并展示结果。"
          ]
        },
        {
          h: "设计思路",
          items: [
            "HTTP 层做双实现：优先云厂商 httpclient，缺失时降级 Node 原生 https，应对云环境差异。",
            "配置读取统一走「云端环境变量优先、缺失时回退本地配置」，本地调试也能跑通。",
            "首页合并解析结果区，出结果即替换入口，减少一次页面跳转。"
          ]
        },
        {
          h: "成果与价值",
          items: [
            "完整跑通了「工具流量 + 广告权益 + AI 增值」的工具类小程序链路，从解析到变现都有明确实现。",
            "云函数做了三通道适配与降级，第三方源失效时用户无感知。"
          ]
        }
      ]
    }
    };

  const dialog = document.getElementById("projectDialog");
  const dialogContent = document.getElementById("dialogContent");
  const dialogClose = document.getElementById("dialogClose");

  function openProject(key) {
    const data = PROJECTS[key];
    if (!data || !dialog || !dialogContent) return;

    const stack = data.stack.map((s) => "<span>" + s + "</span>").join("");
    const blocks = data.blocks
      .map(
        (b) =>
          '<div class="d-block"><h4>' +
          b.h +
          "</h4><ul>" +
          b.items.map((it) => "<li>" + it + "</li>").join("") +
          "</ul></div>"
      )
      .join("");
    const links = data.links && data.links.length
      ? '<div class="d-links">' +
        data.links
          .map((l) => '<a href="' + l.href + '" target="_blank" rel="noopener">' + l.label + "</a>")
          .join("") +
        "</div>"
      : "";

    const gallery = data.gallery && data.gallery.items && data.gallery.items.length
      ? '<figure class="d-gallery"><figcaption class="d-gallery-head"><h4>' +
        data.gallery.title +
        "</h4>" +
        (data.gallery.note ? "<p>" + data.gallery.note + "</p>" : "") +
        "</figcaption><div class=\"d-gallery-grid\">" +
        data.gallery.items
          .map(
            (g) =>
              '<a class="d-shot" href="' + g.src + '" target="_blank" rel="noopener">' +
              '<img src="' + g.src + '" width="' + g.w + '" height="' + g.h + '" alt="' + g.alt + '" loading="lazy" decoding="async">' +
              "<span>" + g.cap + "</span></a>"
          )
          .join("") +
        "</div></figure>"
      : "";

    const preview = data.preview
      ? '<figure class="d-preview"><figcaption class="d-preview-head"><h4>' +
        data.preview.title +
        "</h4>" +
        (data.preview.note ? "<p>" + data.preview.note + "</p>" : "") +
        '</figcaption><div class="d-preview-frame"><iframe src="' +
        data.preview.src +
        '" title="' +
        data.preview.title +
        '" loading="lazy"></iframe></div><div class="d-preview-bar"><span>INTERACTIVE PREVIEW · 静态可交互</span><a href="' +
        data.preview.src +
        '" target="_blank" rel="noopener">' +
        (data.preview.linkLabel || "全屏打开预览 ↗") +
        "</a></div></figure>"
      : "";

    dialogContent.innerHTML =
      '<div class="d-meta">' +
      data.meta.map((m) => "<span>" + m + "</span>").join("<span>/</span>") +
      "</div>" +
      '<h3 class="d-title" id="dialogTitle">' +
      data.title +
      "</h3>" +
      '<p class="d-lead">' +
      data.lead +
      "</p>" +
      '<div class="d-stack">' +
      stack +
      "</div>" +
      preview +
      gallery +
      blocks +
      links;

    dialog.showModal();
    document.body.classList.add("is-locked");
  }

  function closeProject() {
    if (!dialog) return;
    dialog.close();
  }

  document.querySelectorAll("[data-project]").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      openProject(card.getAttribute("data-project"));
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        if (e.target.closest("a")) return;
        e.preventDefault();
        openProject(card.getAttribute("data-project"));
      }
    });
  });

  if (dialog) {
    dialogClose.addEventListener("click", closeProject);
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) closeProject();
    });
    dialog.addEventListener("close", () => document.body.classList.remove("is-locked"));
  }

  /* ---------------------- 导航 ---------------------- */
  const head = document.getElementById("siteHead");
  const menuBtn = document.getElementById("menuBtn");
  const nav = document.getElementById("nav");

  function onScroll() {
    if (head) head.classList.toggle("is-stuck", window.scrollY > 12);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  if (menuBtn && nav) {
    menuBtn.addEventListener("click", () => {
      const open = document.body.classList.toggle("nav-open");
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.querySelector(".menu-label").textContent = open ? "关闭" : "菜单";
    });
    nav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        document.body.classList.remove("nav-open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.querySelector(".menu-label").textContent = "菜单";
      });
    });
  }

  const links = Array.from(document.querySelectorAll('.nav a[href^="#"]'));
  const sections = links
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id));
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    sections.forEach((s) => navObserver.observe(s));
  }

  /* ---------------------- 滚动淡入 ---------------------- */
  const reveals = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("in"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    reveals.forEach((el) => revealObserver.observe(el));

    // 兜底：若观察器始终没有回调（部分内嵌浏览器会这样），直接展示全部内容
    window.setTimeout(() => {
      if (!document.querySelector(".reveal.in")) {
        reveals.forEach((el) => el.classList.add("in"));
      }
    }, 1800);
  }

  /* ---------------------- 留言表单（云数据库） ---------------------- */
  const form = document.getElementById("msgForm");
  if (form) {
    const nameEl = document.getElementById("mfName");
    const emailEl = document.getElementById("mfEmail");
    const msgEl = document.getElementById("mfMessage");
    const statusEl = document.getElementById("mfStatus");
    const submitEl = document.getElementById("mfSubmit");
    const trapEl = document.getElementById("mfTrap");
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const COOLDOWN = 40000;

    const setStatus = (text, kind) => {
      statusEl.textContent = text || "";
      statusEl.className = "mf-status" + (kind ? " is-" + kind : "");
    };

    const readStamp = () => {
      try {
        return Number(window.localStorage.getItem("pf_msg_at") || 0);
      } catch (e) {
        return 0;
      }
    };
    const writeStamp = () => {
      try {
        window.localStorage.setItem("pf_msg_at", String(Date.now()));
      } catch (e) {
        /* 隐私模式下忽略 */
      }
    };

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      // 蜜罐字段：真人看不到，机器人会填
      if (trapEl && trapEl.value) return;

      const name = nameEl.value.trim().replace(/\s+/g, " ");
      const email = emailEl.value.trim();
      const message = msgEl.value.trim();

      if (!name) {
        setStatus("先留个称呼吧。", "err");
        nameEl.focus();
        return;
      }
      if (name.length > 40) {
        setStatus("称呼太长了，40 字以内就好。", "err");
        nameEl.focus();
        return;
      }
      if (!EMAIL_RE.test(email) || email.length > 120) {
        setStatus("邮箱格式看起来不对，检查一下？", "err");
        emailEl.focus();
        return;
      }
      if (message.length < 2) {
        setStatus("想说的话还没写呢。", "err");
        msgEl.focus();
        return;
      }
      if (message.length > 2000) {
        setStatus("内容超过 2000 字了，精简一下再发。", "err");
        msgEl.focus();
        return;
      }
      if (Date.now() - readStamp() < COOLDOWN) {
        setStatus("刚刚已经发过一条了，稍等半分钟再试。", "err");
        return;
      }

      // GitHub Pages 等非 WorkBuddy 域名：云服务校验 Origin，这里降级为邮件客户端
      if (location.hostname !== "zeshuai-portfolio.app.workbuddy.host") {
        const subject = encodeURIComponent("作品集留言 · " + name);
        const body = encodeURIComponent(
          "称呼：" + name + "\n邮箱：" + email + "\n\n" + message
        );
        writeStamp();
        form.reset();
        setStatus("已打开邮件客户端，发送后我会尽快回复；也可直接发到 202162600@qq.com。", "ok");
        window.location.href =
          "mailto:202162600@qq.com?subject=" + subject + "&body=" + body;
        return;
      }

      if (!window.PortfolioCloud) {
        setStatus("云端组件没加载成功，可以直接发邮件到 202162600@qq.com。", "err");
        return;
      }

      submitEl.disabled = true;
      setStatus("正在发送…", "");

      try {
        await window.PortfolioCloud.sendMessage({
          name,
          email,
          message,
          page: location.pathname
        });
        writeStamp();
        form.reset();
        setStatus("已收到，谢谢。我会尽快回复到你的邮箱。", "ok");
      } catch (err) {
        const code = err && err.code ? String(err.code) : "";
        if (code === "sdk_unavailable") {
          setStatus("云端组件没加载成功，可以直接发邮件到 202162600@qq.com。", "err");
        } else if (code === "42501" || code === "PGRST301" || code === "401") {
          setStatus("留言通道暂时不可用，可以直接发邮件到 202162600@qq.com。", "err");
        } else {
          setStatus("发送失败，可能是网络问题，也可以直接发邮件到 202162600@qq.com。", "err");
        }
        if (window.console && code) console.warn("[contact] submit failed:", code);
      } finally {
        submitEl.disabled = false;
      }
    });
  }
})();
