/* ============================================================
   深空场景（固定背景层）
   首选：WebGL 真 3D —— 透视相机、景深星场、线框行星 + 星环 + 卫星、3D 流星
   降级：2D 画布星场 —— WebGL 不可用 / 上下文丢失 / ?space=2d 时启用
   ============================================================ */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const force2D = /[?&]space=2d\b/.test(location.search);

  const input = { px: 0, py: 0, tx: 0, ty: 0, scroll: 0, scrollTarget: 0 };
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function bindInput() {
    window.addEventListener(
      "pointermove",
      (e) => {
        if (!finePointer) return;
        input.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        input.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );
    window.addEventListener(
      "scroll",
      () => {
        input.scrollTarget = window.scrollY || document.documentElement.scrollTop || 0;
      },
      { passive: true }
    );
  }

  /* ==========================================================
     2D 降级：分层星场 + 亮度波 + 成组流星（保留原有观感）
     ========================================================== */
  function start2D(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const LAYERS = [
      { depth: 0.10, share: 0.56, rMin: 0.30, rMax: 0.70, aMin: 0.10, aMax: 0.32, drift: 0.006, twMin: 0.10, twMax: 0.22, spdMin: 0.0004, spdMax: 0.0009, wave: 0.30 },
      { depth: 0.30, share: 0.27, rMin: 0.50, rMax: 1.00, aMin: 0.20, aMax: 0.52, drift: 0.013, twMin: 0.14, twMax: 0.30, spdMin: 0.0006, spdMax: 0.0012, wave: 0.40 },
      { depth: 0.62, share: 0.12, rMin: 0.80, rMax: 1.50, aMin: 0.32, aMax: 0.70, drift: 0.024, twMin: 0.18, twMax: 0.34, spdMin: 0.0008, spdMax: 0.0016, wave: 0.55 },
      { depth: 1.00, share: 0.05, rMin: 1.20, rMax: 2.10, aMin: 0.50, aMax: 0.92, drift: 0.038, twMin: 0.22, twMax: 0.40, spdMin: 0.0010, spdMax: 0.0018, wave: 0.00 }
    ];
    const WAVE_SPEED = 0.0003;
    const WAVE_LEN = Math.PI * 2.5;

    const state = { w: 0, h: 0, dpr: 1, stars: [], meteors: [], raf: 0, last: 0, nextTrain: 0 };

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

      input.px += (input.tx - input.px) * 0.05;
      input.py += (input.ty - input.py) * 0.05;
      input.scroll += (input.scrollTarget - input.scroll) * 0.06;

      const ox = input.px * 16;
      const oy = input.py * 14 - Math.min(input.scroll, window.innerHeight * 1.25) * 0.02;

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
        state.nextTrain = now + rand(26000, 42000);
      }
      drawMeteors(dt);
    }

    function start() {
      cancelAnimationFrame(state.raf);
      state.last = 0;
      state.raf = requestAnimationFrame(frame);
    }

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
      state.nextTrain = performance.now() + rand(9000, 14000);
      start();
    }
  }

  /* ==========================================================
     WebGL 3D：真透视相机 + 景深星场 + 线框行星
     ========================================================== */
  const FOV = (55 * Math.PI) / 180;
  const RANGE = 90;          // 星场纵深长度（世界单位）
  const TRAVEL = 1.5;        // 星场向相机推进的速度（单位/秒）
  const DYN_MAX = 160;       // 动态点（流星 / 卫星）上限

  const VS_STAR = `
attribute vec3 aPos;
attribute vec4 aData;   // 半径, 相位, 闪烁速度, 冷暖
attribute float aBright;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uTravel;
uniform float uRange;
uniform float uScale;
uniform float uMaxSize;
uniform float uRaw;
uniform vec2 uSpread;
varying float vAlpha;
varying float vWarm;
void main() {
  float d = mod(aPos.z + uTravel, uRange) + 1.2;
  vec3 p = vec3(aPos.xy * d * uSpread, -d);
  float fade = smoothstep(1.2, 7.0, d) * (1.0 - smoothstep(uRange * 0.6, uRange, d));
  p = mix(p, aPos, uRaw);
  float dist = max(-p.z, 0.2);
  float tw = 0.74 + 0.26 * sin(uTime * aData.z + aData.y);
  vAlpha = aBright * tw * mix(fade, 1.0, uRaw);
  vWarm = aData.w;
  gl_PointSize = min(max(1.0, aData.x * uScale / dist), uMaxSize);
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

  const FS_STAR = `
