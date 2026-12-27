/**
 * ASA 知星數理（AstraSight Academy）純原生數學排版渲染器
 * 零外部 CDN 依賴 · 零 Raw LaTeX · 嚴格 HTML 轉義（防 XSS）· 相容瀏覽器與 Node.js CommonJS
 *
 * 對應數據標記規範：ASA-Math v1（詳見 docs/DATA_CONTRACT.md）
 * 掛載全域物件：window.ASAMath（瀏覽器）/ module.exports（Node.js）
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module && typeof module.exports === "object") {
    module.exports = api;
  }
  if (typeof root === "object" && root) {
    root.ASAMath = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function () {
  "use strict";

  var VERSION = "1.0.0";
  var MARKUP_VERSION = "ASA-Math v1";
  var STYLE_ID = "asa-math-render-styles";

  var ALLOWED_TAGS = {
    f: true,
    r: true,
    rn: true,
    sup: true,
    sub: true,
    ncr: true,
    vec: true,
    b: true,
    bar: true,
    over: true,
    arc: true,
    hat: true,
    int: true,
    sum: true,
    lim: true,
    eval: true,
    mat: true,
    det: true,
    aug: true,
    cases: true,
  };

  var TAG_OPEN_RE = /^\[\[(f|r|rn|sup|sub|ncr|vec|b|bar|over|arc|hat|int|sum|lim|eval|mat|det|aug|cases):/;
  var RAW_LATEX_RE = /\\[a-zA-Z]+|\$\$|\$|\\begin\{|\\end\{|(?:d|t|c)?frac\{|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/;
  var MARK_BADGE_RE = /\[(\d+(?:M|A|FT|P)(?:\+\d+(?:M|A|FT|P))*)\]/g;

  var CSS_CLASSES = [
    "asa-math",
    "asa-math-block",
    "asa-math-line",
    "asa-frac",
    "asa-frac-num",
    "asa-frac-den",
    "asa-sqrt",
    "asa-sqrt-idx",
    "asa-sqrt-sign",
    "asa-sqrt-body",
    "asa-sup",
    "asa-sub",
    "asa-ncr",
    "asa-ncr-body",
    "asa-vec",
    "asa-vec-arrow",
    "asa-b",
    "asa-bar",
    "asa-over",
    "asa-arc",
    "asa-arc-svg",
    "asa-hat",
    "asa-op",
    "asa-op-sym",
    "asa-op-lim",
    "asa-lim",
    "asa-lim-sub",
    "asa-eval",
    "asa-eval-bar",
    "asa-matrix",
    "asa-det",
    "asa-aug",
    "asa-mat-grid",
    "asa-mat-cell",
    "asa-mat-split",
    "asa-cases",
    "asa-cases-brace",
    "asa-cases-grid",
    "asa-cases-expr",
    "asa-cases-cond",
    "asa-mark-badge",
    "asa-steps",
    "asa-step",
    "asa-step-num",
    "asa-step-body",
  ];

  var CSS_TEXT = [
    ".asa-math{font-family:var(--asa-font-math,'Cambria Math','STIX Two Math','Times New Roman',Georgia,serif);line-height:1.65;color:inherit;word-break:break-word}",
    ".asa-math-block{display:flex;flex-direction:column;gap:.28em}",
    ".asa-math-line{display:block}",
    ".asa-frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 .16em;line-height:1.15;font-size:.92em}",
    ".asa-frac-num,.asa-frac-den{display:block;padding:0 .22em;text-align:center}",
    ".asa-frac-num{border-bottom:1.25px solid currentColor;padding-bottom:.08em}",
    ".asa-frac-den{padding-top:.1em}",
    ".asa-frac .asa-frac{font-size:.86em}",
    ".asa-sqrt{display:inline-flex;align-items:stretch;vertical-align:middle;margin:0 .08em}",
    ".asa-sqrt-idx{font-size:.66em;line-height:1;align-self:flex-start;margin-right:-.18em;padding-top:.05em}",
    ".asa-sqrt-sign{width:.62em;min-width:.55em;flex:0 0 auto;display:block;overflow:visible}",
    ".asa-sqrt-body{border-top:1.25px solid currentColor;padding:.05em .18em 0 .1em;line-height:1.25;display:inline-flex;align-items:center}",
    ".asa-sup,.asa-sub{font-size:.74em;line-height:0;position:relative;vertical-align:baseline}",
    ".asa-sup{top:-.46em}",
    ".asa-sub{bottom:-.22em}",
    ".asa-ncr{display:inline-flex;align-items:stretch;vertical-align:middle;margin:0 .12em;line-height:1.05}",
    ".asa-ncr::before,.asa-ncr::after{content:'';width:.32em;border:1.25px solid currentColor;border-radius:999px;flex:0 0 auto}",
    ".asa-ncr::before{border-right:0;border-top-right-radius:0;border-bottom-right-radius:0;margin-right:.06em}",
    ".asa-ncr::after{border-left:0;border-top-left-radius:0;border-bottom-left-radius:0;margin-left:.06em}",
    ".asa-ncr-body{display:inline-flex;flex-direction:column;align-items:center;font-size:.84em;padding:.05em .1em;gap:.08em}",
    ".asa-vec,.asa-bar,.asa-over,.asa-arc,.asa-hat{display:inline-flex;flex-direction:column;align-items:center;vertical-align:baseline;line-height:1.05;position:relative;padding-top:.12em}",
    ".asa-vec-arrow{width:100%;min-width:.75em;height:.34em;display:block;margin-bottom:-.1em}",
    ".asa-bar>.asa-bar-line,.asa-over>.asa-over-line{width:100%;height:0;border-top:1.2px solid currentColor;margin-bottom:.04em}",
    ".asa-arc-svg{width:100%;min-width:1em;height:.34em;display:block;margin-bottom:-.12em}",
    ".asa-hat::before{content:'^';font-size:.78em;line-height:.5;margin-bottom:-.08em;font-weight:700}",
    ".asa-b{font-weight:700;font-style:normal}",
    ".asa-op{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 .18em;line-height:1}",
    ".asa-op-sym{font-size:1.45em;line-height:.95}",
    ".asa-op-lim{font-size:.66em;line-height:1.1;white-space:nowrap}",
    ".asa-lim{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 .18em;line-height:1.05}",
    ".asa-lim-sub{font-size:.66em;line-height:1.1;white-space:nowrap}",
    ".asa-eval{display:inline-flex;align-items:stretch;vertical-align:middle;margin:0 .14em}",
    ".asa-eval-bar{display:inline-flex;flex-direction:column;justify-content:space-between;border-left:1.3px solid currentColor;padding-left:.18em;margin-left:.14em;font-size:.66em;line-height:1}",
    ".asa-matrix,.asa-det,.asa-aug{display:inline-flex;align-items:stretch;vertical-align:middle;margin:.12em .18em;position:relative}",
    ".asa-matrix::before,.asa-matrix::after,.asa-aug::before,.asa-aug::after{content:'';width:.34em;border:1.35px solid currentColor;flex:0 0 auto}",
    ".asa-matrix::before,.asa-aug::before{border-right:0;border-radius:.42em 0 0 .42em / 1.1em 0 0 1.1em}",
    ".asa-matrix::after,.asa-aug::after{border-left:0;border-radius:0 .42em .42em 0 / 0 1.1em 1.1em 0}",
    ".asa-det::before,.asa-det::after{content:'';width:0;border-left:1.35px solid currentColor;flex:0 0 auto}",
    ".asa-mat-grid{border-collapse:collapse;margin:0 .14em}",
    ".asa-mat-cell{padding:.12em .42em;text-align:center;vertical-align:middle;white-space:nowrap}",
    ".asa-mat-split{border-right:1.15px solid currentColor}",
    ".asa-cases{display:inline-flex;align-items:stretch;vertical-align:middle;margin:.12em .18em}",
    ".asa-cases-brace{width:.58em;flex:0 0 auto;display:block;overflow:visible}",
    ".asa-cases-grid{border-collapse:collapse;margin-left:.14em}",
    ".asa-cases-expr{padding:.1em .45em .1em .08em;text-align:left;vertical-align:middle}",
    ".asa-cases-cond{padding:.1em .12em .1em .3em;text-align:left;vertical-align:middle;white-space:nowrap}",
    ".asa-mark-badge{display:inline-block;font-family:var(--asa-font-mono,'JetBrains Mono','SFMono-Regular',Consolas,monospace);font-size:.76em;font-weight:600;padding:.06em .42em;border-radius:999px;border:1px solid var(--asa-math-badge-border,rgba(99,102,241,.35));background:var(--asa-math-badge-bg,rgba(99,102,241,.1));color:var(--asa-math-badge-fg,inherit);margin-left:.25em;vertical-align:middle;letter-spacing:.01em}",
    ".asa-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.65em}",
    ".asa-step{display:flex;align-items:flex-start;gap:.6em}",
    ".asa-step-num{flex:0 0 1.65em;height:1.65em;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:.8em;font-weight:600;border:1px solid var(--asa-border,rgba(148,163,184,.4));background:var(--asa-surface-alt,rgba(148,163,184,.12))}",
    ".asa-step-body{flex:1 1 auto;min-width:0}",
  ].join("\n");

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function hasTagOpenAt(s, pos) {
    if (s.charCodeAt(pos) !== 91 || s.charCodeAt(pos + 1) !== 91) {
      return null;
    }
    var m = TAG_OPEN_RE.exec(s.slice(pos, pos + 12));
    return m ? { tag: m[1], openLen: m[0].length } : null;
  }

  /**
   * Split string by `sep` only when nested ASA-Math tag depth is 0.
   */
  function splitTopLevel(s, sep) {
    var parts = [];
    var bufStart = 0;
    var depth = 0;
    var i = 0;
    var n = s.length;
    var sepLen = sep.length;
    while (i < n) {
      var open = hasTagOpenAt(s, i);
      if (open) {
        depth += 1;
        i += open.openLen;
        continue;
      }
      if (depth > 0 && s.charCodeAt(i) === 93 && s.charCodeAt(i + 1) === 93) {
        depth -= 1;
        i += 2;
        continue;
      }
      if (depth === 0 && s.slice(i, i + sepLen) === sep) {
        parts.push(s.slice(bufStart, i));
        i += sepLen;
        bufStart = i;
        continue;
      }
      i += 1;
    }
    parts.push(s.slice(bufStart));
    return parts;
  }

  /**
   * Render plain text segment (outside structured tags): strictly HTML-escape first,
   * then optionally wrap HKDSE marking badges like [1M], [1A], [2M].
   */
  function renderPlainSegment(seg, opts) {
    var safe = escapeHtml(seg);
    if (opts && opts.highlightMarks !== false) {
      safe = safe.replace(MARK_BADGE_RE, '<span class="asa-mark-badge">[$1]</span>');
    }
    return safe;
  }

  function renderMatrixTable(payload, splitIdx, opts) {
    var rows = splitTopLevel(payload, ";;");
    var htmlRows = [];
    for (var r = 0; r < rows.length; r += 1) {
      var rowStr = rows[r].trim();
      if (!rowStr) continue;
      var cols = splitTopLevel(rowStr, "&");
      var cells = [];
      for (var c = 0; c < cols.length; c += 1) {
        var cls = "asa-mat-cell";
        if (splitIdx > 0 && c === splitIdx - 1) {
          cls += " asa-mat-split";
        }
        cells.push('<td class="' + cls + '">' + renderNodes(cols[c].trim(), opts) + "</td>");
      }
      htmlRows.push("<tr>" + cells.join("") + "</tr>");
    }
    return '<table class="asa-mat-grid" role="presentation">' + htmlRows.join("") + "</table>";
  }

  function renderNode(tag, body, opts) {
    var parts;
    if (tag === "f") {
      parts = splitTopLevel(body, "¦");
      if (parts.length === 2) {
        return (
          '<span class="asa-frac">' +
          '<span class="asa-frac-num">' + renderNodes(parts[0].trim(), opts) + "</span>" +
          '<span class="asa-frac-den">' + renderNodes(parts[1].trim(), opts) + "</span>" +
          "</span>"
        );
      }
      return renderNodes(body, opts);
    }

    if (tag === "r") {
      return (
        '<span class="asa-sqrt">' +
        '<svg class="asa-sqrt-sign" viewBox="0 0 12 24" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M0.5 14.5 L3.2 12.6 L6.2 22.8 L11.5 1" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"/>' +
        "</svg>" +
        '<span class="asa-sqrt-body">' + renderNodes(body.trim(), opts) + "</span>" +
        "</span>"
      );
    }

    if (tag === "rn") {
      parts = splitTopLevel(body, "¦");
      if (parts.length === 2) {
        return (
          '<span class="asa-sqrt">' +
          '<sup class="asa-sqrt-idx">' + renderNodes(parts[0].trim(), opts) + "</sup>" +
          '<svg class="asa-sqrt-sign" viewBox="0 0 12 24" preserveAspectRatio="none" aria-hidden="true">' +
          '<path d="M0.5 14.5 L3.2 12.6 L6.2 22.8 L11.5 1" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"/>' +
          "</svg>" +
          '<span class="asa-sqrt-body">' + renderNodes(parts[1].trim(), opts) + "</span>" +
          "</span>"
        );
      }
      return renderNodes(body, opts);
    }

    if (tag === "sup") {
      return '<sup class="asa-sup">' + renderNodes(body.trim(), opts) + "</sup>";
    }

    if (tag === "sub") {
      return '<sub class="asa-sub">' + renderNodes(body.trim(), opts) + "</sub>";
    }

    if (tag === "ncr") {
      parts = splitTopLevel(body, "¦");
      if (parts.length === 2) {
        return (
          '<span class="asa-ncr"><span class="asa-ncr-body">' +
          "<span>" + renderNodes(parts[0].trim(), opts) + "</span>" +
          "<span>" + renderNodes(parts[1].trim(), opts) + "</span>" +
          "</span></span>"
        );
      }
      return renderNodes(body, opts);
    }

    if (tag === "vec") {
      return (
        '<span class="asa-vec">' +
        '<svg class="asa-vec-arrow" viewBox="0 0 24 6" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M1 3.5 H22 M18.5 1 L22.5 3.5 L18.5 5.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        "</svg>" +
        "<span>" + renderNodes(body.trim(), opts) + "</span>" +
        "</span>"
      );
    }

    if (tag === "b") {
      return '<strong class="asa-b">' + renderNodes(body.trim(), opts) + "</strong>";
    }

    if (tag === "bar") {
      return '<span class="asa-bar"><span class="asa-bar-line" aria-hidden="true"></span><span>' + renderNodes(body.trim(), opts) + "</span></span>";
    }

    if (tag === "over") {
      return '<span class="asa-over"><span class="asa-over-line" aria-hidden="true"></span><span>' + renderNodes(body.trim(), opts) + "</span></span>";
    }

    if (tag === "arc") {
      return (
        '<span class="asa-arc">' +
        '<svg class="asa-arc-svg" viewBox="0 0 24 7" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M1 6 Q12 0.2 23 6" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/>' +
        "</svg>" +
        "<span>" + renderNodes(body.trim(), opts) + "</span>" +
        "</span>"
      );
    }

    if (tag === "hat") {
      return '<span class="asa-hat">' + renderNodes(body.trim(), opts) + "</span>";
    }

    if (tag === "int" || tag === "sum") {
      parts = splitTopLevel(body, "¦");
      var sym = tag === "int" ? "∫" : "∑";
      var low = parts[0] ? parts[0].trim() : "";
      var up = parts[1] ? parts[1].trim() : "";
      var html = '<span class="asa-op">';
      if (up) {
        html += '<span class="asa-op-lim">' + renderNodes(up, opts) + "</span>";
      }
      html += '<span class="asa-op-sym" aria-hidden="true">' + sym + "</span>";
      if (low) {
        html += '<span class="asa-op-lim">' + renderNodes(low, opts) + "</span>";
      }
      html += "</span>";
      return html;
    }

    if (tag === "lim") {
      var cond = body.trim();
      return (
        '<span class="asa-lim"><span>lim</span>' +
        (cond ? '<span class="asa-lim-sub">' + renderNodes(cond, opts) + "</span>" : "") +
        "</span>"
      );
    }

    if (tag === "eval") {
      parts = splitTopLevel(body, "¦");
      if (parts.length === 3) {
        return (
          '<span class="asa-eval"><span>' + renderNodes(parts[0].trim(), opts) + "</span>" +
          '<span class="asa-eval-bar">' +
          "<span>" + (parts[2].trim() ? renderNodes(parts[2].trim(), opts) : "&nbsp;") + "</span>" +
          "<span>" + (parts[1].trim() ? renderNodes(parts[1].trim(), opts) : "&nbsp;") + "</span>" +
          "</span></span>"
        );
      }
      return renderNodes(body, opts);
    }

    if (tag === "mat") {
      return '<span class="asa-matrix">' + renderMatrixTable(body, 0, opts) + "</span>";
    }

    if (tag === "det") {
      return '<span class="asa-det">' + renderMatrixTable(body, 0, opts) + "</span>";
    }

    if (tag === "aug") {
      parts = splitTopLevel(body, "¦");
      if (parts.length === 2) {
        var splitCol = parseInt(parts[0].trim(), 10);
        if (isNaN(splitCol) || splitCol < 0) splitCol = 0;
        return '<span class="asa-aug">' + renderMatrixTable(parts[1], splitCol, opts) + "</span>";
      }
      return '<span class="asa-matrix">' + renderMatrixTable(body, 0, opts) + "</span>";
    }

    if (tag === "cases") {
      var cRows = splitTopLevel(body, ";;");
      var trs = [];
      for (var i = 0; i < cRows.length; i += 1) {
        var cr = cRows[i].trim();
        if (!cr) continue;
        var cCols = splitTopLevel(cr, "&");
        var expr = cCols[0] ? renderNodes(cCols[0].trim(), opts) : "";
        var rest = cCols.length > 1 ? renderNodes(cCols.slice(1).join(" , ").trim(), opts) : "";
        trs.push(
          '<tr><td class="asa-cases-expr">' + expr + "</td>" +
          (rest ? '<td class="asa-cases-cond">' + rest + "</td>" : "") +
          "</tr>"
        );
      }
      return (
        '<span class="asa-cases">' +
        '<svg class="asa-cases-brace" viewBox="0 0 12 40" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M11 1 C6 1 5.5 4 5.5 9 V15 C5.5 18 4 19.6 1 20 C4 20.4 5.5 22 5.5 25 V31 C5.5 36 6 39 11 39" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>' +
        "</svg>" +
        '<table class="asa-cases-grid" role="presentation">' + trs.join("") + "</table>" +
        "</span>"
      );
    }

    return renderPlainSegment(body, opts);
  }

  /**
   * Parse and render an ASA-Math v1 string (single line) to HTML-safe markup.
   */
  function renderNodes(input, opts) {
    if (!input) return "";
    var s = String(input);
    var out = "";
    var plainStart = 0;
    var i = 0;
    var n = s.length;

    while (i < n) {
      var open = hasTagOpenAt(s, i);
      if (open && ALLOWED_TAGS[open.tag]) {
        if (i > plainStart) {
          out += renderPlainSegment(s.slice(plainStart, i), opts);
        }
        var depth = 1;
        var j = i + open.openLen;
        while (j < n && depth > 0) {
          var nestedOpen = hasTagOpenAt(s, j);
          if (nestedOpen) {
            depth += 1;
            j += nestedOpen.openLen;
            continue;
          }
          if (s.charCodeAt(j) === 93 && s.charCodeAt(j + 1) === 93) {
            depth -= 1;
            if (depth === 0) break;
            j += 2;
            continue;
          }
          j += 1;
        }
        if (depth === 0) {
          var body = s.slice(i + open.openLen, j);
          out += renderNode(open.tag, body, opts);
          i = j + 2;
          plainStart = i;
          continue;
        }
        // Unclosed tag safety fallback: treat opener as plain escaped text
        out += renderPlainSegment(s.slice(i, i + open.openLen), opts);
        i += open.openLen;
        plainStart = i;
        continue;
      }
      i += 1;
    }

    if (plainStart < n) {
      out += renderPlainSegment(s.slice(plainStart), opts);
    }
    return out;
  }

  /**
   * Render ASA-Math v1 text into HTML. Multi-line text becomes <br>-separated lines
   * (or block divs when `options.block === true`).
   */
  function render(text, options) {
    if (text === null || text === undefined) return "";
    var opts = options || {};
    var normalized = String(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var lines = normalized.split("\n");
    if (opts.block) {
      var wrapped = lines
        .filter(function (ln) { return ln.trim() !== ""; })
        .map(function (ln) { return '<div class="asa-math-line">' + renderNodes(ln, opts) + "</div>"; })
        .join("");
      return '<div class="asa-math asa-math-block">' + wrapped + "</div>";
    }
    var joined = lines.map(function (ln) { return renderNodes(ln, opts); }).join("<br>");
    return opts.inline === true ? joined : '<span class="asa-math">' + joined + "</span>";
  }

  function renderInline(text, options) {
    var opts = Object.assign({}, options || {}, { inline: true, block: false });
    return render(text, opts);
  }

  function renderBlock(text, options) {
    var opts = Object.assign({}, options || {}, { block: true });
    return render(text, opts);
  }

  function renderSteps(steps, options) {
    if (!Array.isArray(steps) || steps.length === 0) return "";
    var opts = options || {};
    var items = steps.map(function (step, idx) {
      return (
        '<li class="asa-step">' +
        '<span class="asa-step-num" aria-hidden="true">' + (idx + 1) + "</span>" +
        '<div class="asa-step-body asa-math">' + renderInline(step, opts) + "</div>" +
        "</li>"
      );
    });
    return '<ol class="asa-steps">' + items.join("") + "</ol>";
  }

  function stripToPlain(text) {
    if (text === null || text === undefined) return "";
    var s = String(text);
    var out = "";
    var i = 0;
    var n = s.length;
    while (i < n) {
      var open = hasTagOpenAt(s, i);
      if (open && ALLOWED_TAGS[open.tag]) {
        var depth = 1;
        var j = i + open.openLen;
        while (j < n && depth > 0) {
          var nested = hasTagOpenAt(s, j);
          if (nested) {
            depth += 1;
            j += nested.openLen;
            continue;
          }
          if (s.charCodeAt(j) === 93 && s.charCodeAt(j + 1) === 93) {
            depth -= 1;
            if (depth === 0) break;
            j += 2;
            continue;
          }
          j += 1;
        }
        if (depth === 0) {
          var body = s.slice(i + open.openLen, j);
          var parts;
          switch (open.tag) {
            case "f":
              parts = splitTopLevel(body, "¦");
              if (parts.length === 2) {
                var num = stripToPlain(parts[0].trim());
                var den = stripToPlain(parts[1].trim());
                out += (/[+\- ]/.test(num) ? "(" + num + ")" : num) + "/" + (/[+\- ]/.test(den) ? "(" + den + ")" : den);
              } else {
                out += stripToPlain(body);
              }
              break;
            case "r":
              var rad = stripToPlain(body.trim());
              out += rad.length > 1 ? "√(" + rad + ")" : "√" + rad;
              break;
            case "rn":
              parts = splitTopLevel(body, "¦");
              out += parts.length === 2 ? stripToPlain(parts[0].trim()) + "√(" + stripToPlain(parts[1].trim()) + ")" : stripToPlain(body);
              break;
            case "sup":
              var sp = stripToPlain(body.trim());
              out += sp.length > 1 ? "^(" + sp + ")" : "^" + sp;
              break;
            case "sub":
              var sb = stripToPlain(body.trim());
              out += sb.length > 1 ? "_(" + sb + ")" : "_" + sb;
              break;
            case "ncr":
              parts = splitTopLevel(body, "¦");
              out += parts.length === 2 ? "C(" + stripToPlain(parts[0].trim()) + ", " + stripToPlain(parts[1].trim()) + ")" : stripToPlain(body);
              break;
            case "vec":
              out += stripToPlain(body.trim()) + "→";
              break;
            case "b":
            case "over":
            case "arc":
              out += stripToPlain(body.trim());
              break;
            case "bar":
              out += stripToPlain(body.trim()) + "\u0304";
              break;
            case "hat":
              out += stripToPlain(body.trim()) + "\u0302";
              break;
            case "int":
              parts = splitTopLevel(body, "¦");
              out += (parts[0] || parts[1]) ? "∫[" + stripToPlain((parts[0] || "").trim()) + "→" + stripToPlain((parts[1] || "").trim()) + "] " : "∫ ";
              break;
            case "sum":
              parts = splitTopLevel(body, "¦");
              out += (parts[0] || parts[1]) ? "∑(" + stripToPlain((parts[0] || "").trim()) + ".." + stripToPlain((parts[1] || "").trim()) + ") " : "∑ ";
              break;
            case "lim":
              out += "lim(" + stripToPlain(body.trim()) + ") ";
              break;
            case "eval":
              parts = splitTopLevel(body, "¦");
              out += parts.length === 3 ? "[" + stripToPlain(parts[0].trim()) + "]|" + stripToPlain(parts[1].trim()) + "^" + stripToPlain(parts[2].trim()) : stripToPlain(body);
              break;
            case "mat":
            case "det":
            case "aug":
              var payload = body;
              if (open.tag === "aug") {
                var ap = splitTopLevel(body, "¦");
                payload = ap.length === 2 ? ap[1] : body;
              }
              var rowTxts = splitTopLevel(payload, ";;")
                .map(function (rw) { return rw.trim(); })
                .filter(Boolean)
                .map(function (rw) {
                  return splitTopLevel(rw, "&").map(function (c) { return stripToPlain(c.trim()); }).join(", ");
                });
              out += open.tag === "det" ? "|" + rowTxts.join("; ") + "|" : "[" + rowTxts.join("; ") + "]";
              break;
            case "cases":
              var caseTxts = splitTopLevel(body, ";;")
                .map(function (rw) { return rw.trim(); })
                .filter(Boolean)
                .map(function (rw) {
                  return splitTopLevel(rw, "&").map(function (c) { return stripToPlain(c.trim()); }).join(", ");
                });
              out += "{ " + caseTxts.join("; ") + " }";
              break;
            default:
              out += stripToPlain(body);
          }
          i = j + 2;
          continue;
        }
      }
      out += s.charAt(i);
      i += 1;
    }
    return out.replace(/\s+/g, " ").trim();
  }

  function hasRawLatex(text) {
    if (text === null || text === undefined) return false;
    var s = String(text);
    return RAW_LATEX_RE.test(s);
  }

  function injectStyles(targetDoc) {
    var doc = targetDoc || (typeof document !== "undefined" ? document : null);
    if (!doc || typeof doc.getElementById !== "function") return false;
    if (doc.getElementById(STYLE_ID)) return true;
    var head = doc.head || doc.getElementsByTagName("head")[0];
    if (!head) return false;
    var el = doc.createElement("style");
    el.id = STYLE_ID;
    el.type = "text/css";
    el.textContent = CSS_TEXT;
    head.appendChild(el);
    return true;
  }

  return {
    VERSION: VERSION,
    MARKUP_VERSION: MARKUP_VERSION,
    STYLE_ID: STYLE_ID,
    CSS_TEXT: CSS_TEXT,
    CSS_CLASSES: CSS_CLASSES,
    escapeHtml: escapeHtml,
    render: render,
    renderInline: renderInline,
    renderBlock: renderBlock,
    renderSteps: renderSteps,
    stripToPlain: stripToPlain,
    hasRawLatex: hasRawLatex,
    injectStyles: injectStyles,
  };
});
