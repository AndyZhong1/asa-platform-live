/**
 * ASA 知星數理（AstraSight Academy）教學閉環模組（platform-teaching.js）
 * ---------------------------------------------------------------------------
 * 職責：
 *   1. ensureTeachingSeed()      — 安全補齊 R-101 / R-102 / R-105 示範練習明細（絕不觸碰 L-103）
 *   2. getReportSLA()            — 12 小時 SLA 狀態與精準剩餘／超時計算
 *   3. openReportForm(lid)       — 完整 12h 報告表單（雙語課題 1–5 分、課堂/課後練習、≤10 硬上限、必交 MS 預設未勾）
 *   4. viewReportDetail(rid)     — 雙語報告詳情預覽（TA 嚴格唯讀隔離）
 *   5. openStudentProfile(sid)   — 學生 4 頁籤個人檔案彈窗（與 student-growth 嵌入版共用渲染引擎）
 *   6. Parent Preview            — 家長只讀分享短鏈脫敏預覽（誠實註明單機原型）
 *   7. 掛載 Wave 4 插槽：reports-monitor & student-growth
 *
 * 導出：window.ASATeaching = { openReportForm, openStudentProfile, viewReportDetail, getReportSLA, ensureTeachingSeed }
 */
(function () {
  "use strict";

  const MAX_AFTER_CLASS_QS = 10;
  const DUE_FALLBACK_HOURS = 12;

  const rmState = {
    status: "all", // all | overdue | pending | on_time | late
    tutor: "all",
    subj: "all",
    date: "",
  };

  const modalProfileState = { sid: "", tab: "lessons", qFilter: "all" };
  const embeddedProfileState = { sid: "", tab: "lessons", qFilter: "all" };
  let activeReportDraft = null;
  let parentPreviewReturnSid = "";
  let listenersBound = false;

  /* ------------------------------------------------------------------
   * 1. 工具函數與 1.5px 線性 SVG 圖標（零 Emoji）
   * ------------------------------------------------------------------ */
  function api() {
    return window.ASAPlatform || null;
  }

  function esc(val) {
    const P = api();
    if (P && typeof P.escapeHtml === "function") return P.escapeHtml(val);
    return String(val === null || val === undefined ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ico(name, cls) {
    const paths = {
      check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
      x: '<path d="M6 6l12 12M18 6L6 18"/>',
      warn: '<path d="M12 3l9.5 17h-19L12 3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.5" r="0.7" fill="currentColor" stroke="none"/>',
      file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
      bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
      share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
      copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
      book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19a2.5 2.5 0 0 1 2.5-2.5H20"/>',
      calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
      eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
      shield: '<path d="M12 3l7.5 3.5V12c0 4.8-3.2 7.8-7.5 9-4.3-1.2-7.5-4.2-7.5-9V6.5L12 3z"/><path d="M9 12l2 2 4-4"/>',
      edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"/>',
      refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
      arrowLeft: '<path d="M15 18l-6-6 6-6"/>',
      arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
      list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1" fill="currentColor" stroke="none"/>',
    };
    const c = cls || "pt-ico";
    return `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
  }

  function clone(val) {
    try {
      return JSON.parse(JSON.stringify(val));
    } catch (_) {
      return val;
    }
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function parseLocalDateTime(dateISO, hm) {
    if (!dateISO || typeof dateISO !== "string") return null;
    const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateISO.trim());
    if (!dm) return null;
    const tm = /^(\d{1,2}):(\d{2})/.exec(String(hm || "00:00").trim());
    const hh = tm ? Number(tm[1]) : 0;
    const mm = tm ? Number(tm[2]) : 0;
    const dt = new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), hh, mm, 0, 0);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  function parseSubmittedAt(str) {
    if (!str || typeof str !== "string") return null;
    const m = /^(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})/.exec(str.trim());
    if (!m) return parseLocalDateTime(str, "12:00");
    return parseLocalDateTime(m[1], m[2]);
  }

  function formatDateTime(dt) {
    if (!(dt instanceof Date) || Number.isNaN(dt.getTime())) return "—";
    return dt.getFullYear() + "-" + pad2(dt.getMonth() + 1) + "-" + pad2(dt.getDate()) + " " + pad2(dt.getHours()) + ":" + pad2(dt.getMinutes());
  }

  function formatDuration(ms) {
    const totalMin = Math.max(1, Math.floor(Math.abs(ms) / 60000));
    if (totalMin >= 1440) {
      const days = Math.floor(totalMin / 1440);
      const hours = Math.floor((totalMin % 1440) / 60);
      return hours > 0 ? `${days} 天 ${hours} 小時` : `${days} 天`;
    }
    if (totalMin >= 60) {
      const hours = Math.floor(totalMin / 60);
      const mins = totalMin % 60;
      return mins > 0 ? `${hours} 小時 ${mins} 分` : `${hours} 小時`;
    }
    return `${totalMin} 分鐘`;
  }

  function subjBadgeCls(subj) {
    if (subj === "M1") return "pt-badge-m1";
    if (subj === "M2") return "pt-badge-m2";
    return "pt-badge-core";
  }

  function masteryMeta(score) {
    const n = Math.min(5, Math.max(1, Math.round(Number(score) || 1)));
    const map = {
      1: { label: "急需重建", cls: "is-danger", badge: "pt-badge-danger", pct: 20 },
      2: { label: "基礎未穩", cls: "is-danger", badge: "pt-badge-danger", pct: 40 },
      3: { label: "尚可鞏固", cls: "is-warn", badge: "pt-badge-warn", pct: 60 },
      4: { label: "掌握良好", cls: "is-ok", badge: "pt-badge-ok", pct: 80 },
      5: { label: "熟練精通", cls: "is-ok", badge: "pt-badge-ok", pct: 100 },
    };
    return Object.assign({ score: n }, map[n]);
  }

  function accMeta(correct, total) {
    if (!total) return { correct: 0, total: 0, pct: 0, text: "暫無紀錄", cls: "is-optic" };
    const pct = Math.round((correct / total) * 100);
    const cls = pct >= 75 ? "is-ok" : (pct >= 55 ? "is-warn" : "is-danger");
    return { correct, total, pct, text: `${pct}% (${correct}/${total} 題)`, cls };
  }

  function copyTextGraceful(text, okMsg) {
    const P = api();
    const toast = (m, t) => { if (P && typeof P.showToast === "function") P.showToast(m, t); };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(String(text || "")).then(
        () => toast(okMsg || "已複製到剪貼簿", "ok"),
        () => toast("目前瀏覽器不允許自動複製，請手動選取內容", "warn")
      );
      return;
    }
    toast("目前環境不支援自動複製，請手動選取內容", "warn");
  }

  function isTAView() {
    const P = api();
    return Boolean(P && P.getActiveView() === "ta");
  }

  function isStudentView() {
    const P = api();
    return Boolean(P && P.getActiveView() === "student");
  }

  /* ------------------------------------------------------------------
   * 2. 示範明細自動補全（嚴禁為 L-103 補報告！）
   * ------------------------------------------------------------------ */
  const SEED_DETAILS = {
    "R-101": {
      inClassPractice: {
        material: "S4 核心數學講義 Ch.3 二次方程課堂練習（CMI）",
        questions: [
          { label: "Q1", topicZh: "判別式判斷實根數目", topicEn: "Discriminant & Number of Roots", correct: true },
          { label: "Q2", topicZh: "配方法求頂點坐標", topicEn: "Completing the Square", correct: true },
          { label: "Q3", topicZh: "含係數 k 之 Δ > 0 條件", topicEn: "Parameter k for Δ > 0", correct: false },
          { label: "Q4", topicZh: "二次公式法求根（根號）", topicEn: "Quadratic Formula in Surd Form", correct: true },
        ],
      },
      afterClassPractice: {
        material: "HKDSE 二次方程專項精練卷 A（8 題 · 含 MS）",
        questions: [
          { label: "Q1", topicZh: "兩根性質綜合判定", topicEn: "Nature of Roots", correct: true },
          { label: "Q2", topicZh: "檢驗二次項係數 k ≠ 0", topicEn: "Leading Coefficient k ≠ 0", correct: false },
          { label: "Q3", topicZh: "拋物線與 x 軸交點數", topicEn: "x-intercepts of Parabola", correct: true },
          { label: "Q4", topicZh: "應用題列式與捨去負根", topicEn: "Word Problem & Valid Root", correct: false },
        ],
      },
    },
    "R-102": {
      inClassPractice: {
        material: "S4 核心數學講義 Ch.4 多項式課堂練習（CMI）",
        questions: [
          { label: "Q1", topicZh: "餘式定理直接代值", topicEn: "Remainder Theorem Substitution", correct: true },
          { label: "Q2", topicZh: "負數代值符號檢查", topicEn: "Sign Check with Negative Input", correct: false },
          { label: "Q3", topicZh: "因式定理驗算線性因式", topicEn: "Factor Theorem Verification", correct: true },
          { label: "Q4", topicZh: "三次多項式長除法求商式", topicEn: "Long Division of Cubic", correct: true },
        ],
      },
      afterClassPractice: {
        material: "HKDSE 多項式餘式因式精練卷 B（6 題 · 含 MS）",
        questions: [
          { label: "Q1", topicZh: "聯立方程求未知常數 a, b", topicEn: "Solving Constants a and b", correct: true },
          { label: "Q2", topicZh: "因式分解三次多項式", topicEn: "Factorizing Cubic Polynomial", correct: true },
          { label: "Q3", topicZh: "除以 (ax - b) 分數代值", topicEn: "Dividing by (ax - b)", correct: false },
          { label: "Q4", topicZh: "整除條件應用判斷", topicEn: "Divisibility Condition", correct: true },
        ],
      },
    },
    "R-105": {
      inClassPractice: {
        material: "S2 基礎數學講義 Ch.5 恆等式課堂練習（CMI）",
        questions: [
          { label: "Q1", topicZh: "提取公因式（數字與字母）", topicEn: "Extracting Common Factors", correct: true },
          { label: "Q2", topicZh: "平方差公式直接分解", topicEn: "Difference of Squares", correct: true },
          { label: "Q3", topicZh: "先提公因式再用平方差", topicEn: "Common Factor Then Squares", correct: false },
          { label: "Q4", topicZh: "分組分解四項多項式", topicEn: "Factorization by Grouping", correct: true },
        ],
      },
      afterClassPractice: {
        material: "S2 恆等式與因式分解鞏固卷（8 題 · 含 MS）",
        questions: [
          { label: "Q1", topicZh: "完全平方公式逆運算", topicEn: "Perfect Square Trinomial", correct: true },
          { label: "Q2", topicZh: "平方差括號負號處理", topicEn: "Brackets & Signs in Squares", correct: false },
          { label: "Q3", topicZh: "十字相乘法基礎分解", topicEn: "Cross Method Basics", correct: true },
          { label: "Q4", topicZh: "恆等式比較係數求值", topicEn: "Comparing Coefficients", correct: true },
        ],
      },
    },
  };

  function ensureTeachingSeed() {
    const P = api();
    if (!P || typeof P.getDB !== "function") return 0;
    const db = P.getDB();
    if (!db || !Array.isArray(db.reports)) return 0;
    const lessons = Array.isArray(db.lessons) ? db.lessons : [];
    let patched = 0;

    db.reports.forEach((r) => {
      if (!r || !r.id) return;
      const preset = SEED_DETAILS[r.id];
      if (!preset) return;
      const lesson = lessons.find((l) => l.id === r.lid);
      const dateISO = (lesson && lesson.dateISO) || P.localTodayISO(0);
      let changed = false;

      if (!r.inClassPractice || !Array.isArray(r.inClassPractice.questions) || !r.inClassPractice.questions.length) {
        r.inClassPractice = clone(preset.inClassPractice);
        changed = true;
      }
      if (!r.afterClassPractice || !Array.isArray(r.afterClassPractice.questions) || !r.afterClassPractice.questions.length) {
        r.afterClassPractice = clone(preset.afterClassPractice);
        changed = true;
      }
      if (!Array.isArray(r.materials) || !r.materials.length) {
        r.materials = [
          {
            name: r.inClassPractice.material,
            type: "in_class",
            status: "已派發",
            dateISO,
          },
          {
            name: r.afterClassPractice.material,
            type: "after_class",
            status: r.paperSentAt ? "已覆核派發" : "已佈置（待覆核）",
            dateISO,
          },
        ];
        changed = true;
      }
      if (r.onTime === undefined) {
        const sla = lesson ? getReportSLA(lesson, r) : { onTime: true };
        r.onTime = Boolean(sla.onTime);
        changed = true;
      }
      if (changed) patched += 1;
    });

    if (patched > 0 && typeof P.saveDB === "function") {
      P.saveDB();
    }
    return patched;
  }

  /* ------------------------------------------------------------------
   * 3. 12 小時 SLA 狀態與精準倒數計算
   * ------------------------------------------------------------------ */
  function getReportSLA(lesson, report) {
    const P = api();
    const dueHours = (P && Number(P.DUE_HOURS)) || DUE_FALLBACK_HOURS;
    if (!lesson) {
      return {
        state: "scheduled",
        label: "無堂次資料",
        detailText: "—",
        deadlineISO: "—",
        deadlineMs: 0,
        endMs: 0,
        submittedMs: null,
        remainingMs: 0,
        overdueMs: 0,
        onTime: null,
        submitted: false,
        isOverdue: false,
      };
    }

    let rep = report;
    if (rep === undefined && P && typeof P.getDB === "function") {
      const db = P.getDB();
      rep = (db && Array.isArray(db.reports)) ? (db.reports.find((r) => r.lid === lesson.id) || null) : null;
    }

    const endDt = parseLocalDateTime(lesson.dateISO, lesson.end || lesson.start || "18:00");
    const endMs = endDt ? endDt.getTime() : 0;
    const deadlineMs = endMs ? endMs + dueHours * 3600000 : 0;
    const deadlineISO = deadlineMs ? formatDateTime(new Date(deadlineMs)) : "—";
    const nowMs = Date.now();

    if (rep || lesson.status === "reported" || lesson.status === "settled") {
      const subDt = rep && rep.submittedAt ? parseSubmittedAt(rep.submittedAt) : null;
      const submittedMs = subDt ? subDt.getTime() : null;
      let onTime = true;
      let detailText = "歷史歸檔（已達標）";
      if (rep && submittedMs && deadlineMs) {
        if (submittedMs <= deadlineMs) {
          onTime = true;
          detailText = "提前 " + formatDuration(deadlineMs - submittedMs) + " 提交";
        } else {
          onTime = false;
          detailText = "超時 " + formatDuration(submittedMs - deadlineMs) + " 補交";
        }
      } else if (rep && typeof rep.onTime === "boolean") {
        onTime = rep.onTime;
        detailText = onTime ? "準時提交" : "逾期後補交";
      }

      return {
        state: onTime ? "on_time" : "late",
        label: onTime ? "準時已交" : "補交已交",
        detailText,
        deadlineISO,
        deadlineMs,
        endMs,
        submittedMs,
        remainingMs: 0,
        overdueMs: (!onTime && submittedMs && deadlineMs) ? Math.max(0, submittedMs - deadlineMs) : 0,
        onTime,
        submitted: true,
        isOverdue: false,
      };
    }

    if (lesson.status === "scheduled") {
      return {
        state: "scheduled",
        label: "尚未上課",
        detailText: "課後 " + dueHours + "h 內提交",
        deadlineISO,
        deadlineMs,
        endMs,
        submittedMs: null,
        remainingMs: 0,
        overdueMs: 0,
        onTime: null,
        submitted: false,
        isOverdue: false,
      };
    }

    const remainingMs = deadlineMs ? deadlineMs - nowMs : 0;
    if (lesson.overdue === true || (deadlineMs && remainingMs < 0)) {
      const overdueMs = deadlineMs ? Math.max(0, nowMs - deadlineMs) : 0;
      return {
        state: "overdue",
        label: "逾期未交",
        detailText: overdueMs > 0 ? ("超時 " + formatDuration(overdueMs)) : ("已逾 " + dueHours + "h 時限"),
        deadlineISO,
        deadlineMs,
        endMs,
        submittedMs: null,
        remainingMs,
        overdueMs,
        onTime: false,
        submitted: false,
        isOverdue: true,
      };
    }

    return {
      state: "pending",
      label: dueHours + "h 內待交",
      detailText: deadlineMs ? ("剩餘 " + formatDuration(remainingMs)) : ("期限 " + dueHours + "h 內"),
      deadlineISO,
      deadlineMs,
      endMs,
      submittedMs: null,
      remainingMs,
      overdueMs: 0,
      onTime: null,
      submitted: false,
      isOverdue: false,
    };
  }

  function slaBadgeHtml(sla) {
    if (sla.state === "overdue") {
      return `<span class="pt-badge pt-badge-danger">${ico("warn", "pt-ico-sm")}${esc(sla.label)}</span>`;
    }
    if (sla.state === "pending") {
      return `<span class="pt-badge pt-badge-warn">${ico("clock", "pt-ico-sm")}${esc(sla.label)}</span>`;
    }
    if (sla.state === "on_time") {
      return `<span class="pt-badge pt-badge-ok">${ico("check", "pt-ico-sm")}${esc(sla.label)}</span>`;
    }
    if (sla.state === "late") {
      return `<span class="pt-badge pt-badge-info">${ico("clock", "pt-ico-sm")}${esc(sla.label)}</span>`;
    }
    return `<span class="pt-badge">${ico("calendar", "pt-ico-sm")}${esc(sla.label)}</span>`;
  }

  /* ------------------------------------------------------------------
   * 4. 數據彙整（學生累計答對率、練習明細、教材清單）
   * ------------------------------------------------------------------ */
  function computePracticeTotals(report) {
    const inQs = (report && report.inClassPractice && Array.isArray(report.inClassPractice.questions))
      ? report.inClassPractice.questions
      : [];
    const afterQs = (report && report.afterClassPractice && Array.isArray(report.afterClassPractice.questions))
      ? report.afterClassPractice.questions
      : [];
    const inCorrect = inQs.filter((q) => Boolean(q.correct)).length;
    const afterCorrect = afterQs.filter((q) => Boolean(q.correct)).length;
    return {
      inClass: accMeta(inCorrect, inQs.length),
      afterClass: accMeta(afterCorrect, afterQs.length),
      overall: accMeta(inCorrect + afterCorrect, inQs.length + afterQs.length),
    };
  }

  function computeStudentStats(sid) {
    const P = api();
    if (!P) {
      return {
        inClass: accMeta(0, 0),
        afterClass: accMeta(0, 0),
        overall: accMeta(0, 0),
        allQuestions: [],
        materials: [],
        reports: [],
        lessons: [],
      };
    }
    const db = P.getDB();
    const lessons = (db.lessons || [])
      .filter((l) => l.sid === sid)
      .sort((a, b) => (b.dateISO + " " + b.start).localeCompare(a.dateISO + " " + a.start));
    const reports = (db.reports || [])
      .filter((r) => r.sid === sid)
      .sort((a, b) => String(b.submittedAt || "").localeCompare(String(a.submittedAt || "")));

    let inCorrect = 0, inTotal = 0, afterCorrect = 0, afterTotal = 0;
    const allQuestions = [];
    const materials = [];

    reports.forEach((r) => {
      const lesson = lessons.find((l) => l.id === r.lid) || (db.lessons || []).find((l) => l.id === r.lid);
      const dateISO = (lesson && lesson.dateISO) || String(r.submittedAt || "").slice(0, 10) || "—";
      const subj = (lesson && lesson.subj) || "—";
      const moi = (lesson && lesson.moi) || "CMI";

      const pushQs = (practice, kindKey, kindLabel) => {
        if (!practice || !Array.isArray(practice.questions)) return;
        practice.questions.forEach((q, idx) => {
          const isOk = Boolean(q.correct);
          if (kindKey === "in_class") {
            inTotal += 1;
            if (isOk) inCorrect += 1;
          } else {
            afterTotal += 1;
            if (isOk) afterCorrect += 1;
          }
          allQuestions.push({
            rid: r.id,
            lid: r.lid,
            dateISO,
            subj,
            moi,
            kindKey,
            kindLabel,
            label: q.label || ("Q" + (idx + 1)),
            topicZh: q.topicZh || q.topic || "—",
            topicEn: q.topicEn || "",
            correct: isOk,
          });
        });
      };

      pushQs(r.inClassPractice, "in_class", "課堂練習");
      pushQs(r.afterClassPractice, "after_class", "課後精練");

      if (Array.isArray(r.materials) && r.materials.length) {
        r.materials.forEach((m) => {
          if (!m || !m.name) return;
          materials.push({
            rid: r.id,
            lid: r.lid,
            dateISO: m.dateISO || dateISO,
            subj,
            moi,
            type: m.type === "after_class" ? "課後精練" : "課堂講義",
            name: m.name,
            status: m.status || "已派發",
          });
        });
      } else {
        if (r.inClassPractice && r.inClassPractice.material) {
          materials.push({
            rid: r.id,
            lid: r.lid,
            dateISO,
            subj,
            moi,
            type: "課堂講義",
            name: r.inClassPractice.material,
            status: "已派發",
          });
        }
        if (r.afterClassPractice && r.afterClassPractice.material) {
          materials.push({
            rid: r.id,
            lid: r.lid,
            dateISO,
            subj,
            moi,
            type: "課後精練",
            name: r.afterClassPractice.material,
            status: r.paperSentAt ? "已覆核派發" : "已佈置（待覆核）",
          });
        }
      }
    });

    return {
      inClass: accMeta(inCorrect, inTotal),
      afterClass: accMeta(afterCorrect, afterTotal),
      overall: accMeta(inCorrect + afterCorrect, inTotal + afterTotal),
      allQuestions,
      materials,
      reports,
      lessons,
    };
  }

  /* ------------------------------------------------------------------
   * 5. 報告監察中心（reports-monitor 插槽，嚴格 TA 唯讀隔離）
   * ------------------------------------------------------------------ */
  function renderReportsMonitor(hostEl) {
    const P = api();
    if (!P || !hostEl) return;
    ensureTeachingSeed();

    const db = P.getDB();
    const isTA = isTAView();
    const dueHours = Number(P.DUE_HOURS) || DUE_FALLBACK_HOURS;
    const hlLid = !isTA && typeof P.getHighlightLessonId === "function" ? P.getHighlightLessonId() : null;

    const eligibleLessons = (db.lessons || []).filter((l) => {
      if (l.status !== "scheduled") return true;
      return (db.reports || []).some((r) => r.lid === l.id);
    });

    const enriched = eligibleLessons.map((lesson) => {
      const report = (db.reports || []).find((r) => r.lid === lesson.id) || null;
      const sla = getReportSLA(lesson, report);
      const stu = P.userById(lesson.sid);
      const tu = P.userById(lesson.tid);
      return { lesson, report, sla, stu, tu };
    });

    // 全量統計 KPI
    const overdueCount = enriched.filter((x) => x.sla.state === "overdue").length;
    const pendingCount = enriched.filter((x) => x.sla.state === "pending").length;
    const onTimeCount = enriched.filter((x) => x.sla.state === "on_time").length;
    const lateCount = enriched.filter((x) => x.sla.state === "late").length;
    const submittedCount = onTimeCount + lateCount;
    const totalDue = enriched.length;
    const onTimeRate = totalDue > 0 ? Math.round((onTimeCount / totalDue) * 100) : 0;

    // 篩選狀態計數
    const countByState = {
      all: enriched.length,
      overdue: overdueCount,
      pending: pendingCount,
      on_time: onTimeCount,
      late: lateCount,
    };

    // 導師選項
    const tutorIds = Array.from(new Set(enriched.map((x) => x.lesson.tid)));
    const tutorList = tutorIds
      .map((tid) => P.userById(tid) || { id: tid, name: tid })
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));

    // 應用篩選並置頂排序（逾期 > 12h 待交 > 補交 > 準時，其次日期倒序）
    const rankMap = { overdue: 0, pending: 1, late: 2, on_time: 3, scheduled: 4 };
    const filtered = enriched
      .filter((x) => {
        if (rmState.status !== "all" && x.sla.state !== rmState.status) return false;
        if (rmState.tutor !== "all" && x.lesson.tid !== rmState.tutor) return false;
        if (rmState.subj !== "all" && x.lesson.subj !== rmState.subj) return false;
        if (rmState.date && x.lesson.dateISO !== rmState.date) return false;
        return true;
      })
      .sort((a, b) => {
        const ra = rankMap[a.sla.state] !== undefined ? rankMap[a.sla.state] : 9;
        const rb = rankMap[b.sla.state] !== undefined ? rankMap[b.sla.state] : 9;
        if (ra !== rb) return ra - rb;
        return (b.lesson.dateISO + " " + (b.lesson.start || "")).localeCompare(a.lesson.dateISO + " " + (a.lesson.start || ""));
      });

    // 導師準時率統計表
    const tutorStats = tutorList.map((tu) => {
      const items = enriched.filter((x) => x.lesson.tid === tu.id);
      const due = items.length;
      const ot = items.filter((x) => x.sla.state === "on_time").length;
      const lt = items.filter((x) => x.sla.state === "late").length;
      const od = items.filter((x) => x.sla.state === "overdue").length;
      const rate = due > 0 ? Math.round((ot / due) * 100) : 0;
      const barCls = rate >= 80 ? "is-ok" : (rate >= 50 ? "is-warn" : "is-danger");
      return { tu, due, ot, lt, od, rate, barCls };
    }).sort((a, b) => a.rate - b.rate || b.od - a.od);

    const pills = [
      ["all", "全部"],
      ["overdue", "逾期"],
      ["pending", dueHours + "h 內待交"],
      ["on_time", "準時已交"],
      ["late", "補交已交"],
    ].map(([val, lbl]) => `
      <button type="button" class="pt-pill${rmState.status === val ? " is-active" : ""}" data-action="pt-rm-status" data-val="${val}" aria-pressed="${rmState.status === val}">
        <span>${esc(lbl)}</span>
        <span class="pt-pill-count">${countByState[val]}</span>
      </button>
    `).join("");

    const hasFilters = rmState.status !== "all" || rmState.tutor !== "all" || rmState.subj !== "all" || Boolean(rmState.date);

    // TA 嚴格唯讀文字：絕不含任何禁用詞彙且明確包含「唯讀」兩字
    const headingText = isTA
      ? `課後 ${dueHours} 小時弱點報告監察（唯讀）`
      : `課後 ${dueHours} 小時報告與必交詳解監察中心`;
    const descText = isTA
      ? "TA / 出題老師唯讀檢視：僅供查閱報告內容、雙語課題與繳交進度，無權催交、代填或修改紀錄。"
      : "追蹤每堂課後報告與參考詳解（MS）繳交時效，逾期未交將暫緩計入結算；管理員可催交或代填。";

    hostEl.innerHTML = `<div class="pt-root">
      <div class="pt-kpi-grid" aria-label="報告繳交核心指標">
        <div class="pt-kpi" data-glass-interactive>
          <div class="pt-kpi-top">
            <span class="pt-kpi-label">逾期未交</span>
            <span class="pt-badge ${overdueCount > 0 ? "pt-badge-danger" : "pt-badge-ok"}">${ico(overdueCount > 0 ? "warn" : "check", "pt-ico-sm")}&gt;${dueHours}h</span>
          </div>
          <div class="pt-kpi-val${overdueCount > 0 ? " is-danger" : " is-ok"}">${overdueCount}</div>
          <div class="pt-kpi-hint">置頂優先跟進</div>
        </div>
        <div class="pt-kpi" data-glass-interactive>
          <div class="pt-kpi-top">
            <span class="pt-kpi-label">${dueHours}h 內待交</span>
            <span class="pt-badge ${pendingCount > 0 ? "pt-badge-warn" : "pt-badge-ok"}">${ico("clock", "pt-ico-sm")}倒數中</span>
          </div>
          <div class="pt-kpi-val${pendingCount > 0 ? " is-warn" : ""}">${pendingCount}</div>
          <div class="pt-kpi-hint">時限內尚未逾期</div>
        </div>
        <div class="pt-kpi" data-glass-interactive>
          <div class="pt-kpi-top">
            <span class="pt-kpi-label">已提交</span>
            <span class="pt-badge pt-badge-info">${ico("file", "pt-ico-sm")}已附 MS</span>
          </div>
          <div class="pt-kpi-val is-info">${submittedCount}</div>
          <div class="pt-kpi-hint pt-num">準時 ${onTimeCount} · 補交 ${lateCount}</div>
        </div>
        <div class="pt-kpi" data-glass-interactive>
          <div class="pt-kpi-top">
            <span class="pt-kpi-label">準時率 %</span>
            <span class="pt-badge ${onTimeRate >= 80 ? "pt-badge-ok" : "pt-badge-warn"}">${ico("shield", "pt-ico-sm")}SLA</span>
          </div>
          <div class="pt-kpi-val${onTimeRate >= 80 ? " is-ok" : " is-warn"}">${onTimeRate}%</div>
          <div class="pt-kpi-hint pt-num">準時 ${onTimeCount} / 應交 ${totalDue}</div>
        </div>
      </div>

      <section class="pt-card">
        <div class="pt-card-head">
          <div>
            <h2>
              ${esc(headingText)}
              ${isTA ? `<span class="pt-badge pt-badge-optic">${ico("eye", "pt-ico-sm")}唯讀模式</span>` : ""}
              <span class="pt-badge pt-badge-gold">${ico("info", "pt-ico-sm")}示範數據</span>
            </h2>
            <p class="pt-card-desc">${esc(descText)}</p>
          </div>
          ${!isTA && hlLid ? `<button type="button" class="pt-btn pt-btn-ghost" data-action="pt-clear-hl">${ico("x")}清除定位高亮</button>` : ""}
        </div>

        <div class="pt-toolbar">
          <div class="pt-pill-row" role="group" aria-label="報告狀態篩選">${pills}</div>
          <div class="pt-filter-row">
            <div class="pt-filter-field">
              <label for="pt-rm-tutor">導師</label>
              <select id="pt-rm-tutor" class="pt-select pt-select-inline">
                <option value="all"${rmState.tutor === "all" ? " selected" : ""}>全部導師</option>
                ${tutorList.map((tu) => `<option value="${esc(tu.id)}"${rmState.tutor === tu.id ? " selected" : ""}>${esc(tu.name)}</option>`).join("")}
              </select>
            </div>
            <div class="pt-filter-field">
              <label for="pt-rm-subj">科目</label>
              <select id="pt-rm-subj" class="pt-select pt-select-inline">
                <option value="all"${rmState.subj === "all" ? " selected" : ""}>全部科目</option>
                <option value="數學"${rmState.subj === "數學" ? " selected" : ""}>數學</option>
                <option value="M1"${rmState.subj === "M1" ? " selected" : ""}>M1</option>
                <option value="M2"${rmState.subj === "M2" ? " selected" : ""}>M2</option>
              </select>
            </div>
            <div class="pt-filter-field">
              <label for="pt-rm-date">日期</label>
              <input id="pt-rm-date" type="date" class="pt-input pt-input-date pt-mono" value="${esc(rmState.date)}">
            </div>
            ${hasFilters ? `<button type="button" class="pt-btn" data-action="pt-rm-clear">${ico("refresh")}清除篩選</button>` : ""}
            <span class="pt-muted pt-num" style="font-size:var(--asa-text-xs);margin-left:auto">顯示 ${filtered.length} / ${totalDue} 堂</span>
          </div>
        </div>

        <div class="pt-table-wrap">
          <table class="pt-table">
            <thead>
              <tr>
                <th>日期 / 堂次</th>
                <th>學生</th>
                <th>導師</th>
                <th>科目 / MOI</th>
                <th>課題</th>
                <th>SLA 狀態與倒數</th>
                <th>詳解 (MS)</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map(({ lesson, report, sla, stu, tu }) => {
                const rowCls = [
                  sla.state === "overdue" ? "is-overdue" : "",
                  sla.state === "pending" ? "is-pending" : "",
                  hlLid === lesson.id ? "is-highlighted" : "",
                ].filter(Boolean).join(" ");
                const remindedHtml = (!isTA && lesson.lastRemindedAt)
                  ? `<div class="pt-reminded-tag">${ico("bell", "pt-ico-sm")}已催交 · ${esc(lesson.lastRemindedAt)}（第 ${Number(lesson.reminderCount || 1)} 次）</div>`
                  : "";
                const timeCls = sla.state === "overdue" ? "is-overdue" : (sla.state === "pending" ? "is-pending" : "");

                let actionBtns = "";
                if (report) {
                  actionBtns += `<button type="button" class="pt-btn" data-action="pt-view-report" data-rid="${esc(report.id)}">${ico("eye")}查看報告</button>`;
                } else if (sla.submitted) {
                  actionBtns += `<span class="pt-muted" style="font-size:var(--asa-text-xs)">歷史歸檔</span>`;
                }
                if (!isTA && !sla.submitted) {
                  actionBtns += `<button type="button" class="pt-btn" data-action="pt-remind-report" data-lid="${esc(lesson.id)}">${ico("bell")}催交提醒</button>`;
                  actionBtns += `<button type="button" class="pt-btn pt-btn-brand" data-action="open-report-form" data-lid="${esc(lesson.id)}">${ico("edit")}代填報告</button>`;
                }
                if (!actionBtns) {
                  actionBtns = `<span class="pt-muted" style="font-size:var(--asa-text-xs)">待提交（唯讀）</span>`;
                }

                return `<tr class="${rowCls}">
                  <td class="pt-nowrap">
                    <div class="pt-mono pt-nowrap">${esc(lesson.dateISO)}</div>
                    <div class="pt-sub pt-mono pt-nowrap">${esc(lesson.start || "")}–${esc(lesson.end || "")} · ${esc(lesson.id)}</div>
                  </td>
                  <td class="pt-nowrap">
                    <strong class="pt-nowrap">${esc((stu && stu.name) || lesson.sid)}</strong>
                    <div class="pt-sub pt-mono pt-nowrap">${esc((stu && stu.code) || lesson.sid)}</div>
                  </td>
                  <td class="pt-nowrap">${esc((tu && tu.name) || lesson.tid)}</td>
                  <td class="pt-nowrap"><span class="pt-badge ${subjBadgeCls(lesson.subj)}">${esc(lesson.subj)} · ${esc(lesson.moi)}</span></td>
                  <td style="min-width:150px">${esc(lesson.topic)}</td>
                  <td>
                    <div class="pt-sla-cell">
                      ${slaBadgeHtml(sla)}
                      <span class="pt-sla-time ${timeCls}">${esc(sla.detailText)}</span>
                      <span class="pt-sub pt-mono">期限 ${esc(sla.deadlineISO)}</span>
                      ${remindedHtml}
                    </div>
                  </td>
                  <td>
                    ${lesson.msAttached || (report && report.msIncluded)
                      ? `<span class="pt-badge pt-badge-ok">${ico("check", "pt-ico-sm")}已附詳解</span>`
                      : `<span class="pt-badge pt-badge-danger">${ico("warn", "pt-ico-sm")}未附詳解</span>`}
                  </td>
                  <td><div class="pt-row-actions">${actionBtns}</div></td>
                </tr>`;
              }).join("") : `<tr><td colspan="8"><div class="pt-empty">找不到符合目前篩選條件的報告紀錄。</div></td></tr>`}
            </tbody>
          </table>
        </div>
      </section>

      <section class="pt-card">
        <div class="pt-card-head">
          <div>
            <h3>導師準時率統計表</h3>
            <p class="pt-card-desc">依應交堂次即時統計準時、補交、逾期比例。</p>
          </div>
        </div>
        <div class="pt-table-wrap">
          <table class="pt-table pt-table-compact">
            <thead>
              <tr>
                <th>導師</th>
                <th>應交</th>
                <th>準時</th>
                <th>補交</th>
                <th>逾期</th>
                <th>準時率 %</th>
              </tr>
            </thead>
            <tbody>
              ${tutorStats.length ? tutorStats.map((row) => `<tr>
                <td class="pt-nowrap">
                  <strong class="pt-nowrap">${esc(row.tu.name)}</strong>
                  <div class="pt-sub pt-mono pt-nowrap">${esc(row.tu.tutorCode || row.tu.code || row.tu.id)}</div>
                </td>
                <td class="pt-mono">${row.due}</td>
                <td class="pt-mono">${row.ot}</td>
                <td class="pt-mono">${row.lt}</td>
                <td class="pt-mono">${row.od > 0 ? `<strong style="color:var(--asa-danger)">${row.od}</strong>` : "0"}</td>
                <td style="min-width:168px">
                  <div class="pt-bar-wrap">
                    <div class="pt-bar-track"><div class="pt-bar-fill ${row.barCls}" style="width:${row.rate}%"></div></div>
                    <span class="pt-bar-label">${row.rate}%</span>
                  </div>
                </td>
              </tr>`).join("") : `<tr><td colspan="6"><div class="pt-empty">暫無統計資料。</div></td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>`;
  }

  function handleRemindReport(lid) {
    const P = api();
    if (!P || isTAView()) {
      if (P) P.showToast("無權操作：唯讀視角不可發送催交提醒", "error");
      return;
    }
    const db = P.getDB();
    const lesson = (db.lessons || []).find((l) => l.id === lid);
    if (!lesson) return;
    const stu = P.userById(lesson.sid);
    const tu = P.userById(lesson.tid);
    const nowHM = P.localNowHM();
    const nextCount = Number(lesson.reminderCount || 0) + 1;
    lesson.lastRemindedAt = nowHM;
    lesson.lastRemindedDate = P.localTodayISO(0);
    lesson.reminderCount = nextCount;
    P.saveDB();

    const sla = getReportSLA(lesson, null);
    const reminderMsg = `【知星數理報告提醒】${(tu && tu.name) || lesson.tid}您好，${lesson.dateISO} ${lesson.start}（${(stu && stu.name) || lesson.sid} · ${lesson.subj} ${lesson.moi}）課後弱點報告與詳解（MS）目前「${sla.label}」（${sla.detailText}），請儘快於平台提交。`;
    P.showToast(`已催交 · ${nowHM}（第 ${nextCount} 次）`, "ok");
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        Promise.resolve(navigator.clipboard.writeText(reminderMsg)).then(
          () => P.showToast(`已催交 · ${nowHM}（第 ${nextCount} 次），並已複製提醒文案`, "ok"),
          () => {}
        );
      } catch (_) {}
    }
    P.render();
  }

  /* ------------------------------------------------------------------
   * 6. 12 小時弱點報告完整表單 openReportForm(lid)
   * ------------------------------------------------------------------ */
  function makeDefaultQuestion(idx) {
    return {
      label: "Q" + (idx + 1),
      topicZh: "",
      topicEn: "",
      correct: idx % 2 === 0,
    };
  }

  function normalizeDraftQuestions(list) {
    const src = Array.isArray(list) && list.length ? clone(list) : [
      makeDefaultQuestion(0),
      makeDefaultQuestion(1),
      makeDefaultQuestion(2),
      makeDefaultQuestion(3),
    ];
    return src.map((q, i) => ({
      label: "Q" + (i + 1),
      topicZh: String(q.topicZh || q.topic || ""),
      topicEn: String(q.topicEn || ""),
      correct: Boolean(q.correct),
    }));
  }

  function renderDraftTopicsHtml(draft) {
    const canDel = draft.topics.length > 1;
    return draft.topics.map((tp, idx) => `
      <div class="pt-topic-edit-row" data-topic-idx="${idx}">
        <input class="pt-input" data-rf-topic-zh="${idx}" value="${esc(tp.zh)}" placeholder="中文課題（例：判別式）" aria-label="課題 ${idx + 1} 中文名稱">
        <input class="pt-input" data-rf-topic-en="${idx}" value="${esc(tp.en)}" placeholder="English Topic (e.g. Discriminant)" aria-label="課題 ${idx + 1} 英文名稱">
        <div class="pt-score-group" role="group" aria-label="課題 ${idx + 1} 掌握度 1 至 5 分">
          ${[1, 2, 3, 4, 5].map((sc) => {
            const cls = sc <= 2 ? "is-low" : (sc === 3 ? "is-mid" : "is-high");
            const active = Number(tp.score) === sc;
            return `<button type="button" class="pt-score-btn ${cls}${active ? " is-active" : ""}" data-action="pt-rf-set-score" data-idx="${idx}" data-score="${sc}" aria-pressed="${active}">${sc}</button>`;
          }).join("")}
        </div>
        <button type="button" class="pt-btn pt-btn-icon pt-btn-danger" data-action="pt-rf-del-topic" data-idx="${idx}" aria-label="刪除課題 ${idx + 1}"${canDel ? "" : " disabled"}>${ico("trash")}</button>
      </div>
    `).join("");
  }

  function renderDraftQuestionsHtml(draft, bucket) {
    const list = draft[bucket].questions;
    const canDel = list.length > 1;
    return list.map((q, idx) => `
      <div class="pt-q-edit-row" data-q-bucket="${bucket}" data-q-idx="${idx}">
        <span class="pt-q-label">Q${idx + 1}</span>
        <input class="pt-input" data-rf-q-zh="${bucket}:${idx}" value="${esc(q.topicZh)}" placeholder="中文課題名稱" aria-label="${bucket === "inClass" ? "課堂" : "課後"} Q${idx + 1} 中文課題">
        <input class="pt-input" data-rf-q-en="${bucket}:${idx}" value="${esc(q.topicEn)}" placeholder="English Topic" aria-label="${bucket === "inClass" ? "課堂" : "課後"} Q${idx + 1} 英文課題">
        <div class="pt-toggle-pair" role="group" aria-label="${bucket === "inClass" ? "課堂" : "課後"} Q${idx + 1} 作答結果">
          <button type="button" class="pt-toggle-btn is-correct${q.correct ? " is-active" : ""}" data-action="pt-rf-set-correct" data-bucket="${bucket}" data-idx="${idx}" data-val="true" aria-pressed="${q.correct}">${ico("check", "pt-ico-sm")}答對</button>
          <button type="button" class="pt-toggle-btn is-wrong${!q.correct ? " is-active" : ""}" data-action="pt-rf-set-correct" data-bucket="${bucket}" data-idx="${idx}" data-val="false" aria-pressed="${!q.correct}">${ico("x", "pt-ico-sm")}答錯</button>
        </div>
        <button type="button" class="pt-btn pt-btn-icon pt-btn-danger" data-action="pt-rf-del-q" data-bucket="${bucket}" data-idx="${idx}" aria-label="刪除 Q${idx + 1}"${canDel ? "" : " disabled"}>${ico("trash")}</button>
      </div>
    `).join("");
  }

  function refreshDraftSection(bucketOrAll) {
    if (!activeReportDraft) return;
    if (bucketOrAll === "topics" || bucketOrAll === "all") {
      const box = document.getElementById("pt-rf-topics-list");
      if (box) box.innerHTML = renderDraftTopicsHtml(activeReportDraft);
    }
    ["inClass", "afterClass"].forEach((bucket) => {
      if (bucketOrAll !== bucket && bucketOrAll !== "all") return;
      const listEl = document.getElementById(bucket === "inClass" ? "pt-rf-inclass-list" : "pt-rf-afterclass-list");
      if (listEl) listEl.innerHTML = renderDraftQuestionsHtml(activeReportDraft, bucket);
      const qs = activeReportDraft[bucket].questions;
      const okCount = qs.filter((q) => q.correct).length;
      const meta = accMeta(okCount, qs.length);
      const statEl = document.getElementById(bucket === "inClass" ? "pt-rf-inclass-stat" : "pt-rf-afterclass-stat");
      if (statEl) {
        statEl.textContent = bucket === "afterClass"
          ? `題數 ${qs.length} / ${MAX_AFTER_CLASS_QS} · 答對 ${meta.text}`
          : `答對 ${meta.text}`;
      }
      if (bucket === "afterClass") {
        const addBtn = document.getElementById("pt-rf-add-after-q");
        if (addBtn) {
          const capped = qs.length >= MAX_AFTER_CLASS_QS;
          addBtn.disabled = capped;
          addBtn.innerHTML = capped
            ? `${ico("warn")}已達 ${MAX_AFTER_CLASS_QS} 題硬上限`
            : `${ico("plus")}新增課後題目（${qs.length}/${MAX_AFTER_CLASS_QS}）`;
        }
      }
    });
  }

  function showReportFormError(msg, highlightMs) {
    const errEl = document.getElementById("pt-rf-err");
    if (errEl) {
      errEl.hidden = false;
      if (highlightMs) {
        errEl.classList.add("has-action");
        errEl.innerHTML = `<div class="pt-alert-content">${ico("warn")}<span>${esc(msg)}</span></div><button type="button" class="pt-btn pt-alert-jump" data-action="pt-rf-jump-ms">${ico("arrowDown", "pt-ico-sm")}定位至 MS 確認框</button>`;
      } else {
        errEl.classList.remove("has-action");
        errEl.innerHTML = `<div class="pt-alert-content">${ico("warn")}<span>${esc(msg)}</span></div>`;
      }
      try { errEl.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (_) {}
    }
    const msGate = document.getElementById("pt-rf-ms-gate");
    if (msGate) {
      msGate.classList.toggle("is-error", Boolean(highlightMs));
      if (!highlightMs) msGate.classList.remove("is-pulse");
    }
  }

  function openReportForm(lid) {
    const P = api();
    if (!P) return;
    if (isTAView()) {
      P.showToast("無權操作：TA 唯讀視角不可填寫或修改報告", "error");
      return;
    }
    ensureTeachingSeed();
    const db = P.getDB();
    const lesson = (db.lessons || []).find((l) => l.id === lid);
    if (!lesson) {
      P.showToast("找不到指定課堂紀錄", "error");
      return;
    }
    const existing = (db.reports || []).find((r) => r.lid === lid) || null;
    const stu = P.userById(lesson.sid);
    const tu = P.userById(lesson.tid);
    const sla = getReportSLA(lesson, existing);

    const isAsciiTopic = /^[\x20-\x7E]+$/.test(String(lesson.topic || ""));
    const defaultTopics = existing && Array.isArray(existing.topics) && existing.topics.length
      ? clone(existing.topics).map((t) => ({ zh: String(t.zh || ""), en: String(t.en || ""), score: Math.min(5, Math.max(1, Number(t.score) || 3)) }))
      : [{
          zh: lesson.topic === "Chain Rule & Exponential Derivatives" ? "鏈式法則與指數導數" : String(lesson.topic || ""),
          en: isAsciiTopic ? String(lesson.topic || "") : String(lesson.topic || ""),
          score: 3,
        }];

    const inQs = normalizeDraftQuestions(existing && existing.inClassPractice && existing.inClassPractice.questions);
    const afterQs = normalizeDraftQuestions(existing && existing.afterClassPractice && existing.afterClassPractice.questions);
    if (!existing) {
      inQs[0].topicZh = defaultTopics[0].zh;
      inQs[0].topicEn = defaultTopics[0].en;
      afterQs[0].topicZh = defaultTopics[0].zh;
      afterQs[0].topicEn = defaultTopics[0].en;
    }

    activeReportDraft = {
      lid: lesson.id,
      summary: existing && existing.summary
        ? existing.summary
        : "",
      topics: defaultTopics,
      inClass: {
        material: (existing && existing.inClassPractice && existing.inClassPractice.material)
          || `${(stu && stu.grade) || "S4"} ${lesson.subj} 課堂講義（${lesson.moi}）`,
        questions: inQs,
      },
      afterClass: {
        material: (existing && existing.afterClassPractice && existing.afterClassPractice.material)
          || `HKDSE ${lesson.subj} 課後精練卷（${lesson.moi}）`,
        questions: afterQs.slice(0, MAX_AFTER_CLASS_QS),
      },
      practiceQs: Math.min(MAX_AFTER_CLASS_QS, Math.max(1, Number((existing && existing.practiceQs) || 6))),
    };

    const inMeta = accMeta(inQs.filter((q) => q.correct).length, inQs.length);
    const afterMeta = accMeta(activeReportDraft.afterClass.questions.filter((q) => q.correct).length, activeReportDraft.afterClass.questions.length);

    P.openModal({
      title: (existing ? "編輯弱點報告 · " : "提交課後 12h 弱點報告 · ") + lesson.id,
      subtitle: `${(stu && stu.name) || lesson.sid}（${(stu && stu.code) || lesson.sid}）· ${lesson.subj} ${lesson.moi} · 導師 ${(tu && tu.name) || lesson.tid}`,
      onClose() { activeReportDraft = null; },
      bodyHtml: `<div class="pt-modal-wide">
        <form id="pt-report-form" class="pt-form" data-lid="${esc(lesson.id)}" novalidate>
          <div class="pt-form-meta">
            <div class="pt-stack">
              <span class="pt-code-chip">${esc(lesson.id)}</span>
              <span class="pt-badge ${subjBadgeCls(lesson.subj)}">${esc(lesson.subj)} · ${esc(lesson.moi)}</span>
              <span class="pt-mono" style="font-size:var(--asa-text-xs);color:var(--asa-ink-2)">${esc(lesson.dateISO)} ${esc(lesson.start || "")}–${esc(lesson.end || "")}</span>
            </div>
            <div class="pt-stack">
              ${slaBadgeHtml(sla)}
              <span class="pt-sub pt-mono" style="margin:0">${esc(sla.detailText)}</span>
            </div>
          </div>

          <div id="pt-rf-err" class="pt-notice pt-notice-danger" role="alert" hidden></div>

          <div class="pt-field">
            <label for="pt-rf-summary">整體評語（必填，將呈現予學生與家長）</label>
            <textarea id="pt-rf-summary" class="pt-textarea" rows="3" placeholder="例：本堂已掌握核心公式，計算負號與邊界條件仍需多加檢查，課後請完成精練卷。" required>${esc(activeReportDraft.summary)}</textarea>
          </div>

          <div class="pt-section-box">
            <div class="pt-section-head">
              <h4>${ico("list")}雙語課題與掌握度評分（1–5 分）</h4>
              <button type="button" class="pt-btn" data-action="pt-rf-add-topic">${ico("plus")}新增課題</button>
            </div>
            <div class="pt-sub" style="margin:0">評分基準：1 急需重建 · 2 基礎未穩 · 3 尚可鞏固 · 4 掌握良好 · 5 熟練精通</div>
            <div id="pt-rf-topics-list" class="pt-topic-list">${renderDraftTopicsHtml(activeReportDraft)}</div>
          </div>

          <div class="pt-section-box">
            <div class="pt-section-head">
              <h4>${ico("book")}課堂練習（In-Class Practice）</h4>
              <span id="pt-rf-inclass-stat" class="pt-badge pt-badge-optic pt-num">答對 ${esc(inMeta.text)}</span>
            </div>
            <div class="pt-field">
              <label for="pt-rf-inclass-mat">課堂教材名稱（必填）</label>
              <input id="pt-rf-inclass-mat" class="pt-input" value="${esc(activeReportDraft.inClass.material)}" placeholder="例：S4 核心數學講義 Ch.3 課堂練習（CMI）" required>
            </div>
            <div id="pt-rf-inclass-list" class="pt-q-list">${renderDraftQuestionsHtml(activeReportDraft, "inClass")}</div>
            <div>
              <button type="button" class="pt-btn" data-action="pt-rf-add-q" data-bucket="inClass">${ico("plus")}新增課堂題目</button>
            </div>
          </div>

          <div class="pt-section-box">
            <div class="pt-section-head">
              <h4>${ico("file")}課後精練練習（After-Class Practice · ≤${MAX_AFTER_CLASS_QS} 題硬鎖）</h4>
              <span id="pt-rf-afterclass-stat" class="pt-badge pt-badge-gold pt-num">題數 ${activeReportDraft.afterClass.questions.length} / ${MAX_AFTER_CLASS_QS} · 答對 ${esc(afterMeta.text)}</span>
            </div>
            <div class="pt-field">
              <label for="pt-rf-afterclass-mat">課後教材名稱（必填）</label>
              <input id="pt-rf-afterclass-mat" class="pt-input" value="${esc(activeReportDraft.afterClass.material)}" placeholder="例：HKDSE 專項精練卷（含 MS）" required>
            </div>
            <div id="pt-rf-afterclass-list" class="pt-q-list">${renderDraftQuestionsHtml(activeReportDraft, "afterClass")}</div>
            <div class="pt-qs-cap-row">
              <button type="button" id="pt-rf-add-after-q" class="pt-btn" data-action="pt-rf-add-q" data-bucket="afterClass"${activeReportDraft.afterClass.questions.length >= MAX_AFTER_CLASS_QS ? " disabled" : ""}>${ico("plus")}新增課後題目（${activeReportDraft.afterClass.questions.length}/${MAX_AFTER_CLASS_QS}）</button>
              <div class="pt-filter-field">
                <label for="pt-rf-practice-qs">建議課後總題數（上限 ${MAX_AFTER_CLASS_QS}）</label>
                <input id="pt-rf-practice-qs" type="number" min="1" max="${MAX_AFTER_CLASS_QS}" class="pt-input pt-mono pt-qs-cap-input" value="${activeReportDraft.practiceQs}">
              </div>
            </div>
          </div>

          <label id="pt-rf-ms-gate" class="pt-ms-gate" for="pt-rf-ms">
            <input id="pt-rf-ms" type="checkbox" class="pt-check-input">
            <span class="pt-ms-gate-text">
              <strong>必交詳解（MS）強制確認：我已核對並確認已附上本堂參考答案與詳解（MS）</strong>
              <span class="pt-sub">硬規：預設未勾選。未確認詳解（MS）前嚴禁提交，亦不會寫入資料庫或解鎖結算。</span>
            </span>
          </label>

          <div class="pt-modal-foot">
            <button type="button" class="pt-btn" data-action="close-modal">取消</button>
            <button type="submit" class="pt-btn pt-btn-brand">${ico("shield")}確認提交並解鎖入帳</button>
          </div>
        </form>
      </div>`,
    });
  }

  function handleReportFormSubmit(form) {
    const P = api();
    if (!P || !activeReportDraft) return;
    if (isTAView()) {
      P.showToast("無權操作：TA 唯讀視角不可提交報告", "error");
      return;
    }

    const lid = form.getAttribute("data-lid");
    const db = P.getDB();
    const lesson = (db.lessons || []).find((l) => l.id === lid);
    if (!lesson) return;

    const msChk = form.querySelector("#pt-rf-ms");
    if (!msChk || !msChk.checked) {
      showReportFormError("硬規攔截：提交前必須勾選並確認已附參考詳解（MS），目前未關閉視窗亦未寫入資料。", true);
      P.showToast("硬規：必須勾選並確認已附參考詳解（MS）", "error");
      return;
    }

    const summary = String(form.querySelector("#pt-rf-summary")?.value || "").trim();
    if (!summary) {
      showReportFormError("請填寫整體評語後再提交。", false);
      form.querySelector("#pt-rf-summary")?.focus();
      return;
    }

    const inMat = String(form.querySelector("#pt-rf-inclass-mat")?.value || "").trim();
    const afterMat = String(form.querySelector("#pt-rf-afterclass-mat")?.value || "").trim();
    if (!inMat || !afterMat) {
      showReportFormError("請填寫課堂練習與課後練習教材名稱。", false);
      return;
    }

    const topics = activeReportDraft.topics
      .map((tp) => ({
        zh: String(tp.zh || "").trim(),
        en: String(tp.en || "").trim(),
        score: Math.min(5, Math.max(1, Number(tp.score) || 3)),
      }))
      .filter((tp) => tp.zh || tp.en);

    if (!topics.length) {
      showReportFormError("請至少保留並填寫 1 個課題。", false);
      return;
    }
    const normalizedTopics = topics.map((tp) => ({
      zh: tp.zh || tp.en,
      en: tp.en || tp.zh,
      score: tp.score,
    }));

    const afterQs = activeReportDraft.afterClass.questions;
    if (afterQs.length > MAX_AFTER_CLASS_QS) {
      showReportFormError(`硬規攔截：課後精練題目上限為 ${MAX_AFTER_CLASS_QS} 題。`, false);
      return;
    }
    const rawRecQs = Number(form.querySelector("#pt-rf-practice-qs")?.value || afterQs.length || 6);
    if (!Number.isFinite(rawRecQs) || rawRecQs < 1 || rawRecQs > MAX_AFTER_CLASS_QS) {
      showReportFormError(`建議課後總題數必須介於 1 至 ${MAX_AFTER_CLASS_QS} 題之間。`, false);
      return;
    }

    const cleanQuestions = (qs) => qs.map((q, i) => ({
      label: "Q" + (i + 1),
      topicZh: String(q.topicZh || "").trim() || ("練習題 " + (i + 1)),
      topicEn: String(q.topicEn || "").trim() || ("Practice Item " + (i + 1)),
      correct: Boolean(q.correct),
    }));

    const submittedAt = P.localTodayISO(0) + " " + P.localNowHM();
    const existingIdx = (db.reports || []).findIndex((r) => r.lid === lid);
    const existing = existingIdx >= 0 ? db.reports[existingIdx] : null;
    let reportId = existing ? existing.id : ("R-" + String(Date.now()).slice(-4));
    if (!existing) {
      const usedIds = new Set((db.reports || []).map((r) => r.id));
      while (usedIds.has(reportId)) {
        reportId = "R-" + String(Math.floor(1000 + Math.random() * 8999));
      }
    }

    const tempSla = getReportSLA(lesson, { submittedAt });
    const reportObj = {
      id: reportId,
      lid: lesson.id,
      sid: lesson.sid,
      tid: lesson.tid,
      submittedAt,
      summary,
      topics: normalizedTopics,
      inClassPractice: {
        material: inMat,
        questions: cleanQuestions(activeReportDraft.inClass.questions),
      },
      afterClassPractice: {
        material: afterMat,
        questions: cleanQuestions(afterQs),
      },
      materials: [
        { name: inMat, type: "in_class", status: "已派發", dateISO: lesson.dateISO },
        { name: afterMat, type: "after_class", status: "已佈置（待覆核）", dateISO: lesson.dateISO },
      ],
      practiceQs: Math.min(MAX_AFTER_CLASS_QS, Math.max(1, Math.round(rawRecQs))),
      msIncluded: true,
      paperSentAt: existing ? (existing.paperSentAt || "") : "",
      onTime: Boolean(tempSla.onTime),
    };

    if (existingIdx >= 0) {
      db.reports[existingIdx] = reportObj;
    } else {
      db.reports.unshift(reportObj);
    }

    if (lesson.status !== "settled") {
      lesson.status = "reported";
    }
    lesson.overdue = false;
    lesson.msAttached = true;

    activeReportDraft = null;
    P.saveDB();
    P.closeModal(true);
    P.showToast(`報告 ${reportObj.id} 與詳解（MS）已提交，該堂課已解鎖入帳！`, "ok");
    P.render();
  }

  /* ------------------------------------------------------------------
   * 7. 雙語報告詳情預覽 viewReportDetail(rid)
   * ------------------------------------------------------------------ */
  function renderMasteryListHtml(topics) {
    const list = Array.isArray(topics) ? topics : [];
    if (!list.length) return `<div class="pt-empty"><img class="pt-empty-art" src="../shared/assets/platform-empty-state.png" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.style.display='none'">暫無課題評分。</div>`;
    return `<div class="pt-mastery-list">
      ${list.map((tp) => {
        const m = masteryMeta(tp.score);
        return `<div class="pt-mastery-item">
          <div class="pt-mastery-names">
            <span class="pt-mastery-zh">${esc(tp.zh || "—")}</span>
            <span class="pt-mastery-en">${esc(tp.en || "")}</span>
          </div>
          <div class="pt-bar-wrap">
            <div class="pt-bar-track is-lg"><div class="pt-bar-fill ${m.cls}" style="width:${m.pct}%"></div></div>
            <span class="pt-bar-label">${m.score}/5</span>
          </div>
          <span class="pt-badge ${m.badge}">${esc(m.label)}</span>
        </div>`;
      }).join("")}
    </div>`;
  }

  function renderPracticeCardHtml(title, practice) {
    const qs = (practice && Array.isArray(practice.questions)) ? practice.questions : [];
    const okCount = qs.filter((q) => Boolean(q.correct)).length;
    const meta = accMeta(okCount, qs.length);
    return `<div class="pt-practice-card">
      <div class="pt-section-head">
        <h4>${esc(title)}</h4>
        <span class="pt-badge ${meta.cls === "is-ok" ? "pt-badge-ok" : (meta.cls === "is-warn" ? "pt-badge-warn" : "pt-badge-danger")} pt-num">${esc(meta.text)}</span>
      </div>
      <div class="pt-sub" style="margin:0"><strong>教材：</strong>${esc((practice && practice.material) || "暫未登記")}</div>
      <div class="pt-bar-track"><div class="pt-bar-fill ${meta.cls}" style="width:${meta.pct}%"></div></div>
      ${qs.length ? `<div class="pt-q-list">
        ${qs.map((q, i) => `
          <div class="pt-practice-q-row">
            <div class="pt-practice-q-main">
              <span class="pt-code-chip">${esc(q.label || ("Q" + (i + 1)))}</span>
              <div style="min-width:0">
                <div style="font-size:var(--asa-text-xs);font-weight:var(--asa-weight-semibold);color:var(--asa-ink)">${esc(q.topicZh || q.topic || "—")}</div>
                ${q.topicEn ? `<div class="pt-sub" style="margin:0">${esc(q.topicEn)}</div>` : ""}
              </div>
            </div>
            ${q.correct
              ? `<span class="pt-badge pt-badge-ok">${ico("check", "pt-ico-sm")}答對</span>`
              : `<span class="pt-badge pt-badge-danger">${ico("x", "pt-ico-sm")}答錯</span>`}
          </div>
        `).join("")}
      </div>` : `<div class="pt-empty" style="padding:16px">暫無逐題明細。</div>`}
    </div>`;
  }

  function viewReportDetail(rid) {
    const P = api();
    if (!P) return;
    ensureTeachingSeed();
    const db = P.getDB();
    const report = (db.reports || []).find((r) => r.id === rid || r.lid === rid);
    if (!report) {
      P.showToast("找不到指定報告詳情", "warn");
      return;
    }
    const lesson = (db.lessons || []).find((l) => l.id === report.lid) || null;
    const stu = P.userById(report.sid);
    const tu = P.userById(report.tid);
    const sla = lesson ? getReportSLA(lesson, report) : null;
    const isTA = isTAView();
    const isAdmin = P.getActiveView() === "admin";
    const totals = computePracticeTotals(report);

    P.openModal({
      title: `雙語弱點報告詳情 · ${report.id}${isTA ? "（唯讀）" : ""}`,
      subtitle: `${(stu && stu.name) || report.sid}（${(stu && stu.code) || report.sid}）· ${(lesson && lesson.subj) || "—"} ${(lesson && lesson.moi) || ""} · 提交於 ${report.submittedAt || "—"}`,
      bodyHtml: `<div class="pt-modal-wide pt-root">
        <div class="pt-form-meta">
          <div class="pt-stack">
            <span class="pt-code-chip">${esc(report.id)}</span>
            ${lesson ? `<span class="pt-code-chip">${esc(lesson.id)}</span>` : ""}
            ${lesson ? `<span class="pt-badge ${subjBadgeCls(lesson.subj)}">${esc(lesson.subj)} · ${esc(lesson.moi)}</span>` : ""}
            <span class="pt-badge pt-badge-ok">${ico("shield", "pt-ico-sm")}已附詳解 (MS)</span>
            ${sla ? slaBadgeHtml(sla) : ""}
          </div>
          <div class="pt-stack">
            <span class="pt-badge pt-badge-gold pt-num">總答對率 ${esc(totals.overall.text)}</span>
            <span class="pt-badge pt-num">建議課後 ${Math.min(MAX_AFTER_CLASS_QS, Number(report.practiceQs || 0))} 題</span>
          </div>
        </div>

        <div class="pt-sub" style="margin:0;font-size:var(--asa-text-sm);color:var(--asa-ink-2)">
          <strong>導師：</strong>${esc((tu && tu.name) || report.tid)} · <strong>課題：</strong>${esc((lesson && lesson.topic) || "—")} · <strong>日期：</strong><span class="pt-mono">${esc((lesson && lesson.dateISO) || "—")}</span>
        </div>

        <div class="pt-report-summary">${esc(report.summary || "—")}</div>

        <div>
          <h4 style="margin:0 0 8px;font-family:var(--asa-font-display);font-size:var(--asa-text-dense);color:var(--asa-brand)">中英雙語課題掌握度（1–5 分）</h4>
          ${renderMasteryListHtml(report.topics)}
        </div>

        <div class="pt-detail-grid">
          ${renderPracticeCardHtml("課堂練習明細（In-Class）", report.inClassPractice)}
          ${renderPracticeCardHtml("課後精練明細（After-Class）", report.afterClassPractice)}
        </div>

        <div class="pt-modal-foot">
          ${!isTA ? `<button type="button" class="pt-btn" data-action="pt-parent-preview" data-rid="${esc(report.id)}">${ico("share")}家長只讀分享短鏈預覽</button>` : ""}
          ${isAdmin && stu ? `<button type="button" class="pt-btn pt-btn-brand" data-action="open-student-profile" data-sid="${esc(stu.id)}">${ico("user")}開啟學生檔案</button>` : ""}
          <button type="button" class="pt-btn" data-action="close-modal">關閉</button>
        </div>
      </div>`,
    });
  }

  /* ------------------------------------------------------------------
   * 8. 家長只讀分享短鏈脫敏預覽（零金額、零後台按鈕）
   * ------------------------------------------------------------------ */
  function openParentPreview(rid, returnSid) {
    const P = api();
    if (!P) return;
    ensureTeachingSeed();
    const db = P.getDB();
    const report = (db.reports || []).find((r) => r.id === rid);
    if (!report) {
      P.showToast("找不到指定報告", "warn");
      return;
    }
    const lesson = (db.lessons || []).find((l) => l.id === report.lid) || null;
    const stu = P.userById(report.sid);
    const tu = P.userById(report.tid);
    const totals = computePracticeTotals(report);
    const shareUrl = `https://asa-preview.local/p/${encodeURIComponent(report.id)}?ro=1`;
    parentPreviewReturnSid = returnSid || "";

    const renderChips = (practice) => {
      const qs = (practice && Array.isArray(practice.questions)) ? practice.questions : [];
      if (!qs.length) return `<span class="pt-muted" style="font-size:var(--asa-text-xs)">暫無紀錄</span>`;
      return `<div class="pt-q-chips">
        ${qs.map((q, i) => `
          <span class="pt-q-chip ${q.correct ? "is-correct" : "is-wrong"}">
            ${ico(q.correct ? "check" : "x", "pt-ico-sm")}${esc(q.label || ("Q" + (i + 1)))}
          </span>
        `).join("")}
      </div>`;
    };

    P.openModal({
      title: "家長只讀分享短鏈預覽",
      subtitle: "脫敏唯讀視角 · 不含任何金額或內部操作按鈕",
      onClose() { parentPreviewReturnSid = ""; },
      bodyHtml: `<div class="pt-modal-wide pt-root">
        <div class="pt-notice pt-notice-warn">
          ${ico("info")}
          <span><strong>單機原型預覽：</strong>此處僅模擬家長端唯讀效果，正式版將簽發有時效之加密短鏈，逾期自動失效。</span>
        </div>

        <div class="pt-share-bar">
          <input id="pt-parent-share-url" class="pt-input" type="text" value="${esc(shareUrl)}" readonly aria-label="家長只讀分享短鏈">
          <button type="button" class="pt-btn pt-btn-brand" data-action="pt-copy-share-url" data-url="${esc(shareUrl)}">${ico("copy")}複製短鏈</button>
        </div>

        <div class="pt-parent-hero">
          <div>
            <h4>知星數理 AstraSight Academy · 家長課後弱點摘要</h4>
            <p>${esc((stu && stu.name) || report.sid)}（${esc((stu && stu.grade) || "—")} · ${esc((stu && stu.code) || report.sid)}） · ${esc((lesson && lesson.subj) || "—")} ${esc((lesson && lesson.moi) || "")}</p>
          </div>
          <span class="pt-badge pt-badge-gold">${ico("shield", "pt-ico-sm")}唯讀預覽 · ${esc(report.id)}</span>
        </div>

        <div class="pt-form-meta">
          <div class="pt-stack">
            <span class="pt-badge">${ico("calendar", "pt-ico-sm")}${esc((lesson && lesson.dateISO) || "—")}</span>
            <span class="pt-badge">${ico("user", "pt-ico-sm")}導師：${esc((tu && tu.name) || report.tid)}</span>
            <span class="pt-badge pt-badge-ok">${ico("check", "pt-ico-sm")}已附參考詳解（MS）</span>
          </div>
          <span class="pt-badge pt-badge-info pt-num">本次練習答對率 ${esc(totals.overall.text)}</span>
        </div>

        <div class="pt-report-summary">${esc(report.summary || "—")}</div>

        <div>
          <h4 style="margin:0 0 8px;font-family:var(--asa-font-display);font-size:var(--asa-text-dense);color:var(--asa-brand)">課題掌握度（中英雙語對照 / 1–5 分）</h4>
          ${renderMasteryListHtml(report.topics)}
        </div>

        <div class="pt-detail-grid">
          <div class="pt-practice-card">
            <div class="pt-section-head">
              <h4>課堂練習表現</h4>
              <span class="pt-badge pt-num">${esc(totals.inClass.text)}</span>
            </div>
            <div class="pt-sub" style="margin:0">${esc((report.inClassPractice && report.inClassPractice.material) || "—")}</div>
            ${renderChips(report.inClassPractice)}
          </div>
          <div class="pt-practice-card">
            <div class="pt-section-head">
              <h4>課後精練表現</h4>
              <span class="pt-badge pt-num">${esc(totals.afterClass.text)}</span>
            </div>
            <div class="pt-sub" style="margin:0">${esc((report.afterClassPractice && report.afterClassPractice.material) || "—")}</div>
            ${renderChips(report.afterClassPractice)}
          </div>
        </div>

        <div class="pt-sub" style="margin:0;text-align:center">建議課後跟進精練量：上限 ${Math.min(MAX_AFTER_CLASS_QS, Number(report.practiceQs || 0))} 題 · AstraSight Academy</div>

        <div class="pt-modal-foot">
          ${parentPreviewReturnSid ? `<button type="button" class="pt-btn" data-action="pt-return-profile" data-sid="${esc(parentPreviewReturnSid)}">${ico("arrowLeft")}返回學生檔案</button>` : ""}
          <button type="button" class="pt-btn pt-btn-brand" data-action="close-modal">關閉預覽</button>
        </div>
      </div>`,
    });
  }

  /* ------------------------------------------------------------------
   * 9. 學生 4 頁籤個人檔案（彈窗 & 嵌入共用引擎）
   * ------------------------------------------------------------------ */
  function buildStudentProfileInnerHtml(sid, stateObj, mode) {
    const P = api();
    if (!P) return "";
    ensureTeachingSeed();
    const stu = P.userById(sid);
    if (!stu) {
      return `<div class="pt-empty">找不到指定學生檔案（${esc(sid)}）。</div>`;
    }
    const db = P.getDB();
    const stats = computeStudentStats(sid);
    const activeTab = stateObj.tab || "lessons";
    const qFilter = stateObj.qFilter || "all";
    const canWriteReport = !isTAView() && !isStudentView() && (P.getActiveView() === "admin" || P.getActiveView() === "teacher");

    const tabs = [
      ["lessons", "課程", stats.lessons.length],
      ["reports", "弱點報告", stats.reports.length],
      ["materials", "教材", stats.materials.length],
      ["questions", "逐題對錯", stats.allQuestions.length],
    ];

    let tabBody = "";
    if (activeTab === "lessons") {
      const doneCnt = stats.lessons.filter((l) => l.status !== "scheduled").length;
      const upcomingCnt = stats.lessons.length - doneCnt;
      tabBody = `<div class="pt-root">
        <div class="pt-stack">
          <span class="pt-badge pt-badge-ok pt-num">已上 / 已完成 ${doneCnt} 堂</span>
          <span class="pt-badge pt-badge-info pt-num">待上課 ${upcomingCnt} 堂</span>
        </div>
        <div class="pt-table-wrap">
          <table class="pt-table">
            <thead>
              <tr>
                <th>日期時間</th>
                <th>導師</th>
                <th>科目 / MOI</th>
                <th>形式</th>
                <th>課題</th>
                <th>狀態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${stats.lessons.length ? stats.lessons.map((l) => {
                const tu = P.userById(l.tid);
                const rep = (db.reports || []).find((r) => r.lid === l.id);
                const sla = getReportSLA(l, rep);
                let ops = "";
                if (rep) {
                  ops += `<button type="button" class="pt-btn" data-action="pt-view-report" data-rid="${esc(rep.id)}">${ico("eye")}查看報告</button>`;
                } else if (canWriteReport && (l.status === "completed" || l.overdue || l.status === "scheduled")) {
                  ops += `<button type="button" class="pt-btn pt-btn-brand" data-action="open-report-form" data-lid="${esc(l.id)}">${ico("edit")}${P.getActiveView() === "admin" ? "代填報告" : "提交報告"}</button>`;
                } else {
                  ops += `<span class="pt-muted" style="font-size:var(--asa-text-xs)">${l.status === "scheduled" ? "待上課" : "待提交"}</span>`;
                }
                return `<tr>
                  <td>
                    <div class="pt-mono">${esc(l.dateISO)}</div>
                    <div class="pt-sub pt-mono">${esc(l.start || "")}–${esc(l.end || "")}</div>
                  </td>
                  <td>${esc((tu && tu.name) || l.tid)}</td>
                  <td><span class="pt-badge ${subjBadgeCls(l.subj)}">${esc(l.subj)} · ${esc(l.moi)}</span></td>
                  <td>${esc(l.mode || "—")}</td>
                  <td>${esc(l.topic)}</td>
                  <td>${slaBadgeHtml(sla)}</td>
                  <td><div class="pt-row-actions">${ops}</div></td>
                </tr>`;
              }).join("") : `<tr><td colspan="7"><div class="pt-empty">目前暫無課程紀錄。</div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
    } else if (activeTab === "reports") {
      tabBody = stats.reports.length ? stats.reports.map((r) => {
        const lesson = (db.lessons || []).find((l) => l.id === r.lid);
        const tu = P.userById(r.tid);
        const sla = lesson ? getReportSLA(lesson, r) : null;
        const totals = computePracticeTotals(r);
        return `<article class="pt-report-card">
          <div class="pt-report-card-head">
            <div class="pt-stack">
              <span class="pt-code-chip">${esc(r.id)}</span>
              ${lesson ? `<span class="pt-badge ${subjBadgeCls(lesson.subj)}">${esc(lesson.subj)} · ${esc(lesson.moi)}</span>` : ""}
              ${sla ? slaBadgeHtml(sla) : ""}
              <span class="pt-badge pt-badge-ok">${ico("check", "pt-ico-sm")}已附 MS</span>
              <span class="pt-badge pt-num">答對 ${esc(totals.overall.text)}</span>
            </div>
            <div class="pt-sub pt-mono" style="margin:0">${esc(r.submittedAt || "—")} · ${esc((tu && tu.name) || r.tid)}</div>
          </div>
          <p class="pt-report-summary">${esc(r.summary || "—")}</p>
          ${renderMasteryListHtml(r.topics)}
          <div class="pt-row-actions" style="justify-content:space-between">
            <span class="pt-sub pt-num" style="margin:0">建議課後精練：≤${Math.min(MAX_AFTER_CLASS_QS, Number(r.practiceQs || 0))} 題</span>
            <div class="pt-row-actions">
              <button type="button" class="pt-btn" data-action="pt-view-report" data-rid="${esc(r.id)}">${ico("eye")}查看詳情</button>
              <button type="button" class="pt-btn pt-btn-brand" data-action="pt-parent-preview" data-rid="${esc(r.id)}" data-return-sid="${mode === "modal" ? esc(sid) : ""}">${ico("share")}家長只讀分享短鏈預覽</button>
            </div>
          </div>
        </article>`;
      }).join("") : `<div class="pt-empty"><img class="pt-empty-art" src="../shared/assets/platform-empty-state.png" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.style.display='none'">暫無弱點報告紀錄。</div>`;
    } else if (activeTab === "materials") {
      tabBody = `<div class="pt-root">
        <div class="pt-notice">
          ${ico("info")}
          <span>單機原型僅追蹤教材名稱清單與關聯狀態，不直傳雲端 PDF。</span>
        </div>
        <div class="pt-table-wrap">
          <table class="pt-table">
            <thead>
              <tr>
                <th>關聯日期</th>
                <th>科目 / MOI</th>
                <th>類型</th>
                <th>教材名稱</th>
                <th>關聯報告</th>
                <th>狀態</th>
              </tr>
            </thead>
            <tbody>
              ${stats.materials.length ? stats.materials.map((m) => `<tr>
                <td class="pt-mono">${esc(m.dateISO)}</td>
                <td><span class="pt-badge ${subjBadgeCls(m.subj)}">${esc(m.subj)} · ${esc(m.moi)}</span></td>
                <td><span class="pt-badge ${m.type === "課後精練" ? "pt-badge-gold" : "pt-badge-optic"}">${esc(m.type)}</span></td>
                <td><strong>${esc(m.name)}</strong></td>
                <td><button type="button" class="pt-btn pt-btn-ghost" data-action="pt-view-report" data-rid="${esc(m.rid)}">${esc(m.rid)}</button></td>
                <td><span class="pt-badge pt-badge-ok">${ico("check", "pt-ico-sm")}${esc(m.status)}</span></td>
              </tr>`).join("") : `<tr><td colspan="6"><div class="pt-empty">暫無關聯教材紀錄。</div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
    } else {
      const qRows = stats.allQuestions.filter((q) => {
        if (qFilter === "in_class") return q.kindKey === "in_class";
        if (qFilter === "after_class") return q.kindKey === "after_class";
        if (qFilter === "wrong") return !q.correct;
        return true;
      });
      const qPills = [
        ["all", "全部", stats.allQuestions.length],
        ["in_class", "課堂練習", stats.inClass.total],
        ["after_class", "課後精練", stats.afterClass.total],
        ["wrong", "僅錯題", stats.allQuestions.filter((q) => !q.correct).length],
      ].map(([v, lbl, cnt]) => `
        <button type="button" class="pt-pill${qFilter === v ? " is-active" : ""}" data-action="pt-profile-qfilter" data-mode="${mode}" data-val="${v}" aria-pressed="${qFilter === v}">
          <span>${esc(lbl)}</span>
          <span class="pt-pill-count">${cnt}</span>
        </button>
      `).join("");

      tabBody = `<div class="pt-root">
        <div class="pt-acc-grid">
          <div class="pt-acc-box">
            <div class="pt-acc-box-top">
              <span class="pt-acc-box-title">歷史累計總答對率</span>
              <span class="pt-acc-box-pct">${stats.overall.total ? stats.overall.pct + "%" : "—"}</span>
            </div>
            <div class="pt-bar-track is-lg"><div class="pt-bar-fill ${stats.overall.cls}" style="width:${stats.overall.pct}%"></div></div>
            <div class="pt-sub pt-num" style="margin:0">${esc(stats.overall.text)}</div>
          </div>
          <div class="pt-acc-box">
            <div class="pt-acc-box-top">
              <span class="pt-acc-box-title">課堂練習答對率</span>
              <span class="pt-acc-box-pct">${stats.inClass.total ? stats.inClass.pct + "%" : "—"}</span>
            </div>
            <div class="pt-bar-track is-lg"><div class="pt-bar-fill ${stats.inClass.cls}" style="width:${stats.inClass.pct}%"></div></div>
            <div class="pt-sub pt-num" style="margin:0">${esc(stats.inClass.text)}</div>
          </div>
          <div class="pt-acc-box">
            <div class="pt-acc-box-top">
              <span class="pt-acc-box-title">課後精練答對率</span>
              <span class="pt-acc-box-pct">${stats.afterClass.total ? stats.afterClass.pct + "%" : "—"}</span>
            </div>
            <div class="pt-bar-track is-lg"><div class="pt-bar-fill ${stats.afterClass.cls}" style="width:${stats.afterClass.pct}%"></div></div>
            <div class="pt-sub pt-num" style="margin:0">${esc(stats.afterClass.text)}</div>
          </div>
        </div>

        <div class="pt-pill-row" role="group" aria-label="逐題篩選">${qPills}</div>

        <div class="pt-table-wrap">
          <table class="pt-table">
            <thead>
              <tr>
                <th>日期 / 報告</th>
                <th>類型</th>
                <th>題號</th>
                <th>課題（中英雙語）</th>
                <th>作答結果</th>
              </tr>
            </thead>
            <tbody>
              ${qRows.length ? qRows.map((q) => `<tr>
                <td>
                  <div class="pt-mono">${esc(q.dateISO)}</div>
                  <div class="pt-sub pt-mono">${esc(q.rid)} · ${esc(q.subj)} ${esc(q.moi)}</div>
                </td>
                <td><span class="pt-badge ${q.kindKey === "after_class" ? "pt-badge-gold" : "pt-badge-optic"}">${esc(q.kindLabel)}</span></td>
                <td><span class="pt-code-chip">${esc(q.label)}</span></td>
                <td>
                  <div style="font-weight:var(--asa-weight-semibold);color:var(--asa-ink)">${esc(q.topicZh)}</div>
                  ${q.topicEn ? `<div class="pt-sub">${esc(q.topicEn)}</div>` : ""}
                </td>
                <td>
                  ${q.correct
                    ? `<span class="pt-badge pt-badge-ok">${ico("check", "pt-ico-sm")}答對</span>`
                    : `<span class="pt-badge pt-badge-danger">${ico("x", "pt-ico-sm")}答錯</span>`}
                </td>
              </tr>`).join("") : `<tr><td colspan="5"><div class="pt-empty">此篩選條件下暫無題目紀錄。</div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
    }

    const doneLessonsCnt = stats.lessons.filter((l) => l.status !== "scheduled").length;
    const upcomingLessonsCnt = stats.lessons.length - doneLessonsCnt;
    const summaryHeaderHtml = mode === "embedded"
      ? `<div class="pt-profile-summary is-embedded">
        <div class="pt-profile-ident">
          <div class="pt-profile-name-row">
            <span class="pt-code-chip">${esc(stu.code)}</span>
            <h2 class="pt-profile-name">${esc(stu.name)}</h2>
            <span class="pt-badge">${esc(stu.grade || "—")}</span>
            ${stu.spoken ? `<span class="pt-badge pt-badge-optic">${esc(stu.spoken)}</span>` : ""}
          </div>
          <div class="pt-stack">
            ${(stu.subjects || []).map((enr) => `<span class="pt-badge ${subjBadgeCls(enr.subj)}">${esc(enr.subj)} · ${esc(enr.moi)}</span>`).join("")}
            <span class="pt-sub" style="margin:0">各科獨立 CMI / EMI</span>
          </div>
        </div>
        <div class="pt-profile-kpis" aria-label="學習關鍵指標">
          <div class="pt-profile-kpi">
            <span class="pt-profile-kpi-label">已完堂數</span>
            <span class="pt-profile-kpi-val pt-num">${doneLessonsCnt} 堂</span>
            <span class="pt-profile-kpi-sub pt-num">${upcomingLessonsCnt > 0 ? `待上課 ${upcomingLessonsCnt} 堂` : "永久學號已綁定"}</span>
          </div>
          <div class="pt-profile-kpi">
            <span class="pt-profile-kpi-label">弱點報告</span>
            <span class="pt-profile-kpi-val pt-num">${stats.reports.length} 份</span>
            <span class="pt-profile-kpi-sub">中英雙語 · MS</span>
          </div>
          <div class="pt-profile-kpi pt-profile-kpi-wide">
            <span class="pt-profile-kpi-label">歷史累計答對率</span>
            <span class="pt-profile-kpi-val pt-num">${esc(stats.overall.total ? stats.overall.pct + "%" : "—")}</span>
            <div class="pt-bar-track" style="width:100%"><div class="pt-bar-fill ${stats.overall.cls}" style="width:${stats.overall.pct}%"></div></div>
            <span class="pt-profile-kpi-sub pt-num">${esc(stats.overall.total ? `${stats.overall.correct}/${stats.overall.total} 題` : "暫無作答紀錄")}</span>
          </div>
        </div>
      </div>`
      : `<div class="pt-profile-summary">
        <div class="pt-profile-ident">
          <div class="pt-profile-name-row">
            <span class="pt-code-chip">${esc(stu.code)}</span>
            <h3 class="pt-profile-name">${esc(stu.name)}</h3>
            <span class="pt-badge">${esc(stu.grade || "—")}</span>
            ${stu.spoken ? `<span class="pt-badge pt-badge-optic">${esc(stu.spoken)}</span>` : ""}
          </div>
          <div class="pt-stack">
            ${(stu.subjects || []).map((enr) => `<span class="pt-badge ${subjBadgeCls(enr.subj)}">${esc(enr.subj)} · ${esc(enr.moi)}</span>`).join("")}
          </div>
        </div>
        <div class="pt-profile-acc">
          <span class="pt-profile-acc-label">歷史累計答對率</span>
          <span class="pt-profile-acc-val">${esc(stats.overall.text)}</span>
          <div class="pt-bar-track" style="width:100%"><div class="pt-bar-fill ${stats.overall.cls}" style="width:${stats.overall.pct}%"></div></div>
        </div>
      </div>`;

    return `<div class="pt-root">
      ${summaryHeaderHtml}

      <div class="pt-tabs" role="tablist" aria-label="學生檔案頁籤" data-glass-interactive>
        ${tabs.map(([key, label, count]) => `
          <button type="button" role="tab" class="pt-tab${activeTab === key ? " is-active" : ""}" data-action="pt-profile-tab" data-mode="${mode}" data-tab="${key}" aria-selected="${activeTab === key}">
            <span>${esc(label)}</span>
            <span class="pt-tab-badge">${count}</span>
          </button>
        `).join("")}
      </div>

      <div role="tabpanel">${tabBody}</div>
    </div>`;
  }

  function openStudentProfile(sid, initialTab) {
    const P = api();
    if (!P) return;
    ensureTeachingSeed();
    const stu = P.userById(sid);
    if (!stu) {
      P.showToast("找不到指定學生檔案", "warn");
      return;
    }
    if (modalProfileState.sid !== sid) {
      modalProfileState.sid = sid;
      modalProfileState.tab = initialTab || "lessons";
      modalProfileState.qFilter = "all";
    } else if (initialTab) {
      modalProfileState.tab = initialTab;
    }

    P.openModal({
      title: `學生個人檔案 · ${stu.name}`,
      subtitle: `${stu.code} · ${stu.grade || "—"} · 四頁籤學習閉環追蹤`,
      bodyHtml: `<div class="pt-modal-wide" id="pt-profile-modal-host">${buildStudentProfileInnerHtml(sid, modalProfileState, "modal")}</div>`,
    });
  }

  function renderStudentGrowthSlot(hostEl) {
    const P = api();
    if (!P || !hostEl) return;
    ensureTeachingSeed();
    const u = P.getCurrentUser();
    const sid = hostEl.getAttribute("data-sid") || (u && u.id) || "";
    if (!sid) return;
    if (embeddedProfileState.sid !== sid) {
      embeddedProfileState.sid = sid;
      embeddedProfileState.tab = "lessons";
      embeddedProfileState.qFilter = "all";
    }
    hostEl.innerHTML = `<section class="pt-card" id="pt-profile-embedded-host">${buildStudentProfileInnerHtml(sid, embeddedProfileState, "embedded")}</section>`;
  }

  function rerenderProfile(mode) {
    if (mode === "modal") {
      const host = document.getElementById("pt-profile-modal-host");
      if (host && modalProfileState.sid) {
        host.innerHTML = buildStudentProfileInnerHtml(modalProfileState.sid, modalProfileState, "modal");
      }
    } else {
      const host = document.getElementById("pt-profile-embedded-host");
      if (host && embeddedProfileState.sid) {
        host.innerHTML = buildStudentProfileInnerHtml(embeddedProfileState.sid, embeddedProfileState, "embedded");
      }
    }
  }

  /* ------------------------------------------------------------------
   * 10. 事件委派綁定（獨立於 core，不干擾 open-student-profile / open-report-form）
   * ------------------------------------------------------------------ */
  function bindEvents() {
    if (listenersBound) return;
    listenersBound = true;

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-action]");
      if (!trigger) return;
      const action = trigger.getAttribute("data-action");
      const P = api();

      if (action === "pt-rm-status") {
        rmState.status = trigger.getAttribute("data-val") || "all";
        if (P) P.render();
        return;
      }
      if (action === "pt-rm-clear") {
        rmState.status = "all";
        rmState.tutor = "all";
        rmState.subj = "all";
        rmState.date = "";
        if (P && typeof P.clearHighlightLessonId === "function") P.clearHighlightLessonId();
        if (P) P.render();
        return;
      }
      if (action === "pt-clear-hl") {
        if (P && typeof P.clearHighlightLessonId === "function") P.clearHighlightLessonId();
        if (P) P.render();
        return;
      }
      if (action === "pt-remind-report") {
        handleRemindReport(trigger.getAttribute("data-lid"));
        return;
      }
      if (action === "pt-view-report") {
        viewReportDetail(trigger.getAttribute("data-rid"));
        return;
      }
      if (action === "pt-parent-preview") {
        openParentPreview(trigger.getAttribute("data-rid"), trigger.getAttribute("data-return-sid") || "");
        return;
      }
      if (action === "pt-copy-share-url") {
        copyTextGraceful(trigger.getAttribute("data-url") || "", "已複製家長只讀分享短鏈");
        return;
      }
      if (action === "pt-return-profile") {
        const sid = trigger.getAttribute("data-sid");
        if (sid) openStudentProfile(sid, "reports");
        return;
      }
      if (action === "pt-profile-tab") {
        const mode = trigger.getAttribute("data-mode") || "embedded";
        const tab = trigger.getAttribute("data-tab") || "lessons";
        if (mode === "modal") modalProfileState.tab = tab;
        else embeddedProfileState.tab = tab;
        rerenderProfile(mode);
        return;
      }
      if (action === "pt-profile-qfilter") {
        const mode = trigger.getAttribute("data-mode") || "embedded";
        const val = trigger.getAttribute("data-val") || "all";
        if (mode === "modal") modalProfileState.qFilter = val;
        else embeddedProfileState.qFilter = val;
        rerenderProfile(mode);
        return;
      }
      if (action === "pt-rf-jump-ms") {
        const msGate = document.getElementById("pt-rf-ms-gate");
        const msChk = document.getElementById("pt-rf-ms");
        if (msGate) {
          msGate.classList.add("is-error");
          msGate.classList.remove("is-pulse");
          try { msGate.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (_) {}
          void msGate.offsetWidth;
          msGate.classList.add("is-pulse");
          setTimeout(() => { msGate.classList.remove("is-pulse"); }, 1900);
        }
        if (msChk && typeof msChk.focus === "function") {
          setTimeout(() => {
            try { msChk.focus({ preventScroll: true }); } catch (_) { msChk.focus(); }
          }, 120);
        }
        return;
      }
      if (!activeReportDraft) return;
      if (action === "pt-rf-add-topic") {
        activeReportDraft.topics.push({ zh: "", en: "", score: 3 });
        refreshDraftSection("topics");
        return;
      }
      if (action === "pt-rf-del-topic") {
        const idx = Number(trigger.getAttribute("data-idx"));
        if (activeReportDraft.topics.length > 1 && idx >= 0 && idx < activeReportDraft.topics.length) {
          activeReportDraft.topics.splice(idx, 1);
          refreshDraftSection("topics");
        }
        return;
      }
      if (action === "pt-rf-set-score") {
        const idx = Number(trigger.getAttribute("data-idx"));
        const score = Math.min(5, Math.max(1, Number(trigger.getAttribute("data-score")) || 3));
        if (activeReportDraft.topics[idx]) {
          activeReportDraft.topics[idx].score = score;
          refreshDraftSection("topics");
        }
        return;
      }
      if (action === "pt-rf-add-q") {
        const bucket = trigger.getAttribute("data-bucket");
        if (bucket !== "inClass" && bucket !== "afterClass") return;
        const arr = activeReportDraft[bucket].questions;
        if (bucket === "afterClass" && arr.length >= MAX_AFTER_CLASS_QS) {
          if (P) P.showToast(`硬規：課後精練題目上限為 ${MAX_AFTER_CLASS_QS} 題`, "error");
          return;
        }
        arr.push(makeDefaultQuestion(arr.length));
        refreshDraftSection(bucket);
        return;
      }
      if (action === "pt-rf-del-q") {
        const bucket = trigger.getAttribute("data-bucket");
        const idx = Number(trigger.getAttribute("data-idx"));
        if (bucket !== "inClass" && bucket !== "afterClass") return;
        const arr = activeReportDraft[bucket].questions;
        if (arr.length > 1 && idx >= 0 && idx < arr.length) {
          arr.splice(idx, 1);
          refreshDraftSection(bucket);
        }
        return;
      }
      if (action === "pt-rf-set-correct") {
        const bucket = trigger.getAttribute("data-bucket");
        const idx = Number(trigger.getAttribute("data-idx"));
        const val = trigger.getAttribute("data-val") === "true";
        if ((bucket === "inClass" || bucket === "afterClass") && activeReportDraft[bucket].questions[idx]) {
          activeReportDraft[bucket].questions[idx].correct = val;
          refreshDraftSection(bucket);
        }
      }
    });

    document.addEventListener("change", (e) => {
      const t = e.target;
      const P = api();
      if (t.id === "pt-rm-tutor") {
        rmState.tutor = t.value || "all";
        if (P) P.render();
        return;
      }
      if (t.id === "pt-rm-subj") {
        rmState.subj = t.value || "all";
        if (P) P.render();
        return;
      }
      if (t.id === "pt-rm-date") {
        rmState.date = t.value || "";
        if (P) P.render();
        return;
      }
      if (t.id === "pt-rf-ms") {
        const gate = document.getElementById("pt-rf-ms-gate");
        if (gate) {
          gate.classList.toggle("is-checked", t.checked);
          if (t.checked) {
            gate.classList.remove("is-error");
            gate.classList.remove("is-pulse");
          }
        }
        if (t.checked) {
          const errEl = document.getElementById("pt-rf-err");
          if (errEl && errEl.textContent.indexOf("詳解（MS）") >= 0) errEl.hidden = true;
        }
      }
    });

    document.addEventListener("input", (e) => {
      const t = e.target;
      if (!activeReportDraft) return;
      if (t.id === "pt-rf-summary") {
        activeReportDraft.summary = t.value;
        return;
      }
      if (t.id === "pt-rf-inclass-mat") {
        activeReportDraft.inClass.material = t.value;
        return;
      }
      if (t.id === "pt-rf-afterclass-mat") {
        activeReportDraft.afterClass.material = t.value;
        return;
      }
      if (t.id === "pt-rf-practice-qs") {
        const n = Number(t.value);
        if (Number.isFinite(n)) {
          if (n > MAX_AFTER_CLASS_QS) {
            t.value = String(MAX_AFTER_CLASS_QS);
            activeReportDraft.practiceQs = MAX_AFTER_CLASS_QS;
            const P = api();
            if (P) P.showToast(`建議課後總題數上限為 ${MAX_AFTER_CLASS_QS} 題`, "warn");
          } else {
            activeReportDraft.practiceQs = n;
          }
        }
        return;
      }
      if (t.hasAttribute("data-rf-topic-zh")) {
        const idx = Number(t.getAttribute("data-rf-topic-zh"));
        if (activeReportDraft.topics[idx]) activeReportDraft.topics[idx].zh = t.value;
        return;
      }
      if (t.hasAttribute("data-rf-topic-en")) {
        const idx = Number(t.getAttribute("data-rf-topic-en"));
        if (activeReportDraft.topics[idx]) activeReportDraft.topics[idx].en = t.value;
        return;
      }
      if (t.hasAttribute("data-rf-q-zh")) {
        const parts = String(t.getAttribute("data-rf-q-zh")).split(":");
        const bucket = parts[0];
        const idx = Number(parts[1]);
        if ((bucket === "inClass" || bucket === "afterClass") && activeReportDraft[bucket].questions[idx]) {
          activeReportDraft[bucket].questions[idx].topicZh = t.value;
        }
        return;
      }
      if (t.hasAttribute("data-rf-q-en")) {
        const parts = String(t.getAttribute("data-rf-q-en")).split(":");
        const bucket = parts[0];
        const idx = Number(parts[1]);
        if ((bucket === "inClass" || bucket === "afterClass") && activeReportDraft[bucket].questions[idx]) {
          activeReportDraft[bucket].questions[idx].topicEn = t.value;
        }
      }
    });

    document.addEventListener("submit", (e) => {
      const form = e.target;
      if (form && form.id === "pt-report-form") {
        e.preventDefault();
        handleReportFormSubmit(form);
      }
    });
  }

  /* ------------------------------------------------------------------
   * 11. 導出 window.ASATeaching 與註冊插槽
   * ------------------------------------------------------------------ */
  window.ASATeaching = {
    openReportForm,
    openStudentProfile,
    viewReportDetail,
    getReportSLA,
    ensureTeachingSeed,
  };

  function mountModule() {
    bindEvents();
    const P = api();
    if (!P) return;
    ensureTeachingSeed();
    if (typeof P.registerSlot === "function") {
      P.registerSlot("reports-monitor", (el) => renderReportsMonitor(el));
      P.registerSlot("student-growth", (el) => renderStudentGrowthSlot(el));
    }
  }

  if (api()) {
    mountModule();
  } else {
    document.addEventListener("DOMContentLoaded", mountModule);
  }
})();