precision mediump float;
varying float vAlpha;
varying float vWarm;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 6.0);
  float halo = (1.0 - r2) * 0.16;
  float a = (core + halo) * vAlpha;
  vec3 col = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.90, 0.78), vWarm);
  gl_FragColor = vec4(col * a, a);
}`;

  const VS_PLANET = `
attribute vec3 aPos;
uniform mat4 uViewProj;
uniform mat3 uRot;
uniform vec3 uCenter;
uniform float uRadius;
uniform float uAlpha;
uniform vec3 uLight;
uniform vec3 uCam;
varying vec4 vColor;
void main() {
  vec3 n = uRot * aPos;
  vec3 world = uCenter + n * uRadius;
  float lit = max(dot(n, uLight), 0.0);
  float facing = dot(n, normalize(uCam - world));
  float a = uAlpha * (0.10 + 0.90 * smoothstep(-0.25, 0.55, facing)) * (0.32 + 0.68 * lit);
  vec3 col = mix(vec3(0.30, 0.44, 0.95), vec3(0.56, 0.90, 1.0), lit);
  vColor = vec4(col * a, a);
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

  const VS_LINE = `
attribute vec3 aPos;
attribute vec4 aColor;
uniform mat4 uViewProj;
uniform vec3 uOffset;
uniform float uScale;
uniform float uGain;
varying vec4 vColor;
void main() {
  vColor = aColor * uGain;
  gl_Position = uViewProj * vec4(aPos * uScale + uOffset, 1.0);
}`;

  const FS_FLAT = `
precision mediump float;
varying vec4 vColor;
void main() { gl_FragColor = vColor; }`;

  const m4 = {
    perspective(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
      ]);
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          let s = 0;
          for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
          o[c * 4 + r] = s;
        }
      }
      return o;
    },
    rotX(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
    },
    rotY(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
    },
    translation(x, y, z) {
      return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
    }
  };

  const m3 = {
    rotY(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([c, 0, -s, 0, 1, 0, s, 0, c]);
    },
    rotZ(a) {
      const c = Math.cos(a), s = Math.sin(a);
      return new Float32Array([c, s, 0, -s, c, 0, 0, 0, 1]);
    },
    mul(a, b) {
      const o = new Float32Array(9);
      for (let c = 0; c < 3; c++) {
        for (let r = 0; r < 3; r++) {
          let s = 0;
          for (let k = 0; k < 3; k++) s += a[k * 3 + r] * b[c * 3 + k];
          o[c * 3 + r] = s;
        }
      }
      return o;
    }
  };

  function normalize3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  /* 细分二十面体 → 测地线线框（单位球） */
  function buildIcosphere(level) {
    const t = (1 + Math.sqrt(5)) / 2;
    const verts = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
    ].map(normalize3);
    let faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ];
    for (let l = 0; l < level; l++) {
      const cache = new Map();
      const mid = (a, b) => {
        const key = a < b ? a + "_" + b : b + "_" + a;
        if (cache.has(key)) return cache.get(key);
        const va = verts[a], vb = verts[b];
        verts.push(normalize3([(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2, (va[2] + vb[2]) / 2]));
        cache.set(key, verts.length - 1);
        return verts.length - 1;
      };
      const next = [];
      for (const [a, b, c] of faces) {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }
      faces = next;
    }
    const seen = new Set();
    const out = [];
    const add = (a, b) => {
      const key = a < b ? a + "_" + b : b + "_" + a;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(verts[a][0], verts[a][1], verts[a][2], verts[b][0], verts[b][1], verts[b][2]);
    };
    for (const [a, b, c] of faces) {
      add(a, b);
      add(b, c);
      add(c, a);
    }
    return new Float32Array(out);
  }

  const RING_TILT_X = 0.40;
  const RING_TILT_Z = 0.34;

  function ringPoint(R, th) {
    const x = Math.cos(th) * R;
    const z = Math.sin(th) * R;
    const cx = Math.cos(RING_TILT_X), sx = Math.sin(RING_TILT_X);
    const cz = Math.cos(RING_TILT_Z), sz = Math.sin(RING_TILT_Z);
    const y1 = -z * sx;
    const z1 = z * cx;
    return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
  }

  function buildRing(R, segs, alpha, rgb) {
    const pts = [];
    let zMin = Infinity, zMax = -Infinity;
    for (let i = 0; i <= segs; i++) {
      const p = ringPoint(R, (i / segs) * Math.PI * 2);
      pts.push(p);
      if (p[2] < zMin) zMin = p[2];
      if (p[2] > zMax) zMax = p[2];
    }
    const out = new Float32Array(segs * 2 * 7);
    let o = 0;
    for (let i = 0; i < segs; i++) {
      for (const p of [pts[i], pts[i + 1]]) {
        const near = (p[2] - zMin) / (zMax - zMin || 1);
        const a = alpha * (0.30 + 0.70 * near);
        out[o++] = p[0]; out[o++] = p[1]; out[o++] = p[2];
        out[o++] = rgb[0] * a; out[o++] = rgb[1] * a; out[o++] = rgb[2] * a; out[o++] = a;
      }
    }
    return out;
  }

  function start3D(canvas) {
    const attrs = {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      powerPreference: "low-power"
    };
    let gl = null;
    try {
      gl = canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs);
    } catch (e) {
      gl = null;
    }
    if (!gl) return false;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn("[space] shader compile failed:", gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    function program(vs, fs) {
      const v = compile(gl.VERTEX_SHADER, vs);
      const f = compile(gl.FRAGMENT_SHADER, fs);
      if (!v || !f) return null;
      const p = gl.createProgram();
      gl.attachShader(p, v);
      gl.attachShader(p, f);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.warn("[space] program link failed:", gl.getProgramInfoLog(p));
        return null;
      }
      return p;
    }

    const pStar = program(VS_STAR, FS_STAR);
    const pPlanet = program(VS_PLANET, FS_FLAT);
    const pLine = program(VS_LINE, FS_FLAT);
    if (!pStar || !pPlanet || !pLine) return false;

    const U = (p, name) => gl.getUniformLocation(p, name);
    const uStar = {
      viewProj: U(pStar, "uViewProj"), time: U(pStar, "uTime"), travel: U(pStar, "uTravel"),
      range: U(pStar, "uRange"), scale: U(pStar, "uScale"), maxSize: U(pStar, "uMaxSize"),
      raw: U(pStar, "uRaw"), spread: U(pStar, "uSpread")
    };
    const aStar = {
      pos: gl.getAttribLocation(pStar, "aPos"),
      data: gl.getAttribLocation(pStar, "aData"),
      bright: gl.getAttribLocation(pStar, "aBright")
    };
    const uPlanet = {
      viewProj: U(pPlanet, "uViewProj"), rot: U(pPlanet, "uRot"), center: U(pPlanet, "uCenter"),
      radius: U(pPlanet, "uRadius"), alpha: U(pPlanet, "uAlpha"), light: U(pPlanet, "uLight"),
      cam: U(pPlanet, "uCam")
    };
    const aPlanet = gl.getAttribLocation(pPlanet, "aPos");
    const uLine = {
      viewProj: U(pLine, "uViewProj"), offset: U(pLine, "uOffset"),
      scale: U(pLine, "uScale"), gain: U(pLine, "uGain")
    };
    const aLine = {
      pos: gl.getAttribLocation(pLine, "aPos"),
      color: gl.getAttribLocation(pLine, "aColor")
    };

    /* ---------- 静态缓冲 ---------- */
    const area = window.innerWidth * window.innerHeight;
    const STAR_COUNT = clamp(Math.round(area / 900), 700, 1700);
    const starData = new Float32Array(STAR_COUNT * 8);
    for (let i = 0; i < STAR_COUNT; i++) {
      const o = i * 8;
      const big = Math.random();
      starData[o] = rand(-1, 1);
      starData[o + 1] = rand(-1, 1);
      starData[o + 2] = Math.random() * RANGE;
      starData[o + 3] = 0.022 + Math.pow(big, 2.4) * 0.13;
      starData[o + 4] = Math.random() * Math.PI * 2;
      starData[o + 5] = rand(0.4, 1.7);
      starData[o + 6] = Math.random() < 0.12 ? 1 : 0;
      starData[o + 7] = 0.32 + big * 0.68;
    }
    const starBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    gl.bufferData(gl.ARRAY_BUFFER, starData, gl.STATIC_DRAW);

    const planetData = buildIcosphere(2);
    const planetCount = planetData.length / 3;
    const planetBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, planetBuf);
    gl.bufferData(gl.ARRAY_BUFFER, planetData, gl.STATIC_DRAW);

    const ringData = buildRing(1, 128, 0.55, [0.56, 0.84, 1.0]);
    const ringCount = ringData.length / 7;
    const ringBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ringBuf);
    gl.bufferData(gl.ARRAY_BUFFER, ringData, gl.STATIC_DRAW);

    const dyn = new Float32Array(DYN_MAX * 8);
    const dynBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
    gl.bufferData(gl.ARRAY_BUFFER, dyn.byteLength, gl.DYNAMIC_DRAW);

    /* ---------- 场景状态 ---------- */
    const view = { w: 0, h: 0, dpr: 1, proj: m4.perspective(FOV, 1, 0.1, 400), spreadX: 1, spreadY: 1, scale: 800, maxSize: 16 };
    const center = [0, 0, -13];
    let radius = 2.3;
    const LIGHT = normalize3([-0.45, 0.62, 0.64]);

    const sats = [
      { k: 1.0, w: 0.22, a: 0.3, trail: 0.55, r: 0.17, b: 1.0 },
      { k: 1.0, w: 0.15, a: 2.4, trail: 0.42, r: 0.13, b: 0.8 },
      { k: 1.12, w: -0.10, a: 4.4, trail: 0.34, r: 0.11, b: 0.65 }
    ];
    const SAT_TRAIL = 12;
    let meteors = [];
    let nextTrain = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      view.w = w;
      view.h = h;
      view.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const aspect = w / Math.max(1, h);
      const tanV = Math.tan(FOV / 2);
      view.proj = m4.perspective(FOV, aspect, 0.1, 400);
      view.spreadY = tanV * 1.14;
      view.spreadX = tanV * aspect * 1.14;
      view.scale = (dpr * h) / (2 * tanV);
      view.maxSize = 18 * dpr;

      if (aspect >= 1.25) {
        center[0] = 4.6; center[1] = -1.5; center[2] = -13; radius = 2.3;
      } else if (aspect >= 0.8) {
        center[0] = 2.6; center[1] = -1.9; center[2] = -14; radius = 2.1;
      } else {
        center[0] = 0.5; center[1] = -2.6; center[2] = -16; radius = 2.0;
      }

      if (reduceMotion) render(0, 0);
    }

    function pushPoint(n, x, y, z, r, bright, warm) {
      if (n >= DYN_MAX) return n;
      const o = n * 8;
      dyn[o] = x; dyn[o + 1] = y; dyn[o + 2] = z;
      dyn[o + 3] = r; dyn[o + 4] = 0; dyn[o + 5] = 0; dyn[o + 6] = warm; dyn[o + 7] = bright;
      return n + 1;
    }

    function spawnTrain() {
      if (meteors.length >= 6) return;
      const dir = Math.random() > 0.5 ? 1 : -1;
      const sx0 = dir * rand(0.35, 0.85);
      const sy0 = rand(0.25, 0.85);
      const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        meteors.push({
          d0: rand(62, 84),
          sx0: sx0 + rand(-0.09, 0.09),
          sy0: sy0 + rand(-0.07, 0.07),
          dd: -rand(26, 36),
          dsx: -dir * rand(0.32, 0.52),
          dsy: -rand(0.42, 0.66),
          delay: i * rand(200, 420),
          ttl: rand(1300, 1800),
          len: rand(0.28, 0.48),
          life: 0
        });
      }
    }

    function fillDynamic(t, dt, satGain) {
      let n = 0;

      for (const s of sats) {
        const head = s.a + t * s.w;
        const R = radius * 1.75 * s.k;
        for (let k = 0; k < SAT_TRAIL; k++) {
          const u = k / SAT_TRAIL;
          const p = ringPoint(R, head - u * s.trail);
          n = pushPoint(
            n,
            center[0] + p[0], center[1] + p[1], center[2] + p[2],
            s.r * (1 - u * 0.6),
            s.b * satGain * Math.pow(1 - u, 1.8),
            0
          );
        }
      }

      if (dt > 0) {
        meteors = meteors.filter((m) => m.life < m.delay + m.ttl);
        for (const m of meteors) {
          m.life += dt;
          if (m.life < m.delay) continue;
          const prog = Math.min(1, (m.life - m.delay) / m.ttl);
          const fade = Math.pow(Math.sin(Math.PI * prog), 1.6) * 0.95;
          const STEPS = 14;
          for (let k = 0; k < STEPS; k++) {
            const u = k / STEPS;
            const tau = (m.life - m.delay) / 1000 - u * m.len;
            const d = m.d0 + m.dd * tau;
            if (d < 2.5) continue;
            const sx = m.sx0 + m.dsx * tau;
            const sy = m.sy0 + m.dsy * tau;
            n = pushPoint(
              n,
              sx * view.spreadX * d, sy * view.spreadY * d, -d,
              0.34 * (1 - u * 0.62),
              fade * Math.pow(1 - u, 1.5),
              0.12
            );
          }
        }
      }
      return n;
    }

    function useStarBuffer(buf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (aStar.pos >= 0) {
        gl.enableVertexAttribArray(aStar.pos);
        gl.vertexAttribPointer(aStar.pos, 3, gl.FLOAT, false, 32, 0);
      }
      if (aStar.data >= 0) {
        gl.enableVertexAttribArray(aStar.data);
        gl.vertexAttribPointer(aStar.data, 4, gl.FLOAT, false, 32, 12);
      }
      if (aStar.bright >= 0) {
        gl.enableVertexAttribArray(aStar.bright);
        gl.vertexAttribPointer(aStar.bright, 1, gl.FLOAT, false, 32, 28);
      }
    }

    function render(now, dt) {
      const t = now / 1000;
      const heroFade = 1 - smoothstep(0.12, 0.85, input.scroll / Math.max(1, window.innerHeight));

      const yaw = input.px * 0.07;
      const pitch = input.py * 0.045 + (1 - heroFade) * 0.02;
      const camX = input.px * 0.55;
      const camY = -input.py * 0.4;

      const viewMat = m4.mul(
        m4.mul(m4.rotX(-pitch), m4.rotY(-yaw)),
        m4.translation(-camX, -camY, 0)
      );
      const viewProj = m4.mul(view.proj, viewMat);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);

      /* 星场 */
      gl.useProgram(pStar);
      gl.uniformMatrix4fv(uStar.viewProj, false, viewProj);
      gl.uniform1f(uStar.time, t);
      gl.uniform1f(uStar.travel, reduceMotion ? 0 : (t * TRAVEL) % RANGE);
      gl.uniform1f(uStar.range, RANGE);
      gl.uniform1f(uStar.scale, view.scale);
      gl.uniform1f(uStar.maxSize, view.maxSize);
      gl.uniform2f(uStar.spread, view.spreadX, view.spreadY);
      gl.uniform1f(uStar.raw, 0);
      useStarBuffer(starBuf);
      gl.drawArrays(gl.POINTS, 0, STAR_COUNT);

      /* 动态点：卫星拖尾 + 流星 */
      const planetAlpha = 0.10 + 0.46 * heroFade;
      const dynCount = fillDynamic(t, dt, 0.35 + 0.65 * heroFade);
      if (dynCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn.subarray(0, dynCount * 8));
        gl.uniform1f(uStar.raw, 1);
        useStarBuffer(dynBuf);
        gl.drawArrays(gl.POINTS, 0, dynCount);
      }

      /* 线框行星 */
      gl.useProgram(pPlanet);
      gl.uniformMatrix4fv(uPlanet.viewProj, false, viewProj);
      gl.uniformMatrix3fv(uPlanet.rot, false, m3.mul(m3.rotY(t * 0.05), m3.rotZ(0.35)));
      gl.uniform3f(uPlanet.center, center[0], center[1], center[2]);
      gl.uniform1f(uPlanet.radius, radius);
      gl.uniform1f(uPlanet.alpha, planetAlpha);
      gl.uniform3f(uPlanet.light, LIGHT[0], LIGHT[1], LIGHT[2]);
      gl.uniform3f(uPlanet.cam, camX, camY, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, planetBuf);
      if (aPlanet >= 0) {
        gl.enableVertexAttribArray(aPlanet);
        gl.vertexAttribPointer(aPlanet, 3, gl.FLOAT, false, 0, 0);
      }
      gl.drawArrays(gl.LINES, 0, planetCount);

      /* 星环 */
      gl.useProgram(pLine);
      gl.uniformMatrix4fv(uLine.viewProj, false, viewProj);
      gl.uniform3f(uLine.offset, center[0], center[1], center[2]);
      gl.uniform1f(uLine.scale, radius * 1.75);
      gl.uniform1f(uLine.gain, 0.22 + 0.78 * heroFade);
      gl.bindBuffer(gl.ARRAY_BUFFER, ringBuf);
      if (aLine.pos >= 0) {
        gl.enableVertexAttribArray(aLine.pos);
        gl.vertexAttribPointer(aLine.pos, 3, gl.FLOAT, false, 28, 0);
      }
      if (aLine.color >= 0) {
        gl.enableVertexAttribArray(aLine.color);
        gl.vertexAttribPointer(aLine.color, 4, gl.FLOAT, false, 28, 12);
      }
      gl.drawArrays(gl.LINES, 0, ringCount);
    }

    let raf = 0;
    let last = 0;

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!last) last = now;
      const dt = Math.min(48, now - last);
      last = now;

      input.px += (input.tx - input.px) * 0.05;
      input.py += (input.ty - input.py) * 0.05;
      input.scroll += (input.scrollTarget - input.scroll) * 0.08;

      if (now > nextTrain) {
        spawnTrain();
        nextTrain = now + rand(26000, 42000);
      }

      render(now, dt);
    }

    function start() {
      cancelAnimationFrame(raf);
      last = 0;
      raf = requestAnimationFrame(frame);
    }

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 180);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else if (!reduceMotion) {
        start();
      }
    });

    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        cancelAnimationFrame(raf);
        const fresh = canvas.cloneNode(false);
        fresh.dataset.mode = "2d";
        canvas.replaceWith(fresh);
        start2D(fresh);
      },
      false
    );

    canvas.dataset.mode = "webgl";
    resize();
    if (!reduceMotion) {
      nextTrain = performance.now() + rand(9000, 14000);
      start();
    }
    return true;
  }

  /* ---------- 启动 ---------- */
  bindInput();
  const canvas = document.getElementById("starfield");
  if (!canvas) return;

  if (!force2D && start3D(canvas)) return;

  /* 3D 不可用：画布可能已被 WebGL 上下文占用，换一张干净画布再走 2D */
  const fresh = canvas.cloneNode(false);
  fresh.dataset.mode = "2d";
  canvas.replaceWith(fresh);
  start2D(fresh);
})();
