/*!
 * ASA 知星數理（AstraSight Academy）官網交互控制器 v1.0.0
 * ---------------------------------------------------------------------------
 * 嚴格遵守：
 * - UI 語言（zh-Hant / zh-Hans / en）與教材版本（CMI / EMI）徹底解耦
 * - 零假學生成績、零假價目、零違禁詞
 * - EN 模式下所有 UI 文字 100% 為地道英文，零中文字符洩漏
 * - 完整相容 window.ASAStore 與 window.ASAQuestionHub（含優雅降級兜底）
 */
(function () {
  'use strict';

  var SITE_CONFIG = {
    whatsappNumber: '85200000000',
    wechatId: 'astrasight_hk',
    prefsKey: 'asa_platform_ui_prefs_v1',
    leadsKey: 'asa_platform_shared_leads_v1'
  };

  var VALID_LANGS = ['zh-Hant', 'zh-Hans', 'en'];
  var VALID_MOIS = ['CMI', 'EMI'];
  var VALID_THEMES = ['default', 'botanical-paper', 'aqua-prism'];
  var VALID_APPEARANCES = ['light', 'dark'];
  var SENIOR_GRADES = ['S4', 'S5', 'S6'];

  var GRADES = [
    { value: 'S1', 'zh-Hant': '中一（S1）', 'zh-Hans': '中一（S1）', en: 'S1 (Form 1)' },
    { value: 'S2', 'zh-Hant': '中二（S2）', 'zh-Hans': '中二（S2）', en: 'S2 (Form 2)' },
    { value: 'S3', 'zh-Hant': '中三（S3）', 'zh-Hans': '中三（S3）', en: 'S3 (Form 3)' },
    { value: 'S4', 'zh-Hant': '中四（S4）', 'zh-Hans': '中四（S4）', en: 'S4 (Form 4)' },
    { value: 'S5', 'zh-Hant': '中五（S5）', 'zh-Hans': '中五（S5）', en: 'S5 (Form 5)' },
    { value: 'S6', 'zh-Hant': '中六（S6）', 'zh-Hans': '中六（S6）', en: 'S6 (Form 6)' }
  ];

  // Authentic public tutor certification records (PDPO compliant)
  var TUTORS = [
    {
      code: 'ASA-T-2601',
      initials: { 'zh-Hant': '陳', 'zh-Hans': '陈', en: 'MC' },
      name: { 'zh-Hant': '陳老師', 'zh-Hans': '陈老师', en: 'Mr. Chan' },
      avatar: 'shared/assets/tutor-chan.png',
      tracks: ['Core', 'M1'],
      moi: ['CMI', 'EMI'],
      spoken: {
        'zh-Hant': '粵語 / 英語',
        'zh-Hans': '粤语 / 英语',
        en: 'Cantonese / English'
      },
      scrc: true,
      principle: {
        'zh-Hant': '拆解每步給分準則，建立穩定卷一得分習慣。',
        'zh-Hans': '拆解每步给分准则，建立稳定卷一得分习惯。',
        en: 'Breaks down 1M/1A marking steps for reliable Paper 1 execution.'
      }
    },
    {
      code: 'ASA-T-2602',
      initials: { 'zh-Hant': '李', 'zh-Hans': '李', en: 'ML' },
      name: { 'zh-Hant': '李老師', 'zh-Hans': '李老师', en: 'Mr. Li' },
      avatar: 'shared/assets/tutor-li.png',
      tracks: ['M1', 'M2'],
      moi: ['EMI'],
      spoken: {
        'zh-Hant': '粵語 / 英語',
        'zh-Hans': '粤语 / 英语',
        en: 'Cantonese / English'
      },
      scrc: false,
      principle: {
        'zh-Hant': '專注英數微積分與統計建模，邏輯推導不跳步。',
        'zh-Hans': '专注英数微积分与统计建模，逻辑推导不跳步。',
        en: 'Focuses on EMI calculus and statistical modeling with complete steps.'
      }
    },
    {
      code: 'ASA-T-2603',
      initials: { 'zh-Hant': '何', 'zh-Hans': '何', en: 'Ho' },
      name: { 'zh-Hant': 'Miss Ho', 'zh-Hans': 'Miss Ho', en: 'Miss Ho' },
      avatar: 'shared/assets/tutor-ho.png',
      tracks: ['Core', 'M2'],
      moi: ['CMI', 'EMI'],
      spoken: {
        'zh-Hant': '粵語 / 普通話 / 英語',
        'zh-Hans': '粤语 / 普通话 / 英语',
        en: 'Cantonese / Mandarin / English'
      },
      scrc: true,
      principle: {
        'zh-Hant': '以雙語結構拆解幾何證明與進階綜合題型。',
        'zh-Hans': '以双语结构拆解几何证明与进阶综合题型。',
        en: 'Guides geometric proofs and multi-part structural problems bilingually.'
      }
    }
  ];

  var I18N = {
    'zh-Hant': {
      page_title: '知星數理 | AstraSight Academy — 香港中學 S1–S6 數理精品奪星學院',
      skip_main: '跳至主要內容',
      brand_home_aria: '知星數理首頁',
      brand_name: '知星數理',
      brand_sub: 'ACADEMY',
      nav_primary_aria: '主導航',
      nav_bank: '題庫',
      nav_loop: '閉環',
      nav_tutors: '導師',
      nav_results: '成績',
      nav_tuition: '學費',
      nav_bank_full: '真實題庫',
      nav_loop_full: '教學閉環',
      nav_tutors_full: '認證導師',
      nav_results_full: '學生成績',
      nav_tuition_full: '學費與班制',
      lang_group_aria: '介面語言',
      theme_btn_aria: '預覽主題',
      theme_dialog_aria: '主題預覽',
      theme_group_aria: '主題切換',
      theme_heading: '預覽主題',
      theme_default: '翡翠星辰 · 日光琉璃',
      theme_botanical: '松墨書院',
      theme_aqua: '海霧青紙',
      appearance_group_aria: '深淺外觀',
      appearance_light: '日光琉璃',
      appearance_dark: '午夜暗夜琉璃',
      mode_toggle_aria: '切換深淺外觀',
      mode_to_dark: '暗夜',
      mode_to_light: '日光',
      verify_stamp_label: '官方核驗',
      btn_enter_platform: '登入平台',
      btn_book_trial: '預約試堂',
      menu_open_aria: '開啟選單',
      menu_close_aria: '關閉選單',
      hero_kicker_text: 'S1–S6 數學 · M1 · M2',
      hero_title: '看清每一步得分邏輯，\n穩步走向 5**',
      hero_lead: '零黑箱交付：每堂 12 小時內提交弱點報告、必交評分詳解 MS、當日 10 題以內精練，並按「學生 × 科目」每 5 堂出具週期總結。介面語言與中數／英數教材完全獨立。',
      hero_cta_primary: '預約試堂',
      hero_cta_platform: '進入內部平台',
      hero_cta_bank: '瀏覽真實題庫',
      hero_modes: '授課形態：線上 1 對 1 / 遠程小班 / 上門私補',
      picker_badge: '真實題庫直達',
      picker_title: '快速定位年級與雙語試題',
      picker_desc: '中數 CMI 與英數 EMI 獨立切換，不會隨網站介面語言強綁。',
      lbl_grade: '年級',
      lbl_subject: '科目',
      lbl_moi_decoupled: '教材語言（獨立於介面）',
      moi_group_aria: '教材語言',
      moi_cmi_short: '中數 CMI',
      moi_emi_short: '英數 EMI',
      picker_submit: '立即進入真實題庫',
      quick_label: '快捷預覽：',
      quick_1: 'S5 必修 · CMI',
      quick_2: 'S6 M1 · EMI',
      quick_3: 'S6 M2 · EMI',
      commit_aria: '教學交付承諾',
      commit_1_lbl: '課後弱點報告',
      commit_2_lbl: '當日精練題上限',
      commit_3_val: '5 堂',
      commit_3_lbl: '獨立週期總結',
      commit_4_lbl: '雙軌獨立解耦',
      loop_title: '零黑箱教學閉環，每堂皆有憑據',
      loop_sub: '切換四項核心交付規格，預覽真實工作台報告結構與評分標準排版（僅為格式示意，不含真實學生數據）。',
      loop_tabs_aria: '教學閉環預覽',
      loop_tab_report: '12h 弱點報告',
      loop_tab_ms: '必交詳解 MS',
      loop_tab_pack: '≤10 題精練',
      loop_tab_cycle: '5 堂總結',
      coverage_tpl: '{units} 個高中單元 · {questions} 道雙語真題',
      flow_aria: '四步教學流程',
      flow_1_t: '診斷與匹配',
      flow_1_d: '確認年級、科目、CMI/EMI 教材與口語偏好，配對合適認證導師。',
      flow_2_t: '線上／上門授課',
      flow_2_d: '同一位導師跟進；上門私補嚴守 SCRC 查核，考前可彈性切換線上。',
      flow_3_t: '12h 報告與 MS',
      flow_3_d: '準時提交掌握度報告與完整評分步驟詳解，清晰標註關鍵易錯點。',
      flow_4_t: '≤10 題精練與總結',
      flow_4_d: '按弱點組卷鞏固，每 5 堂依科目獨立產出階段複盤。',
      bank_title: '真實 DSE 雙語題庫檢索中心',
      bank_sub: '支援中數 CMI / 英數 EMI 獨立切換、公式清晰排版、Common Trap 易錯提示及 ≤10 題組卷籃即時預覽。',
      bank_platform_link: '前往平台管理出題包',
      bank_loading: '正在載入真實題庫索引…',
      tutors_title: '認證星軌導師團隊',
      tutors_sub: '簡介保持克制直白；點擊任一導師右上角的官方編號，即可直連下方防偽核驗台查證在職資格。',
      verify_title: '官方導師編號防偽核驗（PDPO 合規）',
      verify_desc: '僅供公開查驗在職認證導師（ASA-T- 開頭），絕不提供任何學生個人資料查詢。',
      verify_chips_aria: '快捷核驗編號',
      verify_input_label: '輸入導師官方編號',
      verify_btn: '核驗編號',
      results_title: '學生成績',
      results_sub: '零誇大、零編造，堅持只公開經完整週期與家長書面授權的真實記錄。',
      coming_badge: '尚未開放 · 敬請期待',
      results_coming_title: '首批真實學生成績，正在嚴格核驗中',
      results_coming_desc: '我們不在網站展示虛構分數或未經查證的提升比例。待首批學員完成完整學習週期並獲家長書面授權脫敏後，將公開可核驗紀錄。',
      results_cta_trial: '預約試堂體驗報告格式',
      results_cta_notify: '開放時通知我',
      tuition_title: '學費與班制',
      tuition_sub: '三種授課形態統一採用零黑箱交付標準，具體收費方案將於正式季別開放前書面公佈。',
      tuition_1_tag: '彈性首選',
      tuition_1_title: '線上 1 對 1',
      tuition_1_desc: '專屬導師一對一線上推導，配合學校進度與測驗節奏。',
      tuition_2_tag: '分軌同進度',
      tuition_2_title: '遠程小班',
      tuition_2_desc: '按年級與中數／英數嚴格分班，保留互動討論與個人化跟進。',
      tuition_3_tag: '嚴守 SCRC 認證',
      tuition_3_title: '上門私補',
      tuition_3_desc: '導師親臨住所單對單授課，全員完成 SCRC 查核，考前可切換線上。',
      price_coming_pill: '方案擬定中 · 敬請期待',
      spec_duration: '每堂 90 分鐘起',
      spec_report: '課後 12h 弱點報告',
      spec_ms: '必交詳解 MS 與易錯提示',
      spec_pack: '當日 ≤10 題針對精練',
      spec_cycle: '每 5 堂獨立週期總結',
      spec_moi_split: 'CMI / EMI 獨立開班',
      spec_scrc: '上門導師必備 SCRC 查核',
      tuition_cta_notify: '登記開放通知',
      tuition_honesty: '試堂前必先書面確認細則與收費，絕無隱藏條件或強制捆綁。',
      book_sec_title: '預約診斷試堂，或訂閱開放通知',
      book_sec_sub: '留下聯絡方式與學習需求，資料會即時寫入本機共享留資看板，方便直接跳轉內部平台檢視 CRM 流程。',
      trust_1: '試堂前必先書面確認課時與收費細則',
      trust_2: '嚴格區分中數 CMI / 英數 EMI 教材與授課口語',
      trust_3: '遵循 PDPO 私隱原則，僅用於試堂安排或開放通知',
      book_view_crm: '前往內部平台檢視留資 CRM',
      fld_name: '學生或家長姓名 *',
      fld_contact: '聯絡方式（WhatsApp / 電郵 / 微信） *',
      fld_moi: '教材語言',
      fld_spoken: '授課口語偏好',
      fld_note: '備註（選填）',
      ph_name: '例如：陳同學 / 陳太',
      ph_contact: '例如：+852 9XXX XXXX',
      ph_note: '可填寫希望強化的課題或期望授課形態（線上 / 小班 / 上門）',
      btn_submit_inline: '提交預約試堂',
      btn_submit_modal: '提交預約試堂',
      closing_title: '先體驗真實題庫與交付規格，再決定是否開課',
      closing_desc: '線上 1 對 1 / 遠程小班 / 上門私補，均附 12h 弱點報告、必交 MS 與 ≤10 題精練。',
      footer_brand_full: '知星數理 | AstraSight Academy',
      footer_scope: '專注香港中一至中六數學、M1 與 M2 · 線上 1 對 1 / 遠程小班 / 上門私補 · 中數（CMI）與英數（EMI）獨立雙軌。',
      footer_pdpo: '私隱聲明：本平台依循香港 PDPO 原則，官方核驗僅限在職認證導師編號（ASA-T-），不提供任何學生個人資料查詢。',
      footer_nav_head: '站內導覽',
      footer_contact_head: '聯絡與預覽',
      btn_copy_wechat: '複製微信號：astrasight_hk',
      btn_wa_placeholder: 'WhatsApp（占位號碼）',
      footer_copyright: '© 2026 AstraSight Academy. All rights reserved.',
      footer_tag: 'S1–S6 · Maths / M1 / M2',
      mobile_bar_aria: '行動捷徑導航',
      mob_book: '預約',
      mob_platform: '平台',
      modal_close_aria: '關閉彈窗',
      modal_title_trial: '預約診斷試堂',
      modal_sub_trial: '填寫基本資料，即時同步寫入本機共享留資看板。',
      modal_title_cases: '訂閱學生成績開放通知',
      modal_sub_cases: '首批真實週期數據完成核驗並獲授權後，第一時間通知你。',
      modal_title_tuition: '登記學費與班制開放通知',
      modal_sub_tuition: '新季收費方案書面定稿後優先通知，絕無隱藏條件。',
      btn_submit_notify: '登記開放通知',
      track_core: '數學 Core',
      track_m1: 'M1',
      track_m2: 'M2',
      scrc_yes: 'SCRC 已核驗（可上門）',
      scrc_no: '僅限線上授課',
      spoken_label: '口語：',
      fallback_senior_to_junior: '初中（S1–S3）僅設必修數學，已自動切換為數學 Core。',
      verify_click_aria: '點擊核驗導師編號 ',
      verify_format_err_title: '編號格式不符或屬非公開資料',
      verify_format_err_body: '依 PDPO 私隱原則，本頁僅供查驗在職認證導師官方編號（ASA-T- 開頭，例如 ASA-T-2601），絕不提供任何學生編號或個人資料查詢。',
      verify_not_found_title: '查無此在職導師編號',
      verify_not_found_body: '找不到編號「{code}」。請核對大小寫與連字號，或聯絡我們確認最新在職名單。',
      verify_ok_title: '官方認證有效（在職）',
      verify_seal_top: '官方認證',
      verify_seal_bot: '有效在職',
      verify_pdpo_note: 'PDPO 聲明：僅顯示公開認證資格，不涉及任何學生或私人聯絡資料。',
      verify_meta_subjects: '科目：',
      verify_meta_moi: '教材：',
      verify_meta_status: '上門資格：',
      form_err_required: '請填寫姓名與聯絡方式。',
      lead_ok_title: '已收到你的登記',
      lead_ok_body: '資料已寫入本機共享留資看板（編號：{id}），你可立即前往內部平台 CRM 查看。',
      lead_ok_meta: '{grade} · {subject} · {moi} · {spoken}',
      lead_ok_again: '再提交一筆',
      toast_wechat_ok: '已複製微信號：astrasight_hk',
      toast_wechat_fail: '微信號：astrasight_hk（請手動複製）',
      toast_theme_applied: '已切換主題：{name}',
      toast_appearance_applied: '已切換為{mode}',
      toast_verify_filled: '已填入 {code} 並執行核驗',
      spoken_opts: [
        { value: '粵語', label: '粵語' },
        { value: '普通話', label: '普通話' },
        { value: '英語', label: '英語' }
      ],
      tag_label_map: {
        trial_booking: '預約試堂',
        notify_cases: '成績開放通知',
        notify_tuition: '學費方案通知'
      }
    },
    'zh-Hans': {
      page_title: '知星数理 | AstraSight Academy — 香港中学 S1–S6 数理精品夺星学院',
      skip_main: '跳至主要内容',
      brand_home_aria: '知星数理首页',
      brand_name: '知星数理',
      brand_sub: 'ACADEMY',
      nav_primary_aria: '主导航',
      nav_bank: '题库',
      nav_loop: '闭环',
      nav_tutors: '导师',
      nav_results: '成绩',
      nav_tuition: '学费',
      nav_bank_full: '真实题库',
      nav_loop_full: '教学闭环',
      nav_tutors_full: '认证导师',
      nav_results_full: '学生成绩',
      nav_tuition_full: '学费与班制',
      lang_group_aria: '界面语言',
      theme_btn_aria: '预览主题',
      theme_dialog_aria: '主题预览',
      theme_group_aria: '主题切换',
      theme_heading: '预览主题',
      theme_default: '翡翠星辰 · 日光琉璃',
      theme_botanical: '松墨书院',
      theme_aqua: '海雾青纸',
      appearance_group_aria: '深浅外观',
      appearance_light: '日光琉璃',
      appearance_dark: '午夜暗夜琉璃',
      mode_toggle_aria: '切换深浅外观',
      mode_to_dark: '暗夜',
      mode_to_light: '日光',
      verify_stamp_label: '官方核验',
      btn_enter_platform: '登入平台',
      btn_book_trial: '预约试堂',
      menu_open_aria: '开启菜单',
      menu_close_aria: '关闭菜单',
      hero_kicker_text: 'S1–S6 数学 · M1 · M2',
      hero_title: '看清每一步得分逻辑，\n稳步走向 5**',
      hero_lead: '零黑箱交付：每堂 12 小时内提交弱点报告、必交评分详解 MS、当日 10 题以内精练，并按“学生 × 科目”每 5 堂出具周期总结。界面语言与中数／英数教材完全独立。',
      hero_cta_primary: '预约试堂',
      hero_cta_platform: '进入内部平台',
      hero_cta_bank: '浏览真实题库',
      hero_modes: '授课形态：线上 1 对 1 / 远程小班 / 上门私补',
      picker_badge: '真实题库直达',
      picker_title: '快速定位年级与双语试题',
      picker_desc: '中数 CMI 与英数 EMI 独立切换，不会随网站界面语言强绑。',
      lbl_grade: '年级',
      lbl_subject: '科目',
      lbl_moi_decoupled: '教材语言（独立于界面）',
      moi_group_aria: '教材语言',
      moi_cmi_short: '中数 CMI',
      moi_emi_short: '英数 EMI',
      picker_submit: '立即进入真实题库',
      quick_label: '快捷预览：',
      quick_1: 'S5 必修 · CMI',
      quick_2: 'S6 M1 · EMI',
      quick_3: 'S6 M2 · EMI',
      commit_aria: '教学交付承诺',
      commit_1_lbl: '课后弱点报告',
      commit_2_lbl: '当日精练题上限',
      commit_3_val: '5 堂',
      commit_3_lbl: '独立周期总结',
      commit_4_lbl: '双轨独立解耦',
      loop_title: '零黑箱教学闭环，每堂皆有凭据',
      loop_sub: '切换四项核心交付规格，预览真实工作台报告结构与评分标准排版（仅为格式示意，不含真实学生数据）。',
      loop_tabs_aria: '教学闭环预览',
      loop_tab_report: '12h 弱点报告',
      loop_tab_ms: '必交详解 MS',
      loop_tab_pack: '≤10 题精练',
      loop_tab_cycle: '5 堂总结',
      coverage_tpl: '{units} 个高中单元 · {questions} 道双语真题',
      flow_aria: '四步教学流程',
      flow_1_t: '诊断与匹配',
      flow_1_d: '确认年级、科目、CMI/EMI 教材与口语偏好，配对合适认证导师。',
      flow_2_t: '线上／上门授课',
      flow_2_d: '同一位导师跟进；上门私补严守 SCRC 查核，考前可弹性切换线上。',
      flow_3_t: '12h 报告与 MS',
      flow_3_d: '准时提交掌握度报告与完整评分步骤详解，清晰标注关键易错点。',
      flow_4_t: '≤10 题精练与总结',
      flow_4_d: '按弱点组卷巩固，每 5 堂依科目独立产出阶段复盘。',
      bank_title: '真实 DSE 双语题库检索中心',
      bank_sub: '支持中数 CMI / 英数 EMI 独立切换、公式清晰排版、Common Trap 易错提示及 ≤10 题组卷篮即时预览。',
      bank_platform_link: '前往平台管理出题包',
      bank_loading: '正在加载真实题库索引…',
      tutors_title: '认证星轨导师团队',
      tutors_sub: '简介保持克制直白；点击任一导师右上角的官方编号，即可直连下方防伪核验台查证在职资格。',
      verify_title: '官方导师编号防伪核验（PDPO 合规）',
      verify_desc: '仅供公开查验在职认证导师（ASA-T- 开头），绝不提供任何学生个人资料查询。',
      verify_chips_aria: '快捷核验编号',
      verify_input_label: '输入导师官方编号',
      verify_btn: '核验编号',
      results_title: '学生成绩',
      results_sub: '零夸大、零编造，坚持只公开经完整周期与家长书面授权的真实记录。',
      coming_badge: '尚未开放 · 敬请期待',
      results_coming_title: '首批真实学生成绩，正在严格核验中',
      results_coming_desc: '我们不在网站展示虚构分数或未经查证的提升比例。待首批学员完成完整学习周期并获家长书面授权脱敏后，将公开可核验记录。',
      results_cta_trial: '预约试堂体验报告格式',
      results_cta_notify: '开放时通知我',
      tuition_title: '学费与班制',
      tuition_sub: '三种授课形态统一采用零黑箱交付标准，具体收费方案将于正式季别开放前书面公布。',
      tuition_1_tag: '弹性首选',
      tuition_1_title: '线上 1 对 1',
      tuition_1_desc: '专属导师一对一线上推导，配合学校进度与测验节奏。',
      tuition_2_tag: '分轨同进度',
      tuition_2_title: '远程小班',
      tuition_2_desc: '按年级与中数／英数严格分班，保留互动讨论与个性化跟进。',
      tuition_3_tag: '严守 SCRC 认证',
      tuition_3_title: '上门私补',
      tuition_3_desc: '导师亲临住所单对单授课，全员完成 SCRC 查核，考前可切换线上。',
      price_coming_pill: '方案拟定中 · 敬请期待',
      spec_duration: '每堂 90 分钟起',
      spec_report: '课后 12h 弱点报告',
      spec_ms: '必交详解 MS 与易错提示',
      spec_pack: '当日 ≤10 题针对精练',
      spec_cycle: '每 5 堂独立周期总结',
      spec_moi_split: 'CMI / EMI 独立开班',
      spec_scrc: '上门导师必备 SCRC 查核',
      tuition_cta_notify: '登记开放通知',
      tuition_honesty: '试堂前必先书面确认细则与收费，绝无隐藏条件或强制捆绑。',
      book_sec_title: '预约诊断试堂，或订阅开放通知',
      book_sec_sub: '留下联系方式与学习需求，资料会即时写入本机共享留资看板，方便直接跳转内部平台检视 CRM 流程。',
      trust_1: '试堂前必先书面确认课时与收费细则',
      trust_2: '严格区分中数 CMI / 英数 EMI 教材与授课口语',
      trust_3: '遵循 PDPO 隐私原则，仅用于试堂安排或开放通知',
      book_view_crm: '前往内部平台检视留资 CRM',
      fld_name: '学生或家长姓名 *',
      fld_contact: '联系方式（WhatsApp / 电邮 / 微信） *',
      fld_moi: '教材语言',
      fld_spoken: '授课口语偏好',
      fld_note: '备注（选填）',
      ph_name: '例如：陈同学 / 陈太',
      ph_contact: '例如：+852 9XXX XXXX',
      ph_note: '可填写希望强化的课题或期望授课形态（线上 / 小班 / 上门）',
      btn_submit_inline: '提交预约试堂',
      btn_submit_modal: '提交预约试堂',
      closing_title: '先体验真实题库与交付规格，再决定是否开课',
      closing_desc: '线上 1 对 1 / 远程小班 / 上门私补，均附 12h 弱点报告、必交 MS 与 ≤10 题精练。',
      footer_brand_full: '知星数理 | AstraSight Academy',
      footer_scope: '专注香港中一至中六数学、M1 与 M2 · 线上 1 对 1 / 远程小班 / 上门私补 · 中数（CMI）与英数（EMI）独立双轨。',
      footer_pdpo: '隐私声明：本平台依循香港 PDPO 原则，官方核验仅限在职认证导师编号（ASA-T-），不提供任何学生个人资料查询。',
      footer_nav_head: '站内导览',
      footer_contact_head: '联络与预览',
      btn_copy_wechat: '复制微信号：astrasight_hk',
      btn_wa_placeholder: 'WhatsApp（占位号码）',
      footer_copyright: '© 2026 AstraSight Academy. All rights reserved.',
      footer_tag: 'S1–S6 · Maths / M1 / M2',
      mobile_bar_aria: '快捷导航',
      mob_book: '预约',
      mob_platform: '平台',
      modal_close_aria: '关闭弹窗',
      modal_title_trial: '预约诊断试堂',
      modal_sub_trial: '填写基本资料，即时同步写入本机共享留资看板。',
      modal_title_cases: '订阅学生成绩开放通知',
      modal_sub_cases: '首批真实周期数据完成核验并获授权后，第一时间通知你。',
      modal_title_tuition: '登记学费与班制开放通知',
      modal_sub_tuition: '新季收费方案书面定稿后优先通知，绝无隐藏条件。',
      btn_submit_notify: '登记开放通知',
      track_core: '数学 Core',
      track_m1: 'M1',
      track_m2: 'M2',
      scrc_yes: 'SCRC 已核验（可上门）',
      scrc_no: '仅限线上授课',
      spoken_label: '口语：',
      fallback_senior_to_junior: '初中（S1–S3）仅设必修数学，已自动切换为数学 Core。',
      verify_click_aria: '点击核验导师编号 ',
      verify_format_err_title: '编号格式不符或属非公开资料',
      verify_format_err_body: '依 PDPO 隐私原则，本页仅供查验在职认证导师官方编号（ASA-T- 开头，例如 ASA-T-2601），绝不提供任何学生编号或个人资料查询。',
      verify_not_found_title: '查无此在职导师编号',
      verify_not_found_body: '找不到编号“{code}”。请核对大小写与连字符，或联系我们确认最新在职名单。',
      verify_ok_title: '官方认证有效（在职）',
      verify_seal_top: '官方认证',
      verify_seal_bot: '有效在职',
      verify_pdpo_note: 'PDPO 声明：仅显示公开认证资格，不涉及任何学生或私人联系资料。',
      verify_meta_subjects: '科目：',
      verify_meta_moi: '教材：',
      verify_meta_status: '上门资格：',
      form_err_required: '请填写姓名与联系方式。',
      lead_ok_title: '已收到你的登记',
      lead_ok_body: '资料已写入本机共享留资看板（编号：{id}），你可立即前往内部平台 CRM 查看。',
      lead_ok_meta: '{grade} · {subject} · {moi} · {spoken}',
      lead_ok_again: '再提交一笔',
      toast_wechat_ok: '已复制微信号：astrasight_hk',
      toast_wechat_fail: '微信号：astrasight_hk（请手动复制）',
      toast_theme_applied: '已切换主题：{name}',
      toast_appearance_applied: '已切换为{mode}',
      toast_verify_filled: '已填入 {code} 并执行核验',
      spoken_opts: [
        { value: '粵語', label: '粤语' },
        { value: '普通話', label: '普通话' },
        { value: '英語', label: '英语' }
      ],
      tag_label_map: {
        trial_booking: '预约试堂',
        notify_cases: '成绩开放通知',
        notify_tuition: '学费方案通知'
      }
    },
    en: {
      page_title: 'AstraSight Academy — HKDSE S1–S6 Maths, M1 & M2 Specialist Tutoring',
      skip_main: 'Skip to main content',
      brand_home_aria: 'AstraSight Academy Home',
      brand_name: 'AstraSight',
      brand_sub: 'ACADEMY',
      nav_primary_aria: 'Primary navigation',
      nav_bank: 'Bank',
      nav_loop: 'Loop',
      nav_tutors: 'Tutors',
      nav_results: 'Results',
      nav_tuition: 'Tuition',
      nav_bank_full: 'Question Bank',
      nav_loop_full: 'Learning Loop',
      nav_tutors_full: 'Certified Tutors',
      nav_results_full: 'Student Results',
      nav_tuition_full: 'Tuition & Formats',
      lang_group_aria: 'Interface language',
      theme_btn_aria: 'Preview theme',
      theme_dialog_aria: 'Theme preview',
      theme_group_aria: 'Theme switcher',
      theme_heading: 'Preview Theme',
      theme_default: 'Emerald Daylight',
      theme_botanical: 'Pine Ink Paper',
      theme_aqua: 'Harbour Mist',
      appearance_group_aria: 'Appearance mode',
      appearance_light: 'Daylight Glass',
      appearance_dark: 'Midnight Jade',
      mode_toggle_aria: 'Toggle appearance mode',
      mode_to_dark: 'Midnight',
      mode_to_light: 'Daylight',
      verify_stamp_label: 'VERIFIED',
      btn_enter_platform: 'Sign In',
      btn_book_trial: 'Book Trial',
      menu_open_aria: 'Open menu',
      menu_close_aria: 'Close menu',
      hero_kicker_text: 'S1–S6 Maths · M1 · M2',
      hero_title: 'See Every Mark Clearly. Build Toward 5**.',
      hero_lead: 'Zero black-box delivery: every lesson includes a 12-hour weakness report, mandatory marking scheme (MS), a targeted pack capped at 10 questions, and a 5-lesson cycle summary per subject. Interface language is independent from CMI/EMI curriculum medium.',
      hero_cta_primary: 'Book Trial',
      hero_cta_platform: 'Enter Platform',
      hero_cta_bank: 'Browse Real Bank',
      hero_modes: 'Delivery formats: Online 1-on-1 / Online Small Group / Home-Visit Private Tutoring',
      picker_badge: 'Direct Bank Access',
      picker_title: 'Jump Straight to Bilingual Questions',
      picker_desc: 'Switch CMI and EMI curriculum tracks independently of the interface language.',
      lbl_grade: 'Form',
      lbl_subject: 'Subject',
      lbl_moi_decoupled: 'Curriculum Medium (Independent of UI)',
      moi_group_aria: 'Curriculum medium',
      moi_cmi_short: 'CMI Track',
      moi_emi_short: 'EMI Track',
      picker_submit: 'Explore Real Question Bank',
      quick_label: 'Quick picks:',
      quick_1: 'S5 Core · CMI',
      quick_2: 'S6 M1 · EMI',
      quick_3: 'S6 M2 · EMI',
      commit_aria: 'Teaching delivery commitments',
      commit_1_lbl: 'Weakness Report SLA',
      commit_2_lbl: 'Practice Pack Cap',
      commit_3_val: '5 Lessons',
      commit_3_lbl: 'Per-Subject Summary',
      commit_4_lbl: 'Decoupled Tracks',
      loop_title: 'Zero Black-Box Learning Loop',
      loop_sub: 'Switch across our four delivery specifications to inspect the real report and marking layout (format preview only — no student data shown).',
      loop_tabs_aria: 'Learning loop preview',
      loop_tab_report: '12h Report',
      loop_tab_ms: 'Worked MS',
      loop_tab_pack: '≤10-Q Pack',
      loop_tab_cycle: '5-Lesson Cycle',
      coverage_tpl: '{units} senior units · {questions} bilingual questions',
      flow_aria: 'Four-step teaching workflow',
      flow_1_t: 'Diagnose & Match',
      flow_1_d: 'Confirm form, subject, CMI/EMI track, and spoken language to match a certified tutor.',
      flow_2_t: 'Online / Home Lesson',
      flow_2_d: 'Same tutor follows through. Home-visit tutors hold verified SCRC clearance.',
      flow_3_t: '12h Report & MS',
      flow_3_d: 'Receive mastery tracking and step-by-step marking scheme notes on time.',
      flow_4_t: '≤10-Q Drill & Cycle',
      flow_4_d: 'Targeted consolidation capped at 10 questions, plus a summary every 5 lessons.',
      bank_title: 'Real HKDSE Bilingual Question Bank',
      bank_sub: 'Independent CMI / EMI switching, clean mathematical typography, Common Trap notes where available, and a ≤10-question pack drawer.',
      bank_platform_link: 'Manage Packs in Platform',
      bank_loading: 'Loading question bank index…',
      tutors_title: 'Certified Star-Track Tutors',
      tutors_sub: 'Restrained profiles, verifiable credentials. Click any official tutor ID badge to verify active status directly below.',
      verify_title: 'Official Tutor ID Verification (PDPO Compliant)',
      verify_desc: 'Public lookup is strictly limited to active certified tutor IDs (starting with ASA-T-). No student personal data is ever accessible.',
      verify_chips_aria: 'Quick verify IDs',
      verify_input_label: 'Enter official tutor ID',
      verify_btn: 'Verify ID',
      results_title: 'Student Results',
      results_sub: 'Zero exaggeration, zero fabricated scores. Verified records are published only after full cycles and parental consent.',
      coming_badge: 'Coming Soon · Under Verification',
      results_coming_title: 'First Verified Cohort Records Are Being Compiled',
      results_coming_desc: 'We do not display placeholder scores or unverified score-jump percentages. Anonymized records will be published once full learning cycles conclude with written parent authorization.',
      results_cta_trial: 'Book Trial to Preview Report Format',
      results_cta_notify: 'Notify Me on Release',
      tuition_title: 'Tuition & Formats',
      tuition_sub: 'All three lesson formats follow the same zero black-box delivery standards. Official fee schedules will be published in writing prior to enrolment.',
      tuition_1_tag: 'Flexible Choice',
      tuition_1_title: 'Online 1-on-1',
      tuition_1_desc: 'Dedicated live tutoring aligned directly to your school syllabus and exam calendar.',
      tuition_2_tag: 'Track-Matched',
      tuition_2_title: 'Online Small Group',
      tuition_2_desc: 'Strictly grouped by form and CMI/EMI track, balancing discussion with individual follow-up.',
      tuition_3_tag: 'SCRC Verified',
      tuition_3_title: 'Home-Visit Private Tutoring',
      tuition_3_desc: 'In-person 1-on-1 sessions by SCRC-verified tutors, with optional online switching during exam weeks.',
      price_coming_pill: 'Plans Pending · Coming Soon',
      spec_duration: 'From 90 minutes per lesson',
      spec_report: '12-hour post-lesson weakness report',
      spec_ms: 'Mandatory worked MS & trap notes',
      spec_pack: 'Same-day ≤10-question practice pack',
      spec_cycle: '5-lesson summary per subject',
      spec_moi_split: 'Separate CMI / EMI cohorts',
      spec_scrc: 'Mandatory SCRC check for home visits',
      tuition_cta_notify: 'Notify Me on Release',
      tuition_honesty: 'All terms and fees are confirmed in writing before any trial lesson — no hidden fees or forced bundles.',
      book_sec_title: 'Book a Diagnostic Trial or Subscribe for Updates',
      book_sec_sub: 'Share your details below to sync straight into the shared local lead board and preview the CRM flow inside the platform.',
      trust_1: 'Lesson length and fees confirmed in writing before starting',
      trust_2: 'Independent matching for CMI / EMI track and spoken language',
      trust_3: 'PDPO-aligned data minimization for scheduling or release updates only',
      book_view_crm: 'View Lead CRM in Platform',
      fld_name: 'Student or Parent Name *',
      fld_contact: 'Contact (WhatsApp / Email / WeChat) *',
      fld_moi: 'Curriculum Medium',
      fld_spoken: 'Preferred Spoken Language',
      fld_note: 'Notes (optional)',
      ph_name: 'e.g., Alex Chan / Mrs. Chan',
      ph_contact: 'e.g., +852 9XXX XXXX',
      ph_note: 'Topics to strengthen or preferred format (online / group / home visit)',
      btn_submit_inline: 'Submit Trial Request',
      btn_submit_modal: 'Submit Trial Request',
      closing_title: 'Inspect the Real Question Bank Before Deciding',
      closing_desc: 'Online 1-on-1, Online Small Group, and Home-Visit Private Tutoring — all backed by 12h reports, worked MS, and ≤10-Q packs.',
      footer_brand_full: 'AstraSight Academy',
      footer_scope: 'Hong Kong S1–S6 Maths, M1 & M2 · Online 1-on-1 / Online Small Group / Home-Visit Private Tutoring · Independent CMI & EMI tracks.',
      footer_pdpo: 'Privacy Notice: In line with Hong Kong PDPO principles, public verification covers active certified tutor IDs (ASA-T-) only. No student data can be queried.',
      footer_nav_head: 'Navigation',
      footer_contact_head: 'Contact & Preview',
      btn_copy_wechat: 'Copy WeChat ID: astrasight_hk',
      btn_wa_placeholder: 'WhatsApp (Placeholder Number)',
      footer_copyright: '© 2026 AstraSight Academy. All rights reserved.',
      footer_tag: 'S1–S6 · Maths / M1 / M2',
      mobile_bar_aria: 'Quick mobile navigation',
      mob_book: 'Book',
      mob_platform: 'Platform',
      modal_close_aria: 'Close dialog',
      modal_title_trial: 'Book a Diagnostic Trial',
      modal_sub_trial: 'Leave a few details to sync directly to the local shared lead board.',
      modal_title_cases: 'Subscribe to Results Release',
      modal_sub_cases: 'Get notified once our first verified cohort records are cleared for publication.',
      modal_title_tuition: 'Subscribe to Tuition Release',
      modal_sub_tuition: 'Receive written fee schedules as soon as upcoming term plans are finalized.',
      btn_submit_notify: 'Request Release Notice',
      track_core: 'Maths Core',
      track_m1: 'M1',
      track_m2: 'M2',
      scrc_yes: 'SCRC Verified (Home Visit)',
      scrc_no: 'Online Only',
      spoken_label: 'Spoken: ',
      fallback_senior_to_junior: 'Junior forms (S1–S3) offer Core Maths only. Switched to Maths Core automatically.',
      verify_click_aria: 'Click to verify tutor ID ',
      verify_format_err_title: 'Invalid Format or Non-Public ID',
      verify_format_err_body: 'Under PDPO privacy rules, public lookup accepts active certified tutor IDs starting with ASA-T- only (e.g., ASA-T-2601). Student IDs and personal data cannot be queried.',
      verify_not_found_title: 'Tutor ID Not Found',
      verify_not_found_body: 'No active record matched "{code}". Check the prefix and digits, or contact us to confirm current tutors.',
      verify_ok_title: 'Verified Active Tutor',
      verify_seal_top: 'VERIFIED',
      verify_seal_bot: 'ACTIVE',
      verify_pdpo_note: 'PDPO Notice: Displays public certification credentials only — zero student or private contact details.',
      verify_meta_subjects: 'Subjects: ',
      verify_meta_moi: 'Medium: ',
      verify_meta_status: 'Home-visit status: ',
      form_err_required: 'Please enter both a name and a contact method.',
      lead_ok_title: 'Request Saved',
      lead_ok_body: 'Synced to the local shared lead board (Ref: {id}). You can inspect it immediately in the platform CRM.',
      lead_ok_meta: '{grade} · {subject} · {moi} · {spoken}',
      lead_ok_again: 'Submit Another',
      toast_wechat_ok: 'Copied WeChat ID: astrasight_hk',
      toast_wechat_fail: 'WeChat ID: astrasight_hk (please copy manually)',
      toast_theme_applied: 'Theme switched: {name}',
      toast_appearance_applied: 'Switched to {mode}',
      toast_verify_filled: 'Loaded {code} and ran verification',
      spoken_opts: [
        { value: 'Cantonese', label: 'Cantonese' },
        { value: 'Mandarin', label: 'Mandarin' },
        { value: 'English', label: 'English' }
      ],
      tag_label_map: {
        trial_booking: 'Trial Booking',
        notify_cases: 'Results Release',
        notify_tuition: 'Tuition Release'
      }
    }
  };

  var LOOP_CONTENT = {
    report: {
      'zh-Hant': {
        title: '每堂 12 小時內提交弱點報告',
        desc: '以「課題 × 掌握度 1–5」結構化記錄課堂表現，清晰區分概念缺口與計算粗心，讓家長免除猜測。',
        bullets: [
          '12h SLA 倒數追蹤，系統清晰標示準時與待交狀態',
          '同時支援中數 / 英數雙軌備註與授課進度同步',
          '不以單一感覺評語敷衍，直接連動下一份 ≤10 題精練'
        ],
        previewTitle: '弱點報告格式示意',
        badge: '格式示意 / Format Preview',
        slaLabel: '12h 交付窗口示例',
        slaState: '狀態條樣式',
        rows: [
          { name: '概念單元 A（1–5 分制）', pct: 80, bar: '' },
          { name: '關鍵步驟 B（待加強槽）', pct: 40, bar: 'asa-sla-fill-warn' },
          { name: '綜合應用 C（追蹤槽）', pct: 60, bar: 'asa-sla-fill-optic' }
        ]
      },
      'zh-Hans': {
        title: '每堂 12 小时内提交弱点报告',
        desc: '以“课题 × 掌握度 1–5”结构化记录课堂表现，清晰区分概念缺口与计算粗心，让家长免除猜测。',
        bullets: [
          '12h SLA 倒数追踪，系统清晰标示准时与待交状态',
          '同时支持中数 / 英数双轨备注与授课进度同步',
          '不以单一感觉评语敷衍，直接联动下一份 ≤10 题精练'
        ],
        previewTitle: '弱点报告格式示意',
        badge: '格式示意 / Format Preview',
        slaLabel: '12h 交付窗口示例',
        slaState: '状态条样式',
        rows: [
          { name: '概念单元 A（1–5 分制）', pct: 80, bar: '' },
          { name: '关键步骤 B（待加强槽）', pct: 40, bar: 'asa-sla-fill-warn' },
          { name: '综合应用 C（追踪槽）', pct: 60, bar: 'asa-sla-fill-optic' }
        ]
      },
      en: {
        title: '12-Hour Post-Lesson Weakness Report',
        desc: 'Structured topic-by-topic tracking on a 1–5 mastery scale, separating conceptual gaps from careless slips without guesswork.',
        bullets: [
          '12-hour SLA countdown tracks on-time vs pending submissions clearly',
          'Supports independent CMI / EMI syllabus alignment notes',
          'Connects directly to the next targeted ≤10-question practice pack'
        ],
        previewTitle: 'Weakness Report Structure',
        badge: 'Format Preview',
        slaLabel: '12-Hour Delivery Window',
        slaState: 'Status Bar Layout',
        rows: [
          { name: 'Topic Slot A (1–5 Scale)', pct: 80, bar: '' },
          { name: 'Key Step Slot B (Focus)', pct: 40, bar: 'asa-sla-fill-warn' },
          { name: 'Application Slot C', pct: 60, bar: 'asa-sla-fill-optic' }
        ]
      }
    },
    ms: {
      'zh-Hant': {
        title: '必交評分詳解（MS）與易錯提醒',
        desc: '明確標記方法分 [1M] 與答案分 [1A]，學生與家長一眼看清為何失分以及正確排版格式。',
        bullets: [
          '所有公式經原生 ASA-Math 引擎清晰渲染，零亂碼符號',
          'CMI 選擇題提供 Common Trap 常見干擾項剖析',
          'EMI 視圖遵循誠實原則，無譯本時明確留空絕不混塞中文'
        ],
        previewTitle: '詳解評分排版示意',
        badge: '格式示意 / Format Preview',
        steps: [
          { text: '步驟 1：建立正確條件與方程關係', mark: '1M' },
          { text: '步驟 2：完整代入並化簡關鍵表達式', mark: '1M' },
          { text: '步驟 3：核對邊界限制並寫出最終結論', mark: '1A' }
        ],
        trap: 'Common Trap 格式欄：獨立警示漏寫定義域限制或正負號反轉等高頻扣分點。'
      },
      'zh-Hans': {
        title: '必交评分详解（MS）与易错提醒',
        desc: '明确标记方法分 [1M] 与答案分 [1A]，学生与家长一眼看清为何失分以及正确排版格式。',
        bullets: [
          '所有公式经原生 ASA-Math 引擎清晰渲染，零乱码符号',
          'CMI 选择题提供 Common Trap 常见干扰项剖析',
          'EMI 视图遵循诚实原则，无译本时明确留空绝不混塞中文'
        ],
        previewTitle: '详解评分排版示意',
        badge: '格式示意 / Format Preview',
        steps: [
          { text: '步骤 1：建立正确条件与方程关系', mark: '1M' },
          { text: '步骤 2：完整代入并化简关键表达式', mark: '1M' },
          { text: '步骤 3：核对边界限制并写出最终结论', mark: '1A' }
        ],
        trap: 'Common Trap 格式栏：独立警示漏写定义域限制或正负号反转等高频扣分点。'
      },
      en: {
        title: 'Mandatory Marking Scheme (MS) & Trap Notes',
        desc: 'Explicit [1M] method and [1A] answer markers show exactly how credit is awarded and how to write clean exam solutions.',
        bullets: [
          'All equations render through native ASA-Math with crisp typography',
          'CMI multiple-choice items include Common Trap distractor notes',
          'EMI trap fields stay transparently blank rather than faking translations'
        ],
        previewTitle: 'Marking Scheme Layout',
        badge: 'Format Preview',
        steps: [
          { text: 'Step 1: State governing condition and equation setup', mark: '1M' },
          { text: 'Step 2: Substitute cleanly and simplify key expression', mark: '1M' },
          { text: 'Step 3: Check domain constraints and conclude clearly', mark: '1A' }
        ],
        trap: 'Common Trap block: highlights missing boundary conditions, sign inversions, and frequent exam slips.'
      }
    },
    pack: {
      'zh-Hant': {
        title: '硬鎖上限 ≤10 題的針對性精練',
        desc: '拒絕盲目題海。每份當日練習嚴格控制在 10 題以內，均衡涵蓋當堂重點鞏固與弱點修復。',
        bullets: [
          '組卷籃即時顯示「已選 / 10 題」進度槽，滿額友善提醒',
          '可一鍵切換學生題卷（隱藏答案）與詳解卷（含 MS）',
          '官網標記之弱點可直接與內部平台共享接續'
        ],
        previewTitle: '10 槽組卷分配示意',
        badge: '格式示意 / Format Preview',
        reviewLbl: '當堂重點鞏固（題 1–5）',
        repairLbl: '弱點定點修復（題 6–10）'
      },
      'zh-Hans': {
        title: '硬锁上限 ≤10 题的针对性精练',
        desc: '拒绝盲目题海。每份当日练习严格控制在 10 题以内，均衡涵盖当堂重点巩固与弱点修复。',
        bullets: [
          '组卷篮即时显示“已选 / 10 题”进度槽，满额友善提醒',
          '可一键切换学生题卷（隐藏答案）与详解卷（含 MS）',
          '官网标记之弱点可直接与内部平台共享接续'
        ],
        previewTitle: '10 槽组卷分配示意',
        badge: '格式示意 / Format Preview',
        reviewLbl: '当堂重点巩固（题 1–5）',
        repairLbl: '弱点定点修复（题 6–10）'
      },
      en: {
        title: 'Targeted Practice Pack Capped at ≤10 Questions',
        desc: 'No endless drilling sheets. Every same-day pack is strictly capped at 10 slots, balancing lesson consolidation and targeted repair.',
        bullets: [
          'Live slot meter shows selected count out of 10 with clear cap notices',
          'Toggle cleanly between Student Sheet and Marking Scheme view',
          'Tagged questions sync directly across the public bank and platform'
        ],
        previewTitle: '10-Slot Allocation Preview',
        badge: 'Format Preview',
        reviewLbl: 'Consolidation (Slots 1–5)',
        repairLbl: 'Weak-Spot Repair (Slots 6–10)'
      }
    },
    cycle: {
      'zh-Hant': {
        title: '按「學生 × 科目」每 5 堂獨立總結',
        desc: '必修數學、M1 與 M2 各自獨立計數，不混為一談，每滿 5 堂即觸發一次系統性階段複盤。',
        bullets: [
          '避免選修與必修進度互相稀釋或覆蓋',
          '對照五堂累積之掌握度走勢與常見錯型，規劃下一階段目標',
          '同時作為內部平台助教出題隊列的獨立追蹤節點'
        ],
        previewTitle: '五堂獨立週期進度格',
        badge: '格式示意 / Format Preview',
        nodeLbls: ['第 1 堂', '第 2 堂', '第 3 堂', '第 4 堂', '第 5 堂 · 總結'],
        foot: 'Core / M1 / M2 三條軌道分別計數，清晰掌控備試節奏。'
      },
      'zh-Hans': {
        title: '按“学生 × 科目”每 5 堂独立总结',
        desc: '必修数学、M1 与 M2 各自独立计数，不混为一谈，每满 5 堂即触发一次系统性阶段复盘。',
        bullets: [
          '避免选修与必修进度互相稀释或覆盖',
          '对照五堂累积之掌握度走势与常见错型，规划下一阶段目标',
          '同时作为内部平台助教出题队列的独立追踪节点'
        ],
        previewTitle: '五堂独立周期进度格',
        badge: '格式示意 / Format Preview',
        nodeLbls: ['第 1 堂', '第 2 堂', '第 3 堂', '第 4 堂', '第 5 堂 · 总结'],
        foot: 'Core / M1 / M2 三条轨道分别计数，清晰掌控备试节奏。'
      },
      en: {
        title: '5-Lesson Cycle Summary per Subject',
        desc: 'Core Maths, M1, and M2 each maintain an independent 5-lesson counter so progress never blurs across subjects.',
        bullets: [
          'Prevents extended-module pacing from masking Core gaps',
          'Reviews recurring error types across five consecutive sessions',
          'Links directly to the internal teaching assistant review queue'
        ],
        previewTitle: '5-Lesson Cycle Track',
        badge: 'Format Preview',
        nodeLbls: ['Lesson 1', 'Lesson 2', 'Lesson 3', 'Lesson 4', 'Lesson 5 · Summary'],
        foot: 'Tracked separately for Core Maths, M1, and M2.'
      }
    }
  };

  var state = {
    uiLang: 'zh-Hant',
    moi: 'CMI',
    theme: 'default',
    appearance: 'light',
    heroGrade: 'S4',
    heroTrack: 'Core',
    loopTab: 'report',
    modalMode: 'trial_booking',
    modalPlanNote: '',
    coverage: { units: 40, questions: 3410 }
  };

  var hubInstance = null;
  var toastTimer = null;
  var lastFocusedEl = null;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function dict() {
    return I18N[state.uiLang] || I18N['zh-Hant'];
  }

  function t(key) {
    var d = dict();
    return Object.prototype.hasOwnProperty.call(d, key) ? d[key] : (I18N['zh-Hant'][key] || key);
  }

  function fmt(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (_, k) {
      return vars && Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : '';
    });
  }

  /* ── Store Adapter (ASAStore primary, safe localStorage fallback) ── */
  function readPrefsFallback() {
    try {
      var raw = localStorage.getItem(SITE_CONFIG.prefsKey);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function writePrefsFallback(prefs) {
    try {
      localStorage.setItem(SITE_CONFIG.prefsKey, JSON.stringify(prefs));
    } catch (_) {}
  }

  function applyHtmlAttributes(prefs) {
    var html = document.documentElement;
    html.setAttribute('lang', prefs.uiLang || 'zh-Hant');
    if (prefs.theme && prefs.theme !== 'default') html.setAttribute('data-theme', prefs.theme);
    else html.removeAttribute('data-theme');
    if (prefs.appearance === 'dark') html.setAttribute('data-appearance', 'dark');
    else html.removeAttribute('data-appearance');
  }

  function getStoredPrefs() {
    var p = (window.ASAStore && typeof window.ASAStore.getPrefs === 'function')
      ? window.ASAStore.getPrefs()
      : readPrefsFallback();
    return {
      uiLang: VALID_LANGS.indexOf(p.uiLang) >= 0 ? p.uiLang : 'zh-Hant',
      moi: VALID_MOIS.indexOf(p.moi) >= 0 ? p.moi : 'CMI',
      theme: VALID_THEMES.indexOf(p.theme) >= 0 ? p.theme : 'default',
      appearance: VALID_APPEARANCES.indexOf(p.appearance) >= 0 ? p.appearance : 'light'
    };
  }

  function savePrefs(partial) {
    var next = {
      uiLang: partial.uiLang && VALID_LANGS.indexOf(partial.uiLang) >= 0 ? partial.uiLang : state.uiLang,
      moi: partial.moi && VALID_MOIS.indexOf(partial.moi) >= 0 ? partial.moi : state.moi,
      theme: partial.theme && VALID_THEMES.indexOf(partial.theme) >= 0 ? partial.theme : state.theme,
      appearance: partial.appearance && VALID_APPEARANCES.indexOf(partial.appearance) >= 0 ? partial.appearance : state.appearance
    };
    state.uiLang = next.uiLang;
    state.moi = next.moi;
    state.theme = next.theme;
    state.appearance = next.appearance;

    if (window.ASAStore && typeof window.ASAStore.setPrefs === 'function') {
      window.ASAStore.setPrefs(partial);
    } else {
      writePrefsFallback(next);
      applyHtmlAttributes(next);
    }
  }

  function persistLead(leadObj) {
    if (window.ASAStore && typeof window.ASAStore.addLead === 'function') {
      return window.ASAStore.addLead(leadObj);
    }
    var list = [];
    try {
      var raw = localStorage.getItem(SITE_CONFIG.leadsKey);
      list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];
    } catch (_) {
      list = [];
    }
    var record = {
      id: 'LEAD-' + Date.now().toString(36).toUpperCase(),
      name: leadObj.name,
      contact: leadObj.contact,
      grade: leadObj.grade,
      subject: leadObj.subject,
      moi: leadObj.moi,
      spoken: leadObj.spoken,
      note: leadObj.note || '',
      tag: leadObj.tag || 'trial_booking',
      status: '新諮詢',
      createdAt: new Date().toISOString()
    };
    list.unshift(record);
    try {
      localStorage.setItem(SITE_CONFIG.leadsKey, JSON.stringify(list));
    } catch (_) {}
    return record;
  }

  /* ── Toast ── */
  function clearToast() {
    var el = document.getElementById('asa-toast');
    if (el) {
      el.classList.remove('is-visible');
      el.textContent = '';
    }
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  }

  function showToast(msg) {
    var el = document.getElementById('asa-toast');
    if (!el) return;
    // Prevent stacking with Question Hub toast
    document.querySelectorAll('.asa-qh-toast').forEach(function (qt) { qt.hidden = true; qt.textContent = ''; });
    el.textContent = msg;
    el.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-visible');
    }, 2600);
  }

  /* ── Grade / Track Helpers (with S6 M2 -> S2 safe fallback) ── */
  function tracksForGrade(grade) {
    return SENIOR_GRADES.indexOf(grade) >= 0 ? ['Core', 'M1', 'M2'] : ['Core'];
  }

  function trackLabel(tr) {
    if (tr === 'Core') return t('track_core');
    if (tr === 'M1') return t('track_m1');
    return t('track_m2');
  }

  function gradeLabel(g) {
    for (var i = 0; i < GRADES.length; i++) {
      if (GRADES[i].value === g) return GRADES[i][state.uiLang] || GRADES[i]['zh-Hant'];
    }
    return g;
  }

  function populateGradeTrack(gradeEl, trackEl, noteEl, desiredGrade, desiredTrack, showFallbackMsg) {
    if (!gradeEl || !trackEl) return { grade: desiredGrade, track: desiredTrack };
    var g = desiredGrade || 'S4';
    gradeEl.innerHTML = GRADES.map(function (row) {
      return '<option value="' + row.value + '">' + escapeHtml(row[state.uiLang] || row['zh-Hant']) + '</option>';
    }).join('');
    gradeEl.value = g;

    var allowed = tracksForGrade(g);
    var tr = desiredTrack || 'Core';
    var fellBack = false;
    if (allowed.indexOf(tr) === -1) {
      tr = 'Core';
      fellBack = true;
    }

    trackEl.innerHTML = allowed.map(function (code) {
      return '<option value="' + code + '">' + escapeHtml(trackLabel(code)) + '</option>';
    }).join('');
    trackEl.value = tr;

    if (noteEl) {
      if (fellBack && showFallbackMsg) {
        noteEl.textContent = t('fallback_senior_to_junior');
        noteEl.hidden = false;
      } else {
        noteEl.hidden = true;
      }
    }
    return { grade: g, track: tr };
  }

  function populateSpokenSelect(selectEl) {
    if (!selectEl) return;
    var prev = selectEl.value;
    var opts = dict().spoken_opts || I18N['zh-Hant'].spoken_opts;
    selectEl.innerHTML = opts.map(function (o) {
      return '<option value="' + escapeHtml(o.value) + '">' + escapeHtml(o.label) + '</option>';
    }).join('');
    if (prev && opts.some(function (o) { return o.value === prev; })) {
      selectEl.value = prev;
    }
  }

  /* ── Render Dynamic Sections ── */
  function updateCoverageBadge() {
    var el = document.getElementById('asa-bank-coverage-badge');
    if (!el) return;
    el.textContent = fmt(t('coverage_tpl'), {
      units: state.coverage.units,
      questions: Number(state.coverage.questions).toLocaleString('en-US')
    });
  }

  var LOOP_PINS = {
    report: {
      'zh-Hant': ['12h SLA 倒數', '1–5 掌握度量表', '中英雙軌備註'],
      'zh-Hans': ['12h SLA 倒数', '1–5 掌握度量表', '中英双轨备注'],
      en: ['12h SLA Countdown', '1–5 Mastery Scale', 'Bilingual Notes']
    },
    ms: {
      'zh-Hant': ['[1M] 方法分', '[1A] 答案分', 'Common Trap 易錯剖析'],
      'zh-Hans': ['[1M] 方法分', '[1A] 答案分', 'Common Trap 易错剖析'],
      en: ['[1M] Method Mark', '[1A] Answer Mark', 'Common Trap Notes']
    },
    pack: {
      'zh-Hant': ['10 題硬鎖上限', '當堂重點鞏固', '弱點定點修復'],
      'zh-Hans': ['10 题硬锁上限', '当堂重点巩固', '弱点定点修复'],
      en: ['10-Question Hard Cap', 'Consolidation Slots', 'Weak-Spot Repair']
    },
    cycle: {
      'zh-Hant': ['5 堂獨立節點', '第 5 堂總結', 'Core / M1 / M2 獨立'],
      'zh-Hans': ['5 堂独立节点', '第 5 堂总结', 'Core / M1 / M2 独立'],
      en: ['5-Lesson Nodes', 'Lesson 5 Summary', 'Core / M1 / M2 Independent']
    }
  };

  function renderLoopPanel() {
    var pack = (LOOP_CONTENT[state.loopTab] || LOOP_CONTENT.report)[state.uiLang] ||
               (LOOP_CONTENT[state.loopTab] || LOOP_CONTENT.report)['zh-Hant'];
    var copyEl = document.getElementById('asa-loop-copy');
    var stageEl = document.getElementById('asa-loop-stage');
    if (copyEl) {
      var checkSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M5 12l4 4L19 7"/></svg>';
      copyEl.innerHTML =
        '<h3>' + escapeHtml(pack.title) + '</h3>' +
        '<p>' + escapeHtml(pack.desc) + '</p>' +
        '<ul class="asa-loop-bullets">' +
        pack.bullets.map(function (b) { return '<li>' + checkSvg + '<span>' + escapeHtml(b) + '</span></li>'; }).join('') +
        '</ul>';
    }

    if (stageEl) {
      var head =
        '<div class="asa-preview-top">' +
          '<span class="asa-preview-title">' + escapeHtml(pack.previewTitle) + '</span>' +
          '<span class="asa-preview-tag">' + escapeHtml(pack.badge) + '</span>' +
        '</div>';

      var bodyHtml = '';
      if (state.loopTab === 'report') {
        bodyHtml =
          '<div class="asa-sla-bar-card" data-pin-item="1">' +
            '<div class="asa-sla-row"><span>' + escapeHtml(pack.slaLabel) + '</span><span class="asa-num">12:00:00 · ' + escapeHtml(pack.slaState) + '</span></div>' +
            '<div class="asa-sla-track"><div class="asa-sla-fill" style="width:100%"></div></div>' +
          '</div>' +
          '<div class="asa-mock-rows" data-pin-item="2">' +
            pack.rows.map(function (r) {
              return '<div class="asa-mock-row">' +
                '<span>' + escapeHtml(r.name) + '</span>' +
                '<div class="asa-sla-track"><div class="asa-sla-fill ' + r.bar + '" style="width:' + r.pct + '%"></div></div>' +
                '<span class="asa-num">' + (r.pct / 20) + '/5</span>' +
              '</div>';
            }).join('') +
          '</div>' +
          '<p class="asa-loop-foot-note" data-pin-item="3" style="margin:14px 0 0;font-size:var(--asa-text-xs);color:var(--asa-ink-3)">' + escapeHtml(pack.bullets[1] || '') + '</p>';
      } else if (state.loopTab === 'ms') {
        bodyHtml =
          '<div class="asa-ms-sample" data-pin-item="1">' +
            pack.steps.map(function (s) {
              return '<div class="asa-ms-step"><span>' + escapeHtml(s.text) + '</span><span class="asa-mark-badge">[' + escapeHtml(s.mark) + ']</span></div>';
            }).join('') +
          '</div>' +
          '<div class="asa-trap-sample" data-pin-item="2">' + escapeHtml(pack.trap) + '</div>' +
          '<p class="asa-loop-foot-note" data-pin-item="3" style="margin:14px 0 0;font-size:var(--asa-text-xs);color:var(--asa-ink-3)">' + escapeHtml(pack.bullets[1] || '') + '</p>';
      } else if (state.loopTab === 'pack') {
        var cells = '';
        for (var i = 1; i <= 10; i++) {
          var cls = i <= 5 ? 'asa-slot-review' : 'asa-slot-repair';
          cells += '<div class="asa-slot-cell asa-num ' + cls + '">' + i + '</div>';
        }
        bodyHtml =
          '<div class="asa-pack-slots" data-pin-item="1" aria-hidden="true">' + cells + '</div>' +
          '<div class="asa-sla-bar-card" data-pin-item="2">' +
            '<div class="asa-sla-row"><span>' + escapeHtml(pack.reviewLbl) + '</span><span class="asa-num">5 / 10</span></div>' +
            '<div class="asa-sla-track"><div class="asa-sla-fill asa-sla-fill-optic" style="width:50%"></div></div>' +
          '</div>' +
          '<div class="asa-sla-bar-card" data-pin-item="3">' +
            '<div class="asa-sla-row"><span>' + escapeHtml(pack.repairLbl) + '</span><span class="asa-num">5 / 10</span></div>' +
            '<div class="asa-sla-track"><div class="asa-sla-fill asa-sla-fill-warn" style="width:50%"></div></div>' +
          '</div>';
      } else {
        bodyHtml =
          '<div class="asa-cycle-track" data-pin-item="1">' +
            pack.nodeLbls.map(function (lbl, idx) {
              return '<div class="asa-cycle-node ' + (idx === 4 ? 'is-summary' : '') + '" data-pin-item="2">' + escapeHtml(lbl) + '</div>';
            }).join('') +
          '</div>' +
          '<div class="asa-sla-bar-card">' +
            '<div class="asa-sla-row"><span>Core · M1 · M2</span><span class="asa-num">1 → 5</span></div>' +
            '<div class="asa-sla-track"><div class="asa-sla-fill asa-sla-fill-optic" style="width:100%"></div></div>' +
          '</div>' +
          '<p class="asa-loop-foot-note" data-pin-item="3" style="margin:14px 0 0;font-size:var(--asa-text-xs);color:var(--asa-ink-2)">' + escapeHtml(pack.foot) + '</p>';
      }

      var pinLabels = (LOOP_PINS[state.loopTab] || LOOP_PINS.report)[state.uiLang] ||
                      (LOOP_PINS[state.loopTab] || LOOP_PINS.report)['zh-Hant'];
      var pinsHtml = pinLabels.map(function (label, idx) {
        var posCls = 'asa-loop-pin-pin' + (idx + 1);
        return '<button type="button" class="asa-loop-pin ' + posCls + ' asa-glass-regular asa-pressable" data-glass-interactive data-parallax-depth="0.16" data-pin-target="' + (idx + 1) + '" aria-label="' + escapeHtml(label) + '">' +
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s-7-7.27-7-12a7 7 0 0 1 14 0c0 4.73-7 12-7 12z"/><circle cx="12" cy="9" r="2.6"/></svg>' +
          '<span>' + escapeHtml(label) + '</span>' +
        '</button>';
      }).join('');

      stageEl.innerHTML =
        '<div class="asa-loop-paper-bg" aria-hidden="true">' +
          '<img src="shared/assets/loop-paper-art.png" alt="" loading="lazy" width="1152" height="864">' +
        '</div>' +
        '<div class="asa-loop-paper-sheet">' + head + bodyHtml + '</div>' +
        pinsHtml;
    }

    positionLoopSlider();
    if (window.ASAMotion && typeof window.ASAMotion.refreshTabs === 'function') {
      try { window.ASAMotion.refreshTabs(); } catch (_) {}
    }
  }

  function positionLoopSlider() {
    var slider = document.getElementById('asa-loop-slider');
    var activeTab = document.querySelector('.asa-loop-tab.is-active');
    if (!slider || !activeTab) return;
    slider.style.width = activeTab.offsetWidth + 'px';
    slider.style.height = activeTab.offsetHeight + 'px';
    slider.style.transform = 'translate3d(' + activeTab.offsetLeft + 'px, ' + activeTab.offsetTop + 'px, 0)';
  }

  function renderTutors() {
    var grid = document.getElementById('asa-tutors-grid');
    if (!grid) return;
    var shieldSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3l7 3v5c0 4.8-3 8.4-7 10-4-1.6-7-5.2-7-10V6l7-3z"/><path d="M9.5 12.5l1.8 1.8 3.5-3.8"/></svg>';
    var onlineSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';

    grid.innerHTML = TUTORS.map(function (tu, idx) {
      var name = tu.name[state.uiLang] || tu.name['zh-Hant'];
      var principle = tu.principle[state.uiLang] || tu.principle['zh-Hant'];
      var spoken = tu.spoken[state.uiLang] || tu.spoken['zh-Hant'];
      var avatar = tu.avatar || '';
      var trackTags = tu.tracks.map(function (tr) {
        var cls = tr === 'Core' ? 'asa-tag-core' : (tr === 'M1' ? 'asa-tag-m1' : 'asa-tag-m2');
        return '<span class="asa-track-tag ' + cls + '">' + escapeHtml(trackLabel(tr)) + '</span>';
      }).join('');
      var moiTags = tu.moi.map(function (m) {
        return '<span class="asa-track-tag asa-tag-neutral asa-num">' + escapeHtml(m) + '</span>';
      }).join('');
      var scrcPill = tu.scrc
        ? '<span class="asa-track-tag asa-tag-ok">' + shieldSvg + '<span>' + escapeHtml(t('scrc_yes')) + '</span></span>'
        : '<span class="asa-track-tag asa-tag-optic">' + onlineSvg + '<span>' + escapeHtml(t('scrc_no')) + '</span></span>';

      return '<article class="asa-tutor-card asa-glass-regular" data-tutor-card data-glass-interactive data-tutor-card-code="' + escapeHtml(tu.code) + '">' +
        '<div class="asa-tutor-portrait-wrap">' +
          (avatar
            ? '<img class="asa-tutor-portrait" src="' + escapeHtml(avatar) + '" alt="' + escapeHtml(name) + '" loading="lazy" width="800" height="800">'
            : '') +
          '<button type="button" class="asa-tutor-id-btn asa-pressable" data-tutor-code="' + escapeHtml(tu.code) + '" aria-label="' + escapeHtml(t('verify_click_aria') + tu.code) + '">' +
            '<span class="asa-live-dot asa-status-dot-live" aria-hidden="true"></span>' +
            '<span>' + escapeHtml(tu.code) + '</span>' +
          '</button>' +
          '<div class="asa-tutor-stamp-slot" data-stamp-slot></div>' +
        '</div>' +
        '<div class="asa-tutor-body">' +
          '<h3 class="asa-tutor-name">' + escapeHtml(name) + '</h3>' +
          '<div class="asa-tutor-chips">' + trackTags + moiTags + '</div>' +
          '<p class="asa-tutor-principle">' + escapeHtml(principle) + '</p>' +
          '<div class="asa-tutor-foot">' +
            '<span>' + escapeHtml(t('spoken_label') + spoken) + '</span>' +
            scrcPill +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    // motion-engine.js binds [data-glass-interactive] via event delegation,
    // so the legacy bindTutorTilt() is intentionally NOT called here.
  }

  function runTutorVerification(rawCode) {
    var input = document.getElementById('verify-input');
    var result = document.getElementById('verify-result');
    var scan = document.getElementById('verify-scan');
    if (!result) return;

    var code = String(rawCode != null ? rawCode : (input ? input.value : '')).trim().toUpperCase();
    if (input) input.value = code;

    if (scan) {
      scan.classList.remove('asa-scan-line');
      void scan.offsetWidth;
      scan.classList.add('asa-scan-line');
    }

    var delay = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320;
    setTimeout(function () {
      result.hidden = false;
      result.className = 'asa-verify-result';
      if (!code.startsWith('ASA-T-')) {
        result.classList.add('asa-verify-err-card');
        result.innerHTML =
          '<strong>' + escapeHtml(t('verify_format_err_title')) + '</strong>' +
          '<div>' + escapeHtml(t('verify_format_err_body')) + '</div>';
        return;
      }

      var hit = null;
      for (var i = 0; i < TUTORS.length; i++) {
        if (TUTORS[i].code === code) { hit = TUTORS[i]; break; }
      }

      if (!hit) {
        result.classList.add('asa-verify-err-card');
        result.innerHTML =
          '<strong>' + escapeHtml(t('verify_not_found_title')) + '</strong>' +
          '<div>' + escapeHtml(fmt(t('verify_not_found_body'), { code: code })) + '</div>';
        return;
      }

      var name = hit.name[state.uiLang] || hit.name['zh-Hant'];
      var subjects = hit.tracks.map(trackLabel).join(' / ');
      var moi = hit.moi.join(' / ');
      var scrcText = hit.scrc ? t('scrc_yes') : t('scrc_no');

      result.classList.add('asa-verify-ok-card');
      result.innerHTML =
        '<div class="asa-verify-ok-info">' +
          '<strong>' + escapeHtml(t('verify_ok_title')) + ' · ' + escapeHtml(hit.code) + '</strong>' +
          '<div class="asa-verify-ok-meta">' + escapeHtml(name) + ' · ' + escapeHtml(t('verify_meta_subjects') + subjects) + ' · ' + escapeHtml(t('verify_meta_moi') + moi) + ' · ' + escapeHtml(t('verify_meta_status') + scrcText) + '</div>' +
          '<p class="asa-verify-pdpo-line">' + escapeHtml(t('verify_pdpo_note')) + '</p>' +
        '</div>' +
        '<div class="asa-official-seal asa-stamp-anim" aria-hidden="true">' +
          '<span>' + escapeHtml(t('verify_seal_top')) + '</span>' +
          '<span>' + escapeHtml(t('verify_seal_bot')) + '</span>' +
        '</div>';

      // Trigger holographic emerald sweep + bounce stamp on the matching tutor card
      var matchingCard = document.querySelector('[data-tutor-card-code="' + hit.code + '"]');
      if (matchingCard && window.ASAMotion && typeof window.ASAMotion.triggerStamp === 'function') {
        try { window.ASAMotion.triggerStamp(matchingCard, { code: hit.code, label: t('verify_stamp_label') }); } catch (_) {}
      }
    }, delay);
  }

  /* ── Sync UI Language & Decoupled MOI ── */
  function syncMoiButtons() {
    document.querySelectorAll('.asa-moi-btn[data-moi-scope="hero"]').forEach(function (btn) {
      var active = btn.getAttribute('data-moi') === state.moi;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    ['inline-moi', 'modal-moi'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = state.moi;
    });
  }

  function syncThemeControls() {
    document.querySelectorAll('[data-theme-opt]').forEach(function (btn) {
      var active = btn.getAttribute('data-theme-opt') === state.theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('[data-appearance-opt]').forEach(function (btn) {
      var active = btn.getAttribute('data-appearance-opt') === state.appearance;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    // Sync #asa-mode-toggle pill button (light <-> dark)
    var modeToggle = document.getElementById('asa-mode-toggle');
    if (modeToggle) {
      var isDark = state.appearance === 'dark';
      modeToggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      var labelEl = modeToggle.querySelector('.asa-mode-label');
      if (labelEl) {
        labelEl.textContent = t(isDark ? 'mode_to_light' : 'mode_to_dark');
      }
    }
  }

  function applyUiText() {
    document.title = t('page_title');

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (k) el.textContent = t(k);
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-aria');
      if (k) el.setAttribute('aria-label', t(k));
    });

    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-ph');
      if (k) el.setAttribute('placeholder', t(k));
    });

    document.querySelectorAll('.asa-lang-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-lang') === state.uiLang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    var heroState = populateGradeTrack(
      document.getElementById('hero-grade'),
      document.getElementById('hero-track'),
      document.getElementById('hero-grade-fallback-note'),
      state.heroGrade,
      state.heroTrack,
      false
    );
    state.heroGrade = heroState.grade;
    state.heroTrack = heroState.track;

    ['inline', 'modal'].forEach(function (prefix) {
      var gEl = document.getElementById(prefix + '-grade');
      var tEl = document.getElementById(prefix + '-track');
      var hEl = document.getElementById(prefix + '-grade-hint');
      populateGradeTrack(gEl, tEl, hEl, gEl && gEl.value ? gEl.value : state.heroGrade, tEl && tEl.value ? tEl.value : state.heroTrack, false);
      populateSpokenSelect(document.getElementById(prefix + '-spoken'));
    });

    updateCoverageBadge();
    renderLoopPanel();
    renderTutors();
    updateModalCopyForMode();
    syncMoiButtons();
    syncThemeControls();
    positionNavIndicator();

    // If a verify result is already displayed, re-render cleanly in the new UI language
    var verifyRes = document.getElementById('verify-result');
    var verifyInp = document.getElementById('verify-input');
    if (verifyRes && !verifyRes.hidden && verifyInp && verifyInp.value.trim()) {
      runTutorVerification(verifyInp.value.trim());
    }
  }

  function setUiLang(lang) {
    if (VALID_LANGS.indexOf(lang) === -1) return;
    // Clear any stale toast so previous-language notifications never linger
    clearToast();
    // STRICT DECOUPLING: ONLY update uiLang — never mutate moi!
    savePrefs({ uiLang: lang });
    applyUiText();
    if (hubInstance && typeof hubInstance.setUiLang === 'function') {
      hubInstance.setUiLang(lang);
    }
  }

  function setMoi(moi) {
    if (VALID_MOIS.indexOf(moi) === -1) return;
    // STRICT DECOUPLING: ONLY update moi — never mutate uiLang!
    savePrefs({ moi: moi });
    syncMoiButtons();
    if (hubInstance && typeof hubInstance.setMoi === 'function') {
      hubInstance.setMoi(moi);
    }
  }

  function setTheme(theme) {
    if (VALID_THEMES.indexOf(theme) === -1) return;
    savePrefs({ theme: theme });
    syncThemeControls();
    var labelKey = theme === 'botanical-paper' ? 'theme_botanical' : (theme === 'aqua-prism' ? 'theme_aqua' : 'theme_default');
    showToast(fmt(t('toast_theme_applied'), { name: t(labelKey) }));
  }

  function setAppearance(appearance) {
    if (VALID_APPEARANCES.indexOf(appearance) === -1) return;
    savePrefs({ appearance: appearance });
    syncThemeControls();
    showToast(fmt(t('toast_appearance_applied'), { mode: t(appearance === 'dark' ? 'appearance_dark' : 'appearance_light') }));
  }

  /* ── Booking / Notify Modal ── */
  function updateModalCopyForMode() {
    var titleEl = document.getElementById('modal-title');
    var subEl = document.getElementById('modal-subtitle');
    var submitEl = document.getElementById('modal-submit-btn');
    var tagEl = document.getElementById('modal-tag');
    if (tagEl) tagEl.value = state.modalMode;
    if (state.modalMode === 'notify_cases') {
      if (titleEl) titleEl.textContent = t('modal_title_cases');
      if (subEl) subEl.textContent = t('modal_sub_cases');
      if (submitEl) submitEl.textContent = t('btn_submit_notify');
    } else if (state.modalMode === 'notify_tuition') {
      if (titleEl) titleEl.textContent = t('modal_title_tuition');
      if (subEl) subEl.textContent = t('modal_sub_tuition');
      if (submitEl) submitEl.textContent = t('btn_submit_notify');
    } else {
      if (titleEl) titleEl.textContent = t('modal_title_trial');
      if (subEl) subEl.textContent = t('modal_sub_trial');
      if (submitEl) submitEl.textContent = t('btn_submit_modal');
    }
  }

  function openBookModal(modeOrCtx, extraCtx) {
    var mode = 'trial_booking';
    var ctx = null;
    if (typeof modeOrCtx === 'string') {
      mode = modeOrCtx;
      ctx = extraCtx || null;
    } else if (modeOrCtx && typeof modeOrCtx === 'object') {
      ctx = modeOrCtx;
      mode = ctx.tag || 'trial_booking';
    }

    state.modalMode = mode;
    updateModalCopyForMode();

    var backdrop = document.getElementById('asa-book-modal');
    var form = document.getElementById('modal-lead-form');
    var ok = document.getElementById('modal-lead-success');
    var err = document.getElementById('modal-error');
    if (!backdrop) return;

    lastFocusedEl = document.activeElement;
    if (form) form.hidden = false;
    if (ok) ok.hidden = true;
    if (err) err.hidden = true;

    var g = (ctx && ctx.grade && GRADES.some(function (r) { return r.value === ctx.grade; })) ? ctx.grade : state.heroGrade;
    var tr = (ctx && ctx.track) ? ctx.track : state.heroTrack;
    populateGradeTrack(
      document.getElementById('modal-grade'),
      document.getElementById('modal-track'),
      document.getElementById('modal-grade-hint'),
      g,
      tr,
      false
    );

    var moiEl = document.getElementById('modal-moi');
    if (moiEl) moiEl.value = (ctx && ctx.moi && VALID_MOIS.indexOf(ctx.moi) >= 0) ? ctx.moi : state.moi;

    var noteEl = document.getElementById('modal-note');
    if (noteEl && ctx) {
      if (ctx.note) noteEl.value = ctx.note;
      else if (ctx.plan) noteEl.value = ctx.plan;
      else if (ctx.summary) noteEl.value = ctx.summary;
    } else if (noteEl) {
      noteEl.value = '';
    }

    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';

    var firstInput = document.getElementById('modal-name');
    if (firstInput) setTimeout(function () { firstInput.focus(); }, 40);
  }

  function closeBookModal() {
    var backdrop = document.getElementById('asa-book-modal');
    if (!backdrop || backdrop.hidden) return;
    backdrop.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  function handleLeadSubmit(e) {
    e.preventDefault();
    var form = e.currentTarget;
    var prefix = form.getAttribute('data-form-prefix') || 'inline';
    var nameEl = document.getElementById(prefix + '-name');
    var contactEl = document.getElementById(prefix + '-contact');
    var gradeEl = document.getElementById(prefix + '-grade');
    var trackEl = document.getElementById(prefix + '-track');
    var moiEl = document.getElementById(prefix + '-moi');
    var spokenEl = document.getElementById(prefix + '-spoken');
    var noteEl = document.getElementById(prefix + '-note');
    var tagEl = document.getElementById(prefix + '-tag');
    var errEl = document.getElementById(prefix + '-error');
    var okEl = document.getElementById(prefix + '-lead-success');

    var name = (nameEl && nameEl.value || '').trim();
    var contact = (contactEl && contactEl.value || '').trim();
    if (!name || !contact) {
      if (errEl) {
        errEl.textContent = t('form_err_required');
        errEl.hidden = false;
      }
      if (!name && nameEl) nameEl.focus();
      else if (contactEl) contactEl.focus();
      return;
    }

    if (errEl) errEl.hidden = true;
    var tag = (tagEl && tagEl.value) || 'trial_booking';
    var grade = (gradeEl && gradeEl.value) || 'S4';
    var subject = (trackEl && trackEl.value) || 'Core';
    var moi = (moiEl && moiEl.value) || state.moi;
    var spoken = (spokenEl && spokenEl.value) || (state.uiLang === 'en' ? 'Cantonese' : '粵語');
    var note = (noteEl && noteEl.value || '').trim();

    var record = persistLead({
      name: name,
      contact: contact,
      grade: grade,
      subject: subject,
      moi: moi,
      spoken: spoken,
      note: note,
      tag: tag
    });

    form.hidden = true;
    if (okEl) {
      okEl.hidden = false;
      var meta = fmt(t('lead_ok_meta'), {
        grade: gradeLabel(grade),
        subject: trackLabel(subject),
        moi: moi,
        spoken: spoken
      });
      var tagLabel = (dict().tag_label_map && dict().tag_label_map[tag]) || tag;
      okEl.innerHTML =
        '<h3>' + escapeHtml(t('lead_ok_title')) + '</h3>' +
        '<p>' + escapeHtml(fmt(t('lead_ok_body'), { id: record && record.id ? record.id : 'LOCAL' })) + '</p>' +
        '<p><strong>' + escapeHtml(tagLabel) + '</strong> · ' + escapeHtml(meta) + '</p>' +
        '<div class="asa-lead-success-actions">' +
          '<a class="asa-btn asa-btn-brand asa-pressable" href="platform/index.html">' + escapeHtml(t('btn_enter_platform')) + '</a>' +
          '<button type="button" class="asa-btn asa-btn-outline asa-pressable" data-reset-lead="' + escapeHtml(prefix) + '">' + escapeHtml(t('lead_ok_again')) + '</button>' +
        '</div>';
    }
  }

  /* ── Pointer Effects (Fine pointer only) ── */
  // bindTutorTilt() is intentionally removed — motion-engine.js binds
  // [data-glass-interactive] via event delegation and sets --mx / --my /
  // --rx / --ry on every glass card including tutor cards.

  function bindHeroParallax() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var hero = document.getElementById('hero');
    var canvas = hero ? hero.querySelector('[data-hero-canvas]') : null;
    if (!hero || !canvas) return;

    hero.addEventListener('pointermove', function (ev) {
      var rect = hero.getBoundingClientRect();
      var dx = ((ev.clientX - rect.left) / rect.width - 0.5) * -12;
      var dy = ((ev.clientY - rect.top) / rect.height - 0.5) * -12;
      canvas.style.setProperty('--asa-parallax-x', Math.max(-6, Math.min(6, dx)).toFixed(1) + 'px');
      canvas.style.setProperty('--asa-parallax-y', Math.max(-6, Math.min(6, dy)).toFixed(1) + 'px');
    });
    hero.addEventListener('pointerleave', function () {
      canvas.style.setProperty('--asa-parallax-x', '0px');
      canvas.style.setProperty('--asa-parallax-y', '0px');
    });
  }

  /* ── Safe Zero-Blank Scroll Reveal (tokens.css §6) ── */
  function initSafeReveal() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll('.asa-reveal'));
    if (!nodes.length) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof window.IntersectionObserver !== 'function') {
      nodes.forEach(function (n) { n.setAttribute('data-reveal-state', 'visible'); });
      return;
    }

    document.documentElement.classList.add('js-motion-ready');
    var vh = window.innerHeight || 900;
    var pending = [];

    nodes.forEach(function (n) {
      var rect = n.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        n.setAttribute('data-reveal-state', 'visible');
      } else {
        n.setAttribute('data-reveal-state', 'pending');
        pending.push(n);
      }
    });

    if (!pending.length) return;

    var revealNode = function (el) {
      el.setAttribute('data-reveal-state', 'visible');
      el.classList.add('is-visible');
    };

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          revealNode(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px 40px 0px' });

    pending.forEach(function (el) { io.observe(el); });

    var sweep = function () {
      var h = window.innerHeight || 900;
      pending.forEach(function (el) {
        if (el.getAttribute('data-reveal-state') === 'pending') {
          var r = el.getBoundingClientRect();
          if (r.top < h + 60) revealNode(el);
        }
      });
    };

    window.addEventListener('scroll', sweep, { passive: true });
    // Hard failsafe: release every remaining pending node after 1200ms
    setTimeout(function () {
      nodes.forEach(revealNode);
      io.disconnect();
    }, 1200);
  }

  /* ── Header Scroll State & Sliding Nav Indicator ── */
  function positionNavIndicator() {
    var indicator = document.getElementById('asa-nav-indicator');
    var active = document.querySelector('.asa-nav-link.is-active');
    if (!indicator || !active || active.offsetWidth === 0) {
      if (indicator) indicator.style.opacity = '0';
      return;
    }
    indicator.style.opacity = '1';
    indicator.style.width = active.offsetWidth + 'px';
    indicator.style.height = active.offsetHeight + 'px';
    indicator.style.transform = 'translate3d(' + active.offsetLeft + 'px, ' + active.offsetTop + 'px, 0)';
  }

  function initScrollSpy() {
    var header = document.getElementById('asa-header');
    var links = Array.prototype.slice.call(document.querySelectorAll('.asa-nav-link[data-section]'));
    var sections = links.map(function (a) {
      return document.getElementById(a.getAttribute('data-section'));
    }).filter(Boolean);

    var onScroll = function () {
      if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
      var scrollPos = window.scrollY + 120;
      var currentId = sections[0] ? sections[0].id : 'bank';
      sections.forEach(function (sec) {
        if (sec.offsetTop <= scrollPos) currentId = sec.id;
      });
      links.forEach(function (a) {
        a.classList.toggle('is-active', a.getAttribute('data-section') === currentId);
      });
      positionNavIndicator();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      positionNavIndicator();
      positionLoopSlider();
    }, { passive: true });
    onScroll();
  }

  /* ── Mount Question Hub (Subagent 2B contract) ── */
  function syncFromHub(hubState) {
    if (!hubState) return;
    if (hubState.moi && VALID_MOIS.indexOf(hubState.moi) >= 0 && hubState.moi !== state.moi) {
      savePrefs({ moi: hubState.moi });
      syncMoiButtons();
    }
    var totals = hubState.totals || null;
    if (totals && (totals.units_total || totals.questions_total)) {
      state.coverage.units = totals.units_total || state.coverage.units;
      state.coverage.questions = totals.questions_total || state.coverage.questions;
      updateCoverageBadge();
    } else if (hubState.totalUnits || hubState.totalQuestions) {
      if (hubState.totalUnits) state.coverage.units = hubState.totalUnits;
      if (hubState.totalQuestions) state.coverage.questions = hubState.totalQuestions;
      updateCoverageBadge();
    }
  }

  function mountQuestionHub() {
    var mountEl = document.getElementById('asa-question-hub-mount');
    if (!mountEl || !window.ASAQuestionHub || typeof window.ASAQuestionHub.mount !== 'function') {
      return;
    }
    hubInstance = window.ASAQuestionHub.mount(mountEl, {
      mode: 'public',
      dataBase: 'shared/data',
      uiLang: state.uiLang,
      moi: state.moi,
      initialGrade: 'ALL',
      initialTrack: 'ALL',
      onNavigateBook: function (ctx) {
        openBookModal('trial_booking', ctx);
      },
      onStateChange: syncFromHub
    });
  }

  /* ── Event Binding ── */
  function bindEvents() {
    // Language buttons
    document.querySelectorAll('.asa-lang-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setUiLang(btn.getAttribute('data-lang'));
      });
    });

    // Theme & Appearance controls (popover + mobile drawer + footer)
    document.querySelectorAll('[data-theme-opt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTheme(btn.getAttribute('data-theme-opt'));
      });
    });
    document.querySelectorAll('[data-appearance-opt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setAppearance(btn.getAttribute('data-appearance-opt'));
      });
    });

    // Theme popover toggle
    var themeBtn = document.getElementById('asa-theme-btn');
    var themePop = document.getElementById('asa-theme-popover');
    if (themeBtn && themePop) {
      themeBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var open = themePop.hidden;
        themePop.hidden = !open;
        themeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('click', function (ev) {
        if (!themePop.hidden && !themePop.contains(ev.target) && ev.target !== themeBtn) {
          themePop.hidden = true;
          themeBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // One-click Day/Night mode toggle pill button
    var modeToggle = document.getElementById('asa-mode-toggle');
    if (modeToggle) {
      modeToggle.addEventListener('click', function () {
        setAppearance(state.appearance === 'dark' ? 'light' : 'dark');
      });
    }

    // Mobile hamburger drawer
    var menuBtn = document.getElementById('asa-mobile-menu-btn');
    var menuDrawer = document.getElementById('asa-mobile-drawer');
    if (menuBtn && menuDrawer) {
      var closeDrawer = function () {
        menuDrawer.hidden = true;
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.setAttribute('aria-label', t('menu_open_aria'));
      };
      menuBtn.addEventListener('click', function () {
        var willOpen = menuDrawer.hidden;
        menuDrawer.hidden = !willOpen;
        menuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        menuBtn.setAttribute('aria-label', t(willOpen ? 'menu_close_aria' : 'menu_open_aria'));
      });
      menuDrawer.querySelectorAll('[data-mobile-close]').forEach(function (el) {
        el.addEventListener('click', closeDrawer);
      });
    }

    // Hero grade / track / MOI / submit
    var heroGrade = document.getElementById('hero-grade');
    var heroTrack = document.getElementById('hero-track');
    var heroNote = document.getElementById('hero-grade-fallback-note');
    if (heroGrade && heroTrack) {
      heroGrade.addEventListener('change', function () {
        var next = populateGradeTrack(heroGrade, heroTrack, heroNote, heroGrade.value, state.heroTrack, true);
        state.heroGrade = next.grade;
        state.heroTrack = next.track;
      });
      heroTrack.addEventListener('change', function () {
        state.heroTrack = heroTrack.value;
      });
    }

    document.querySelectorAll('.asa-moi-btn[data-moi-scope="hero"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMoi(btn.getAttribute('data-moi'));
      });
    });

    var heroForm = document.getElementById('hero-picker-form');
    if (heroForm) {
      heroForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (hubInstance && typeof hubInstance.setFilter === 'function') {
          hubInstance.setFilter({
            grade: state.heroGrade,
            track: state.heroTrack,
            moi: state.moi
          });
        }
        var bankEl = document.getElementById('bank');
        if (bankEl) bankEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    document.querySelectorAll('.asa-quick-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var qg = chip.getAttribute('data-qgrade') || 'S5';
        var qt = chip.getAttribute('data-qtrack') || 'Core';
        var qm = chip.getAttribute('data-qmoi') || 'CMI';
        var next = populateGradeTrack(heroGrade, heroTrack, heroNote, qg, qt, false);
        state.heroGrade = next.grade;
        state.heroTrack = next.track;
        setMoi(qm);
        if (hubInstance && typeof hubInstance.setFilter === 'function') {
          hubInstance.setFilter({ grade: qg, track: qt, moi: qm });
        }
        var bankEl = document.getElementById('bank');
        if (bankEl) bankEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // Closed-loop interactive tabs
    document.querySelectorAll('.asa-loop-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        state.loopTab = tab.getAttribute('data-loop-tab') || 'report';
        document.querySelectorAll('.asa-loop-tab').forEach(function (el) {
          var active = el === tab;
          el.classList.toggle('is-active', active);
          el.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        renderLoopPanel();
      });
    });

    // Delegated clicks (tutor ID badges, verify chips, booking triggers, reset lead)
    document.addEventListener('click', function (ev) {
      var tutorBtn = ev.target.closest('[data-tutor-code]');
      if (tutorBtn) {
        var code = tutorBtn.getAttribute('data-tutor-code');
        var consoleEl = document.getElementById('verify-console');
        var inp = document.getElementById('verify-input');
        if (inp) inp.value = code;
        if (consoleEl) consoleEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (inp) inp.focus({ preventScroll: true });
        runTutorVerification(code);
        showToast(fmt(t('toast_verify_filled'), { code: code }));
        return;
      }

      var vChip = ev.target.closest('[data-verify-code]');
      if (vChip) {
        var vCode = vChip.getAttribute('data-verify-code');
        var vInp = document.getElementById('verify-input');
        if (vInp) vInp.value = vCode;
        runTutorVerification(vCode);
        return;
      }

      var bookBtn = ev.target.closest('[data-open-book]');
      if (bookBtn) {
        var mode = bookBtn.getAttribute('data-open-book') || 'trial_booking';
        var planKey = bookBtn.getAttribute('data-tuition-plan-key') || '';
        var plan = planKey ? t(planKey) : '';
        openBookModal(mode, plan ? { plan: plan } : null);
        return;
      }

      var resetBtn = ev.target.closest('[data-reset-lead]');
      if (resetBtn) {
        var pfx = resetBtn.getAttribute('data-reset-lead');
        var f = document.getElementById(pfx + '-lead-form');
        var ok = document.getElementById(pfx + '-lead-success');
        if (f) { f.reset(); f.hidden = false; }
        if (ok) ok.hidden = true;
        return;
      }

      var loopPin = ev.target.closest('.asa-loop-pin[data-pin-target]');
      if (loopPin) {
        var targetId = loopPin.getAttribute('data-pin-target');
        var stage = document.getElementById('asa-loop-stage');
        if (stage) {
          stage.querySelectorAll('[data-pin-item]').forEach(function (el) {
            el.classList.toggle('is-highlighted', el.getAttribute('data-pin-item') === targetId);
          });
        }
        document.querySelectorAll('.asa-loop-pin').forEach(function (p) {
          p.classList.toggle('is-active', p === loopPin);
        });
        return;
      }
    });

    // Verify form submit
    var verifyForm = document.getElementById('verify-form');
    if (verifyForm) {
      verifyForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        runTutorVerification();
      });
    }

    // Inline & Modal forms grade/track coupling + submit
    ['inline', 'modal'].forEach(function (prefix) {
      var gEl = document.getElementById(prefix + '-grade');
      var tEl = document.getElementById(prefix + '-track');
      var hEl = document.getElementById(prefix + '-grade-hint');
      var fEl = document.getElementById(prefix + '-lead-form');
      if (gEl && tEl) {
        gEl.addEventListener('change', function () {
          populateGradeTrack(gEl, tEl, hEl, gEl.value, tEl.value, true);
        });
      }
      if (fEl) {
        fEl.addEventListener('submit', handleLeadSubmit);
      }
    });

    // Modal close handlers + Escape key
    var modalClose = document.getElementById('modal-close-btn');
    var modalBackdrop = document.getElementById('asa-book-modal');
    if (modalClose) modalClose.addEventListener('click', closeBookModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', function (ev) {
        if (ev.target === modalBackdrop) closeBookModal();
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        closeBookModal();
        if (themePop && !themePop.hidden) {
          themePop.hidden = true;
          if (themeBtn) themeBtn.setAttribute('aria-expanded', 'false');
        }
        return;
      }
      if (ev.key === 'Tab' && modalBackdrop && !modalBackdrop.hidden) {
        var focusables = Array.prototype.slice.call(
          modalBackdrop.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
        ).filter(function (el) { return el.offsetParent !== null; });
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    });

    // Copy WeChat ID
    var copyBtn = document.getElementById('copy-wechat-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(SITE_CONFIG.wechatId).then(function () {
            showToast(t('toast_wechat_ok'));
          }).catch(function () {
            showToast(t('toast_wechat_fail'));
          });
        } else {
          showToast(t('toast_wechat_fail'));
        }
      });
    }
  }

  /* ── Subscribe to ASAStore external changes ── */
  function bindStoreSubscription() {
    if (!window.ASAStore || typeof window.ASAStore.subscribe !== 'function') return;
    window.ASAStore.subscribe('prefs', function (nextPrefs) {
      if (!nextPrefs) return;
      var uiChanged = nextPrefs.uiLang && nextPrefs.uiLang !== state.uiLang;
      var moiChanged = nextPrefs.moi && nextPrefs.moi !== state.moi;
      var themeChanged = nextPrefs.theme && nextPrefs.theme !== state.theme;
      var appChanged = nextPrefs.appearance && nextPrefs.appearance !== state.appearance;
      if (uiChanged) state.uiLang = nextPrefs.uiLang;
      if (moiChanged) state.moi = nextPrefs.moi;
      if (themeChanged) state.theme = nextPrefs.theme;
      if (appChanged) state.appearance = nextPrefs.appearance;
      if (uiChanged) applyUiText();
      else {
        if (moiChanged) syncMoiButtons();
        if (themeChanged || appChanged) syncThemeControls();
      }
    });
  }

  function init() {
    var prefs = getStoredPrefs();
    state.uiLang = prefs.uiLang;
    state.moi = prefs.moi;
    state.theme = prefs.theme;
    state.appearance = prefs.appearance;
    applyHtmlAttributes(prefs);

    var waLink = document.getElementById('footer-wa-link');
    if (waLink) waLink.setAttribute('href', 'https://wa.me/' + SITE_CONFIG.whatsappNumber);

    bindEvents();
    applyUiText();
    initSafeReveal();
    initScrollSpy();
    bindHeroParallax();
    mountQuestionHub();
    bindStoreSubscription();

    // Ensure sliding indicators settle once fonts/layout finish painting
    requestAnimationFrame(function () {
      positionNavIndicator();
      positionLoopSlider();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
