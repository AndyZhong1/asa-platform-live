/*!
 * ASA 知星數理（AstraSight Academy）Hero Interactive Canvas v2.0.0
 * ---------------------------------------------------------------------------
 * 零依賴 60fps 數理幾何光學畫布：
 * - 多層拋物線簇 / 正弦餘弦波形 / 動態切線與移動切點微光 / 偏心星軌圓弧
 * - 曲線與光球透明度刻意調至「可穿透玻璃被虛化折射」的可視區間
 * - 滑鼠與觸摸阻尼彈簧視差（±10px ~ ±24px）
 * - MutationObserver 監聽 <html data-theme> / data-appearance 即時配色切換
 * - IntersectionObserver + document.hidden 自動暫停 rAF
 * - prefers-reduced-motion: reduce 僅繪製一幀高清靜態構圖
 */
(function (global) {
  "use strict";

  const PALETTES = {
    daylight: {
      emeraldDeep: [12, 92, 74],
      emerald: [18, 146, 116],
      mint: [62, 202, 174],
      gold: [204, 152, 42],
      goldBright: [232, 190, 86],
      orbAlpha: 1.0,
      strokeBoost: 1.0,
      isDark: false,
    },
    midnight: {
      emeraldDeep: [26, 152, 122],
      emerald: [78, 212, 178],
      mint: [108, 232, 208],
      gold: [227, 188, 99],
      goldBright: [248, 222, 154],
      orbAlpha: 1.15,
      strokeBoost: 1.22,
      isDark: true,
    },
  };

  function rgba(rgb, a) {
    return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${a.toFixed(3)})`;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRgb(c1, c2, t) {
    return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  }

  function isDarkTheme() {
    const el = document.documentElement;
    const t = el.getAttribute("data-theme");
    const ap = el.getAttribute("data-appearance");
    return t === "midnight-jade" || ap === "dark";
  }

  function prefersReducedMotion() {
    return Boolean(
      global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function createParticles(count) {
    const list = [];
    for (let i = 0; i < count; i += 1) {
      const seed = (i + 1) * 1.6180339;
      list.push({
        nx: (Math.sin(seed * 12.9898) * 0.5 + 0.5),
        ny: (Math.cos(seed * 78.233) * 0.5 + 0.5),
        r: 1.4 + (i % 4) * 0.9,
        depth: 0.4 + (i % 3) * 0.35,
        phase: seed * 4.1,
        speed: 0.16 + (i % 5) * 0.06,
        isGold: i % 3 === 0,
      });
    }
    return list;
  }

  class HeroCanvasInstance {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.opts = Object.assign(
        {
          variant: canvas.getAttribute("data-canvas-variant") || "hero",
          density: Number(canvas.getAttribute("data-canvas-density") || 1),
        },
        options || {}
      );

      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.time = 0.85;
      this.lastTs = 0;
      this.rafId = null;
      this.inView = true;
      this.destroyed = false;
      this.reduced = prefersReducedMotion();

      // Theme crossfade state
      this.themeMix = isDarkTheme() ? 1 : 0;
      this.targetThemeMix = this.themeMix;

      // Damped spring pointer parallax (-1..1 normalized)
      this.targetPx = 0;
      this.targetPy = 0;
      this.px = 0;
      this.py = 0;
      this.vx = 0;
      this.vy = 0;

      this.particles = createParticles(Math.round(28 * this.opts.density));

      this._onResize = () => this.resize();
      this._onPointerMove = (e) => this._handlePointer(e.clientX, e.clientY);
      this._onTouchMove = (e) => {
        if (e.touches && e.touches[0]) {
          this._handlePointer(e.touches[0].clientX, e.touches[0].clientY);
        }
      };
      this._onPointerLeave = () => {
        this.targetPx = 0;
        this.targetPy = 0;
      };
      this._onVisibility = () => {
        if (document.hidden) {
          this.stop();
        } else if (this.inView && !this.reduced) {
          this.start();
        }
      };

      this.resize();
      this._bindEvents();
      this.renderFrame(this.time);
      if (!this.reduced) {
        this.start();
      }
    }

    _handlePointer(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
      this.targetPx = Math.max(-1, Math.min(1, nx));
      this.targetPy = Math.max(-1, Math.min(1, ny));
    }

    _bindEvents() {
      global.addEventListener("resize", this._onResize, { passive: true });
      global.addEventListener("pointermove", this._onPointerMove, { passive: true });
      global.addEventListener("touchmove", this._onTouchMove, { passive: true });
      document.addEventListener("pointerleave", this._onPointerLeave, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibility);

      if ("IntersectionObserver" in global) {
        this._io = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            this.inView = Boolean(entry && entry.isIntersecting);
            if (this.inView && !document.hidden && !this.reduced) {
              this.start();
            } else {
              this.stop();
            }
          },
          { threshold: 0.02 }
        );
        this._io.observe(this.canvas);
      }

      if ("MutationObserver" in global) {
        this._mo = new MutationObserver(() => {
          this.targetThemeMix = isDarkTheme() ? 1 : 0;
          if (this.reduced) {
            this.themeMix = this.targetThemeMix;
            this.renderFrame(this.time);
          }
        });
        this._mo.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme", "data-appearance"],
        });
      }

      if (global.matchMedia) {
        this._mq = global.matchMedia("(prefers-reduced-motion: reduce)");
        this._onMqChange = (e) => {
          this.reduced = e.matches;
          if (this.reduced) {
            this.stop();
            this.themeMix = isDarkTheme() ? 1 : 0;
            this.renderFrame(this.time);
          } else if (this.inView && !document.hidden) {
            this.start();
          }
        };
        if (this._mq.addEventListener) {
          this._mq.addEventListener("change", this._onMqChange);
        }
      }
    }

    resize() {
      const rect = this.canvas.parentElement
        ? this.canvas.parentElement.getBoundingClientRect()
        : this.canvas.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || global.innerWidth));
      const h = Math.max(220, Math.round(rect.height || global.innerHeight));
      const dpr = Math.min(global.devicePixelRatio || 1, 2);

      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      if (this.ctx) {
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (this.reduced) {
        this.renderFrame(this.time);
      }
    }

    getPalette() {
      const m = this.themeMix;
      const a = PALETTES.daylight;
      const b = PALETTES.midnight;
      return {
        emeraldDeep: lerpRgb(a.emeraldDeep, b.emeraldDeep, m),
        emerald: lerpRgb(a.emerald, b.emerald, m),
        mint: lerpRgb(a.mint, b.mint, m),
        gold: lerpRgb(a.gold, b.gold, m),
        goldBright: lerpRgb(a.goldBright, b.goldBright, m),
        orbAlpha: lerp(a.orbAlpha, b.orbAlpha, m),
        strokeBoost: lerp(a.strokeBoost, b.strokeBoost, m),
        darkMix: m,
      };
    }

    renderFrame(t) {
      const ctx = this.ctx;
      if (!ctx || this.width === 0 || this.height === 0) return;

      const w = this.width;
      const h = this.height;
      const pal = this.getPalette();
      const sb = pal.strokeBoost;
      const isCompact = this.opts.variant === "lab";

      ctx.clearRect(0, 0, w, h);

      // Parallax offsets across 3 optical depth planes (±10px, ±17px, ±24px)
      const ox1 = this.px * 10;
      const oy1 = this.py * 8;
      const ox2 = this.px * 17;
      const oy2 = this.py * 13;
      const ox3 = this.px * 24;
      const oy3 = this.py * 18;

      // 1. Soft luminous background orbs directly behind glass cards for optical refraction
      const orbs = isCompact
        ? [
            { x: w * 0.16 + ox1, y: h * 0.42 + oy1, r: Math.min(w, h) * 0.46, col: pal.emerald, a: 0.34 * pal.orbAlpha },
            { x: w * 0.50 - ox2, y: h * 0.56 + oy2, r: Math.min(w, h) * 0.42, col: pal.gold, a: 0.30 * pal.orbAlpha },
            { x: w * 0.84 + ox3, y: h * 0.36 - oy1, r: Math.min(w, h) * 0.48, col: pal.mint, a: 0.34 * pal.orbAlpha },
          ]
        : [
            { x: w * 0.22 + ox1, y: h * 0.62 + oy1, r: Math.min(w, h) * 0.38, col: pal.emerald, a: 0.24 * pal.orbAlpha },
            { x: w * 0.72 - ox2, y: h * 0.32 + oy2, r: Math.min(w, h) * 0.42, col: pal.mint, a: 0.24 * pal.orbAlpha },
            { x: w * 0.54 + ox2, y: h * 0.74 - oy1, r: Math.min(w, h) * 0.32, col: pal.gold, a: 0.22 * pal.orbAlpha },
          ];

      for (const orb of orbs) {
        const g = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        g.addColorStop(0, rgba(orb.col, orb.a));
        g.addColorStop(0.45, rgba(orb.col, orb.a * 0.44));
        g.addColorStop(1, rgba(orb.col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Subtle coordinate grid arc ticks (mathematical observatory DNA)
      ctx.save();
      const gridStep = Math.max(64, Math.round(w / 18));
      ctx.strokeStyle = rgba(pal.emeraldDeep, 0.055 * sb);
      ctx.lineWidth = 1;
      for (let x = ((ox1 * 0.5) % gridStep); x < w; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Harmonic Sine / Cosine Wave Ribbons (bold enough to refract through frosted glass)
      ctx.save();
      const waveConfigs = isCompact
        ? [
            { yBase: h * 0.36, amp: h * 0.22, freq: 0.0052, speed: 0.42, lw: 3.2, col: pal.emerald, a: 0.36 * sb, dx: ox2, dy: oy2 },
            { yBase: h * 0.54, amp: h * 0.26, freq: 0.0044, speed: -0.34, lw: 2.8, col: pal.gold, a: 0.42 * sb, dx: ox3, dy: oy3 },
            { yBase: h * 0.66, amp: h * 0.18, freq: 0.0064, speed: 0.52, lw: 2.2, col: pal.mint, a: 0.40 * sb, dx: ox1, dy: oy1 },
          ]
        : [
            { yBase: h * 0.64, amp: h * 0.15, freq: 0.0038, speed: 0.38, lw: 2.6, col: pal.emerald, a: 0.30 * sb, dx: ox2, dy: oy2 },
            { yBase: h * 0.72, amp: h * 0.12, freq: 0.0050, speed: -0.28, lw: 2.0, col: pal.gold, a: 0.36 * sb, dx: ox3, dy: oy3 },
            { yBase: h * 0.56, amp: h * 0.18, freq: 0.0029, speed: 0.24, lw: 1.8, col: pal.mint, a: 0.32 * sb, dx: ox1, dy: oy1 },
          ];

      for (const wc of waveConfigs) {
        ctx.beginPath();
        const step = 8;
        for (let x = -20; x <= w + 20; x += step) {
          const phase = x * wc.freq + t * wc.speed;
          const y =
            wc.yBase +
            wc.dy +
            Math.sin(phase) * wc.amp +
            Math.cos(phase * 0.52 + 1.1) * wc.amp * 0.28;
          if (x === -20) ctx.moveTo(x + wc.dx, y);
          else ctx.lineTo(x + wc.dx, y);
        }
        ctx.strokeStyle = rgba(wc.col, Math.min(0.75, wc.a));
        ctx.lineWidth = wc.lw;
        ctx.lineCap = "round";
        ctx.stroke();

        // Soft refraction halo pass
        ctx.strokeStyle = rgba(wc.col, Math.min(0.24, wc.a * 0.32));
        ctx.lineWidth = wc.lw * 4.2;
        ctx.stroke();
      }
      ctx.restore();

      // 4. Multi-layer Parabolic Curve Family + Dynamic Tangent Line & Glowing Point
      ctx.save();
      const vertexX = w * (isCompact ? 0.48 : 0.36) + ox2;
      const vertexY = h * (isCompact ? 0.78 : 0.80) + oy2;
      const scaleK = (isCompact ? 0.0014 : 0.0011) * (900 / Math.max(420, h));

      const parabolas = [
        { k: scaleK * 0.78, col: pal.emeraldDeep, a: 0.28 * sb, lw: 1.6, dy: -28 },
        { k: scaleK * 1.0, col: pal.emerald, a: 0.42 * sb, lw: 2.4, dy: 0 },
        { k: scaleK * 1.32, col: pal.mint, a: 0.32 * sb, lw: 1.8, dy: 24 },
      ];

      for (const p of parabolas) {
        const breathing = 1 + Math.sin(t * 0.55 + p.dy * 0.04) * 0.06;
        const k = p.k * breathing;
        ctx.beginPath();
        for (let x = -40; x <= w + 40; x += 8) {
          const dx = x - vertexX;
          const y = vertexY + p.dy - k * dx * dx * 0.55;
          if (y < -120 || y > h + 120) {
            ctx.moveTo(x, y);
            continue;
          }
          if (x === -40) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(p.col, Math.min(0.75, p.a));
        ctx.lineWidth = p.lw;
        ctx.stroke();
      }

      // Dynamic tangent line riding the primary parabola
      const mainK = scaleK * (1 + Math.sin(t * 0.55) * 0.06) * 0.55;
      const txOffset = Math.sin(t * 0.42) * Math.min(w * 0.24, 240);
      const tx = vertexX + txOffset;
      const ty = vertexY - mainK * txOffset * txOffset;
      const slope = -2 * mainK * txOffset;
      const span = Math.min(w * 0.28, 300);

      // Tangent dashed guide drop to x-axis
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = rgba(pal.gold, 0.34 * sb);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, Math.min(h - 16, vertexY + 34));
      ctx.stroke();
      ctx.setLineDash([]);

      // Tangent line itself
      ctx.beginPath();
      ctx.moveTo(tx - span, ty - slope * span);
      ctx.lineTo(tx + span, ty + slope * span);
      ctx.strokeStyle = rgba(pal.gold, 0.62 * sb);
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Tangency glowing point
      const pg = ctx.createRadialGradient(tx, ty, 0, tx, ty, 24);
      pg.addColorStop(0, rgba(pal.goldBright, 0.92));
      pg.addColorStop(0.32, rgba(pal.gold, 0.46));
      pg.addColorStop(1, rgba(pal.gold, 0));
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(tx, ty, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rgba(pal.goldBright, 0.98);
      ctx.beginPath();
      ctx.arc(tx, ty, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(pal.emeraldDeep, 0.72);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // 5. Eccentric Star-Track Orbital Arcs + Degree Ticks
      ctx.save();
      const cx = w * (isCompact ? 0.80 : 0.68) + ox3;
      const cy = h * (isCompact ? 0.48 : 0.44) + oy3;
      const baseR = Math.min(w, h) * (isCompact ? 0.42 : 0.36);

      ctx.translate(cx, cy);
      ctx.rotate(-0.22 + Math.sin(t * 0.14) * 0.05);

      // Outer orbit ellipse
      ctx.strokeStyle = rgba(pal.gold, 0.36 * sb);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 1.24, baseR * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner counter-tilted orbit ellipse
      ctx.save();
      ctx.rotate(0.58 + Math.cos(t * 0.16) * 0.04);
      ctx.strokeStyle = rgba(pal.emerald, 0.34 * sb);
      ctx.lineWidth = 1.4;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 0.96, baseR * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting bright emerald node
      const a1 = t * 0.36;
      const n1x = Math.cos(a1) * baseR * 0.96;
      const n1y = Math.sin(a1) * baseR * 0.42;
      const ng1 = ctx.createRadialGradient(n1x, n1y, 0, n1x, n1y, 16);
      ng1.addColorStop(0, rgba(pal.mint, 0.92));
      ng1.addColorStop(1, rgba(pal.mint, 0));
      ctx.fillStyle = ng1;
      ctx.beginPath();
      ctx.arc(n1x, n1y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(pal.mint, 0.98);
      ctx.beginPath();
      ctx.arc(n1x, n1y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Orbiting golden star node on outer ellipse
      const a2 = -t * 0.28 + 1.2;
      const n2x = Math.cos(a2) * baseR * 1.24;
      const n2y = Math.sin(a2) * baseR * 0.56;
      const ng2 = ctx.createRadialGradient(n2x, n2y, 0, n2x, n2y, 20);
      ng2.addColorStop(0, rgba(pal.goldBright, 0.95));
      ng2.addColorStop(1, rgba(pal.gold, 0));
      ctx.fillStyle = ng2;
      ctx.beginPath();
      ctx.arc(n2x, n2y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(pal.goldBright, 1);
      ctx.beginPath();
      ctx.arc(n2x, n2y, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Degree tick marks along outer subtle circle
      const tickR = baseR * 0.72;
      ctx.strokeStyle = rgba(pal.emeraldDeep, 0.20 * sb);
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 36; i += 1) {
        const ang = (i / 36) * Math.PI * 2 + t * 0.03;
        const inner = i % 3 === 0 ? tickR - 8 : tickR - 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
        ctx.lineTo(Math.cos(ang) * tickR, Math.sin(ang) * tickR);
        ctx.stroke();
      }
      ctx.restore();

      // 6. Floating Micro Luminous Dust Nodes
      ctx.save();
      for (const p of this.particles) {
        const px = p.nx * w + Math.sin(t * p.speed + p.phase) * 18 + this.px * 22 * p.depth;
        const py = p.ny * h + Math.cos(t * p.speed * 0.8 + p.phase) * 14 + this.py * 16 * p.depth;
        const alpha = (0.28 + 0.24 * Math.sin(t * 1.4 + p.phase)) * sb;
        const col = p.isGold ? pal.goldBright : pal.mint;
        const gr = ctx.createRadialGradient(px, py, 0, px, py, p.r * 5);
        gr.addColorStop(0, rgba(col, Math.min(0.85, alpha)));
        gr.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = rgba(col, Math.min(0.95, alpha * 1.5));
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _tick(ts) {
      if (this.destroyed || this.reduced || !this.inView || document.hidden) {
        this.rafId = null;
        return;
      }
      if (!this.lastTs) this.lastTs = ts;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.time += dt;

      // Smooth damped spring physics for pointer parallax
      const k = 18;
      const damping = 7.2;
      const ax = (this.targetPx - this.px) * k - this.vx * damping;
      const ay = (this.targetPy - this.py) * k - this.vy * damping;
      this.vx += ax * dt;
      this.vy += ay * dt;
      this.px += this.vx * dt;
      this.py += this.vy * dt;

      // Smooth theme crossfade
      this.themeMix += (this.targetThemeMix - this.themeMix) * Math.min(1, dt * 6);

      this.renderFrame(this.time);
      this.rafId = global.requestAnimationFrame((next) => this._tick(next));
    }

    start() {
      if (this.rafId !== null || this.destroyed || this.reduced) return;
      this.lastTs = 0;
      this.rafId = global.requestAnimationFrame((ts) => this._tick(ts));
    }

    stop() {
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    destroy() {
      this.destroyed = true;
      this.stop();
      global.removeEventListener("resize", this._onResize);
      global.removeEventListener("pointermove", this._onPointerMove);
      global.removeEventListener("touchmove", this._onTouchMove);
      document.removeEventListener("pointerleave", this._onPointerLeave);
      document.removeEventListener("visibilitychange", this._onVisibility);
      if (this._io) this._io.disconnect();
      if (this._mo) this._mo.disconnect();
      if (this._mq && this._mq.removeEventListener && this._onMqChange) {
        this._mq.removeEventListener("change", this._onMqChange);
      }
    }
  }

  const registry = new WeakMap();
  const instances = [];

  function mount(canvasOrSelector, options) {
    const el =
      typeof canvasOrSelector === "string"
        ? document.querySelector(canvasOrSelector)
        : canvasOrSelector;
    if (!el || el.tagName !== "CANVAS") return null;
    if (registry.has(el)) return registry.get(el);
    const inst = new HeroCanvasInstance(el, options);
    registry.set(el, inst);
    instances.push(inst);
    return inst;
  }

  function autoMount() {
    document.querySelectorAll("canvas[data-hero-canvas]").forEach((el) => {
      mount(el);
    });
  }

  function destroyAll() {
    while (instances.length) {
      const inst = instances.pop();
      inst.destroy();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMount, { once: true });
  } else {
    autoMount();
  }

  global.ASAHeroCanvas = {
    version: "2.0.0",
    mount,
    autoMount,
    destroyAll,
    getInstances: () => instances.slice(),
  };
})(window);
