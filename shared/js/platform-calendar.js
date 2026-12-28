/*!
 * ASA 知星數理（AstraSight Academy）完整月曆預約視圖 + 當日時間軸 + 雙空檔智能排課模組
 * 檔案：shared/js/platform-calendar.js
 * 對外掛載：window.ASACalendar（兼容 Node module.exports 單測）
 * ---------------------------------------------------------------------------
 * 契約 API：
 *   - SLOTS: ['09:00','09:30',...,'21:30','22:00']（27 個端點 / 26 個半小時格）
 *   - toMinutes(hm), fromMinutes(mins)
 *   - validateLesson(draft, lessons, getUserById, excludeLessonId)
 *   - computeFreeWindows(dateISO, tid, sid, lessons, excludeLessonId)
 *   - mount(container, options) -> { destroy, refresh, setSelectedDate, applyPrefill }
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.ASACalendar = api;
  } else if (root) {
    root.ASACalendar = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // ── 常量定義 ──
  const DAY_START_MIN = 9 * 60;   // 540 -> 09:00
  const DAY_END_MIN = 22 * 60;    // 1320 -> 22:00
  const STEP_MIN = 30;
  const MIN_LESSON_MIN = 90;
  const SPAN_MIN = DAY_END_MIN - DAY_START_MIN; // 780
  const TL_CANVAS_PX = 1248; // 13h × 96px/h -> 90m = 144px

  const SLOTS = [];
  for (let m = DAY_START_MIN; m <= DAY_END_MIN; m += STEP_MIN) {
    SLOTS.push(fromMinutes(m));
  }
  const BLOCK_SLOTS = SLOTS.slice(0, -1); // 26 個半小時區間起點（09:00–21:30）
  const START_OPTIONS = SLOTS.slice(0, -3); // 09:00–20:30（確保至少 90 分鐘不越界）
  const END_OPTIONS = SLOTS.slice(3);       // 10:30–22:00

  const SUBJECTS = ['數學', 'M1', 'M2'];
  const MOIS = [
    { value: 'CMI', label: '中數 CMI' },
    { value: 'EMI', label: '英數 EMI' }
  ];
  const MODES = ['線上 1 對 1', '遠程小班', '上門私補'];
  const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
  const WEEKDAYS_FULL_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  // ── 1.5px 線性 SVG 圖標庫（禁用 Emoji 當功能圖標） ──
  const ICONS = {
    chevronLeft: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    chevronRight: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
    calendar: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    clock: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    plus: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    filter: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v5l-4 2v-7L3 5z"/></svg>',
    search: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    checkCircle: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.3 2.3 4.7-5"/></svg>',
    alertTriangle: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    xCircle: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
    info: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>',
    edit: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
    trash: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6"/></svg>',
    fileText: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    shieldCheck: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
    shieldOff: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
    user: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>',
    teacher: '<svg class="asa-cal-icon asa-cal-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/></svg>',
    sparkles: '<svg class="asa-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/></svg>'
  };

  // ── 基礎工具函數 ──
  function toMinutes(hm) {
    if (typeof hm !== 'string') return NaN;
    const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
    if (!match) return NaN;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (!Number.isInteger(h) || !Number.isInteger(m)) return NaN;
    if (h < 0 || h > 24 || m < 0 || m >= 60 || (h === 24 && m > 0)) return NaN;
    return h * 60 + m;
  }

  function fromMinutes(mins) {
    if (typeof mins !== 'number' || !Number.isFinite(mins)) return '';
    const clamped = Math.max(0, Math.min(24 * 60, Math.round(mins)));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function localTodayISO() {
    const d = new Date();
    return formatISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  function isValidISO(iso) {
    return parseISO(iso) !== null;
  }

  function parseISO(iso) {
    if (typeof iso !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return { y, m: mo, d };
  }

  function formatISO(y, m, d) {
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function daysInMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }

  function weekdayOf(y, m, d) {
    return new Date(y, m - 1, d).getDay();
  }

  function shiftMonth(year, month, delta) {
    const total = year * 12 + (month - 1) + delta;
    return { year: Math.floor(total / 12), month: (total % 12 + 12) % 12 + 1 };
  }

  function subjectMeta(subj) {
    if (subj === 'M1') return { cls: 'm1', short: 'M1', label: 'M1' };
    if (subj === 'M2') return { cls: 'm2', short: 'M2', label: 'M2' };
    return { cls: 'core', short: '數', label: '數學' };
  }

  function statusMeta(lesson) {
    const st = lesson && lesson.status;
    if (st === 'completed' && lesson.overdue) {
      return { cls: 'danger', icon: ICONS.alertTriangle, text: '逾期未交報告 (>12h)', overdue: true };
    }
    if (st === 'settled') {
      return { cls: 'ok', icon: ICONS.checkCircle, text: '已結算入帳', overdue: false };
    }
    if (st === 'reported') {
      return { cls: 'info', icon: ICONS.fileText, text: '已交報告+詳解', overdue: false };
    }
    if (st === 'completed') {
      return { cls: 'warn', icon: ICONS.clock, text: '待交報告', overdue: false };
    }
    return { cls: 'brand', icon: ICONS.calendar, text: '待上課', overdue: false };
  }

  function durationLabel(mins) {
    if (!Number.isFinite(mins) || mins <= 0) return '0 小時';
    const hrs = mins / 60;
    return Number.isInteger(hrs) ? `${hrs} 小時` : `${hrs.toFixed(1)} 小時`;
  }

  function buildMonthMatrix(year, month) {
    const firstDow = weekdayOf(year, month, 1);
    const totalDays = daysInMonth(year, month);
    const cellsCount = Math.ceil((firstDow + totalDays) / 7) * 7;
    const prev = shiftMonth(year, month, -1);
    const prevTotal = daysInMonth(prev.year, prev.month);
    const next = shiftMonth(year, month, 1);
    const cells = [];

    for (let i = 0; i < cellsCount; i++) {
      let y = year;
      let m = month;
      let d = 0;
      let outside = false;
      if (i < firstDow) {
        y = prev.year;
        m = prev.month;
        d = prevTotal - firstDow + i + 1;
        outside = true;
      } else if (i >= firstDow + totalDays) {
        y = next.year;
        m = next.month;
        d = i - (firstDow + totalDays) + 1;
        outside = true;
      } else {
        d = i - firstDow + 1;
      }
      cells.push({ iso: formatISO(y, m, d), y, m, d, outside });
    }
    return cells;
  }

  function resolveUserName(getUserById, id) {
    if (!id) return '未選擇';
    const u = typeof getUserById === 'function' ? getUserById(id) : null;
    if (!u) return String(id);
    return u.name || u.code || String(id);
  }

  // ── 核心純函數 1：四重硬防線 + 非阻塞警告（單一真理源） ──
  function validateLesson(draft, lessons, getUserById, excludeLessonId) {
    const d = draft || {};
    const list = Array.isArray(lessons) ? lessons : [];
    const lookup = typeof getUserById === 'function' ? getUserById : () => null;
    const teacher = d.tid ? lookup(d.tid) : null;
    const student = d.sid ? lookup(d.sid) : null;
    const checks = [];

    // 1. 時長與半小時步長檢查
    const startMin = toMinutes(d.start);
    const endMin = toMinutes(d.end);
    const durationMin = endMin - startMin;
    let durOk = true;
    let durMsg = `時長 ${durationMin} 分鐘，符合 ≥ 90 分鐘與半小時步長`;

    if (!Number.isFinite(startMin) || !Number.isFinite(endMin)) {
      durOk = false;
      durMsg = '請選擇有效的開始與結束時間（格式 HH:MM）';
    } else if (startMin % STEP_MIN !== 0 || endMin % STEP_MIN !== 0) {
      durOk = false;
      durMsg = '排課時間須為半小時步長（:00 或 :30）';
    } else if (startMin < DAY_START_MIN || endMin > DAY_END_MIN) {
      durOk = false;
      durMsg = '排課時段須介乎 09:00–22:00 之內';
    } else if (endMin <= startMin) {
      durOk = false;
      durMsg = '結束時間必須晚於開始時間';
    } else if (durationMin < MIN_LESSON_MIN) {
      durOk = false;
      durMsg = `單堂最短時長為 90 分鐘（目前 ${durationMin} 分鐘）`;
    }

    checks.push({
      key: 'duration',
      label: '時長檢查（≥90 分鐘）',
      ok: durOk,
      severity: 'error',
      message: durMsg
    });

    // 2. MOI 語言匹配
    let moiOk = false;
    let moiMsg = '';
    const tName = teacher ? (teacher.name || d.tid) : '所選導師';
    const allowedMoi = teacher && Array.isArray(teacher.moi) ? teacher.moi : [];

    if (!teacher) {
      moiOk = false;
      moiMsg = '尚未選擇有效導師，無法核對 MOI 授權';
    } else if (!d.moi || (d.moi !== 'CMI' && d.moi !== 'EMI')) {
      moiOk = false;
      moiMsg = '請選擇有效的課程版本（CMI 或 EMI）';
    } else if (!allowedMoi.includes(d.moi)) {
      moiOk = false;
      moiMsg = `${tName} 未獲授權教授 ${d.moi} 版本（僅限：${allowedMoi.join(' / ') || '未設定'}）`;
    } else {
      moiOk = true;
      moiMsg = `${tName} 已授權教授 ${d.moi}（可授：${allowedMoi.join(' / ')}）`;
    }

    checks.push({
      key: 'moi',
      label: 'MOI 語言匹配',
      ok: moiOk,
      severity: 'error',
      message: moiMsg
    });

    // 3. SCRC 上門私補權限
    let scrcOk = true;
    let scrcMsg = '';
    if (d.mode === '上門私補') {
      if (!teacher) {
        scrcOk = false;
        scrcMsg = '尚未選擇有效導師，無法核驗 SCRC 權限';
      } else if (!teacher.scrc) {
        scrcOk = false;
        scrcMsg = `${tName} 未完成 SCRC 核驗，嚴禁安排上門私補`;
      } else {
        scrcOk = true;
        scrcMsg = `${tName} 已完成 SCRC 核驗，可排上門私補`;
      }
    } else {
      scrcOk = true;
      scrcMsg = `當前形式為「${d.mode || '線上 1 對 1'}」，符合線上授課規定`;
    }

    checks.push({
      key: 'scrc',
      label: 'SCRC 上門私補權限',
      ok: scrcOk,
      severity: 'error',
      message: scrcMsg
    });

    // 4. 防撞堂重疊（同日內排除 excludeLessonId）
    let clashOk = true;
    let clashMsg = '導師與學生於該時段均無撞堂';

    if (!isValidISO(d.dateISO)) {
      clashOk = false;
      clashMsg = '請選擇有效的排課日期（YYYY-MM-DD）';
    } else if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) {
      clashOk = false;
      clashMsg = '請先修正開始與結束時間以檢查撞堂';
    } else {
      const conflicts = [];
      for (let i = 0; i < list.length; i++) {
        const l = list[i];
        if (!l || l.dateISO !== d.dateISO) continue;
        if (l.status === 'cancelled') continue;
        if (excludeLessonId != null && excludeLessonId !== '' && l.id === excludeLessonId) continue;
        const ls = toMinutes(l.start);
        const le = toMinutes(l.end);
        if (!Number.isFinite(ls) || !Number.isFinite(le)) continue;
        if (!(endMin <= ls || startMin >= le)) {
          const hitTeacher = Boolean(d.tid && l.tid === d.tid);
          const hitStudent = Boolean(d.sid && l.sid === d.sid);
          if (hitTeacher || hitStudent) {
            const who = hitTeacher && hitStudent
              ? '導師與學生'
              : (hitTeacher ? '導師' : '學生');
            conflicts.push(`${who}與 ${l.id || '現有課堂'}（${l.start}–${l.end}）重疊`);
          }
        }
      }
      if (conflicts.length > 0) {
        clashOk = false;
        clashMsg = `撞堂衝突：${conflicts.join('；')}`;
      }
    }

    checks.push({
      key: 'clash',
      label: '防撞堂重疊',
      ok: clashOk,
      severity: 'error',
      message: clashMsg
    });

    // 5. 非阻塞溫馨提示：學生該科目登記 MOI 與表單 MOI 不同
    if (student && Array.isArray(student.subjects) && d.subj && d.moi) {
      const enr = student.subjects.find(item => item && typeof item === 'object' && item.subj === d.subj);
      if (enr && enr.moi && enr.moi !== d.moi) {
        checks.push({
          key: 'student_moi_hint',
          label: '跨語版本提醒（不阻擋）',
          ok: false,
          severity: 'warn',
          message: `提示：${student.name || d.sid} 在「${d.subj}」登記為 ${enr.moi}，與本次選擇 ${d.moi} 不同（如屬跨語試聽或轉軌確認可繼續排課）`
        });
      }
    }

    const errors = checks
      .filter(c => !c.ok && c.severity === 'error')
      .map(c => c.message);
    const warnings = checks
      .filter(c => !c.ok && c.severity === 'warn')
      .map(c => c.message);

    return {
      ok: errors.length === 0,
      checks,
      errors,
      warnings
    };
  }

  // ── 核心純函數 2：計算導師/學生忙碌格與共同可預約連續空檔（>= 90 分鐘） ──
  function computeFreeWindows(dateISO, tid, sid, lessons, excludeLessonId) {
    const list = Array.isArray(lessons) ? lessons : [];
    const teacherBusySet = new Set();
    const studentBusySet = new Set();

    if (isValidISO(dateISO)) {
      for (let i = 0; i < list.length; i++) {
        const l = list[i];
        if (!l || l.dateISO !== dateISO || l.status === 'cancelled') continue;
        if (excludeLessonId != null && excludeLessonId !== '' && l.id === excludeLessonId) continue;
        const ls = toMinutes(l.start);
        const le = toMinutes(l.end);
        if (!Number.isFinite(ls) || !Number.isFinite(le) || le <= ls) continue;
        const matchT = Boolean(tid && l.tid === tid);
        const matchS = Boolean(sid && l.sid === sid);
        if (!matchT && !matchS) continue;

        for (let s = 0; s < BLOCK_SLOTS.length; s++) {
          const hm = BLOCK_SLOTS[s];
          const sm = DAY_START_MIN + s * STEP_MIN;
          const em = sm + STEP_MIN;
          if (!(em <= ls || sm >= le)) {
            if (matchT) teacherBusySet.add(hm);
            if (matchS) studentBusySet.add(hm);
          }
        }
      }
    }

    const teacherBusySlots = BLOCK_SLOTS.filter(hm => teacherBusySet.has(hm));
    const studentBusySlots = BLOCK_SLOTS.filter(hm => studentBusySet.has(hm));

    // 合併雙方皆空閒且連續 >= 90 分鐘的時段
    const commonFreeWindows = [];
    let runStart = null;
    for (let s = 0; s < BLOCK_SLOTS.length; s++) {
      const hm = BLOCK_SLOTS[s];
      const sm = DAY_START_MIN + s * STEP_MIN;
      const isCommonFree = !teacherBusySet.has(hm) && !studentBusySet.has(hm);
      if (isCommonFree) {
        if (runStart === null) runStart = sm;
      } else if (runStart !== null) {
        const dur = sm - runStart;
        if (dur >= MIN_LESSON_MIN) {
          commonFreeWindows.push({ start: fromMinutes(runStart), end: fromMinutes(sm), duration: dur });
        }
        runStart = null;
      }
    }
    if (runStart !== null) {
      const dur = DAY_END_MIN - runStart;
      if (dur >= MIN_LESSON_MIN) {
        commonFreeWindows.push({ start: fromMinutes(runStart), end: fromMinutes(DAY_END_MIN), duration: dur });
      }
    }

    return {
      teacherBusySlots,
      studentBusySlots,
      commonFreeWindows
    };
  }

  // ── 輔助：取得某半小時格的撞堂明細，供 hover title 與點擊提示 ──
  function getSlotConflicts(dateISO, roleKey, userId, slotStart, lessons, excludeLessonId, getUserById) {
    if (!isValidISO(dateISO) || !userId) return [];
    const sm = toMinutes(slotStart);
    const em = sm + STEP_MIN;
    const list = Array.isArray(lessons) ? lessons : [];
    const hits = [];
    for (let i = 0; i < list.length; i++) {
      const l = list[i];
      if (!l || l.dateISO !== dateISO || l.status === 'cancelled') continue;
      if (excludeLessonId != null && excludeLessonId !== '' && l.id === excludeLessonId) continue;
      if ((roleKey === 'teacher' && l.tid !== userId) || (roleKey === 'student' && l.sid !== userId)) continue;
      const ls = toMinutes(l.start);
      const le = toMinutes(l.end);
      if (!Number.isFinite(ls) || !Number.isFinite(le)) continue;
      if (!(em <= ls || sm >= le)) {
        const other = roleKey === 'teacher'
          ? resolveUserName(getUserById, l.sid)
          : resolveUserName(getUserById, l.tid);
        hits.push(`${l.start}–${l.end} ${l.subj || ''}（${other}）${l.topic ? ' · ' + l.topic : ''}`);
      }
    }
    return hits;
  }

  // ── 輔助：同時段並排分欄佈局算法（防重疊遮蓋） ──
  function packTimelineClusters(dayLessons) {
    const items = dayLessons
      .map(l => {
        const s = toMinutes(l.start);
        const e = toMinutes(l.end);
        const clampedS = Number.isFinite(s) ? Math.max(DAY_START_MIN, Math.min(DAY_END_MIN - STEP_MIN, s)) : DAY_START_MIN;
        const clampedE = Number.isFinite(e) ? Math.max(clampedS + STEP_MIN, Math.min(DAY_END_MIN, e)) : clampedS + MIN_LESSON_MIN;
        return { lesson: l, start: clampedS, end: clampedE, col: 0, totalCols: 1 };
      })
      .sort((a, b) => a.start - b.start || a.end - b.end);

    const clusters = [];
    let current = null;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!current || it.start >= current.maxEnd) {
        current = { items: [it], maxEnd: it.end };
        clusters.push(current);
      } else {
        current.items.push(it);
        if (it.end > current.maxEnd) current.maxEnd = it.end;
      }
    }

    clusters.forEach(cl => {
      const colEnds = [];
      cl.items.forEach(it => {
        let placed = -1;
        for (let c = 0; c < colEnds.length; c++) {
          if (colEnds[c] <= it.start) {
            placed = c;
            colEnds[c] = it.end;
            break;
          }
        }
        if (placed === -1) {
          placed = colEnds.length;
          colEnds.push(it.end);
        }
        it.col = placed;
      });
      const total = Math.max(1, colEnds.length);
      cl.items.forEach(it => { it.totalCols = total; });
    });

    return items;
  }

  // ── 共用 UI 片段渲染 ──
  function renderAvailabilityHtml(params) {
    const {
      dateISO, tid, sid, start, end, lessons, excludeLessonId,
      getUserById, scopePrefix
    } = params;
    const freeData = computeFreeWindows(dateISO, tid, sid, lessons, excludeLessonId);
    const teacherBusySet = new Set(freeData.teacherBusySlots);
    const studentBusySet = new Set(freeData.studentBusySlots);
    const selStart = toMinutes(start);
    const selEnd = toMinutes(end);
    const hasSelRange = Number.isFinite(selStart) && Number.isFinite(selEnd) && selEnd > selStart;
    const tName = resolveUserName(getUserById, tid);
    const sName = resolveUserName(getUserById, sid);

    function renderBar(roleKey, roleLabel, iconSvg, userId, name, busySet) {
      const cells = BLOCK_SLOTS.map((hm, idx) => {
        const sm = DAY_START_MIN + idx * STEP_MIN;
        const em = sm + STEP_MIN;
        const isBusy = busySet.has(hm);
        const isSel = hasSelRange && !(em <= selStart || sm >= selEnd);
        const isConflict = isBusy && isSel;
        let cls = 'asa-cal-slot';
        let mark = '';
        let statusText = '可約';
        if (isConflict) {
          cls += ' asa-cal-slot--conflict';
          mark = '!';
          statusText = '選取衝突';
        } else if (isSel) {
          cls += ' asa-cal-slot--selected';
          mark = '✓';
          statusText = '目前選取';
        } else if (isBusy) {
          cls += ' asa-cal-slot--busy';
          mark = '×';
          statusText = '已佔用';
        }

        const hits = isBusy
          ? getSlotConflicts(dateISO, roleKey, userId, hm, lessons, excludeLessonId, getUserById)
          : [];
        const endHm = fromMinutes(em);
        const tip = isBusy && hits.length
          ? `${hm}–${endHm} ${statusText}：${hits.join(' / ')}`
          : `${hm}–${endHm} ${statusText}（點擊選取時段）`;

        return `<button type="button" class="${cls}" data-slot-scope="${escapeHtml(scopePrefix)}" data-slot-start="${hm}" data-slot-busy="${isBusy ? '1' : '0'}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(`${roleLabel} ${name} ${tip}`)}"><span class="asa-cal-slot__mark" aria-hidden="true">${mark}</span></button>`;
      }).join('');

      return `<div class="asa-cal-avail__row">
        <div class="asa-cal-avail__who">
          <span class="asa-cal-avail__role">${iconSvg}${escapeHtml(roleLabel)}</span>
          <span class="asa-cal-avail__name" title="${escapeHtml(name)}">${escapeHtml(name)}</span>
        </div>
        <div>
          <div class="asa-cal-slot-grid" role="group" aria-label="${escapeHtml(`${roleLabel} ${name} ${dateISO} 空檔條`)}">${cells}</div>
          <div class="asa-cal-ticks__mobile asa-cal-num" aria-hidden="true"><span>09:00–15:30 / 15:30–22:00</span><span>每格 30 分鐘</span></div>
        </div>
      </div>`;
    }

    const windowsHtml = freeData.commonFreeWindows.length
      ? freeData.commonFreeWindows.map(win => {
        const ws = toMinutes(win.start);
        const we = toMinutes(win.end);
        const active = hasSelRange && selStart >= ws && selEnd <= we;
        const fillEnd = fromMinutes(Math.min(ws + MIN_LESSON_MIN, we));
        return `<button type="button" class="asa-cal-chip asa-cal-num ${active ? 'asa-cal-chip--active' : ''}" data-win-scope="${escapeHtml(scopePrefix)}" data-win-start="${win.start}" data-win-end="${win.end}" aria-label="${escapeHtml(`選取雙方共同空檔 ${win.start} 至 ${win.end}，填入 ${win.start} 至 ${fillEnd}`)}">
          <span>${win.start}–${win.end}</span>
          <span class="asa-cal-chip__dur">（${escapeHtml(durationLabel(win.duration))}）</span>
        </button>`;
      }).join('')
      : `<span class="asa-cal-badge asa-cal-badge--danger">${ICONS.alertTriangle}當日無連續 ≥90 分鐘的雙方共同空檔</span>`;

    return `
      <div class="asa-cal-avail__head">
        <div class="asa-cal-avail__title">${ICONS.clock}<span>${escapeHtml(dateISO || '未選日期')} 雙空檔條（09:00–22:00）</span></div>
        <div class="asa-cal-avail__legend" aria-hidden="true">
          <span class="asa-cal-avail__key"><span class="asa-cal-avail__key-box"></span>可約</span>
          <span class="asa-cal-avail__key"><span class="asa-cal-avail__key-box asa-cal-avail__key-box--busy"></span>已佔用（斜紋 ×）</span>
          <span class="asa-cal-avail__key"><span class="asa-cal-avail__key-box asa-cal-avail__key-box--sel"></span>當前選取</span>
        </div>
      </div>
      ${renderBar('teacher', '導師空檔', ICONS.teacher, tid, tName, teacherBusySet)}
      ${renderBar('student', '學生空檔', ICONS.user, sid, sName, studentBusySet)}
      <div class="asa-cal-ticks" aria-hidden="true">
        <div></div>
        <div class="asa-cal-ticks__track asa-cal-num">
          <span style="left:0%">09:00</span>
          <span style="left:23.08%">12:00</span>
          <span style="left:46.15%">15:00</span>
          <span style="left:69.23%">18:00</span>
          <span style="left:84.62%">20:00</span>
          <span>22:00</span>
        </div>
      </div>
      <div class="asa-cal-windows">
        <span class="asa-cal-windows__label">${ICONS.checkCircle}雙方共同可預約時段（≥90 分鐘 · 點擊自動填入開始與結束時間）：</span>
        <div class="asa-cal-chips">${windowsHtml}</div>
      </div>
    `;
  }

  function renderValidationChecksHtml(result) {
    return result.checks.map(c => {
      let mod = '';
      let icon = ICONS.checkCircle;
      if (!c.ok && c.severity === 'error') {
        mod = ' asa-cal-check--error';
        icon = ICONS.xCircle;
      } else if (!c.ok && c.severity === 'warn') {
        mod = ' asa-cal-check--warn';
        icon = ICONS.alertTriangle;
      }
      return `<div class="asa-cal-check${mod}">
        ${icon}
        <div>
          <span class="asa-cal-check__title">${escapeHtml(c.label)}</span>
          <span class="asa-cal-check__msg">${escapeHtml(c.message)}</span>
        </div>
      </div>`;
    }).join('');
  }

  function renderTutorQualHtml(draft, getUserById) {
    const teacher = draft.tid ? getUserById(draft.tid) : null;
    const student = draft.sid ? getUserById(draft.sid) : null;
    const parts = [];

    if (teacher) {
      const moiList = Array.isArray(teacher.moi) && teacher.moi.length ? teacher.moi.join(' / ') : '未設定';
      const moiOk = Array.isArray(teacher.moi) && teacher.moi.includes(draft.moi);
      parts.push(`<span class="asa-cal-badge ${moiOk ? 'asa-cal-badge--brand' : 'asa-cal-badge--danger'}">${ICONS.teacher}導師授權：${escapeHtml(moiList)}</span>`);
      parts.push(teacher.scrc
        ? `<span class="asa-cal-badge asa-cal-badge--ok">${ICONS.shieldCheck}SCRC 已核驗（可上門）</span>`
        : `<span class="asa-cal-badge asa-cal-badge--warn">${ICONS.shieldOff}僅限線上（未核驗 SCRC）</span>`);
      if (Array.isArray(teacher.subjects) && teacher.subjects.length) {
        parts.push(`<span class="asa-cal-badge">授課科目：${escapeHtml(teacher.subjects.join(' / '))}</span>`);
      }
    } else {
      parts.push(`<span class="asa-cal-badge asa-cal-badge--danger">尚未選擇有效導師</span>`);
    }

    if (student && Array.isArray(student.subjects) && student.subjects.length) {
      const refText = student.subjects.map(x => `${x.subj}:${x.moi}`).join(' · ');
      parts.push(`<span class="asa-cal-badge asa-cal-badge--optic">${ICONS.info}${escapeHtml(student.name || student.code)} 登記：${escapeHtml(refText)}</span>`);
    }

    return parts.join('');
  }

  function renderAlertBannerHtml(title, errors) {
    if (!errors || !errors.length) return '';
    return `<div class="asa-cal-alert" role="alert">
      ${ICONS.xCircle}
      <div>
        <div>${escapeHtml(title)}</div>
        <ul class="asa-cal-alert__list">${errors.map(err => `<li>${escapeHtml(err)}</li>`).join('')}</ul>
      </div>
    </div>`;
  }

  function renderTimeSelectOptions(list, selectedValue) {
    return list.map(t => `<option value="${t}"${t === selectedValue ? ' selected' : ''}>${t}</option>`).join('');
  }

  // ── 掛載主入口 ──
  function mount(container, options) {
    if (!container || typeof container.appendChild !== 'function') {
      throw new Error('ASACalendar.mount: container must be a valid DOM element');
    }
    const opts = options || {};
    const getLessons = typeof opts.getLessons === 'function' ? opts.getLessons : () => [];
    const getStudents = typeof opts.getStudents === 'function' ? opts.getStudents : () => [];
    const getTeachers = typeof opts.getTeachers === 'function' ? opts.getTeachers : () => [];
    const getUserById = typeof opts.getUserById === 'function' ? opts.getUserById : () => null;
    const todayFn = typeof opts.todayISO === 'function' ? opts.todayISO : localTodayISO;
    const emitToast = typeof opts.onToast === 'function' ? opts.onToast : () => {};

    const initialToday = isValidISO(todayFn()) ? todayFn() : localTodayISO();
    const initialSelected = isValidISO(opts.selectedDate) ? opts.selectedDate : initialToday;
    const parsedInit = parseISO(initialSelected);

    const uid = 'asacal-' + Math.random().toString(36).slice(2, 8);

    const state = {
      selectedDate: initialSelected,
      viewYear: parsedInit.y,
      viewMonth: parsedInit.m,
      filters: { tid: '', sid: '', subj: '', mode: '', search: '' },
      prefill: opts.prefill ? Object.assign({}, opts.prefill) : null,
      draft: {
        sid: '',
        tid: '',
        dateISO: initialSelected,
        subj: '數學',
        moi: 'CMI',
        mode: '線上 1 對 1',
        start: '18:00',
        end: '19:30',
        topic: ''
      },
      submitErrors: [],
      editState: null,   // { id, draft, errors, triggerEl }
      deleteState: null  // { id, triggerEl }
    };

    function ensureDraftDefaults() {
      const stuList = getStudents();
      const teaList = getTeachers();
      if (!stuList.some(s => s.id === state.draft.sid)) {
        state.draft.sid = stuList[0] ? stuList[0].id : '';
      }
      if (!teaList.some(t => t.id === state.draft.tid)) {
        state.draft.tid = teaList[0] ? teaList[0].id : '';
      }
    }

    function applyPrefillToState(prefill, notifyScroll) {
      if (!prefill) {
        state.prefill = null;
        return;
      }
      state.prefill = Object.assign({}, prefill);
      const stuList = getStudents();
      const teaList = getTeachers();

      if (prefill.dateISO && isValidISO(prefill.dateISO)) {
        state.selectedDate = prefill.dateISO;
        state.draft.dateISO = prefill.dateISO;
        const pd = parseISO(prefill.dateISO);
        state.viewYear = pd.y;
        state.viewMonth = pd.m;
      }
      if (prefill.sid && stuList.some(s => s.id === prefill.sid)) {
        state.draft.sid = prefill.sid;
      }
      if (prefill.tid && teaList.some(t => t.id === prefill.tid)) {
        state.draft.tid = prefill.tid;
      }
      if (prefill.subj && SUBJECTS.includes(prefill.subj)) {
        state.draft.subj = prefill.subj;
      }
      if (prefill.moi && (prefill.moi === 'CMI' || prefill.moi === 'EMI')) {
        state.draft.moi = prefill.moi;
      }
      if (prefill.mode && MODES.includes(prefill.mode)) {
        state.draft.mode = prefill.mode;
      }
      state.submitErrors = [];

      if (notifyScroll) {
        syncDraftInputsToDom();
        renderAll(false);
        const panel = rootEl.querySelector('[data-role="scheduler-panel"]');
        if (panel && typeof panel.scrollIntoView === 'function') {
          const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        }
      }
    }

    ensureDraftDefaults();
    if (state.prefill) {
      applyPrefillToState(state.prefill, false);
    }

    // ── 建置穩定骨架 DOM（避免切換表單值或輸入時失焦） ──
    const rootEl = document.createElement('div');
    rootEl.className = 'asa-cal-root';
    rootEl.innerHTML = `
      <section class="asa-cal-filter" aria-label="排課四維實時篩選">
        <div class="asa-cal-filter__top">
          <div class="asa-cal-filter__heading">${ICONS.filter}<span>四維實時篩選</span></div>
          <div class="asa-cal-filter__meta">
            <span class="asa-cal-filter__stats asa-cal-num" data-role="filter-stats"></span>
            <button type="button" class="asa-cal-btn asa-cal-btn--ghost" data-action="clear-filters">清除篩選</button>
          </div>
        </div>
        <div class="asa-cal-filter__grid">
          <div class="asa-cal-field">
            <label class="asa-cal-label" for="${uid}-flt-tid">導師</label>
            <select class="asa-cal-select" id="${uid}-flt-tid" data-filter="tid"></select>
          </div>
          <div class="asa-cal-field">
            <label class="asa-cal-label" for="${uid}-flt-sid">學生</label>
            <select class="asa-cal-select" id="${uid}-flt-sid" data-filter="sid"></select>
          </div>
          <div class="asa-cal-field">
            <label class="asa-cal-label" for="${uid}-flt-subj">科目</label>
            <select class="asa-cal-select" id="${uid}-flt-subj" data-filter="subj">
              <option value="">全部科目</option>
              <option value="數學">數學</option>
              <option value="M1">M1</option>
              <option value="M2">M2</option>
            </select>
          </div>
          <div class="asa-cal-field">
            <label class="asa-cal-label" for="${uid}-flt-mode">上課形式</label>
            <select class="asa-cal-select" id="${uid}-flt-mode" data-filter="mode">
              <option value="">全部形式</option>
              <option value="線上 1 對 1">線上 1 對 1</option>
              <option value="遠程小班">遠程小班</option>
              <option value="上門私補">上門私補</option>
            </select>
          </div>
        </div>
      </section>

      <div class="asa-cal-workspace">
        <section class="asa-cal-card asa-cal-month" aria-label="完整月曆預約視圖" data-role="month-calendar"></section>
        <section class="asa-cal-card asa-cal-timeline-card" aria-label="當日時間軸課表" data-role="day-timeline"></section>
      </div>

      <section class="asa-cal-card" aria-label="雙空檔智能排課面板" data-role="scheduler-panel">
        <div class="asa-cal-card__head">
          <div>
            <h3 class="asa-cal-card__title">${ICONS.plus}<span>雙空檔智能排課</span></h3>
            <p class="asa-cal-card__sub">即時核對導師與學生 09:00–22:00 空檔、MOI 語言授權、SCRC 上門權限及 90 分鐘最短時長。</p>
          </div>
        </div>
        <div data-role="prefill-banner"></div>
        <div data-role="form-alert"></div>
        <form data-role="create-form" novalidate>
          <div class="asa-cal-form-grid">
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-sid">學生</label>
              <select class="asa-cal-select" id="${uid}-sc-sid" name="sid" data-draft="sid"></select>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-tid">導師</label>
              <select class="asa-cal-select" id="${uid}-sc-tid" name="tid" data-draft="tid"></select>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-date">日期</label>
              <input class="asa-cal-input asa-cal-num" id="${uid}-sc-date" name="dateISO" type="date" data-draft="dateISO" required>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-subj">科目</label>
              <select class="asa-cal-select" id="${uid}-sc-subj" name="subj" data-draft="subj">
                ${SUBJECTS.map(s => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-moi">課程版本（MOI）</label>
              <select class="asa-cal-select" id="${uid}-sc-moi" name="moi" data-draft="moi">
                ${MOIS.map(m => `<option value="${m.value}">${m.label}</option>`).join('')}
              </select>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-mode">上課形式</label>
              <select class="asa-cal-select" id="${uid}-sc-mode" name="mode" data-draft="mode">
                ${MODES.map(m => `<option value="${m}">${m}</option>`).join('')}
              </select>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-start">開始時間</label>
              <select class="asa-cal-select asa-cal-num" id="${uid}-sc-start" name="start" data-draft="start">
                ${renderTimeSelectOptions(START_OPTIONS, state.draft.start)}
              </select>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-end">結束時間（≥90 分鐘）</label>
              <select class="asa-cal-select asa-cal-num" id="${uid}-sc-end" name="end" data-draft="end">
                ${renderTimeSelectOptions(END_OPTIONS, state.draft.end)}
              </select>
            </div>
            <div class="asa-cal-field">
              <label class="asa-cal-label" for="${uid}-sc-topic">本堂課題</label>
              <input class="asa-cal-input" id="${uid}-sc-topic" name="topic" type="text" data-draft="topic" placeholder="例：判別式 Δ 綜合訓練" required>
            </div>
          </div>
          <div class="asa-cal-qual-bar" data-role="tutor-qual-bar"></div>
          <div class="asa-cal-avail" data-role="avail-bars"></div>
          <div class="asa-cal-checks" data-role="validation-list" aria-live="polite"></div>
          <div class="asa-cal-form-actions">
            <span class="asa-cal-form-actions__hint">提交時將再次執行四重硬防線校驗；任何一項錯誤均會攔截寫入。</span>
            <div class="asa-cal-form-actions__btns">
              <button type="submit" class="asa-cal-btn asa-cal-btn--primary">建立排課</button>
            </div>
          </div>
        </form>
      </section>

      <section class="asa-cal-card" aria-label="篩選聯動全部課表" data-role="all-lessons-panel">
        <div class="asa-cal-card__head">
          <div>
            <h3 class="asa-cal-card__title">${ICONS.calendar}<span data-role="table-title">篩選聯動課表</span></h3>
            <p class="asa-cal-card__sub">點擊日期可快速跳轉月曆與當日時間軸。</p>
          </div>
          <div class="asa-cal-table-tools">
            <div class="asa-cal-search-wrap">
              ${ICONS.search}
              <input class="asa-cal-input" type="search" id="${uid}-table-search" data-filter="search" placeholder="搜尋姓名、課題或堂號" aria-label="搜尋課堂姓名、課題或堂號">
            </div>
          </div>
        </div>
        <div class="table-wrap asa-cal-table-wrap" data-role="lessons-table-wrap"></div>
      </section>
    `;

    container.innerHTML = '';
    container.appendChild(rootEl);

    // 獨立 Modal Host（掛載於 body 避免祖級裁切，destroy 時移除）
    const modalHost = document.createElement('div');
    modalHost.dataset.asaCalModalHost = uid;
    document.body.appendChild(modalHost);

    // ── 篩選邏輯 ──
    function getFilteredLessons() {
      const f = state.filters;
      const q = (f.search || '').trim().toLowerCase();
      return getLessons().filter(l => {
        if (!l) return false;
        if (f.tid && l.tid !== f.tid) return false;
        if (f.sid && l.sid !== f.sid) return false;
        if (f.subj && l.subj !== f.subj) return false;
        if (f.mode && l.mode !== f.mode) return false;
        if (q) {
          const sName = resolveUserName(getUserById, l.sid).toLowerCase();
          const tName = resolveUserName(getUserById, l.tid).toLowerCase();
          const topic = String(l.topic || '').toLowerCase();
          const id = String(l.id || '').toLowerCase();
          const dateStr = String(l.dateISO || '').toLowerCase();
          if (!sName.includes(q) && !tName.includes(q) && !topic.includes(q) && !id.includes(q) && !dateStr.includes(q)) {
            return false;
          }
        }
        return true;
      });
    }

    function updateSelectOptionsIfChanged(sel, html, desiredValue) {
      if (!sel) return;
      if (sel.dataset.optSig !== html) {
        sel.innerHTML = html;
        sel.dataset.optSig = html;
      }
      if (desiredValue !== undefined && sel.value !== desiredValue) {
        sel.value = desiredValue;
      }
    }

    function syncUserDropdowns() {
      const activeStudents = getStudents();
      const activeTeachers = getTeachers();
      const lessons = getLessons();

      // 篩選列：含歷史課堂引用之姓名，確保能查回舊課堂
      const fltTeaSel = rootEl.querySelector('[data-filter="tid"]');
      const fltStuSel = rootEl.querySelector('[data-filter="sid"]');
      const seenTea = new Set();
      const teaFilterOpts = [];
      activeTeachers.forEach(t => { seenTea.add(t.id); teaFilterOpts.push({ id: t.id, label: t.name || t.code || t.id }); });
      lessons.forEach(l => {
        if (l && l.tid && !seenTea.has(l.tid)) {
          seenTea.add(l.tid);
          teaFilterOpts.push({ id: l.tid, label: `${resolveUserName(getUserById, l.tid)}（歷史）` });
        }
      });
      const fltTeaHtml = `<option value="">全部導師</option>` + teaFilterOpts.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`).join('');
      const validFltTid = seenTea.has(state.filters.tid) ? state.filters.tid : '';
      updateSelectOptionsIfChanged(fltTeaSel, fltTeaHtml, validFltTid);
      state.filters.tid = validFltTid;

      const seenStu = new Set();
      const stuFilterOpts = [];
      activeStudents.forEach(s => { seenStu.add(s.id); stuFilterOpts.push({ id: s.id, label: `${s.name || s.code || s.id}${s.grade ? ` (${s.grade})` : ''}` }); });
      lessons.forEach(l => {
        if (l && l.sid && !seenStu.has(l.sid)) {
          seenStu.add(l.sid);
          stuFilterOpts.push({ id: l.sid, label: `${resolveUserName(getUserById, l.sid)}（歷史）` });
        }
      });
      const fltStuHtml = `<option value="">全部學生</option>` + stuFilterOpts.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.label)}</option>`).join('');
      const validFltSid = seenStu.has(state.filters.sid) ? state.filters.sid : '';
      updateSelectOptionsIfChanged(fltStuSel, fltStuHtml, validFltSid);
      state.filters.sid = validFltSid;

      // 排課表單：只列在讀學生與在職導師
      ensureDraftDefaults();
      const scStuSel = rootEl.querySelector('[data-draft="sid"]');
      const scTeaSel = rootEl.querySelector('[data-draft="tid"]');
      const scStuHtml = activeStudents.length
        ? activeStudents.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name || s.code || s.id)}${s.grade ? ` (${escapeHtml(s.grade)})` : ''}</option>`).join('')
        : '<option value="">暫無在讀學生</option>';
      const scTeaHtml = activeTeachers.length
        ? activeTeachers.map(t => {
          const moiStr = Array.isArray(t.moi) ? t.moi.join('/') : '';
          const scrcStr = t.scrc ? '已核驗SCRC' : '僅線上';
          return `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name || t.code || t.id)} [${escapeHtml(moiStr)}] · ${scrcStr}</option>`;
        }).join('')
        : '<option value="">暫無在職導師</option>';
      updateSelectOptionsIfChanged(scStuSel, scStuHtml);
      updateSelectOptionsIfChanged(scTeaSel, scTeaHtml);

      syncDraftInputsToDom();
    }

    function syncDraftInputsToDom() {
      const form = rootEl.querySelector('[data-role="create-form"]');
      if (!form) return;
      ['sid', 'tid', 'dateISO', 'subj', 'moi', 'mode', 'start', 'end', 'topic'].forEach(k => {
        const el = form.querySelector(`[data-draft="${k}"]`);
        if (el && el.value !== String(state.draft[k] == null ? '' : state.draft[k])) {
          el.value = String(state.draft[k] == null ? '' : state.draft[k]);
        }
      });
    }

    function updateFilterStats(filtered) {
      const all = getLessons();
      const monthPrefix = `${String(state.viewYear).padStart(4, '0')}-${String(state.viewMonth).padStart(2, '0')}-`;
      const monthCount = filtered.filter(l => l.dateISO && l.dateISO.startsWith(monthPrefix)).length;
      const statsEl = rootEl.querySelector('[data-role="filter-stats"]');
      statsEl.innerHTML = `本月命中 <strong>${monthCount}</strong> 堂 · 總計 <strong>${filtered.length}</strong> / ${all.length} 堂`;
    }

    // ── 局部渲染 1：月曆 ──
    function renderMonthCalendar(filtered) {
      const host = rootEl.querySelector('[data-role="month-calendar"]');
      const todayIso = isValidISO(todayFn()) ? todayFn() : localTodayISO();
      const byDate = new Map();
      filtered.forEach(l => {
        if (!l.dateISO) return;
        if (!byDate.has(l.dateISO)) byDate.set(l.dateISO, []);
        byDate.get(l.dateISO).push(l);
      });
      byDate.forEach(arr => arr.sort((a, b) => toMinutes(a.start) - toMinutes(b.start)));

      const cells = buildMonthMatrix(state.viewYear, state.viewMonth);
      const gridHtml = cells.map(c => {
        const dayItems = byDate.get(c.iso) || [];
        const isToday = c.iso === todayIso;
        const isSelected = c.iso === state.selectedDate;
        let cls = 'asa-cal-day';
        if (c.outside) cls += ' asa-cal-day--outside';
        if (isToday) cls += ' asa-cal-day--today';
        if (isSelected) cls += ' asa-cal-day--selected';

        const shown = dayItems.slice(0, 2);
        const rest = dayItems.length - shown.length;

        const eventsHtml = shown.map(l => {
          const sm = subjectMeta(l.subj);
          const overdueCls = l.status === 'completed' && l.overdue ? ' asa-cal-ev--overdue' : '';
          const sName = resolveUserName(getUserById, l.sid);
          return `<div class="asa-cal-ev asa-cal-ev--${sm.cls}${overdueCls}" title="${escapeHtml(`${l.start}–${l.end} ${l.subj} ${sName} · ${l.topic || ''}`)}">
            <span class="asa-cal-ev__text asa-cal-num">${escapeHtml(`${l.start} ${sm.short} ${sName}`)}</span>
          </div>`;
        }).join('') + (rest > 0 ? `<div class="asa-cal-ev-more asa-cal-num">+${rest} 堂</div>` : '');

        const dotsHtml = dayItems.slice(0, 3).map(l => {
          const sm = subjectMeta(l.subj);
          return `<span class="asa-cal-dot asa-cal-dot--${sm.cls}" aria-hidden="true"></span>`;
        }).join('');

        const ariaLabel = `${c.iso}${isToday ? '（今天）' : ''}${isSelected ? '（已選中）' : ''}，${dayItems.length} 堂課`;
        return `<button type="button" class="${cls}" data-date="${c.iso}" aria-label="${escapeHtml(ariaLabel)}" aria-pressed="${isSelected ? 'true' : 'false'}">
          <div class="asa-cal-day__top">
            <span class="asa-cal-day__num asa-cal-num">${c.d}</span>
            ${dayItems.length ? `<span class="asa-cal-day__count-mobile asa-cal-num">${dayItems.length}</span>` : ''}
          </div>
          ${eventsHtml ? `<div class="asa-cal-day__events">${eventsHtml}</div>` : ''}
          ${dayItems.length ? `<div class="asa-cal-day__dots">${dotsHtml}</div>` : ''}
        </button>`;
      }).join('');

      host.innerHTML = `
        <div class="asa-cal-month__bar">
          <div class="asa-cal-month__nav">
            <button type="button" class="asa-cal-btn asa-cal-btn--outline asa-cal-btn--icon" data-action="prev-month" aria-label="上一個月">${ICONS.chevronLeft}<span>上月</span></button>
            <h3 class="asa-cal-month__title asa-cal-num">${state.viewYear} 年 ${state.viewMonth} 月</h3>
            <button type="button" class="asa-cal-btn asa-cal-btn--outline" data-action="goto-today">今天</button>
            <button type="button" class="asa-cal-btn asa-cal-btn--outline asa-cal-btn--icon" data-action="next-month" aria-label="下一個月"><span>下月</span>${ICONS.chevronRight}</button>
          </div>
          <div class="asa-cal-legend" aria-label="科目圖例">
            <span class="asa-cal-legend__item"><span class="asa-cal-legend__swatch asa-cal-legend__swatch--core" aria-hidden="true"></span>數 · 數學</span>
            <span class="asa-cal-legend__item"><span class="asa-cal-legend__swatch asa-cal-legend__swatch--m1" aria-hidden="true"></span>M1</span>
            <span class="asa-cal-legend__item"><span class="asa-cal-legend__swatch asa-cal-legend__swatch--m2" aria-hidden="true"></span>M2</span>
          </div>
        </div>
        <div class="asa-cal-weekdays" aria-hidden="true">${WEEKDAYS_ZH.map(w => `<div class="asa-cal-weekday">${w}</div>`).join('')}</div>
        <div class="asa-cal-grid" role="grid" aria-label="${state.viewYear} 年 ${state.viewMonth} 月預約日曆">${gridHtml}</div>
      `;
    }

    // ── 局部渲染 2：當日時間軸課表 ──
    function renderDayTimeline(filtered) {
      const host = rootEl.querySelector('[data-role="day-timeline"]');
      const dayLessons = filtered
        .filter(l => l.dateISO === state.selectedDate)
        .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
      const totalMins = dayLessons.reduce((sum, l) => {
        const diff = toMinutes(l.end) - toMinutes(l.start);
        return sum + (Number.isFinite(diff) && diff > 0 ? diff : 0);
      }, 0);
      const parsed = parseISO(state.selectedDate);
      const wdText = parsed ? WEEKDAYS_FULL_ZH[weekdayOf(parsed.y, parsed.m, parsed.d)] : '';
      const todayIso = isValidISO(todayFn()) ? todayFn() : localTodayISO();
      const canReport = typeof opts.onOpenReport === 'function';

      function actionButtonsHtml(l) {
        const reportBtn = canReport && (l.status === 'scheduled' || l.status === 'completed')
          ? `<button type="button" class="asa-cal-btn asa-cal-btn--brand" data-action="report-lesson" data-lesson-id="${escapeHtml(l.id)}">${ICONS.fileText}<span>提交報告</span></button>`
          : '';
        return `
          <button type="button" class="asa-cal-btn asa-cal-btn--outline" data-action="edit-lesson" data-lesson-id="${escapeHtml(l.id)}">${ICONS.edit}<span>改時間 / 形式</span></button>
          ${reportBtn}
          <button type="button" class="asa-cal-btn asa-cal-btn--danger" data-action="delete-lesson" data-lesson-id="${escapeHtml(l.id)}" aria-label="${escapeHtml(`刪除課堂 ${l.id}`)}">${ICONS.trash}<span>刪除</span></button>
        `;
      }

      let bodyHtml = '';
      if (!dayLessons.length) {
        bodyHtml = `<div class="asa-cal-empty">
          <img class="asa-cal-empty-art" src="../shared/assets/platform-empty-state.png" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.style.display='none'">
          <p class="asa-cal-empty__title">${escapeHtml(state.selectedDate)} 暫無符合篩選的課堂</p>
          <p class="asa-cal-empty__desc">可點擊下方按鈕直接於此日排課，系統將自動比對導師與學生雙空檔並執行四重硬防線校驗。</p>
          <button type="button" class="asa-cal-btn asa-cal-btn--primary" data-action="jump-scheduler">${ICONS.plus}<span>在此日排課</span></button>
        </div>`;
      } else {
        // 小時刻度（09:00–22:00）
        const hourLines = [];
        for (let h = 9; h <= 22; h++) {
          const pct = ((h * 60 - DAY_START_MIN) / SPAN_MIN) * 100;
          hourLines.push(`<div class="asa-cal-tl-hour${h === 9 ? ' asa-cal-tl-hour--first' : ''}" style="top:${pct}%"><span class="asa-cal-tl-hour__label asa-cal-num">${String(h).padStart(2, '0')}:00</span></div>`);
        }

        // 當日即時時間線
        let nowLine = '';
        if (state.selectedDate === todayIso) {
          const now = new Date();
          const curMin = now.getHours() * 60 + now.getMinutes();
          if (curMin >= DAY_START_MIN && curMin <= DAY_END_MIN) {
            const pct = ((curMin - DAY_START_MIN) / SPAN_MIN) * 100;
            nowLine = `<div class="asa-cal-tl-now" style="top:${pct}%" title="目前時間 ${fromMinutes(curMin)}" aria-hidden="true"></div>`;
          }
        }

        const packed = packTimelineClusters(dayLessons);
        const blocksHtml = packed.map(item => {
          const l = item.lesson;
          const sm = subjectMeta(l.subj);
          const st = statusMeta(l);
          const sName = resolveUserName(getUserById, l.sid);
          const tName = resolveUserName(getUserById, l.tid);
          const topPct = ((item.start - DAY_START_MIN) / SPAN_MIN) * 100;
          const heightPct = Math.max(((item.end - item.start) / SPAN_MIN) * 100, (132 / TL_CANVAS_PX) * 100);
          const leftCss = `calc(${(item.col / item.totalCols) * 100}% + 4px)`;
          const widthCss = `calc(${(1 / item.totalCols) * 100}% - 8px)`;
          return `<article class="asa-cal-tl-block asa-cal-tl-block--${sm.cls}${st.overdue ? ' asa-cal-tl-block--overdue' : ''}" style="top:${topPct}%;height:${heightPct}%;left:${leftCss};width:${widthCss}" data-first-start="${item.start}">
            <div>
              <div class="asa-cal-tl-block__head">
                <span class="asa-cal-tl-block__time asa-cal-num">${escapeHtml(l.start)}–${escapeHtml(l.end)}</span>
                <span class="asa-cal-subj-tag asa-cal-subj-tag--${sm.cls}">${escapeHtml(sm.short)} · ${escapeHtml(l.moi || 'CMI')}</span>
                <span class="asa-cal-badge asa-cal-badge--${st.cls}">${st.icon}${escapeHtml(st.text)}</span>
              </div>
              <div class="asa-cal-tl-block__topic" title="${escapeHtml(l.topic || '')}">${escapeHtml(l.topic || '（未填寫課題）')}</div>
              <div class="asa-cal-tl-block__meta">
                <span>${escapeHtml(sName)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(tName)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(l.mode || '線上 1 對 1')}</span>
              </div>
            </div>
            <div class="asa-cal-tl-block__actions">${actionButtonsHtml(l)}</div>
          </article>`;
        }).join('');

        const mobileCardsHtml = dayLessons.map(l => {
          const sm = subjectMeta(l.subj);
          const st = statusMeta(l);
          const dur = toMinutes(l.end) - toMinutes(l.start);
          const sName = resolveUserName(getUserById, l.sid);
          const tName = resolveUserName(getUserById, l.tid);
          return `<article class="asa-cal-tl-mcard">
            <div class="asa-cal-tl-mcard__rail asa-cal-tl-mcard__rail--${st.overdue ? 'overdue' : sm.cls}" aria-hidden="true"></div>
            <div class="asa-cal-tl-mcard__body">
              <div class="asa-cal-tl-block__head">
                <span class="asa-cal-tl-block__time asa-cal-num">${escapeHtml(l.start)}–${escapeHtml(l.end)}（${Number.isFinite(dur) ? dur : 0} 分鐘）</span>
                <span class="asa-cal-badge asa-cal-badge--${st.cls}">${st.icon}${escapeHtml(st.text)}</span>
              </div>
              <div class="asa-cal-tl-block__topic">${escapeHtml(l.topic || '（未填寫課題）')}</div>
              <div class="asa-cal-tl-block__meta">
                <span class="asa-cal-subj-tag asa-cal-subj-tag--${sm.cls}">${escapeHtml(sm.label)} · ${escapeHtml(l.moi || 'CMI')}</span>
                <span>${escapeHtml(sName)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(tName)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(l.mode || '線上 1 對 1')}</span>
              </div>
              <div class="asa-cal-tl-mcard__actions">${actionButtonsHtml(l)}</div>
            </div>
          </article>`;
        }).join('');

        bodyHtml = `
          <div class="asa-cal-tl-viewport" data-role="tl-viewport">
            <div class="asa-cal-tl-canvas">
              ${hourLines.join('')}
              ${nowLine}
              <div class="asa-cal-tl-stage">${blocksHtml}</div>
            </div>
          </div>
          <div class="asa-cal-tl-cards">${mobileCardsHtml}</div>
        `;
      }

      host.innerHTML = `
        <div class="asa-cal-card__head">
          <div>
            <h3 class="asa-cal-card__title asa-cal-num">${ICONS.clock}<span>${escapeHtml(state.selectedDate)} 當日課表</span></h3>
            <div class="asa-cal-tl-summary asa-cal-num">
              <span>${escapeHtml(wdText)}</span>
              <span aria-hidden="true">·</span>
              <span><strong>${dayLessons.length}</strong> 堂</span>
              <span aria-hidden="true">·</span>
              <span>共 <strong>${escapeHtml((totalMins / 60).toFixed(1))}</strong> 小時</span>
            </div>
          </div>
          <button type="button" class="asa-cal-btn asa-cal-btn--outline" data-action="jump-scheduler">${ICONS.plus}<span>在此日新增排課</span></button>
        </div>
        ${bodyHtml}
      `;

      // 自動捲動時間軸至當日第一堂課附近，確保夜間課程立即可見
      if (dayLessons.length) {
        const vp = host.querySelector('[data-role="tl-viewport"]');
        if (vp) {
          const firstStart = Math.max(DAY_START_MIN, toMinutes(dayLessons[0].start) || DAY_START_MIN);
          const targetTop = Math.max(0, ((firstStart - DAY_START_MIN) / SPAN_MIN) * TL_CANVAS_PX - 44);
          vp.scrollTop = targetTop;
        }
      }
    }

    // ── 局部渲染 3：排課表單即時資訊（不重建 form 與 input，絕不丟焦點！） ──
    function updateSchedulerLivePanels() {
      const prefillHost = rootEl.querySelector('[data-role="prefill-banner"]');
      if (state.prefill) {
        const msg = state.prefill.notice || '已自動帶入轉正學員之科目、課程版本、推薦導師與日期，請確認時段與課題後建立排課。';
        prefillHost.innerHTML = `<div class="asa-cal-prefill" role="status">
          <div class="asa-cal-prefill__body">${ICONS.sparkles}<span>${escapeHtml(msg)}</span></div>
          <button type="button" class="asa-cal-btn asa-cal-btn--ghost asa-cal-btn--icon" data-action="dismiss-prefill" aria-label="關閉預填引導條">${ICONS.close}</button>
        </div>`;
      } else {
        prefillHost.innerHTML = '';
      }

      const qualHost = rootEl.querySelector('[data-role="tutor-qual-bar"]');
      qualHost.innerHTML = renderTutorQualHtml(state.draft, getUserById);

      const availHost = rootEl.querySelector('[data-role="avail-bars"]');
      availHost.innerHTML = renderAvailabilityHtml({
        dateISO: state.draft.dateISO,
        tid: state.draft.tid,
        sid: state.draft.sid,
        start: state.draft.start,
        end: state.draft.end,
        lessons: getLessons(),
        excludeLessonId: null,
        getUserById,
        scopePrefix: 'create'
      });

      const checkRes = validateLesson(state.draft, getLessons(), getUserById, null);
      rootEl.querySelector('[data-role="validation-list"]').innerHTML = renderValidationChecksHtml(checkRes);

      const alertHost = rootEl.querySelector('[data-role="form-alert"]');
      alertHost.innerHTML = state.submitErrors.length
        ? renderAlertBannerHtml('無法建立排課，請先修正以下問題：', state.submitErrors)
        : '';
    }

    // ── 局部渲染 4：篩選聯動全部課表 ──
    function renderLessonsTable(filtered) {
      const titleEl = rootEl.querySelector('[data-role="table-title"]');
      titleEl.textContent = `篩選聯動課表（${filtered.length} 堂）`;
      const wrap = rootEl.querySelector('[data-role="lessons-table-wrap"]');
      const canReport = typeof opts.onOpenReport === 'function';

      if (!filtered.length) {
        wrap.innerHTML = `<div class="asa-cal-empty" style="border:none;border-radius:0;min-height:140px">
          <img class="asa-cal-empty-art" src="../shared/assets/platform-empty-state.png" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.style.display='none'">
          <p class="asa-cal-empty__title">目前篩選條件下沒有課堂紀錄</p>
          <p class="asa-cal-empty__desc">可調整上方 4 維篩選器或清空搜尋關鍵字。</p>
        </div>`;
        return;
      }

      const sorted = [...filtered].sort((a, b) => {
        const cmp = String(b.dateISO || '').localeCompare(String(a.dateISO || ''));
        if (cmp !== 0) return cmp;
        return toMinutes(b.start) - toMinutes(a.start);
      });

      const rowsHtml = sorted.map(l => {
        const sm = subjectMeta(l.subj);
        const st = statusMeta(l);
        const isSel = l.dateISO === state.selectedDate;
        const sName = resolveUserName(getUserById, l.sid);
        const tName = resolveUserName(getUserById, l.tid);
        const reportBtn = canReport && (l.status === 'scheduled' || l.status === 'completed')
          ? `<button type="button" class="asa-cal-btn asa-cal-btn--brand" data-action="report-lesson" data-lesson-id="${escapeHtml(l.id)}">提交報告</button>`
          : '';
        return `<tr class="${isSel ? 'is-selected-day' : ''}">
          <td class="asa-cal-nowrap"><button type="button" class="asa-cal-date-link asa-cal-num" data-date="${escapeHtml(l.dateISO)}" title="跳轉至 ${escapeHtml(l.dateISO)}">${escapeHtml(l.dateISO)} ${escapeHtml(l.start)}–${escapeHtml(l.end)}</button></td>
          <td class="asa-cal-nowrap">${escapeHtml(sName)}</td>
          <td class="asa-cal-nowrap">${escapeHtml(tName)}</td>
          <td class="asa-cal-nowrap"><span class="asa-cal-subj-tag asa-cal-subj-tag--${sm.cls}">${escapeHtml(sm.label)}</span> <span class="asa-cal-badge">${escapeHtml(l.moi || 'CMI')}</span></td>
          <td class="asa-cal-nowrap">${escapeHtml(l.mode || '線上 1 對 1')}</td>
          <td>${escapeHtml(l.topic || '')}</td>
          <td class="asa-cal-nowrap"><span class="asa-cal-badge asa-cal-badge--${st.cls}">${st.icon}${escapeHtml(st.text)}</span></td>
          <td>
            <div class="asa-cal-row-actions">
              <button type="button" class="asa-cal-btn asa-cal-btn--outline" data-action="edit-lesson" data-lesson-id="${escapeHtml(l.id)}">改時間 / 形式</button>
              ${reportBtn}
              <button type="button" class="asa-cal-btn asa-cal-btn--danger" data-action="delete-lesson" data-lesson-id="${escapeHtml(l.id)}">刪除</button>
            </div>
          </td>
        </tr>`;
      }).join('');

      wrap.innerHTML = `<table class="asa-cal-table">
        <thead>
          <tr>
            <th>日期時間</th>
            <th>學生</th>
            <th>導師</th>
            <th>科目 / 版本</th>
            <th>形式</th>
            <th>課題</th>
            <th>狀態</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;
    }

    function renderAll(syncSelects) {
      if (syncSelects !== false) {
        syncUserDropdowns();
      }
      const filtered = getFilteredLessons();
      updateFilterStats(filtered);
      renderMonthCalendar(filtered);
      renderDayTimeline(filtered);
      updateSchedulerLivePanels();
      renderLessonsTable(filtered);
    }

    // ── 智能填寫空檔時間 helper ──
    function pickSlotTime(draft, dateISO, tid, sid, clickedHm, excludeLessonId) {
      const freeData = computeFreeWindows(dateISO, tid, sid, getLessons(), excludeLessonId);
      const clickMin = toMinutes(clickedHm);
      if (!Number.isFinite(clickMin)) return;

      // 確認是否落在某個 >= 90 分鐘的共同空檔內
      const win = freeData.commonFreeWindows.find(w => clickMin >= toMinutes(w.start) && clickMin < toMinutes(w.end));
      if (win) {
        const ws = toMinutes(win.start);
        const we = toMinutes(win.end);
        const desiredStart = Math.max(ws, Math.min(clickMin, we - MIN_LESSON_MIN));
        const desiredEnd = Math.min(we, desiredStart + MIN_LESSON_MIN);
        draft.start = fromMinutes(desiredStart);
        draft.end = fromMinutes(desiredEnd);
        return { ok: true, snapped: desiredStart !== clickMin };
      }

      // 否則檢查是否屬於單格已被佔用
      const tBusy = freeData.teacherBusySlots.includes(clickedHm);
      const sBusy = freeData.studentBusySlots.includes(clickedHm);
      if (tBusy || sBusy) {
        const who = tBusy && sBusy ? '導師與學生' : (tBusy ? '導師' : '學生');
        return { ok: false, busy: true, message: `無法選取 ${clickedHm}：${who}在此時段已有課堂` };
      }

      // 連續空檔不足 90 分鐘：仍填入讓硬防線直觀顯示原因
      draft.start = fromMinutes(Math.min(clickMin, DAY_END_MIN - MIN_LESSON_MIN));
      draft.end = fromMinutes(Math.min(DAY_END_MIN, toMinutes(draft.start) + MIN_LESSON_MIN));
      return { ok: false, tooShort: true, message: '此處連續共同空檔不足 90 分鐘，已高亮衝突位置供調整' };
    }

    function selectDate(iso, notify) {
      if (!isValidISO(iso)) return;
      state.selectedDate = iso;
      state.draft.dateISO = iso;
      const p = parseISO(iso);
      state.viewYear = p.y;
      state.viewMonth = p.m;
      state.submitErrors = [];
      syncDraftInputsToDom();
      renderAll(false);
      if (notify !== false && typeof opts.onDateChange === 'function') {
        opts.onDateChange(iso);
      }
    }

    // ── Modal 管理（編輯 & 刪除確認） ──
    function closeModal() {
      const prevTrigger = (state.editState && state.editState.triggerEl) || (state.deleteState && state.deleteState.triggerEl);
      state.editState = null;
      state.deleteState = null;
      modalHost.innerHTML = '';
      if (prevTrigger && typeof prevTrigger.focus === 'function' && document.body.contains(prevTrigger)) {
        prevTrigger.focus();
      }
    }

    function updateEditModalLivePanels() {
      const es = state.editState;
      if (!es) return;
      const qual = modalHost.querySelector('[data-role="edit-qual-bar"]');
      const avail = modalHost.querySelector('[data-role="edit-avail-bars"]');
      const checks = modalHost.querySelector('[data-role="edit-validation-list"]');
      const alertBox = modalHost.querySelector('[data-role="edit-alert"]');
      if (qual) qual.innerHTML = renderTutorQualHtml(es.draft, getUserById);
      if (avail) {
        avail.innerHTML = renderAvailabilityHtml({
          dateISO: es.draft.dateISO,
          tid: es.draft.tid,
          sid: es.draft.sid,
          start: es.draft.start,
          end: es.draft.end,
          lessons: getLessons(),
          excludeLessonId: es.id,
          getUserById,
          scopePrefix: 'edit'
        });
      }
      if (checks) {
        const res = validateLesson(es.draft, getLessons(), getUserById, es.id);
        checks.innerHTML = renderValidationChecksHtml(res);
      }
      if (alertBox) {
        alertBox.innerHTML = es.errors.length
          ? renderAlertBannerHtml('無法儲存修改，請先修正以下問題：', es.errors)
          : '';
      }
    }

    function openEditModal(lessonId, triggerEl) {
      const lesson = getLessons().find(l => l && l.id === lessonId);
      if (!lesson) return;
      state.deleteState = null;
      state.editState = {
        id: lesson.id,
        triggerEl: triggerEl || null,
        errors: [],
        draft: {
          sid: lesson.sid || '',
          tid: lesson.tid || '',
          dateISO: lesson.dateISO || state.selectedDate,
          subj: lesson.subj || '數學',
          moi: lesson.moi || 'CMI',
          mode: lesson.mode || '線上 1 對 1',
          start: lesson.start || '18:00',
          end: lesson.end || '19:30',
          topic: lesson.topic || ''
        }
      };

      const stuList = getStudents();
      const teaList = getTeachers();
      const d = state.editState.draft;

      // 若編輯歷史課堂所屬人員不在在讀/在職名單，仍保留該選項以免顯示空白
      const stuOpts = stuList.map(s => `<option value="${escapeHtml(s.id)}"${s.id === d.sid ? ' selected' : ''}>${escapeHtml(s.name || s.code || s.id)}</option>`).join('') +
        (!stuList.some(s => s.id === d.sid) && d.sid ? `<option value="${escapeHtml(d.sid)}" selected>${escapeHtml(resolveUserName(getUserById, d.sid))}（歷史）</option>` : '');
      const teaOpts = teaList.map(t => {
        const moiStr = Array.isArray(t.moi) ? t.moi.join('/') : '';
        return `<option value="${escapeHtml(t.id)}"${t.id === d.tid ? ' selected' : ''}>${escapeHtml(t.name || t.code || t.id)} [${escapeHtml(moiStr)}] · ${t.scrc ? '已核驗SCRC' : '僅線上'}</option>`;
      }).join('') +
        (!teaList.some(t => t.id === d.tid) && d.tid ? `<option value="${escapeHtml(d.tid)}" selected>${escapeHtml(resolveUserName(getUserById, d.tid))}（歷史）</option>` : '');

      modalHost.innerHTML = `<div class="asa-cal-modal-backdrop" data-modal-close="backdrop">
        <div class="asa-cal-modal" role="dialog" aria-modal="true" aria-labelledby="${uid}-edit-title">
          <div class="asa-cal-modal__head">
            <div>
              <h3 class="asa-cal-modal__title" id="${uid}-edit-title">改時間 / 形式 · <span class="asa-cal-num">${escapeHtml(lesson.id)}</span></h3>
              <p class="asa-cal-modal__sub">編輯校驗已自動排除本堂自身（不會誤判自我撞堂）。</p>
            </div>
            <button type="button" class="asa-cal-btn asa-cal-btn--ghost asa-cal-btn--icon" data-modal-close="btn" aria-label="關閉編輯視窗">${ICONS.close}</button>
          </div>
          <div data-role="edit-alert"></div>
          <form data-role="edit-form" novalidate>
            <div class="asa-cal-form-grid asa-cal-form-grid--modal">
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-sid">學生</label>
                <select class="asa-cal-select" id="${uid}-ed-sid" data-edit="sid">${stuOpts}</select>
              </div>
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-tid">導師</label>
                <select class="asa-cal-select" id="${uid}-ed-tid" data-edit="tid">${teaOpts}</select>
              </div>
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-date">日期</label>
                <input class="asa-cal-input asa-cal-num" id="${uid}-ed-date" type="date" value="${escapeHtml(d.dateISO)}" data-edit="dateISO" required>
              </div>
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-subj">科目</label>
                <select class="asa-cal-select" id="${uid}-ed-subj" data-edit="subj">
                  ${SUBJECTS.map(s => `<option value="${s}"${s === d.subj ? ' selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-moi">課程版本（MOI）</label>
                <select class="asa-cal-select" id="${uid}-ed-moi" data-edit="moi">
                  ${MOIS.map(m => `<option value="${m.value}"${m.value === d.moi ? ' selected' : ''}>${m.label}</option>`).join('')}
                </select>
              </div>
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-mode">上課形式</label>
                <select class="asa-cal-select" id="${uid}-ed-mode" data-edit="mode">
                  ${MODES.map(m => `<option value="${m}"${m === d.mode ? ' selected' : ''}>${m}</option>`).join('')}
                </select>
              </div>
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-start">開始時間</label>
                <select class="asa-cal-select asa-cal-num" id="${uid}-ed-start" data-edit="start">${renderTimeSelectOptions(START_OPTIONS, d.start)}</select>
              </div>
              <div class="asa-cal-field">
                <label class="asa-cal-label" for="${uid}-ed-end">結束時間（≥90 分鐘）</label>
                <select class="asa-cal-select asa-cal-num" id="${uid}-ed-end" data-edit="end">${renderTimeSelectOptions(END_OPTIONS, d.end)}</select>
              </div>
            </div>
            <div class="asa-cal-field" style="margin-bottom:var(--asa-space-4)">
              <label class="asa-cal-label" for="${uid}-ed-topic">本堂課題</label>
              <input class="asa-cal-input" id="${uid}-ed-topic" type="text" value="${escapeHtml(d.topic)}" data-edit="topic" required>
            </div>
            <div class="asa-cal-qual-bar" data-role="edit-qual-bar"></div>
            <div class="asa-cal-avail" data-role="edit-avail-bars"></div>
            <div class="asa-cal-checks" data-role="edit-validation-list" aria-live="polite"></div>
            <div class="asa-cal-modal__foot">
              <button type="button" class="asa-cal-btn asa-cal-btn--outline" data-modal-close="btn">取消</button>
              <button type="submit" class="asa-cal-btn asa-cal-btn--primary">儲存修改</button>
            </div>
          </form>
        </div>
      </div>`;

      updateEditModalLivePanels();
      const firstInput = modalHost.querySelector('[data-edit="dateISO"]');
      if (firstInput) firstInput.focus();
    }

    function openDeleteModal(lessonId, triggerEl) {
      const lesson = getLessons().find(l => l && l.id === lessonId);
      if (!lesson) return;
      state.editState = null;
      state.deleteState = { id: lesson.id, triggerEl: triggerEl || null };
      const st = statusMeta(lesson);
      const sName = resolveUserName(getUserById, lesson.sid);
      const tName = resolveUserName(getUserById, lesson.tid);
      const warnFinancial = lesson.status === 'settled' || lesson.status === 'reported'
        ? `<div class="asa-cal-alert" role="alert">${ICONS.alertTriangle}<span>提醒：此堂目前狀態為「${escapeHtml(st.text)}」，刪除後可能影響課後紀錄與結算核對，請確認無誤再操作。</span></div>`
        : '';

      modalHost.innerHTML = `<div class="asa-cal-modal-backdrop" data-modal-close="backdrop">
        <div class="asa-cal-modal asa-cal-modal--narrow" role="dialog" aria-modal="true" aria-labelledby="${uid}-del-title">
          <div class="asa-cal-modal__head">
            <div>
              <h3 class="asa-cal-modal__title" id="${uid}-del-title">確認刪除此堂課？</h3>
              <p class="asa-cal-modal__sub">刪除後不可自動復原，請核對課堂資訊。</p>
            </div>
            <button type="button" class="asa-cal-btn asa-cal-btn--ghost asa-cal-btn--icon" data-modal-close="btn" aria-label="關閉刪除確認視窗">${ICONS.close}</button>
          </div>
          ${warnFinancial}
          <div class="asa-cal-delete-box">
            <p><strong>堂號：</strong><span class="asa-cal-num">${escapeHtml(lesson.id)}</span></p>
            <p><strong>日期時間：</strong><span class="asa-cal-num">${escapeHtml(lesson.dateISO)} ${escapeHtml(lesson.start)}–${escapeHtml(lesson.end)}</span></p>
            <p><strong>學生 / 導師：</strong>${escapeHtml(sName)} / ${escapeHtml(tName)}</p>
            <p><strong>科目 / 形式：</strong>${escapeHtml(lesson.subj)}（${escapeHtml(lesson.moi || 'CMI')}）· ${escapeHtml(lesson.mode || '')}</p>
            <p><strong>課題：</strong>${escapeHtml(lesson.topic || '—')}</p>
          </div>
          <div class="asa-cal-modal__foot">
            <button type="button" class="asa-cal-btn asa-cal-btn--outline" data-modal-close="btn">取消</button>
            <button type="button" class="asa-cal-btn asa-cal-btn--danger-solid" data-action="confirm-delete">${ICONS.trash}<span>確認刪除</span></button>
          </div>
        </div>
      </div>`;

      const cancelBtn = modalHost.querySelector('[data-modal-close="btn"]');
      if (cancelBtn) cancelBtn.focus();
    }

    // ── 事件委託（rootEl） ──
    function onRootClick(e) {
      const btn = e.target.closest('button');
      if (!btn || !rootEl.contains(btn)) return;

      // 1. 選中月曆或課表日期
      if (btn.dataset.date) {
        selectDate(btn.dataset.date, true);
        return;
      }

      // 2. 點擊雙空檔條的半小時格
      if (btn.dataset.slotScope === 'create' && btn.dataset.slotStart) {
        const res = pickSlotTime(state.draft, state.draft.dateISO, state.draft.tid, state.draft.sid, btn.dataset.slotStart, null);
        state.submitErrors = [];
        syncDraftInputsToDom();
        updateSchedulerLivePanels();
        if (res && res.busy) emitToast(res.message, 'danger');
        else if (res && res.tooShort) emitToast(res.message, 'warn');
        else if (res && res.snapped) emitToast(`已自動對齊可預約 90 分鐘時段：${state.draft.start}–${state.draft.end}`, 'ok');
        return;
      }

      // 3. 點擊共同可預約時段 Chip
      if (btn.dataset.winScope === 'create' && btn.dataset.winStart && btn.dataset.winEnd) {
        const ws = toMinutes(btn.dataset.winStart);
        const we = toMinutes(btn.dataset.winEnd);
        state.draft.start = fromMinutes(ws);
        state.draft.end = fromMinutes(Math.min(ws + MIN_LESSON_MIN, we));
        state.submitErrors = [];
        syncDraftInputsToDom();
        updateSchedulerLivePanels();
        emitToast(`已填入時段：${state.draft.start}–${state.draft.end}`, 'ok');
        return;
      }

      const action = btn.dataset.action;
      if (!action) return;

      if (action === 'prev-month') {
        const prev = shiftMonth(state.viewYear, state.viewMonth, -1);
        state.viewYear = prev.year;
        state.viewMonth = prev.month;
        renderAll(false);
      } else if (action === 'next-month') {
        const next = shiftMonth(state.viewYear, state.viewMonth, 1);
        state.viewYear = next.year;
        state.viewMonth = next.month;
        renderAll(false);
      } else if (action === 'goto-today') {
        selectDate(isValidISO(todayFn()) ? todayFn() : localTodayISO(), true);
      } else if (action === 'clear-filters') {
        state.filters = { tid: '', sid: '', subj: '', mode: '', search: '' };
        rootEl.querySelectorAll('[data-filter]').forEach(el => { el.value = ''; });
        renderAll(false);
        emitToast('已清除全部篩選條件', 'ok');
      } else if (action === 'jump-scheduler') {
        state.draft.dateISO = state.selectedDate;
        syncDraftInputsToDom();
        updateSchedulerLivePanels();
        const panel = rootEl.querySelector('[data-role="scheduler-panel"]');
        if (panel && typeof panel.scrollIntoView === 'function') {
          const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        }
        const topicInput = rootEl.querySelector('[data-draft="topic"]');
        if (topicInput) setTimeout(() => topicInput.focus({ preventScroll: true }), 180);
      } else if (action === 'dismiss-prefill') {
        state.prefill = null;
        updateSchedulerLivePanels();
        if (typeof opts.onClearPrefill === 'function') opts.onClearPrefill();
      } else if (action === 'edit-lesson' && btn.dataset.lessonId) {
        openEditModal(btn.dataset.lessonId, btn);
      } else if (action === 'delete-lesson' && btn.dataset.lessonId) {
        openDeleteModal(btn.dataset.lessonId, btn);
      } else if (action === 'report-lesson' && btn.dataset.lessonId) {
        if (typeof opts.onOpenReport === 'function') opts.onOpenReport(btn.dataset.lessonId);
      }
    }

    function onRootChange(e) {
      const target = e.target;
      if (target.dataset && target.dataset.filter) {
        state.filters[target.dataset.filter] = target.value;
        const filtered = getFilteredLessons();
        updateFilterStats(filtered);
        renderMonthCalendar(filtered);
        renderDayTimeline(filtered);
        renderLessonsTable(filtered);
        return;
      }
      if (target.dataset && target.dataset.draft) {
        const key = target.dataset.draft;
        state.draft[key] = target.value;
        state.submitErrors = [];
        if (key === 'dateISO' && isValidISO(target.value)) {
          state.selectedDate = target.value;
          const p = parseISO(target.value);
          state.viewYear = p.y;
          state.viewMonth = p.m;
          const filtered = getFilteredLessons();
          updateFilterStats(filtered);
          renderMonthCalendar(filtered);
          renderDayTimeline(filtered);
          renderLessonsTable(filtered);
          if (typeof opts.onDateChange === 'function') opts.onDateChange(target.value);
        }
        updateSchedulerLivePanels();
      }
    }

    function onRootInput(e) {
      const target = e.target;
      if (target.dataset && target.dataset.filter === 'search') {
        state.filters.search = target.value;
        const filtered = getFilteredLessons();
        updateFilterStats(filtered);
        renderMonthCalendar(filtered);
        renderDayTimeline(filtered);
        renderLessonsTable(filtered);
        return;
      }
      if (target.dataset && target.dataset.draft === 'topic') {
        state.draft.topic = target.value;
        if (state.submitErrors.length) {
          state.submitErrors = [];
          rootEl.querySelector('[data-role="form-alert"]').innerHTML = '';
        }
      }
    }

    function onRootSubmit(e) {
      if (!e.target || e.target.dataset.role !== 'create-form') return;
      e.preventDefault();
      const draftPayload = Object.assign({}, state.draft, { topic: String(state.draft.topic || '').trim() });
      const checkRes = validateLesson(draftPayload, getLessons(), getUserById, null);
      const errs = [...checkRes.errors];
      if (!draftPayload.topic) {
        errs.push('請填寫本堂課題名稱');
      }

      if (errs.length > 0) {
        state.submitErrors = errs;
        updateSchedulerLivePanels();
        emitToast(`攔截排課：${errs[0]}`, 'danger');
        return;
      }

      if (typeof opts.onCreateLesson !== 'function') {
        emitToast('尚未連接建立排課回調', 'danger');
        return;
      }
      const result = opts.onCreateLesson(draftPayload);
      if (result && result.ok === false) {
        const msg = result.message || '建立排課失敗，請檢查輸入';
        state.submitErrors = [msg];
        updateSchedulerLivePanels();
        emitToast(msg, 'danger');
        return;
      }

      // 成功：清空課題、保留日期、清除 prefill 提示、刷新視圖
      state.draft.topic = '';
      state.submitErrors = [];
      if (state.prefill) {
        state.prefill = null;
        if (typeof opts.onClearPrefill === 'function') opts.onClearPrefill();
      }
      syncDraftInputsToDom();
      renderAll(false);
      emitToast((result && result.message) || '排課建立成功（已通過四重硬防線校驗）', 'ok');
    }

    // ── Modal 事件委託 ──
    function onModalClick(e) {
      const target = e.target;
      if (target.dataset && target.dataset.modalClose === 'backdrop') {
        closeModal();
        return;
      }
      const btn = target.closest('button');
      if (!btn || !modalHost.contains(btn)) return;

      if (btn.dataset.modalClose === 'btn') {
        closeModal();
        return;
      }

      if (btn.dataset.slotScope === 'edit' && btn.dataset.slotStart && state.editState) {
        const ed = state.editState;
        const res = pickSlotTime(ed.draft, ed.draft.dateISO, ed.draft.tid, ed.draft.sid, btn.dataset.slotStart, ed.id);
        ed.errors = [];
        const sSel = modalHost.querySelector('[data-edit="start"]');
        const eSel = modalHost.querySelector('[data-edit="end"]');
        if (sSel) sSel.value = ed.draft.start;
        if (eSel) eSel.value = ed.draft.end;
        updateEditModalLivePanels();
        if (res && res.busy) emitToast(res.message, 'danger');
        else if (res && res.tooShort) emitToast(res.message, 'warn');
        return;
      }

      if (btn.dataset.winScope === 'edit' && btn.dataset.winStart && btn.dataset.winEnd && state.editState) {
        const ed = state.editState;
        const ws = toMinutes(btn.dataset.winStart);
        const we = toMinutes(btn.dataset.winEnd);
        ed.draft.start = fromMinutes(ws);
        ed.draft.end = fromMinutes(Math.min(ws + MIN_LESSON_MIN, we));
        ed.errors = [];
        const sSel = modalHost.querySelector('[data-edit="start"]');
        const eSel = modalHost.querySelector('[data-edit="end"]');
        if (sSel) sSel.value = ed.draft.start;
        if (eSel) eSel.value = ed.draft.end;
        updateEditModalLivePanels();
        emitToast(`已填入時段：${ed.draft.start}–${ed.draft.end}`, 'ok');
        return;
      }

      if (btn.dataset.action === 'confirm-delete' && state.deleteState) {
        const id = state.deleteState.id;
        if (typeof opts.onDeleteLesson !== 'function') {
          emitToast('尚未連接刪除回調', 'danger');
          return;
        }
        const res = opts.onDeleteLesson(id);
        if (res && res.ok === false) {
          emitToast(res.message || '刪除課堂失敗', 'danger');
          return;
        }
        closeModal();
        renderAll(true);
        emitToast((res && res.message) || `已刪除課堂 ${id}`, 'ok');
      }
    }

    function onModalChange(e) {
      if (!state.editState || !e.target.dataset || !e.target.dataset.edit) return;
      state.editState.draft[e.target.dataset.edit] = e.target.value;
      state.editState.errors = [];
      updateEditModalLivePanels();
    }

    function onModalInput(e) {
      if (!state.editState || !e.target.dataset || e.target.dataset.edit !== 'topic') return;
      state.editState.draft.topic = e.target.value;
    }

    function onModalSubmit(e) {
      if (!state.editState || !e.target || e.target.dataset.role !== 'edit-form') return;
      e.preventDefault();
      const ed = state.editState;
      const patch = Object.assign({}, ed.draft, { topic: String(ed.draft.topic || '').trim() });
      const checkRes = validateLesson(patch, getLessons(), getUserById, ed.id);
      const errs = [...checkRes.errors];
      if (!patch.topic) errs.push('請填寫本堂課題名稱');

      if (errs.length > 0) {
        ed.errors = errs;
        updateEditModalLivePanels();
        emitToast(`攔截修改：${errs[0]}`, 'danger');
        return;
      }

      if (typeof opts.onUpdateLesson !== 'function') {
        emitToast('尚未連接更新排課回調', 'danger');
        return;
      }
      const res = opts.onUpdateLesson(ed.id, patch);
      if (res && res.ok === false) {
        const msg = res.message || '儲存修改失敗';
        ed.errors = [msg];
        updateEditModalLivePanels();
        emitToast(msg, 'danger');
        return;
      }

      const movedDate = patch.dateISO;
      closeModal();
      if (isValidISO(movedDate)) {
        state.selectedDate = movedDate;
        const p = parseISO(movedDate);
        state.viewYear = p.y;
        state.viewMonth = p.m;
        state.draft.dateISO = movedDate;
        syncDraftInputsToDom();
      }
      renderAll(true);
      emitToast((res && res.message) || `已更新課堂 ${ed.id}`, 'ok');
    }

    function onKeyDown(e) {
      if (e.key === 'Escape' && (state.editState || state.deleteState)) {
        e.preventDefault();
        closeModal();
      }
    }

    rootEl.addEventListener('click', onRootClick);
    rootEl.addEventListener('change', onRootChange);
    rootEl.addEventListener('input', onRootInput);
    rootEl.addEventListener('submit', onRootSubmit);
    modalHost.addEventListener('click', onModalClick);
    modalHost.addEventListener('change', onModalChange);
    modalHost.addEventListener('input', onModalInput);
    modalHost.addEventListener('submit', onModalSubmit);
    document.addEventListener('keydown', onKeyDown);

    // 首次完整渲染
    renderAll(true);

    return {
      refresh() {
        renderAll(true);
        if (state.editState) updateEditModalLivePanels();
      },
      setSelectedDate(iso) {
        selectDate(iso, false);
      },
      applyPrefill(prefill) {
        applyPrefillToState(prefill, true);
      },
      destroy() {
        rootEl.removeEventListener('click', onRootClick);
        rootEl.removeEventListener('change', onRootChange);
        rootEl.removeEventListener('input', onRootInput);
        rootEl.removeEventListener('submit', onRootSubmit);
        modalHost.removeEventListener('click', onModalClick);
        modalHost.removeEventListener('change', onModalChange);
        modalHost.removeEventListener('input', onModalInput);
        modalHost.removeEventListener('submit', onModalSubmit);
        document.removeEventListener('keydown', onKeyDown);
        if (modalHost.parentNode) modalHost.parentNode.removeChild(modalHost);
        if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      }
    };
  }

  return {
    SLOTS,
    toMinutes,
    fromMinutes,
    validateLesson,
    computeFreeWindows,
    mount
  };
});
