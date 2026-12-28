/**
 * ASA 知星數理（AstraSight Academy）內部平台運營擴展模組（platform-ops.js）
 * ---------------------------------------------------------------------------
 * 職責（嚴格對齊 Wave 4 契約）：
 *   1. papers-builder：TA 出題進度中心 + 每日出題包（.txt/.json 預覽與導出）+
 *      Queue A 課後精練 + Queue B 五堂週期總結隊列 + 真題庫 ASAQuestionHub 橋接 +
 *      底部 AI 備課唯讀入口
 *   2. cycles-summary：五堂週期獨立進度（學生 × 科目）+ 5 格視覺化進度槽 + 多維篩選
 *   3. finance-settlement：僅管理員雙重權限守衛，月度統計、年度門檻預警、
 *      逐堂狀態機標記與對帳 .csv 匯出
 *   4. teacher-ai-entry：平台內直通 ASA AI 備課唯讀入口（零修改比賽版）
 *   5. 導出 window.ASAOps = { buildDailyPack, getCycleRows, destroyHub }
 *
 * 安全隔離：
 *   papers-builder、cycles-summary、teacher-ai-entry 及 TA 視角下所有 DOM / Tooltip /
 *   預覽 / 導出內容嚴格杜絕任何管理或金額敏感字詞。
 */
