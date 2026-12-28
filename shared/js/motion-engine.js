/*!
 * ASA 知星數理（AstraSight Academy）Motion Engine v2.0.0
 * ---------------------------------------------------------------------------
 * 零依賴模組化動效引擎（window.ASAMotion）：
 *   1. [data-glass-interactive] 指標追蹤鏡面高光（--mx / --my）+ 3D 微傾（±5deg 封頂）+ .is-hovered
 *   2. [data-liquid-tabs]       getBoundingClientRect + ResizeObserver 液態滑動指示器 + CustomEvent
 *   3. .asa-scroll-progress     頂欄滾動進度絲線 + [data-nav-glass] 滾動深化毛玻璃（零 CLS）
 *   4. [data-count-to]          tabular-nums 平滑緩動數字計數器
 *   5. .asa-reveal              安全漸進顯影（僅視口下方 pending，1200ms 硬超時強制釋放）
 *   6. [data-parallax-depth]    懸浮玻璃批注微視差
 *   7. ASAMotion.triggerStamp   全息翡翠掃光 + 蓋章彈跳（ASA-T- 編號核驗演練）
 *   8. 全面尊重 prefers-reduced-motion: reduce
 */
(function (global) {
  "use strict";

  const MAX_TILT_DEG = 5;
  const REVEAL_FAILSAFE_MS = 1200;

  let initialized = false;
  let scrollBound = false;
  let activeHoverEl = null;

  function prefersReducedMotion() {
    return Boolean(
      global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function hasFinePointer() {
    return Boolean(
      !global.matchMedia || global.matchMedia("(hover: hover) and (pointer: fine)").matches
    );
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function easeOutExpo(t) {
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  /* ------------------------------------------------------------------------
   * 1. Pointer-tracking Specular Highlight & 3D Tilt (±5° max)
   * ------------------------------------------------------------------------ */
  function setGlassPointerVars(el, mxPct, myPct, rxDeg, ryDeg) {
    const mx = `${mxPct.toFixed(1)}%`;
    const my = `${myPct.toFixed(1)}%`;
    const rx = `${rxDeg.toFixed(2)}deg`;
    const ry = `${ryDeg.toFixed(2)}deg`;
    el.style.setProperty("--mx", mx);
    el.style.setProperty("--my", my);
    el.style.setProperty("--rx", rx);
    el.style.setProperty("--ry", ry);
    // Sync v1 compatible tokens
    el.style.setProperty("--asa-pointer-x", mx);
    el.style.setProperty("--asa-pointer-y", my);
    el.style.setProperty("--asa-tilt-x", rx);
    el.style.setProperty("--asa-tilt-y", ry);
  }

  function resetGlassElement(el) {
    if (!el) return;
    el.classList.remove("is-hovered");
    setGlassPointerVars(el, 50, 50, 0, 0);
  }

  function updateGlassFromClientPoint(el, clientX, clientY) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
    const mxPct = nx * 100;
    const myPct = ny * 100;

    let rx = 0;
    let ry = 0;
    if (!prefersReducedMotion() && hasFinePointer()) {
      // Natural optical tilt: pressing top tilts slightly toward viewer
      rx = (0.5 - ny) * 2 * MAX_TILT_DEG;
      ry = (nx - 0.5) * 2 * MAX_TILT_DEG;
    }

    el.classList.add("is-hovered");
    setGlassPointerVars(el, mxPct, myPct, rx, ry);
  }

  function bindInteractiveGlass() {
    let pendingRaf = null;
    let lastEvent = null;

    function processPoint() {
      pendingRaf = null;
      if (!lastEvent) return;
      const { target, clientX, clientY } = lastEvent;
      const card =
        target && typeof target.closest === "function"
          ? target.closest("[data-glass-interactive]")
          : null;

      if (activeHoverEl && activeHoverEl !== card) {
        resetGlassElement(activeHoverEl);
      }
      if (card) {
        activeHoverEl = card;
        updateGlassFromClientPoint(card, clientX, clientY);
      } else {
        activeHoverEl = null;
      }
    }

    function schedulePoint(e) {
      if (e.pointerType && e.pointerType === "touch") return;
      lastEvent = { target: e.target, clientX: e.clientX, clientY: e.clientY };
      if (!pendingRaf) {
        pendingRaf = global.requestAnimationFrame(processPoint);
      }
    }

    document.addEventListener("pointermove", schedulePoint, { passive: true });
    document.addEventListener("mousemove", schedulePoint, { passive: true });
    document.addEventListener(
      "pointerleave",
      () => {
        if (activeHoverEl) {
          resetGlassElement(activeHoverEl);
          activeHoverEl = null;
        }
      },
      { passive: true }
    );
    document.addEventListener("blur", () => {
      if (activeHoverEl) {
        resetGlassElement(activeHoverEl);
        activeHoverEl = null;
      }
    });

    // Ensure touch devices get crisp subtle specular feedback without stuck tilt
    document.querySelectorAll("[data-glass-interactive]").forEach((el) => {
      el.addEventListener(
        "mouseleave",
        () => {
          resetGlassElement(el);
          if (activeHoverEl === el) activeHoverEl = null;
        },
        { passive: true }
      );
      el.addEventListener(
        "touchstart",
        () => {
          el.classList.remove("is-hovered");
          setGlassPointerVars(el, 50, 50, 0, 0);
        },
        { passive: true }
      );
    });
  }

  /* ------------------------------------------------------------------------
   * 2. Liquid Glass Sliding Tab Indicator ([data-liquid-tabs])
   * ------------------------------------------------------------------------ */
  function positionThumb(container, activeBtn, immediate) {
    const thumb = container.querySelector(".asa-liquid-thumb");
    if (!thumb || !activeBtn) return;

    const cRect = container.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    if (!cRect.width || !bRect.width) return;

    const x = bRect.left - cRect.left - (container.clientLeft || 0);
    const y = bRect.top - cRect.top - (container.clientTop || 0);
    const w = bRect.width;
    const h = bRect.height;

    if (immediate || prefersReducedMotion()) {
      const prev = thumb.style.transition;
      thumb.style.transition = "none";
      thumb.style.width = `${w}px`;
      thumb.style.height = `${h}px`;
      thumb.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      thumb.style.opacity = "1";
      void thumb.offsetWidth;
      thumb.style.transition = prev;
    } else {
      thumb.style.width = `${w}px`;
      thumb.style.height = `${h}px`;
      thumb.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      thumb.style.opacity = "1";
    }
  }

  function initLiquidTabs() {
    const groups = Array.from(document.querySelectorAll("[data-liquid-tabs]"));
    groups.forEach((group) => {
      if (group.dataset.liquidBound === "1") return;
      group.dataset.liquidBound = "1";

      let thumb = group.querySelector(".asa-liquid-thumb");
      if (!thumb) {
        thumb = document.createElement("span");
        thumb.className = "asa-liquid-thumb";
        thumb.setAttribute("aria-hidden", "true");
        group.prepend(thumb);
      }

      const buttons = () =>
        Array.from(group.querySelectorAll("button, a")).filter(
          (el) => !el.classList.contains("asa-liquid-thumb")
        );

      const getActive = () => {
        const list = buttons();
        return (
          list.find(
            (b) => b.classList.contains("is-active") || b.getAttribute("aria-selected") === "true"
          ) || list[0]
        );
      };

      function activate(btn, emitEvent, immediate) {
        const list = buttons();
        const idx = list.indexOf(btn);
        if (idx === -1) return;

        list.forEach((b) => {
          const isOn = b === btn;
          b.classList.toggle("is-active", isOn);
          if (b.getAttribute("role") === "tab" || b.hasAttribute("aria-selected")) {
            b.setAttribute("aria-selected", isOn ? "true" : "false");
          }
          if (b.hasAttribute("aria-pressed")) {
            b.setAttribute("aria-pressed", isOn ? "true" : "false");
          }
        });

        positionThumb(group, btn, immediate);

        if (emitEvent) {
          group.dispatchEvent(
            new CustomEvent("liquid-tab-change", {
              bubbles: true,
              detail: {
                value: btn.getAttribute("data-value") || btn.getAttribute("href") || btn.textContent.trim(),
                label: btn.textContent.trim(),
                index: idx,
                button: btn,
                group,
              },
            })
          );
        }
      }

      const initial = getActive();
      if (initial) {
        activate(initial, false, true);
        // Re-align after fonts & layout settle
        global.requestAnimationFrame(() => positionThumb(group, getActive(), true));
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => positionThumb(group, getActive(), true));
        }
      }

      group.addEventListener("click", (e) => {
        const btn = e.target.closest("button, a");
        if (!btn || !group.contains(btn)) return;
        activate(btn, true, false);
      });

      group.addEventListener("keydown", (e) => {
        const list = buttons();
        const curIdx = list.indexOf(document.activeElement);
        if (curIdx === -1) return;
        let nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (curIdx + 1) % list.length;
        else if (e.key === "ArrowLeft") nextIdx = (curIdx - 1 + list.length) % list.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = list.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          list[nextIdx].focus();
          activate(list[nextIdx], true, false);
        }
      });

      if ("ResizeObserver" in global) {
        const ro = new ResizeObserver(() => {
          positionThumb(group, getActive(), true);
        });
        ro.observe(group);
        buttons().forEach((b) => ro.observe(b));
      } else {
        global.addEventListener("resize", () => positionThumb(group, getActive(), true), {
          passive: true,
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
   * 3. Scroll Progress Silk Line & Scrolled Glass Nav (+ Parallax Depth)
   * ------------------------------------------------------------------------ */
  function initScrollAndParallax() {
    if (scrollBound) return;
    scrollBound = true;

    const progressEls = Array.from(document.querySelectorAll(".asa-scroll-progress"));
    const navEls = Array.from(document.querySelectorAll("[data-nav-glass], .asa-nav-pill"));
    const parallaxEls = Array.from(document.querySelectorAll("[data-parallax-depth]"));

    let raf = null;

    function update() {
      raf = null;
      const scrollY = global.scrollY || global.pageYOffset || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - global.innerHeight);
      const ratio = clamp(scrollY / maxScroll, 0, 1);

      progressEls.forEach((el) => {
        el.style.setProperty("--scroll-progress", ratio.toFixed(4));
        el.style.transform = `scaleX(${ratio.toFixed(4)})`;
      });

      const scrolled = scrollY > 24;
      navEls.forEach((el) => {
        el.classList.toggle("is-scrolled", scrolled);
      });

      if (!prefersReducedMotion() && parallaxEls.length) {
        const vh = global.innerHeight || 900;
        parallaxEls.forEach((el) => {
          const depth = Number(el.getAttribute("data-parallax-depth") || 0.08);
          const rect = el.getBoundingClientRect();
          const offsetFromCenter = rect.top + rect.height * 0.5 - vh * 0.5;
          const shiftY = clamp(-offsetFromCenter * depth, -28, 28);
          el.style.setProperty("--asa-parallax-y", `${shiftY.toFixed(2)}px`);
          if (!el.hasAttribute("data-glass-interactive") || !el.classList.contains("is-hovered")) {
            el.style.transform = `translate3d(0, ${shiftY.toFixed(2)}px, 0)`;
          }
        });
      }
    }

    function schedule() {
      if (!raf) raf = global.requestAnimationFrame(update);
    }

    global.addEventListener("scroll", schedule, { passive: true });
    global.addEventListener("resize", schedule, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------------
   * 4. Smooth Tabular-Nums Counter ([data-count-to])
   * ------------------------------------------------------------------------ */
  function formatCount(val, decimals, prefix, suffix) {
    const numStr =
      decimals > 0
        ? val.toFixed(decimals)
        : Math.round(val).toLocaleString("en-US");
    return `${prefix}${numStr}${suffix}`;
  }

  function animateCount(el, overrideTo) {
    if (!el) return;
    const to =
      overrideTo !== undefined
        ? Number(overrideTo)
        : Number(el.getAttribute("data-count-to"));
    if (!Number.isFinite(to)) return;

    const fromAttr = el.dataset.currentCount;
    const from =
      fromAttr !== undefined && Number.isFinite(Number(fromAttr))
        ? Number(fromAttr)
        : Number(el.getAttribute("data-count-from") || 0);
    const decimals = Number(el.getAttribute("data-count-decimals") || 0);
    const prefix = el.getAttribute("data-count-prefix") || "";
    const suffix = el.getAttribute("data-count-suffix") || "";
    const duration = Number(el.getAttribute("data-count-duration") || 780);

    el.setAttribute("data-count-to", String(to));
    el.dataset.currentCount = String(to);

    if (prefersReducedMotion() || duration <= 0) {
      el.textContent = formatCount(to, decimals, prefix, suffix);
      return;
    }

    if (el._countRaf) {
      global.cancelAnimationFrame(el._countRaf);
      el._countRaf = null;
    }

    const startTs = performance.now();
    function step(now) {
      const elapsed = now - startTs;
      const t = clamp(elapsed / duration, 0, 1);
      const eased = easeOutExpo(t);
      const val = from + (to - from) * eased;
      el.textContent = formatCount(val, decimals, prefix, suffix);
      if (t < 1) {
        el._countRaf = global.requestAnimationFrame(step);
      } else {
        el.textContent = formatCount(to, decimals, prefix, suffix);
        el._countRaf = null;
      }
    }
    el._countRaf = global.requestAnimationFrame(step);
  }

  function initCounters() {
    const els = Array.from(document.querySelectorAll("[data-count-to]"));
    if (!els.length) return;

    if (prefersReducedMotion() || !("IntersectionObserver" in global)) {
      els.forEach((el) => animateCount(el));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            if (!el.dataset.countStarted) {
              el.dataset.countStarted = "1";
              animateCount(el);
            }
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.25 }
    );

    els.forEach((el) => io.observe(el));
  }

  /* ------------------------------------------------------------------------
   * 5. Safe Progressive Scroll Reveal (Zero Blank Screen Guarantee + 1200ms failsafe)
   * ------------------------------------------------------------------------ */
  function initSafeReveal() {
    const els = Array.from(document.querySelectorAll(".asa-reveal"));
    if (!els.length) return;

    if (prefersReducedMotion() || !("IntersectionObserver" in global)) {
      els.forEach((el) => el.setAttribute("data-reveal-state", "visible"));
      return;
    }

    document.documentElement.classList.add("js-motion-ready");
    const vh = global.innerHeight || 900;
    const pending = [];

    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      // Elements already visible or above viewport stay 100% visible immediately
      if (rect.top < vh * 0.96) {
        el.setAttribute("data-reveal-state", "visible");
      } else {
        el.setAttribute("data-reveal-state", "pending");
        pending.push(el);
      }
    });

    if (!pending.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-reveal-state", "visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    pending.forEach((el) => io.observe(el));

    // Hard 1200ms timeout failsafe: release every remaining element so blank screen is impossible
    global.setTimeout(() => {
      pending.forEach((el) => {
        if (el.getAttribute("data-reveal-state") === "pending") {
          el.setAttribute("data-reveal-state", "visible");
        }
      });
      io.disconnect();
    }, REVEAL_FAILSAFE_MS);
  }

  /* ------------------------------------------------------------------------
   * 6. Holographic Emerald Stamp Trigger (ASA-T- Verification)
   * ------------------------------------------------------------------------ */
  function triggerStamp(targetEl, options) {
    if (!targetEl) return null;
    const opts = Object.assign(
      {
        code: targetEl.getAttribute("data-tutor-code") || "ASA-T-2601",
        label: "VERIFIED",
      },
      options || {}
    );

    // Ensure positioning context without breaking glass layers
    const computedPos = global.getComputedStyle(targetEl).position;
    if (computedPos === "static") {
      targetEl.style.position = "relative";
    }

    // Remove previous transient sweep to allow clean replay
    targetEl.querySelectorAll(".asa-holo-sweep").forEach((n) => n.remove());

    if (!prefersReducedMotion()) {
      const sweep = document.createElement("span");
      sweep.className = "asa-holo-sweep";
      sweep.setAttribute("aria-hidden", "true");
      sweep.addEventListener("animationend", () => sweep.remove(), { once: true });
      targetEl.appendChild(sweep);
      global.setTimeout(() => sweep.remove(), 650);
    }

    const stampHost = targetEl.querySelector("[data-stamp-slot]") || targetEl;
    let stamp = stampHost.querySelector(".asa-holo-stamp");
    if (!stamp) {
      stamp = document.createElement("span");
      stamp.className = "asa-holo-stamp";
      stamp.setAttribute("role", "status");
      stampHost.appendChild(stamp);
    }
    stamp.innerHTML =
      `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>` +
      `<span>${opts.label} · ${opts.code}</span>`;

    stamp.classList.remove("is-visible");
    void stamp.offsetWidth;
    stamp.classList.add("is-visible");

    targetEl.classList.add("is-verified");
    return stamp;
  }

  /* ------------------------------------------------------------------------
   * 7. Init & Export
   * ------------------------------------------------------------------------ */
  function init() {
    if (initialized) {
      initLiquidTabs();
      return;
    }
    initialized = true;
    bindInteractiveGlass();
    initLiquidTabs();
    initScrollAndParallax();
    initCounters();
    initSafeReveal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  global.ASAMotion = {
    version: "2.0.0",
    init,
    animateCount,
    triggerStamp,
    refreshTabs: () => initLiquidTabs(),
    resetGlass: resetGlassElement,
  };
})(window);
