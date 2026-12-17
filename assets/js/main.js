/* ============================================================
   页面交互：项目详情弹窗、导航、滚动进度、3D 倾斜、图集灯箱、留言表单
   深空背景由 assets/js/space.js 负责（WebGL 3D，不可用时降级 2D）
   ============================================================ */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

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
  let currentGallery = [];

  function openProject(key) {
    const data = PROJECTS[key];
    if (!data || !dialog || !dialogContent) return;

    currentGallery = data.gallery && data.gallery.items ? data.gallery.items : [];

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
            (g, i) =>
              '<a class="d-shot" href="' + g.src + '" data-shot="' + i + '" target="_blank" rel="noopener">' +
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
    const inner = dialog.querySelector(".dialog-inner");
    if (inner) inner.scrollTop = 0;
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
    dialog.addEventListener("close", () => {
      closeLightbox();
      document.body.classList.remove("is-locked");
    });
  }

  /* ---------------------- 图集灯箱 ---------------------- */
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lbImg");
  const lbCap = document.getElementById("lbCap");
  const lbCount = document.getElementById("lbCount");
  let lbIndex = 0;
  let lbOpener = null;

  function showShot(i) {
    const n = currentGallery.length;
    if (!n || !lbImg) return;
    lbIndex = ((i % n) + n) % n;
    const g = currentGallery[lbIndex];
    lbImg.src = g.src;
    lbImg.alt = g.alt || g.cap || "";
    if (lbCap) lbCap.textContent = g.cap || "";
    if (lbCount) lbCount.textContent = lbIndex + 1 + " / " + n;
  }

  function openLightbox(i, opener) {
    if (!lightbox || !currentGallery.length) return;
    lbOpener = opener || null;
    showShot(i);
    if (!lightbox.open) lightbox.showModal();
    document.body.classList.add("is-locked");
    const close = lightbox.querySelector(".lb-close");
    if (close) close.focus();
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.open) return;
    lightbox.close();
  }

  if (lightbox) {
    lightbox.addEventListener("close", () => {
      document.body.classList.toggle("is-locked", !!(dialog && dialog.open));
      if (lbOpener && document.body.contains(lbOpener)) lbOpener.focus();
      lbOpener = null;
    });
  }

  if (dialogContent) {
    dialogContent.addEventListener("click", (e) => {
      const shot = e.target.closest(".d-shot");
      if (!shot) return;
      e.preventDefault();
      openLightbox(Number(shot.getAttribute("data-shot")) || 0, shot);
    });
  }

  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox || e.target.closest(".lb-close")) {
        closeLightbox();
      } else if (e.target.closest(".lb-prev")) {
        showShot(lbIndex - 1);
      } else if (e.target.closest(".lb-next")) {
        showShot(lbIndex + 1);
      }
    });
  }

  /* 方向键翻页；ESC 只关灯箱，底下的项目详情保持打开 */
  window.addEventListener(
    "keydown",
    (e) => {
      if (!lightbox || !lightbox.open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        showShot(lbIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        showShot(lbIndex + 1);
      }
    },
    true
  );

  if (dialog) {
    dialog.addEventListener("cancel", (e) => {
      if (lightbox && lightbox.open) e.preventDefault();
    });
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

  /* ---------------------- 3D 倾斜（卡片 / 面板） ---------------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".card, .spec").forEach((el) => {
      let raf = 0;
      let rx = 0;
      let ry = 0;
      const max = el.classList.contains("spec") ? 3 : 4.2;

      const apply = () => {
        raf = 0;
        el.style.setProperty("--rx", rx.toFixed(2) + "deg");
        el.style.setProperty("--ry", ry.toFixed(2) + "deg");
      };

      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        ry = (px - 0.5) * 2 * max;
        rx = (0.5 - py) * 2 * max;
        el.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
        el.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
        el.style.setProperty("--glare", "1");
        el.classList.add("is-tilting");
        if (!raf) raf = requestAnimationFrame(apply);
      });

      el.addEventListener("pointerleave", () => {
        el.classList.remove("is-tilting");
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
        el.style.setProperty("--glare", "0");
      });
    });
  }

  /* ---------------------- 液态玻璃：指针高光 ---------------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".msg-panel, .btn-ghost, .nav-cv").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--gx", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%");
        el.style.setProperty("--gy", (((e.clientY - r.top) / r.height) * 100).toFixed(1) + "%");
        el.style.setProperty("--glare", "1");
      });
      el.addEventListener("pointerleave", () => el.style.setProperty("--glare", "0"));
    });
  }

  /* ---------------------- 滚动进度条 ---------------------- */
  const progressBar = document.getElementById("progressBar");
  if (progressBar) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progressBar.style.transform = "scaleX(" + p.toFixed(4) + ")";
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", update);
    update();
  }
})();