(function () {
  "use strict";

  const HARD_CAP_QS = 10;
  const AI_WORKBENCH_URL = "https://andyzhong1.github.io/asa-agent-demo/";
  const AI_TOPICS_URL = "https://andyzhong1.github.io/asa-agent-demo/topics/";

  /* 模組局部狀態 */
  let hubInstance = null;
  let hubExpanded = true;
  let storeUnsubs = [];
  let previewTab = "txt"; // "txt" | "json"
  let cyclesFilter = {
    search: "",
    subj: "all",
    bucket: "all", // all | zero | mid | ge5 | ready_pending
  };
  let financeFilter = {
    month: "all",
    status: "all", // all | completed | reported | settled
  };

  /* ------------------------------------------------------------------
   * 基礎工具與 1.5px 線性 SVG 圖標（零 Emoji）
   * ------------------------------------------------------------------ */
  function P() {
    return window.ASAPlatform || null;
  }

  function esc(val) {
    const plat = P();
    if (plat && typeof plat.escapeHtml === "function") return plat.escapeHtml(val);
    return String(val === null || val === undefined ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ico(name, extraCls) {
    const paths = {
      check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
      warn: '<path d="M12 3l9.5 17h-19L12 3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none"/>',
      copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
      download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
      eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
      layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17.5l9 5 9-5"/>',
      bookmark: '<path d="M6 4h12v17l-6-4-6 4V4z"/>',
      basket: '<path d="M4 9h16l-1.5 10h-13L4 9z"/><path d="M8 9l4-5 4 5"/>',
      file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
      external: '<path d="M14 5h5v5M19 5l-8 8"/><path d="M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',
      sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
      compass: '<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>',
      refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
      chevronUp: '<path d="M6 15l6-6 6 6"/>',
      chevronDown: '<path d="M6 9l6 6 6-6"/>',
      lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
      shield: '<path d="M12 3l7.5 3.5V12c0 4.8-3.2 7.8-7.5 9-4.3-1.2-7.5-4.2-7.5-9V6.5L12 3z"/><path d="M9 12l2 2 4-4"/>',
      user: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6"/>',
      chart: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>',
      banknote: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>',
    };
    const cls = "po-ico" + (extraCls ? " " + extraCls : "");
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
  }

  function nowStamp() {
    const plat = P();
    if (plat && typeof plat.localTodayISO === "function" && typeof plat.localNowHM === "function") {
      return plat.localTodayISO(0) + " " + plat.localNowHM();
    }
    const d = new Date();
    const p2 = (n) => (n < 10 ? "0" + n : String(n));
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  }

  function todayISO() {
    const plat = P();
    if (plat && typeof plat.localTodayISO === "function") return plat.localTodayISO(0);
    const d = new Date();
    const p2 = (n) => (n < 10 ? "0" + n : String(n));
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  }

  function toast(msg, variant) {
    const plat = P();
    if (plat && typeof plat.showToast === "function") plat.showToast(msg, variant);
  }

  function clampQs(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num <= 0) return 8;
    return Math.min(HARD_CAP_QS, Math.max(1, Math.round(num)));
  }

  function subjectBadgeCls(subj) {
    if (subj === "M1") return "po-badge-m1";
    if (subj === "M2") return "po-badge-m2";
    return "po-badge-core";
  }

  function getStoreSafe() {
    return window.ASAStore || null;
  }

  function getWeaknessList() {
    const st = getStoreSafe();
    if (st && typeof st.getWeakness === "function") {
      const arr = st.getWeakness();
      return Array.isArray(arr) ? arr : [];
    }
    return [];
  }

  function getBasketList() {
    const st = getStoreSafe();
    if (st && typeof st.getBasket === "function") {
      const arr = st.getBasket();
      return Array.isArray(arr) ? arr : [];
    }
    return [];
  }

  function ensureCycleSummaryStore(db) {
    if (!db) return {};
    if (!db.cycleSummaries || typeof db.cycleSummaries !== "object") {
      db.cycleSummaries = {};
    }
    return db.cycleSummaries;
  }

  function isCycleSummaryDone(val) {
    if (!val) return false;
    if (typeof val === "string") return val.trim().length > 0;
    if (typeof val === "object") return val.done !== false;
    return Boolean(val);
  }

  function formatCycleSummaryTime(val) {
    if (!val) return "";
    if (typeof val === "string") return val.trim();
    if (typeof val === "object" && val.completedAt) return String(val.completedAt);
    return "";
  }

  function downloadFile(filename, content, mimeType) {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      return true;
    } catch (_) {
      return false;
    }
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(
        () => toast(okMsg || "已複製全部內容", "ok"),
        () => fallbackCopy(text, okMsg)
      );
      return;
    }
    fallbackCopy(text, okMsg);
  }

  function fallbackCopy(text, okMsg) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "readonly");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      toast(ok ? (okMsg || "已複製全部內容") : "無法自動複製，請改用下載檔案", ok ? "ok" : "warn");
    } catch (_) {
      toast("無法自動複製，請改用下載檔案", "warn");
    }
  }

  function clearStoreListeners() {
    while (storeUnsubs.length > 0) {
      const unsub = storeUnsubs.pop();
      try { unsub(); } catch (_) {}
    }
  }

  /* ------------------------------------------------------------------
   * 清理鉤子：銷毀 ASAQuestionHub 實例，絕不遺留浮條於其他分頁
   * ------------------------------------------------------------------ */
  function destroyHub() {
    clearStoreListeners();
    if (hubInstance && typeof hubInstance.destroy === "function") {
      try { hubInstance.destroy(); } catch (_) {}
    }
    hubInstance = null;
  }

  /* ------------------------------------------------------------------
   * 核心數據方法：getCycleRows（嚴格按「學生 × 科目」獨立計算）
   * ------------------------------------------------------------------ */
  function getCycleRows() {
    const plat = P();
    if (!plat || typeof plat.getDB !== "function") return [];
    const db = plat.getDB();
    const lessons = Array.isArray(db.lessons) ? db.lessons : [];
    const summaries = ensureCycleSummaryStore(db);
    const stuList = typeof plat.students === "function" ? plat.students() : [];
    const rows = [];

    stuList.forEach((st) => {
      if (!st || !st.id) return;
      const seenSubj = new Set();
      const enrollments = Array.isArray(st.subjects) ? st.subjects : [];

      const pushRow = (subj, moi) => {
        const cleanSubj = String(subj || "").trim();
        if (!cleanSubj || seenSubj.has(cleanSubj)) return;
        seenSubj.add(cleanSubj);

        const doneLessons = lessons.filter(
          (l) => l.sid === st.id && l.subj === cleanSubj && l.status !== "scheduled"
        );
        const done = doneLessons.length;
        const mod = done % 5;
        const ready = done > 0 && mod === 0;
        const approaching = done > 0 && mod === 4;
        const key = st.id + "::" + cleanSubj;
        const rawSummary = summaries[key];
        const summaryDone = isCycleSummaryDone(rawSummary);
        const summaryDoneAt = formatCycleSummaryTime(rawSummary);

        let state = "idle";
        let stateLabel = "尚未開課";
        if (ready) {
          state = "ready";
          stateLabel = summaryDone ? "滿 5 堂 · 已出總結" : "滿 5 堂 · 須出總結";
        } else if (done > 0) {
          state = approaching ? "approaching" : "progress";
          stateLabel = "進行中";
        }

        rows.push({
          key,
          sid: st.id,
          code: st.code || st.id,
          name: st.name || st.id,
          grade: st.grade || "—",
          subj: cleanSubj,
          moi: moi === "EMI" ? "EMI" : "CMI",
          done,
          mod,
          filledSlots: ready ? 5 : mod,
          cyclesCompleted: Math.floor(done / 5),
          ready,
          approaching,
          summaryDone,
          summaryDoneAt,
          state,
          stateLabel,
        });
      };

      enrollments.forEach((enr) => {
        if (enr && enr.subj) pushRow(enr.subj, enr.moi);
      });

      lessons.forEach((l) => {
        if (l.sid === st.id && l.subj && !seenSubj.has(l.subj)) {
          pushRow(l.subj, l.moi);
        }
      });
    });

    return rows;
  }

  /* ------------------------------------------------------------------
   * 核心數據方法：錯題清單萃取 & buildDailyPack（硬鎖 <=10 題、CMI/EMI 分離）
   * ------------------------------------------------------------------ */
  function normalizeWrongEntry(raw, idx) {
    if (typeof raw === "string") {
      const text = raw.trim();
      if (!text) return null;
      return { id: "W-" + (idx + 1), label: text, note: "" };
    }
    if (!raw || typeof raw !== "object") return null;
    if (raw.correct === true) return null;
    const id = String(raw.qid || raw.id || raw.code || raw.ref || raw.label || ("W-" + (idx + 1))).trim();
    const biTopic = [raw.topicZh, raw.topicEn].filter(Boolean).join(" / ");
    const label = String(biTopic || raw.title || raw.question || raw.topic || raw.name || raw.error || raw.mistake || id).trim();
    const note = String(raw.note || raw.reason || raw.detail || (raw.error && raw.error !== label ? raw.error : "") || (raw.mistake && raw.mistake !== label ? raw.mistake : "")).trim();
    return { id, label, note };
  }

  function extractWrongItems(report) {
    if (!report || !report.afterClassPractice) return [];
    const acp = report.afterClassPractice;
    if (typeof acp === "string") {
      const s = acp.trim();
      return s ? [{ id: "W-1", label: s, note: "" }] : [];
    }
    if (Array.isArray(acp)) {
      return acp.map(normalizeWrongEntry).filter(Boolean);
    }
    if (typeof acp === "object") {
      const list = acp.wrongItems || acp.wrongQuestions || acp.mistakes || acp.items || acp.questions || [];
      if (Array.isArray(list) && list.length > 0) {
        return list.map(normalizeWrongEntry).filter(Boolean);
      }
      if (acp.summary || acp.note) {
        return [{ id: "W-1", label: String(acp.summary || acp.note).trim(), note: "" }];
      }
    }
    return [];
  }

  function buildDailyPack() {
    const plat = P();
    const db = plat && typeof plat.getDB === "function" ? plat.getDB() : { reports: [], lessons: [] };
    const reports = Array.isArray(db.reports) ? db.reports : [];
    const lessons = Array.isArray(db.lessons) ? db.lessons : [];
    const getUser = plat && typeof plat.userById === "function" ? (id) => plat.userById(id) : () => null;

    const pendingReports = reports
      .filter((r) => !r.paperSentAt)
      .map((r) => {
        const lesson = lessons.find((l) => l.id === r.lid) || null;
        const st = getUser(r.sid);
        const subj = (lesson && lesson.subj) || r.subj || "數學";
        const moi = ((lesson && lesson.moi) || r.moi || "CMI") === "EMI" ? "EMI" : "CMI";
        const qs = clampQs(r.practiceQs);
        const topics = Array.isArray(r.topics)
          ? r.topics.map((tp) => ({
              zh: String(tp.zh || tp.en || ""),
              en: String(tp.en || tp.zh || ""),
              score: Number(tp.score || 0),
            }))
          : [];
        const wrongItems = extractWrongItems(r);
        return {
          reportId: r.id,
          lessonId: r.lid || "",
          sid: r.sid || "",
          studentCode: (st && st.code) || r.sid || "",
          studentName: (st && st.name) || r.sid || "",
          grade: (st && st.grade) || "—",
          subj,
          moi,
          practiceQs: qs,
          submittedAt: r.submittedAt || "",
          summary: String(r.summary || ""),
          topics,
          wrongItems,
        };
      });

    const cycleRows = getCycleRows();
    const pendingCycles = cycleRows
      .filter((c) => c.ready && !c.summaryDone)
      .map((c) => ({
        key: c.key,
        sid: c.sid,
        studentCode: c.code,
        studentName: c.name,
        grade: c.grade,
        subj: c.subj,
        moi: c.moi,
        done: c.done,
      }));

    const weakness = getWeaknessList();
    const basket = getBasketList();
    const generatedAt = nowStamp();

    const jsonPayload = {
      schema: "asa-daily-practice-pack/v1",
      generatedAt,
      hardCapPerPaper: HARD_CAP_QS,
      languageRule: "嚴格區分 CMI / EMI 並遵循 HKEAA 官方數學術語",
      totals: {
        pendingReports: pendingReports.length,
        pendingCycles: pendingCycles.length,
        websiteWeaknessBookmarks: weakness.length,
        websitePaperBasket: basket.length,
      },
      afterClassPracticeQueue: pendingReports,
      fiveLessonSummaryQueue: pendingCycles,
      sharedBasketIds: basket.map((it) => it.id),
      sharedWeaknessIds: weakness.map((it) => it.id),
    };

    const lines = [];
    lines.push("ASA 知星數理 · 每日出題包");
    lines.push(`產出時間：${generatedAt}`);
    lines.push(`硬性規範：每份精練 ≤${HARD_CAP_QS} 題｜嚴格區分 CMI / EMI｜必附完整評分詳解（MS）`);
    lines.push(`待出課後練習：${pendingReports.length} 份｜滿 5 堂待總結：${pendingCycles.length} 項｜官網組卷籃：${basket.length}/${HARD_CAP_QS} 題｜弱點書籤：${weakness.length} 題`);
    lines.push("");

    lines.push("=== 一、每堂課後精練隊列 ===");
    if (!pendingReports.length) {
      lines.push("（目前無待出課後練習）");
    } else {
      pendingReports.forEach((item, idx) => {
        lines.push(
          `${idx + 1}. 【${item.reportId}】${item.studentName}（${item.studentCode} · ${item.grade}） | ${item.subj} | 語言版本：${item.moi}`
        );
        lines.push(`   建議題數：≤${item.practiceQs} 題（一半鞏固、一半專攻弱點，並附 MS 詳解）`);
        if (item.topics.length) {
          lines.push(
            `   雙語弱點：${item.topics.map((tp) => `${tp.zh} / ${tp.en} (${tp.score}/5)`).join("；")}`
          );
        }
        if (item.summary) {
          lines.push(`   課堂評語：${item.summary}`);
        }
        if (item.wrongItems.length) {
          lines.push("   課後練習錯題清單：");
          item.wrongItems.forEach((w) => {
            lines.push(`     - [${w.id}] ${w.label}${w.note ? " — " + w.note : ""}`);
          });
        }
        lines.push("");
      });
    }

    lines.push("=== 二、滿 5 堂週期總結隊列 ===");
    if (!pendingCycles.length) {
      lines.push("（目前無滿 5 堂待總結項目）");
    } else {
      pendingCycles.forEach((c, idx) => {
        lines.push(
          `${idx + 1}. ${c.studentName}（${c.studentCode} · ${c.grade}） | ${c.subj} | 語言版本：${c.moi} | 已完成 ${c.done} 堂（須產出五堂階段學習報告）`
        );
      });
    }

    if (basket.length || weakness.length) {
      lines.push("");
      lines.push("=== 三、跨端題庫同步參考 ===");
      if (basket.length) lines.push(`組卷籃題號（${basket.length}/${HARD_CAP_QS}）：${basket.map((it) => it.id).join(", ")}`);
      if (weakness.length) lines.push(`弱點書籤題號（${weakness.length}）：${weakness.map((it) => it.id).join(", ")}`);
    }

    return {
      generatedAt,
      hardCapPerPaper: HARD_CAP_QS,
      pendingReports,
      pendingCycles,
      basketCount: basket.length,
      weaknessCount: weakness.length,
      txt: lines.join("\n").trim(),
      json: jsonPayload,
    };
  }

  /* ------------------------------------------------------------------
   * 共享組件：AI 備課唯讀入口卡片（嚴格零敏感字詞）
   * ------------------------------------------------------------------ */
  function buildAIEntryMarkup(compactTitle) {
    return `<section class="po-card" aria-label="AI 備課唯讀工具入口">
      <div class="po-card-head">
        <div class="po-card-head-main">
          <h${compactTitle ? "3" : "2"} class="po-card-title">${ico("sparkles")} ASA AI 備課唯讀入口</h${compactTitle ? "3" : "2"}>
          <p class="po-card-desc">於新分頁開啟外部唯讀教學工具，不會改動本地課堂紀錄或題庫狀態。</p>
        </div>
        <span class="po-badge po-badge-optic">${ico("shield")} 唯讀外部連結</span>
      </div>
      <div class="po-ai-grid">
        <a class="po-ai-card" href="${AI_WORKBENCH_URL}" target="_blank" rel="noopener noreferrer">
          <div>
            <div class="po-ai-card-top">
              <span class="po-ai-ico-box">${ico("sparkles", "po-ico-lg")}</span>
              <span class="po-badge po-badge-gold">新分頁開啟 · 唯讀外部工具</span>
            </div>
            <h4 class="po-ai-card-title" style="margin-top:12px">AI 雙語講義備課工作台</h4>
            <p class="po-ai-card-desc">快速檢視中英雙語講義編排範例、考點講解結構與課堂示範題組，輔助日常備課與出題。</p>
          </div>
          <div class="po-ai-card-foot">
            <span class="po-ai-url">asa-agent-demo/</span>
            <span class="po-ai-cta">開啟工作台 ${ico("external")}</span>
          </div>
        </a>
        <a class="po-ai-card is-optic" href="${AI_TOPICS_URL}" target="_blank" rel="noopener noreferrer">
          <div>
            <div class="po-ai-card-top">
              <span class="po-ai-ico-box">${ico("compass", "po-ico-lg")}</span>
              <span class="po-badge po-badge-optic">新分頁開啟 · 唯讀外部工具</span>
            </div>
            <h4 class="po-ai-card-title" style="margin-top:12px">33 單元考綱目錄</h4>
            <p class="po-ai-card-desc">對照香港 DSE 數學 Core、M1 及 M2 全部 33 個考綱單元，方便快速查核雙語課題與難度分層。</p>
          </div>
          <div class="po-ai-card-foot">
            <span class="po-ai-url">asa-agent-demo/topics/</span>
            <span class="po-ai-cta">查閱目錄 ${ico("external")}</span>
          </div>
        </a>
      </div>
    </section>`;
  }

  /* ------------------------------------------------------------------
   * 插槽 1：teacher-ai-entry
   * ------------------------------------------------------------------ */
  function renderTeacherAIEntrySlot(el) {
    if (!el) return;
    el.innerHTML = `<div class="po-shell">${buildAIEntryMarkup(false)}</div>`;
  }

  /* ------------------------------------------------------------------
   * Modal：每日出題包預覽（.txt / .json 切換）
   * ------------------------------------------------------------------ */
  function openPackPreviewModal(canWrite) {
    const plat = P();
    if (!plat || typeof plat.openModal !== "function") return;
    const pack = buildDailyPack();
    const jsonStr = JSON.stringify(pack.json, null, 2);

    const renderBody = () => {
      const content = previewTab === "json" ? jsonStr : pack.txt;
      const disAttr = canWrite ? "" : ' disabled aria-disabled="true"';
      return `
        <div class="po-modal-meta-row">
          <span class="po-badge po-badge-warn">${ico("clock")} 待出課後練習 ${pack.pendingReports.length}</span>
          <span class="po-badge po-badge-brand">${ico("layers")} 滿 5 堂待總結 ${pack.pendingCycles.length}</span>
          <span class="po-badge po-badge-gold">每份硬鎖 ≤${HARD_CAP_QS} 題 · CMI / EMI</span>
        </div>
        ${!canWrite ? `<div class="po-notice po-notice-warn" style="margin-bottom:12px">${ico("lock")}<span>目前為唯讀預覽模式；如需複製、下載或標記完成狀態，請切換至 TA 身分操作。</span></div>` : ""}
        <div class="po-tab-strip" role="tablist" aria-label="預覽格式" data-glass-interactive>
          <button type="button" class="po-seg-btn${previewTab === "txt" ? " is-active" : ""}" role="tab" aria-selected="${previewTab === "txt" ? "true" : "false"}" data-po-action="pack-tab" data-tab="txt">.txt 純文字預覽</button>
          <button type="button" class="po-seg-btn${previewTab === "json" ? " is-active" : ""}" role="tab" aria-selected="${previewTab === "json" ? "true" : "false"}" data-po-action="pack-tab" data-tab="json">.json 結構化預覽</button>
        </div>
        <pre class="po-pack-pre" id="po-pack-pre">${esc(content)}</pre>
        <div class="po-modal-foot">
          <button type="button" class="po-btn po-btn-brand" data-po-action="pack-copy"${disAttr}>${ico("copy")} 複製全部</button>
          <button type="button" class="po-btn" data-po-action="pack-dl-txt"${disAttr}>${ico("download")} 下載 .txt</button>
          <button type="button" class="po-btn" data-po-action="pack-dl-json"${disAttr}>${ico("download")} 下載 .json</button>
          <button type="button" class="po-btn" data-action="close-modal">關閉</button>
        </div>
      `;
    };

    plat.openModal({
      title: "每日出題包預覽（≤10 題 · 含 CMI / EMI 標籤）",
      subtitle: "彙總待出課後練習與已滿 5 堂待總結項目（附錯題清單）",
      bodyHtml: `<div id="po-pack-modal-body">${renderBody()}</div>`,
      onMount(modalRoot) {
        const container = modalRoot.querySelector("#po-pack-modal-body");
        if (!container) return;
        container.addEventListener("click", (ev) => {
          const btn = ev.target.closest("[data-po-action]");
          if (!btn || btn.disabled) return;
          const act = btn.getAttribute("data-po-action");
          if (act === "pack-tab") {
            previewTab = btn.getAttribute("data-tab") === "json" ? "json" : "txt";
            container.innerHTML = renderBody();
          } else if (act === "pack-copy" && canWrite) {
            copyText(previewTab === "json" ? jsonStr : pack.txt, previewTab === "json" ? "已複製 JSON 出題包" : "已複製全部純文字出題包");
          } else if (act === "pack-dl-txt" && canWrite) {
            downloadFile(`asa-daily-pack-${todayISO()}.txt`, pack.txt, "text/plain;charset=utf-8");
            toast("已下載每日出題包 .txt", "ok");
          } else if (act === "pack-dl-json" && canWrite) {
            downloadFile(`asa-daily-pack-${todayISO()}.json`, jsonStr, "application/json;charset=utf-8");
            toast("已下載每日出題包 .json", "ok");
          }
        });
      },
    });
  }

  /* ------------------------------------------------------------------
   * Modal：查看弱點與錯題
   * ------------------------------------------------------------------ */
  function openWeaknessDetailModal(rid) {
    const plat = P();
    if (!plat || typeof plat.openModal !== "function") return;
    const db = plat.getDB();
    const report = (db.reports || []).find((x) => x.id === rid);
    if (!report) {
      toast("找不到對應報告資料", "warn");
      return;
    }
    const lesson = (db.lessons || []).find((l) => l.id === report.lid) || null;
    const st = plat.userById(report.sid);
    const subj = (lesson && lesson.subj) || report.subj || "數學";
    const moi = ((lesson && lesson.moi) || report.moi || "CMI") === "EMI" ? "EMI" : "CMI";
    const topics = Array.isArray(report.topics) ? report.topics : [];
    const wrongs = extractWrongItems(report);

    const scoreDots = (score) => {
      const s = Math.min(5, Math.max(0, Number(score || 0)));
      let out = "";
      for (let i = 1; i <= 5; i += 1) {
        const cls = i <= s ? (s <= 2 ? " is-low" : " is-filled") : "";
        out += `<span class="po-score-dot${cls}"></span>`;
      }
      return `<div class="po-score-meter" aria-label="掌握度 ${s} 分（滿分 5 分）">${out}<span class="po-mono" style="margin-left:6px;font-size:var(--asa-text-xs)">${s}/5</span></div>`;
    };

    plat.openModal({
      title: `弱點與錯題詳情（${report.id}）`,
      subtitle: `${(st && st.name) || report.sid} · ${subj} · ${moi} · 建議練習 ≤${clampQs(report.practiceQs)} 題`,
      bodyHtml: `
        <div class="po-modal-meta-row">
          <span class="po-code-chip">${esc((st && st.code) || report.sid)}</span>
          <span class="po-badge ${subjectBadgeCls(subj)}">${esc(subj)}</span>
          <span class="po-badge po-badge-gold">${esc(moi)}</span>
          <span class="po-badge ${report.paperSentAt ? "po-badge-ok" : "po-badge-warn"}">${ico(report.paperSentAt ? "check" : "clock")} ${report.paperSentAt ? "已產出練習" : "待出題"}</span>
        </div>
        <div class="po-modal-section">
          <h4 class="po-modal-section-title">課堂整體評語</h4>
          <div class="po-modal-summary-box">${esc(report.summary || "暫無文字評語")}</div>
        </div>
        <div class="po-modal-section">
          <h4 class="po-modal-section-title">雙語課題掌握度</h4>
          ${topics.length ? `<ul class="po-topic-list">
            ${topics.map((tp) => `<li class="po-topic-item">
              <div class="po-topic-names">
                <span class="po-topic-zh">${esc(tp.zh || tp.en || "未命名課題")}</span>
                <span class="po-topic-en">${esc(tp.en || tp.zh || "")}</span>
              </div>
              ${scoreDots(tp.score)}
            </li>`).join("")}
          </ul>` : `<div class="po-muted">尚未填寫雙語課題評分。</div>`}
        </div>
        <div class="po-modal-section">
          <h4 class="po-modal-section-title">課後練習錯題清單（自動納入出題包）</h4>
          ${wrongs.length ? `<ul class="po-wrong-list">
            ${wrongs.map((w) => `<li class="po-wrong-item">
              <strong class="po-mono">[${esc(w.id)}]</strong> ${esc(w.label)}
              ${w.note ? `<div class="po-muted" style="margin-top:4px">${esc(w.note)}</div>` : ""}
            </li>`).join("")}
          </ul>` : `<div class="po-notice">${ico("bookmark")}<span>此報告目前未附加逐題錯題清單，可依上方弱點課題搭配題庫組卷（硬鎖 ≤${HARD_CAP_QS} 題）。</span></div>`}
        </div>
        <div class="po-modal-foot">
          <button type="button" class="po-btn po-btn-brand" data-action="close-modal">關閉</button>
        </div>
      `,
    });
  }

  /* ------------------------------------------------------------------
   * 插槽 2：papers-builder（TA 出題進度中心 + 真題庫組卷）
   * ------------------------------------------------------------------ */
  function renderQueueBBody(canWrite) {
    const queueB = getCycleRows().filter((c) => c.ready || c.approaching);
    if (!queueB.length) {
      return `<tr><td colspan="6" class="po-empty">目前無滿 5 堂或接近 5 堂的待總結項目。</td></tr>`;
    }
    return queueB.map((c) => {
      const statusBadge = c.ready
        ? (c.summaryDone
          ? `<span class="po-badge po-badge-ok">${ico("check")} 已產出總結</span>`
          : `<span class="po-badge po-badge-warn">${ico("clock")} 待總結</span>`)
        : `<span class="po-badge po-badge-info">${ico("clock")} 距總結差 1 堂</span>`;
      const actionHtml = c.ready
        ? (canWrite
          ? `<button type="button" class="po-btn ${c.summaryDone ? "" : "po-btn-brand"} po-btn-compact" data-po-action="toggle-cycle-summary" data-ckey="${esc(c.key)}">${c.summaryDone ? "撤回待總結" : "標記已產出總結"}</button>`
          : `<span class="po-muted">唯讀檢視</span>`)
        : `<span class="po-muted">預計下堂觸發</span>`;

      return `<tr class="${c.ready && !c.summaryDone ? "is-ready" : ""}">
        <td class="po-nowrap">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:nowrap">
            <span class="po-code-chip">${esc(c.code)}</span>
            <strong>${esc(c.name)}</strong>
            <span class="po-muted">${esc(c.grade)}</span>
          </div>
        </td>
        <td><span class="po-badge ${subjectBadgeCls(c.subj)}">${esc(c.subj)}</span></td>
        <td><span class="po-badge po-badge-gold">${esc(c.moi)}</span></td>
        <td class="po-mono"><strong>${c.done}</strong> 堂（${c.ready ? "5/5" : c.mod + "/5"}）</td>
        <td>${statusBadge}</td>
        <td>${actionHtml}</td>
      </tr>`;
    }).join("");
  }

  function updateBridgeAndKpis(el) {
    const plat = P();
    const db = plat.getDB();
    const reports = Array.isArray(db.reports) ? db.reports : [];
    const pendingPractice = reports.filter((r) => !r.paperSentAt).length;
    const sentPractice = reports.filter((r) => Boolean(r.paperSentAt)).length;
    const readyPending = getCycleRows().filter((c) => c.ready && !c.summaryDone).length;
    const basketCount = getBasketList().length;
    const weakCount = getWeaknessList().length;

    const k1 = el.querySelector("#po-kpi-pending");
    const k2 = el.querySelector("#po-kpi-sent");
    const k3 = el.querySelector("#po-kpi-cycle");
    const k4 = el.querySelector("#po-kpi-bridge");
    const bWeak = el.querySelector("#po-bridge-weak");
    const bBasket = el.querySelector("#po-bridge-basket");
    if (k1) k1.textContent = String(pendingPractice);
    if (k2) k2.textContent = String(sentPractice);
    if (k3) k3.textContent = String(readyPending);
    if (k4) k4.innerHTML = `<span class="po-mono">${basketCount}/${HARD_CAP_QS}</span><span class="po-kpi-sub">弱點 ${weakCount}</span>`;
    if (bWeak) bWeak.textContent = String(weakCount);
    if (bBasket) bBasket.textContent = `${basketCount}/${HARD_CAP_QS}`;
  }

  function mountQuestionHub(hostEl) {
    if (!hostEl) return;
    destroyHub();
    if (!window.ASAQuestionHub || typeof window.ASAQuestionHub.mount !== "function") {
      hostEl.innerHTML = `<div class="po-notice po-notice-warn">${ico("warn")}<span>真題庫元件尚未載入，請確認本地伺服器正在運行後重新整理。</span></div>`;
      return;
    }
    try {
      hubInstance = window.ASAQuestionHub.mount(hostEl, {
        mode: "ta",
        dataBase: "../shared/data",
        platformUrl: "./index.html",
        uiLang: "zh-Hant",
      });
    } catch (err) {
      hubInstance = null;
      hostEl.innerHTML = `<div class="po-notice po-notice-warn">${ico("warn")}<span>真題庫掛載失敗：${esc(err && err.message ? err.message : String(err))}</span></div>`;
    }
  }

  function bindBridgeStoreSync(slotEl) {
    const st = getStoreSafe();
    if (!st || typeof st.subscribe !== "function") return;
    clearStoreListeners();
    const syncFn = () => {
      if (!slotEl || !document.body.contains(slotEl)) return;
      updateBridgeAndKpis(slotEl);
    };
    storeUnsubs.push(st.subscribe("weakness", syncFn));
    storeUnsubs.push(st.subscribe("basket", syncFn));
  }

  function renderPapersSlot(el, plat) {
    if (!el || !plat) return;
    destroyHub();

    const canWrite = el.getAttribute("data-can-write") === "true" && plat.getActiveView() === "ta";
    const db = plat.getDB();
    const reports = Array.isArray(db.reports) ? db.reports : [];
    const lessons = Array.isArray(db.lessons) ? db.lessons : [];
    const pendingPractice = reports.filter((r) => !r.paperSentAt).length;
    const sentPractice = reports.filter((r) => Boolean(r.paperSentAt)).length;
    const cycleRows = getCycleRows();
    const readyPending = cycleRows.filter((c) => c.ready && !c.summaryDone).length;
    const basketCount = getBasketList().length;
    const weakCount = getWeaknessList().length;
    const disAttr = canWrite ? "" : ' disabled aria-disabled="true"';

    const queueARows = reports.length ? reports.map((r) => {
      const lesson = lessons.find((l) => l.id === r.lid) || null;
      const st = plat.userById(r.sid);
      const subj = (lesson && lesson.subj) || r.subj || "數學";
      const moi = ((lesson && lesson.moi) || r.moi || "CMI") === "EMI" ? "EMI" : "CMI";
      const qs = clampQs(r.practiceQs);
      const wrongCount = extractWrongItems(r).length;
      const weakSummary = Array.isArray(r.topics) && r.topics.length
        ? r.topics.map((tp) => `${esc(tp.zh || tp.en)} (${esc(tp.score)}/5)`).join("、")
        : esc(r.summary || "待補充課題");

      return `<tr>
        <td><span class="po-code-chip">${esc(r.id)}</span></td>
        <td>
          <strong>${esc((st && st.name) || r.sid)}</strong>
          <div class="po-muted">${esc((st && st.code) || r.sid)} · ${esc(subj)}</div>
        </td>
        <td><span class="po-badge po-badge-gold">${esc(moi)}</span></td>
        <td>
          <div class="po-weak-snippet">${weakSummary}</div>
          ${wrongCount ? `<div style="margin-top:4px"><span class="po-badge po-badge-warn">含錯題 ${wrongCount} 條</span></div>` : ""}
        </td>
        <td class="po-mono">≤${qs} 題</td>
        <td>${r.paperSentAt
          ? `<span class="po-badge po-badge-ok">${ico("check")} 已產出</span>`
          : `<span class="po-badge po-badge-warn">${ico("clock")} 待出題</span>`}</td>
        <td>
          <div class="po-row-actions">
            <button type="button" class="po-btn po-btn-compact" data-po-action="view-weakness" data-rid="${esc(r.id)}">${ico("eye")} 查看弱點與錯題</button>
            ${canWrite
              ? `<button type="button" class="po-btn ${r.paperSentAt ? "" : "po-btn-brand"} po-btn-compact" data-action="toggle-paper-sent" data-rid="${esc(r.id)}">${r.paperSentAt ? "撤回待出題" : "標記已產出"}</button>`
              : `<span class="po-muted">唯讀</span>`}
          </div>
        </td>
      </tr>`;
    }).join("") : `<tr><td colspan="7" class="po-empty">目前暫無課後報告紀錄。</td></tr>`;

    el.innerHTML = `<div class="po-shell po-papers-shell">
      ${!canWrite ? `<div class="po-notice po-notice-warn">${ico("lock")}<span>目前為唯讀檢視模式：可預覽每日出題包並瀏覽 3,410 道真實題庫；如需執行導出或標記狀態，請切換至 TA 身分操作。</span></div>` : ""}

      <div class="po-kpi-grid">
        <div class="po-kpi-card is-warn" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">待出課後練習</span>
            <span class="po-kpi-ico">${ico("clock")}</span>
          </div>
          <div class="po-kpi-val is-warn" id="po-kpi-pending">${pendingPractice}</div>
          <div class="po-kpi-hint">隊列 A 待處理項目</div>
        </div>
        <div class="po-kpi-card is-ok" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">已產出練習</span>
            <span class="po-kpi-ico">${ico("check")}</span>
          </div>
          <div class="po-kpi-val is-ok" id="po-kpi-sent">${sentPractice}</div>
          <div class="po-kpi-hint">已完成交付覆核</div>
        </div>
        <div class="po-kpi-card is-accent" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">滿 5 堂待總結</span>
            <span class="po-kpi-ico">${ico("layers")}</span>
          </div>
          <div class="po-kpi-val" id="po-kpi-cycle">${readyPending}</div>
          <div class="po-kpi-hint">按學生 × 科目獨立計算</div>
        </div>
        <div class="po-kpi-card is-optic" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">官網組卷籃 / 弱點</span>
            <span class="po-kpi-ico">${ico("basket")}</span>
          </div>
          <div class="po-kpi-val" id="po-kpi-bridge"><span class="po-mono">${basketCount}/${HARD_CAP_QS}</span><span class="po-kpi-sub">弱點 ${weakCount}</span></div>
          <div class="po-kpi-hint">跨端實時同步（組卷 ≤${HARD_CAP_QS} 題）</div>
        </div>
      </div>

      <section class="po-pack-bar" aria-label="每日出題包工具欄">
        <div class="po-pack-info">
          <div class="po-pack-title-row">
            <h2 class="po-pack-title">每日出題包工作台</h2>
            <span class="po-badge po-badge-gold">CMI / EMI 獨立標籤</span>
            <span class="po-badge po-badge-brand">硬鎖 ≤${HARD_CAP_QS} 題</span>
          </div>
          <div class="po-pack-meta">自動彙總所有「待出課後練習」與「滿 5 堂待總結」，並自動納入已附帶的課後練習錯題清單。</div>
        </div>
        <div class="po-pack-actions">
          <button type="button" class="po-btn po-btn-brand" data-po-action="pack-preview">${ico("eye")} 先預覽</button>
          <button type="button" class="po-btn" data-po-action="pack-copy-direct"${disAttr}>${ico("copy")} 複製全部</button>
          <button type="button" class="po-btn" data-po-action="pack-dl-txt-direct"${disAttr}>${ico("download")} 下載 .txt</button>
          <button type="button" class="po-btn" data-po-action="pack-dl-json-direct"${disAttr}>${ico("download")} 下載 .json</button>
        </div>
      </section>

      <section class="po-card">
        <div class="po-card-head">
          <div class="po-card-head-main">
            <h2 class="po-card-title">${ico("file")} 隊列 A · 每堂課後精練報告</h2>
            <p class="po-card-desc">核對雙語弱點與錯題清單後，依學生該科語言版本（CMI / EMI）產出 ≤${HARD_CAP_QS} 題精練卷並標記狀態。</p>
          </div>
          <span class="po-badge po-badge-gold">示範數據</span>
        </div>
        <div class="po-table-wrap">
          <table class="po-table">
            <thead>
              <tr>
                <th>報告編號</th>
                <th>學生 / 科目</th>
                <th>語言版本</th>
                <th>弱點摘要</th>
                <th>建議題數</th>
                <th>狀態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>${queueARows}</tbody>
          </table>
        </div>
      </section>

      <section class="po-card">
        <div class="po-card-head">
          <div class="po-card-head-main">
            <h2 class="po-card-title">${ico("layers")} 隊列 B · 五堂週期總結隊列</h2>
            <p class="po-card-desc">列出所有已滿 5 堂或即將滿 5 堂（第 4 堂）的「學生 × 科目」項目，不同科目各自獨立計算。</p>
          </div>
          <span class="po-badge po-badge-optic">獨立週期追蹤</span>
        </div>
        <div class="po-table-wrap">
          <table class="po-table">
            <thead>
              <tr>
                <th>學生</th>
                <th>科目</th>
                <th>語言版本</th>
                <th>已完堂數</th>
                <th>總結狀態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="po-queue-b-body">${renderQueueBBody(canWrite)}</tbody>
          </table>
        </div>
      </section>

      <section class="po-card">
        <div class="po-card-head">
          <div class="po-card-head-main">
            <h2 class="po-card-title">${ico("compass")} 真實題庫與精練組卷（3,410 雙語真題）</h2>
            <p class="po-card-desc">直連共享題庫 <span class="po-mono">shared/data/</span>，支援雙語切換、難度篩選與 ≤${HARD_CAP_QS} 題組卷抽屜。</p>
          </div>
          <button type="button" class="po-btn po-btn-compact" id="po-qh-toggle" data-po-action="toggle-qh" aria-expanded="${hubExpanded ? "true" : "false"}">
            ${ico(hubExpanded ? "chevronUp" : "chevronDown")} ${hubExpanded ? "收起題庫" : "展開題庫"}
          </button>
        </div>

        <div class="po-bridge-bar">
          <div class="po-bridge-main">
            <h3 class="po-bridge-title">${ico("bookmark")} 跨端官網同步橋接</h3>
            <div class="po-bridge-stats">
              <span class="po-badge po-badge-brand">弱點書籤數：<strong id="po-bridge-weak" class="po-mono" style="margin-left:3px">${weakCount}</strong></span>
              <span class="po-badge po-badge-gold">組卷籃題數：<strong id="po-bridge-basket" class="po-mono" style="margin-left:3px">${basketCount}/${HARD_CAP_QS}</strong></span>
              <span class="po-muted">${canWrite ? "可一鍵開啟組卷抽屜並匯出精練包。" : "唯讀瀏覽模式：請切換至 TA 執行正式出題標記。"}</span>
            </div>
          </div>
          <div class="po-bridge-actions">
            <button type="button" class="po-btn po-btn-accent" data-po-action="open-hub-drawer">${ico("basket")} 讀取官網弱點並組卷</button>
          </div>
        </div>

        <div id="po-qh-host" class="po-qh-host"${hubExpanded ? "" : " hidden"}></div>
      </section>

      ${buildAIEntryMarkup(true)}
    </div>`;

    const qhHost = el.querySelector("#po-qh-host");
    if (hubExpanded && qhHost) {
      mountQuestionHub(qhHost);
    }
    bindBridgeStoreSync(el);

    if (!el.dataset.poPapersBound) {
      el.dataset.poPapersBound = "1";
      el.addEventListener("click", (ev) => {
        const curPlat = P();
        if (!curPlat) return;
        const curCanWrite = el.getAttribute("data-can-write") === "true" && curPlat.getActiveView() === "ta";
        const btn = ev.target.closest("[data-po-action]");
        if (!btn || btn.disabled) return;
        const act = btn.getAttribute("data-po-action");

        if (act === "pack-preview") {
          openPackPreviewModal(curCanWrite);
          return;
        }
        if (act === "pack-copy-direct" && curCanWrite) {
          copyText(buildDailyPack().txt, "已複製全部每日出題包");
          return;
        }
        if (act === "pack-dl-txt-direct" && curCanWrite) {
          downloadFile(`asa-daily-pack-${todayISO()}.txt`, buildDailyPack().txt, "text/plain;charset=utf-8");
          toast("已下載每日出題包 .txt", "ok");
          return;
        }
        if (act === "pack-dl-json-direct" && curCanWrite) {
          const jsonStr = JSON.stringify(buildDailyPack().json, null, 2);
          downloadFile(`asa-daily-pack-${todayISO()}.json`, jsonStr, "application/json;charset=utf-8");
          toast("已下載每日出題包 .json", "ok");
          return;
        }
        if (act === "view-weakness") {
          openWeaknessDetailModal(btn.getAttribute("data-rid"));
          return;
        }
        if (act === "toggle-cycle-summary" && curCanWrite) {
          const key = btn.getAttribute("data-ckey");
          if (!key) return;
          const targetDb = curPlat.getDB();
          const storeMap = ensureCycleSummaryStore(targetDb);
          if (isCycleSummaryDone(storeMap[key])) {
            delete storeMap[key];
            toast("已撤回為待總結狀態", "ok");
          } else {
            storeMap[key] = nowStamp();
            toast("已標記五堂總結產出完成", "ok");
          }
          curPlat.saveDB();
          const tbody = el.querySelector("#po-queue-b-body");
          if (tbody) tbody.innerHTML = renderQueueBBody(curCanWrite);
          updateBridgeAndKpis(el);
          return;
        }
        if (act === "toggle-qh") {
          hubExpanded = !hubExpanded;
          const host = el.querySelector("#po-qh-host");
          if (host) {
            host.hidden = !hubExpanded;
            if (hubExpanded) mountQuestionHub(host);
            else destroyHub();
          }
          btn.setAttribute("aria-expanded", hubExpanded ? "true" : "false");
          btn.innerHTML = `${ico(hubExpanded ? "chevronUp" : "chevronDown")} ${hubExpanded ? "收起題庫" : "展開題庫"}`;
          if (hubExpanded) bindBridgeStoreSync(el);
          return;
        }
        if (act === "open-hub-drawer") {
          const host = el.querySelector("#po-qh-host");
          if (!hubExpanded && host) {
            hubExpanded = true;
            host.hidden = false;
            const toggleBtn = el.querySelector("#po-qh-toggle");
            if (toggleBtn) {
              toggleBtn.setAttribute("aria-expanded", "true");
              toggleBtn.innerHTML = `${ico("chevronUp")} 收起題庫`;
            }
            mountQuestionHub(host);
            bindBridgeStoreSync(el);
          }
          if (hubInstance && typeof hubInstance.openDrawer === "function") {
            hubInstance.openDrawer();
          } else {
            toast("真題庫正在初始化，請稍後再試", "warn");
          }
        }
      });
    }
  }

  /* ------------------------------------------------------------------
   * 插槽 3：cycles-summary（五堂週期獨立進度）
   * ------------------------------------------------------------------ */
  function filterCycleRows(rows) {
    const q = cyclesFilter.search.trim().toLowerCase();
    return rows.filter((r) => {
      if (cyclesFilter.subj !== "all" && r.subj !== cyclesFilter.subj) return false;
      if (cyclesFilter.bucket === "zero" && r.done !== 0) return false;
      if (cyclesFilter.bucket === "mid" && !(r.done >= 1 && r.done <= 4)) return false;
      if (cyclesFilter.bucket === "ge5" && !(r.done >= 5)) return false;
      if (cyclesFilter.bucket === "ready_pending" && !(r.ready && !r.summaryDone)) return false;
      if (q) {
        const hay = `${r.code} ${r.name} ${r.subj} ${r.moi} ${r.grade}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderCycleSlotsVisual(row) {
    let pips = "";
    for (let i = 1; i <= 5; i += 1) {
      let cls = "";
      if (i <= row.filledSlots) {
        cls = row.ready ? " is-ready" : (row.approaching ? " is-approaching" : " is-filled");
      }
      pips += `<span class="po-slot-pip${cls}"></span>`;
    }
    const label = row.ready ? "5 / 5 堂" : `${row.mod} / 5 堂`;
    return `<div class="po-cycle-cell" aria-label="當前週期 ${label}">
      <div class="po-slots" aria-hidden="true">${pips}</div>
      <span class="po-slot-caption">${label}</span>
    </div>`;
  }

  function renderCyclesTableBody(rows, showProfileBtn) {
    if (!rows.length) {
      return `<tr><td colspan="${showProfileBtn ? 8 : 7}" class="po-empty">找不到符合篩選條件的週期項目。</td></tr>`;
    }
    return rows.map((r) => {
      let badge = `<span class="po-badge">${ico("clock")} 尚未開課</span>`;
      if (r.ready) {
        badge = r.summaryDone
          ? `<span class="po-badge po-badge-ok">${ico("check")} 滿 5 堂 · 已出總結</span>`
          : `<span class="po-badge po-badge-warn">${ico("warn")} 滿 5 堂 · 須出總結</span>`;
      } else if (r.done > 0) {
        badge = `<span class="po-badge po-badge-info">${ico("clock")} 進行中</span>` +
          (r.approaching ? ` <span class="po-badge po-badge-gold">差 1 堂滿 5</span>` : "");
      }

      return `<tr class="${r.ready && !r.summaryDone ? "is-ready" : ""}">
        <td class="po-nowrap"><span class="po-code-chip">${esc(r.code)}</span></td>
        <td class="po-nowrap"><strong>${esc(r.name)}</strong><div class="po-muted">${esc(r.grade)}</div></td>
        <td><span class="po-badge ${subjectBadgeCls(r.subj)}">${esc(r.subj)}</span></td>
        <td><span class="po-badge po-badge-gold">${esc(r.moi)}</span></td>
        <td class="po-mono"><strong>${r.done}</strong> 堂</td>
        <td>${renderCycleSlotsVisual(r)}</td>
        <td><div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center">${badge}</div></td>
        ${showProfileBtn
          ? `<td><button type="button" class="po-btn po-btn-compact" data-action="open-student-profile" data-sid="${esc(r.sid)}">${ico("user")} 學生檔案</button></td>`
          : ""}
      </tr>`;
    }).join("");
  }

  function renderCyclesSlot(el, plat) {
    if (!el || !plat) return;
    const isAdminView = plat.getActiveView() === "admin" && Boolean(plat.getCurrentUser()?.roles?.includes("admin"));
    const allRows = getCycleRows();
    const filtered = filterCycleRows(allRows);
    const readyCount = allRows.filter((r) => r.ready && !r.summaryDone).length;

    el.innerHTML = `<div class="po-shell">
      <section class="po-card">
        <div class="po-card-head">
          <div class="po-card-head-main">
            <h2 class="po-card-title">${ico("layers")} 五堂週期總結（按「學生 × 科目」獨立計算）</h2>
            <p class="po-card-desc">同一學生的不同科目（例如數學與 M1）各自獨立累計已完堂數與週期槽，互不拖累。</p>
          </div>
          <div class="po-head-actions">
            <span class="po-badge ${readyCount ? "po-badge-warn" : "po-badge-ok"}">${ico(readyCount ? "warn" : "check")} 待總結 ${readyCount} 項</span>
            <span class="po-badge po-badge-gold">示範數據</span>
          </div>
        </div>

        <div class="po-filter-bar">
          <div class="po-field po-field-grow">
            <label for="po-cyc-search">搜尋姓名或學號</label>
            <input id="po-cyc-search" class="po-input" type="search" value="${esc(cyclesFilter.search)}" placeholder="輸入姓名或 ASA-S- 學號…">
          </div>
          <div class="po-field">
            <label for="po-cyc-subj">科目</label>
            <select id="po-cyc-subj" class="po-select">
              <option value="all"${cyclesFilter.subj === "all" ? " selected" : ""}>全部科目</option>
              <option value="數學"${cyclesFilter.subj === "數學" ? " selected" : ""}>數學</option>
              <option value="M1"${cyclesFilter.subj === "M1" ? " selected" : ""}>M1</option>
              <option value="M2"${cyclesFilter.subj === "M2" ? " selected" : ""}>M2</option>
            </select>
          </div>
          <div class="po-field">
            <label for="po-cyc-bucket">已完成堂數</label>
            <select id="po-cyc-bucket" class="po-select">
              <option value="all"${cyclesFilter.bucket === "all" ? " selected" : ""}>全部</option>
              <option value="zero"${cyclesFilter.bucket === "zero" ? " selected" : ""}>0 堂</option>
              <option value="mid"${cyclesFilter.bucket === "mid" ? " selected" : ""}>1–4 堂</option>
              <option value="ge5"${cyclesFilter.bucket === "ge5" ? " selected" : ""}>≥5 堂</option>
              <option value="ready_pending"${cyclesFilter.bucket === "ready_pending" ? " selected" : ""}>已滿 5 堂待總結</option>
            </select>
          </div>
          <button type="button" class="po-btn" data-po-action="cyc-reset">${ico("refresh")} 重置</button>
        </div>

        <div style="margin-bottom:10px" class="po-muted" id="po-cyc-count">顯示 ${filtered.length} / ${allRows.length} 個「學生 × 科目」週期項</div>

        <div class="po-table-wrap">
          <table class="po-table">
            <thead>
              <tr>
                <th>學號</th>
                <th>學生</th>
                <th>科目</th>
                <th>獨立 MOI</th>
                <th>已完堂數</th>
                <th>五堂週期槽</th>
                <th>狀態</th>
                ${isAdminView ? "<th>操作</th>" : ""}
              </tr>
            </thead>
            <tbody id="po-cyc-tbody">${renderCyclesTableBody(filtered, isAdminView)}</tbody>
          </table>
        </div>
      </section>
    </div>`;

    if (!el.dataset.poCyclesBound) {
      el.dataset.poCyclesBound = "1";
      const refreshRows = () => {
        const curPlat = P();
        if (!curPlat) return;
        const curAdmin = curPlat.getActiveView() === "admin" && Boolean(curPlat.getCurrentUser()?.roles?.includes("admin"));
        const nextAll = getCycleRows();
        const nextFiltered = filterCycleRows(nextAll);
        const tbody = el.querySelector("#po-cyc-tbody");
        const cnt = el.querySelector("#po-cyc-count");
        if (tbody) tbody.innerHTML = renderCyclesTableBody(nextFiltered, curAdmin);
        if (cnt) cnt.textContent = `顯示 ${nextFiltered.length} / ${nextAll.length} 個「學生 × 科目」週期項`;
      };

      el.addEventListener("input", (ev) => {
        if (ev.target && ev.target.id === "po-cyc-search") {
          cyclesFilter.search = ev.target.value || "";
          refreshRows();
        }
      });
      el.addEventListener("change", (ev) => {
        const t = ev.target;
        if (!t) return;
        if (t.id === "po-cyc-subj") {
          cyclesFilter.subj = t.value || "all";
          refreshRows();
        } else if (t.id === "po-cyc-bucket") {
          cyclesFilter.bucket = t.value || "all";
          refreshRows();
        }
      });
      el.addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-po-action='cyc-reset']");
        if (!btn) return;
        cyclesFilter = { search: "", subj: "all", bucket: "all" };
        const sEl = el.querySelector("#po-cyc-search");
        const subEl = el.querySelector("#po-cyc-subj");
        const bEl = el.querySelector("#po-cyc-bucket");
        if (sEl) sEl.value = "";
        if (subEl) subEl.value = "all";
        if (bEl) bEl.value = "all";
        refreshRows();
      });
    }
  }

  /* ------------------------------------------------------------------
   * 插槽 4：finance-settlement（70/30 自動財務結算，嚴格僅限管理員）
   * ------------------------------------------------------------------ */
  function isAdminAuthorized() {
    const plat = P();
    if (!plat) return false;
    return plat.getActiveView() === "admin" && Boolean(plat.getCurrentUser()?.roles?.includes("admin"));
  }

  function calcSplit(lesson) {
    const fee = Math.round(Number(lesson.fee || 0));
    const share = Number(lesson.teacherShare !== undefined ? lesson.teacherShare : 0.70);
    const tutorAmt = Math.round(fee * share);
    const platformAmt = fee - tutorAmt;
    return { fee, tutorAmt, platformAmt, share };
  }

  function csvCell(val) {
    let s = String(val === null || val === undefined ? "" : val);
    if (/^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function renderFinanceSlot(el, plat) {
    if (!el) return;
    if (!plat || plat.getActiveView() !== "admin" || !plat.getCurrentUser()?.roles?.includes("admin")) {
      el.innerHTML = "";
      return;
    }

    const db = plat.getDB();
    const lessons = Array.isArray(db.lessons) ? db.lessons : [];
    const irLimit = Number(plat.IR56M_LIMIT || 25000);
    const tutors = typeof plat.teachers === "function" ? plat.teachers() : [];

    const monthSet = new Set();
    lessons.forEach((l) => {
      if (typeof l.dateISO === "string" && l.dateISO.length >= 7) {
        monthSet.add(l.dateISO.slice(0, 7));
      }
    });
    const months = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
    if (financeFilter.month !== "all" && !months.includes(financeFilter.month)) {
      financeFilter.month = "all";
    }

    const activeYear = financeFilter.month !== "all"
      ? financeFilter.month.slice(0, 4)
      : todayISO().slice(0, 4);

    const inMonth = lessons.filter((l) =>
      financeFilter.month === "all" || (typeof l.dateISO === "string" && l.dateISO.startsWith(financeFilter.month))
    );

    const eligible = inMonth.filter((l) => l.status === "reported" || l.status === "settled");
    const held = inMonth.filter((l) => l.status === "completed");

    const totalFee = eligible.reduce((sum, l) => sum + calcSplit(l).fee, 0);
    const totalTutor = eligible.reduce((sum, l) => sum + calcSplit(l).tutorAmt, 0);
    const totalPlatform = totalFee - totalTutor;
    const heldFee = held.reduce((sum, l) => sum + calcSplit(l).fee, 0);

    const statusCounts = {
      all: inMonth.length,
      completed: inMonth.filter((l) => l.status === "completed").length,
      reported: inMonth.filter((l) => l.status === "reported").length,
      settled: inMonth.filter((l) => l.status === "settled").length,
    };

    const filteredLessons = inMonth
      .filter((l) => financeFilter.status === "all" || l.status === financeFilter.status)
      .sort((a, b) => String(b.dateISO || "").localeCompare(String(a.dateISO || "")));

    const tutorRowsHtml = tutors.map((tu) => {
      const mEligible = eligible.filter((l) => l.tid === tu.id);
      const mHeld = held.filter((l) => l.tid === tu.id);
      const mAmt = mEligible.reduce((sum, l) => sum + calcSplit(l).tutorAmt, 0);
      const yEligible = lessons.filter(
        (l) => l.tid === tu.id && (l.status === "reported" || l.status === "settled") &&
          String(l.dateISO || "").startsWith(activeYear)
      );
      const yAmt = yEligible.reduce((sum, l) => sum + calcSplit(l).tutorAmt, 0);
      const pct = Math.min(100, Math.round((yAmt / irLimit) * 100));
      const fillCls = yAmt >= irLimit ? " is-danger" : (pct >= 80 ? " is-warn" : "");
      const badge = yAmt >= irLimit
        ? `<span class="po-badge po-badge-danger">${ico("warn")} ≥ HK$${irLimit.toLocaleString()} · 須申報 IR56M</span>`
        : (pct >= 80
          ? `<span class="po-badge po-badge-warn">${ico("warn")} 接近門檻 (${pct}%)</span>`
          : `<span class="po-badge po-badge-ok">${ico("check")} 未達門檻 · 安全</span>`);

      return `<tr>
        <td class="po-nowrap"><span class="po-code-chip">${esc(tu.tutorCode || tu.code)}</span></td>
        <td class="po-nowrap"><strong>${esc(tu.name)}</strong></td>
        <td class="po-mono">${mEligible.length} 堂</td>
        <td class="po-mono">${mHeld.length} 堂</td>
        <td class="po-mono"><strong>HK$${mAmt.toLocaleString()}</strong></td>
        <td>
          <div class="po-progress-cell">
            <div class="po-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${irLimit}" aria-valuenow="${yAmt}">
              <div class="po-progress-fill${fillCls}" style="width:${pct}%"></div>
            </div>
            <div class="po-progress-meta">
              <span>${activeYear} 累計 HK$${yAmt.toLocaleString()}</span>
              <span>${pct}%</span>
            </div>
          </div>
        </td>
        <td>${badge}</td>
      </tr>`;
    }).join("");

    const lessonRowsHtml = filteredLessons.length ? filteredLessons.map((l) => {
      const { fee, tutorAmt, platformAmt } = calcSplit(l);
      const st = plat.userById(l.sid);
      const tu = plat.userById(l.tid);
      const msBadge = l.msAttached
        ? `<span class="po-badge po-badge-ok">${ico("check")} 已附詳解</span>`
        : (l.status === "scheduled"
          ? `<span class="po-badge">課後必交</span>`
          : `<span class="po-badge po-badge-danger">${ico("warn")} 未附詳解</span>`);

      let stateHtml = plat.lessonStatusBadge ? plat.lessonStatusBadge(l.status, l.overdue) : esc(l.status);
      let opHtml = `<span class="po-muted">—</span>`;
      if (l.status === "reported") {
        opHtml = `<button type="button" class="po-btn po-btn-ok po-btn-compact" data-po-action="settle-lesson" data-lid="${esc(l.id)}">${ico("check")} 標記已結算</button>`;
      } else if (l.status === "settled") {
        opHtml = `<span class="po-badge po-badge-ok">${ico("check")} 已完成結算</span>`;
      } else if (l.status === "completed") {
        opHtml = `<span class="po-muted">待交報告與 MS</span>`;
      } else {
        opHtml = `<span class="po-muted">尚未完課</span>`;
      }

      return `<tr class="${l.status === "completed" ? "is-held" : ""}">
        <td class="po-nowrap"><span class="po-code-chip">${esc(l.id)}</span></td>
        <td class="po-mono po-nowrap">${esc(l.dateISO)}</td>
        <td class="po-nowrap">${esc((st && st.name) || l.sid)}</td>
        <td class="po-nowrap">${esc((tu && tu.name) || l.tid)}</td>
        <td class="po-mono">HK$${fee.toLocaleString()}</td>
        <td class="po-mono">HK$${tutorAmt.toLocaleString()}</td>
        <td class="po-mono">HK$${platformAmt.toLocaleString()}</td>
        <td>${msBadge}</td>
        <td>${stateHtml}</td>
        <td>${opHtml}</td>
      </tr>`;
    }).join("") : `<tr><td colspan="10" class="po-empty">當前篩選條件下無課堂結算明細。</td></tr>`;

    el.innerHTML = `<div class="po-shell">
      <div class="po-kpi-grid">
        <div class="po-kpi-card" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">總流水（已達標）</span>
            <span class="po-kpi-ico">${ico("banknote")}</span>
          </div>
          <div class="po-kpi-val">HK$${totalFee.toLocaleString()}</div>
          <div class="po-kpi-hint">共 ${eligible.length} 堂 · 已附報告與 MS</div>
        </div>
        <div class="po-kpi-card is-optic" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">導師應付（70%）</span>
            <span class="po-kpi-ico">${ico("chart")}</span>
          </div>
          <div class="po-kpi-val">HK$${totalTutor.toLocaleString()}</div>
          <div class="po-kpi-hint">共 ${eligible.length} 堂 · 按實收分成比例計</div>
        </div>
        <div class="po-kpi-card is-ok" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">平台留存（30%）</span>
            <span class="po-kpi-ico">${ico("shield")}</span>
          </div>
          <div class="po-kpi-val is-ok">HK$${totalPlatform.toLocaleString()}</div>
          <div class="po-kpi-hint">共 ${eligible.length} 堂 · 教研與營運留存</div>
        </div>
        <div class="po-kpi-card is-warn" data-glass-interactive>
          <div class="po-kpi-top">
            <span class="po-kpi-label">暫緩入帳（逾期/未交報告）</span>
            <span class="po-kpi-ico">${ico("warn")}</span>
          </div>
          <div class="po-kpi-val is-warn">HK$${heldFee.toLocaleString()}</div>
          <div class="po-kpi-hint">共 ${held.length} 堂 · 補交報告後解鎖</div>
        </div>
      </div>

      <section class="po-card">
        <div class="po-card-head">
          <div class="po-card-head-main">
            <h2 class="po-card-title">${ico("chart")} 導師月結匯總與 IR56M 年度門檻預警</h2>
            <p class="po-card-desc">自動比對 ${activeYear} 年度累計導師分成與 HK$${irLimit.toLocaleString()} IR56M 申報門檻。</p>
          </div>
          <div class="po-head-actions">
            <div class="po-field" style="min-width:160px">
              <label for="po-fin-month" class="po-visually-hidden">篩選月份</label>
              <select id="po-fin-month" class="po-select" aria-label="篩選月份">
                <option value="all"${financeFilter.month === "all" ? " selected" : ""}>全部月份</option>
                ${months.map((m) => `<option value="${esc(m)}"${financeFilter.month === m ? " selected" : ""}>${esc(m)}</option>`).join("")}
              </select>
            </div>
            <button type="button" class="po-btn po-btn-brand" data-po-action="export-finance-csv">${ico("download")} 匯出對帳 .csv</button>
          </div>
        </div>
        <div class="po-table-wrap">
          <table class="po-table">
            <thead>
              <tr>
                <th>導師編號</th>
                <th>姓名</th>
                <th>已達標堂數</th>
                <th>暫緩堂數</th>
                <th>應付 70%</th>
                <th>年度累計進度（HK$${irLimit.toLocaleString()}）</th>
                <th>IR56M 預警</th>
              </tr>
            </thead>
            <tbody>${tutorRowsHtml}</tbody>
          </table>
        </div>
      </section>

      <section class="po-card">
        <div class="po-card-head">
          <div class="po-card-head-main">
            <h2 class="po-card-title">${ico("banknote")} 逐堂 70/30 結算狀態機</h2>
            <p class="po-card-desc">強制校驗：提交弱點報告與必交詳解（MS）後方可標記已結算並持久化儲存。</p>
          </div>
          <span class="po-badge po-badge-gold">示範數據</span>
        </div>

        <div class="po-pill-group" role="tablist" aria-label="結算狀態篩選" style="margin-bottom:14px">
          ${[
            ["all", "全部"],
            ["completed", "暫緩入帳"],
            ["reported", "已交報告待結"],
            ["settled", "已結算"],
          ].map(([key, label]) => `
            <button type="button" class="po-pill-btn${financeFilter.status === key ? " is-active" : ""}" role="tab" aria-selected="${financeFilter.status === key ? "true" : "false"}" data-po-action="fin-status" data-status="${key}">
              ${label} <span class="po-pill-count">${statusCounts[key]}</span>
            </button>
          `).join("")}
        </div>

        <div class="po-table-wrap">
          <table class="po-table">
            <thead>
              <tr>
                <th>課堂 ID</th>
                <th>日期</th>
                <th>學生</th>
                <th>導師</th>
                <th>實收</th>
                <th>導師 70%</th>
                <th>平台 30%</th>
                <th>詳解 MS</th>
                <th>狀態</th>
                <th>結算操作</th>
              </tr>
            </thead>
            <tbody>${lessonRowsHtml}</tbody>
          </table>
        </div>
      </section>
    </div>`;

    if (!el.dataset.poFinanceBound) {
      el.dataset.poFinanceBound = "1";
      el.addEventListener("change", (ev) => {
        if (!isAdminAuthorized()) return;
        const t = ev.target;
        if (t && t.id === "po-fin-month") {
          financeFilter.month = t.value || "all";
          renderFinanceSlot(el, P());
        }
      });

      el.addEventListener("click", (ev) => {
        if (!isAdminAuthorized()) return;
        const curPlat = P();
        if (!curPlat) return;
        const btn = ev.target.closest("[data-po-action]");
        if (!btn || btn.disabled) return;
        const act = btn.getAttribute("data-po-action");

        if (act === "fin-status") {
          financeFilter.status = btn.getAttribute("data-status") || "all";
          renderFinanceSlot(el, curPlat);
          return;
        }
        if (act === "settle-lesson") {
          const lid = btn.getAttribute("data-lid");
          const targetDb = curPlat.getDB();
          const lesson = (targetDb.lessons || []).find((x) => x.id === lid);
          if (!lesson) return;
          if (lesson.status !== "reported" || !lesson.msAttached) {
            toast("僅限已交報告且附詳解（MS）的課堂可標記結算", "warn");
            return;
          }
          lesson.status = "settled";
          lesson.settledAt = nowStamp();
          curPlat.saveDB();
          toast(`已將課堂 ${lid} 標記為已結算`, "ok");
          renderFinanceSlot(el, curPlat);
          return;
        }
        if (act === "export-finance-csv") {
          const liveDb = curPlat.getDB();
          const liveLessons = Array.isArray(liveDb.lessons) ? liveDb.lessons : [];
          const liveInMonth = liveLessons.filter((l) =>
            financeFilter.month === "all" || (typeof l.dateISO === "string" && l.dateISO.startsWith(financeFilter.month))
          );
          const liveFiltered = liveInMonth
            .filter((l) => financeFilter.status === "all" || l.status === financeFilter.status)
            .sort((a, b) => String(b.dateISO || "").localeCompare(String(a.dateISO || "")));

          const header = ["課堂ID", "日期", "學生", "導師", "科目", "MOI", "實收(HK$)", "導師70%(HK$)", "平台30%(HK$)", "詳解MS", "狀態"];
          const csvLines = [header.map(csvCell).join(",")];
          liveFiltered.forEach((l) => {
            const { fee, tutorAmt, platformAmt } = calcSplit(l);
            const st = curPlat.userById(l.sid);
            const tu = curPlat.userById(l.tid);
            const row = [
              l.id,
              l.dateISO,
              (st && st.name) || l.sid,
              (tu && tu.name) || l.tid,
              l.subj || "",
              l.moi || "",
              fee,
              tutorAmt,
              platformAmt,
              l.msAttached ? "已附詳解" : "未附詳解",
              l.status,
            ];
            csvLines.push(row.map(csvCell).join(","));
          });
          const csvContent = "\uFEFF" + csvLines.join("\r\n");
          const tag = financeFilter.month === "all" ? todayISO() : financeFilter.month;
          downloadFile(`asa-finance-settlement-${tag}.csv`, csvContent, "text/csv;charset=utf-8");
          toast(`已匯出 ${liveFiltered.length} 筆結算對帳 .csv`, "ok");
        }
      });
    }
  }

  /* ------------------------------------------------------------------
   * 註冊插槽與清理鉤子，並導出 window.ASAOps
   * ------------------------------------------------------------------ */
  window.ASAOps = {
    buildDailyPack,
    getCycleRows,
    destroyHub,
  };

  function bootstrap() {
    const plat = P();
    if (!plat || typeof plat.registerSlot !== "function") return;
    if (typeof plat.registerCleanup === "function") {
      plat.registerCleanup("ops-question-hub", destroyHub);
    }
    plat.registerSlot("papers-builder", renderPapersSlot);
    plat.registerSlot("cycles-summary", renderCyclesSlot);
    plat.registerSlot("finance-settlement", renderFinanceSlot);
    plat.registerSlot("teacher-ai-entry", renderTeacherAIEntrySlot);
  }

  bootstrap();
})();
