/**
 * ASA 知星數理（AstraSight Academy）內部平台核心（platform-core.js）
 * ---------------------------------------------------------------------------
 * 職責：
 *   1. 純 JS SHA-256 密碼雜湊鑑權（零明文密碼字面量、鹽值隔離）
 *   2. 統一登入頁（4 類身份標籤頁、記住帳號/憑證、11 示範帳號快切、重置示範資料）
 *   3. 自助修改密碼彈窗
 *   4. 管理員總覽（8 動態 KPI、ASAStore 實時同步條、快速學生檢視）
 *   5. 帳號完整 CRUD（角色動態欄位、終身不回收編號、365 天未登入自動註銷巡檢）
 *   6. 招生線索 CRM（共享 ASAStore.KEYS.LEADS、未轉化原因、一鍵轉正式學生並帶參跳轉排課）
 *   7. 對接 Subagent 3B（window.ASACalendar）並執行權威四重校驗
 *   8. 完整保留 v0 報告監察、出題進度、五堂週期、70/30 財務、導師與學生頁，並嚴格隔離 TA
 *   9. 預留 Wave 4 插槽並導出 window.ASAPlatform
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------
   * 1. 常量與安全雜湊原語（NIST FIPS 180-4 SHA-256，零明文密碼）
   * ------------------------------------------------------------------ */
  const DB_KEY = "asa_platform_v1";
  const REMEMBER_KEY = "asa_platform_remember_v1";
  const SHARED_LEADS_KEY = (window.ASAStore && window.ASAStore.KEYS && window.ASAStore.KEYS.LEADS)
    ? window.ASAStore.KEYS.LEADS
    : "asa_platform_shared_leads_v1";
  const AUTH_SALT = "asa-platform-auth-v3:";
  const DEFAULT_DEMO_HASH = "f2898c24bc22e3d116f4963ccc1ce4ce550994d485751cd2385574780f01eaeb";
  const DUE_HOURS = 12;
  const IR56M_LIMIT = 25000;
  const INACTIVE_ARCHIVE_DAYS = 365;
  const ALL_SUBJECTS = ["數學", "M1", "M2"];
  const ALL_MOIS = ["CMI", "EMI"];
  const GRADES = ["S1", "S2", "S3", "S4", "S5", "S6"];
  const LEAD_STATUSES = ["新諮詢", "已聯繫", "已約試堂", "試堂完成", "已轉正", "未轉化"];
  const LOSS_REASONS = ["時間不合", "預算考量", "科目暫未開放", "已選其他", "其他"];
  const TA_ALLOWED_TABS = ["papers", "reports", "cycles"];
  const ADMIN_TABS = [
    ["overview", "總覽"],
    ["accounts", "帳號管理"],
    ["crm", "招生線索 CRM"],
    ["schedule", "月曆與排課"],
    ["reports", "報告監察"],
    ["papers", "出題進度"],
    ["cycles", "五堂週期"],
    ["finance", "70/30 財務結算"],
  ];
  const TA_TABS = [
    ["papers", "出題進度（可寫）"],
    ["reports", "報告監察（只讀）"],
    ["cycles", "五堂週期"],
  ];

  const ROLE_META = {
    admin: {
      label: "管理員 / 創始人",
      short: "管理員",
      placeholder: "例：f1 / a1 / ASA-A-01",
      desc: "可檢視全校 8 大 KPI、管理成員帳號與編號、跟進 CRM 並轉正學生、執行排課防錯與 70/30 結算。",
    },
    ta: {
      label: "TA / 出題老師",
      short: "TA 出題",
      placeholder: "例：ta1 / ASA-TA-2601",
      desc: "專注出題進度、每日出題包導出、只讀報告監察與五堂週期；系統嚴格隔離帳號、CRM、排課與財務。",
    },
    teacher: {
      label: "導師",
      short: "導師",
      placeholder: "例：t1 / t2 / t3 / ASA-T-2601",
      desc: "查閱名下課表、於課後 12 小時內提交弱點報告與必交詳解（MS），並檢視個人 70% 分成明細。",
    },
    student: {
      label: "學生",
      short: "學生",
      placeholder: "例：ASA-S-26001",
      desc: "查閱專屬 ASA 學號、各科 CMI / EMI 修讀版本、課堂紀錄與中英雙語弱點報告；逾 365 天未登入將自動註銷。",
    },
  };

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(String(str)));
    }
    const s = unescape(encodeURIComponent(String(str)));
    const out = [];
    for (let i = 0; i < s.length; i += 1) out.push(s.charCodeAt(i));
    return out;
  }

  function sha256Hex(message) {
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    const bytes = utf8ToBytes(message);
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    for (let i = 3; i >= 0; i -= 1) bytes.push((highBits >>> (i * 8)) & 0xff);
    for (let i = 3; i >= 0; i -= 1) bytes.push((lowBits >>> (i * 8)) & 0xff);

    const w = new Array(64);
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        w[i] = (
          (bytes[offset + i * 4] << 24) |
          (bytes[offset + i * 4 + 1] << 16) |
          (bytes[offset + i * 4 + 2] << 8) |
          bytes[offset + i * 4 + 3]
        ) >>> 0;
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
        const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = H[0], b = H[1], c = H[2], d = H[3];
      let e = H[4], f = H[5], g = H[6], h = H[7];

      for (let i = 0; i < 64; i += 1) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }

      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }

    return H.map((x) => x.toString(16).padStart(8, "0")).join("");
  }

  function hashPassword(plain) {
    return sha256Hex(AUTH_SALT + String(plain));
  }

  function makeRememberToken(user) {
    return sha256Hex("asa-remember-token:" + String(user.id) + ":" + String(user.passwordHash || ""));
  }

  /* ------------------------------------------------------------------
   * 2. 本地時區工具、安全轉義與 SVG 圖標（1.5px 線性描邊，零 Emoji）
   * ------------------------------------------------------------------ */
  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function localTodayISO(offsetDays = 0) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + Number(offsetDays || 0));
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function localNowHM() {
    const d = new Date();
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function parseLocalDate(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoStr.trim());
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), day = Number(m[3]);
    const d = new Date(y, mo - 1, day, 12, 0, 0, 0);
    if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== day) return null;
    return d;
  }

  function daysSince(isoStr) {
    const d = parseLocalDate(isoStr);
    if (!d) return 0;
    const today = parseLocalDate(localTodayISO(0));
    const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
    return diff >= 0 ? diff : 0;
  }

  function escapeHtml(val) {
    return String(val === null || val === undefined ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clone(val) {
    try {
      return JSON.parse(JSON.stringify(val));
    } catch (_) {
      return val;
    }
  }

  function svgIcon(name, cls = "pf-ico") {
    const paths = {
      back: '<path d="M15 18l-6-6 6-6"/>',
      book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19a2.5 2.5 0 0 1 2.5-2.5H20"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M3 12h2M19 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
      moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
      palette: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="14.6" r="1.2" fill="currentColor" stroke="none"/>',
      key: '<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H21M18 12v3M21 12v2.5"/>',
      logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
      check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
      warn: '<path d="M12 3l9.5 17h-19L12 3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.5" r="0.7" fill="currentColor" stroke="none"/>',
      shield: '<path d="M12 3l7.5 3.5V12c0 4.8-3.2 7.8-7.5 9-4.3-1.2-7.5-4.2-7.5-9V6.5L12 3z"/><path d="M9 12l2 2 4-4"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      x: '<path d="M6 6l12 12M18 6L6 18"/>',
      refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
      lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
      users: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.2"/><path d="M16.5 14.3c2.4.3 4.5 2 4.5 4.7"/>',
      calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
      file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
      arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      external: '<path d="M14 5h5v5M19 5l-8 8"/><path d="M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',
      copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
      layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17.5l9 5 9-5"/>',
    };
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
  }

  const BRAND_SVG = `<svg class="pf-brand-mark" viewBox="0 0 160 160" width="34" height="34" aria-hidden="true">
    <defs>
      <linearGradient id="pf-logo-gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#E3BC63"/>
        <stop offset="55%" stop-color="#C89B3C"/>
        <stop offset="100%" stop-color="#A87F24"/>
      </linearGradient>
      <linearGradient id="pf-logo-lens" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#147A63"/>
        <stop offset="100%" stop-color="#0C3B31"/>
      </linearGradient>
    </defs>
    <g transform="translate(80,80)">
      <path d="M -68 0 C -42 -44, 42 -44, 68 0 C 42 44, -42 44, -68 0 Z" fill="none" stroke="url(#pf-logo-lens)" stroke-width="8" stroke-linejoin="round"/>
      <circle cx="0" cy="0" r="27" fill="url(#pf-logo-lens)"/>
      <circle cx="0" cy="0" r="34" fill="none" stroke="url(#pf-logo-gold)" stroke-width="1.9" stroke-dasharray="14 6 4 6"/>
      <path d="M 0 -19 C 2 -5.5, 5.5 -2, 19 0 C 5.5 2, 2 5.5, 0 19 C -2 5.5, -5.5 2, -19 0 C -5.5 -2, -2 -5.5, 0 -19 Z" fill="url(#pf-logo-gold)"/>
      <path d="M 36 -23 C 37 -18.5, 39 -16.5, 43.5 -15.5 C 39 -14.5, 37 -12.5, 36 -8 C 35 -12.5, 33 -14.5, 28.5 -15.5 C 33 -16.5, 35 -18.5, 36 -23 Z" fill="url(#pf-logo-gold)"/>
      <circle cx="0" cy="0" r="2.5" fill="#FFFFFF"/>
    </g>
  </svg>`;

  /* ------------------------------------------------------------------
   * 3. 初始示範資料庫與安全遷移（保留全部 11 人、9 堂課、3 報告）
   * ------------------------------------------------------------------ */
  function collectUsedCodes(users) {
    const set = new Set();
    (users || []).forEach((u) => {
      if (u && u.code) set.add(String(u.code).trim());
      if (u && u.tutorCode) set.add(String(u.tutorCode).trim());
    });
    return Array.from(set);
  }

  function extractMaxNum(usedCodes, regex) {
    let maxVal = 0;
    (usedCodes || []).forEach((code) => {
      const m = regex.exec(String(code || ""));
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxVal) maxVal = n;
      }
    });
    return maxVal;
  }

  function makeSeed() {
    const users = [
      {
        id: "f1", code: "ASA-A-01", tutorCode: "ASA-T-2600", name: "創始人（Andy）",
        roles: ["admin", "teacher"], passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        subjects: ["數學", "M1"], moi: ["CMI", "EMI"], spoken: "粵語 / 普通話 / 英語",
        scrc: true, hourlyRate: 233.33, defaultFee15h: 350, share: 0.70,
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(0),
      },
      {
        id: "a1", code: "ASA-A-02", name: "行政管理者",
        roles: ["admin"], passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(0),
      },
      {
        id: "ta1", code: "ASA-TA-2601", name: "李文軒（TA / 出題）",
        roles: ["ta"], passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        spoken: "粵語 / 英語", note: "專責題庫編配與每日出題包",
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(0),
      },
      {
        id: "t1", code: "ASA-T-2601", name: "陳老師",
        roles: ["teacher"], passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        subjects: ["數學", "M1"], moi: ["CMI", "EMI"], spoken: "粵語 / 英語",
        scrc: true, hourlyRate: 220, defaultFee15h: 330, share: 0.70,
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(0),
      },
      {
        id: "t2", code: "ASA-T-2602", name: "李老師",
        roles: ["teacher"], passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        subjects: ["M1", "M2"], moi: ["EMI"], spoken: "粵語 / 英語",
        scrc: false, hourlyRate: 260, defaultFee15h: 390, share: 0.70,
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(-1),
      },
      {
        id: "t3", code: "ASA-T-2603", name: "Miss Ho",
        roles: ["teacher"], passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        subjects: ["數學", "M2"], moi: ["CMI", "EMI"], spoken: "粵語 / 普通話 / 英語",
        scrc: true, hourlyRate: 240, defaultFee15h: 360, share: 0.70,
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(0),
      },
      {
        id: "ASA-S-26001", code: "ASA-S-26001", name: "黃梓謙",
        roles: ["student"], grade: "S4",
        subjects: [{ subj: "數學", moi: "CMI" }, { subj: "M1", moi: "EMI" }],
        spoken: "粵語", teacherIds: ["t1", "t2"],
        passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(0),
      },
      {
        id: "ASA-S-26002", code: "ASA-S-26002", name: "林曉彤",
        roles: ["student"], grade: "S6",
        subjects: [{ subj: "M1", moi: "EMI" }, { subj: "M2", moi: "EMI" }],
        spoken: "粵語 / 英語", teacherIds: ["t2", "t3"],
        passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(-2),
      },
      {
        id: "ASA-S-26003", code: "ASA-S-26003", name: "何卓穎",
        roles: ["student"], grade: "S5",
        subjects: [{ subj: "數學", moi: "CMI" }, { subj: "M2", moi: "CMI" }],
        spoken: "粵語", teacherIds: ["t1", "t3"],
        passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(-1),
      },
      {
        id: "ASA-S-26004", code: "ASA-S-26004", name: "張凱婷",
        roles: ["student"], grade: "S2",
        subjects: [{ subj: "數學", moi: "CMI" }],
        spoken: "粵語 / 普通話", teacherIds: ["f1"],
        passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(-3),
      },
      {
        id: "ASA-S-26005", code: "ASA-S-26005", name: "鄧俊宇",
        roles: ["student"], grade: "S6",
        subjects: [{ subj: "M1", moi: "EMI" }],
        spoken: "英語", teacherIds: ["t2"],
        passwordHash: DEFAULT_DEMO_HASH, passwordChangedAt: "",
        status: "active", archivedAt: "", disabledReason: "", lastLogin: localTodayISO(-1),
      },
    ];

    const usedCodes = collectUsedCodes(users);
    return {
      version: 3,
      idCounters: { student: 26005, tutor: 2603, ta: 2601, admin: 2 },
      usedCodes,
      users,
      lessons: [
        { id: "L-101", sid: "ASA-S-26001", tid: "t1", subj: "數學", moi: "CMI", dateISO: localTodayISO(-3), start: "18:00", end: "19:30", mode: "線上 1 對 1", topic: "二次方程與判別式 Δ", status: "settled", fee: 330, teacherShare: 0.70, msAttached: true },
        { id: "L-102", sid: "ASA-S-26001", tid: "t1", subj: "數學", moi: "CMI", dateISO: localTodayISO(-1), start: "18:00", end: "19:30", mode: "上門私補", topic: "餘式與因式定理", status: "reported", fee: 330, teacherShare: 0.70, msAttached: true },
        { id: "L-103", sid: "ASA-S-26002", tid: "t2", subj: "M1", moi: "EMI", dateISO: localTodayISO(-2), start: "16:00", end: "17:30", mode: "線上 1 對 1", topic: "Chain Rule & Exponential Derivatives", status: "completed", fee: 390, teacherShare: 0.70, msAttached: false, overdue: true },
        { id: "L-104", sid: "ASA-S-26003", tid: "t3", subj: "M2", moi: "CMI", dateISO: localTodayISO(0), start: "19:00", end: "20:30", mode: "上門私補", topic: "向量叉積與幾何應用", status: "scheduled", fee: 360, teacherShare: 0.70, msAttached: false },
        { id: "L-105", sid: "ASA-S-26004", tid: "f1", subj: "數學", moi: "CMI", dateISO: localTodayISO(-2), start: "15:00", end: "16:30", mode: "線上 1 對 1", topic: "因式分解與平方差恆等式", status: "settled", fee: 350, teacherShare: 0.70, msAttached: true },
        { id: "L-106", sid: "ASA-S-26005", tid: "t2", subj: "M1", moi: "EMI", dateISO: localTodayISO(1), start: "17:00", end: "18:30", mode: "線上 1 對 1", topic: "Normal Distribution Standardization", status: "scheduled", fee: 390, teacherShare: 0.70, msAttached: false },
        { id: "L-107", sid: "ASA-S-26001", tid: "t1", subj: "數學", moi: "CMI", dateISO: localTodayISO(-6), start: "18:00", end: "19:30", mode: "線上 1 對 1", topic: "兩根之和與積", status: "settled", fee: 330, teacherShare: 0.70, msAttached: true },
        { id: "L-108", sid: "ASA-S-26001", tid: "t1", subj: "數學", moi: "CMI", dateISO: localTodayISO(-10), start: "18:00", end: "19:30", mode: "線上 1 對 1", topic: "複數運算初步", status: "settled", fee: 330, teacherShare: 0.70, msAttached: true },
        { id: "L-109", sid: "ASA-S-26001", tid: "t1", subj: "數學", moi: "CMI", dateISO: localTodayISO(-14), start: "18:00", end: "19:30", mode: "線上 1 對 1", topic: "函數圖像頂點式", status: "settled", fee: 330, teacherShare: 0.70, msAttached: true },
      ],
      reports: [
        {
          id: "R-101", lid: "L-101", sid: "ASA-S-26001", tid: "t1", submittedAt: localTodayISO(-3) + " 21:40",
          summary: "整體思路清晰，但寫判別式 Δ > 0 時容易漏掉二次項係數 k ≠ 0。",
          topics: [
            { zh: "判別式與根的性質", en: "Discriminant & Nature of Roots", score: 2 },
            { zh: "公式法求解", en: "Quadratic Formula", score: 4 },
          ],
          practiceQs: 8, msIncluded: true, paperSentAt: "",
        },
        {
          id: "R-102", lid: "L-102", sid: "ASA-S-26001", tid: "t1", submittedAt: localTodayISO(-1) + " 21:15",
          summary: "掌握因式定理概念，負號代入仍偶有粗心；已附上詳解步驟供覆核。",
          topics: [
            { zh: "餘式定理", en: "Remainder Theorem", score: 3 },
            { zh: "因式定理", en: "Factor Theorem", score: 4 },
          ],
          practiceQs: 6, msIncluded: true, paperSentAt: "",
        },
        {
          id: "R-105", lid: "L-105", sid: "ASA-S-26004", tid: "f1", submittedAt: localTodayISO(-2) + " 18:10",
          summary: "已熟悉平方差公式，下一步加強先提公因式再分解的習慣。",
          topics: [
            { zh: "提取公因式", en: "Common Factor", score: 3 },
            { zh: "平方差恆等式", en: "Difference of Squares", score: 4 },
          ],
          practiceQs: 8, msIncluded: true, paperSentAt: localTodayISO(-2) + " 20:00",
        },
        {
          id: "R-107", lid: "L-107", sid: "ASA-S-26001", tid: "t1", submittedAt: localTodayISO(-6) + " 21:20",
          summary: "掌握兩根之和與積基本公式；展開對稱式 α² + β² 時需留意負號與係數比。",
          topics: [
            { zh: "兩根之和與積", en: "Sum & Product of Roots", score: 4 },
            { zh: "對稱式代數變形", en: "Symmetric Expressions of Roots", score: 3 },
          ],
          practiceQs: 6, msIncluded: true, paperSentAt: localTodayISO(-5) + " 10:00",
        },
        {
          id: "R-108", lid: "L-108", sid: "ASA-S-26001", tid: "t1", submittedAt: localTodayISO(-10) + " 21:05",
          summary: "能正確化簡 i 的乘冪；複數除法分子分母同乘共軛式時建議分步驗算實部與虛部。",
          topics: [
            { zh: "虛數單位乘冪化簡", en: "Powers of i & Simplification", score: 4 },
            { zh: "共軛複數除法", en: "Division via Complex Conjugate", score: 3 },
          ],
          practiceQs: 8, msIncluded: true, paperSentAt: localTodayISO(-9) + " 10:00",
        },
        {
          id: "R-109", lid: "L-109", sid: "ASA-S-26001", tid: "t1", submittedAt: localTodayISO(-14) + " 21:30",
          summary: "配方法轉換頂點式已基本熟練；判斷拋物線開口與平移方向時可配合草圖核對。",
          topics: [
            { zh: "配方法與頂點式", en: "Completing the Square & Vertex Form", score: 4 },
            { zh: "拋物線平移變換", en: "Transformations of Parabola", score: 3 },
          ],
          practiceQs: 8, msIncluded: true, paperSentAt: localTodayISO(-13) + " 10:00",
        },
      ],
    };
  }

  function migrateDB(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.users)) {
      return makeSeed();
    }
    const db = raw;
    let dirty = false;

    db.users.forEach((u) => {
      if (!u || typeof u !== "object") return;
      if (Object.prototype.hasOwnProperty.call(u, "password")) {
        if (!u.passwordHash && typeof u.password === "string" && u.password.length > 0) {
          u.passwordHash = hashPassword(u.password);
        }
        delete u.password;
        dirty = true;
      }
      if (!u.passwordHash) {
        u.passwordHash = DEFAULT_DEMO_HASH;
        dirty = true;
      }
      if (!u.status) {
        u.status = "active";
        dirty = true;
      }
      if (u.archivedAt === undefined) { u.archivedAt = ""; dirty = true; }
      if (u.disabledReason === undefined) { u.disabledReason = ""; dirty = true; }
      if (u.passwordChangedAt === undefined) { u.passwordChangedAt = ""; dirty = true; }
      if (!Array.isArray(u.roles)) { u.roles = ["student"]; dirty = true; }
      if (u.roles.includes("student")) {
        if (!Array.isArray(u.subjects)) { u.subjects = [{ subj: "數學", moi: "CMI" }]; dirty = true; }
        if (!Array.isArray(u.teacherIds)) { u.teacherIds = []; dirty = true; }
      }
      if (u.roles.includes("teacher")) {
        if (!Array.isArray(u.subjects)) { u.subjects = ["數學"]; dirty = true; }
        if (!Array.isArray(u.moi)) { u.moi = ["CMI"]; dirty = true; }
        if (u.share === undefined) { u.share = 0.70; dirty = true; }
      }
    });

    const f1User = db.users.find((u) => u && u.id === "f1");
    if (f1User && f1User.tutorCode === "ASA-T-2601") {
      const hasDup = db.users.some((u) => u && u.id !== "f1" && (u.code === "ASA-T-2601" || u.tutorCode === "ASA-T-2601"));
      if (hasDup) {
        f1User.tutorCode = "ASA-T-2600";
        dirty = true;
      }
    }

    const usedSet = new Set(Array.isArray(db.usedCodes) ? db.usedCodes : []);
    collectUsedCodes(db.users).forEach((c) => usedSet.add(c));
    db.usedCodes = Array.from(usedSet);

    const counters = db.idCounters && typeof db.idCounters === "object"
      ? db.idCounters
      : { student: 26005, tutor: 2603, ta: 2601, admin: 2 };
    counters.student = Math.max(Number(counters.student || 26005), 26005, extractMaxNum(db.usedCodes, /^ASA-S-(\d+)$/));
    counters.tutor = Math.max(Number(counters.tutor || 2603), 2603, extractMaxNum(db.usedCodes, /^ASA-T-(\d+)$/));
    counters.ta = Math.max(Number(counters.ta || 2601), 2601, extractMaxNum(db.usedCodes, /^ASA-TA-(\d+)$/));
    counters.admin = Math.max(Number(counters.admin || 2), 2, extractMaxNum(db.usedCodes, /^ASA-A-(\d+)$/));
    db.idCounters = counters;

    if (!Array.isArray(db.lessons)) { db.lessons = []; dirty = true; }
    if (!Array.isArray(db.reports)) { db.reports = []; dirty = true; }
    if (dirty || db.version !== 3) {
      db.version = 3;
      saveDBObj(db);
    }
    return db;
  }

  function saveDBObj(dbObj) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(dbObj));
    } catch (_) {
      // Storage unavailable or quota exceeded
    }
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        return migrateDB(JSON.parse(raw));
      }
    } catch (_) {
      // Corrupted JSON falls back to seed
    }
    const seed = makeSeed();
    saveDBObj(seed);
    return seed;
  }

  function saveDB() {
    saveDBObj(DB);
  }

  /* ------------------------------------------------------------------
   * 4. 記住帳號 / 記住登入憑證（嚴禁保存明文密碼）
   * ------------------------------------------------------------------ */
  function loadRemember() {
    try {
      const raw = localStorage.getItem(REMEMBER_KEY);
      if (!raw) return { rememberAccount: false, rememberAuth: false, accountId: "", token: "", savedAt: "" };
      const parsed = JSON.parse(raw);
      return {
        rememberAccount: Boolean(parsed && parsed.rememberAccount),
        rememberAuth: Boolean(parsed && parsed.rememberAuth),
        accountId: String((parsed && parsed.accountId) || ""),
        token: String((parsed && parsed.token) || ""),
        savedAt: String((parsed && parsed.savedAt) || ""),
      };
    } catch (_) {
      return { rememberAccount: false, rememberAuth: false, accountId: "", token: "", savedAt: "" };
    }
  }

  function saveRemember(obj) {
    try {
      if (!obj || (!obj.rememberAccount && !obj.rememberAuth)) {
        localStorage.removeItem(REMEMBER_KEY);
        return;
      }
      localStorage.setItem(REMEMBER_KEY, JSON.stringify({
        rememberAccount: Boolean(obj.rememberAccount),
        rememberAuth: Boolean(obj.rememberAuth),
        accountId: obj.rememberAccount ? String(obj.accountId || "") : "",
        token: obj.rememberAuth ? String(obj.token || "") : "",
        savedAt: localTodayISO(0) + " " + localNowHM(),
      }));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function clearRemember() {
    try {
      localStorage.removeItem(REMEMBER_KEY);
    } catch (_) {}
  }

  /* ------------------------------------------------------------------
   * 5. 應用狀態與基礎查詢
   * ------------------------------------------------------------------ */
  let DB = loadDB();
  const initialRemember = loadRemember();
  const slotRegistry = new Map();
  const cleanupRegistry = new Map();
  let toastTimer = null;
  let themePopoverOpen = false;
  let activeModalCloseCb = null;
  let coreInitialized = false;
  let slotRenderQueued = false;
  let appHoverRaf = null;
  let appHoverLast = null;

  const S = {
    userId: null,
    activeView: null, // 'admin' | 'ta' | 'teacher' | 'student'
    admTab: "overview",
    bkDate: localTodayISO(0),
    schedulePrefill: null,
    highlightLessonId: null,
    // 登入頁狀態
    loginRole: "admin",
    loginInputId: initialRemember.rememberAccount ? initialRemember.accountId : "",
    loginRememberAccount: initialRemember.rememberAccount,
    loginRememberAuth: initialRemember.rememberAuth && Boolean(initialRemember.token),
    loginUseSavedCred: false,
    loginError: "",
    // 篩選狀態
    ovTutorFilter: "all",
    ovSearch: "",
    accSearch: "",
    accRoleFilter: "all",
    accStatusFilter: "all",
    crmStatusFilter: "all",
    dirtySync: false,
  };

  function userById(id) {
    return DB.users.find((u) => u.id === id) || null;
  }

  function findUserByLogin(rawId) {
    const key = String(rawId || "").trim();
    if (!key) return null;
    const lower = key.toLowerCase();
    return DB.users.find((u) =>
      String(u.id).toLowerCase() === lower ||
      String(u.code || "").toLowerCase() === lower ||
      (u.tutorCode && String(u.tutorCode).toLowerCase() === lower)
    ) || null;
  }

  function currentUser() {
    return S.userId ? userById(S.userId) : null;
  }

  function students(onlyActive = false) {
    return DB.users.filter((u) => u.roles.includes("student") && (!onlyActive || u.status === "active"));
  }

  function teachers(onlyActive = false) {
    return DB.users.filter((u) => u.roles.includes("teacher") && (!onlyActive || u.status === "active"));
  }

  function isValidSavedCred(accountId, token) {
    if (!accountId || !token) return false;
    const u = findUserByLogin(accountId);
    if (!u || u.status !== "active") return false;
    return makeRememberToken(u) === token;
  }

  function inferRoleTab(u) {
    if (!u || !Array.isArray(u.roles)) return "admin";
    if (u.roles.includes("admin")) return "admin";
    if (u.roles.includes("ta")) return "ta";
    if (u.roles.includes("teacher")) return "teacher";
    return "student";
  }

  if (initialRemember.rememberAccount && initialRemember.accountId) {
    const remUser = findUserByLogin(initialRemember.accountId);
    if (remUser) S.loginRole = inferRoleTab(remUser);
    if (initialRemember.rememberAuth && isValidSavedCred(initialRemember.accountId, initialRemember.token)) {
      S.loginUseSavedCred = true;
    }
  }

  /* ------------------------------------------------------------------
   * 6. 終身不回收編號分配器 & 365 天自動註銷巡檢
   * ------------------------------------------------------------------ */
  function formatCode(roleType, num) {
    if (roleType === "student") return "ASA-S-" + String(num);
    if (roleType === "tutor") return "ASA-T-" + String(num);
    if (roleType === "ta") return "ASA-TA-" + String(num);
    return "ASA-A-" + String(num).padStart(2, "0");
  }

  function previewNextCode(roleType) {
    const used = new Set(DB.usedCodes || []);
    let n = Number((DB.idCounters && DB.idCounters[roleType]) || 0) + 1;
    let code = formatCode(roleType, n);
    while (used.has(code)) {
      n += 1;
      code = formatCode(roleType, n);
    }
    return code;
  }

  function allocateCode(roleType) {
    if (!DB.idCounters) DB.idCounters = { student: 26005, tutor: 2603, ta: 2601, admin: 2 };
    if (!Array.isArray(DB.usedCodes)) DB.usedCodes = collectUsedCodes(DB.users);
    const used = new Set(DB.usedCodes);
    let n = Number(DB.idCounters[roleType] || 0) + 1;
    let code = formatCode(roleType, n);
    while (used.has(code)) {
      n += 1;
      code = formatCode(roleType, n);
    }
    DB.idCounters[roleType] = n;
    DB.usedCodes.push(code);
    return code;
  }

  function runInactivityAudit(options) {
    const opts = options || {};
    const today = localTodayISO(0);
    const archived = [];
    DB.users.forEach((u) => {
      if (u.roles.includes("student") && u.status === "active") {
        const inactiveDays = daysSince(u.lastLogin);
        if (inactiveDays >= INACTIVE_ARCHIVE_DAYS) {
          u.status = "archived_365";
          u.archivedAt = today;
          if (!u.disabledReason) {
            u.disabledReason = "學生超過 365 天未登入自動註銷（編號永久保留）";
          }
          archived.push(u.code);
        }
      }
    });
    if (archived.length > 0) {
      saveDB();
    }
    if (!opts.silent) {
      if (archived.length > 0) {
        showToast("巡檢完成：已自動註銷 " + archived.length + " 個逾 365 天未登入帳號（" + archived.join("、") + "）", "error");
      } else {
        showToast("巡檢完成：目前無逾 365 天未登入的活躍學生帳號", "ok");
      }
      render();
    }
    return archived;
  }

  /* ------------------------------------------------------------------
   * 7. 跨端共享數據橋（ASAStore）：Prefs 主題 + Leads CRM
   * ------------------------------------------------------------------ */
  function readPrefs() {
    if (window.ASAStore && typeof window.ASAStore.getPrefs === "function") {
      return window.ASAStore.getPrefs();
    }
    return { uiLang: "zh-Hant", moi: "CMI", theme: "default", appearance: "light" };
  }

  function applyPrefs() {
    if (window.ASAStore && typeof window.ASAStore.applyPrefsToDocument === "function") {
      window.ASAStore.applyPrefsToDocument();
    }
  }

  function readLeads() {
    if (window.ASAStore && typeof window.ASAStore.getLeads === "function") {
      return window.ASAStore.getLeads();
    }
    try {
      const raw = JSON.parse(localStorage.getItem(SHARED_LEADS_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function writeLeads(list) {
    try {
      localStorage.setItem(SHARED_LEADS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
      return true;
    } catch (_) {
      return false;
    }
  }

  function readWeaknessCount() {
    if (window.ASAStore && typeof window.ASAStore.getWeakness === "function") {
      return window.ASAStore.getWeakness().length;
    }
    return 0;
  }

  function readBasketCount() {
    if (window.ASAStore && typeof window.ASAStore.getBasket === "function") {
      return window.ASAStore.getBasket().length;
    }
    return 0;
  }

  function readMaxBasket() {
    return (window.ASAStore && window.ASAStore.MAX_BASKET) ? window.ASAStore.MAX_BASKET : 10;
  }

  function hasOpenModal() {
    const root = document.getElementById("modal-root");
    return Boolean(root && root.innerHTML.trim().length > 0);
  }

  function syncThemeControlsDOM() {
    const prefs = readPrefs();
    const isDark = prefs.appearance === "dark";
    document.querySelectorAll("[data-theme-opt]").forEach((btn) => {
      const active = btn.getAttribute("data-theme-opt") === prefs.theme;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    document.querySelectorAll("[data-appearance-opt]").forEach((btn) => {
      const active = btn.getAttribute("data-appearance-opt") === prefs.appearance;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const modeToggle = document.getElementById("pf-mode-toggle");
    if (modeToggle) {
      modeToggle.setAttribute("aria-pressed", isDark ? "true" : "false");
      modeToggle.setAttribute("aria-label", isDark ? "切換日光琉璃主題" : "切換暗夜琉璃主題");
      const label = modeToggle.querySelector(".pf-mode-label");
      if (label) label.textContent = isDark ? "暗夜" : "日光";
      const existingIco = modeToggle.querySelector("svg");
      if (existingIco) {
        const nextIco = svgIcon(isDark ? "sun" : "moon", "pf-ico-lg");
        existingIco.outerHTML = nextIco;
      }
    }
  }

  /* ------------------------------------------------------------------
   * 8. Toast 與 Modal 系統（ESC 與遮罩關閉）
   * ------------------------------------------------------------------ */
  function showToast(msg, variant) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = String(msg || "");
    el.classList.remove("is-error", "is-ok", "is-warn");
    if (variant === "error" || variant === "danger") el.classList.add("is-error");
    if (variant === "ok") el.classList.add("is-ok");
    if (variant === "warn") el.classList.add("is-warn");
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("on");
    }, 3000);
  }

  function openModal(opts) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    const narrow = opts.narrow ? " is-narrow" : "";
    activeModalCloseCb = typeof opts.onClose === "function" ? opts.onClose : null;
    root.innerHTML = `<div class="pf-modal-backdrop" data-modal-backdrop="true" role="presentation">
      <div class="pf-modal-card${narrow}" role="dialog" aria-modal="true" aria-labelledby="pf-modal-title">
        <div class="pf-modal-head">
          <div>
            <h3 id="pf-modal-title">${escapeHtml(opts.title || "")}</h3>
            ${opts.subtitle ? `<div class="pf-sub">${escapeHtml(opts.subtitle)}</div>` : ""}
          </div>
          <button type="button" class="pf-icon-btn" data-action="close-modal" aria-label="關閉彈窗">${svgIcon("x", "pf-ico-lg")}</button>
        </div>
        <div class="pf-modal-body">${opts.bodyHtml || ""}</div>
      </div>
    </div>`;
    if (typeof opts.onMount === "function") {
      opts.onMount(root);
    }
    syncScrollableTables(root);
    const focusTarget = root.querySelector("input:not([readonly]):not([type='hidden']), select, textarea, button[type='submit']");
    if (focusTarget && typeof focusTarget.focus === "function") {
      setTimeout(() => focusTarget.focus(), 20);
    }
  }

  function closeModal(skipCallback) {
    const root = document.getElementById("modal-root");
    const cb = activeModalCloseCb;
    activeModalCloseCb = null;
    if (root) root.innerHTML = "";
    if (!skipCallback && cb) {
      try { cb(); } catch (_) {}
    }
    if (S.dirtySync) {
      S.dirtySync = false;
      render();
    }
  }

  /* ------------------------------------------------------------------
   * 9. 權限隔離守衛與狀態徽章
   * ------------------------------------------------------------------ */
  function guardTab() {
    const u = currentUser();
    if (!u) return;
    if (S.activeView === "ta" || (!u.roles.includes("admin") && u.roles.includes("ta"))) {
      S.activeView = "ta";
      if (!TA_ALLOWED_TABS.includes(S.admTab)) {
        S.admTab = "papers";
      }
      return;
    }
    if (S.activeView === "admin" && !u.roles.includes("admin")) {
      S.activeView = u.roles.includes("teacher") ? "teacher" : "student";
      return;
    }
    if (S.activeView === "admin" && !ADMIN_TABS.some((t) => t[0] === S.admTab)) {
      S.admTab = "overview";
    }
  }

  function navigate(tabOrView) {
    if (!currentUser()) return;
    if (tabOrView === "admin" || tabOrView === "teacher" || tabOrView === "student" || tabOrView === "ta") {
      const u = currentUser();
      if (tabOrView === "admin" && u.roles.includes("admin")) S.activeView = "admin";
      else if (tabOrView === "teacher" && u.roles.includes("teacher")) S.activeView = "teacher";
      else if (tabOrView === "ta" && u.roles.includes("ta")) S.activeView = "ta";
      else if (tabOrView === "student" && u.roles.includes("student")) S.activeView = "student";
    } else if (S.activeView === "ta") {
      if (!TA_ALLOWED_TABS.includes(tabOrView)) {
        showToast("無權訪問：TA 視角僅開放出題進度、報告只讀與五堂週期", "error");
        return;
      }
      S.admTab = tabOrView;
    } else if (S.activeView === "admin") {
      if (ADMIN_TABS.some((t) => t[0] === tabOrView)) {
        S.admTab = tabOrView;
      }
    }
    guardTab();
    render();
    try {
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch (_) {}
  }

  function lessonStatusBadge(st, overdue) {
    if (overdue && st === "completed") {
      return `<span class="pf-badge pf-badge-danger">${svgIcon("warn")}逾期未交報告 (&gt;${DUE_HOURS}h)</span>`;
    }
    if (st === "settled") {
      return `<span class="pf-badge pf-badge-ok">${svgIcon("check")}已結算入帳</span>`;
    }
    if (st === "reported") {
      return `<span class="pf-badge pf-badge-info">${svgIcon("file")}已交報告+詳解</span>`;
    }
    if (st === "completed") {
      return `<span class="pf-badge pf-badge-warn">${svgIcon("clock")}待交報告</span>`;
    }
    return `<span class="pf-badge">${svgIcon("calendar")}已排課</span>`;
  }

  function accountStatusBadge(u) {
    if (u.status === "archived_365") {
      return `<span class="pf-badge pf-badge-danger">${svgIcon("lock")}365 天自動註銷</span>`;
    }
    if (u.status === "disabled") {
      return `<span class="pf-badge pf-badge-neutral">${svgIcon("x")}已停用</span>`;
    }
    return `<span class="pf-badge pf-badge-ok">${svgIcon("check")}活躍</span>`;
  }

  function roleBadge(role) {
    if (role === "admin") return `<span class="pf-badge">管理員</span>`;
    if (role === "ta") return `<span class="pf-badge pf-badge-optic">TA 出題</span>`;
    if (role === "teacher") return `<span class="pf-badge pf-badge-gold">導師</span>`;
    return `<span class="pf-badge pf-badge-neutral">學生</span>`;
  }

  function subjectBadge(subj) {
    if (subj === "M1") return "pf-badge-m1";
    if (subj === "M2") return "pf-badge-m2";
    return "pf-badge-core";
  }

  function formatInactiveCell(u) {
    const loginDate = u.lastLogin || "—";
    if (!u.roles.includes("student")) {
      return `<div class="pf-mono">${escapeHtml(loginDate)}</div>`;
    }
    const inactive = daysSince(u.lastLogin);
    const remain = Math.max(0, INACTIVE_ARCHIVE_DAYS - inactive);
    if (u.status === "archived_365" || inactive >= INACTIVE_ARCHIVE_DAYS) {
      return `<div class="pf-mono">${escapeHtml(loginDate)}</div>
        <div class="pf-sub" style="color:var(--asa-danger)">未活躍 ${inactive} 天 · 已觸發註銷</div>`;
    }
    const warnStyle = remain <= 30 ? ' style="color:var(--asa-warn);font-weight:600"' : "";
    return `<div class="pf-mono">${escapeHtml(loginDate)}</div>
      <div class="pf-sub"${warnStyle}>未活躍 ${inactive} 天 · 剩餘 ${remain} 天</div>`;
  }

  /* ------------------------------------------------------------------
   * 10. 頂欄渲染（含主題切換 Popover）
   * ------------------------------------------------------------------ */
  function renderTopbar() {
    const u = currentUser();
    const prefs = readPrefs();
    const isDark = prefs.appearance === "dark";
    const scrolled = window.scrollY > 8 ? " is-scrolled" : "";
    const quickOpts = DB.users.map((x) => {
      const roleShortMap = { admin: "管", ta: "TA", teacher: "導", student: "學" };
      const roleStr = x.roles.map((r) => roleShortMap[r] || r).join("+");
      const tag = x.status === "active" ? "" : " [停用/註銷]";
      return `<option value="${escapeHtml(x.id)}"${S.userId === x.id ? " selected" : ""}>${escapeHtml(x.name)} · ${escapeHtml(roleStr)}${tag}</option>`;
    }).join("");

    return `<header id="pf-topbar" class="pf-topbar asa-glass-regular${scrolled}">
      <div class="pf-topbar-inner">
        <button type="button" class="pf-brand" data-action="brand-home" aria-label="知星數理內部平台">
          ${BRAND_SVG}
          <span class="pf-brand-text">
            <span class="pf-brand-zh">知星數理學習平台</span>
            <span class="pf-brand-en">ASTRASIGHT ACADEMY</span>
          </span>
        </button>

        <div class="pf-top-actions">
          <a class="pf-btn pf-btn-outline pf-btn-compact" href="../index.html">${svgIcon("back")}返回官網</a>
          <a class="pf-btn pf-btn-ghost pf-btn-compact" href="../index.html#bank">${svgIcon("book")}官網真題庫</a>

          <button type="button" id="pf-mode-toggle" class="pf-icon-btn pf-mode-toggle" data-action="toggle-mode" aria-pressed="${isDark ? "true" : "false"}" aria-label="${isDark ? "切換日光琉璃主題" : "切換暗夜琉璃主題"}">${svgIcon(isDark ? "sun" : "moon", "pf-ico-lg")}<span class="pf-mode-label">${isDark ? "暗夜" : "日光"}</span></button>

          <div class="pf-theme-wrap">
            <button type="button" id="pf-theme-btn" class="pf-icon-btn" data-action="toggle-theme-popover" aria-expanded="${themePopoverOpen ? "true" : "false"}" aria-controls="pf-theme-popover" aria-label="切換主題與深淺外觀">
              ${svgIcon("palette", "pf-ico-lg")}
            </button>
            <div id="pf-theme-popover" class="pf-theme-popover asa-popover-anim" role="dialog" aria-label="主題設定"${themePopoverOpen ? "" : " hidden"}>
              <div class="pf-popover-heading">切換主題（與官網同步）</div>
              <div class="pf-theme-options">
                <button type="button" class="pf-theme-opt${prefs.theme === "default" ? " is-active" : ""}" data-theme-opt="default" aria-pressed="${prefs.theme === "default"}">
                  <span class="pf-swatch pf-swatch-a" aria-hidden="true"></span><span>翡翠星辰</span>
                </button>
                <button type="button" class="pf-theme-opt${prefs.theme === "botanical-paper" ? " is-active" : ""}" data-theme-opt="botanical-paper" aria-pressed="${prefs.theme === "botanical-paper"}">
                  <span class="pf-swatch pf-swatch-b" aria-hidden="true"></span><span>松墨書院</span>
                </button>
                <button type="button" class="pf-theme-opt${prefs.theme === "aqua-prism" ? " is-active" : ""}" data-theme-opt="aqua-prism" aria-pressed="${prefs.theme === "aqua-prism"}">
                  <span class="pf-swatch pf-swatch-c" aria-hidden="true"></span><span>海霧青紙</span>
                </button>
              </div>
              <div class="pf-popover-divider"></div>
              <div class="pf-appearance-row" role="group" aria-label="深淺外觀">
                <button type="button" class="pf-appearance-btn${prefs.appearance === "light" ? " is-active" : ""}" data-appearance-opt="light" aria-pressed="${prefs.appearance === "light"}">日光琉璃</button>
                <button type="button" class="pf-appearance-btn${prefs.appearance === "dark" ? " is-active" : ""}" data-appearance-opt="dark" aria-pressed="${prefs.appearance === "dark"}">午夜暗夜琉璃</button>
              </div>
            </div>
          </div>

          <span class="pf-badge pf-badge-gold">${svgIcon("info")}示範數據 / Demo Data</span>

          ${u ? `
            ${u.roles.includes("admin") && u.roles.includes("teacher") ? `
              <div class="pf-role-switch" data-liquid-tabs role="group" aria-label="一人多角視圖切換">
                <button type="button" class="${S.activeView === "admin" ? "is-active" : ""}" data-action="switch-dual-view" data-view="admin" aria-pressed="${S.activeView === "admin"}">管理員視圖</button>
                <button type="button" class="${S.activeView === "teacher" ? "is-active" : ""}" data-action="switch-dual-view" data-view="teacher" aria-pressed="${S.activeView === "teacher"}">導師視圖</button>
              </div>` : ""}
            <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="open-change-password">${svgIcon("key")}修改密碼</button>
            <select class="pf-quick-select" id="pf-quick-account" aria-label="快切示範帳號">${quickOpts}</select>
            <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="logout">${svgIcon("logout")}登出</button>
          ` : ""}
        </div>
      </div>
    </header>`;
  }

  /* ------------------------------------------------------------------
   * 11. 統一登入頁（4 類身份標籤頁 + 記住帳號/憑證 + 11 示範卡）
   * ------------------------------------------------------------------ */
  function renderLogin() {
    const meta = ROLE_META[S.loginRole] || ROLE_META.admin;
    const roleTabHtml = ["admin", "ta", "teacher", "student"].map((r) => `
      <button type="button" class="pf-role-tab${S.loginRole === r ? " is-active" : ""}" data-action="select-login-role" data-role="${r}" aria-pressed="${S.loginRole === r}">
        ${escapeHtml(ROLE_META[r].label)}
      </button>
    `).join("");

    const savedBanner = S.loginUseSavedCred ? `
      <div class="pf-saved-cred-banner">
        <span>${svgIcon("shield")} 已載入本機登入憑證（無明文儲存），可直接登入。</span>
        <button type="button" class="pf-btn pf-btn-ghost pf-btn-compact" data-action="clear-saved-cred">改用密碼輸入</button>
      </div>` : "";

    const demoCards = DB.users.map((u) => {
      const matched =
        (S.loginRole === "admin" && u.roles.includes("admin")) ||
        (S.loginRole === "ta" && u.roles.includes("ta")) ||
        (S.loginRole === "teacher" && u.roles.includes("teacher")) ||
        (S.loginRole === "student" && u.roles.includes("student"));
      const inactive = u.status !== "active";
      const codeStr = u.tutorCode ? `${u.code} / ${u.tutorCode}` : u.code;
      return `<button type="button" class="pf-demo-acc${matched ? " is-highlighted" : ""}${inactive ? " is-inactive" : ""}" data-glass-interactive data-action="quick-login" data-uid="${escapeHtml(u.id)}">
        <div class="pf-demo-acc-top">
          <span class="pf-demo-acc-name">${escapeHtml(u.name)}</span>
          ${inactive ? `<span class="pf-badge pf-badge-danger">${u.status === "archived_365" ? "已註銷" : "已停用"}</span>` : (matched ? `<span class="pf-badge pf-badge-ok">匹配角色</span>` : "")}
        </div>
        <div class="pf-demo-acc-meta">
          <span class="pf-mono">${escapeHtml(codeStr)}</span>
          <span>·</span>
          <span>${escapeHtml(u.roles.map((r) => ROLE_META[r] ? ROLE_META[r].short : r).join(" + "))}</span>
        </div>
      </button>`;
    }).join("");

    return `<main id="pf-main" class="pf-login-shell">
      <div class="pf-login-hero">
        <section class="pf-login-card asa-glass-elevated" data-glass-interactive aria-labelledby="pf-login-heading">
          <div class="pf-login-banner" data-surface="dark">
            <div class="pf-login-art-frame" aria-hidden="true">
              <img class="pf-login-art" src="../shared/assets/platform-login-art.png" alt="知星數理翡翠琉璃工作台視覺" loading="eager">
            </div>
            <span class="pf-badge pf-badge-gold">${svgIcon("shield")}統一安全登入 · SHA-256 雜湊校驗</span>
            <h1 id="pf-login-heading">知星數理內部平台</h1>
            <p>整合帳號生命週期、官網 CRM 實時留資、排課防撞校驗、課後 12 小時報告監察與 70/30 分成台帳。</p>
          </div>
          <div class="pf-login-body">
            <div class="pf-role-tabs" data-liquid-tabs role="tablist" aria-label="選擇登入身份">${roleTabHtml}</div>
            <div class="pf-role-desc" id="pf-role-desc">
              ${svgIcon("info")}
              <span>${escapeHtml(meta.desc)}</span>
            </div>

            ${S.loginError ? `<div class="pf-form-err" role="alert">${svgIcon("warn")}<span>${escapeHtml(S.loginError)}</span></div>` : ""}

            <form id="pf-login-form" novalidate>
              <div class="pf-field">
                <label for="li-id">帳號 / ASA 唯一編號</label>
                <input id="li-id" class="pf-input" name="accountId" autocomplete="username" value="${escapeHtml(S.loginInputId)}" placeholder="${escapeHtml(meta.placeholder)}" required>
              </div>
              ${savedBanner}
              <div class="pf-field">
                <label for="li-pw">${S.loginUseSavedCred ? "密碼（已使用本機憑證，留空直接登入或重輸覆蓋）" : "登入密碼"}</label>
                <input id="li-pw" class="pf-input" name="password" type="password" autocomplete="current-password" placeholder="${S.loginUseSavedCred ? "已儲存本機登入憑證，直接按「登入平台」" : "請輸入登入密碼"}"${S.loginUseSavedCred ? "" : " required"}>
              </div>

              <div class="pf-remember-row">
                <label class="pf-check-label">
                  <input type="checkbox" id="li-rem-acc"${S.loginRememberAccount ? " checked" : ""}>
                  <span>記住帳號</span>
                </label>
                <label class="pf-check-label">
                  <input type="checkbox" id="li-rem-pw"${S.loginRememberAuth ? " checked" : ""}>
                  <span>記住密碼</span>
                </label>
              </div>

              <div id="pf-pub-computer-tip" class="pf-security-tip"${S.loginRememberAuth ? "" : " hidden"}>
                ${svgIcon("warn")}
                <span>公用電腦請勿勾選「記住密碼」。系統僅保存不可逆雜湊憑證，絕不儲存明文密碼。</span>
              </div>

              <button type="submit" class="pf-btn pf-btn-accent pf-btn-block">登入平台</button>
            </form>

            <div class="pf-login-links">
              <div class="pf-login-link-group">
                <a class="pf-text-link" href="../index.html">${svgIcon("back")}返回官網首頁</a>
                <a class="pf-text-link" href="../index.html#bank">${svgIcon("book")}前往官網真題庫</a>
              </div>
              <span>與官網共享同瀏覽器實時數據</span>
            </div>
          </div>
        </section>

        <section class="pf-demo-panel asa-glass-regular" data-glass-interactive aria-labelledby="pf-demo-heading">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <span class="pf-badge pf-badge-gold">${svgIcon("users")}示範數據 · ${DB.users.length} 個帳號</span>
            <span class="pf-badge pf-badge-optic">免密碼一鍵直登</span>
          </div>
          <h2 id="pf-demo-heading">一鍵快切示範帳號</h2>
          <p class="pf-card-desc">切換左側身份標籤將高亮對應角色。包含創始人一人多角（<span class="pf-mono">f1</span>）與出題助教（<span class="pf-mono">ta1</span>），所有密碼均僅儲存雜湊值。</p>

          <div class="pf-demo-grid">${demoCards}</div>

          <div class="pf-demo-footer">
            <span>重置僅還原內部平台示範數據，<strong>絕不刪除官網真實留資、書籤與組卷籃</strong>。</span>
            <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="reset-demo-modal">${svgIcon("refresh")}重置示範資料</button>
          </div>
        </section>
      </div>
    </main>`;
  }

  /* ------------------------------------------------------------------
   * 12. 登入、登出、重置與自助修改密碼
   * ------------------------------------------------------------------ */
  function loginAs(id, opts) {
    const u = userById(id);
    if (!u) {
      showToast("找不到指定帳號", "error");
      return false;
    }
    if (u.status === "archived_365") {
      const msg = "此學生帳號（" + u.code + "）因超過 365 天未登入已自動註銷，編號永久保留；請由管理員登入後恢復啟用。";
      S.loginError = msg;
      showToast(msg, "error");
      if (!S.userId) render();
      return false;
    }
    if (u.status === "disabled") {
      const msg = "此帳號（" + u.code + "）已被停用" + (u.disabledReason ? "（原因：" + u.disabledReason + "）" : "") + "，請聯絡管理員恢復啟用。";
      S.loginError = msg;
      showToast(msg, "error");
      if (!S.userId) render();
      return false;
    }

    S.userId = u.id;
    S.loginError = "";
    u.lastLogin = localTodayISO(0);
    saveDB();

    if (opts && opts.fromManualForm) {
      const remAcc = Boolean(opts.rememberAccount);
      const remAuth = Boolean(opts.rememberAuth);
      saveRemember({
        rememberAccount: remAcc || remAuth,
        rememberAuth: remAuth,
        accountId: u.id,
        token: remAuth ? makeRememberToken(u) : "",
      });
      S.loginRememberAccount = remAcc || remAuth;
      S.loginRememberAuth = remAuth;
      S.loginInputId = (remAcc || remAuth) ? u.id : "";
      S.loginUseSavedCred = remAuth;
    }

    if (u.roles.includes("admin")) {
      S.activeView = "admin";
      S.admTab = "overview";
    } else if (u.roles.includes("ta")) {
      S.activeView = "ta";
      S.admTab = "papers";
    } else if (u.roles.includes("teacher")) {
      S.activeView = "teacher";
    } else {
      S.activeView = "student";
    }
    themePopoverOpen = false;
    render();
    showToast("歡迎登入，" + u.name, "ok");
    return true;
  }

  function logout() {
    S.userId = null;
    S.activeView = null;
    S.loginError = "";
    const rem = loadRemember();
    S.loginRememberAccount = rem.rememberAccount;
    S.loginRememberAuth = rem.rememberAuth && Boolean(rem.token);
    S.loginInputId = rem.rememberAccount ? rem.accountId : "";
    S.loginUseSavedCred = rem.rememberAuth && isValidSavedCred(rem.accountId, rem.token);
    if (S.loginInputId) {
      const u = findUserByLogin(S.loginInputId);
      if (u) S.loginRole = inferRoleTab(u);
    }
    themePopoverOpen = false;
    render();
    showToast("已安全登出");
  }

  function handleLoginSubmit(form) {
    const idEl = form.querySelector("#li-id");
    const pwEl = form.querySelector("#li-pw");
    const remAccEl = form.querySelector("#li-rem-acc");
    const remPwEl = form.querySelector("#li-rem-pw");
    const rawId = idEl ? idEl.value.trim() : "";
    const rawPw = pwEl ? pwEl.value : "";
    const remAcc = Boolean(remAccEl && remAccEl.checked);
    const remPw = Boolean(remPwEl && remPwEl.checked);

    S.loginInputId = rawId;
    S.loginRememberAccount = remAcc || remPw;
    S.loginRememberAuth = remPw;

    if (!rawId) {
      S.loginError = "請輸入帳號或 ASA 唯一編號。";
      render();
      return;
    }

    const u = findUserByLogin(rawId);
    if (!u) {
      S.loginError = "找不到此帳號或編號（" + rawId + "），請核對輸入或使用右側示範快切卡登入。";
      render();
      return;
    }

    if (u.status === "archived_365") {
      S.loginError = "帳號 " + u.code + " 已超過 365 天未登入並自動註銷（編號永久保留），請聯絡管理員恢復啟用。";
      render();
      return;
    }

    if (u.status === "disabled") {
      S.loginError = "帳號 " + u.code + " 已被停用" + (u.disabledReason ? "（原因：" + u.disabledReason + "）" : "") + "，無法登入。";
      render();
      return;
    }

    let ok = false;
    const rem = loadRemember();
    if (S.loginUseSavedCred && !rawPw && isValidSavedCred(u.id, rem.token) && findUserByLogin(rem.accountId)?.id === u.id) {
      ok = true;
    } else if (rawPw) {
      ok = (hashPassword(rawPw) === u.passwordHash);
    }

    if (!ok) {
      S.loginError = rawPw
        ? "密碼不正確，請重新輸入，或點擊右側示範帳號卡片一鍵進入。"
        : "請輸入登入密碼，或點擊右側示範帳號卡片免密直登。";
      render();
      return;
    }

    loginAs(u.id, { fromManualForm: true, rememberAccount: remAcc, rememberAuth: remPw });
  }

  function openResetDemoModal() {
    openModal({
      narrow: true,
      title: "重置平台示範資料",
      subtitle: "不會影響對外官網的共享數據",
      bodyHtml: `<p style="margin:0 0 12px;font-size:var(--asa-text-sm);color:var(--asa-ink-2);line-height:1.6">
        確定要將內部平台（<span class="pf-mono">asa_platform_v1</span>）還原為初始示範狀態（11 個帳號、9 堂課、3 份報告）嗎？
      </p>
      <div class="pf-alert pf-alert-info" style="margin-bottom:0">
        <div class="pf-alert-inner">${svgIcon("shield")}<span>官網已提交的真實留資線索、弱點書籤與組卷籃數據將<strong>完整保留</strong>。</span></div>
      </div>
      <div class="pf-modal-foot">
        <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
        <button type="button" class="pf-btn pf-btn-danger" data-action="confirm-reset-demo">確認重置</button>
      </div>`,
    });
  }

  function openChangePasswordModal() {
    const u = currentUser();
    if (!u) return;
    openModal({
      narrow: true,
      title: "自助修改密碼",
      subtitle: u.name + " · " + u.code,
      bodyHtml: `<form id="pf-change-pw-form" novalidate>
        <div class="pf-alert pf-alert-info">
          <div class="pf-alert-inner">${svgIcon("info")}<span>密碼一律以 SHA-256 加鹽雜湊儲存於本機，絕不保存明文。${u.passwordChangedAt ? "上次變更：" + escapeHtml(u.passwordChangedAt) : "目前使用初始示範雜湊憑證。"}</span></div>
        </div>
        <div id="cpw-err" class="pf-form-err" hidden></div>
        <div class="pf-field">
          <label for="cpw-cur">目前密碼</label>
          <input id="cpw-cur" class="pf-input" type="password" autocomplete="current-password" placeholder="請輸入目前密碼" required>
        </div>
        <div class="pf-field">
          <label for="cpw-new">新密碼（至少 4 位）</label>
          <input id="cpw-new" class="pf-input" type="password" autocomplete="new-password" placeholder="至少 4 個字元" required>
        </div>
        <div class="pf-field">
          <label for="cpw-confirm">確認新密碼</label>
          <input id="cpw-confirm" class="pf-input" type="password" autocomplete="new-password" placeholder="再次輸入新密碼" required>
        </div>
        <div class="pf-modal-foot">
          <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
          <button type="submit" class="pf-btn pf-btn-brand">儲存新密碼</button>
        </div>
      </form>`,
    });
  }

  function handleChangePasswordSubmit(form) {
    const u = currentUser();
    if (!u) return;
    const curEl = form.querySelector("#cpw-cur");
    const newEl = form.querySelector("#cpw-new");
    const cfmEl = form.querySelector("#cpw-confirm");
    const errEl = form.querySelector("#cpw-err");
    const curVal = curEl ? curEl.value : "";
    const newVal = newEl ? newEl.value : "";
    const cfmVal = cfmEl ? cfmEl.value : "";

    const showErr = (el, msg) => {
      [curEl, newEl, cfmEl].forEach((x) => x && x.classList.remove("is-error"));
      if (el) el.classList.add("is-error");
      if (errEl) {
        errEl.hidden = false;
        errEl.innerHTML = `${svgIcon("warn")}<span>${escapeHtml(msg)}</span>`;
      }
    };

    if (!curVal || hashPassword(curVal) !== u.passwordHash) {
      showErr(curEl, "目前密碼不正確，請重新確認。");
      return;
    }
    if (newVal.length < 4) {
      showErr(newEl, "新密碼長度至少需 4 位。");
      return;
    }
    if (newVal !== cfmVal) {
      showErr(cfmEl, "兩次輸入的新密碼不一致。");
      return;
    }

    u.passwordHash = hashPassword(newVal);
    u.passwordChangedAt = localTodayISO(0) + " " + localNowHM();
    saveDB();

    const rem = loadRemember();
    if (rem.rememberAuth && findUserByLogin(rem.accountId)?.id === u.id) {
      saveRemember({
        rememberAccount: true,
        rememberAuth: true,
        accountId: u.id,
        token: makeRememberToken(u),
      });
    }
    closeModal(true);
    showToast("密碼已更新，下次手動登入將使用新密碼生效", "ok");
  }

  /* ------------------------------------------------------------------
   * 13. 管理員 / TA 工作台主框架
   * ------------------------------------------------------------------ */
  function renderAdminOrTA() {
    guardTab();
    const isTA = S.activeView === "ta";
    const tabs = isTA ? TA_TABS : ADMIN_TABS;
    const leads = readLeads();
    const newLeadCount = leads.filter((l) => l.status === "新諮詢").length;
    const pendingPapers = DB.reports.filter((r) => !r.paperSentAt).length;
    const overdueCount = DB.lessons.filter((l) => l.overdue && l.status === "completed").length;

    const navHtml = `<div class="pf-tabs-wrap">
      <nav class="pf-tabs" data-liquid-tabs aria-label="平台模組導航">
        ${tabs.map(([key, label]) => {
          let badge = "";
          if (key === "crm" && newLeadCount > 0) badge = `<span class="pf-tab-count">${newLeadCount}</span>`;
          if (key === "papers" && pendingPapers > 0) badge = `<span class="pf-tab-count">${pendingPapers}</span>`;
          if (key === "reports" && overdueCount > 0) badge = `<span class="pf-tab-count">${overdueCount}</span>`;
          return `<button type="button" class="pf-tab${S.admTab === key ? " is-active" : ""}" data-action="nav-tab" data-tab="${key}" aria-current="${S.admTab === key ? "page" : "false"}">${escapeHtml(label)}${badge}</button>`;
        }).join("")}
      </nav>
    </div>`;

    let body = "";
    if (S.admTab === "overview" && !isTA) body = renderOverview(leads);
    else if (S.admTab === "accounts" && !isTA) body = renderAccounts();
    else if (S.admTab === "crm" && !isTA) body = renderCRM(leads);
    else if (S.admTab === "schedule" && !isTA) body = renderScheduleHost();
    else if (S.admTab === "reports") body = renderReports();
    else if (S.admTab === "papers") body = renderPapers(isTA);
    else if (S.admTab === "cycles") body = renderCycles();
    else if (S.admTab === "finance" && !isTA) body = renderFinance();
    else body = renderPapers(isTA);

    return `<main id="pf-main" class="pf-wrap pf-main">${navHtml}${body}</main>`;
  }

  /* ------------------------------------------------------------------
   * 14. 總覽儀表板（8 張動態 KPI + ASAStore 實時同步條 + 學生快檢）
   * ------------------------------------------------------------------ */
  function renderOverview(leads) {
    const newLeads = leads.filter((l) => l.status === "新諮詢").length;
    const weakCount = readWeaknessCount();
    const basketCount = readBasketCount();
    const maxBasket = readMaxBasket();
    const activeStudents = students(true);
    const activeTeachers = teachers(true);
    const scrcVerified = activeTeachers.filter((t) => t.scrc).length;
    const overdueCount = DB.lessons.filter((l) => l.overdue && l.status === "completed").length;
    const pendingPapers = DB.reports.filter((r) => !r.paperSentAt).length;
    const inactiveAccounts = DB.users.filter((u) => u.status === "disabled" || u.status === "archived_365").length;

    const latestLead = leads[0] || null;
    const tutorFilter = S.ovTutorFilter;
    const kw = S.ovSearch.trim().toLowerCase();
    const quickStudents = activeStudents.filter((st) => {
      if (tutorFilter !== "all" && !(st.teacherIds || []).includes(tutorFilter)) return false;
      if (kw) {
        const hay = (st.name + " " + st.code + " " + (st.grade || "")).toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    return `
      <div class="pf-stats-grid" aria-label="核心動態指標">
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">官網真實留資數</span><span class="pf-badge pf-badge-ok">實時同步</span></div>
          <div class="pf-stat-val">${leads.length}</div>
          <div class="pf-stat-hint">新諮詢 ${newLeads} 條</div>
        </div>
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">官網弱點書籤數</span><span class="pf-badge pf-badge-ok">實時同步</span></div>
          <div class="pf-stat-val">${weakCount}</div>
          <div class="pf-stat-hint">源自題庫標記弱點</div>
        </div>
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">官網組卷籃題數</span><span class="pf-badge pf-badge-ok">實時同步</span></div>
          <div class="pf-stat-val">${basketCount} / ${maxBasket}</div>
          <div class="pf-stat-hint">精練卷硬上限 ${maxBasket} 題</div>
        </div>
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">在讀學生數</span><span class="pf-badge pf-badge-neutral">ASA-S-</span></div>
          <div class="pf-stat-val">${activeStudents.length}</div>
          <div class="pf-stat-hint">僅統計活躍學生帳號</div>
        </div>
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">在職導師數</span><span class="pf-badge pf-badge-gold">ASA-T-</span></div>
          <div class="pf-stat-val">${activeTeachers.length}</div>
          <div class="pf-stat-hint">SCRC 已核驗 ${scrcVerified} 人</div>
        </div>
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">逾期未交報告</span><span class="pf-badge ${overdueCount ? "pf-badge-danger" : "pf-badge-ok"}">&gt;${DUE_HOURS}h</span></div>
          <div class="pf-stat-val${overdueCount ? " is-danger" : " is-ok"}">${overdueCount}</div>
          <div class="pf-stat-hint">暫緩計入 70% 分成結算</div>
        </div>
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">待出題報告數</span><span class="pf-badge ${pendingPapers ? "pf-badge-warn" : "pf-badge-ok"}">出題隊列</span></div>
          <div class="pf-stat-val${pendingPapers ? " is-warn" : ""}">${pendingPapers}</div>
          <div class="pf-stat-hint">待 TA 產出 ≤10 題精練</div>
        </div>
        <div class="pf-stat-card" data-glass-interactive>
          <div class="pf-stat-top"><span class="pf-stat-label">已停用 / 註銷帳號</span><span class="pf-badge pf-badge-neutral">編號保留</span></div>
          <div class="pf-stat-val">${inactiveAccounts}</div>
          <div class="pf-stat-hint">365 天自動註銷不回收</div>
        </div>
      </div>

      <div class="pf-sync-strip">
        <div class="pf-sync-main">
          <span class="pf-sync-dot asa-status-dot-live" aria-hidden="true"></span>
          <div>
            <div class="pf-sync-title">
              <span>官網 ASAStore 實時同步概覽</span>
              <span class="pf-badge pf-badge-ok">跨分頁即時監聽</span>
            </div>
            <div class="pf-sync-preview">
              ${latestLead
                ? `最新留資：<strong>${escapeHtml(latestLead.name || "未填姓名")}</strong>（${escapeHtml(latestLead.grade || "—")} · ${escapeHtml(latestLead.subject || "—")} · ${escapeHtml(latestLead.moi || "—")}）· 狀態「${escapeHtml(latestLead.status || "新諮詢")}」 · ${escapeHtml(latestLead.createdAt || "")}`
                : "目前暫無來自官網的新試堂留資。提交官網表單後，此處與 CRM 將自動刷新。"}
            </div>
          </div>
        </div>
        <div class="pf-head-actions">
          <button type="button" class="pf-btn pf-btn-brand pf-btn-compact" data-action="nav-tab" data-tab="crm">${svgIcon("arrowRight")}前往 CRM 跟進</button>
          <a class="pf-btn pf-btn-outline pf-btn-compact" href="../index.html#bank">${svgIcon("external")}開啟官網真題庫</a>
        </div>
      </div>

      <section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>在讀學生快速檢視</h2>
            <p class="pf-card-desc">依負責導師或姓名/學號快速檢索在讀學生及其各科獨立 MOI 版本。 <span class="pf-badge pf-badge-gold">示範數據</span></p>
          </div>
          <div class="pf-head-actions">
            <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="nav-tab" data-tab="accounts">${svgIcon("users")}完整帳號管理</button>
          </div>
        </div>

        <div class="pf-toolbar">
          <div class="pf-toolbar-group">
            <input type="search" id="pf-ov-search" class="pf-input pf-search-input" value="${escapeHtml(S.ovSearch)}" placeholder="搜尋學生姓名或 ASA-S- 學號">
            <label for="pf-ov-tutor" class="pf-muted" style="font-size:var(--asa-text-xs);font-weight:600">負責導師</label>
            <select id="pf-ov-tutor" class="pf-select pf-inline-select">
              <option value="all"${tutorFilter === "all" ? " selected" : ""}>全部導師</option>
              ${teachers().map((t) => `<option value="${escapeHtml(t.id)}"${tutorFilter === t.id ? " selected" : ""}>${escapeHtml(t.name)} (${escapeHtml(t.tutorCode || t.code)})</option>`).join("")}
            </select>
          </div>
          <span class="pf-muted" style="font-size:var(--asa-text-xs)">顯示 ${quickStudents.length} / ${activeStudents.length} 位在讀學生</span>
        </div>

        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead>
              <tr><th>學號</th><th>姓名</th><th>年級</th><th>修讀科目與獨立 MOI</th><th>負責導師</th><th>最後登入 / 保留倒數</th><th>檔案</th></tr>
            </thead>
            <tbody>
              ${quickStudents.length ? quickStudents.map((st) => `<tr>
                <td><span class="pf-code-chip">${escapeHtml(st.code)}</span></td>
                <td><strong>${escapeHtml(st.name)}</strong></td>
                <td>${escapeHtml(st.grade || "—")}</td>
                <td><div class="pf-badge-stack">${(st.subjects || []).map((enr) => `<span class="pf-badge ${subjectBadge(enr.subj)}">${escapeHtml(enr.subj)} · ${escapeHtml(enr.moi)}</span>`).join("")}</div></td>
                <td>${(st.teacherIds || []).length ? (st.teacherIds || []).map((tid) => escapeHtml(userById(tid)?.name || tid)).join("、") : '<span class="pf-muted">未指派</span>'}</td>
                <td>${formatInactiveCell(st)}</td>
                <td><button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="open-student-profile" data-sid="${escapeHtml(st.id)}">查看檔案</button></td>
              </tr>`).join("") : `<tr><td colspan="7" style="text-align:center;color:var(--asa-ink-3);padding:24px">找不到符合篩選條件的在讀學生。</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------------
   * 15. 帳號完整 CRUD（政策橫幅 + 動態欄位 + 365 天巡檢 + 永久編號）
   * ------------------------------------------------------------------ */
  function renderAccounts() {
    const kw = S.accSearch.trim().toLowerCase();
    const list = DB.users.filter((u) => {
      if (S.accRoleFilter !== "all" && !u.roles.includes(S.accRoleFilter)) return false;
      if (S.accStatusFilter !== "all" && u.status !== S.accStatusFilter) return false;
      if (kw) {
        const hay = [u.name, u.id, u.code, u.tutorCode || "", u.grade || ""].join(" ").toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    const rolePills = [
      ["all", "全部"],
      ["admin", "管理員"],
      ["ta", "TA"],
      ["teacher", "導師"],
      ["student", "學生"],
    ].map(([k, lbl]) => `<button type="button" class="pf-pill-btn${S.accRoleFilter === k ? " is-active" : ""}" data-action="acc-role-filter" data-val="${k}" aria-pressed="${S.accRoleFilter === k}">${lbl}</button>`).join("");

    return `
      <div class="pf-alert pf-alert-info">
        <div class="pf-alert-inner">
          ${svgIcon("shield")}
          <span><strong>生命週期與編號政策：</strong>學生帳號超過 365 天未登入將自動註銷；所有 <span class="pf-mono">ASA-S-</span> / <span class="pf-mono">ASA-T-</span> / <span class="pf-mono">ASA-TA-</span> / <span class="pf-mono">ASA-A-</span> 唯一編號終身保留，絕不回收複用。（已永久記錄 <strong>${(DB.usedCodes || []).length}</strong> 個編號）</span>
        </div>
        <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="run-365-audit">${svgIcon("refresh")}執行 365 天巡檢</button>
      </div>

      <section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>成員帳號與權限管理</h2>
            <p class="pf-card-desc">支援建立、編輯、重設密碼、停用與恢復啟用；編號一經簽發唯讀鎖定。 <span class="pf-badge pf-badge-gold">示範數據</span></p>
          </div>
          <div class="pf-head-actions">
            <button type="button" class="pf-btn pf-btn-accent" data-action="open-account-modal" data-mode="create">${svgIcon("plus")}新增帳號</button>
          </div>
        </div>

        <div class="pf-toolbar">
          <div class="pf-toolbar-group">
            <input type="search" id="pf-acc-search" class="pf-input pf-search-input" value="${escapeHtml(S.accSearch)}" placeholder="搜尋姓名、編號或登入 ID">
            <div class="pf-pill-group" role="group" aria-label="角色篩選">${rolePills}</div>
          </div>
          <select id="pf-acc-status" class="pf-select pf-inline-select" aria-label="帳號狀態篩選">
            <option value="all"${S.accStatusFilter === "all" ? " selected" : ""}>全部狀態</option>
            <option value="active"${S.accStatusFilter === "active" ? " selected" : ""}>活躍</option>
            <option value="disabled"${S.accStatusFilter === "disabled" ? " selected" : ""}>已停用</option>
            <option value="archived_365"${S.accStatusFilter === "archived_365" ? " selected" : ""}>365 天自動註銷</option>
          </select>
        </div>

        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead>
              <tr>
                <th>唯一編號</th>
                <th>姓名 / ID</th>
                <th>角色</th>
                <th>科目 / 年級</th>
                <th>CMI / EMI</th>
                <th>SCRC</th>
                <th>最後登入</th>
                <th>狀態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${list.length ? list.map((u) => {
                const isStu = u.roles.includes("student");
                const isTea = u.roles.includes("teacher");
                const subjCell = isStu
                  ? `${escapeHtml(u.grade || "—")} · ${(u.subjects || []).map((s) => escapeHtml(s.subj)).join(" / ") || "—"}`
                  : (isTea ? ((u.subjects || []).map((s) => escapeHtml(s)).join(" / ") || "—") : '<span class="pf-muted">—</span>');
                const moiCell = isStu
                  ? `<div class="pf-badge-stack">${(u.subjects || []).map((s) => `<span class="pf-badge pf-badge-neutral">${escapeHtml(s.subj)}:${escapeHtml(s.moi)}</span>`).join("")}</div>`
                  : (isTea ? `<div class="pf-badge-stack">${(u.moi || []).map((m) => `<span class="pf-badge pf-badge-gold">${escapeHtml(m)}</span>`).join("")}</div>` : '<span class="pf-muted">—</span>');
                const scrcCell = isTea
                  ? (u.scrc ? `<span class="pf-badge pf-badge-ok">${svgIcon("shield")}已核驗</span>` : `<span class="pf-badge pf-badge-warn">僅線上</span>`)
                  : '<span class="pf-muted">—</span>';
                const isSelf = u.id === S.userId;
                return `<tr>
                  <td>
                    <div class="pf-badge-stack" style="flex-direction:column;align-items:flex-start">
                      <span class="pf-code-chip">${escapeHtml(u.code)}</span>
                      ${u.tutorCode ? `<span class="pf-code-chip is-secondary">${escapeHtml(u.tutorCode)}</span>` : ""}
                    </div>
                  </td>
                  <td>
                    <strong>${escapeHtml(u.name)}</strong>
                    <div class="pf-sub pf-mono">ID: ${escapeHtml(u.id)}</div>
                  </td>
                  <td><div class="pf-badge-stack">${u.roles.map(roleBadge).join("")}</div></td>
                  <td>${subjCell}</td>
                  <td>${moiCell}</td>
                  <td>${scrcCell}</td>
                  <td>${formatInactiveCell(u)}</td>
                  <td>
                    ${accountStatusBadge(u)}
                    ${u.disabledReason ? `<div class="pf-sub">${escapeHtml(u.disabledReason)}</div>` : ""}
                  </td>
                  <td>
                    <div class="pf-row-actions">
                      ${isStu ? `<button type="button" class="pf-btn pf-btn-brand pf-btn-compact" data-action="open-student-profile" data-sid="${escapeHtml(u.id)}">檔案</button>` : ""}
                      <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="open-account-modal" data-mode="edit" data-uid="${escapeHtml(u.id)}">編輯</button>
                      <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="open-reset-pw-modal" data-uid="${escapeHtml(u.id)}">重設密碼</button>
                      ${u.status === "active"
                        ? `<button type="button" class="pf-btn pf-btn-danger pf-btn-compact" data-action="open-disable-modal" data-uid="${escapeHtml(u.id)}"${isSelf ? " disabled title=\"不可停用目前登入帳號\"" : ""}>停用</button>`
                        : `<button type="button" class="pf-btn pf-btn-ok pf-btn-compact" data-action="restore-account" data-uid="${escapeHtml(u.id)}">恢復啟用</button>`}
                    </div>
                  </td>
                </tr>`;
              }).join("") : `<tr><td colspan="9" style="text-align:center;color:var(--asa-ink-3);padding:28px">找不到符合條件的帳號。</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>`;
  }

  function renderAccountDynamicFields(primaryRole, dualTeacher, userObj, mode) {
    const u = userObj || {};
    const needTeacherFields = primaryRole === "teacher" || (primaryRole === "admin" && dualTeacher);
    const needStudentFields = primaryRole === "student";
    const needTaFields = primaryRole === "ta";
    let html = "";

    if (primaryRole === "admin") {
      html += `<div class="pf-role-section">
        <div class="pf-role-section-title">管理員擴展設定</div>
        <label class="pf-check-tile">
          <input type="checkbox" id="acc-dual-teacher"${dualTeacher ? " checked" : ""}${mode === "edit" && u.tutorCode ? " disabled" : ""}>
          <span>同時兼任導師（一人多角，額外簽發永久 <span class="pf-mono">ASA-T-</span> 編號）</span>
        </label>
        ${u.tutorCode ? `<div class="pf-field-hint">已綁定兼任導師編號：<span class="pf-mono">${escapeHtml(u.tutorCode)}</span>（唯讀鎖定）</div>` : ""}
      </div>`;
    }

    if (needTeacherFields) {
      const tSubj = Array.isArray(u.subjects) && typeof u.subjects[0] === "string" ? u.subjects : ["數學"];
      const tMoi = Array.isArray(u.moi) ? u.moi : ["CMI"];
      html += `<div class="pf-role-section">
        <div class="pf-role-section-title">導師資質與課酬設定</div>
        <div class="pf-field">
          <span class="pf-field-label">可授科目（複選）</span>
          <div class="pf-checkbox-grid">
            ${ALL_SUBJECTS.map((s) => `<label class="pf-check-tile"><input type="checkbox" name="acc-t-subj" value="${s}"${tSubj.includes(s) ? " checked" : ""}><span>${s}</span></label>`).join("")}
          </div>
        </div>
        <div class="pf-field">
          <span class="pf-field-label">授權語言（CMI / EMI 複選）</span>
          <div class="pf-checkbox-grid">
            ${ALL_MOIS.map((m) => `<label class="pf-check-tile"><input type="checkbox" name="acc-t-moi" value="${m}"${tMoi.includes(m) ? " checked" : ""}><span>${m}</span></label>`).join("")}
          </div>
        </div>
        <div class="pf-form-grid-2">
          <div class="pf-field">
            <label for="acc-t-spoken">授課口語</label>
            <input id="acc-t-spoken" class="pf-input" value="${escapeHtml(u.spoken || "粵語 / 英語")}" placeholder="例：粵語 / 普通話 / 英語">
          </div>
          <div class="pf-field">
            <span class="pf-field-label">SCRC 上門核驗</span>
            <label class="pf-check-tile" style="width:100%"><input type="checkbox" id="acc-t-scrc"${u.scrc ? " checked" : ""}><span>已完成 SCRC（允許排上門私補）</span></label>
          </div>
        </div>
        <div class="pf-form-grid">
          <div class="pf-field">
            <label for="acc-t-hourly">時薪 (HK$)</label>
            <input id="acc-t-hourly" class="pf-input pf-mono" type="number" min="0" step="0.01" value="${escapeHtml(u.hourlyRate !== undefined ? u.hourlyRate : 220)}">
          </div>
          <div class="pf-field">
            <label for="acc-t-fee">1.5h 默認課費 (HK$)</label>
            <input id="acc-t-fee" class="pf-input pf-mono" type="number" min="0" step="1" value="${escapeHtml(u.defaultFee15h !== undefined ? u.defaultFee15h : 330)}">
          </div>
          <div class="pf-field">
            <label for="acc-t-share">導師分成比例（預設 0.70）</label>
            <input id="acc-t-share" class="pf-input pf-mono" type="number" min="0.1" max="1" step="0.01" value="${escapeHtml(u.share !== undefined ? u.share : 0.70)}">
          </div>
        </div>
      </div>`;
    }

    if (needStudentFields) {
      const stuEnrMap = {};
      if (Array.isArray(u.subjects)) {
        u.subjects.forEach((it) => {
          if (it && it.subj) stuEnrMap[it.subj] = it.moi || "CMI";
        });
      }
      if (Object.keys(stuEnrMap).length === 0) stuEnrMap["數學"] = "CMI";
      const assigned = Array.isArray(u.teacherIds) ? u.teacherIds : [];

      html += `<div class="pf-role-section">
        <div class="pf-role-section-title">學生學籍與各科獨立 MOI</div>
        <div class="pf-form-grid-2">
          <div class="pf-field">
            <label for="acc-s-grade">年級</label>
            <select id="acc-s-grade" class="pf-select">
              ${GRADES.map((g) => `<option value="${g}"${(u.grade || "S4") === g ? " selected" : ""}>${g}</option>`).join("")}
            </select>
          </div>
          <div class="pf-field">
            <label for="acc-s-spoken">口語偏好</label>
            <input id="acc-s-spoken" class="pf-input" value="${escapeHtml(u.spoken || "粵語")}" placeholder="例：粵語 / 英語">
          </div>
        </div>
        <div class="pf-field">
          <span class="pf-field-label">修讀科目與各科獨立語言版本（CMI / EMI）</span>
          <div class="pf-moi-matrix">
            ${ALL_SUBJECTS.map((s) => {
              const checked = Object.prototype.hasOwnProperty.call(stuEnrMap, s);
              const curMoi = stuEnrMap[s] || "CMI";
              return `<div class="pf-moi-row">
                <label class="pf-check-label" style="min-height:36px">
                  <input type="checkbox" name="acc-s-subj" value="${s}"${checked ? " checked" : ""}>
                  <strong>${s}</strong>
                </label>
                <select class="pf-select" name="acc-s-moi-${s}" aria-label="${s} 語言版本">
                  <option value="CMI"${curMoi === "CMI" ? " selected" : ""}>中數 CMI</option>
                  <option value="EMI"${curMoi === "EMI" ? " selected" : ""}>英數 EMI</option>
                </select>
              </div>`;
            }).join("")}
          </div>
        </div>
        <div class="pf-field">
          <span class="pf-field-label">負責導師（複選）</span>
          <div class="pf-checkbox-grid">
            ${teachers().map((t) => `<label class="pf-check-tile"><input type="checkbox" name="acc-s-tids" value="${escapeHtml(t.id)}"${assigned.includes(t.id) ? " checked" : ""}><span>${escapeHtml(t.name)} (${escapeHtml(t.moi.join("/"))})</span></label>`).join("")}
          </div>
        </div>
        ${mode === "edit" ? `<div class="pf-field" style="margin-bottom:0">
          <label for="acc-s-lastlogin">最後登入覆核日期（稽核 / 測試 365 天自動註銷規則）</label>
          <input id="acc-s-lastlogin" class="pf-input pf-mono" type="date" value="${escapeHtml(u.lastLogin || localTodayISO(0))}">
          <div class="pf-field-hint">若調整為距今 ≥ 365 天前，儲存後執行「365 天巡檢」即自動標記為註銷並保留永久學號。</div>
        </div>` : ""}
      </div>`;
    }

    if (needTaFields) {
      html += `<div class="pf-role-section">
        <div class="pf-role-section-title">TA / 出題老師資訊（不含財務欄位）</div>
        <div class="pf-form-grid-2">
          <div class="pf-field" style="margin-bottom:0">
            <label for="acc-ta-spoken">慣用溝通口語</label>
            <input id="acc-ta-spoken" class="pf-input" value="${escapeHtml(u.spoken || "粵語 / 英語")}">
          </div>
          <div class="pf-field" style="margin-bottom:0">
            <label for="acc-ta-note">工作職責備註</label>
            <input id="acc-ta-note" class="pf-input" value="${escapeHtml(u.note || "")}" placeholder="例：負責 M1/M2 出題與審核">
          </div>
        </div>
      </div>`;
    }

    return html;
  }

  function openAccountModal(mode, uid) {
    const isEdit = mode === "edit";
    const u = isEdit ? userById(uid) : null;
    if (isEdit && !u) return;

    const initialRole = isEdit
      ? (u.roles.includes("admin") ? "admin" : u.roles.includes("ta") ? "ta" : u.roles.includes("teacher") ? "teacher" : "student")
      : "student";
    const initialDual = isEdit && u.roles.includes("admin") && u.roles.includes("teacher");

    const previewCode = isEdit
      ? u.code
      : previewNextCode(initialRole === "teacher" ? "tutor" : initialRole);

    openModal({
      title: isEdit ? "編輯帳號 · " + u.name : "新增成員帳號",
      subtitle: isEdit ? "唯一編號唯讀鎖定，終身不回收複用" : "建立後系統自動簽發唯一 ASA 編號（只儲存雜湊密碼）",
      bodyHtml: `<form id="pf-account-form" data-mode="${mode}" data-uid="${escapeHtml(uid || "")}" novalidate>
        <div id="acc-err" class="pf-form-err" hidden></div>
        <div class="pf-form-grid-2">
          <div class="pf-field">
            <label for="acc-code">ASA 唯一編號（自動分配 / 鎖定）</label>
            <input id="acc-code" class="pf-input pf-mono" value="${escapeHtml(previewCode)}" readonly>
          </div>
          <div class="pf-field">
            <label for="acc-role">主要角色</label>
            <select id="acc-role" class="pf-select"${isEdit ? " disabled" : ""}>
              <option value="student"${initialRole === "student" ? " selected" : ""}>學生（ASA-S-）</option>
              <option value="teacher"${initialRole === "teacher" ? " selected" : ""}>導師（ASA-T-）</option>
              <option value="ta"${initialRole === "ta" ? " selected" : ""}>TA / 出題老師（ASA-TA-）</option>
              <option value="admin"${initialRole === "admin" ? " selected" : ""}>管理員（ASA-A-）</option>
            </select>
          </div>
        </div>
        <div class="pf-field">
          <label for="acc-name">姓名 / 顯示名稱</label>
          <input id="acc-name" class="pf-input" value="${escapeHtml(isEdit ? u.name : "")}" placeholder="例：王思語" required>
        </div>

        <div id="acc-dynamic-fields">${renderAccountDynamicFields(initialRole, initialDual, u, mode)}</div>

        ${!isEdit ? `<div class="pf-role-section">
          <div class="pf-role-section-title">初始登入密碼（僅保存 SHA-256 雜湊）</div>
          <label class="pf-check-tile" style="margin-bottom:10px">
            <input type="checkbox" id="acc-use-demo-key">
            <span>設為示範初始密鑰（不輸出明文，使用統一雜湊常數）</span>
          </label>
          <div class="pf-field" style="margin-bottom:0">
            <label for="acc-pw">自訂初始密碼（至少 4 位）</label>
            <input id="acc-pw" class="pf-input" type="password" autocomplete="new-password" placeholder="輸入初始密碼">
          </div>
        </div>` : ""}

        <div class="pf-modal-foot">
          <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
          <button type="submit" class="pf-btn pf-btn-brand">${isEdit ? "儲存變更" : "確認建立帳號"}</button>
        </div>
      </form>`,
      onMount(modalRoot) {
        const form = modalRoot.querySelector("#pf-account-form");
        const roleSel = form.querySelector("#acc-role");
        const codeInput = form.querySelector("#acc-code");
        const dyn = form.querySelector("#acc-dynamic-fields");
        const demoChk = form.querySelector("#acc-use-demo-key");
        const pwInput = form.querySelector("#acc-pw");

        const refreshDyn = () => {
          const r = roleSel.value;
          const dualEl = form.querySelector("#acc-dual-teacher");
          const dual = Boolean(dualEl ? dualEl.checked : initialDual);
          dyn.innerHTML = renderAccountDynamicFields(r, dual, u, mode);
          if (!isEdit) {
            codeInput.value = previewNextCode(r === "teacher" ? "tutor" : r);
          }
          const newDual = form.querySelector("#acc-dual-teacher");
          if (newDual) newDual.addEventListener("change", refreshDyn);
        };

        if (!isEdit && roleSel) roleSel.addEventListener("change", refreshDyn);
        const curDual = form.querySelector("#acc-dual-teacher");
        if (curDual) curDual.addEventListener("change", refreshDyn);
        if (demoChk && pwInput) {
          demoChk.addEventListener("change", () => {
            pwInput.disabled = demoChk.checked;
            if (demoChk.checked) pwInput.value = "";
          });
        }
      },
    });
  }

  function handleAccountSubmit(form) {
    const mode = form.getAttribute("data-mode");
    const uid = form.getAttribute("data-uid");
    const isEdit = mode === "edit";
    const errEl = form.querySelector("#acc-err");
    const showErr = (msg) => {
      if (errEl) {
        errEl.hidden = false;
        errEl.innerHTML = `${svgIcon("warn")}<span>${escapeHtml(msg)}</span>`;
      }
    };

    const name = (form.querySelector("#acc-name")?.value || "").trim();
    if (!name) { showErr("請輸入姓名或顯示名稱。"); return; }

    const role = form.querySelector("#acc-role")?.value || "student";
    const dualTeacher = Boolean(form.querySelector("#acc-dual-teacher")?.checked);
    const roles = role === "admin" && dualTeacher ? ["admin", "teacher"] : [role];

    const patch = { name };
    if (roles.includes("teacher")) {
      const subjs = Array.from(form.querySelectorAll("input[name='acc-t-subj']:checked")).map((x) => x.value);
      const mois = Array.from(form.querySelectorAll("input[name='acc-t-moi']:checked")).map((x) => x.value);
      if (!subjs.length) { showErr("導師至少須勾選 1 個可授科目。"); return; }
      if (!mois.length) { showErr("導師至少須勾選 1 種授權語言（CMI / EMI）。"); return; }
      patch.subjects = subjs;
      patch.moi = mois;
      patch.spoken = (form.querySelector("#acc-t-spoken")?.value || "").trim() || "粵語 / 英語";
      patch.scrc = Boolean(form.querySelector("#acc-t-scrc")?.checked);
      patch.hourlyRate = Math.max(0, Number(form.querySelector("#acc-t-hourly")?.value || 0));
      patch.defaultFee15h = Math.max(0, Number(form.querySelector("#acc-t-fee")?.value || 0));
      const shareVal = Number(form.querySelector("#acc-t-share")?.value || 0.70);
      patch.share = Math.min(1, Math.max(0.1, shareVal));
    } else if (roles.includes("student")) {
      const checkedSubjs = Array.from(form.querySelectorAll("input[name='acc-s-subj']:checked")).map((x) => x.value);
      if (!checkedSubjs.length) { showErr("學生至少須修讀 1 個科目。"); return; }
      patch.grade = form.querySelector("#acc-s-grade")?.value || "S4";
      patch.spoken = (form.querySelector("#acc-s-spoken")?.value || "").trim() || "粵語";
      patch.subjects = checkedSubjs.map((s) => ({
        subj: s,
        moi: form.querySelector(`select[name='acc-s-moi-${s}']`)?.value || "CMI",
      }));
      patch.teacherIds = Array.from(form.querySelectorAll("input[name='acc-s-tids']:checked")).map((x) => x.value);
      if (isEdit) {
        const ll = form.querySelector("#acc-s-lastlogin")?.value;
        if (ll && parseLocalDate(ll)) patch.lastLogin = ll;
      }
    } else if (roles.includes("ta")) {
      patch.spoken = (form.querySelector("#acc-ta-spoken")?.value || "").trim();
      patch.note = (form.querySelector("#acc-ta-note")?.value || "").trim();
    }

    if (isEdit) {
      const u = userById(uid);
      if (!u) return;
      Object.assign(u, patch);
      if (u.roles.includes("admin") && dualTeacher && !u.roles.includes("teacher")) {
        u.roles = ["admin", "teacher"];
        if (!u.tutorCode) u.tutorCode = allocateCode("tutor");
      }
      saveDB();
      closeModal(true);
      showToast("已更新帳號：" + u.name + "（" + u.code + "）", "ok");
      render();
      return;
    }

    const useDemoKey = Boolean(form.querySelector("#acc-use-demo-key")?.checked);
    const pw = form.querySelector("#acc-pw")?.value || "";
    if (!useDemoKey && pw.length < 4) {
      showErr("請輸入至少 4 位的初始密碼，或勾選「設為示範初始密鑰」。");
      return;
    }

    const codeType = role === "teacher" ? "tutor" : role;
    const code = allocateCode(codeType);
    const newUser = Object.assign({
      id: code,
      code,
      roles,
      passwordHash: useDemoKey ? DEFAULT_DEMO_HASH : hashPassword(pw),
      passwordChangedAt: useDemoKey ? "" : localTodayISO(0) + " " + localNowHM(),
      status: "active",
      archivedAt: "",
      disabledReason: "",
      lastLogin: localTodayISO(0),
    }, patch);
    if (role === "admin" && dualTeacher) {
      newUser.tutorCode = allocateCode("tutor");
    }

    DB.users.push(newUser);
    saveDB();
    closeModal(true);
    showToast("已建立帳號：" + newUser.name + "（永久編號 " + newUser.code + "）", "ok");
    render();
  }

  function openResetPwModal(uid) {
    const u = userById(uid);
    if (!u) return;
    openModal({
      narrow: true,
      title: "管理員重設密碼",
      subtitle: u.name + " · " + u.code,
      bodyHtml: `<form id="pf-reset-pw-form" data-uid="${escapeHtml(u.id)}" novalidate>
        <div id="rpw-err" class="pf-form-err" hidden></div>
        <div class="pf-field">
          <label for="rpw-new">自訂新密碼（至少 4 位）</label>
          <input id="rpw-new" class="pf-input" type="password" autocomplete="new-password" placeholder="輸入新密碼">
        </div>
        <div class="pf-field">
          <label for="rpw-confirm">確認新密碼</label>
          <input id="rpw-confirm" class="pf-input" type="password" autocomplete="new-password" placeholder="再次輸入新密碼">
        </div>
        <div class="pf-modal-foot" style="justify-content:space-between">
          <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="reset-pw-demo-key" data-uid="${escapeHtml(u.id)}">重設為初始示範密鑰</button>
          <div style="display:flex;gap:8px">
            <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
            <button type="submit" class="pf-btn pf-btn-brand">確認重設</button>
          </div>
        </div>
      </form>`,
    });
  }

  function handleAdminResetPw(form) {
    const uid = form.getAttribute("data-uid");
    const u = userById(uid);
    if (!u) return;
    const nw = form.querySelector("#rpw-new")?.value || "";
    const cf = form.querySelector("#rpw-confirm")?.value || "";
    const errEl = form.querySelector("#rpw-err");
    if (nw.length < 4 || nw !== cf) {
      if (errEl) {
        errEl.hidden = false;
        errEl.innerHTML = `${svgIcon("warn")}<span>${nw.length < 4 ? "新密碼至少需 4 位。" : "兩次輸入的新密碼不一致。"}</span>`;
      }
      return;
    }
    u.passwordHash = hashPassword(nw);
    u.passwordChangedAt = localTodayISO(0) + " " + localNowHM();
    saveDB();
    closeModal(true);
    showToast("已重設 " + u.name + " 的密碼（僅保存雜湊）", "ok");
  }

  function openDisableModal(uid) {
    const u = userById(uid);
    if (!u || u.id === S.userId) return;
    openModal({
      narrow: true,
      title: "停用帳號確認",
      subtitle: u.name + " · " + u.code,
      bodyHtml: `<form id="pf-disable-form" data-uid="${escapeHtml(u.id)}" novalidate>
        <div class="pf-alert">
          <div class="pf-alert-inner">${svgIcon("warn")}<span>停用後該帳號將無法登入，但其唯一編號 <strong>${escapeHtml(u.code)}</strong> 仍終身保留絕不回收，隨時可恢復啟用。</span></div>
        </div>
        <div class="pf-field">
          <label for="dis-reason">停用原因（選填，將顯示於帳號清單）</label>
          <input id="dis-reason" class="pf-input" placeholder="例：暫停上堂 / 離職歸檔">
        </div>
        <div class="pf-modal-foot">
          <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
          <button type="submit" class="pf-btn pf-btn-danger">確認停用</button>
        </div>
      </form>`,
    });
  }

  function restoreAccount(uid) {
    const u = userById(uid);
    if (!u) return;
    const wasArchived = u.status === "archived_365";
    u.status = "active";
    u.disabledReason = "";
    u.archivedAt = "";
    if (wasArchived) {
      u.lastLogin = localTodayISO(0);
    }
    saveDB();
    showToast(wasArchived ? "已特批恢復啟用 " + u.code + "，並重置最後登入為今日" : "已恢復啟用 " + u.code, "ok");
    render();
  }

  /* ------------------------------------------------------------------
   * 16. 招生線索 CRM（實時共享 ASAStore.KEYS.LEADS + 一鍵轉正）
   * ------------------------------------------------------------------ */
  function normalizeLeadGrade(raw) {
    const m = /S([1-6])/i.exec(String(raw || ""));
    if (m) return "S" + m[1];
    const cn = { "中一": "S1", "中二": "S2", "中三": "S3", "中四": "S4", "中五": "S5", "中六": "S6" };
    for (const k of Object.keys(cn)) {
      if (String(raw || "").includes(k)) return cn[k];
    }
    return "S4";
  }

  function normalizeLeadSubject(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (s.includes("m2") || s.includes("module 2")) return "M2";
    if (s.includes("m1") || s.includes("module 1")) return "M1";
    if (s.includes("core") || s.includes("math") || s.includes("數學") || s.includes("数学") || s.includes("核心")) return "數學";
    return "數學";
  }

  function normalizeLeadMoi(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (s.includes("emi") || s.includes("eng") || s.includes("英")) return "EMI";
    return "CMI";
  }

  function recommendTeacherId(subj, moi) {
    const pool = teachers(true);
    if (!pool.length) return teachers()[0]?.id || "";
    const exact = pool.find((t) => (t.subjects || []).includes(subj) && (t.moi || []).includes(moi));
    if (exact) return exact.id;
    const moiMatch = pool.find((t) => (t.moi || []).includes(moi));
    return (moiMatch || pool[0]).id;
  }

  function renderCRM(leads) {
    const filter = S.crmStatusFilter;
    const filtered = leads
      .map((l, idx) => ({ l, idx }))
      .filter(({ l }) => filter === "all" || l.status === filter);

    const pills = [["all", `全部 (${leads.length})`]].concat(
      LEAD_STATUSES.map((st) => [st, `${st} (${leads.filter((x) => x.status === st).length})`])
    ).map(([val, lbl]) => `<button type="button" class="pf-pill-btn${filter === val ? " is-active" : ""}" data-action="crm-status-filter" data-val="${escapeHtml(val)}" aria-pressed="${filter === val}">${escapeHtml(lbl)}</button>`).join("");

    let contentHtml = "";
    if (!leads.length) {
      contentHtml = `<div class="pf-empty">
        <img class="pf-empty-art" src="../shared/assets/platform-empty-state.png" alt="暫無試堂線索琉璃幾何插畫" width="160" height="160">
        ${svgIcon("users", "pf-ico-lg")}
        <h4>目前暫無試堂線索</h4>
        <p>本頁實時讀取共享儲存鍵 <span class="pf-mono">${escapeHtml(SHARED_LEADS_KEY)}</span>。絕不填入假線索充數；請前往官網提交真實預約，或手動新增內部線索。</p>
        <div class="pf-empty-actions">
          <a class="pf-btn pf-btn-accent" href="../index.html#book">${svgIcon("external")}前往官網留資</a>
          <button type="button" class="pf-btn pf-btn-outline" data-action="open-new-lead-modal">${svgIcon("plus")}新增內部線索</button>
        </div>
      </div>`;
    } else {
      contentHtml = `<div class="pf-table-wrap">
        <table class="pf-table">
          <thead>
            <tr><th>線索編號 / 時間</th><th>稱呼 / 聯絡</th><th>需求</th><th>語言 / 口語</th><th>備註</th><th>跟進狀態</th><th>轉正操作</th></tr>
          </thead>
          <tbody>
            ${filtered.length ? filtered.map(({ l, idx }) => {
              const converted = l.status === "已轉正" && l.convertedStudentCode;
              return `<tr>
                <td>
                  <span class="pf-code-chip">${escapeHtml(l.id || "LD")}</span>
                  <div class="pf-sub pf-mono">${escapeHtml(l.createdAt || "—")}</div>
                </td>
                <td>
                  <strong>${escapeHtml(l.name || "未填姓名")}</strong>
                  <div class="pf-sub">${escapeHtml(l.contact || "—")}</div>
                </td>
                <td>
                  <div class="pf-badge-stack">
                    <span class="pf-badge ${subjectBadge(normalizeLeadSubject(l.subject))}">${escapeHtml(l.grade || "—")} · ${escapeHtml(l.subject || "—")}</span>
                    ${l.tag ? `<span class="pf-badge pf-badge-neutral">${escapeHtml(({ trial_booking: "試堂預約", notify_cases: "成績通知", notify_tuition: "學費通知" })[l.tag] || l.tag)}</span>` : ""}
                  </div>
                </td>
                <td><span class="pf-badge pf-badge-gold">${escapeHtml(l.moi || "—")}</span> <span class="pf-muted">${escapeHtml(l.spoken || "")}</span></td>
                <td style="min-width:160px;max-width:260px">${escapeHtml(l.note || "—")}${l.status === "未轉化" && l.lossReason ? `<div class="pf-sub" style="color:var(--asa-danger)">未轉化原因：${escapeHtml(l.lossReason)}</div>` : ""}</td>
                <td>
                  <select class="pf-select pf-inline-select" data-lead-status-idx="${idx}" data-prev-status="${escapeHtml(l.status || "新諮詢")}" aria-label="線索 ${escapeHtml(l.id)} 跟進狀態">
                    ${LEAD_STATUSES.map((st) => `<option value="${st}"${l.status === st ? " selected" : ""}>${st}</option>`).join("")}
                  </select>
                </td>
                <td>
                  ${converted
                    ? `<div class="pf-badge-stack" style="flex-direction:column;align-items:flex-start"><span class="pf-badge pf-badge-ok">${svgIcon("check")}已轉正</span><span class="pf-code-chip">${escapeHtml(l.convertedStudentCode)}</span></div>`
                    : `<button type="button" class="pf-btn pf-btn-accent pf-btn-compact" data-action="open-convert-lead-modal" data-idx="${idx}">${svgIcon("arrowRight")}一鍵轉正式學生</button>`}
                </td>
              </tr>`;
            }).join("") : `<tr><td colspan="7" style="text-align:center;color:var(--asa-ink-3);padding:24px">此狀態下暫無線索。</td></tr>`}
          </tbody>
        </table>
      </div>`;
    }

    return `<section class="pf-card">
      <div class="pf-card-head">
        <div>
          <h2>招生線索 CRM <span class="pf-badge pf-badge-ok">實時同步</span></h2>
          <p class="pf-card-desc">直接讀寫共享 <span class="pf-mono">${escapeHtml(SHARED_LEADS_KEY)}</span>，跨分頁提交官網留資自動同步。</p>
        </div>
        <div class="pf-head-actions">
          <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="open-new-lead-modal">${svgIcon("plus")}新增內部線索</button>
          <a class="pf-btn pf-btn-brand pf-btn-compact" href="../index.html#book" target="_blank" rel="noopener">${svgIcon("external")}前往官網留資</a>
        </div>
      </div>
      ${leads.length ? `<div class="pf-toolbar"><div class="pf-pill-group" role="group" aria-label="線索狀態篩選">${pills}</div></div>` : ""}
      ${contentHtml}
    </section>`;
  }

  function openNewLeadModal() {
    openModal({
      narrow: true,
      title: "新增內部線索",
      subtitle: "寫入共享 ASAStore，與官網線索同庫管理",
      bodyHtml: `<form id="pf-new-lead-form" novalidate>
        <div class="pf-form-grid-2">
          <div class="pf-field"><label for="nl-name">家長 / 學生稱呼</label><input id="nl-name" class="pf-input" placeholder="例：陳太" required></div>
          <div class="pf-field"><label for="nl-contact">聯絡方式（電話 / WhatsApp / 電郵）</label><input id="nl-contact" class="pf-input" placeholder="例：+852 9XXX XXXX" required></div>
        </div>
        <div class="pf-form-grid">
          <div class="pf-field"><label for="nl-grade">年級</label><select id="nl-grade" class="pf-select">${GRADES.map((g) => `<option${g === "S4" ? " selected" : ""}>${g}</option>`).join("")}</select></div>
          <div class="pf-field"><label for="nl-subj">科目</label><select id="nl-subj" class="pf-select">${ALL_SUBJECTS.map((s) => `<option>${s}</option>`).join("")}</select></div>
          <div class="pf-field"><label for="nl-moi">課程語言</label><select id="nl-moi" class="pf-select"><option value="CMI">CMI 中數</option><option value="EMI">EMI 英數</option></select></div>
        </div>
        <div class="pf-field"><label for="nl-spoken">口語偏好</label><input id="nl-spoken" class="pf-input" value="粵語"></div>
        <div class="pf-field"><label for="nl-note">備註</label><textarea id="nl-note" class="pf-textarea" placeholder="記錄試堂需求與方便時段"></textarea></div>
        <div class="pf-modal-foot">
          <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
          <button type="submit" class="pf-btn pf-btn-accent">儲存線索</button>
        </div>
      </form>`,
    });
  }

  function handleNewLeadSubmit(form) {
    const name = (form.querySelector("#nl-name")?.value || "").trim();
    const contact = (form.querySelector("#nl-contact")?.value || "").trim();
    if (!name || !contact) {
      showToast("請填寫稱呼與聯絡方式", "error");
      return;
    }
    const payload = {
      name,
      contact,
      grade: form.querySelector("#nl-grade")?.value || "S4",
      subject: form.querySelector("#nl-subj")?.value || "數學",
      moi: form.querySelector("#nl-moi")?.value || "CMI",
      spoken: (form.querySelector("#nl-spoken")?.value || "").trim() || "粵語",
      note: (form.querySelector("#nl-note")?.value || "").trim(),
      status: "新諮詢",
      source: "internal-crm",
    };
    if (window.ASAStore && typeof window.ASAStore.addLead === "function") {
      window.ASAStore.addLead(payload);
    } else {
      const list = readLeads();
      list.unshift(Object.assign({ id: "LD-" + String(Date.now()).slice(-6), createdAt: localTodayISO(0) + " " + localNowHM() }, payload));
      writeLeads(list);
    }
    closeModal(true);
    showToast("已新增內部線索：" + name, "ok");
    render();
  }

  function openLossReasonModal(idx, prevStatus) {
    const leads = readLeads();
    const lead = leads[idx];
    if (!lead) return;
    openModal({
      narrow: true,
      title: "填寫未轉化原因",
      subtitle: (lead.id || "") + " · " + (lead.name || ""),
      onClose() { render(); },
      bodyHtml: `<form id="pf-loss-form" data-idx="${idx}" data-prev="${escapeHtml(prevStatus)}" novalidate>
        <div class="pf-field">
          <span class="pf-field-label">快捷原因</span>
          <div class="pf-reason-chips">
            ${LOSS_REASONS.map((r) => `<button type="button" class="pf-pill-btn" data-action="pick-loss-reason" data-reason="${r}">${r}</button>`).join("")}
          </div>
          <label for="loss-reason-input">未轉化原因說明</label>
          <input id="loss-reason-input" class="pf-input" value="${escapeHtml(lead.lossReason || "")}" placeholder="請選擇上方選項或自行輸入" required>
        </div>
        <div class="pf-modal-foot">
          <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
          <button type="submit" class="pf-btn pf-btn-danger">確認標記未轉化</button>
        </div>
      </form>`,
    });
  }

  function openConvertLeadModal(idx) {
    const leads = readLeads();
    const lead = leads[idx];
    if (!lead) return;
    const grade = normalizeLeadGrade(lead.grade);
    const subj = normalizeLeadSubject(lead.subject);
    const moi = normalizeLeadMoi(lead.moi);
    const recTid = recommendTeacherId(subj, moi);
    const nextCode = previewNextCode("student");

    openModal({
      title: "一鍵轉正式學生",
      subtitle: "確認後自動分配永久學號、回寫 CRM 並跳轉排課",
      bodyHtml: `<form id="pf-convert-form" data-idx="${idx}" novalidate>
        <div class="pf-alert pf-alert-ok">
          <div class="pf-alert-inner">${svgIcon("shield")}<span>即將分配永久學號：<strong class="pf-mono">${escapeHtml(nextCode)}</strong>（終身保留，絕不回收複用）</span></div>
        </div>
        <div class="pf-form-grid-2">
          <div class="pf-field">
            <label for="cv-name">學生姓名</label>
            <input id="cv-name" class="pf-input" value="${escapeHtml(lead.name || "")}" required>
          </div>
          <div class="pf-field">
            <label for="cv-spoken">口語偏好</label>
            <input id="cv-spoken" class="pf-input" value="${escapeHtml(lead.spoken || "粵語")}">
          </div>
        </div>
        <div class="pf-form-grid">
          <div class="pf-field">
            <label for="cv-grade">年級</label>
            <select id="cv-grade" class="pf-select">${GRADES.map((g) => `<option value="${g}"${grade === g ? " selected" : ""}>${g}</option>`).join("")}</select>
          </div>
          <div class="pf-field">
            <label for="cv-subj">主修科目（已正規化）</label>
            <select id="cv-subj" class="pf-select">${ALL_SUBJECTS.map((s) => `<option value="${s}"${subj === s ? " selected" : ""}>${s}</option>`).join("")}</select>
          </div>
          <div class="pf-field">
            <label for="cv-moi">課程語言 (MOI)</label>
            <select id="cv-moi" class="pf-select">
              <option value="CMI"${moi === "CMI" ? " selected" : ""}>中數 CMI</option>
              <option value="EMI"${moi === "EMI" ? " selected" : ""}>英數 EMI</option>
            </select>
          </div>
        </div>
        <div class="pf-field">
          <label for="cv-tid">指派負責導師（系統自動推薦匹配科目與語言）</label>
          <select id="cv-tid" class="pf-select">
            ${teachers(true).map((t) => {
              const fit = (t.subjects || []).includes(subj) && (t.moi || []).includes(moi);
              return `<option value="${escapeHtml(t.id)}"${t.id === recTid ? " selected" : ""}>${escapeHtml(t.name)} [${escapeHtml((t.subjects || []).join("/"))} · ${escapeHtml((t.moi || []).join("/"))}]${fit ? " ★推薦匹配" : ""}${t.scrc ? " · SCRC" : " · 僅線上"}</option>`;
            }).join("")}
          </select>
        </div>
        <div class="pf-field-hint" style="margin-bottom:8px">新建帳號默認使用示範初始雜湊憑證；確認後將自動跳轉至「月曆與排課」並預填本學生資訊。</div>
        <div class="pf-modal-foot">
          <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
          <button type="submit" class="pf-btn pf-btn-accent">${svgIcon("check")}確認轉正並前往排課</button>
        </div>
      </form>`,
    });
  }

  function handleConvertSubmit(form) {
    const idx = Number(form.getAttribute("data-idx"));
    const leads = readLeads();
    const lead = leads[idx];
    if (!lead) return;

    const name = (form.querySelector("#cv-name")?.value || "").trim() || lead.name || "新學員";
    const grade = form.querySelector("#cv-grade")?.value || "S4";
    const subj = form.querySelector("#cv-subj")?.value || "數學";
    const moi = form.querySelector("#cv-moi")?.value || "CMI";
    const spoken = (form.querySelector("#cv-spoken")?.value || "").trim() || "粵語";
    const tid = form.querySelector("#cv-tid")?.value || recommendTeacherId(subj, moi);

    const code = allocateCode("student");
    const newUser = {
      id: code,
      code,
      name,
      roles: ["student"],
      grade,
      subjects: [{ subj, moi }],
      spoken,
      teacherIds: tid ? [tid] : [],
      passwordHash: DEFAULT_DEMO_HASH,
      passwordChangedAt: "",
      status: "active",
      archivedAt: "",
      disabledReason: "",
      lastLogin: localTodayISO(0),
      sourceLeadId: lead.id || "",
    };
    DB.users.push(newUser);
    saveDB();

    leads[idx].status = "已轉正";
    leads[idx].convertedStudentCode = code;
    leads[idx].convertedAt = localTodayISO(0) + " " + localNowHM();
    writeLeads(leads);

    S.schedulePrefill = {
      sid: newUser.id,
      subj,
      moi,
      tid,
      dateISO: localTodayISO(0),
      notice: "已從線索 " + (lead.id || "") + " 轉正生成 " + code,
    };
    S.admTab = "schedule";
    S.bkDate = localTodayISO(0);
    closeModal(true);
    showToast("轉正成功！已分配學號 " + code + "，正在為你預填排課", "ok");
    render();
  }

  /* ------------------------------------------------------------------
   * 17. 對接 Subagent 3B（window.ASACalendar）+ 權威四重校驗
   * ------------------------------------------------------------------ */
  function toMinutes(hm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || "").trim());
    if (!m) return NaN;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function validateLessonAuthoritative(draft, ignoreLessonId) {
    const d = draft || {};
    if (!d.sid || !d.tid || !d.dateISO || !d.subj || !d.moi || !d.mode || !d.start || !d.end) {
      return { ok: false, message: "攔截：請完整填寫學生、導師、日期、科目、語言、形式與時段。" };
    }
    const stu = userById(d.sid);
    const tu = userById(d.tid);
    if (!stu || !stu.roles.includes("student")) {
      return { ok: false, message: "攔截：找不到指定學生帳號。" };
    }
    if (stu.status !== "active") {
      return { ok: false, message: "攔截：學生帳號 " + stu.code + " 目前非活躍狀態，無法排課。" };
    }
    if (!tu || !tu.roles.includes("teacher")) {
      return { ok: false, message: "攔截：找不到指定導師帳號。" };
    }
    if (tu.status !== "active") {
      return { ok: false, message: "攔截：導師帳號 " + (tu.tutorCode || tu.code) + " 目前非活躍狀態。" };
    }

    if (window.ASACalendar && typeof window.ASACalendar.validateLesson === "function") {
      try {
        const ext = window.ASACalendar.validateLesson(d, DB.lessons, userById, ignoreLessonId || null);
        if (ext && ext.ok === false) {
          const msg = (Array.isArray(ext.errors) && ext.errors[0]) || ext.message || "排課校驗未通過。";
          return { ok: false, message: msg };
        }
      } catch (_) {
        // Fallback to authoritative rules below
      }
    }

    const startMin = toMinutes(d.start);
    const endMin = toMinutes(d.end);
    if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin - startMin < 90) {
      return { ok: false, message: "攔截：單堂最短時長為 90 分鐘。" };
    }
    if (!Array.isArray(tu.moi) || !tu.moi.includes(d.moi)) {
      return { ok: false, message: "攔截：" + tu.name + " 未獲授權教授 " + d.moi + " 版本。" };
    }
    if (d.mode === "上門私補" && !tu.scrc) {
      return { ok: false, message: "攔截：" + tu.name + " 未完成 SCRC，不可排上門私補。" };
    }
    const clash = DB.lessons.find((l) =>
      l.id !== ignoreLessonId &&
      l.dateISO === d.dateISO &&
      (l.tid === d.tid || l.sid === d.sid) &&
      !(d.end <= l.start || d.start >= l.end)
    );
    if (clash) {
      const who = clash.tid === d.tid ? tu.name : stu.name;
      return { ok: false, message: "攔截撞堂：" + who + " 於 " + clash.dateISO + " " + clash.start + "–" + clash.end + " 已有課堂 " + clash.id + "。" };
    }
    return { ok: true };
  }

  function handleCalendarCreateLesson(draft) {
    const check = validateLessonAuthoritative(draft, null);
    if (!check.ok) {
      showToast(check.message, "error");
      return check;
    }
    const tu = userById(draft.tid);
    const lesson = {
      id: "L-" + String(Date.now()).slice(-4) + String(Math.floor(Math.random() * 90 + 10)),
      sid: draft.sid,
      tid: draft.tid,
      subj: draft.subj,
      moi: draft.moi,
      dateISO: draft.dateISO,
      start: draft.start,
      end: draft.end,
      mode: draft.mode,
      topic: String(draft.topic || "待補充課題").trim() || "待補充課題",
      status: draft.status || "scheduled",
      fee: Number(draft.fee || (tu && tu.defaultFee15h) || 330),
      teacherShare: Number(draft.teacherShare || (tu && tu.share) || 0.70),
      msAttached: Boolean(draft.msAttached),
    };
    DB.lessons.push(lesson);
    saveDB();
    showToast("排課建立成功（" + lesson.id + " · 已通過四重防錯校驗）", "ok");
    return { ok: true, lesson: clone(lesson) };
  }

  function handleCalendarUpdateLesson(id, patch) {
    const idx = DB.lessons.findIndex((l) => l.id === id);
    if (idx === -1) {
      return { ok: false, message: "找不到課堂 " + id };
    }
    const merged = Object.assign({}, DB.lessons[idx], patch || {}, { id: DB.lessons[idx].id });
    const check = validateLessonAuthoritative(merged, id);
    if (!check.ok) {
      showToast(check.message, "error");
      return check;
    }
    DB.lessons[idx] = merged;
    saveDB();
    showToast("已更新課堂 " + id, "ok");
    return { ok: true, lesson: clone(merged) };
  }

  function handleCalendarDeleteLesson(id) {
    const idx = DB.lessons.findIndex((l) => l.id === id);
    if (idx === -1) {
      return { ok: false, message: "找不到課堂 " + id };
    }
    DB.lessons.splice(idx, 1);
    saveDB();
    showToast("已刪除課堂 " + id, "ok");
    return { ok: true, deletedId: id };
  }

  function renderScheduleHost() {
    return `<div id="asa-schedule-root"></div>`;
  }

  function mountCalendarIfVisible() {
    if (!currentUser() || S.activeView !== "admin" || S.admTab !== "schedule") return;
    const host = document.getElementById("asa-schedule-root");
    if (!host) return;
    if (window.ASACalendar && typeof window.ASACalendar.mount === "function") {
      try {
        window.ASACalendar.mount(host, {
          getLessons: () => clone(DB.lessons),
          getStudents: () => clone(students(true)),
          getTeachers: () => clone(teachers(true)),
          getUserById: (id) => {
            const u = userById(id);
            return u ? clone(u) : null;
          },
          selectedDate: S.bkDate,
          prefill: S.schedulePrefill ? clone(S.schedulePrefill) : null,
          todayISO: localTodayISO,
          onDateChange: (dateISO) => { if (dateISO) S.bkDate = dateISO; },
          onCreateLesson: handleCalendarCreateLesson,
          onUpdateLesson: handleCalendarUpdateLesson,
          onDeleteLesson: handleCalendarDeleteLesson,
          onOpenReport: (lessonId) => {
            S.highlightLessonId = lessonId;
            S.admTab = "reports";
            render();
          },
          onToast: (msg, type) => showToast(msg, type),
          onClearPrefill: () => { S.schedulePrefill = null; },
        });
      } catch (err) {
        host.innerHTML = `<div class="pf-alert pf-alert-danger"><div class="pf-alert-inner">${svgIcon("warn")}<span>月曆模組載入異常：${escapeHtml(err && err.message ? err.message : String(err))}</span></div></div>`;
      }
    } else {
      host.innerHTML = `<section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>月曆與排課工作台</h2>
            <p class="pf-card-desc">正在等待 <span class="pf-mono">shared/js/platform-calendar.js</span>（ASACalendar）模組掛載。以下先顯示唯讀課表摘要。</p>
          </div>
          <span class="pf-badge pf-badge-warn">待載入月曆元件</span>
        </div>
        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead><tr><th>日期時間</th><th>學生</th><th>導師</th><th>科目 / MOI</th><th>形式</th><th>課題</th><th>狀態</th></tr></thead>
            <tbody>
              ${[...DB.lessons].sort((a, b) => b.dateISO.localeCompare(a.dateISO)).map((l) => `<tr>
                <td class="pf-mono">${escapeHtml(l.dateISO)} ${escapeHtml(l.start)}–${escapeHtml(l.end)}</td>
                <td>${escapeHtml(userById(l.sid)?.name || l.sid)}</td>
                <td>${escapeHtml(userById(l.tid)?.name || l.tid)}</td>
                <td><span class="pf-badge ${subjectBadge(l.subj)}">${escapeHtml(l.subj)} · ${escapeHtml(l.moi)}</span></td>
                <td>${escapeHtml(l.mode)}</td>
                <td>${escapeHtml(l.topic)}</td>
                <td>${lessonStatusBadge(l.status, l.overdue)}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>`;
    }
  }

  /* ------------------------------------------------------------------
   * 18. 報告監察 / 出題進度 / 五堂週期 / 70-30 財務 / 導師 / 學生 + Wave 4 插槽
   * ------------------------------------------------------------------ */
  function hasSlot(slotName) {
    return slotRegistry.has(slotName);
  }

  function runCleanups() {
    cleanupRegistry.forEach((fn) => {
      try { fn(); } catch (_) {}
    });
  }

  function renderW4Slot(slotName, title, desc) {
    return `<div class="pf-w4-slot" data-w4-slot="${escapeHtml(slotName)}">
      <div class="pf-w4-placeholder">
        <span>${svgIcon("layers")} <strong>${escapeHtml(title)}</strong> — ${escapeHtml(desc)}</span>
        <span class="pf-badge pf-badge-neutral">Wave 4 擴展插槽</span>
      </div>
    </div>`;
  }

  function getScrollHintText() {
    const lang = String(document.documentElement.lang || "zh-Hant").toLowerCase();
    if (lang.startsWith("en")) return "Swipe horizontally to view more columns";
    if (lang.includes("hans")) return "左右滑动查看更多栏位";
    return "左右滑動查看更多欄位";
  }

  function updateOneScrollTable(wrap) {
    if (!wrap || !wrap.isConnected) return;
    const canScrollX = wrap.scrollWidth > wrap.clientWidth + 2;
    let fade = "none";
    if (canScrollX) {
      const atStart = wrap.scrollLeft <= 2;
      const atEnd = wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 2;
      if (atStart && !atEnd) fade = "right";
      else if (!atStart && atEnd) fade = "left";
      else if (!atStart && !atEnd) fade = "both";
    }
    if (wrap.getAttribute("data-scroll-fade") !== fade) {
      wrap.setAttribute("data-scroll-fade", fade);
    }
    const nextScrollX = canScrollX ? "true" : "false";
    if (wrap.getAttribute("data-scroll-x") !== nextScrollX) {
      wrap.setAttribute("data-scroll-x", nextScrollX);
    }
    const prev = wrap.previousElementSibling;
    const hasHint = prev && prev.classList && prev.classList.contains("asa-scroll-hint");
    if (canScrollX) {
      const txt = getScrollHintText();
      if (!hasHint && wrap.parentNode) {
        const hint = document.createElement("div");
        hint.className = "asa-scroll-hint";
        hint.setAttribute("aria-hidden", "true");
        hint.textContent = txt;
        wrap.parentNode.insertBefore(hint, wrap);
      } else if (hasHint && prev.textContent !== txt) {
        prev.textContent = txt;
      }
    } else if (hasHint) {
      prev.remove();
    }
    if (!wrap.dataset.scrollFadeBound) {
      wrap.dataset.scrollFadeBound = "1";
      wrap.addEventListener("scroll", () => updateOneScrollTable(wrap), { passive: true });
    }
  }

  let tableSyncRaf = 0;
  function syncScrollableTables(scope) {
    const root = scope && scope.querySelectorAll ? scope : document;
    const wraps = root.querySelectorAll(".pf-table-wrap, .pt-table-wrap, .po-table-wrap, .table-wrap, .asa-cal-table-wrap");
    wraps.forEach(updateOneScrollTable);
  }

  function scheduleTableSync() {
    if (tableSyncRaf) return;
    tableSyncRaf = requestAnimationFrame(() => {
      tableSyncRaf = 0;
      syncScrollableTables(document);
    });
  }

  function hydrateW4Slots() {
    slotRegistry.forEach((fn, slotName) => {
      const el = document.querySelector(`[data-w4-slot="${slotName}"]`);
      if (el && typeof fn === "function") {
        try {
          fn(el, window.ASAPlatform);
        } catch (_) {
          // Keep slot isolated if an extension throws
        }
      }
    });
    scheduleTableSync();
  }

  function renderReports() {
    if (hasSlot("reports-monitor")) {
      return `<div class="pf-w4-slot-host" data-w4-slot="reports-monitor"></div>`;
    }
    const sorted = [...DB.lessons]
      .filter((l) => l.status !== "scheduled")
      .sort((a, b) => (b.overdue ? 1 : 0) - (a.overdue ? 1 : 0) || b.dateISO.localeCompare(a.dateISO));

    return `<section class="pf-card">
      <div class="pf-card-head">
        <div>
          <h2>課後 ${DUE_HOURS} 小時報告與必交詳解監察</h2>
          <p class="pf-card-desc">${S.activeView === "ta" ? "TA / 出題老師唯讀檢視；無權修改或查閱課酬金額。" : "逾期未提交報告與參考詳解（MS）的課堂將暫緩入帳結算。"} <span class="pf-badge pf-badge-gold">示範數據</span></p>
        </div>
      </div>
      <div class="pf-table-wrap">
        <table class="pf-table">
          <thead><tr><th>日期</th><th>學生</th><th>導師</th><th>科目 / 版本</th><th>課題</th><th>狀態</th><th>詳解 (MS)</th></tr></thead>
          <tbody>
            ${sorted.map((l) => {
              const hl = S.highlightLessonId === l.id ? ' style="background:var(--asa-gold-soft)"' : "";
              return `<tr${hl}>
                <td class="pf-mono">${escapeHtml(l.dateISO)} ${escapeHtml(l.start)}</td>
                <td>${escapeHtml(userById(l.sid)?.name || l.sid)}</td>
                <td>${escapeHtml(userById(l.tid)?.name || l.tid)}</td>
                <td><span class="pf-badge ${subjectBadge(l.subj)}">${escapeHtml(l.subj)} · ${escapeHtml(l.moi)}</span></td>
                <td>${escapeHtml(l.topic)}</td>
                <td>${lessonStatusBadge(l.status, l.overdue)}</td>
                <td>${l.msAttached ? `<span class="pf-badge pf-badge-ok">${svgIcon("check")}已附詳解</span>` : `<span class="pf-badge pf-badge-danger">${svgIcon("warn")}未附詳解</span>`}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
      ${renderW4Slot("reports-monitor", "報告審閱與 SLA 細化模組", "預留雙語詳情預覽、12h 倒數計時器與催交記錄介面。")}
    </section>`;
  }

  function renderPapers(canWrite) {
    if (hasSlot("papers-builder")) {
      return `<div class="pf-w4-slot-host" data-w4-slot="papers-builder" data-can-write="${canWrite ? "true" : "false"}"></div>`;
    }
    return `<section class="pf-card">
      <div class="pf-card-head">
        <div>
          <h2>出題進度與每日出題包</h2>
          <p class="pf-card-desc">${canWrite ? "TA / 出題老師權限：可標記已產出並導出 Prompt 包（上限 ≤10 題 / 區分 CMI & EMI）。" : "管理員僅供檢視進度；如需標記或導出，請切換至「李文軒（TA）」帳號。"} <span class="pf-badge pf-badge-gold">示範數據</span></p>
        </div>
        <div class="pf-head-actions">
          ${canWrite ? `<button type="button" class="pf-btn pf-btn-accent pf-btn-compact" data-action="open-bundle-modal">${svgIcon("copy")}預覽 / 導出每日出題包</button>` : ""}
        </div>
      </div>
      <div class="pf-table-wrap">
        <table class="pf-table">
          <thead><tr><th>報告編號</th><th>學生 / 科目</th><th>語言版本</th><th>弱點摘要</th><th>建議題數</th><th>狀態</th><th>操作</th></tr></thead>
          <tbody>
            ${DB.reports.map((r) => {
              const l = DB.lessons.find((x) => x.id === r.lid);
              const st = userById(r.sid);
              return `<tr>
                <td><span class="pf-code-chip">${escapeHtml(r.id)}</span></td>
                <td>${escapeHtml(st?.name || r.sid)} · ${escapeHtml(l?.subj || "")}</td>
                <td><span class="pf-badge pf-badge-gold">${escapeHtml(l?.moi || "CMI")}</span></td>
                <td>${(r.topics || []).map((tp) => `${escapeHtml(tp.zh)} (${escapeHtml(tp.score)}/5)`).join("、")}</td>
                <td class="pf-mono">${Math.min(10, Number(r.practiceQs || 0))} 題</td>
                <td>${r.paperSentAt ? `<span class="pf-badge pf-badge-ok">${svgIcon("check")}已產出</span>` : `<span class="pf-badge pf-badge-warn">${svgIcon("clock")}待出題</span>`}</td>
                <td>${canWrite ? `<button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="toggle-paper-sent" data-rid="${escapeHtml(r.id)}">${r.paperSentAt ? "撤回" : "標記已產出"}</button>` : '<span class="pf-muted">只讀</span>'}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
      ${renderW4Slot("papers-builder", "組卷籃連動與精練卷編排模組", "預留 ≤10 題精練卷自動化排版與印刷輸出介面。")}
    </section>`;
  }

  function buildBundleText() {
    const pending = DB.reports.filter((r) => !r.paperSentAt);
    if (!pending.length) return "目前無待出題報告。";
    return pending.map((r) => {
      const l = DB.lessons.find((x) => x.id === r.lid);
      const st = userById(r.sid);
      return `【${r.id}】學生：${st?.name || r.sid}（${st?.grade || "—"}） | 科目：${l?.subj || "—"} | 課程版本：${l?.moi || "CMI"}（嚴格遵循 HKEAA 術語）\n弱點課題：${(r.topics || []).map((t) => `${t.zh} / ${t.en} (${t.score}/5)`).join("；")}\n題數要求：嚴格 ≤${Math.min(10, Number(r.practiceQs || 8))} 題（一半鞏固、一半專攻弱點，並必附完整詳解 MS）。\n評語：${r.summary || ""}`;
    }).join("\n\n────────────────\n\n");
  }

  function openBundleModal() {
    const text = buildBundleText();
    openModal({
      title: "每日出題包（≤10 題 · 含 CMI / EMI 標籤）",
      subtitle: "可一鍵複製並用於後續出題與覆核流程",
      bodyHtml: `<pre class="pf-bundle-pre">${escapeHtml(text)}</pre>
      <div class="pf-modal-foot">
        <button type="button" class="pf-btn pf-btn-accent" data-action="copy-bundle">${svgIcon("copy")}複製全部</button>
        <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">關閉</button>
      </div>`,
    });
  }

  function renderCycles() {
    if (hasSlot("cycles-summary")) {
      return `<div class="pf-w4-slot-host" data-w4-slot="cycles-summary"></div>`;
    }
    const rows = [];
    students().forEach((st) => {
      (st.subjects || []).forEach((enr) => {
        const done = DB.lessons.filter((l) => l.sid === st.id && l.subj === enr.subj && l.status !== "scheduled").length;
        rows.push({ st, enr, done, mod: done % 5, ready: done > 0 && done % 5 === 0 });
      });
    });
    return `<section class="pf-card">
      <div class="pf-card-head">
        <div>
          <h2>五堂週期總結（按「學生 × 科目」獨立計算）</h2>
          <p class="pf-card-desc">每滿 5 堂自動觸發階段總結與家長匯報節點。 <span class="pf-badge pf-badge-gold">示範數據</span></p>
        </div>
      </div>
      <div class="pf-table-wrap">
        <table class="pf-table">
          <thead><tr><th>學號</th><th>學生</th><th>科目</th><th>課程語言</th><th>已完堂數</th><th>當前週期進度</th></tr></thead>
          <tbody>
            ${rows.map((r) => `<tr>
              <td><span class="pf-code-chip">${escapeHtml(r.st.code)}</span></td>
              <td><strong>${escapeHtml(r.st.name)}</strong></td>
              <td><span class="pf-badge ${subjectBadge(r.enr.subj)}">${escapeHtml(r.enr.subj)}</span></td>
              <td><span class="pf-badge pf-badge-gold">${escapeHtml(r.enr.moi)}</span></td>
              <td class="pf-mono">${r.done} 堂</td>
              <td>${r.ready ? `<span class="pf-badge pf-badge-ok">${svgIcon("check")}已滿 5 堂 · 須出總結</span>` : `<span class="pf-mono">${r.mod} / 5 堂</span>`}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
      ${renderW4Slot("cycles-summary", "五堂階段總結生成模組", "預留趨勢分析與中英雙語週期匯報卡介面。")}
    </section>`;
  }

  function renderFinance() {
    if (S.activeView === "ta") {
      return `<div class="pf-alert pf-alert-danger"><div class="pf-alert-inner">${svgIcon("lock")}<span>無權訪問：TA / 出題老師帳號嚴格隔離財務數據。</span></div></div>`;
    }
    if (hasSlot("finance-settlement")) {
      return `<div class="pf-w4-slot-host" data-w4-slot="finance-settlement"></div>`;
    }
    const eligible = DB.lessons.filter((l) => l.status === "reported" || l.status === "settled");
    const totalFee = eligible.reduce((s, l) => s + Number(l.fee || 0), 0);
    const totalTutor = Math.round(eligible.reduce((s, l) => s + Number(l.fee || 0) * Number(l.teacherShare || 0.7), 0));
    const totalPlatform = totalFee - totalTutor;
    const pendingCount = DB.lessons.filter((l) => l.status === "completed").length;

    const byTutor = teachers().map((tu) => {
      const ls = eligible.filter((l) => l.tid === tu.id);
      const amt = Math.round(ls.reduce((s, l) => s + Number(l.fee || 0) * Number(l.teacherShare || 0.7), 0));
      return { tu, count: ls.length, amt };
    });

    return `
      <div class="pf-stats-grid">
        <div class="pf-stat-card"><div class="pf-stat-label">已入帳總學費</div><div class="pf-stat-val">HK$${totalFee.toLocaleString()}</div><div class="pf-stat-hint">示範數據 · 須附報告與 MS</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">導師應付（70%）</div><div class="pf-stat-val">HK$${totalTutor.toLocaleString()}</div><div class="pf-stat-hint">依實收分成比例計</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">平台留存（30%）</div><div class="pf-stat-val">HK$${totalPlatform.toLocaleString()}</div><div class="pf-stat-hint">營運與教研支出</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">暫緩入帳堂數</div><div class="pf-stat-val${pendingCount ? " is-warn" : ""}">${pendingCount}</div><div class="pf-stat-hint">待交報告後方解鎖</div></div>
      </div>

      <section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>導師月結與 IR56M 年度門檻預警（HK$${IR56M_LIMIT.toLocaleString()}）</h2>
            <p class="pf-card-desc">自動彙總每位在職導師已達標課酬，提示 IR56M 申報門檻。 <span class="pf-badge pf-badge-gold">示範數據</span></p>
          </div>
        </div>
        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead><tr><th>導師編號</th><th>姓名</th><th>已達標堂數</th><th>應付 70%</th><th>IR56M 申報提示</th></tr></thead>
            <tbody>
              ${byTutor.map((r) => `<tr>
                <td><span class="pf-code-chip">${escapeHtml(r.tu.tutorCode || r.tu.code)}</span></td>
                <td><strong>${escapeHtml(r.tu.name)}</strong></td>
                <td class="pf-mono">${r.count} 堂</td>
                <td class="pf-mono"><strong>HK$${r.amt.toLocaleString()}</strong></td>
                <td>${r.amt >= IR56M_LIMIT ? `<span class="pf-badge pf-badge-danger">${svgIcon("warn")}須申報 IR56M</span>` : `<span class="pf-badge pf-badge-ok">${svgIcon("check")}未達 HK$${IR56M_LIMIT.toLocaleString()}</span>`}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>逐堂結算明細</h2>
            <p class="pf-card-desc">強制校驗：提交弱點報告與詳解（MS）後方可解鎖入帳。</p>
          </div>
        </div>
        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead><tr><th>堂次</th><th>日期</th><th>學生</th><th>導師</th><th>實收</th><th>導師 70%</th><th>平台 30%</th><th>狀態</th></tr></thead>
            <tbody>
              ${DB.lessons.map((l) => {
                const fee = Number(l.fee || 0);
                const tAmt = Math.round(fee * Number(l.teacherShare || 0.7));
                return `<tr>
                  <td><span class="pf-code-chip">${escapeHtml(l.id)}</span></td>
                  <td class="pf-mono">${escapeHtml(l.dateISO)}</td>
                  <td>${escapeHtml(userById(l.sid)?.name || l.sid)}</td>
                  <td>${escapeHtml(userById(l.tid)?.name || l.tid)}</td>
                  <td class="pf-mono">HK$${fee}</td>
                  <td class="pf-mono">HK$${tAmt}</td>
                  <td class="pf-mono">HK$${fee - tAmt}</td>
                  <td>${lessonStatusBadge(l.status, l.overdue)}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
        ${renderW4Slot("finance-settlement", "對帳匯出與結算審批模組", "預留 CSV / IR56M 報表匯出與批量標記已結算介面。")}
      </section>`;
  }

  /* ------------------------------------------------------------------
   * 19. 導師視圖 & 學生視圖（完整保留 v0 核心能力）
   * ------------------------------------------------------------------ */
  function renderTeacher() {
    const u = currentUser();
    const myLessons = DB.lessons.filter((l) => l.tid === u.id);
    const overdue = myLessons.filter((l) => l.overdue && l.status === "completed");
    const earned = Math.round(
      myLessons
        .filter((l) => l.status === "reported" || l.status === "settled")
        .reduce((s, l) => s + Number(l.fee || 0) * Number(l.teacherShare || 0.7), 0)
    );

    return `<main id="pf-main" class="pf-wrap pf-main">
      ${overdue.length ? `<div class="pf-alert">
        <div class="pf-alert-inner">${svgIcon("warn")}<span><strong>逾期提醒：</strong>你有 ${overdue.length} 堂課已超過 ${DUE_HOURS} 小時未提交弱點報告與詳解，暫緩計入本週期結算。</span></div>
        <button type="button" class="pf-btn pf-btn-accent pf-btn-compact" data-action="open-report-form" data-lid="${escapeHtml(overdue[0].id)}">立即補交</button>
      </div>` : ""}

      <div class="pf-stats-grid">
        <div class="pf-stat-card"><div class="pf-stat-label">官方導師認證號</div><div class="pf-stat-val is-sm pf-mono">${escapeHtml(u.tutorCode || u.code)}</div><div class="pf-stat-hint">永久保留編號</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">名下課堂總數</div><div class="pf-stat-val">${myLessons.length}</div><div class="pf-stat-hint">示範數據</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">已入帳應得（70%）</div><div class="pf-stat-val">HK$${earned.toLocaleString()}</div><div class="pf-stat-hint">提交報告 + MS 解鎖</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">SCRC 上門權限</div><div class="pf-stat-val is-sm ${u.scrc ? "is-ok" : "is-warn"}">${u.scrc ? "已核驗" : "僅限線上"}</div><div class="pf-stat-hint">${escapeHtml((u.moi || []).join(" / "))}</div></div>
      </div>

      <section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>我的課堂與 ${DUE_HOURS} 小時報告 / 詳解交付</h2>
            <p class="pf-card-desc">完成課堂後必須同時附上參考詳解（MS）方可解鎖 70% 分成入帳。</p>
          </div>
        </div>
        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead><tr><th>日期時間</th><th>學生</th><th>科目 / 版本</th><th>課題</th><th>狀態</th><th>個人分成 (70%)</th><th>操作</th></tr></thead>
            <tbody>
              ${myLessons.length ? myLessons.map((l) => `<tr>
                <td class="pf-mono">${escapeHtml(l.dateISO)} ${escapeHtml(l.start)}</td>
                <td>${escapeHtml(userById(l.sid)?.name || l.sid)}</td>
                <td><span class="pf-badge ${subjectBadge(l.subj)}">${escapeHtml(l.subj)} · ${escapeHtml(l.moi)}</span></td>
                <td>${escapeHtml(l.topic)}</td>
                <td>${lessonStatusBadge(l.status, l.overdue)}</td>
                <td class="pf-mono">HK$${Math.round(Number(l.fee || 0) * Number(l.teacherShare || 0.7))}</td>
                <td><div class="pf-row-actions">
                  <button type="button" class="pf-btn pf-btn-outline pf-btn-compact" data-action="open-student-profile" data-sid="${escapeHtml(l.sid)}">學生檔案</button>
                  ${(l.status === "completed" || l.status === "scheduled")
                    ? `<button type="button" class="pf-btn pf-btn-brand pf-btn-compact" data-action="open-report-form" data-lid="${escapeHtml(l.id)}">提交報告+詳解</button>`
                    : `<span class="pf-badge pf-badge-ok">${svgIcon("check")}已提交</span>`}
                </div></td>
              </tr>`).join("") : `<tr><td colspan="7" style="text-align:center;color:var(--asa-ink-3);padding:24px">目前名下暫無課堂。</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
      <div class="pf-w4-slot-host" data-w4-slot="teacher-ai-entry"></div>
    </main>`;
  }

  function openReportForm(lid) {
    const l = DB.lessons.find((x) => x.id === lid);
    if (!l) return;
    openModal({
      narrow: true,
      title: "提交弱點報告與必交詳解（" + l.id + "）",
      subtitle: (userById(l.sid)?.name || l.sid) + " · " + l.subj + " · " + l.moi,
      bodyHtml: `<form id="pf-report-form" data-lid="${escapeHtml(lid)}" novalidate>
        <div class="pf-field">
          <label for="rf-sum">整體評語</label>
          <textarea id="rf-sum" class="pf-textarea" rows="3" required>本堂重點已掌握，需留意關鍵步驟給分與正負號檢查。</textarea>
        </div>
        <div class="pf-form-grid-2">
          <div class="pf-field"><label for="rf-score">核心課題掌握度（1–5）</label><input id="rf-score" class="pf-input pf-mono" type="number" min="1" max="5" value="3" required></div>
          <div class="pf-field"><label for="rf-qs">建議課後練習題數（≤10）</label><input id="rf-qs" class="pf-input pf-mono" type="number" min="1" max="10" value="8" required></div>
        </div>
        <label class="pf-check-tile" style="width:100%;margin-bottom:10px">
          <input id="rf-ms" type="checkbox" checked>
          <span>我已核對並附上本堂參考答案與詳解（MS）</span>
        </label>
        <div class="pf-modal-foot">
          <button type="button" class="pf-btn pf-btn-outline" data-action="close-modal">取消</button>
          <button type="submit" class="pf-btn pf-btn-brand">提交並解鎖 70% 入帳</button>
        </div>
      </form>`,
    });
  }

  function handleReportSubmit(form) {
    const lid = form.getAttribute("data-lid");
    const l = DB.lessons.find((x) => x.id === lid);
    if (!l) return;
    if (!form.querySelector("#rf-ms")?.checked) {
      showToast("硬規：必須勾選已核對並附上詳解（MS）", "error");
      return;
    }
    l.status = "reported";
    l.overdue = false;
    l.msAttached = true;
    DB.reports.unshift({
      id: "R-" + String(Date.now()).slice(-4),
      lid,
      sid: l.sid,
      tid: l.tid,
      submittedAt: localTodayISO(0) + " " + localNowHM(),
      summary: (form.querySelector("#rf-sum")?.value || "").trim(),
      topics: [{ zh: l.topic, en: l.topic, score: Math.min(5, Math.max(1, Number(form.querySelector("#rf-score")?.value || 3))) }],
      practiceQs: Math.min(10, Math.max(1, Number(form.querySelector("#rf-qs")?.value || 8))),
      msIncluded: true,
      paperSentAt: "",
    });
    saveDB();
    closeModal(true);
    showToast("報告與詳解已提交，該堂課酬已自動解鎖入帳（70%）", "ok");
    render();
  }

  function renderStudent() {
    const u = currentUser();
    const myLessons = DB.lessons.filter((l) => l.sid === u.id);
    const myReports = DB.reports.filter((r) => r.sid === u.id);

    const embeddedGrowth = hasSlot("student-growth");
    return `<main id="pf-main" class="pf-wrap pf-main">
      ${embeddedGrowth
        ? `<div class="pf-w4-slot-host" data-w4-slot="student-growth" data-sid="${escapeHtml(u.id)}"></div>`
        : `<div class="pf-stats-grid">
        <div class="pf-stat-card"><div class="pf-stat-label">我的 ASA 學號</div><div class="pf-stat-val is-sm pf-mono">${escapeHtml(u.code)}</div><div class="pf-stat-hint">永久保留編號</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">當前學級</div><div class="pf-stat-val">${escapeHtml(u.grade || "—")}</div><div class="pf-stat-hint">口語：${escapeHtml(u.spoken || "粵語")}</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">修讀科目與版本</div><div class="pf-stat-val is-sm">${(u.subjects || []).map((s) => `${escapeHtml(s.subj)}(${escapeHtml(s.moi)})`).join(" ")}</div><div class="pf-stat-hint">各科獨立 CMI / EMI</div></div>
        <div class="pf-stat-card"><div class="pf-stat-label">已收到弱點報告</div><div class="pf-stat-val">${myReports.length}</div><div class="pf-stat-hint">中英雙語對照</div></div>
      </div>

      <section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>我的課堂紀錄</h2>
            <p class="pf-card-desc">查閱個人上課日期、導師、科目版本與當前進度。 <span class="pf-badge pf-badge-gold">示範數據</span></p>
          </div>
        </div>
        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead><tr><th>日期時間</th><th>導師</th><th>科目 / 版本</th><th>形式</th><th>課題</th><th>狀態</th></tr></thead>
            <tbody>
              ${myLessons.length ? myLessons.map((l) => `<tr>
                <td class="pf-mono">${escapeHtml(l.dateISO)} ${escapeHtml(l.start)}–${escapeHtml(l.end)}</td>
                <td>${escapeHtml(userById(l.tid)?.name || l.tid)}</td>
                <td><span class="pf-badge ${subjectBadge(l.subj)}">${escapeHtml(l.subj)} · ${escapeHtml(l.moi)}</span></td>
                <td>${escapeHtml(l.mode)}</td>
                <td>${escapeHtml(l.topic)}</td>
                <td>${lessonStatusBadge(l.status, l.overdue)}</td>
              </tr>`).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--asa-ink-3);padding:24px">暫無課堂紀錄。</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>

      <section class="pf-card">
        <div class="pf-card-head">
          <div>
            <h2>課後弱點報告（中英雙語對照）</h2>
            <p class="pf-card-desc">方便學生與家長清楚核對每堂弱點與建議練習量（上限 ≤10 題）。</p>
          </div>
        </div>
        ${myReports.length ? myReports.map((r) => `<article class="pf-report-item">
          <div class="pf-report-head">
            <strong class="pf-mono">${escapeHtml(r.id)} · ${escapeHtml(r.submittedAt)}</strong>
            <span class="pf-badge pf-badge-ok">${svgIcon("check")}已附詳解 MS · 練習 ${Math.min(10, Number(r.practiceQs || 0))} 題</span>
          </div>
          <p style="font-size:var(--asa-text-sm);margin:8px 0 10px;color:var(--asa-ink)">${escapeHtml(r.summary)}</p>
          <div class="pf-badge-stack">
            ${(r.topics || []).map((tp) => `<span class="pf-badge pf-badge-gold">${escapeHtml(tp.en)}（${escapeHtml(tp.zh)}）· ${escapeHtml(tp.score)}/5</span>`).join("")}
          </div>
        </article>`).join("") : `<p class="pf-muted" style="margin:0">暫無弱點報告。</p>`}
        ${renderW4Slot("student-growth", "學習成長與錯題追蹤模組", "預留個人弱點書籤連動與歷次報告對比圖表。")}
      </section>`}
    </main>`;
  }

  /* ------------------------------------------------------------------
   * 20. 主渲染與全域事件委派
   * ------------------------------------------------------------------ */
  function render() {
    runCleanups();
    applyPrefs();
    const root = document.getElementById("app");
    if (!root) return;
    if (!S.userId || !currentUser()) {
      S.userId = null;
      S.activeView = null;
      root.innerHTML = renderTopbar() + renderLogin();
    } else if (S.activeView === "admin" || S.activeView === "ta") {
      root.innerHTML = renderTopbar() + renderAdminOrTA();
    } else if (S.activeView === "teacher") {
      root.innerHTML = renderTopbar() + renderTeacher();
    } else {
      root.innerHTML = renderTopbar() + renderStudent();
    }
    syncThemeControlsDOM();
    mountCalendarIfVisible();
    hydrateW4Slots();
    if (window.ASAMotion && typeof window.ASAMotion.refreshTabs === "function") {
      window.ASAMotion.refreshTabs();
    }
  }

  function handleGlobalClick(e) {
    // 點擊主題彈窗外部關閉
    const themeWrap = e.target.closest(".pf-theme-wrap");
    if (!themeWrap && themePopoverOpen) {
      themePopoverOpen = false;
      const pop = document.getElementById("pf-theme-popover");
      const btn = document.getElementById("pf-theme-btn");
      if (pop) pop.hidden = true;
      if (btn) btn.setAttribute("aria-expanded", "false");
    }

    // 彈窗遮罩點擊關閉
    if (e.target.matches("[data-modal-backdrop]")) {
      closeModal();
      return;
    }

    // 主題與外觀切換
    const themeOpt = e.target.closest("[data-theme-opt]");
    if (themeOpt) {
      const theme = themeOpt.getAttribute("data-theme-opt");
      if (window.ASAStore && typeof window.ASAStore.setPrefs === "function") {
        window.ASAStore.setPrefs({ theme });
      }
      syncThemeControlsDOM();
      return;
    }
    const appOpt = e.target.closest("[data-appearance-opt]");
    if (appOpt) {
      const appearance = appOpt.getAttribute("data-appearance-opt");
      if (window.ASAStore && typeof window.ASAStore.setPrefs === "function") {
        window.ASAStore.setPrefs({ appearance });
      }
      syncThemeControlsDOM();
      return;
    }

    const trigger = e.target.closest("[data-action]");
    if (!trigger) return;
    const action = trigger.getAttribute("data-action");

    if (action === "toggle-theme-popover") {
      themePopoverOpen = !themePopoverOpen;
      const pop = document.getElementById("pf-theme-popover");
      if (pop) pop.hidden = !themePopoverOpen;
      trigger.setAttribute("aria-expanded", themePopoverOpen ? "true" : "false");
      return;
    }
    if (action === "toggle-mode") {
      const prefs = readPrefs();
      const isDark = prefs.appearance === "dark";
      const nextAppearance = isDark ? "light" : "dark";
      if (window.ASAStore && typeof window.ASAStore.setPrefs === "function") {
        window.ASAStore.setPrefs({ appearance: nextAppearance });
      } else {
        const cur = document.documentElement.getAttribute("data-appearance") || "light";
        const next = cur === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-appearance", next);
        if (next === "dark") {
          document.documentElement.setAttribute("data-theme", "midnight-jade");
        }
      }
      syncThemeControlsDOM();
      return;
    }
    if (action === "brand-home") {
      if (currentUser()) navigate(S.activeView === "admin" ? "overview" : (S.activeView === "ta" ? "papers" : S.activeView));
      else render();
      return;
    }
    if (action === "close-modal") {
      closeModal();
      return;
    }
    if (action === "logout") {
      logout();
      return;
    }
    if (action === "switch-dual-view") {
      const v = trigger.getAttribute("data-view");
      if (v) navigate(v);
      return;
    }
    if (action === "open-change-password") {
      openChangePasswordModal();
      return;
    }
    if (action === "select-login-role") {
      const r = trigger.getAttribute("data-role");
      if (ROLE_META[r]) {
        S.loginRole = r;
        S.loginError = "";
        render();
      }
      return;
    }
    if (action === "clear-saved-cred") {
      S.loginUseSavedCred = false;
      S.loginRememberAuth = false;
      const rem = loadRemember();
      saveRemember({ rememberAccount: rem.rememberAccount, rememberAuth: false, accountId: rem.accountId, token: "" });
      render();
      return;
    }
    if (action === "quick-login") {
      const uid = trigger.getAttribute("data-uid");
      if (uid) loginAs(uid);
      return;
    }
    if (action === "reset-demo-modal") {
      openResetDemoModal();
      return;
    }
    if (action === "confirm-reset-demo") {
      DB = makeSeed();
      saveDB();
      closeModal(true);
      showToast("已重置平台示範資料（官網真實線索與書籤完整保留）", "ok");
      render();
      return;
    }
    if (action === "nav-tab") {
      navigate(trigger.getAttribute("data-tab"));
      return;
    }
    if (action === "acc-role-filter") {
      S.accRoleFilter = trigger.getAttribute("data-val") || "all";
      render();
      return;
    }
    if (action === "run-365-audit") {
      runInactivityAudit({ silent: false });
      return;
    }
    if (action === "open-account-modal") {
      openAccountModal(trigger.getAttribute("data-mode") || "create", trigger.getAttribute("data-uid") || "");
      return;
    }
    if (action === "open-reset-pw-modal") {
      openResetPwModal(trigger.getAttribute("data-uid"));
      return;
    }
    if (action === "reset-pw-demo-key") {
      const u = userById(trigger.getAttribute("data-uid"));
      if (u) {
        u.passwordHash = DEFAULT_DEMO_HASH;
        u.passwordChangedAt = localTodayISO(0) + " " + localNowHM();
        saveDB();
        closeModal(true);
        showToast("已將 " + u.name + " 重設為初始示範密鑰（無明文輸出）", "ok");
      }
      return;
    }
    if (action === "open-disable-modal") {
      openDisableModal(trigger.getAttribute("data-uid"));
      return;
    }
    if (action === "restore-account") {
      restoreAccount(trigger.getAttribute("data-uid"));
      return;
    }
    if (action === "crm-status-filter") {
      S.crmStatusFilter = trigger.getAttribute("data-val") || "all";
      render();
      return;
    }
    if (action === "open-new-lead-modal") {
      openNewLeadModal();
      return;
    }
    if (action === "open-convert-lead-modal") {
      openConvertLeadModal(Number(trigger.getAttribute("data-idx")));
      return;
    }
    if (action === "pick-loss-reason") {
      const inp = document.getElementById("loss-reason-input");
      if (inp) inp.value = trigger.getAttribute("data-reason") || "";
      return;
    }
    if (action === "open-bundle-modal") {
      openBundleModal();
      return;
    }
    if (action === "copy-bundle") {
      const text = buildBundleText();
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(text).then(
          () => showToast("已複製全部每日出題包", "ok"),
          () => showToast("無法自動複製，請手動選取文字", "error")
        );
      } else {
        showToast("瀏覽器不支援一鍵複製，請手動選取文字");
      }
      return;
    }
    if (action === "toggle-paper-sent") {
      const rid = trigger.getAttribute("data-rid");
      const r = DB.reports.find((x) => x.id === rid);
      if (r) {
        r.paperSentAt = r.paperSentAt ? "" : localTodayISO(0) + " " + localNowHM();
        saveDB();
        showToast(r.paperSentAt ? "已標記出題完成" : "已撤回出題狀態", "ok");
        render();
      }
      return;
    }
    if (action === "open-student-profile") {
      const sid = trigger.getAttribute("data-sid");
      if (sid && window.ASATeaching && typeof window.ASATeaching.openStudentProfile === "function") {
        window.ASATeaching.openStudentProfile(sid);
      } else {
        showToast("學生檔案模組載入中", "warn");
      }
      return;
    }
    if (action === "open-report-form") {
      const lid = trigger.getAttribute("data-lid");
      if (window.ASATeaching && typeof window.ASATeaching.openReportForm === "function") {
        window.ASATeaching.openReportForm(lid);
      } else {
        openReportForm(lid);
      }
    }
  }

  function handleGlobalChange(e) {
    const t = e.target;
    if (t.id === "pf-quick-account") {
      if (t.value) loginAs(t.value);
      return;
    }
    if (t.id === "li-rem-pw") {
      const remAcc = document.getElementById("li-rem-acc");
      const tip = document.getElementById("pf-pub-computer-tip");
      if (t.checked && remAcc) remAcc.checked = true;
      if (tip) tip.hidden = !t.checked;
      S.loginRememberAuth = t.checked;
      if (t.checked) S.loginRememberAccount = true;
      return;
    }
    if (t.id === "li-rem-acc") {
      S.loginRememberAccount = t.checked;
      if (!t.checked) {
        const remPw = document.getElementById("li-rem-pw");
        const tip = document.getElementById("pf-pub-computer-tip");
        if (remPw) remPw.checked = false;
        if (tip) tip.hidden = true;
        S.loginRememberAuth = false;
      }
      return;
    }
    if (t.id === "pf-ov-tutor") {
      S.ovTutorFilter = t.value;
      render();
      return;
    }
    if (t.id === "pf-acc-status") {
      S.accStatusFilter = t.value;
      render();
      return;
    }
    if (t.hasAttribute("data-lead-status-idx")) {
      const idx = Number(t.getAttribute("data-lead-status-idx"));
      const prev = t.getAttribute("data-prev-status") || "新諮詢";
      const val = t.value;
      if (val === "未轉化") {
        openLossReasonModal(idx, prev);
        return;
      }
      const leads = readLeads();
      if (!leads[idx]) return;
      leads[idx].status = val;
      if (val !== "未轉化") {
        delete leads[idx].lossReason;
      }
      writeLeads(leads);
      t.setAttribute("data-prev-status", val);
      showToast("線索 " + (leads[idx].id || "") + " 已更新為「" + val + "」", "ok");
      if (S.admTab === "crm") render();
    }
  }

  function handleGlobalInput(e) {
    const t = e.target;
    if (t.id === "li-id") {
      S.loginInputId = t.value;
      if (S.loginUseSavedCred) {
        const rem = loadRemember();
        const cur = findUserByLogin(t.value);
        const remU = findUserByLogin(rem.accountId);
        if (!cur || !remU || cur.id !== remU.id) {
          S.loginUseSavedCred = false;
          const banner = document.querySelector(".pf-saved-cred-banner");
          if (banner) banner.hidden = true;
          const pwEl = document.getElementById("li-pw");
          if (pwEl) {
            pwEl.required = true;
            pwEl.placeholder = "請輸入登入密碼";
          }
        }
      }
      return;
    }
    if (e.isComposing) return;
    if (t.id === "pf-ov-search") {
      S.ovSearch = t.value;
      const pos = t.selectionStart;
      render();
      const next = document.getElementById("pf-ov-search");
      if (next) {
        next.focus();
        try { next.setSelectionRange(pos, pos); } catch (_) {}
      }
      return;
    }
    if (t.id === "pf-acc-search") {
      S.accSearch = t.value;
      const pos = t.selectionStart;
      render();
      const next = document.getElementById("pf-acc-search");
      if (next) {
        next.focus();
        try { next.setSelectionRange(pos, pos); } catch (_) {}
      }
    }
  }

  function handleGlobalSubmit(e) {
    const form = e.target;
    if (!form || !form.id) return;
    if (form.id === "pf-login-form") {
      e.preventDefault();
      handleLoginSubmit(form);
    } else if (form.id === "pf-change-pw-form") {
      e.preventDefault();
      handleChangePasswordSubmit(form);
    } else if (form.id === "pf-account-form") {
      e.preventDefault();
      handleAccountSubmit(form);
    } else if (form.id === "pf-reset-pw-form") {
      e.preventDefault();
      handleAdminResetPw(form);
    } else if (form.id === "pf-disable-form") {
      e.preventDefault();
      const uid = form.getAttribute("data-uid");
      const u = userById(uid);
      if (u && u.id !== S.userId) {
        u.status = "disabled";
        u.disabledReason = (form.querySelector("#dis-reason")?.value || "").trim() || "管理員手動停用";
        u.disabledAt = localTodayISO(0);
        saveDB();
        closeModal(true);
        showToast("已停用帳號 " + u.code + "（編號永久保留）", "ok");
        render();
      }
    } else if (form.id === "pf-new-lead-form") {
      e.preventDefault();
      handleNewLeadSubmit(form);
    } else if (form.id === "pf-loss-form") {
      e.preventDefault();
      const idx = Number(form.getAttribute("data-idx"));
      const reason = (form.querySelector("#loss-reason-input")?.value || "").trim();
      if (!reason) {
        showToast("請填寫未轉化原因", "error");
        return;
      }
      const leads = readLeads();
      if (leads[idx]) {
        leads[idx].status = "未轉化";
        leads[idx].lossReason = reason;
        leads[idx].lostAt = localTodayISO(0) + " " + localNowHM();
        writeLeads(leads);
      }
      closeModal(true);
      showToast("已記錄未轉化原因：" + reason, "ok");
      render();
    } else if (form.id === "pf-convert-form") {
      e.preventDefault();
      handleConvertSubmit(form);
    } else if (form.id === "pf-report-form") {
      e.preventDefault();
      handleReportSubmit(form);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      if (hasOpenModal()) {
        closeModal();
        return;
      }
      if (themePopoverOpen) {
        themePopoverOpen = false;
        const pop = document.getElementById("pf-theme-popover");
        const btn = document.getElementById("pf-theme-btn");
        if (pop) pop.hidden = true;
        if (btn) btn.setAttribute("aria-expanded", "false");
      }
    }
  }

  function handleScroll() {
    const bar = document.getElementById("pf-topbar");
    if (bar) bar.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  function bindStoreSync() {
    if (!window.ASAStore || typeof window.ASAStore.subscribe !== "function") return;
    window.ASAStore.subscribe("prefs", () => {
      syncThemeControlsDOM();
    });
    const onDataChange = () => {
      if (!currentUser() || S.activeView !== "admin") return;
      if (S.admTab !== "overview" && S.admTab !== "crm") return;
      if (hasOpenModal()) {
        S.dirtySync = true;
        return;
      }
      render();
    };
    window.ASAStore.subscribe("leads", onDataChange);
    window.ASAStore.subscribe("weakness", onDataChange);
    window.ASAStore.subscribe("basket", onDataChange);
  }

  /* ------------------------------------------------------------------
   * 21. 導出 window.ASAPlatform 供 Wave 4 擴展掛載
   * ------------------------------------------------------------------ */
  window.ASAPlatform = {
    DB_KEY,
    AUTH_SALT,
    DEFAULT_DEMO_HASH,
    DUE_HOURS,
    IR56M_LIMIT,
    sha256Hex,
    localTodayISO,
    localNowHM,
    daysSince,
    escapeHtml,
    svgIcon,
    lessonStatusBadge,
    accountStatusBadge,
    subjectBadge,
    roleBadge,
    getHighlightLessonId: () => S.highlightLessonId,
    clearHighlightLessonId: () => { S.highlightLessonId = null; },
    getSharedLeads: readLeads,
    getDB: () => DB,
    saveDB,
    getCurrentUser: () => currentUser(),
    getActiveView: () => S.activeView,
    getActiveTab: () => S.admTab,
    userById,
    students,
    teachers,
    navigate,
    openModal,
    closeModal,
    showToast,
    render,
    hasSlot,
    openReportForm,
    registerCleanup(key, fn) {
      if (key && typeof fn === "function") cleanupRegistry.set(key, fn);
    },
    refreshSlotHooks: hydrateW4Slots,
    registerSlot(slotName, fn) {
      if (slotName && typeof fn === "function") {
        slotRegistry.set(slotName, fn);
        if (coreInitialized && currentUser()) {
          if (!slotRenderQueued) {
            slotRenderQueued = true;
            setTimeout(() => {
              slotRenderQueued = false;
              render();
            }, 0);
          }
        } else {
          hydrateW4Slots();
        }
      }
    },
  };

  /* ------------------------------------------------------------------
   * 22. 啟動初始化
   * ------------------------------------------------------------------ */
  const HOVER_CARD_SELECTOR = ".pf-stat-card, .pf-demo-acc, .pf-login-card, .pf-demo-panel";
  const MAX_APP_TILT_DEG = 3.5;

  function finePointerHoverEnabled() {
    if (!window.matchMedia) return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function applyAppHoverVars(card, mxPct, myPct) {
    const rx = (0.5 - myPct / 100) * 2 * MAX_APP_TILT_DEG;
    const ry = (mxPct / 100 - 0.5) * 2 * MAX_APP_TILT_DEG;
    card.style.setProperty("--mx", mxPct.toFixed(1) + "%");
    card.style.setProperty("--my", myPct.toFixed(1) + "%");
    card.style.setProperty("--rx", rx.toFixed(2) + "deg");
    card.style.setProperty("--ry", ry.toFixed(2) + "deg");
    card.classList.add("is-hovered");
  }

  function resetAppHoverVars(card) {
    if (!card) return;
    card.style.setProperty("--mx", "50%");
    card.style.setProperty("--my", "50%");
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
    card.classList.remove("is-hovered");
  }

  function processAppHoverPoint() {
    appHoverRaf = null;
    if (!appHoverLast) return;
    const { clientX, clientY } = appHoverLast;
    const card = document.elementFromPoint(clientX, clientY);
    const target = card && card.closest
      ? card.closest(HOVER_CARD_SELECTOR)
      : null;
    document.querySelectorAll(HOVER_CARD_SELECTOR + ".is-hovered").forEach((el) => {
      if (el !== target) resetAppHoverVars(el);
    });
    if (target) {
      const rect = target.getBoundingClientRect();
      if (rect.width && rect.height) {
        const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
        applyAppHoverVars(target, nx * 100, ny * 100);
      }
    }
  }

  function bindAppHoverTracking() {
    if (!finePointerHoverEnabled()) return;
    const root = document.getElementById("app");
    if (!root || root.dataset.appHoverBound === "1") return;
    root.dataset.appHoverBound = "1";

    root.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      appHoverLast = { clientX: e.clientX, clientY: e.clientY };
      if (!appHoverRaf) {
        appHoverRaf = window.requestAnimationFrame(processAppHoverPoint);
      }
    }, { passive: true });

    root.addEventListener("pointerleave", () => {
      appHoverLast = null;
      if (appHoverRaf) {
        window.cancelAnimationFrame(appHoverRaf);
        appHoverRaf = null;
      }
      document.querySelectorAll(HOVER_CARD_SELECTOR + ".is-hovered").forEach(resetAppHoverVars);
    }, { passive: true });
  }

  function init() {
    coreInitialized = true;
    applyPrefs();
    runInactivityAudit({ silent: true });
    document.addEventListener("click", handleGlobalClick);
    document.addEventListener("change", handleGlobalChange);
    document.addEventListener("input", handleGlobalInput);
    document.addEventListener("compositionend", handleGlobalInput);
    document.addEventListener("submit", handleGlobalSubmit);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", scheduleTableSync, { passive: true });
    if (typeof MutationObserver === "function") {
      const tableMO = new MutationObserver((muts) => {
        for (const m of muts) {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1 && !node.classList?.contains("asa-scroll-hint")) {
              scheduleTableSync();
              return;
            }
          }
        }
      });
      const appEl = document.getElementById("app");
      const modalEl = document.getElementById("modal-root");
      if (appEl) tableMO.observe(appEl, { childList: true, subtree: true });
      if (modalEl) tableMO.observe(modalEl, { childList: true, subtree: true });
    }
    bindStoreSync();
    render();
    bindAppHoverTracking();
    scheduleTableSync();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
