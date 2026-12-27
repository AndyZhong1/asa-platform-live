/**
 * ASA 知星數理（AstraSight Academy）真實 DSE 題庫查詢中心與組卷抽屜
 * ---------------------------------------------------------------------------
 * 完全獨立可複用模組：官網（public 模式）與 Wave 4 TA 出題（ta 模式）共用。
 * 依賴：
 *   - shared/css/tokens.css
 *   - shared/css/question-hub.css
 *   - shared/js/math-render.js (window.ASAMath)
 *   - shared/js/store.js       (window.ASAStore)
 * 掛載全域物件：window.ASAQuestionHub（瀏覽器）/ module.exports（Node.js CommonJS）
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module && typeof module.exports === "object") {
    module.exports = api;
  }
  if (typeof root === "object" && root) {
    root.ASAQuestionHub = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function (root) {
  "use strict";

  var MAX_BASKET = 10;
  var SEARCH_DEBOUNCE_MS = 180;
  var JUNIOR_JUMP_CODES = ["S4_MATH_QUAD", "S4_MATH_STR_LINE", "S4_MATH_POLY"];

  var TRACK_ORDER = ["Core", "M1", "M2"];
  var DIFF_ORDER = ["basic", "standard", "integrated", "challenge"];
  var GRADE_ORDER = ["ALL", "S1", "S2", "S3", "S4", "S5", "S6"];
  var TYPE_ORDER = ["ALL", "mc", "short", "long", "structured"];

  var I18N = {
    "zh-Hant": {
      summaryTotal: "共收錄 {units} 個單元 · {total} 道雙語真題 · 當前篩選命中 {matched} 題",
      summaryPartialNote: "（含 {n} 個更新中單元）",
      statWeakness: "弱點書籤 {n}",
      statBasket: "組卷籃 {n}/{max}",
      gradeLabel: "年級",
      gradeAll: "全部",
      trackLabel: "科目軌道",
      trackAll: "全部",
      trackCore: "數學 Core",
      trackM1: "M1",
      trackM2: "M2",
      trackSeniorOnly: "高中 S4–S6 限定",
      moiLabel: "教材語言",
      moiIndependent: "獨立於介面語言",
      moiCMI: "中數 CMI",
      moiEMI: "英數 EMI",
      typeLabel: "題型",
      typeAll: "全部題型",
      typeMC: "MC 選擇題",
      typeShort: "短答",
      typeLong: "長題",
      typeStructured: "結構化",
      searchLabel: "關鍵詞搜尋",
      searchPlaceholder: "搜尋題幹、題號（如 QUAD-INT-1）或考點標籤…",
      clearSearch: "清空搜尋",
      diffAll: "全部難度",
      diffBasic: "基礎",
      diffStandard: "標準",
      diffIntegrated: "綜合",
      diffChallenge: "挑戰",
      matrixToggleShow: "展開單元膠囊矩陣",
      matrixToggleHide: "收起單元膠囊矩陣",
      matrixStatusAll: "全部 {total} 單元 · 命中 {matched} 題",
      matrixStatusSelected: "已選 {selected} 單元 · 命中 {matched} 題",
      matrixResetAll: "重置全部篩選",
      matrixClearUnits: "清除所選單元",
      matrixDeselectGroup: "全不選",
      matrixSelectGroup: "全選此組",
      partialBadge: "更新中",
      plannedHeading: "規劃中 Core 單元（{n} 個，暫無題目）",
      plannedBadge: "規劃中",
      resultsShowing: "顯示第 {from}–{to} 題，共 {total} 題",
      resultsEmpty: "共 0 題",
      pageSizeLabel: "每頁題數",
      pageSizeOption: "{n} 題／頁",
      pagePrev: "上一頁",
      pageNext: "下一頁",
      pageIndicator: "第 {cur} / {total} 頁",
      loadingUnitError: "部分單元資料載入失敗，請重試。",
      retryBtn: "重新載入",
      marksUnit: "{m}M",
      estMinUnit: "約 {m} 分鐘",
      poolMicro: "考點精練",
      poolIntegrated: "跨點綜合",
      moiFallbackNotice: "此題暫無 {moi} 版本，現顯示可用語言版本。",
      selfCheckCorrect: "答對了！可展開下方詳解核對評分步驟與易錯點。",
      selfCheckWrong: "暫未選中正確答案（參考答案為 {ans}），展開詳解看看關鍵步驟與常見陷阱。",
      toggleSolutionShow: "展開答案、詳解步驟與常見陷阱",
      toggleSolutionHide: "收起答案與詳解",
      answerLabel: "參考答案",
      stepsLabel: "評分步驟（Marking Scheme）",
      trapLabel: "常見陷阱（Common Trap）",
      trapEmiPending: "English common-trap notes are being prepared for this item.",
      weaknessAdd: "標記弱點",
      weaknessRemove: "已標記弱點",
      basketAdd: "加入組卷籃",
      basketIn: "已在組卷籃",
      basketLimitToast: "每堂課後精練堅持 ≤10 題，建議先從組卷籃移除 1 題",
      basketAddedToast: "已加入組卷籃（{n}/10）",
      basketRemovedToast: "已從組卷籃移除（{n}/10）",
      basketDupToast: "此題已在組卷籃內",
      weakAddedToast: "已標記為弱點題目",
      weakRemovedToast: "已取消弱點標記",
      fallbackM2ToJunior: "M1／M2 為香港高中（S4–S6）延伸課程，切換至 {grade} 後已自動回退科目為數學 Core。",
      juniorTitle: "初中（S1–S3）題庫編纂中",
      juniorDesc: "目前真實題庫共收錄 34 個高中（S4–S6）單元、2,864 道雙語真題，暫未收錄 S1–S3 題目。我們堅持零假題原則，你可以一鍵跳轉至 S4 必修基礎單元立即體驗真實題庫：",
      juniorJumpHint: "跳轉至 S4 必修基礎",
      emptyTitle: "找不到符合條件的題目",
      emptyDesc: "請放寬難度、題型或關鍵詞條件，或一鍵重置所有篩選條件重新瀏覽。",
      emptyResetBtn: "一鍵重置篩選",
      fileProtoTitle: "需要透過本地 HTTP 服務讀取真實題庫",
      fileProtoDesc: "瀏覽器安全策略會限制直接雙擊打開（file://）的網頁讀取本地 JSON 題庫。請在 asa-platform 目錄啟動輕量伺服器，再瀏覽 http://localhost:8765/：",
      fileProtoCopy: "複製啟動指令",
      fileProtoCopied: "已複製啟動指令",
      fetchErrTitle: "題庫索引載入失敗",
      fetchErrDesc: "暫時無法讀取 shared/data/ 題庫文件，請確認本地伺服器正在運行後重試。",
      floatOpen: "組卷籃",
      floatWeak: "弱點 {n}",
      floatMini: "組卷 {n}/{max}",
      floatCollapse: "折疊浮條",
      floatExpand: "展開組卷浮條並開啟預覽",
      drawerTitle: "精練組卷籃預覽（≤10 題）",
      drawerClose: "關閉組卷抽屜",
      slotLabel: "已選 {n} / {max} 題",
      slotFull: "已達上限 {max} 題",
      toolFillWeak: "按弱點補齊至 10 題",
      toolBalanced: "均衡配比 (4+4+2)",
      toolClear: "清空",
      viewStudent: "學生題卷（隱藏答案）",
      viewTeacher: "教師／家長詳解卷",
      drawerEmptyTitle: "組卷籃還是空的",
      drawerEmptyDesc: "可在左側題卡點擊「加入組卷籃」，或直接使用上方「按弱點補齊」或「均衡配比」快速組成 ≤10 題精練卷。",
      moveUp: "上移此題",
      moveDown: "下移此題",
      removeItem: "從組卷籃移除",
      syncBtn: "一鍵同步至內部平台",
      syncDone: "已同步 {n} 題至內部平台組卷籃。",
      syncGoPlatform: "前往內部平台",
      taTxtBtn: "下載 .txt",
      taJsonBtn: "下載 .json",
      taCopyBtn: "複製出題包",
      taPrintBtn: "列印預覽",
      toastWeakFilled: "已補齊至 {n} 題（優先加入 {w} 道弱點題）",
      toastBalanced: "已按均衡配比選出 {n} 題（基礎 {b} · 標準／綜合 {s} · 挑戰 {c}）",
      toastCleared: "已清空組卷籃",
      toastCopiedPack: "已複製出題包文字",
      toastCopyFail: "無法存取剪貼簿，請改用下載 .txt",
      toastEmptyExport: "請先加入至少 1 題",
      toastBookHint: "已開啟預約試堂",
      paperHeading: "ASA 知星數理 · 課後精練卷",
      paperSubStudent: "學生題卷（{n} 題 · 總分 {m} 分）",
      paperSubTeacher: "教師／家長詳解卷（{n} 題 · 總分 {m} 分 · 含 MS 與常見陷阱）",
      dismiss: "知道了",
    },
    "zh-Hans": {
      summaryTotal: "共收录 {units} 个单元 · {total} 道双语真题 · 当前筛选命中 {matched} 题",
      summaryPartialNote: "（含 {n} 个更新中单元）",
      statWeakness: "弱点书签 {n}",
      statBasket: "组卷篮 {n}/{max}",
      gradeLabel: "年级",
      gradeAll: "全部",
      trackLabel: "科目轨道",
      trackAll: "全部",
      trackCore: "数学 Core",
      trackM1: "M1",
      trackM2: "M2",
      trackSeniorOnly: "高中 S4–S6 限定",
      moiLabel: "教材语言",
      moiIndependent: "独立于界面语言",
      moiCMI: "中数 CMI",
      moiEMI: "英数 EMI",
      typeLabel: "题型",
      typeAll: "全部题型",
      typeMC: "MC 选择题",
      typeShort: "短答",
      typeLong: "长题",
      typeStructured: "结构化",
      searchLabel: "关键词搜寻",
      searchPlaceholder: "搜寻题干、题号（如 QUAD-INT-1）或考点标签…",
      clearSearch: "清空搜寻",
      diffAll: "全部难度",
      diffBasic: "基础",
      diffStandard: "标准",
      diffIntegrated: "综合",
      diffChallenge: "挑战",
      matrixToggleShow: "展开单元胶囊矩阵",
      matrixToggleHide: "收起单元胶囊矩阵",
      matrixStatusAll: "全部 {total} 单元 · 命中 {matched} 题",
      matrixStatusSelected: "已选 {selected} 单元 · 命中 {matched} 题",
      matrixResetAll: "重置全部筛选",
      matrixClearUnits: "清除所选单元",
      matrixDeselectGroup: "全不选",
      matrixSelectGroup: "全选此组",
      partialBadge: "更新中",
      plannedHeading: "规划中 Core 单元（{n} 个，暂无题目）",
      plannedBadge: "规划中",
      resultsShowing: "显示第 {from}–{to} 题，共 {total} 题",
      resultsEmpty: "共 0 题",
      pageSizeLabel: "每页题数",
      pageSizeOption: "{n} 题／页",
      pagePrev: "上一页",
      pageNext: "下一页",
      pageIndicator: "第 {cur} / {total} 页",
      loadingUnitError: "部分单元资料加载失败，请重试。",
      retryBtn: "重新加载",
      marksUnit: "{m}M",
      estMinUnit: "约 {m} 分钟",
      poolMicro: "考点精练",
      poolIntegrated: "跨点综合",
      moiFallbackNotice: "此题暂无 {moi} 版本，现显示可用语言版本。",
      selfCheckCorrect: "答对了！可展开下方详解核对评分步骤与易错点。",
      selfCheckWrong: "暂未选中正确答案（参考答案为 {ans}），展开详解查看关键步骤与常见陷阱。",
      toggleSolutionShow: "展开答案、详解步骤与常见陷阱",
      toggleSolutionHide: "收起答案与详解",
      answerLabel: "参考答案",
      stepsLabel: "评分步骤（Marking Scheme）",
      trapLabel: "常见陷阱（Common Trap）",
      trapEmiPending: "English common-trap notes are being prepared for this item.",
      weaknessAdd: "标记弱点",
      weaknessRemove: "已标记弱点",
      basketAdd: "加入组卷篮",
      basketIn: "已在组卷篮",
      basketLimitToast: "每堂课后精练坚持 ≤10 题，建议先从组卷篮移除 1 题",
      basketAddedToast: "已加入组卷篮（{n}/10）",
      basketRemovedToast: "已从组卷篮移除（{n}/10）",
      basketDupToast: "此题已在组卷篮内",
      weakAddedToast: "已标记为弱点题目",
      weakRemovedToast: "已取消弱点标记",
      fallbackM2ToJunior: "M1／M2 为香港高中（S4–S6）延伸课程，切换至 {grade} 后已自动回退科目为数学 Core。",
      juniorTitle: "初中（S1–S3）题库编纂中",
      juniorDesc: "目前真实题库共收录 34 个高中（S4–S6）单元、2,864 道双语真题，暂未收录 S1–S3 题目。我们坚持零假题原则，你可以一键跳转至 S4 必修基础单元立即体验真实题库：",
      juniorJumpHint: "跳转至 S4 必修基础",
      emptyTitle: "找不到符合条件的题目",
      emptyDesc: "请放宽难度、题型或关键词条件，或一键重置所有筛选条件重新浏览。",
      emptyResetBtn: "一键重置筛选",
      fileProtoTitle: "需要通过本地 HTTP 服务读取真实题库",
      fileProtoDesc: "浏览器安全策略会限制直接双击打开（file://）的网页读取本地 JSON 题库。请在 asa-platform 目录启动轻量服务器，再访问 http://localhost:8765/：",
      fileProtoCopy: "复制启动指令",
      fileProtoCopied: "已复制启动指令",
      fetchErrTitle: "题库索引加载失败",
      fetchErrDesc: "暂时无法读取 shared/data/ 题库文件，请确认本地服务器正在运行后重试。",
      floatOpen: "组卷篮",
      floatWeak: "弱点 {n}",
      floatMini: "组卷 {n}/{max}",
      floatCollapse: "折叠浮条",
      floatExpand: "展开组卷浮条并打开预览",
      drawerTitle: "精练组卷篮预览（≤10 题）",
      drawerClose: "关闭组卷抽屉",
      slotLabel: "已选 {n} / {max} 题",
      slotFull: "已达上限 {max} 题",
      toolFillWeak: "按弱点补齐至 10 题",
      toolBalanced: "均衡配比 (4+4+2)",
      toolClear: "清空",
      viewStudent: "学生题卷（隐藏答案）",
      viewTeacher: "教师／家长详解卷",
      drawerEmptyTitle: "组卷篮还是空的",
      drawerEmptyDesc: "可在左侧题卡点击“加入组卷篮”，或直接使用上方“按弱点补齐”或“均衡配比”快速组成 ≤10 题精练卷。",
      moveUp: "上移此题",
      moveDown: "下移此题",
      removeItem: "从组卷篮移除",
      syncBtn: "一键同步至内部平台",
      syncDone: "已同步 {n} 题至内部平台组卷篮。",
      syncGoPlatform: "前往内部平台",
      taTxtBtn: "下载 .txt",
      taJsonBtn: "下载 .json",
      taCopyBtn: "复制出题包",
      taPrintBtn: "打印预览",
      toastWeakFilled: "已补齐至 {n} 题（优先加入 {w} 道弱点题）",
      toastBalanced: "已按均衡配比选出 {n} 题（基础 {b} · 标准／综合 {s} · 挑战 {c}）",
      toastCleared: "已清空组卷篮",
      toastCopiedPack: "已复制出题包文字",
      toastCopyFail: "无法访问剪贴板，请改用下载 .txt",
      toastEmptyExport: "请先加入至少 1 题",
      toastBookHint: "已开启预约试堂",
      paperHeading: "ASA 知星数理 · 课后精练卷",
      paperSubStudent: "学生题卷（{n} 题 · 总分 {m} 分）",
      paperSubTeacher: "教师／家长详解卷（{n} 题 · 总分 {m} 分 · 含 MS 与常见陷阱）",
      dismiss: "知道了",
    },
    en: {
      summaryTotal: "{units} units · {total} bilingual items · {matched} matching current filters",
      summaryPartialNote: " ({n} unit updating)",
      statWeakness: "Bookmarks {n}",
      statBasket: "Basket {n}/{max}",
      gradeLabel: "Grade",
      gradeAll: "All",
      trackLabel: "Track",
      trackAll: "All",
      trackCore: "Core Math",
      trackM1: "M1",
      trackM2: "M2",
      trackSeniorOnly: "Senior secondary (S4–S6) only",
      moiLabel: "Paper Language",
      moiIndependent: "Independent of UI language",
      moiCMI: "CMI",
      moiEMI: "EMI",
      typeLabel: "Type",
      typeAll: "All Types",
      typeMC: "Multiple Choice",
      typeShort: "Short Answer",
      typeLong: "Long Question",
      typeStructured: "Structured",
      searchLabel: "Keyword Search",
      searchPlaceholder: "Search stem, ID (e.g. QUAD-INT-1), or subtopic tag…",
      clearSearch: "Clear search",
      diffAll: "All Levels",
      diffBasic: "Basic",
      diffStandard: "Standard",
      diffIntegrated: "Integrated",
      diffChallenge: "Challenge",
      matrixToggleShow: "Show Unit Chip Matrix",
      matrixToggleHide: "Hide Unit Chip Matrix",
      matrixStatusAll: "All {total} units · {matched} items",
      matrixStatusSelected: "{selected} unit(s) selected · {matched} items",
      matrixResetAll: "Reset All Filters",
      matrixClearUnits: "Clear Units",
      matrixDeselectGroup: "Clear group",
      matrixSelectGroup: "Select group",
      partialBadge: "Partial",
      plannedHeading: "Planned Core Units ({n}, coming soon)",
      plannedBadge: "Planned",
      resultsShowing: "Showing {from}–{to} of {total} items",
      resultsEmpty: "0 items",
      pageSizeLabel: "Per Page",
      pageSizeOption: "{n} / page",
      pagePrev: "Previous",
      pageNext: "Next",
      pageIndicator: "Page {cur} / {total}",
      loadingUnitError: "Some unit files failed to load. Please retry.",
      retryBtn: "Retry",
      marksUnit: "{m}M",
      estMinUnit: "~{m} min",
      poolMicro: "Subtopic Drill",
      poolIntegrated: "Integrated",
      moiFallbackNotice: "{moi} version is unavailable for this item; showing available language pack.",
      selfCheckCorrect: "Correct! Expand the solution below to review the marking scheme and notes.",
      selfCheckWrong: "Not quite (reference answer: {ans}). Expand the solution to check each step.",
      toggleSolutionShow: "Show Answer, Marking Steps & Common Trap",
      toggleSolutionHide: "Hide Answer & Solution",
      answerLabel: "Reference Answer",
      stepsLabel: "Marking Scheme Steps",
      trapLabel: "Common Trap",
      trapEmiPending: "English common-trap notes are being prepared for this item.",
      weaknessAdd: "Bookmark Weakness",
      weaknessRemove: "Bookmarked",
      basketAdd: "Add to Paper",
      basketIn: "In Basket",
      basketLimitToast: "Daily practice is capped at 10 items. Remove one item from the basket first.",
      basketAddedToast: "Added to paper basket ({n}/10)",
      basketRemovedToast: "Removed from paper basket ({n}/10)",
      basketDupToast: "This item is already in the basket",
      weakAddedToast: "Saved to weakness bookmarks",
      weakRemovedToast: "Removed from weakness bookmarks",
      fallbackM2ToJunior: "M1/M2 are senior secondary (S4–S6) tracks. Switched track back to Core Math for {grade}.",
      juniorTitle: "Junior Secondary Bank Coming Soon",
      juniorDesc: "Our live question bank currently covers 34 senior secondary (S4–S6) units with 2,864 bilingual items. Junior secondary (S1–S3) sets are being authored—no placeholder questions are shown. Jump directly to S4 Core foundational units to explore:",
      juniorJumpHint: "Jump to S4 Core Unit",
      emptyTitle: "No Matching Questions Found",
      emptyDesc: "Try relaxing the difficulty, type, or keyword filters, or reset all filters to browse the full bank.",
      emptyResetBtn: "Reset All Filters",
      fileProtoTitle: "Start a Local HTTP Server to Browse the Live Bank",
      fileProtoDesc: "Browser security blocks direct file:// pages from fetching local JSON bank files. Run a lightweight HTTP server inside asa-platform and open http://localhost:8765/:",
      fileProtoCopy: "Copy Command",
      fileProtoCopied: "Command copied",
      fetchErrTitle: "Failed to Load Question Bank Index",
      fetchErrDesc: "Could not read shared/data/ files. Check that the local server is running and try again.",
      floatOpen: "Paper Basket",
      floatWeak: "Weakness {n}",
      floatMini: "Paper {n}/{max}",
      floatCollapse: "Collapse floating bar",
      floatExpand: "Expand paper bar and preview",
      drawerTitle: "Paper Builder Preview (<=10 items)",
      drawerClose: "Close drawer",
      slotLabel: "{n} / {max} selected",
      slotFull: "Limit reached ({max})",
      toolFillWeak: "Fill from Weakness (to 10)",
      toolBalanced: "Balanced Mix (4+4+2)",
      toolClear: "Clear",
      viewStudent: "Student Paper (Hide Answers)",
      viewTeacher: "Teacher / Parent Solutions",
      drawerEmptyTitle: "Your paper basket is empty",
      drawerEmptyDesc: "Click Add to Paper on any card, or use Fill from Weakness / Balanced Mix above to build a focused <=10-item set.",
      moveUp: "Move up",
      moveDown: "Move down",
      removeItem: "Remove item",
      syncBtn: "Sync to Internal Platform",
      syncDone: "Synced {n} item(s) to the internal platform basket.",
      syncGoPlatform: "Open Platform",
      taTxtBtn: "Download .txt",
      taJsonBtn: "Download .json",
      taCopyBtn: "Copy Pack",
      taPrintBtn: "Print Preview",
      toastWeakFilled: "Filled basket to {n} items ({w} from bookmarks)",
      toastBalanced: "Built balanced set of {n} items ({b} basic · {s} std/int · {c} challenge)",
      toastCleared: "Paper basket cleared",
      toastCopiedPack: "Copied question pack text",
      toastCopyFail: "Clipboard unavailable—please download .txt instead",
      toastEmptyExport: "Add at least 1 item first",
      toastBookHint: "Opening trial booking",
      paperHeading: "AstraSight Academy · Daily Focused Practice",
      paperSubStudent: "Student Paper ({n} items · {m} marks total)",
      paperSubTeacher: "Teacher / Parent Solutions ({n} items · {m} marks · with MS & Traps)",
      dismiss: "Dismiss",
    },
  };

  /* Clean 1.5px stroke linear SVG icons (zero emojis) */
  function svg(d, extraClass) {
    return (
      '<svg class="asa-qh-ico' +
      (extraClass ? " " + extraClass : "") +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      d +
      "</svg>"
    );
  }

  var ICONS = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    chevronDown: svg('<path d="M6 9l6 6 6-6"/>', "asa-qh-matrix-chevron"),
    chevronRight: svg('<path d="M9 6l6 6-6 6"/>'),
    chevronLeft: svg('<path d="M15 6l-6 6 6 6"/>'),
    check: svg('<path d="M5 13l4 4L19 7"/>'),
    bookmark: svg('<path d="M6 4h12v17l-6-4-6 4V4z"/>'),
    bookmarkFill: '<svg class="asa-qh-ico" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4V4z"/></svg>',
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    basket: svg('<path d="M4 9h16l-1.5 10h-13L4 9z"/><path d="M8 9l4-5 4 5"/>'),
    alert: svg('<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
    up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    sparkles: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>'),
    compass: svg('<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>', "asa-qh-ico-lg"),
    layers: svg('<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>'),
    download: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1"/>'),
    print: svg('<path d="M6 9V3h12v6M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>'),
    server: svg('<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>', "asa-qh-ico-lg"),
    sync: svg('<path d="M21 12a9 9 0 01-15.4 6.4M3 12a9 9 0 0115.4-6.4"/><path d="M16 5h3v3M8 19H5v-3"/>'),
    reset: svg('<path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.7L3 8"/><path d="M3 3v5h5"/>'),
    eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
  };

  function escapeHtml(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatStr(tpl, vars) {
    return String(tpl || "").replace(/\{(\w+)\}/g, function (_, k) {
      return vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : "";
    });
  }

  function normalizeLang(lang) {
    if (lang === "zh-Hans" || lang === "en" || lang === "zh-Hant") return lang;
    return "zh-Hant";
  }

  function normalizeMoi(moi) {
    return moi === "EMI" ? "EMI" : "CMI";
  }

  function normalizeDataBase(base) {
    var s = String(base || "shared/data").trim().replace(/\/+$/, "");
    return s || "shared/data";
  }

  function getStore() {
    if (root && root.ASAStore) return root.ASAStore;
    // Minimal safe in-memory fallback if store.js is omitted
    var memWeak = [];
    var memBasket = [];
    return {
      MAX_BASKET: MAX_BASKET,
      getPrefs: function () { return { uiLang: "zh-Hant", moi: "CMI", theme: "default", appearance: "light" }; },
      setPrefs: function (p) { return p; },
      getWeakness: function () { return memWeak.slice(); },
      isWeakness: function (id) { return memWeak.some(function (x) { return x.id === id; }); },
      toggleWeakness: function (meta) {
        var idx = memWeak.findIndex(function (x) { return x.id === meta.id; });
        if (idx >= 0) { memWeak.splice(idx, 1); return { active: false, list: memWeak.slice() }; }
        memWeak.unshift(meta);
        return { active: true, list: memWeak.slice() };
      },
      getBasket: function () { return memBasket.slice(); },
      getBasketSnapshot: function () { return { version: 1, updatedAt: "", syncedFrom: "memory", items: memBasket.slice() }; },
      isInBasket: function (id) { return memBasket.some(function (x) { return x.id === id; }); },
      addToBasket: function (meta) {
        if (memBasket.some(function (x) { return x.id === meta.id; })) return { ok: false, reason: "duplicate", count: memBasket.length };
        if (memBasket.length >= MAX_BASKET) return { ok: false, reason: "limit", count: memBasket.length };
        memBasket.push(meta);
        return { ok: true, count: memBasket.length };
      },
      removeFromBasket: function (id) {
        var n = memBasket.length;
        memBasket = memBasket.filter(function (x) { return x.id !== id; });
        return { ok: memBasket.length !== n, count: memBasket.length };
      },
      replaceBasket: function (items) {
        memBasket = (items || []).slice(0, MAX_BASKET);
        return { version: 1, updatedAt: new Date().toISOString(), syncedFrom: "memory", items: memBasket.slice() };
      },
      clearBasket: function () {
        memBasket = [];
        return { version: 1, updatedAt: new Date().toISOString(), syncedFrom: "memory", items: [] };
      },
      subscribe: function () { return function () {}; },
    };
  }

  function renderMathInline(text) {
    if (root && root.ASAMath && typeof root.ASAMath.renderInline === "function") {
      return root.ASAMath.renderInline(text);
    }
    return escapeHtml(text);
  }

  function renderMathBlockOrInline(text) {
    var s = String(text === null || text === undefined ? "" : text);
    if (s.indexOf("\n") !== -1 && root && root.ASAMath && typeof root.ASAMath.renderBlock === "function") {
      return root.ASAMath.renderBlock(s);
    }
    return '<span class="asa-math">' + renderMathInline(s) + "</span>";
  }

  function renderMathSteps(steps) {
    if (root && root.ASAMath && typeof root.ASAMath.renderSteps === "function") {
      return root.ASAMath.renderSteps(steps);
    }
    if (!Array.isArray(steps) || !steps.length) return "";
    return (
      '<ol class="asa-steps">' +
      steps.map(function (st, i) {
        return '<li class="asa-step"><span class="asa-step-num" aria-hidden="true">' + (i + 1) + '</span><div class="asa-step-body">' + escapeHtml(st) + "</div></li>";
      }).join("") +
      "</ol>"
    );
  }

  function toPlainMath(text) {
    if (root && root.ASAMath && typeof root.ASAMath.stripToPlain === "function") {
      return root.ASAMath.stripToPlain(text);
    }
    return String(text || "");
  }

  function shufflePick(arr, count) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy.slice(0, Math.max(0, count));
  }

  function downloadBlob(filename, content, mimeType) {
    if (typeof document === "undefined" || typeof Blob === "undefined") return;
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ------------------------------------------------------------------
   * mount(containerEl, options)
   * ------------------------------------------------------------------ */
  function mount(containerEl, options) {
    if (!containerEl) {
      throw new Error("ASAQuestionHub.mount: containerEl is required.");
    }
    var opts = options || {};
    var store = getStore();
    var prefs = store.getPrefs ? store.getPrefs() : { uiLang: "zh-Hant", moi: "CMI" };

    if (root && root.ASAMath && typeof root.ASAMath.injectStyles === "function") {
      root.ASAMath.injectStyles();
    }

    var state = {
      mode: opts.mode === "ta" ? "ta" : "public",
      dataBase: normalizeDataBase(opts.dataBase),
      platformUrl: String(opts.platformUrl || "platform/index.html"),
      uiLang: normalizeLang(opts.uiLang || prefs.uiLang),
      moi: normalizeMoi(opts.moi || prefs.moi),
      grade: opts.initialGrade && GRADE_ORDER.indexOf(opts.initialGrade) !== -1 ? opts.initialGrade : "ALL",
      track: opts.initialTrack && ["ALL"].concat(TRACK_ORDER).indexOf(opts.initialTrack) !== -1 ? opts.initialTrack : "ALL",
      selectedUnits:
        opts.initialUnit && opts.initialUnit !== "ALL"
          ? Array.isArray(opts.initialUnit)
            ? opts.initialUnit.slice()
            : [String(opts.initialUnit)]
          : [],
      difficulty: opts.initialDifficulty && ["ALL"].concat(DIFF_ORDER).indexOf(opts.initialDifficulty) !== -1 ? opts.initialDifficulty : "ALL",
      type: opts.initialType && TYPE_ORDER.indexOf(opts.initialType) !== -1 ? opts.initialType : "ALL",
      search: String(opts.initialSearch || ""),
      pageSize: opts.pageSize === 20 ? 20 : 10,
      page: 1,
      matrixOpen: false,
      drawerOpen: false,
      drawerView: "student", // 'student' | 'teacher'
      publicBankInView: false,
      taCollapsed: opts.mode === "ta",
      taManualCollapse: null, // null = follow scroll; true/false = user override
      syncSuccessCount: null,
      notice: null, // { type: 'info'|'warn', textKey, vars }
      loadStatus: "loading", // 'loading' | 'ready' | 'file-protocol' | 'error'
      expandedIds: new Set(),
      mcAnswers: new Map(), // id -> 'A'|'B'|'C'|'D'
      lastChipPop: "",
      lastTriggerEl: null,
    };

    // Data cache
    var taxonomy = null;
    var bankIndex = null;
    var unitMetaMap = new Map(); // unit_code -> merged metadata
    var indexItemMap = new Map(); // id -> compact index item
    var unitCache = new Map(); // unit_code -> full unit json
    var inflightUnits = new Map(); // unit_code -> Promise
    var questionMap = new Map(); // id -> full question object
    var filteredAll = [];
    var diffCounts = { ALL: 0, basic: 0, standard: 0, integrated: 0, challenge: 0 };
    var searchTimer = null;
    var toastTimer = null;
    var destroyed = false;
    var lastRenderSeq = 0;

    // Build DOM skeleton
    var doc = containerEl.ownerDocument || document;
    var rootEl = doc.createElement("section");
    rootEl.className = "asa-qh-root";
    rootEl.setAttribute("data-qh-mode", state.mode);
    containerEl.innerHTML = "";
    containerEl.appendChild(rootEl);

    // Floating basket bar & drawer & toast live on document.body (or container fallback) for safe z-index
    var portalHost = doc.body || containerEl;
    var floatEl = doc.createElement("div");
    floatEl.className = "asa-qh-float-bar";
    floatEl.setAttribute("data-qh-mode", state.mode);
    portalHost.appendChild(floatEl);
    var floatIO = null;
    var floatRaf = 0;

    var drawerEl = doc.createElement("div");
    drawerEl.className = "asa-qh-drawer-root";
    drawerEl.hidden = true;
    drawerEl.setAttribute("role", "dialog");
    drawerEl.setAttribute("aria-modal", "true");
    portalHost.appendChild(drawerEl);

    var toastEl = doc.createElement("div");
    toastEl.className = "asa-qh-toast";
    toastEl.hidden = true;
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    portalHost.appendChild(toastEl);

    function dict() {
      return I18N[state.uiLang] || I18N["zh-Hant"];
    }

    function t(key, vars) {
      var d = dict();
      var raw = Object.prototype.hasOwnProperty.call(d, key) ? d[key] : key;
      return vars ? formatStr(raw, vars) : raw;
    }

    function emitStateChange() {
      if (typeof opts.onStateChange === "function") {
        try {
          opts.onStateChange(getState());
        } catch (_) {
          // Ignore host callback error
        }
      }
    }

    function showToast(msg, isWarn) {
      if (destroyed) return;
      var siteToast = doc.getElementById("asa-toast");
      if (siteToast) siteToast.classList.remove("is-visible");
      toastEl.textContent = msg;
      toastEl.className = "asa-qh-toast" + (isWarn ? " is-warn" : "");
      toastEl.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        if (!destroyed) toastEl.hidden = true;
      }, isWarn ? 3600 : 2400);
    }

    function unitTitle(meta) {
      if (!meta) return "";
      if (state.uiLang === "en") return meta.title_en || meta.unit_code;
      return meta.title_zh || meta.title_en || meta.unit_code;
    }

    function domainTitle(meta) {
      if (!meta) return "";
      if (state.uiLang === "en") return meta.domain_en || "";
      return meta.domain_zh || meta.domain_en || "";
    }

    function trackLabel(tr) {
      var d = dict();
      if (tr === "Core") return d.trackCore;
      if (tr === "M1") return d.trackM1;
      if (tr === "M2") return d.trackM2;
      return d.trackAll;
    }

    function typeLabel(tp) {
      var d = dict();
      if (tp === "mc") return d.typeMC;
      if (tp === "short") return d.typeShort;
      if (tp === "long") return d.typeLong;
      if (tp === "structured") return d.typeStructured;
      return d.typeAll;
    }

    function diffLabel(df) {
      var d = dict();
      if (df === "basic") return d.diffBasic;
      if (df === "standard") return d.diffStandard;
      if (df === "integrated") return d.diffIntegrated;
      if (df === "challenge") return d.diffChallenge;
      return d.diffAll;
    }

    function isJuniorGrade(g) {
      return g === "S1" || g === "S2" || g === "S3";
    }

    function itemMatchesGrade(item, grade) {
      if (!grade || grade === "ALL") return true;
      if (isJuniorGrade(grade)) return false;
      if (item.y) return item.y.indexOf(grade) === 0;
      var meta = unitMetaMap.get(item.u);
      return !!(meta && Array.isArray(meta.grade_range) && meta.grade_range.indexOf(grade) !== -1);
    }

    function computeFilters() {
      var emptyCounts = { ALL: 0, basic: 0, standard: 0, integrated: 0, challenge: 0 };
      if (!bankIndex || !Array.isArray(bankIndex.items)) {
        filteredAll = [];
        diffCounts = emptyCounts;
        return;
      }
      var kw = state.search.trim().toLowerCase();
      var unitSet = state.selectedUnits.length > 0 ? new Set(state.selectedUnits) : null;

      var baseMatched = [];
      for (var i = 0; i < bankIndex.items.length; i += 1) {
        var it = bankIndex.items[i];
        if (!itemMatchesGrade(it, state.grade)) continue;
        if (state.track !== "ALL" && it.tr !== state.track) continue;
        if (state.type !== "ALL" && it.t !== state.type) continue;
        if (unitSet && !unitSet.has(it.u)) continue;
        if (kw) {
          var meta = unitMetaMap.get(it.u);
          var hay = (
            it.id +
            " " +
            (it.qz || "") +
            " " +
            (it.qe || "") +
            " " +
            (Array.isArray(it.tags) ? it.tags.join(" ") : "") +
            " " +
            (meta ? (meta.title_zh || "") + " " + (meta.title_en || "") : "")
          ).toLowerCase();
          if (hay.indexOf(kw) === -1) continue;
        }
        baseMatched.push(it);
      }

      emptyCounts.ALL = baseMatched.length;
      for (var j = 0; j < baseMatched.length; j += 1) {
        var dKey = baseMatched[j].d;
        if (Object.prototype.hasOwnProperty.call(emptyCounts, dKey)) {
          emptyCounts[dKey] += 1;
        }
      }
      diffCounts = emptyCounts;

      if (state.difficulty === "ALL") {
        filteredAll = baseMatched;
      } else {
        filteredAll = baseMatched.filter(function (it) { return it.d === state.difficulty; });
      }

      var totalPages = Math.max(1, Math.ceil(filteredAll.length / state.pageSize));
      if (state.page > totalPages) state.page = totalPages;
      if (state.page < 1) state.page = 1;
    }

    /* ------------------------------------------------------------------
     * Data fetching & lazy unit caching
     * ------------------------------------------------------------------ */
    function isFileProtocol() {
      try {
        return !!(root && root.location && root.location.protocol === "file:");
      } catch (_) {
        return false;
      }
    }

    function mergeUnitMetadata() {
      unitMetaMap.clear();
      indexItemMap.clear();
      var idxCountMap = new Map();
      if (bankIndex && Array.isArray(bankIndex.units)) {
        bankIndex.units.forEach(function (u) {
          idxCountMap.set(u.unit_code, u.question_count);
        });
      }
      if (taxonomy && Array.isArray(taxonomy.units)) {
        taxonomy.units.forEach(function (u) {
          var qCount = u.stats && typeof u.stats.question_count === "number"
            ? u.stats.question_count
            : idxCountMap.has(u.unit_code)
              ? idxCountMap.get(u.unit_code)
              : 0;
          unitMetaMap.set(u.unit_code, Object.assign({}, u, { question_count: qCount }));
        });
      } else if (bankIndex && Array.isArray(bankIndex.units)) {
        bankIndex.units.forEach(function (u) {
          unitMetaMap.set(u.unit_code, Object.assign({}, u));
        });
      }
      if (bankIndex && Array.isArray(bankIndex.items)) {
        bankIndex.items.forEach(function (it) {
          indexItemMap.set(it.id, it);
        });
      }
    }

    function loadInitialData() {
      if (destroyed) return Promise.resolve();
      if (isFileProtocol()) {
        state.loadStatus = "file-protocol";
        renderAll();
        return Promise.resolve();
      }
      state.loadStatus = "loading";
      renderAll();

      var taxUrl = state.dataBase + "/taxonomy.json";
      var idxUrl = state.dataBase + "/bank_index.json";

      return Promise.all([
        fetch(taxUrl, { cache: "no-cache" }).then(function (r) {
          if (!r.ok) throw new Error("taxonomy HTTP " + r.status);
          return r.json();
        }),
        fetch(idxUrl, { cache: "no-cache" }).then(function (r) {
          if (!r.ok) throw new Error("bank_index HTTP " + r.status);
          return r.json();
        }),
      ])
        .then(function (results) {
          if (destroyed) return;
          taxonomy = results[0];
          bankIndex = results[1];
          mergeUnitMetadata();
          // Filter out any initial selectedUnits that don't exist
          state.selectedUnits = state.selectedUnits.filter(function (code) {
            return unitMetaMap.has(code);
          });
          state.loadStatus = "ready";
          computeFilters();
          renderAll();
          ensureCurrentPageUnitsLoaded();
        })
        .catch(function () {
          if (destroyed) return;
          state.loadStatus = "error";
          renderAll();
        });
    }

    function ensureUnitLoaded(unitCode) {
      if (!unitCode) return Promise.resolve(null);
      if (unitCache.has(unitCode)) return Promise.resolve(unitCache.get(unitCode));
      if (inflightUnits.has(unitCode)) return inflightUnits.get(unitCode);
      if (isFileProtocol()) return Promise.reject(new Error("file-protocol"));

      var url = state.dataBase + "/units/" + encodeURIComponent(unitCode) + ".json";
      var p = fetch(url, { cache: "force-cache" })
        .then(function (r) {
          if (!r.ok) throw new Error("unit HTTP " + r.status);
          return r.json();
        })
        .then(function (json) {
          unitCache.set(unitCode, json);
          if (json && Array.isArray(json.questions)) {
            json.questions.forEach(function (q) {
              questionMap.set(q.id, q);
            });
          }
          inflightUnits.delete(unitCode);
          return json;
        })
        .catch(function (err) {
          inflightUnits.delete(unitCode);
          throw err;
        });
      inflightUnits.set(unitCode, p);
      return p;
    }

    function ensureUnitsForItems(items) {
      var needed = [];
      var seen = new Set();
      for (var i = 0; i < items.length; i += 1) {
        var code = items[i].unit_code || items[i].u;
        if (code && !unitCache.has(code) && !seen.has(code)) {
          seen.add(code);
          needed.push(code);
        }
      }
      if (needed.length === 0) return Promise.resolve({ failed: [] });
      var failed = [];
      return Promise.all(
        needed.map(function (code) {
          return ensureUnitLoaded(code).catch(function () {
            failed.push(code);
            return null;
          });
        })
      ).then(function () {
        return { failed: failed };
      });
    }

    function getCurrentPageItems() {
      var start = (state.page - 1) * state.pageSize;
      return filteredAll.slice(start, start + state.pageSize);
    }

    function ensureCurrentPageUnitsLoaded() {
      if (state.loadStatus !== "ready" || isJuniorGrade(state.grade)) return;
      var pageItems = getCurrentPageItems();
      if (!pageItems.length) return;
      var missing = pageItems.some(function (it) { return !unitCache.has(it.u); });
      if (!missing) return;
      var seq = ++lastRenderSeq;
      renderListOnly(true, []);
      ensureUnitsForItems(pageItems).then(function (res) {
        if (destroyed || seq !== lastRenderSeq) return;
        renderListOnly(false, res.failed);
      });
    }

    /* ------------------------------------------------------------------
     * Rendering: Filter Panel, Unit Matrix, Cards, Drawer, Float Bar
     * ------------------------------------------------------------------ */
    function renderSummaryHTML() {
      if (!taxonomy || !bankIndex) return "";
      var totals = taxonomy.totals || {};
      var uCount = totals.units_total || unitMetaMap.size;
      var qCount = totals.questions_total || bankIndex.items.length;
      var partialCount = totals.units_partial || 0;
      var weakCount = store.getWeakness().length;
      var basketCount = store.getBasket().length;

      var summaryStr = formatStr(t("summaryTotal"), {
        units: '<strong><span class="asa-qh-num">' + uCount + "</span></strong>",
        total: '<strong><span class="asa-qh-num">' + qCount.toLocaleString() + "</span></strong>",
        matched: '<strong><span class="asa-qh-num">' + filteredAll.length.toLocaleString() + "</span></strong>",
      });
      var partialNote = partialCount > 0 ? escapeHtml(formatStr(t("summaryPartialNote"), { n: partialCount })) : "";

      return (
        '<div class="asa-qh-summary">' +
        '<div class="asa-qh-summary-main">' +
        '<span class="asa-qh-summary-dot" aria-hidden="true"></span>' +
        "<span>" + summaryStr + partialNote + "</span>" +
        "</div>" +
        '<div class="asa-qh-summary-meta">' +
        '<span class="asa-qh-pill-stat asa-qh-pill-stat-gold">' + ICONS.bookmarkFill + ' <span class="asa-qh-num">' + escapeHtml(formatStr(t("statWeakness"), { n: weakCount })) + "</span></span>" +
        '<span class="asa-qh-pill-stat">' + ICONS.basket + ' <span class="asa-qh-num">' + escapeHtml(formatStr(t("statBasket"), { n: basketCount, max: MAX_BASKET })) + "</span></span>" +
        "</div>" +
        "</div>"
      );
    }

    function renderUnitMatrixHTML() {
      var totalUnits = unitMetaMap.size;
      var selectedCount = state.selectedUnits.length;
      var statusText = selectedCount > 0
        ? formatStr(t("matrixStatusSelected"), { selected: selectedCount, matched: filteredAll.length })
        : formatStr(t("matrixStatusAll"), { total: totalUnits, matched: filteredAll.length });

      var html =
        '<div class="asa-qh-matrix-wrap">' +
        '<div class="asa-qh-matrix-header">' +
        '<button type="button" class="asa-qh-matrix-toggle" data-action="toggle-matrix" aria-expanded="' + (state.matrixOpen ? "true" : "false") + '">' +
        ICONS.layers +
        "<span>" + escapeHtml(state.matrixOpen ? t("matrixToggleHide") : t("matrixToggleShow")) + "</span>" +
        ICONS.chevronDown +
        "</button>" +
        '<div class="asa-qh-matrix-status">' +
        '<span class="asa-qh-num">' + escapeHtml(statusText) + "</span>" +
        (selectedCount > 0
          ? '<button type="button" class="asa-qh-link-btn" data-action="clear-units">' + escapeHtml(t("matrixClearUnits")) + "</button>"
          : "") +
        '<button type="button" class="asa-qh-link-btn" data-action="reset-all">' + ICONS.reset + "<span>" + escapeHtml(t("matrixResetAll")) + "</span></button>" +
        "</div>" +
        "</div>" +
        '<div class="asa-qh-matrix-panel"' + (state.matrixOpen ? "" : " hidden") + ">";

      if (state.matrixOpen) {
        // Group available units by track + domain
        var groups = new Map();
        var unitsArr = Array.from(unitMetaMap.values());
        unitsArr.sort(function (a, b) {
          var ti = TRACK_ORDER.indexOf(a.track) - TRACK_ORDER.indexOf(b.track);
          if (ti !== 0) return ti;
          return a.unit_code.localeCompare(b.unit_code);
        });
        unitsArr.forEach(function (u) {
          if (state.track !== "ALL" && u.track !== state.track) return;
          if (state.grade !== "ALL" && !isJuniorGrade(state.grade)) {
            if (!Array.isArray(u.grade_range) || u.grade_range.indexOf(state.grade) === -1) return;
          }
          var domKey = u.track + "::" + domainTitle(u);
          if (!groups.has(domKey)) {
            groups.set(domKey, { track: u.track, domain: domainTitle(u), units: [] });
          }
          groups.get(domKey).units.push(u);
        });

        var selectedSet = new Set(state.selectedUnits);
        groups.forEach(function (grp, grpKey) {
          var anySelected = grp.units.some(function (u) { return selectedSet.has(u.unit_code); });
          var groupCodes = grp.units.map(function (u) { return u.unit_code; }).join(",");
          html +=
            '<div class="asa-qh-unit-group">' +
            '<div class="asa-qh-unit-group-head">' +
            '<div class="asa-qh-unit-group-title">' +
            '<span class="asa-qh-badge asa-qh-badge-track-' + escapeHtml(grp.track) + '">' + escapeHtml(trackLabel(grp.track)) + "</span>" +
            "<span>" + escapeHtml(grp.domain) + "</span>" +
            "</div>" +
            '<button type="button" class="asa-qh-link-btn" data-action="group-toggle" data-group-codes="' + escapeHtml(groupCodes) + '" data-group-mode="' + (anySelected ? "clear" : "all") + '">' +
            escapeHtml(anySelected ? t("matrixDeselectGroup") : t("matrixSelectGroup")) +
            "</button>" +
            "</div>" +
            '<div class="asa-qh-unit-chips">';

          grp.units.forEach(function (u) {
            var isSel = selectedSet.has(u.unit_code);
            var popCls = isSel && state.lastChipPop === u.unit_code ? " asa-chip-selected-anim" : "";
            var cnt = u.stats && typeof u.stats.question_count === "number" ? u.stats.question_count : u.question_count || 0;
            html +=
              '<button type="button" class="asa-qh-unit-chip' + (isSel ? " is-selected" : "") + popCls + '" data-action="toggle-unit" data-unit="' + escapeHtml(u.unit_code) + '" aria-pressed="' + (isSel ? "true" : "false") + '">' +
              (isSel ? ICONS.check : "") +
              "<span>" + escapeHtml(unitTitle(u)) + "</span>" +
              '<span class="asa-qh-unit-chip-count">' + cnt + "</span>" +
              (u.status === "partial" ? '<span class="asa-qh-unit-chip-partial">' + escapeHtml(t("partialBadge")) + "</span>" : "") +
              "</button>";
          });
          html += "</div></div>";
        });

        // Quietly list the 6 planned Core units (unclickable)
        var planned = taxonomy && Array.isArray(taxonomy.planned_units) ? taxonomy.planned_units : [];
        if (planned.length > 0 && (state.track === "ALL" || state.track === "Core")) {
          html +=
            '<div class="asa-qh-unit-group">' +
            '<div class="asa-qh-unit-group-head">' +
            '<div class="asa-qh-unit-group-title">' +
            '<span class="asa-qh-badge asa-qh-badge-neutral">' + escapeHtml(formatStr(t("plannedHeading"), { n: planned.length })) + "</span>" +
            "</div>" +
            "</div>" +
            '<div class="asa-qh-unit-chips">';
          planned.forEach(function (pu) {
            html +=
              '<span class="asa-qh-unit-chip asa-qh-unit-chip-planned" aria-disabled="true">' +
              "<span>" + escapeHtml(unitTitle(pu)) + "</span>" +
              '<span class="asa-qh-planned-tag">' + escapeHtml(t("plannedBadge")) + "</span>" +
              "</span>";
          });
          html += "</div></div>";
        }
      }

      html += "</div></div>";
      return html;
    }

    function renderFiltersHTML() {
      var junior = isJuniorGrade(state.grade);
      var gradeBtns = GRADE_ORDER.map(function (g) {
        var label = g === "ALL" ? t("gradeAll") : g;
        var active = state.grade === g;
        return (
          '<button type="button" class="asa-qh-pill' + (active ? " is-active" : "") + '" data-action="set-grade" data-grade="' + g + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          escapeHtml(label) +
          "</button>"
        );
      }).join("");

      var trackBtns = ["ALL"].concat(TRACK_ORDER).map(function (tr) {
        var active = state.track === tr;
        var disabled = junior && (tr === "M1" || tr === "M2");
        return (
          '<button type="button" class="asa-qh-pill' + (active ? " is-active" : "") + '" data-action="set-track" data-track="' + tr + '"' +
          (disabled ? ' disabled aria-disabled="true" title="' + escapeHtml(t("trackSeniorOnly")) + '"' : ' aria-pressed="' + (active ? "true" : "false") + '"') +
          ">" +
          escapeHtml(trackLabel(tr)) +
          "</button>"
        );
      }).join("");

      var typeOpts = TYPE_ORDER.map(function (tp) {
        return '<option value="' + tp + '"' + (state.type === tp ? " selected" : "") + ">" + escapeHtml(typeLabel(tp)) + "</option>";
      }).join("");

      var diffOrderDisplay = ["ALL"].concat(DIFF_ORDER);
      var diffHtml = diffOrderDisplay.map(function (df, idx) {
        var active = state.difficulty === df;
        var arrow = idx > 1 ? '<span class="asa-qh-diff-arrow" aria-hidden="true">→</span>' : "";
        return (
          arrow +
          '<button type="button" class="asa-qh-diff-btn' + (active ? " is-active" : "") + '" data-action="set-diff" data-diff="' + df + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          '<span class="asa-qh-diff-dot asa-qh-diff-dot-' + df.toLowerCase() + '" aria-hidden="true"></span>' +
          "<span>" + escapeHtml(diffLabel(df)) + "</span>" +
          '<span class="asa-qh-diff-count">' + (diffCounts[df] || 0) + "</span>" +
          "</button>"
        );
      }).join("");

      return (
        '<div class="asa-qh-filters">' +
        '<div class="asa-qh-filter-row">' +
        '<div class="asa-qh-field">' +
        '<span class="asa-qh-field-label">' + escapeHtml(t("gradeLabel")) + "</span>" +
        '<div class="asa-qh-seg-group" role="group" aria-label="' + escapeHtml(t("gradeLabel")) + '">' + gradeBtns + "</div>" +
        "</div>" +
        '<div class="asa-qh-field">' +
        '<span class="asa-qh-field-label">' + escapeHtml(t("trackLabel")) + (junior ? ' <span class="asa-qh-decouple-note">' + escapeHtml(t("trackSeniorOnly")) + "</span>" : "") + "</span>" +
        '<div class="asa-qh-seg-group" role="group" aria-label="' + escapeHtml(t("trackLabel")) + '">' + trackBtns + "</div>" +
        "</div>" +
        '<div class="asa-qh-field">' +
        '<span class="asa-qh-field-label">' + escapeHtml(t("moiLabel")) + ' <span class="asa-qh-decouple-note">' + escapeHtml(t("moiIndependent")) + "</span></span>" +
        '<div class="asa-qh-moi-switch" role="group" aria-label="' + escapeHtml(t("moiLabel")) + '">' +
        '<button type="button" class="asa-qh-moi-btn' + (state.moi === "CMI" ? " is-active" : "") + '" data-action="set-moi" data-moi="CMI" aria-pressed="' + (state.moi === "CMI" ? "true" : "false") + '">' + escapeHtml(t("moiCMI")) + "</button>" +
        '<button type="button" class="asa-qh-moi-btn' + (state.moi === "EMI" ? " is-active" : "") + '" data-action="set-moi" data-moi="EMI" aria-pressed="' + (state.moi === "EMI" ? "true" : "false") + '">' + escapeHtml(t("moiEMI")) + "</button>" +
        "</div>" +
        "</div>" +
        "</div>" +
        '<div class="asa-qh-filter-row">' +
        '<div class="asa-qh-field">' +
        '<label class="asa-qh-field-label" for="' + escapeHtml(getDomId("type")) + '">' + escapeHtml(t("typeLabel")) + "</label>" +
        '<select id="' + escapeHtml(getDomId("type")) + '" class="asa-qh-select" data-action="set-type">' + typeOpts + "</select>" +
        "</div>" +
        '<div class="asa-qh-field asa-qh-field-grow">' +
        '<label class="asa-qh-field-label" for="' + escapeHtml(getDomId("search")) + '">' + escapeHtml(t("searchLabel")) + "</label>" +
        '<div class="asa-qh-search-wrap">' +
        '<span class="asa-qh-search-ico">' + ICONS.search + "</span>" +
        '<input id="' + escapeHtml(getDomId("search")) + '" type="search" class="asa-qh-input asa-qh-search-input" data-action="search-input" value="' + escapeHtml(state.search) + '" placeholder="' + escapeHtml(t("searchPlaceholder")) + '" autocomplete="off">' +
        (state.search
          ? '<button type="button" class="asa-qh-search-clear" data-action="clear-search" aria-label="' + escapeHtml(t("clearSearch")) + '">' + ICONS.close + "</button>"
          : "") +
        "</div>" +
        "</div>" +
        "</div>" +
        '<div class="asa-qh-diff-band" role="group" aria-label="' + escapeHtml(t("diffAll")) + '">' + diffHtml + "</div>" +
        renderUnitMatrixHTML() +
        "</div>"
      );
    }

    function renderNoticeHTML() {
      if (!state.notice) return "";
      var isWarn = state.notice.type === "warn";
      return (
        '<div class="asa-qh-notice' + (isWarn ? " asa-qh-notice-warn" : "") + '" role="status">' +
        '<div class="asa-qh-notice-body">' + (isWarn ? ICONS.alert : ICONS.info) + "<span>" + escapeHtml(t(state.notice.textKey, state.notice.vars)) + "</span></div>" +
        '<button type="button" class="asa-qh-link-btn" data-action="dismiss-notice">' + escapeHtml(t("dismiss")) + "</button>" +
        "</div>"
      );
    }

    function renderSkeletonsHTML(count) {
      var n = count || 4;
      var html = '<div class="asa-qh-list" aria-busy="true">';
      for (var i = 0; i < n; i += 1) {
        html +=
          '<div class="asa-qh-skeleton-card">' +
          '<div class="asa-skeleton asa-qh-skel-line asa-qh-skel-meta"></div>' +
          '<div class="asa-skeleton asa-qh-skel-line asa-qh-skel-title"></div>' +
          '<div class="asa-skeleton asa-qh-skel-line asa-qh-skel-mid"></div>' +
          '<div class="asa-skeleton asa-qh-skel-line asa-qh-skel-actions"></div>' +
          "</div>";
      }
      return html + "</div>";
    }

    function renderJuniorStateHTML() {
      var jumpBtns = JUNIOR_JUMP_CODES.map(function (code) {
        var meta = unitMetaMap.get(code);
        var label = meta ? unitTitle(meta) : code;
        var cnt = meta ? meta.question_count : 0;
        return (
          '<button type="button" class="asa-qh-btn asa-qh-btn-brand" data-action="jump-unit" data-unit="' + escapeHtml(code) + '">' +
          "<span>" + escapeHtml(label) + "</span>" +
          (cnt ? ' <span class="asa-qh-num">(' + cnt + ")</span>" : "") +
          "</button>"
        );
      }).join("");

      return (
        '<div class="asa-qh-state-card asa-qh-state-card-gold">' +
        '<div class="asa-qh-state-icon">' + ICONS.compass + "</div>" +
        '<h3 class="asa-qh-state-title">' + escapeHtml(t("juniorTitle")) + "</h3>" +
        '<p class="asa-qh-state-desc">' + escapeHtml(t("juniorDesc")) + "</p>" +
        '<div class="asa-qh-state-actions">' + jumpBtns + "</div>" +
        "</div>"
      );
    }

    function pickQuestionPack(q, preferredMoi) {
      var pKey = preferredMoi === "EMI" ? "emi" : "cmi";
      var altKey = pKey === "emi" ? "cmi" : "emi";
      if (q && q[pKey]) {
        return { pack: q[pKey], usedMoi: preferredMoi, fallback: false };
      }
      if (q && q[altKey]) {
        return { pack: q[altKey], usedMoi: altKey.toUpperCase(), fallback: true };
      }
      return { pack: null, usedMoi: preferredMoi, fallback: true };
    }

    function renderQuestionCardHTML(item) {
      var q = questionMap.get(item.id);
      var meta = unitMetaMap.get(item.u);
      if (!q) {
        return (
          '<article class="asa-qh-card" data-diff="' + escapeHtml(item.d) + '" data-qid="' + escapeHtml(item.id) + '">' +
          '<div class="asa-qh-card-meta">' +
          '<span class="asa-qh-badge asa-qh-badge-track-' + escapeHtml(item.tr) + '">' + escapeHtml(trackLabel(item.tr)) + "</span>" +
          '<span class="asa-qh-badge asa-qh-badge-unit">' + escapeHtml(unitTitle(meta)) + "</span>" +
          '<span class="asa-qh-qid">' + escapeHtml(item.id) + "</span>" +
          "</div>" +
          '<div class="asa-skeleton asa-qh-skel-line asa-qh-skel-title"></div>' +
          '<div class="asa-skeleton asa-qh-skel-line asa-qh-skel-mid"></div>' +
          "</article>"
        );
      }

      var picked = pickQuestionPack(q, state.moi);
      var pack = picked.pack;
      var isExpanded = state.expandedIds.has(q.id);
      var isWeak = store.isWeakness(q.id);
      var inBasket = store.isInBasket(q.id);
      var chosenOpt = state.mcAnswers.get(q.id) || "";
      var refAns = pack && pack.answer ? String(pack.answer).trim() : "";

      var metaHtml =
        '<div class="asa-qh-card-meta">' +
        '<span class="asa-qh-badge asa-qh-badge-track-' + escapeHtml(q.track) + '">' + escapeHtml(trackLabel(q.track)) + "</span>" +
        '<span class="asa-qh-badge asa-qh-badge-unit">' + escapeHtml(unitTitle(meta)) + "</span>" +
        '<span class="asa-qh-badge asa-qh-badge-neutral">' + escapeHtml(typeLabel(q.type)) + "</span>" +
        '<span class="asa-qh-badge asa-qh-badge-diff-' + escapeHtml(q.difficulty) + '">' + escapeHtml(diffLabel(q.difficulty)) + "</span>" +
        '<span class="asa-qh-badge asa-qh-badge-marks">' + escapeHtml(formatStr(t("marksUnit"), { m: q.marks })) + "</span>" +
        (q.est_minutes ? '<span class="asa-qh-badge asa-qh-badge-neutral asa-qh-num">' + escapeHtml(formatStr(t("estMinUnit"), { m: q.est_minutes })) + "</span>" : "") +
        '<span class="asa-qh-qid">' + escapeHtml(q.id) + "</span>" +
        "</div>";

      var fallbackHtml = picked.fallback
        ? '<div class="asa-qh-moi-fallback">' + ICONS.info + "<span>" + escapeHtml(formatStr(t("moiFallbackNotice"), { moi: state.moi })) + "</span></div>"
        : "";

      var stemHtml =
        '<div class="asa-qh-math-wrap asa-qh-stem">' +
        (pack ? renderMathBlockOrInline(pack.stem) : "") +
        "</div>";

      var optionsHtml = "";
      var selfCheckHtml = "";
      if (q.type === "mc" && pack && pack.options && typeof pack.options === "object") {
        var optKeys = Object.keys(pack.options).sort();
        optionsHtml = '<div class="asa-qh-options">';
        optKeys.forEach(function (k) {
          var cls = "asa-qh-option";
          var isSelected = chosenOpt === k;
          if (chosenOpt) {
            if (isSelected && k === refAns) cls += " is-correct";
            else if (isSelected && k !== refAns) cls += " is-wrong";
            else if (chosenOpt !== refAns && k === refAns) cls += " is-correct";
          }
          optionsHtml +=
            '<button type="button" class="' + cls + '" data-action="pick-mc" data-qid="' + escapeHtml(q.id) + '" data-opt="' + escapeHtml(k) + '" aria-pressed="' + (isSelected ? "true" : "false") + '">' +
            '<span class="asa-qh-option-key">' + escapeHtml(k) + "</span>" +
            '<span class="asa-qh-option-body asa-math">' + renderMathInline(pack.options[k]) + "</span>" +
            "</button>";
        });
        optionsHtml += "</div>";

        if (chosenOpt) {
          var ok = chosenOpt === refAns;
          selfCheckHtml =
            '<div class="asa-qh-selfcheck-msg ' + (ok ? "is-ok" : "is-err") + '" role="status">' +
            (ok ? ICONS.check : ICONS.alert) +
            "<span>" + escapeHtml(ok ? t("selfCheckCorrect") : formatStr(t("selfCheckWrong"), { ans: refAns })) + "</span>" +
            "</div>";
        }
      }

      // Honest Common Trap rule: NEVER fall back to cmi.common_trap when viewing EMI!
      var trapHtml = "";
      if (pack && pack.common_trap && String(pack.common_trap).trim()) {
        trapHtml =
          '<div class="asa-qh-trap-box">' +
          '<div class="asa-qh-trap-head">' + ICONS.alert + "<span>" + escapeHtml(t("trapLabel")) + "</span></div>" +
          '<div class="asa-qh-math-wrap asa-math">' + renderMathInline(pack.common_trap) + "</div>" +
          "</div>";
      } else if (picked.usedMoi === "EMI") {
        trapHtml =
          '<div class="asa-qh-trap-pending">' +
          escapeHtml(t("trapEmiPending")) +
          "</div>";
      }

      var solHtml =
        '<div class="asa-qh-solution-shell' + (isExpanded ? " is-open" : "") + '" aria-hidden="' + (isExpanded ? "false" : "true") + '">' +
        '<div class="asa-qh-solution-inner">' +
        (isExpanded && pack
          ? '<div class="asa-qh-solution-box">' +
            '<div><div class="asa-qh-sol-label">' + ICONS.check + "<span>" + escapeHtml(t("answerLabel")) + '</span></div><div class="asa-qh-sol-ans asa-qh-math-wrap asa-math">' + renderMathInline(pack.answer || "") + "</div></div>" +
            (Array.isArray(pack.steps) && pack.steps.length
              ? '<div><div class="asa-qh-sol-label">' + ICONS.layers + "<span>" + escapeHtml(t("stepsLabel")) + '</span></div><div class="asa-qh-math-wrap">' + renderMathSteps(pack.steps) + "</div></div>"
              : "") +
            trapHtml +
            "</div>"
          : "") +
        "</div></div>";

      var actionsHtml =
        '<div class="asa-qh-card-actions">' +
        '<button type="button" class="asa-qh-btn" data-action="toggle-solution" data-qid="' + escapeHtml(q.id) + '" aria-expanded="' + (isExpanded ? "true" : "false") + '">' +
        ICONS.eye +
        "<span>" + escapeHtml(isExpanded ? t("toggleSolutionHide") : t("toggleSolutionShow")) + "</span>" +
        "</button>" +
        '<div class="asa-qh-card-actions-right">' +
        '<button type="button" class="asa-qh-btn asa-qh-btn-weak' + (isWeak ? " is-active" : "") + '" data-action="toggle-weak" data-qid="' + escapeHtml(q.id) + '" aria-pressed="' + (isWeak ? "true" : "false") + '">' +
        (isWeak ? ICONS.bookmarkFill : ICONS.bookmark) +
        "<span>" + escapeHtml(isWeak ? t("weaknessRemove") : t("weaknessAdd")) + "</span>" +
        "</button>" +
        '<button type="button" class="asa-qh-btn asa-qh-btn-basket' + (inBasket ? " is-active" : "") + '" data-action="toggle-basket" data-qid="' + escapeHtml(q.id) + '" aria-pressed="' + (inBasket ? "true" : "false") + '">' +
        (inBasket ? ICONS.check : ICONS.plus) +
        "<span>" + escapeHtml(inBasket ? t("basketIn") : t("basketAdd")) + "</span>" +
        "</button>" +
        "</div></div>";

      return (
        '<article class="asa-qh-card" data-diff="' + escapeHtml(q.difficulty) + '" data-qid="' + escapeHtml(q.id) + '">' +
        metaHtml +
        fallbackHtml +
        stemHtml +
        optionsHtml +
        selfCheckHtml +
        actionsHtml +
        solHtml +
        "</article>"
      );
    }

    function renderResultsBarHTML() {
      var total = filteredAll.length;
      var from = total === 0 ? 0 : (state.page - 1) * state.pageSize + 1;
      var to = Math.min(total, state.page * state.pageSize);
      var info = total === 0 ? t("resultsEmpty") : formatStr(t("resultsShowing"), { from: from, to: to, total: total });
      return (
        '<div class="asa-qh-results-bar">' +
        '<span class="asa-qh-num">' + escapeHtml(info) + "</span>" +
        '<div class="asa-qh-results-right">' +
        '<label class="asa-sr-only" for="' + escapeHtml(getDomId("pagesize")) + '">' + escapeHtml(t("pageSizeLabel")) + "</label>" +
        '<select id="' + escapeHtml(getDomId("pagesize")) + '" class="asa-qh-select asa-qh-pagesize-select" data-action="set-pagesize">' +
        '<option value="10"' + (state.pageSize === 10 ? " selected" : "") + ">" + escapeHtml(formatStr(t("pageSizeOption"), { n: 10 })) + "</option>" +
        '<option value="20"' + (state.pageSize === 20 ? " selected" : "") + ">" + escapeHtml(formatStr(t("pageSizeOption"), { n: 20 })) + "</option>" +
        "</select>" +
        "</div></div>"
      );
    }

    function renderPaginationHTML() {
      var total = filteredAll.length;
      var totalPages = Math.max(1, Math.ceil(total / state.pageSize));
      if (total <= 0) return "";
      return (
        '<nav class="asa-qh-pagination" aria-label="' + escapeHtml(formatStr(t("pageIndicator"), { cur: state.page, total: totalPages })) + '">' +
        '<span class="asa-qh-page-info">' + escapeHtml(formatStr(t("pageIndicator"), { cur: state.page, total: totalPages })) + "</span>" +
        '<div class="asa-qh-page-btns">' +
        '<button type="button" class="asa-qh-btn" data-action="page-prev"' + (state.page <= 1 ? " disabled" : "") + ">" + escapeHtml(t("pagePrev")) + "</button>" +
        '<button type="button" class="asa-qh-btn" data-action="page-next"' + (state.page >= totalPages ? " disabled" : "") + ">" + escapeHtml(t("pageNext")) + "</button>" +
        "</div></nav>"
      );
    }

    function renderListAreaHTML(loadingUnits, failedUnits) {
      if (isJuniorGrade(state.grade)) return renderJuniorStateHTML();
      if (loadingUnits) {
        return renderResultsBarHTML() + renderSkeletonsHTML(Math.min(4, getCurrentPageItems().length || 3));
      }
      if (filteredAll.length === 0) {
        return (
          '<div class="asa-qh-state-card">' +
          '<div class="asa-qh-state-icon">' + ICONS.search + "</div>" +
          '<h3 class="asa-qh-state-title">' + escapeHtml(t("emptyTitle")) + "</h3>" +
          '<p class="asa-qh-state-desc">' + escapeHtml(t("emptyDesc")) + "</p>" +
          '<div class="asa-qh-state-actions">' +
          '<button type="button" class="asa-qh-btn asa-qh-btn-primary" data-action="reset-all">' + ICONS.reset + "<span>" + escapeHtml(t("emptyResetBtn")) + "</span></button>" +
          "</div></div>"
        );
      }
      var errBanner = "";
      if (Array.isArray(failedUnits) && failedUnits.length > 0) {
        errBanner =
          '<div class="asa-qh-notice asa-qh-notice-warn" role="alert">' +
          '<div class="asa-qh-notice-body">' + ICONS.alert + "<span>" + escapeHtml(t("loadingUnitError")) + "</span></div>" +
          '<button type="button" class="asa-qh-btn" data-action="retry-units">' + escapeHtml(t("retryBtn")) + "</button>" +
          "</div>";
      }
      var pageItems = getCurrentPageItems();
      return (
        errBanner +
        renderResultsBarHTML() +
        '<div class="asa-qh-list">' +
        pageItems.map(renderQuestionCardHTML).join("") +
        "</div>" +
        renderPaginationHTML()
      );
    }

    function renderFloatBarHTML() {
      var basketCount = store.getBasket().length;
      var weakCount = store.getWeakness().length;
      var isFull = basketCount >= MAX_BASKET;
      if (state.mode === "ta" && state.taCollapsed && !state.drawerOpen) {
        var miniText = formatStr(t("floatMini"), { n: basketCount, max: MAX_BASKET });
        return (
          '<button type="button" class="asa-qh-float-trigger asa-qh-float-mini' + (isFull ? " is-full" : "") + '" data-action="ta-expand-float" aria-haspopup="dialog" aria-expanded="false" aria-label="' + escapeHtml(t("floatExpand") + " · " + miniText) + '">' +
          ICONS.basket +
          '<span class="asa-qh-num">' + escapeHtml(miniText) + "</span>" +
          "</button>"
        );
      }
      var mainBtn =
        '<button type="button" class="asa-qh-float-trigger' + (isFull ? " is-full" : "") + '" data-action="open-drawer" aria-haspopup="dialog" aria-expanded="' + (state.drawerOpen ? "true" : "false") + '">' +
        ICONS.basket +
        "<span>" + escapeHtml(t("floatOpen")) + "</span>" +
        '<span class="asa-qh-float-count">' + basketCount + " / " + MAX_BASKET + "</span>" +
        (weakCount > 0 ? '<span class="asa-qh-float-weak">' + escapeHtml(formatStr(t("floatWeak"), { n: weakCount })) + "</span>" : "") +
        "</button>";
      if (state.mode === "ta") {
        return (
          '<div class="asa-qh-float-group">' +
          mainBtn +
          '<button type="button" class="asa-qh-float-collapse" data-action="ta-collapse-float" aria-label="' + escapeHtml(t("floatCollapse")) + '" title="' + escapeHtml(t("floatCollapse")) + '">' +
          ICONS.chevronRight +
          "</button>" +
          "</div>"
        );
      }
      return mainBtn;
    }

    function getFloatAnchorEl() {
      if (state.mode === "public") {
        return (containerEl.closest && containerEl.closest("#bank")) || containerEl;
      }
      return containerEl;
    }

    function syncFloatVisibility(forceRender) {
      if (destroyed || !floatEl) return;
      var view = doc.defaultView || root;
      var vpH = (view && view.innerHeight) || 900;
      var vpW = (view && view.innerWidth) || 1440;
      var anchor = getFloatAnchorEl();
      var rect = anchor && typeof anchor.getBoundingClientRect === "function" ? anchor.getBoundingClientRect() : null;
      var inView = Boolean(rect && rect.height > 0 && rect.top < vpH - 80 && rect.bottom > 80);
      var changed = false;

      if (state.mode === "public") {
        state.publicBankInView = inView;
        var shouldShow = inView || state.drawerOpen;
        floatEl.classList.toggle("is-visible", shouldShow);
        if (vpW <= 767 && !shouldShow) {
          floatEl.setAttribute("aria-hidden", "true");
        } else {
          floatEl.removeAttribute("aria-hidden");
        }
      } else if (state.mode === "ta") {
        var hostInView = Boolean(rect && rect.height > 0 && rect.top < vpH - 120 && rect.bottom > 100);
        if (state.taManualCollapse === null) {
          var nextCollapsed = !hostInView;
          if (nextCollapsed !== state.taCollapsed) {
            state.taCollapsed = nextCollapsed;
            changed = true;
          }
        }
        floatEl.classList.add("is-visible");
        floatEl.classList.toggle("is-ta-mini", Boolean(state.taCollapsed && !state.drawerOpen));
        floatEl.removeAttribute("aria-hidden");
      }

      if ((changed || forceRender) && state.loadStatus !== "file-protocol" && state.loadStatus !== "error") {
        floatEl.innerHTML = renderFloatBarHTML();
      }
    }

    function onViewportChange() {
      if (destroyed) return;
      var view = doc.defaultView || root;
      if (floatRaf && view && typeof view.cancelAnimationFrame === "function") {
        view.cancelAnimationFrame(floatRaf);
      }
      if (view && typeof view.requestAnimationFrame === "function") {
        floatRaf = view.requestAnimationFrame(function () {
          floatRaf = 0;
          syncFloatVisibility(false);
        });
      } else {
        syncFloatVisibility(false);
      }
    }

    function renderDrawerHTML() {
      var items = store.getBasket();
      var count = items.length;
      var isFull = count >= MAX_BASKET;
      var totalMarks = items.reduce(function (sum, it) { return sum + (Number(it.marks) || 0); }, 0);

      var slotsHtml = "";
      for (var i = 0; i < MAX_BASKET; i += 1) {
        var cls = "asa-qh-slot";
        if (i < count) cls += isFull ? " is-full" : " is-filled";
        slotsHtml += '<span class="' + cls + '" aria-hidden="true"></span>';
      }

      var bodyHtml = "";
      if (count === 0) {
        bodyHtml =
          '<div class="asa-qh-state-card">' +
          '<div class="asa-qh-state-icon">' + ICONS.basket + "</div>" +
          '<h3 class="asa-qh-state-title">' + escapeHtml(t("drawerEmptyTitle")) + "</h3>" +
          '<p class="asa-qh-state-desc">' + escapeHtml(t("drawerEmptyDesc")) + "</p>" +
          "</div>";
      } else {
        bodyHtml =
          '<div class="asa-qh-paper-header">' +
          '<div style="font-weight:700;font-size:1.05rem;color:var(--asa-brand);">' + escapeHtml(t("paperHeading")) + "</div>" +
          '<div style="font-size:var(--asa-text-xs);color:var(--asa-ink-2);" class="asa-qh-num">' +
          escapeHtml(formatStr(state.drawerView === "teacher" ? t("paperSubTeacher") : t("paperSubStudent"), { n: count, m: totalMarks })) +
          " · " + escapeHtml(state.moi) +
          "</div></div>";

        bodyHtml += items.map(function (it, idx) {
          var q = questionMap.get(it.id);
          var meta = unitMetaMap.get(it.unit_code);
          var contentHtml = "";
          if (!q) {
            contentHtml = '<div class="asa-skeleton asa-qh-skel-line asa-qh-skel-title"></div>';
          } else {
            var picked = pickQuestionPack(q, state.moi);
            var pack = picked.pack;
            contentHtml = '<div class="asa-qh-math-wrap">' + (pack ? renderMathBlockOrInline(pack.stem) : "") + "</div>";
            if (q.type === "mc" && pack && pack.options) {
              contentHtml += '<div class="asa-qh-paper-opts">';
              Object.keys(pack.options).sort().forEach(function (k) {
                contentHtml += '<div class="asa-qh-paper-opt"><strong>' + escapeHtml(k) + '.</strong><span class="asa-math">' + renderMathInline(pack.options[k]) + "</span></div>";
              });
              contentHtml += "</div>";
            } else if (state.drawerView === "student") {
              var lineCount = q.type === "long" || q.type === "structured" ? 4 : 2;
              contentHtml += '<div class="asa-qh-paper-answer-lines" aria-hidden="true">';
              for (var ln = 0; ln < lineCount; ln += 1) {
                contentHtml += '<div class="asa-qh-paper-answer-line"></div>';
              }
              contentHtml += "</div>";
            }

            if (state.drawerView === "teacher" && pack) {
              var trapBlock = "";
              if (pack.common_trap && String(pack.common_trap).trim()) {
                trapBlock =
                  '<div class="asa-qh-trap-box">' +
                  '<div class="asa-qh-trap-head">' + ICONS.alert + "<span>" + escapeHtml(t("trapLabel")) + "</span></div>" +
                  '<div class="asa-qh-math-wrap asa-math">' + renderMathInline(pack.common_trap) + "</div>" +
                  "</div>";
              } else if (picked.usedMoi === "EMI") {
                trapBlock = '<div class="asa-qh-trap-pending">' + escapeHtml(t("trapEmiPending")) + "</div>";
              }
              contentHtml +=
                '<div class="asa-qh-paper-sol">' +
                '<div class="asa-qh-sol-ans asa-qh-math-wrap asa-math"><strong>' + escapeHtml(t("answerLabel")) + ":</strong> " + renderMathInline(pack.answer || "") + "</div>" +
                (Array.isArray(pack.steps) && pack.steps.length ? '<div class="asa-qh-math-wrap">' + renderMathSteps(pack.steps) + "</div>" : "") +
                trapBlock +
                "</div>";
            }
          }

          return (
            '<div class="asa-qh-paper-item" data-basket-id="' + escapeHtml(it.id) + '">' +
            '<div class="asa-qh-paper-item-head">' +
            '<div class="asa-qh-paper-item-left">' +
            '<span class="asa-qh-paper-num">Q' + (idx + 1) + "</span>" +
            '<span class="asa-qh-badge asa-qh-badge-track-' + escapeHtml(it.track || "Core") + '">' + escapeHtml(trackLabel(it.track || "Core")) + "</span>" +
            '<span class="asa-qh-badge asa-qh-badge-marks">' + escapeHtml(formatStr(t("marksUnit"), { m: it.marks || 0 })) + "</span>" +
            '<span class="asa-qh-badge asa-qh-badge-neutral">' + escapeHtml(unitTitle(meta) || it.unit_code) + "</span>" +
            "</div>" +
            '<div class="asa-qh-paper-controls">' +
            '<button type="button" class="asa-qh-btn asa-qh-btn-icon" data-action="basket-up" data-qid="' + escapeHtml(it.id) + '" aria-label="' + escapeHtml(t("moveUp")) + '"' + (idx === 0 ? " disabled" : "") + ">" + ICONS.up + "</button>" +
            '<button type="button" class="asa-qh-btn asa-qh-btn-icon" data-action="basket-down" data-qid="' + escapeHtml(it.id) + '" aria-label="' + escapeHtml(t("moveDown")) + '"' + (idx === count - 1 ? " disabled" : "") + ">" + ICONS.down + "</button>" +
            '<button type="button" class="asa-qh-btn asa-qh-btn-icon asa-qh-btn-danger" data-action="basket-remove" data-qid="' + escapeHtml(it.id) + '" aria-label="' + escapeHtml(t("removeItem")) + '">' + ICONS.close + "</button>" +
            "</div></div>" +
            contentHtml +
            "</div>"
          );
        }).join("");
      }

      var syncBannerHtml = state.syncSuccessCount !== null
        ? '<div class="asa-qh-sync-banner" role="status"><span>' + ICONS.check + " " + escapeHtml(formatStr(t("syncDone"), { n: state.syncSuccessCount })) + '</span><a href="' + escapeHtml(state.platformUrl) + '">' + escapeHtml(t("syncGoPlatform")) + "</a></div>"
        : "";

      var taExportHtml = state.mode === "ta"
        ? '<div class="asa-qh-ta-exports">' +
          '<button type="button" class="asa-qh-btn" data-action="ta-download-txt">' + ICONS.download + "<span>" + escapeHtml(t("taTxtBtn")) + "</span></button>" +
          '<button type="button" class="asa-qh-btn" data-action="ta-download-json">' + ICONS.download + "<span>" + escapeHtml(t("taJsonBtn")) + "</span></button>" +
          '<button type="button" class="asa-qh-btn" data-action="ta-copy-pack">' + ICONS.copy + "<span>" + escapeHtml(t("taCopyBtn")) + "</span></button>" +
          '<button type="button" class="asa-qh-btn" data-action="ta-print">' + ICONS.print + "<span>" + escapeHtml(t("taPrintBtn")) + "</span></button>" +
          "</div>"
        : "";

      var isMobile = typeof root.matchMedia === "function" && root.matchMedia("(max-width: 767px)").matches;
      var animCls = isMobile ? " asa-sheet-anim" : " asa-drawer-anim";

      return (
        '<div class="asa-qh-drawer-backdrop" data-action="close-drawer"></div>' +
        '<div class="asa-qh-drawer-panel' + animCls + '" role="document">' +
        '<header class="asa-qh-drawer-head">' +
        '<div class="asa-qh-drawer-head-top">' +
        '<h2 class="asa-qh-drawer-title" id="' + escapeHtml(getDomId("drawer-title")) + '">' + escapeHtml(t("drawerTitle")) + "</h2>" +
        '<button type="button" class="asa-qh-btn asa-qh-btn-icon asa-qh-close-btn" data-action="close-drawer" aria-label="' + escapeHtml(t("drawerClose")) + '">' + ICONS.close + "</button>" +
        "</div>" +
        '<div class="asa-qh-slot-rail-wrap">' +
        '<div class="asa-qh-slot-meta' + (isFull ? " is-full" : "") + '"><span class="asa-qh-num">' + escapeHtml(formatStr(t("slotLabel"), { n: count, max: MAX_BASKET })) + '</span><span>' + (isFull ? escapeHtml(formatStr(t("slotFull"), { max: MAX_BASKET })) : escapeHtml(state.moi)) + "</span></div>" +
        '<div class="asa-qh-slot-rail" role="progressbar" aria-valuemin="0" aria-valuemax="' + MAX_BASKET + '" aria-valuenow="' + count + '">' + slotsHtml + "</div>" +
        "</div>" +
        '<div class="asa-qh-drawer-tools">' +
        '<button type="button" class="asa-qh-btn" data-action="fill-weakness">' + ICONS.sparkles + "<span>" + escapeHtml(t("toolFillWeak")) + "</span></button>" +
        '<button type="button" class="asa-qh-btn" data-action="balanced-mix">' + ICONS.layers + "<span>" + escapeHtml(t("toolBalanced")) + "</span></button>" +
        '<button type="button" class="asa-qh-btn asa-qh-btn-danger" data-action="clear-basket"' + (count === 0 ? " disabled" : "") + ">" + ICONS.trash + "<span>" + escapeHtml(t("toolClear")) + "</span></button>" +
        "</div>" +
        '<div class="asa-qh-view-bar">' +
        '<div class="asa-qh-view-seg" role="group">' +
        '<button type="button" class="asa-qh-view-btn' + (state.drawerView === "student" ? " is-active" : "") + '" data-action="drawer-view" data-view="student" aria-pressed="' + (state.drawerView === "student" ? "true" : "false") + '">' + escapeHtml(t("viewStudent")) + "</button>" +
        '<button type="button" class="asa-qh-view-btn' + (state.drawerView === "teacher" ? " is-active" : "") + '" data-action="drawer-view" data-view="teacher" aria-pressed="' + (state.drawerView === "teacher" ? "true" : "false") + '">' + escapeHtml(t("viewTeacher")) + "</button>" +
        "</div>" +
        '<div class="asa-qh-moi-switch" role="group" aria-label="' + escapeHtml(t("moiLabel")) + '">' +
        '<button type="button" class="asa-qh-moi-btn' + (state.moi === "CMI" ? " is-active" : "") + '" data-action="set-moi" data-moi="CMI" aria-pressed="' + (state.moi === "CMI" ? "true" : "false") + '">' + escapeHtml(t("moiCMI")) + "</button>" +
        '<button type="button" class="asa-qh-moi-btn' + (state.moi === "EMI" ? " is-active" : "") + '" data-action="set-moi" data-moi="EMI" aria-pressed="' + (state.moi === "EMI" ? "true" : "false") + '">' + escapeHtml(t("moiEMI")) + "</button>" +
        "</div>" +
        "</div>" +
        "</header>" +
        '<div class="asa-qh-drawer-body">' + bodyHtml + "</div>" +
        '<footer class="asa-qh-drawer-foot">' +
        syncBannerHtml +
        '<div class="asa-qh-foot-primary">' +
        '<button type="button" class="asa-qh-btn asa-qh-btn-primary" data-action="sync-platform"' + (count === 0 ? " disabled" : "") + ">" + ICONS.sync + "<span>" + escapeHtml(t("syncBtn")) + "</span></button>" +
        "</div>" +
        taExportHtml +
        "</footer>" +
        "</div>"
      );
    }

    var instanceId = "qh" + Math.random().toString(36).slice(2, 7);
    function getDomId(suffix) {
      return instanceId + "-" + suffix;
    }

    function renderListOnly(loadingUnits, failedUnits) {
      var listHost = rootEl.querySelector("[data-qh-list-host]");
      if (listHost) {
        listHost.innerHTML = renderListAreaHTML(loadingUnits, failedUnits);
      }
    }

    function renderAll() {
      if (destroyed) return;
      var activeEl = doc.activeElement;
      var restoreSearchFocus = activeEl && activeEl.getAttribute && activeEl.getAttribute("data-action") === "search-input" && rootEl.contains(activeEl);
      var selStart = restoreSearchFocus ? activeEl.selectionStart : null;
      var selEnd = restoreSearchFocus ? activeEl.selectionEnd : null;

      if (state.loadStatus === "file-protocol") {
        rootEl.innerHTML =
          '<div class="asa-qh-state-card asa-qh-state-card-gold">' +
          '<div class="asa-qh-state-icon">' + ICONS.server + "</div>" +
          '<h3 class="asa-qh-state-title">' + escapeHtml(t("fileProtoTitle")) + "</h3>" +
          '<p class="asa-qh-state-desc">' + escapeHtml(t("fileProtoDesc")) + "</p>" +
          '<code class="asa-qh-code-box">python -m http.server 8765</code>' +
          '<div class="asa-qh-state-actions">' +
          '<button type="button" class="asa-qh-btn asa-qh-btn-primary" data-action="copy-server-cmd">' + ICONS.copy + "<span>" + escapeHtml(t("fileProtoCopy")) + "</span></button>" +
          '<button type="button" class="asa-qh-btn" data-action="retry-load">' + ICONS.reset + "<span>" + escapeHtml(t("retryBtn")) + "</span></button>" +
          "</div></div>";
        floatEl.innerHTML = "";
        return;
      }

      if (state.loadStatus === "error") {
        rootEl.innerHTML =
          '<div class="asa-qh-state-card">' +
          '<div class="asa-qh-state-icon">' + ICONS.alert + "</div>" +
          '<h3 class="asa-qh-state-title">' + escapeHtml(t("fetchErrTitle")) + "</h3>" +
          '<p class="asa-qh-state-desc">' + escapeHtml(t("fetchErrDesc")) + "</p>" +
          '<div class="asa-qh-state-actions">' +
          '<button type="button" class="asa-qh-btn asa-qh-btn-primary" data-action="retry-load">' + ICONS.reset + "<span>" + escapeHtml(t("retryBtn")) + "</span></button>" +
          "</div></div>";
        floatEl.innerHTML = "";
        return;
      }

      if (state.loadStatus === "loading") {
        rootEl.innerHTML = renderSkeletonsHTML(4);
        floatEl.innerHTML = renderFloatBarHTML();
        syncFloatVisibility(false);
        return;
      }

      var pageItems = getCurrentPageItems();
      var waitingUnits = !isJuniorGrade(state.grade) && pageItems.some(function (it) { return !unitCache.has(it.u); });

      rootEl.innerHTML =
        renderSummaryHTML() +
        renderFiltersHTML() +
        renderNoticeHTML() +
        '<div data-qh-list-host>' + renderListAreaHTML(waitingUnits, []) + "</div>";

      floatEl.innerHTML = renderFloatBarHTML();
      syncFloatVisibility(false);
      if (state.drawerOpen) {
        drawerEl.setAttribute("aria-labelledby", getDomId("drawer-title"));
        drawerEl.innerHTML = renderDrawerHTML();
        drawerEl.hidden = false;
      } else {
        drawerEl.hidden = true;
      }

      if (restoreSearchFocus) {
        var nextInput = rootEl.querySelector('[data-action="search-input"]');
        if (nextInput) {
          nextInput.focus();
          if (selStart !== null && selEnd !== null && typeof nextInput.setSelectionRange === "function") {
            try { nextInput.setSelectionRange(selStart, selEnd); } catch (_) {}
          }
        }
      }
      state.lastChipPop = "";
    }

    /* ------------------------------------------------------------------
     * Drawer Actions: Fill Weakness / Balanced 4+4+2 / Export Pack
     * ------------------------------------------------------------------ */
    function toBasketMeta(itemOrQ) {
      var q = questionMap.get(itemOrQ.id);
      return {
        id: itemOrQ.id,
        unit_code: itemOrQ.unit_code || itemOrQ.u || (q && q.unit_code) || "",
        track: itemOrQ.track || itemOrQ.tr || (q && q.track) || "Core",
        difficulty: itemOrQ.difficulty || itemOrQ.d || (q && q.difficulty) || "standard",
        type: itemOrQ.type || itemOrQ.t || (q && q.type) || "short",
        marks: itemOrQ.marks !== undefined ? itemOrQ.marks : itemOrQ.m !== undefined ? itemOrQ.m : (q ? q.marks : 0),
        est_minutes: q && q.est_minutes ? q.est_minutes : 0,
      };
    }

    function openDrawer(triggerEl) {
      if (triggerEl) state.lastTriggerEl = triggerEl;
      state.drawerOpen = true;
      state.syncSuccessCount = null;
      toastEl.hidden = true;
      if (toastTimer) clearTimeout(toastTimer);
      renderAll();
      var closeBtn = drawerEl.querySelector('[data-action="close-drawer"].asa-qh-close-btn');
      if (closeBtn && typeof closeBtn.focus === "function") {
        setTimeout(function () { closeBtn.focus(); }, 20);
      }
      var items = store.getBasket();
      if (items.length > 0) {
        ensureUnitsForItems(items).then(function () {
          if (!destroyed && state.drawerOpen) {
            drawerEl.innerHTML = renderDrawerHTML();
          }
        });
      }
    }

    function closeDrawer() {
      if (!state.drawerOpen) return;
      state.drawerOpen = false;
      drawerEl.hidden = true;
      if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
        try { state.lastTriggerEl.focus(); } catch (_) {}
      }
      renderAll();
    }

    function fillFromWeakness() {
      var current = store.getBasket();
      var seen = new Set(current.map(function (x) { return x.id; }));
      var next = current.slice();
      var weakList = store.getWeakness();
      var addedWeak = 0;

      for (var i = 0; i < weakList.length && next.length < MAX_BASKET; i += 1) {
        var wk = weakList[i];
        if (!seen.has(wk.id)) {
          seen.add(wk.id);
          next.push(toBasketMeta(wk));
          addedWeak += 1;
        }
      }
      var pool = filteredAll.length > 0 ? filteredAll : (bankIndex ? bankIndex.items : []);
      var extraPool = pool.filter(function (it) { return !seen.has(it.id); });
      var picks = shufflePick(extraPool, MAX_BASKET - next.length);
      picks.forEach(function (it) {
        seen.add(it.id);
        next.push(toBasketMeta(it));
      });
      store.replaceBasket(next, state.mode === "ta" ? "ta" : "website");
      state.syncSuccessCount = null;
      showToast(formatStr(t("toastWeakFilled"), { n: next.length, w: addedWeak }));
      ensureUnitsForItems(next).then(function () {
        if (!destroyed && state.drawerOpen) drawerEl.innerHTML = renderDrawerHTML();
      });
    }

    function buildBalancedMix() {
      var pool = filteredAll.length >= MAX_BASKET ? filteredAll : (bankIndex ? bankIndex.items : []);
      var basicPool = pool.filter(function (it) { return it.d === "basic"; });
      var midPool = pool.filter(function (it) { return it.d === "standard" || it.d === "integrated"; });
      var chalPool = pool.filter(function (it) { return it.d === "challenge"; });
      // Fall back to full bank if a filtered tier is sparse
      if (bankIndex && Array.isArray(bankIndex.items)) {
        if (basicPool.length < 4) basicPool = bankIndex.items.filter(function (it) { return it.d === "basic"; });
        if (midPool.length < 4) midPool = bankIndex.items.filter(function (it) { return it.d === "standard" || it.d === "integrated"; });
        if (chalPool.length < 2) chalPool = bankIndex.items.filter(function (it) { return it.d === "challenge"; });
      }
      var chosenB = shufflePick(basicPool, 4);
      var seen = new Set(chosenB.map(function (x) { return x.id; }));
      var chosenS = shufflePick(midPool.filter(function (x) { return !seen.has(x.id); }), 4);
      chosenS.forEach(function (x) { seen.add(x.id); });
      var chosenC = shufflePick(chalPool.filter(function (x) { return !seen.has(x.id); }), 2);
      var combined = chosenB.concat(chosenS, chosenC).slice(0, MAX_BASKET).map(toBasketMeta);

      store.replaceBasket(combined, state.mode === "ta" ? "ta" : "website");
      state.syncSuccessCount = null;
      showToast(formatStr(t("toastBalanced"), { n: combined.length, b: chosenB.length, s: chosenS.length, c: chosenC.length }));
      ensureUnitsForItems(combined).then(function () {
        if (!destroyed && state.drawerOpen) drawerEl.innerHTML = renderDrawerHTML();
      });
    }

    function moveBasketItem(id, delta) {
      var list = store.getBasket();
      var idx = list.findIndex(function (x) { return x.id === id; });
      if (idx === -1) return;
      var target = idx + delta;
      if (target < 0 || target >= list.length) return;
      var next = list.slice();
      var tmp = next[idx];
      next[idx] = next[target];
      next[target] = tmp;
      store.replaceBasket(next, state.mode === "ta" ? "ta" : "website");
    }

    function buildExportPayload() {
      var items = store.getBasket();
      return ensureUnitsForItems(items).then(function () {
        return items.map(function (it, idx) {
          var q = questionMap.get(it.id);
          var picked = q ? pickQuestionPack(q, state.moi) : { pack: null, usedMoi: state.moi };
          var pack = picked.pack || {};
          return {
            index: idx + 1,
            id: it.id,
            unit_code: it.unit_code,
            track: it.track,
            type: it.type,
            difficulty: it.difficulty,
            marks: it.marks,
            moi: picked.usedMoi,
            stem: toPlainMath(pack.stem || ""),
            options: pack.options
              ? Object.keys(pack.options).sort().reduce(function (acc, k) {
                  acc[k] = toPlainMath(pack.options[k]);
                  return acc;
                }, {})
              : null,
            answer: toPlainMath(pack.answer || ""),
            steps: Array.isArray(pack.steps) ? pack.steps.map(toPlainMath) : [],
            common_trap: pack.common_trap ? toPlainMath(pack.common_trap) : null,
          };
        });
      });
    }

    function formatExportText(rows) {
      var lines = [
        t("paperHeading") + " (" + state.moi + ")",
        formatStr(state.drawerView === "teacher" ? t("paperSubTeacher") : t("paperSubStudent"), {
          n: rows.length,
          m: rows.reduce(function (s, r) { return s + (Number(r.marks) || 0); }, 0),
        }),
        "----------------------------------------",
      ];
      rows.forEach(function (r) {
        lines.push("Q" + r.index + " [" + r.id + " | " + r.track + " | " + r.difficulty + " | " + r.marks + "M]");
        lines.push(r.stem);
        if (r.options) {
          Object.keys(r.options).forEach(function (k) {
            lines.push("  " + k + ". " + r.options[k]);
          });
        }
        if (state.drawerView === "teacher") {
          lines.push("Answer: " + r.answer);
          if (r.steps.length) {
            lines.push("Steps:");
            r.steps.forEach(function (st, si) { lines.push("  " + (si + 1) + ". " + st); });
          }
          if (r.common_trap) {
            lines.push("Common Trap: " + r.common_trap);
          } else if (r.moi === "EMI") {
            lines.push("Common Trap: " + t("trapEmiPending"));
          }
        }
        lines.push("");
      });
      return lines.join("\n");
    }

    /* ------------------------------------------------------------------
     * Unified event delegation
     * ------------------------------------------------------------------ */
    function handleFilterMutation() {
      state.page = 1;
      computeFilters();
      renderAll();
      ensureCurrentPageUnitsLoaded();
      emitStateChange();
    }

    function handleClick(ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest("[data-action]") : null;
      if (!btn) return;
      var action = btn.getAttribute("data-action");
      if (!action) return;

      if (action === "set-grade") {
        var nextGrade = btn.getAttribute("data-grade");
        if (!nextGrade) return;
        state.grade = nextGrade;
        if (isJuniorGrade(nextGrade) && (state.track === "M1" || state.track === "M2")) {
          state.track = "Core";
          state.selectedUnits = state.selectedUnits.filter(function (code) {
            var m = unitMetaMap.get(code);
            return m && m.track === "Core";
          });
          state.notice = { type: "info", textKey: "fallbackM2ToJunior", vars: { grade: nextGrade } };
        } else if (state.notice && state.notice.textKey === "fallbackM2ToJunior" && !isJuniorGrade(nextGrade)) {
          state.notice = null;
        }
        handleFilterMutation();
      } else if (action === "set-track") {
        if (btn.disabled) return;
        state.track = btn.getAttribute("data-track") || "ALL";
        if (state.track !== "ALL") {
          state.selectedUnits = state.selectedUnits.filter(function (code) {
            var m = unitMetaMap.get(code);
            return m && m.track === state.track;
          });
        }
        handleFilterMutation();
      } else if (action === "set-moi") {
        var nextMoi = normalizeMoi(btn.getAttribute("data-moi"));
        setMoi(nextMoi);
      } else if (action === "set-diff") {
        state.difficulty = btn.getAttribute("data-diff") || "ALL";
        handleFilterMutation();
      } else if (action === "clear-search") {
        state.search = "";
        handleFilterMutation();
      } else if (action === "toggle-matrix") {
        state.matrixOpen = !state.matrixOpen;
        renderAll();
      } else if (action === "toggle-unit") {
        var uCode = btn.getAttribute("data-unit");
        if (!uCode) return;
        var idx = state.selectedUnits.indexOf(uCode);
        if (idx >= 0) {
          state.selectedUnits.splice(idx, 1);
        } else {
          state.selectedUnits.push(uCode);
          state.lastChipPop = uCode;
        }
        handleFilterMutation();
      } else if (action === "group-toggle") {
        var codes = String(btn.getAttribute("data-group-codes") || "").split(",").filter(Boolean);
        var mode = btn.getAttribute("data-group-mode");
        var curSet = new Set(state.selectedUnits);
        if (mode === "clear") {
          codes.forEach(function (c) { curSet.delete(c); });
        } else {
          codes.forEach(function (c) { curSet.add(c); });
        }
        state.selectedUnits = Array.from(curSet);
        handleFilterMutation();
      } else if (action === "clear-units") {
        state.selectedUnits = [];
        handleFilterMutation();
      } else if (action === "reset-all") {
        state.grade = "ALL";
        state.track = "ALL";
        state.selectedUnits = [];
        state.difficulty = "ALL";
        state.type = "ALL";
        state.search = "";
        state.notice = null;
        handleFilterMutation();
      } else if (action === "jump-unit") {
        var jCode = btn.getAttribute("data-unit");
        state.grade = "S4";
        state.track = "Core";
        state.selectedUnits = jCode ? [jCode] : [];
        state.difficulty = "ALL";
        state.type = "ALL";
        state.notice = null;
        handleFilterMutation();
      } else if (action === "dismiss-notice") {
        state.notice = null;
        renderAll();
      } else if (action === "pick-mc") {
        var qid = btn.getAttribute("data-qid");
        var optKey = btn.getAttribute("data-opt");
        if (!qid || !optKey) return;
        if (state.mcAnswers.get(qid) === optKey) state.mcAnswers.delete(qid);
        else state.mcAnswers.set(qid, optKey);
        renderListOnly(false, []);
      } else if (action === "toggle-solution") {
        var sQid = btn.getAttribute("data-qid");
        if (!sQid) return;
        if (state.expandedIds.has(sQid)) state.expandedIds.delete(sQid);
        else state.expandedIds.add(sQid);
        renderListOnly(false, []);
      } else if (action === "toggle-weak") {
        var wQid = btn.getAttribute("data-qid");
        if (!wQid) return;
        var wSrc = questionMap.get(wQid) || indexItemMap.get(wQid) || { id: wQid };
        var res = store.toggleWeakness(toBasketMeta(wSrc));
        showToast(res.active ? t("weakAddedToast") : t("weakRemovedToast"));
        renderAll();
      } else if (action === "toggle-basket") {
        var bQid = btn.getAttribute("data-qid");
        if (!bQid) return;
        if (store.isInBasket(bQid)) {
          var rm = store.removeFromBasket(bQid, state.mode === "ta" ? "ta" : "website");
          showToast(formatStr(t("basketRemovedToast"), { n: rm.count }));
        } else {
          var bSrc = questionMap.get(bQid) || indexItemMap.get(bQid) || { id: bQid };
          var addRes = store.addToBasket(toBasketMeta(bSrc), state.mode === "ta" ? "ta" : "website");
          if (addRes.ok) {
            showToast(formatStr(t("basketAddedToast"), { n: addRes.count }));
          } else if (addRes.reason === "limit") {
            showToast(t("basketLimitToast"), true);
          } else if (addRes.reason === "duplicate") {
            showToast(t("basketDupToast"), true);
          }
        }
        renderAll();
      } else if (action === "page-prev") {
        if (state.page > 1) {
          state.page -= 1;
          renderAll();
          ensureCurrentPageUnitsLoaded();
          if (typeof rootEl.scrollIntoView === "function") {
            rootEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      } else if (action === "page-next") {
        var maxP = Math.max(1, Math.ceil(filteredAll.length / state.pageSize));
        if (state.page < maxP) {
          state.page += 1;
          renderAll();
          ensureCurrentPageUnitsLoaded();
          if (typeof rootEl.scrollIntoView === "function") {
            rootEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      } else if (action === "retry-units") {
        ensureCurrentPageUnitsLoaded();
      } else if (action === "retry-load") {
        loadInitialData();
      } else if (action === "copy-server-cmd") {
        copyText("python -m http.server 8765", t("fileProtoCopied"), t("toastCopyFail"));
      } else if (action === "open-drawer") {
        openDrawer(btn);
      } else if (action === "ta-expand-float") {
        state.taManualCollapse = false;
        state.taCollapsed = false;
        syncFloatVisibility(true);
        openDrawer(btn);
      } else if (action === "ta-collapse-float") {
        state.taManualCollapse = true;
        state.taCollapsed = true;
        syncFloatVisibility(true);
      } else if (action === "close-drawer") {
        closeDrawer();
      } else if (action === "drawer-view") {
        state.drawerView = btn.getAttribute("data-view") === "teacher" ? "teacher" : "student";
        drawerEl.innerHTML = renderDrawerHTML();
      } else if (action === "fill-weakness") {
        fillFromWeakness();
      } else if (action === "balanced-mix") {
        buildBalancedMix();
      } else if (action === "clear-basket") {
        store.clearBasket(state.mode === "ta" ? "ta" : "website");
        state.syncSuccessCount = null;
        showToast(t("toastCleared"));
      } else if (action === "basket-up") {
        moveBasketItem(btn.getAttribute("data-qid"), -1);
      } else if (action === "basket-down") {
        moveBasketItem(btn.getAttribute("data-qid"), 1);
      } else if (action === "basket-remove") {
        store.removeFromBasket(btn.getAttribute("data-qid"), state.mode === "ta" ? "ta" : "website");
        state.syncSuccessCount = null;
      } else if (action === "sync-platform") {
        var curItems = store.getBasket();
        if (!curItems.length) {
          showToast(t("toastEmptyExport"), true);
          return;
        }
        state.syncSuccessCount = curItems.length;
        store.replaceBasket(curItems, state.mode === "ta" ? "ta" : "website");
        drawerEl.innerHTML = renderDrawerHTML();
        if (typeof opts.onNavigateBook === "function") {
          // Keep callback available without auto-navigating away unexpectedly
        }
      } else if (action === "ta-download-txt") {
        if (!store.getBasket().length) { showToast(t("toastEmptyExport"), true); return; }
        buildExportPayload().then(function (rows) {
          downloadBlob("asa-paper-" + state.moi.toLowerCase() + ".txt", formatExportText(rows), "text/plain;charset=utf-8");
        });
      } else if (action === "ta-download-json") {
        if (!store.getBasket().length) { showToast(t("toastEmptyExport"), true); return; }
        buildExportPayload().then(function (rows) {
          var obj = {
            schema: "ASA-Paper-Pack-v1",
            generatedAt: new Date().toISOString(),
            moi: state.moi,
            view: state.drawerView,
            count: rows.length,
            items: rows,
          };
          downloadBlob("asa-paper-" + state.moi.toLowerCase() + ".json", JSON.stringify(obj, null, 2), "application/json;charset=utf-8");
        });
      } else if (action === "ta-copy-pack") {
        if (!store.getBasket().length) { showToast(t("toastEmptyExport"), true); return; }
        buildExportPayload().then(function (rows) {
          copyText(formatExportText(rows), t("toastCopiedPack"), t("toastCopyFail"));
        });
      } else if (action === "ta-print") {
        if (!store.getBasket().length) { showToast(t("toastEmptyExport"), true); return; }
        ensureUnitsForItems(store.getBasket()).then(function () {
          if (!destroyed && typeof root.print === "function") root.print();
        });
      }
    }

    function copyText(text, okMsg, failMsg) {
      if (root && root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === "function") {
        root.navigator.clipboard.writeText(text).then(
          function () { showToast(okMsg); },
          function () { showToast(failMsg, true); }
        );
      } else {
        showToast(failMsg, true);
      }
    }

    function handleChange(ev) {
      var target = ev.target;
      if (!target || !target.getAttribute) return;
      var action = target.getAttribute("data-action");
      if (action === "set-type") {
        state.type = target.value || "ALL";
        handleFilterMutation();
      } else if (action === "set-pagesize") {
        state.pageSize = parseInt(target.value, 10) === 20 ? 20 : 10;
        state.page = 1;
        renderAll();
        ensureCurrentPageUnitsLoaded();
      }
    }

    function handleInput(ev) {
      var target = ev.target;
      if (!target || !target.getAttribute) return;
      if (target.getAttribute("data-action") === "search-input") {
        var val = target.value || "";
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          if (destroyed) return;
          state.search = val;
          handleFilterMutation();
        }, SEARCH_DEBOUNCE_MS);
      }
    }

    function handleKeydown(ev) {
      if (ev.key === "Escape" && state.drawerOpen) {
        ev.preventDefault();
        closeDrawer();
      }
    }

    rootEl.addEventListener("click", handleClick);
    rootEl.addEventListener("change", handleChange);
    rootEl.addEventListener("input", handleInput);
    floatEl.addEventListener("click", handleClick);
    drawerEl.addEventListener("click", handleClick);
    doc.addEventListener("keydown", handleKeydown);
    var hostWin = doc.defaultView || root;
    if (hostWin && typeof hostWin.addEventListener === "function") {
      hostWin.addEventListener("scroll", onViewportChange, { passive: true });
      hostWin.addEventListener("resize", onViewportChange, { passive: true });
    }
    if (typeof IntersectionObserver === "function") {
      try {
        floatIO = new IntersectionObserver(function () {
          syncFloatVisibility(false);
        }, { threshold: [0, 0.01, 0.15] });
        var obsTarget = getFloatAnchorEl();
        if (obsTarget) floatIO.observe(obsTarget);
      } catch (_) {
        floatIO = null;
      }
    }
    syncFloatVisibility(false);

    var unsubWeak = store.subscribe("weakness", function () {
      if (!destroyed) renderAll();
    });
    var unsubBasket = store.subscribe("basket", function () {
      if (!destroyed) {
        renderAll();
        if (state.drawerOpen) {
          ensureUnitsForItems(store.getBasket()).then(function () {
            if (!destroyed && state.drawerOpen) drawerEl.innerHTML = renderDrawerHTML();
          });
        }
      }
    });

    /* ------------------------------------------------------------------
     * Public instance API
     * ------------------------------------------------------------------ */
    function setUiLang(lang) {
      var next = normalizeLang(lang);
      if (next === state.uiLang) return;
      // Clear stale toast so previous-language notifications never linger
      toastEl.hidden = true;
      if (toastTimer) clearTimeout(toastTimer);
      // Strict decoupling: NEVER alter state.moi when changing uiLang!
      state.uiLang = next;
      renderAll();
      emitStateChange();
    }

    function setMoi(moi) {
      var next = normalizeMoi(moi);
      // Strict decoupling: NEVER alter state.uiLang when changing moi!
      state.moi = next;
      if (store.setPrefs) store.setPrefs({ moi: next });
      renderAll();
      emitStateChange();
    }

    function setFilter(partial) {
      var p = partial && typeof partial === "object" ? partial : {};
      if (p.grade && GRADE_ORDER.indexOf(p.grade) !== -1) state.grade = p.grade;
      if (p.track && ["ALL"].concat(TRACK_ORDER).indexOf(p.track) !== -1) state.track = p.track;
      if (isJuniorGrade(state.grade) && (state.track === "M1" || state.track === "M2")) {
        state.track = "Core";
        state.notice = { type: "info", textKey: "fallbackM2ToJunior", vars: { grade: state.grade } };
      }
      if (Object.prototype.hasOwnProperty.call(p, "unit")) {
        if (!p.unit || p.unit === "ALL") state.selectedUnits = [];
        else state.selectedUnits = Array.isArray(p.unit) ? p.unit.slice() : [String(p.unit)];
      }
      if (Array.isArray(p.units)) state.selectedUnits = p.units.slice();
      if (p.difficulty && ["ALL"].concat(DIFF_ORDER).indexOf(p.difficulty) !== -1) state.difficulty = p.difficulty;
      if (p.type && TYPE_ORDER.indexOf(p.type) !== -1) state.type = p.type;
      if (typeof p.search === "string") state.search = p.search;
      if (typeof p.matrixOpen === "boolean") state.matrixOpen = p.matrixOpen;
      if (p.moi) state.moi = normalizeMoi(p.moi);
      handleFilterMutation();
    }

    function getState() {
      return {
        mode: state.mode,
        uiLang: state.uiLang,
        moi: state.moi,
        grade: state.grade,
        track: state.track,
        selectedUnits: state.selectedUnits.slice(),
        difficulty: state.difficulty,
        type: state.type,
        search: state.search,
        page: state.page,
        pageSize: state.pageSize,
        matchedCount: filteredAll.length,
        basketCount: store.getBasket().length,
        weaknessCount: store.getWeakness().length,
        drawerOpen: state.drawerOpen,
        loadStatus: state.loadStatus,
      };
    }

    function refreshData() {
      unitCache.clear();
      questionMap.clear();
      return loadInitialData();
    }

    function destroy() {
      destroyed = true;
      if (searchTimer) clearTimeout(searchTimer);
      if (toastTimer) clearTimeout(toastTimer);
      var w = doc.defaultView || root;
      if (floatRaf && w && typeof w.cancelAnimationFrame === "function") {
        w.cancelAnimationFrame(floatRaf);
        floatRaf = 0;
      }
      if (w && typeof w.removeEventListener === "function") {
        w.removeEventListener("scroll", onViewportChange);
        w.removeEventListener("resize", onViewportChange);
      }
      if (floatIO) {
        try { floatIO.disconnect(); } catch (_) {}
        floatIO = null;
      }
      rootEl.removeEventListener("click", handleClick);
      rootEl.removeEventListener("change", handleChange);
      rootEl.removeEventListener("input", handleInput);
      floatEl.removeEventListener("click", handleClick);
      drawerEl.removeEventListener("click", handleClick);
      doc.removeEventListener("keydown", handleKeydown);
      unsubWeak();
      unsubBasket();
      if (floatEl.parentNode) floatEl.parentNode.removeChild(floatEl);
      if (drawerEl.parentNode) drawerEl.parentNode.removeChild(drawerEl);
      if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    }

    loadInitialData();

    return {
      setUiLang: setUiLang,
      setMoi: setMoi,
      setFilter: setFilter,
      openDrawer: function () { openDrawer(null); },
      closeDrawer: closeDrawer,
      getState: getState,
      refreshData: refreshData,
      destroy: destroy,
    };
  }

  return {
    mount: mount,
    VERSION: "1.0.0",
  };
});
