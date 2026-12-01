/* ============================================================
   车载 HMI 作品集 · 交互逻辑
   所有 API / 网络 / 局域网能力在静态页面中用本地逻辑模拟，
   页面结构、状态文案与控件行为对齐 Y:/Desktop/LVGL 工程。
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const state = {
    page: 'assistant',
    locked: true, trunkOpen: false, defrost: false, fanSpeed: 2,
    seatHeat: false, lightsAuto: true, roadMode: 0, split: false,
    driverTemp: 22.0, passengerTemp: 25.0,
    mapDest: 0, mapZoom: 16,
    trackIndex: 0, playing: false, position: 0, volume: 45,
    username: ''
  };

  const tracks = [
    { title: '城市之光', artist: '车载音乐 · 本地演示', duration: 208 },
    { title: '夜航', artist: '车载音乐 · 本地演示', duration: 231 },
    { title: '晨光序曲', artist: '车载音乐 · 本地演示', duration: 195 }
  ];
  const destinations = [
    { name: '当前位置', coords: '113.508846,23.585489', zoom: 16 },
    { name: '广州塔', coords: '113.324520,23.106470', zoom: 16 },
    { name: '北京', coords: '116.397128,39.916527', zoom: 5 },
    { name: '上海', coords: '121.473701,31.230416', zoom: 5 }
  ];
  const roadModes = ['特殊路况', '舒适模式', '运动模式', '节能模式'];

  /* ---------------- 工具 ---------------- */
  let toastTimer = null;
  function toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 1900);
  }
  function fmtTime(sec) {
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------------- 路由 ---------------- */
  function pageFromHash() {
    const m = location.hash.match(/^#\/([\w-]+)/);
    const p = m ? m[1] : 'assistant';
    return $$('.page').some(el => el.dataset.page === p) ? p : 'assistant';
  }
  function activate(page) {
    state.page = page;
    $$('.page').forEach(el => el.classList.toggle('is-hidden', el.dataset.page !== page));
    $$('.rail-item').forEach(el => el.classList.toggle('is-active', el.dataset.page === page));
    if (page !== 'vehicle') closeCockpit();
    if (page === 'music') renderMusic();
    if (page === 'settings') syncSettings();
    if (page === 'map' || page === 'navigation') updateMap();
    if (page === 'game') drawBoard();
    $('.content').scrollTop = 0;
    const el = $(`.page[data-page="${page}"]`);
    if (el) el.scrollTop = 0;
  }
  function showPage(page) {
    if (location.hash === '#/' + page) activate(page);
    else location.hash = '#/' + page;
  }
  window.addEventListener('hashchange', () => activate(pageFromHash()));
  // 左侧胶囊导航与应用中心图标：必须显式绑定点击，否则按钮只高亮不切页
  $$('.rail-item').forEach(btn => btn.addEventListener('click', () => showPage(btn.dataset.page)));
  $$('[data-goto]').forEach(btn => btn.addEventListener('click', () => showPage(btn.dataset.goto)));

  /* ---------------- 顶栏 ---------------- */
  function tickClock() {
    const d = new Date();
    $('#topTime').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  tickClock();
  setInterval(tickClock, 15000);
  $('#topWeather').textContent = '26°C';

  /* ---------------- 车辆状态与底栏 ---------------- */
  function bottomText(action) {
    switch (action) {
      case 'lock': return state.locked ? '已上锁' : '已解锁';
      case 'trunk': return state.trunkOpen ? '已开启' : '已关闭';
      case 'defrost': return state.defrost ? '已开启' : '前除霜';
      case 'fan': return state.fanSpeed + ' 档';
      case 'seat': return state.seatHeat ? '加热中' : '座椅加热';
      case 'lights': return state.lightsAuto ? '自动灯光' : '手动灯光';
      case 'road': return roadModes[state.roadMode];
      case 'split': return state.split ? '分屏显示' : '单屏显示';
      default: return '主页';
    }
  }
  function isActive(action) {
    switch (action) {
      case 'lock': return !state.locked;
      case 'trunk': return state.trunkOpen;
      case 'defrost': return state.defrost;
      case 'fan': return state.fanSpeed >= 4;
      case 'seat': return state.seatHeat;
      case 'lights': return state.lightsAuto;
      case 'road': return state.roadMode !== 0;
      case 'split': return state.split;
      default: return true;
    }
  }
  function handleAction(action) {
    if (action === 'home') { showPage('assistant'); return; }
    switch (action) {
      case 'lock': state.locked = !state.locked; toast(state.locked ? '车辆已上锁' : '车辆已解锁'); break;
      case 'trunk': state.trunkOpen = !state.trunkOpen; toast(state.trunkOpen ? '后备厢已开启' : '后备厢已关闭'); break;
      case 'defrost': state.defrost = !state.defrost; toast(state.defrost ? '前除霜已开启' : '前除霜已关闭'); break;
      case 'fan': state.fanSpeed = state.fanSpeed >= 5 ? 1 : state.fanSpeed + 1; toast('风速已调至 ' + state.fanSpeed + ' 档'); break;
      case 'seat': state.seatHeat = !state.seatHeat; toast(state.seatHeat ? '座椅加热已开启' : '座椅加热已关闭'); break;
      case 'lights': state.lightsAuto = !state.lightsAuto; toast(state.lightsAuto ? '灯光已切换为自动' : '灯光已切换为手动'); break;
      case 'road': state.roadMode = (state.roadMode + 1) % roadModes.length; toast(roadModes[state.roadMode]); break;
      case 'split': state.split = !state.split; toast(state.split ? '已开启分屏显示' : '已恢复单屏显示'); break;
      default: return;
    }
    updateVehicle();
    syncSettings();
    updateMap();
  }
  function updateVehicle() {
    $$('.bottom-item').forEach(btn => {
      const action = btn.dataset.action;
      if (!action || action === 'home') return;
      const sub = $('span', btn);
      if (sub) sub.textContent = bottomText(action);
      btn.classList.toggle('is-active', isActive(action));
    });
    $$('.vehicle-card').forEach(card => {
      const action = card.dataset.action;
      $('.card-state', card).textContent = bottomText(action);
      card.classList.toggle('is-active', isActive(action));
    });
    $$('.temp-group').forEach(group => {
      const key = group.dataset.side === 'driver' ? 'driverTemp' : 'passengerTemp';
      $('.temp-value', group).textContent = state[key].toFixed(1);
    });
    $('#vehicleStatus').textContent =
      (state.locked ? '车辆已上锁' : '车辆已解锁') + ' · ' +
      (state.lightsAuto ? '灯光自动' : '灯光手动') + ' · 后备厢' + (state.trunkOpen ? '开启' : '关闭');
  }
  $$('.bottom-item').forEach(btn => btn.addEventListener('click', () => handleAction(btn.dataset.action)));
  $$('.vehicle-card').forEach(btn => btn.addEventListener('click', () => handleAction(btn.dataset.action)));
  $$('.temp-group button').forEach(btn => btn.addEventListener('click', () => {
    const group = btn.closest('.temp-group');
    const key = group.dataset.side === 'driver' ? 'driverTemp' : 'passengerTemp';
    state[key] = Math.min(30, Math.max(16, state[key] + Number(btn.dataset.temp) * 0.5));
    updateVehicle();
    updateMap();
  }));

  /* ---------------- 导航地图 ---------------- */
  function updateMap() {
    $('#mapStatus').textContent = '已加载本地地图 · ' + destinations[state.mapDest].name + ' · 缩放 ' + state.mapZoom;
    const img = $('.map-img');
    const s = Math.max(1, Math.min(1.5, 1 + (state.mapZoom - 12) * 0.018));
    img.style.transform = 'scale(' + s.toFixed(3) + ')';
    $('#splitPanel').classList.toggle('is-hidden', !state.split);
    $('#splitText').textContent =
      '分屏信息\n\n主驾温度  ' + state.driverTemp.toFixed(1) + ' ℃\n副驾温度  ' + state.passengerTemp.toFixed(1) +
      ' ℃\n风速  ' + state.fanSpeed + ' 档\n\n' + (state.locked ? '车辆已上锁' : '车辆已解锁') + '\n' + roadModes[state.roadMode];
  }
  $$('.map-dests button').forEach(btn => btn.addEventListener('click', () => {
    state.mapDest = Number(btn.dataset.dest);
    state.mapZoom = destinations[state.mapDest].zoom;
    $$('.map-dests button').forEach(b => b.classList.toggle('is-active', b === btn));
    updateMap();
    toast('已定位 · ' + destinations[state.mapDest].name);
  }));
  $('#mapZoomIn').addEventListener('click', () => { state.mapZoom = Math.min(18, state.mapZoom + 1); updateMap(); toast('缩放级别 ' + state.mapZoom); });
  $('#mapZoomOut').addEventListener('click', () => { state.mapZoom = Math.max(3, state.mapZoom - 1); updateMap(); toast('缩放级别 ' + state.mapZoom); });
  $('#mapRefresh').addEventListener('click', () => { $('#mapStatus').textContent = '路线已更新 · 本地地图缓存已刷新'; toast('路线已更新'); });

  /* ---------------- 媒体中心 ---------------- */
  function renderMusic() {
    const t = tracks[state.trackIndex];
    $('#musicTitle').textContent = t.title;
    $('#musicArtist').textContent = t.artist;
    $('#musicDuration').textContent = fmtTime(t.duration);
    $('#musicTime').textContent = fmtTime(state.position);
    $('#progressFill').style.width = (state.position / t.duration * 100).toFixed(1) + '%';
    $('#musicVolume').value = state.volume;
    $('#volumeValue').textContent = '音量 ' + state.volume;
    $('#musicPlay use').setAttribute('href', state.playing ? '#i-pause' : '#i-play');
  }
  $('#musicPlay').addEventListener('click', () => { state.playing = !state.playing; renderMusic(); toast(state.playing ? '开始播放' : '已暂停'); });
  function selectTrack(step) {
    state.trackIndex = (state.trackIndex + step + tracks.length) % tracks.length;
    state.position = 0;
    renderMusic();
    toast('已切换 · ' + tracks[state.trackIndex].title);
  }
  $('#musicPrev').addEventListener('click', () => selectTrack(-1));
  $('#musicNext').addEventListener('click', () => selectTrack(1));
  $('#musicVolume').addEventListener('input', e => { state.volume = Number(e.target.value); $('#volumeValue').textContent = '音量 ' + state.volume; });
  setInterval(() => {
    if (!state.playing || state.position >= tracks[state.trackIndex].duration) return;
    state.position += 1;
    if (state.position >= tracks[state.trackIndex].duration) { state.position = 0; state.trackIndex = (state.trackIndex + 1) % tracks.length; }
    renderMusic();
  }, 1000);
  $('#progressTrack').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect();
    state.position = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * tracks[state.trackIndex].duration);
    renderMusic();
  });

  /* ---------------- AI 助手（本地模拟） ---------------- */
  function addBubble(role, text) {
    const chat = $('#chat');
    const welcome = $('.chat-welcome', chat);
    if (welcome) welcome.remove();
    const row = document.createElement('div');
    row.className = 'bubble-row' + (role === 'user' ? ' user' : '');
    const avatar = document.createElement('span');
    avatar.className = 'bubble-avatar';
    avatar.textContent = role === 'user' ? '我' : 'AI';
    const col = document.createElement('div');
    col.className = 'bubble-col';
    const name = document.createElement('span');
    name.className = 'bubble-name';
    name.textContent = role === 'user' ? (state.username || '我') : 'AI 车载助手';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = text;
    col.append(name, bubble);
    row.append(avatar, col);
    chat.appendChild(row);
    chat.scrollTop = chat.scrollHeight;
  }
  function replyFor(text) {
    const hit = destinations.findIndex(d => d.name !== '当前位置' && text.includes(d.name));
    if (hit > 0 && /(导航|路线|去|到|带我)/.test(text)) {
      state.mapDest = hit;
      state.mapZoom = destinations[hit].zoom;
      $$('.map-dests button').forEach((b, i) => b.classList.toggle('is-active', i === hit));
      updateMap();
      setTimeout(() => showPage('navigation'), 500);
      return '好的，已为你规划到' + destinations[hit].name + '的路线，正在切换地图。';
    }
    if (/天气|温度|气温/.test(text)) return '从化当前 26°C，晴。今天适合出行，路面干燥。';
    if (/续航|电量|胎压/.test(text)) return '当前续航 486 km，胎压 2.6 bar，车辆状态正常。';
    if (/车门|上锁|锁车|解锁/.test(text)) return '车辆目前' + (state.locked ? '已上锁' : '已解锁') + '，灯光' + (state.lightsAuto ? '自动' : '手动') + '，后备厢' + (state.trunkOpen ? '开启' : '关闭') + '。';
    if (/音乐|播放|歌曲/.test(text)) return '媒体中心有 3 首本地演示曲目，点左侧「音乐」即可切歌、播放和调节音量。';
    return '我已在车载演示环境记录你的问题：「' + text + '」。这是本地模拟回复；原程序会调用 Agnes 云端接口并返回带地图标记的结果。';
  }
  function sendChat() {
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    addBubble('user', text);
    input.value = '';
    $('#assistantStatus').textContent = '思考中…';
    setTimeout(() => {
      addBubble('ai', replyFor(text));
      $('#assistantStatus').textContent = '在线';
    }, 650);
  }
  $('#chatSend').addEventListener('click', sendChat);
  $('#chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });

  /* ---------------- 车内视角 ---------------- */
  function openCockpit() { $('#cockpit').classList.add('is-open'); $('#cockpit').setAttribute('aria-hidden', 'false'); }
  function closeCockpit() { $('#cockpit').classList.remove('is-open'); $('#cockpit').setAttribute('aria-hidden', 'true'); }
  $('#carModel').addEventListener('dblclick', openCockpit);
  $('#cockpit').addEventListener('click', closeCockpit);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeCockpit(); $$('.modal').forEach(m => m.classList.remove('is-open')); } });

  /* ---------------- 设置 / 登录 ---------------- */
  function syncSettings() {
    $('#lightSwitch').classList.toggle('is-on', state.lightsAuto);
    $('#lightSwitch').setAttribute('aria-checked', String(state.lightsAuto));
    $('#splitSwitch').classList.toggle('is-on', state.split);
    $('#splitSwitch').setAttribute('aria-checked', String(state.split));
    $('#networkStatus').textContent = '在线 · TCP 连接正常';
    $('#roadBtn').textContent = roadModes[state.roadMode];
  }
  $('#lightSwitch').addEventListener('click', () => handleAction('lights'));
  $('#splitSwitch').addEventListener('click', () => handleAction('split'));
  $('#roadBtn').addEventListener('click', () => handleAction('road'));
  $('#resetBtn').addEventListener('click', () => {
    Object.assign(state, { locked: true, trunkOpen: false, defrost: false, fanSpeed: 2, seatHeat: false, lightsAuto: true, roadMode: 0, split: false, driverTemp: 22.0, passengerTemp: 25.0 });
    updateVehicle(); syncSettings(); updateMap(); toast('已恢复默认车辆与空调设置');
  });
  $('#logoutBtn').addEventListener('click', () => $('#loginModal').classList.add('is-open'));
  $('#loginSubmit').addEventListener('click', () => {
    const u = $('#loginUser').value.trim();
    const p = $('#loginPass').value.trim();
    if (!u || p.length < 6) { toast('账号不能为空，密码至少 6 位'); return; }
    state.username = u;
    $('#loginModal').classList.remove('is-open');
    toast('欢迎回来，' + u);
  });
  $('#registerSubmit').addEventListener('click', () => {
    const u = $('#loginUser').value.trim();
    if (!u) { toast('请先填写账号'); return; }
    state.username = u;
    $('#loginModal').classList.remove('is-open');
    toast('注册成功并已登录：' + u);
  });
  $$('[data-close-modal]').forEach(btn => btn.addEventListener('click', () => btn.closest('.modal').classList.remove('is-open')));
  $$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.classList.remove('is-open'); }));

  /* ---------------- 作品展示 ---------------- */
  const works = [
    {
      id: 'campus', cat: 'mini', catLabel: '毕业设计', title: 'CampusWorkLink 校园兼职平台',
      desc: '学生 / 发布者 / 管理员三角色兼职撮合平台，覆盖发布、审核、报名、录用、到岗、结算全流程。',
      chips: ['uni-app', 'Vue 3', 'uniCloud', '云数据库'], img: 'assets/images/works/campus-home.png',
      details: ['设计三类角色的权限边界与数据隔离，处理入驻审核、申诉仲裁和隐私脱敏。', '完成首页、岗位详情、报名管理、后台审核等核心页面。', '以云函数承载业务规则，云数据库持久化岗位与报名状态。']
    },
    {
      id: 'lvgl', cat: 'embedded', catLabel: '嵌入式 / Linux', title: '基于 LVGL 的 AI 车载导航对话系统',
      desc: 'RK3568 上的 C + LVGL 9.4 车载 HMI：七页主壳、登录、AI 助手、地图路线、车辆状态与棋类对弈。',
      chips: ['C', 'LVGL 9.4', 'Linux', 'CMake'], img: 'assets/images/works/lvgl-vehicle.jpg',
      details: ['抽象 CUI_* 视觉令牌，统一浅灰渐变底、白色卡片胶囊与蓝→青主色。', '车辆中心使用 51 帧预解码 RGB888 循环动画，双击车模进入车内第一人称视角。', 'AI 助手识别「去北京 / 导航到上海」等指令后自动切换地图。', '实现五子棋与 9 路围棋，支持本地算法、Agnes / DeepSeek 与局域网 UDP 对战。']
    },
    {
      id: 'xianyu', cat: 'web', catLabel: '全栈 Web', title: 'XianYuAssistant 闲鱼自动化管理系统',
      desc: '面向闲鱼店铺的自动发货、自动回复、卡密仓库、消息与订单管理一体化工具。',
      chips: ['Java 21', 'Spring Boot', 'Vue 3', 'SQLite'], img: 'assets/images/works/xianyu-dashboard.png',
      details: ['后端 Java 21 + Spring Boot 3.5 驱动业务与本地 SQLite 存储。', '前端 Vue 3 + TypeScript 实现三档响应式数据面板。', '把重复的人工发货与客服回复流程收敛为可配置任务。']
    },
    {
      id: 'agnes', cat: 'tool', catLabel: '开源插件', title: 'Agnes 创作室 · dsh-agnes-media',
      desc: 'DeepSeek Harness 侧边栏插件，生图 / 生视频接口由宿主进程调用，API Key 不下发浏览器。',
      chips: ['Node.js', 'JavaScript', '节点画布'], img: 'assets/images/works/agnes-composer.png',
      details: ['实现 ComfyUI 式节点画布与分镜短剧模式。', '生成历史本地留存，参数与任务状态可视化。', '敏感凭据留在宿主侧，浏览器只拿到脱敏后的调用能力。']
    },
    {
      id: 'cleaner', cat: 'mini', catLabel: '小程序 / 全栈', title: '去水印 + AI 生成小程序',
      desc: '粘贴短视频链接解析无水印视频，配合激励视频解锁权益，并提供 AI 生图与生视频试用。',
      chips: ['uni-app', 'uniCloud', '云数据库'], img: 'assets/images/works/cleaner-home.png',
      details: ['云函数侧实现三通道解析适配与失败降级。', '前端用本地存储维护解析历史与每日权益。', '接入广告组件完成商业化闭环。']
    },
    {
      id: 'stm32', cat: 'embedded', catLabel: '嵌入式', title: 'STM32 物联网环境采集终端',
      desc: 'I2C 驱动 BH1750 与 OLED，UART 读 DHT11，SPI 外接 Flash，ADC 采电压；移植 RT-Thread 多线程。',
      chips: ['C', 'STM32F103', 'RT-Thread'], img: 'assets/images/works/lvgl-nav.jpg',
      details: ['按外设时序完成传感器驱动与显示刷新。', '采集、按键与上报拆分为独立线程，降低阻塞。', '本地 Flash 缓存历史数据，异常时可读回。']
    },
    {
      id: 'wechat', cat: 'mini', catLabel: '实习经历', title: '微信小程序前端开发',
      desc: '在南昌言客有限公司参与 8 个核心页面与 12 个通用组件开发，页面加载速度提升约 30%。',
      chips: ['uni-app', 'Vue 3', 'Vant'], img: 'assets/images/works/campus-home.png',
      details: ['沉淀可复用表单、弹层与列表组件。', '按业务场景拆分请求与渲染，减少首屏等待。']
    }
  ];

  function renderWorks(filter) {
    const grid = $('#worksGrid');
    grid.innerHTML = '';
    const list = filter && filter !== 'all' ? works.filter(w => w.cat === filter) : works;
    list.forEach(w => {
      const card = document.createElement('article');
      card.className = 'work-card';
      card.innerHTML =
        '<div class="work-cover"><img src="' + w.img + '" alt="' + esc(w.title) + '" loading="lazy"></div>' +
        '<div class="work-body"><span class="work-tag">' + esc(w.catLabel) + '</span>' +
        '<h3>' + esc(w.title) + '</h3><p>' + esc(w.desc) + '</p>' +
        '<div class="work-chips">' + w.chips.map(c => '<span>' + esc(c) + '</span>').join('') + '</div>' +
        '<button type="button" class="work-more">查看详情 →</button></div>';
      $('.work-more', card).addEventListener('click', () => openWork(w));
      card.addEventListener('dblclick', () => openWork(w));
      grid.appendChild(card);
    });
  }
  function openWork(w) {
    const body = $('#workModalBody');
    body.innerHTML =
      '<img src="' + w.img + '" alt="' + esc(w.title) + '">' +
      '<h3>' + esc(w.title) + '</h3><p class="modal-sub">' + esc(w.catLabel) + ' · 个人作品</p>' +
      '<p>' + esc(w.desc) + '</p><div class="modal-tags">' + w.chips.map(c => '<span>' + esc(c) + '</span>').join('') + '</div>' +
      '<ul>' + w.details.map(d => '<li>' + esc(d) + '</li>').join('') + '</ul>';
    $('#workModal').classList.add('is-open');
  }
  $$('#workFilters button').forEach(btn => btn.addEventListener('click', () => {
    $$('#workFilters button').forEach(b => b.classList.toggle('is-active', b === btn));
    renderWorks(btn.dataset.filter);
  }));

  /* ---------------- 棋类游戏 ---------------- */
  const canvas = $('#board');
  const ctx = canvas.getContext('2d');
  let game = null;

  function initGame(rule) {
    const n = rule === 'go' ? 9 : 15;
    game = { rule, n, board: new Array(n * n).fill(0), turn: 1, started: false, over: false, history: [], last: null, passes: 0, busy: false };
    $('#gameTitle').textContent = rule === 'go' ? '围棋（9路）' : '五子棋（15路）';
    $('#ruleToggle').textContent = rule === 'go' ? '切换为五子棋（15路）' : '切换为围棋（9路）';
    $('#gameStatus').textContent = '点击「挑战 AI」开始对局';
    $('#gameInfo').textContent = '你执黑先行';
    drawBoard();
  }
  function geometry() {
    const pad = 26;
    return { pad, cell: (canvas.width - pad * 2) / (game.n - 1) };
  }
  function drawBoard() {
    if (!game) return;
    const { pad, cell } = geometry();
    const w = canvas.width;
    ctx.clearRect(0, 0, w, w);
    const bg = ctx.createLinearGradient(0, 0, w, w);
    bg.addColorStop(0, '#F0D3A2'); bg.addColorStop(1, '#E1B67C');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, w);
    ctx.strokeStyle = '#7A5230'; ctx.lineWidth = 1.2;
    for (let i = 0; i < game.n; i++) {
      const p = pad + i * cell;
      ctx.beginPath(); ctx.moveTo(pad, p); ctx.lineTo(w - pad, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, pad); ctx.lineTo(p, w - pad); ctx.stroke();
    }
    const stars = game.n === 15 ? [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]] : [[2, 2], [2, 6], [6, 2], [6, 6], [4, 4]];
    ctx.fillStyle = '#7A5230';
    stars.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(pad + x * cell, pad + y * cell, 3.2, 0, Math.PI * 2); ctx.fill(); });
    for (let y = 0; y < game.n; y++) {
      for (let x = 0; x < game.n; x++) {
        const v = game.board[y * game.n + x];
        if (!v) continue;
        const cx = pad + x * cell, cy = pad + y * cell, r = cell * 0.44;
        const g = ctx.createRadialGradient(cx - r * .35, cy - r * .35, r * .1, cx, cy, r);
        if (v === 1) { g.addColorStop(0, '#5A6070'); g.addColorStop(1, '#101828'); }
        else { g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#DDE4EE'); }
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      }
    }
    if (game.last) {
      const cx = pad + game.last.x * cell, cy = pad + game.last.y * cell;
      ctx.beginPath(); ctx.arc(cx, cy, cell * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#F05A64'; ctx.fill();
    }
  }
  function idx(x, y) { return y * game.n + x; }
  function neighbors(x, y) {
    const out = [];
    if (x > 0) out.push([x - 1, y]);
    if (x < game.n - 1) out.push([x + 1, y]);
    if (y > 0) out.push([x, y - 1]);
    if (y < game.n - 1) out.push([x, y + 1]);
    return out;
  }
  function groupInfo(x, y) {
    const color = game.board[idx(x, y)];
    const seen = new Set([idx(x, y)]);
    const stack = [[x, y]];
    const stones = [];
    const liberties = new Set();
    while (stack.length) {
      const [cx, cy] = stack.pop();
      stones.push([cx, cy]);
      neighbors(cx, cy).forEach(([nx, ny]) => {
        const ni = idx(nx, ny);
        if (game.board[ni] === 0) liberties.add(ni);
        else if (game.board[ni] === color && !seen.has(ni)) { seen.add(ni); stack.push([nx, ny]); }
      });
    }
    return { color, stones, liberties };
  }
  function boardKey() { return game.board.join(''); }
  function placeStone(x, y, color) {
    game.board[idx(x, y)] = color;
    if (game.rule === 'go') {
      neighbors(x, y).forEach(([nx, ny]) => {
        if (game.board[idx(nx, ny)] === 3 - color) {
          const g = groupInfo(nx, ny);
          if (g.liberties.size === 0) g.stones.forEach(([sx, sy]) => { game.board[idx(sx, sy)] = 0; });
        }
      });
      const own = groupInfo(x, y);
      if (own.liberties.size === 0) { game.board[idx(x, y)] = 0; return false; }
    }
    game.last = { x, y };
    return true;
  }
  function gomokuWin(x, y, color) {
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    return dirs.some(([dx, dy]) => {
      let count = 1;
      for (const s of [1, -1]) {
        let cx = x + dx * s, cy = y + dy * s;
        while (cx >= 0 && cy >= 0 && cx < game.n && cy < game.n && game.board[idx(cx, cy)] === color) { count++; cx += dx * s; cy += dy * s; }
      }
      return count >= 5;
    });
  }
  function scorePoint(x, y, color) {
    let score = 0;
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    dirs.forEach(([dx, dy]) => {
      let count = 0, open = 0;
      for (const s of [1, -1]) {
        let cx = x + dx * s, cy = y + dy * s, step = 0;
        while (cx >= 0 && cy >= 0 && cx < game.n && cy < game.n && game.board[idx(cx, cy)] === color) { step++; cx += dx * s; cy += dy * s; }
        count += step;
        if (cx >= 0 && cy >= 0 && cx < game.n && cy < game.n && game.board[idx(cx, cy)] === 0) open++;
      }
      score += [0, 1, 10, 100, 1000, 100000][Math.min(5, count)] + open * 3;
    });
    const c = (game.n - 1) / 2;
    return score - (Math.abs(x - c) + Math.abs(y - c)) * 0.2;
  }
  function gomokuAI() {
    let best = null, bestScore = -Infinity;
    for (let y = 0; y < game.n; y++) {
      for (let x = 0; x < game.n; x++) {
        if (game.board[idx(x, y)] !== 0) continue;
        let near = false;
        neighbors(x, y).forEach(([nx, ny]) => { if (game.board[idx(nx, ny)] !== 0) near = true; });
        if (!near) continue;
        const s = scorePoint(x, y, 2) * 1.05 + scorePoint(x, y, 1);
        if (s > bestScore) { bestScore = s; best = [x, y]; }
      }
    }
    return best || [Math.floor(game.n / 2), Math.floor(game.n / 2)];
  }
  function goAI() {
    const cands = [];
    for (let y = 0; y < game.n; y++) {
      for (let x = 0; x < game.n; x++) {
        if (game.board[idx(x, y)] !== 0) continue;
        let near = false;
        neighbors(x, y).forEach(([nx, ny]) => { if (game.board[idx(nx, ny)] === 1) near = true; });
        if (!near) continue;
        game.board[idx(x, y)] = 2;
        const ok = groupInfo(x, y).liberties.size > 0;
        game.board[idx(x, y)] = 0;
        if (ok) cands.push([x, y]);
      }
    }
    return cands.length ? cands[Math.floor(Math.random() * cands.length)] : null;
  }
  function finishGame(text) {
    game.over = true;
    $('#gameStatus').textContent = text;
    $('#gameInfo').textContent = '点击「再来一局」重新开始';
  }
  function afterPlayerMove(x, y) {
    if (game.rule === 'gomoku') {
      if (gomokuWin(x, y, 1)) { finishGame('五连成线，你赢了！'); return; }
    }
    game.busy = true;
    $('#gameStatus').textContent = 'AI 正在思考…';
    setTimeout(() => {
      const mv = game.rule === 'gomoku' ? gomokuAI() : goAI();
      if (!mv) { finishGame('AI 选择停一手，请继续或停一手结算'); game.busy = false; return; }
      const prev = boardKey();
      placeStone(mv[0], mv[1], 2);
      if (game.rule === 'go' && boardKey() === prev) {
        game.board[idx(mv[0], mv[1])] = 0;
        game.busy = false;
        $('#gameStatus').textContent = '你的回合（AI 因劫规则停一手）';
        drawBoard();
        return;
      }
      game.history.push({ board: game.board.slice(), last: game.last });
      game.turn = 1;
      game.busy = false;
      if (game.rule === 'gomoku' && gomokuWin(mv[0], mv[1], 2)) { finishGame('AI 五连成线，本局结束'); drawBoard(); return; }
      $('#gameStatus').textContent = '你的回合';
      drawBoard();
    }, 260);
  }
  canvas.addEventListener('click', e => {
    if (!game || game.over || game.busy) return;
    if (!game.started) { toast('先点击「挑战本地 AI」开始对局'); return; }
    const r = canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) * canvas.width / r.width;
    const my = (e.clientY - r.top) * canvas.height / r.height;
    const { pad, cell } = geometry();
    const x = Math.round((mx - pad) / cell), y = Math.round((my - pad) / cell);
    if (x < 0 || y < 0 || x >= game.n || y >= game.n || game.board[idx(x, y)] !== 0) return;
    const prev = boardKey();
    if (!placeStone(x, y, 1)) { toast('禁入点：落子后没有气'); return; }
    if (game.rule === 'go' && boardKey() === prev) { game.board[idx(x, y)] = 0; toast('劫规则：不能立即重复上一局面'); return; }
    game.history.push({ board: game.board.slice(), last: game.last });
    game.passes = 0;
    game.turn = 2;
    drawBoard();
    afterPlayerMove(x, y);
  });
  $('#aiStart').addEventListener('click', () => {
    if (!game) initGame('gomoku');
    game.started = true; game.over = false; game.busy = false;
    $('#gameStatus').textContent = '你的回合';
    $('#gameInfo').textContent = '你执黑先行 · 本地 AI 应手';
    toast('对局已开始，你执黑');
  });
  $('#ruleToggle').addEventListener('click', () => {
    initGame(game.rule === 'gomoku' ? 'go' : 'gomoku');
    toast(game.rule === 'go' ? '已切换为 9 路围棋' : '已切换为 15 路五子棋');
  });
  $('#gameRestart').addEventListener('click', () => { initGame(game.rule); game.started = true; $('#gameStatus').textContent = '你的回合'; toast('新对局已开始'); });
  $('#gamePass').addEventListener('click', () => {
    if (!game || !game.started || game.over) return;
    game.passes++;
    if (game.passes >= 2) { finishGame('双方停一手，对局结束'); return; }
    $('#gameStatus').textContent = '你停一手，AI 落子';
    game.busy = true;
    setTimeout(() => {
      const mv = game.rule === 'go' ? goAI() : gomokuAI();
      if (mv) placeStone(mv[0], mv[1], 2);
      game.history.push({ board: game.board.slice(), last: game.last });
      game.busy = false; game.passes = 0;
      $('#gameStatus').textContent = '你的回合'; drawBoard();
    }, 260);
  });
  $('#gameUndo').addEventListener('click', () => {
    if (!game || game.busy) return;
    if (game.history.length < 2) { toast('没有可悔的棋'); return; }
    game.history.splice(-2);
    const snap = game.history[game.history.length - 1];
    game.board = snap ? snap.board.slice() : new Array(game.n * game.n).fill(0);
    game.last = snap ? snap.last : null;
    game.over = false; game.turn = 1; game.passes = 0;
    $('#gameStatus').textContent = '你的回合（已回溯两手）';
    drawBoard();
  });
  $('#gameResign').addEventListener('click', () => { if (game && game.started) finishGame('你已认输，本局结束'); });
  function renderDevices() {
    const names = ['RK3568-客厅屏', 'Ubuntu-开发机', 'RK3568-工位屏'];
    $('#deviceList').innerHTML = names.map((n, i) =>
      '<button type="button" class="device-item" data-device="' + i + '"><span>' + n + '</span><span>在线</span></button>').join('');
    $$('#deviceList .device-item').forEach(btn => btn.addEventListener('click', () => toast('静态演示：局域网对战需原程序开启 UDP 45771')));
  }
  $('#deviceRefresh').addEventListener('click', () => { renderDevices(); toast('已刷新设备列表'); });

  /* ---------------- 启动 ---------------- */
  renderWorks('all');
  renderDevices();
  initGame('gomoku');
  updateVehicle();
  syncSettings();
  updateMap();
  renderMusic();
  activate(pageFromHash());
})();
