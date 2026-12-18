/* Study tools: the physics data booklet and a scientific calculator, summoned from the dock in the corner
 * (or with the keys b and c). On wide screens they are movable windows beside the question; on phones they
 * are bottom sheets, one at a time. Inside the split-view workspace (a modal dialog) they move into the dialog.
 * Needs booklet-data.js and calc.js; uses window.QApp (app.js) for KaTeX and the current question, if present.
 */
(function () {
  "use strict";
  var D = window.QBookletData, C = window.QCalc;
  if (!D || !C) return;

  var STORE = "qdb-tools";
  var narrowMQ = window.matchMedia ? window.matchMedia("(max-width: 899px)") : { matches: false, addEventListener: function () {} };
  var coarseMQ = window.matchMedia ? window.matchMedia("(pointer: coarse)") : { matches: false };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
  function esc(v) { return v == null ? "" : String(v).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

  // ---------------------------------------------------------------- saved state
  var S = { tab: "A", slOnly: false, tall: false, pos: {}, calc: {} };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE) || "{}");
    if (saved && typeof saved === "object") for (var sk in S) if (saved[sk] != null && typeof saved[sk] === typeof S[sk]) S[sk] = saved[sk];
  } catch (e) { /* storage unavailable */ }
  var CS = S.calc;
  if (CS.angle !== "rad") CS.angle = "deg";
  if (!CS.fmt || typeof CS.fmt !== "object" || ["norm", "fix", "sci"].indexOf(CS.fmt.kind) < 0) CS.fmt = { kind: "norm" };
  if (!CS.vars || typeof CS.vars !== "object") CS.vars = {};
  if (typeof CS.ans !== "number" || !isFinite(CS.ans)) CS.ans = 0;
  if (!Array.isArray(CS.hist)) CS.hist = [];
  CS.hist = CS.hist.filter(function (h) { return h && typeof h.expr === "string"; }).slice(-60);
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* ignore */ } }, 150);
  }

  // ---------------------------------------------------------------- KaTeX
  var katexP = null;
  function withKatex() {
    if (katexP) return katexP;
    if (window.QApp && window.QApp.loadKatex) katexP = window.QApp.loadKatex();
    else katexP = new Promise(function (resolve) {
      if (window.katex) { resolve(window.katex); return; }
      var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/katex/katex.min.css";
      document.head.appendChild(css);
      var sc = document.createElement("script"); sc.src = "vendor/katex/katex.min.js"; sc.async = true;
      sc.onload = function () { resolve(window.katex || null); }; sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
    return katexP;
  }
  // Placeholder now, KaTeX once loaded (see typeset)
  function tex(s, cls) { return "<span class=\"bk-tex" + (cls ? " " + cls : "") + "\" data-tex=\"" + esc(s) + "\">" + esc(s) + "</span>"; }
  function typeset(root) {
    var els = $$("[data-tex]", root);
    if (!els.length) return;
    withKatex().then(function (k) {
      if (BK && root === BK.panel && BK.jump) setTimeout(function () { if (BK.jump) jumpTo(BK.jump); BK.jump = null; }, 0);
      els.forEach(function (el) {
        var src = el.getAttribute("data-tex");
        el.removeAttribute("data-tex");
        if (!k) { el.classList.add("bk-raw"); return; }
        // \displaystyle: full-size fractions, as printed in the booklet
        try { el.innerHTML = k.renderToString((el.classList.contains("bk-small") ? "" : "\\displaystyle ") + src, { throwOnError: false, displayMode: false }); } catch (e) { el.classList.add("bk-raw"); }
      });
    });
  }

  // ---------------------------------------------------------------- panels and dock
  var panels = {}, dock = null, lastFocus = {};
  var ICON = {
    booklet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H11v17H5.5A1.5 1.5 0 0 1 4 18.5zM13 3h5.5A1.5 1.5 0 0 1 20 4.5v14a1.5 1.5 0 0 1-1.5 1.5H13z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 7h2.5M6.5 10h2.5M15 7h2.5M15 10h2.5" stroke="currentColor" stroke-width="1.6"/></svg>',
    calc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="7.5" y="5" width="9" height="4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 12.5h1M11.5 12.5h1M15 12.5h1M8 15.5h1M11.5 15.5h1M15 15.5h1M8 18.5h1M11.5 18.5h1M15 18.5h1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  var NAMES = { booklet: "Data booklet", calc: "Calculator" };

  function makeDock() {
    dock = document.createElement("div");
    dock.className = "tool-dock no-print";
    dock.setAttribute("role", "group");
    dock.setAttribute("aria-label", "Study tools");
    dock.innerHTML = ["booklet", "calc"].map(function (n) {
      return "<button type=\"button\" data-tool=\"" + n + "\" aria-expanded=\"false\" aria-controls=\"tool-" + n + "\" title=\"" +
        NAMES[n] + " (" + (n === "booklet" ? "b" : "c") + ")\">" + ICON[n] + "<span>" + (n === "booklet" ? "Booklet" : "Calculator") + "</span></button>";
    }).join("");
    dock.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-tool]");
      if (b) toggle(b.getAttribute("data-tool"), b);
    });
    document.body.appendChild(dock);
  }

  function shell(name) {
    var el = document.createElement("section");
    el.className = "tool-panel tool-" + name + " no-print";
    el.id = "tool-" + name;
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "false");
    el.setAttribute("aria-labelledby", "tool-" + name + "-title");
    var other = name === "booklet" ? "calc" : "booklet";
    el.innerHTML = "<header class=\"tool-head\"><h2 id=\"tool-" + name + "-title\" tabindex=\"-1\">" + NAMES[name] + "</h2>" +
      "<span class=\"tool-sub\"></span><span class=\"tool-acts\">" +
      "<button type=\"button\" data-act=\"swap\" title=\"" + NAMES[other] + "\">" + ICON[other] + "<span class=\"vh\">" + NAMES[other] + "</span></button>" +
      (name === "booklet" ? "<button type=\"button\" data-act=\"tall\" class=\"only-narrow\" aria-pressed=\"false\" title=\"Taller\"><span aria-hidden=\"true\">&#x2195;</span><span class=\"vh\">Taller</span></button>" : "") +
      "<button type=\"button\" data-act=\"close\" title=\"Close (Esc)\"><span aria-hidden=\"true\">&times;</span><span class=\"vh\">Close " + NAMES[name].toLowerCase() + "</span></button>" +
      "</span></header><div class=\"tool-body\"></div>";
    el.addEventListener("click", function (e) {
      var b = e.target.closest(".tool-head button[data-act]");
      if (!b) return;
      var act = b.getAttribute("data-act");
      if (act === "close") close(name);
      else if (act === "swap") open(other, null, { swap: name });
      else if (act === "tall") { S.tall = !S.tall; save(); applyTall(); }
    });
    el.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      e.preventDefault(); e.stopPropagation();       // also keeps the split-view dialog open
      if (name === "calc" && calcUI && calcUI.closeMenu()) return;
      close(name);
    });
    bindDrag(el, name);
    return el;
  }
  function applyTall() {
    var p = panels.booklet;
    if (!p) return;
    p.el.classList.toggle("is-tall", S.tall);
    var b = $("[data-act=tall]", p.el);
    if (b) { b.setAttribute("aria-pressed", String(S.tall)); b.title = S.tall ? "Shorter" : "Taller"; }
    sheetPadding();
  }

  function ensure(name) {
    if (panels[name]) return panels[name];
    var el = shell(name);
    var p = panels[name] = { el: el, body: $(".tool-body", el) };
    if (name === "booklet") buildBooklet(p);
    else buildCalc(p);
    hostFor().appendChild(el);
    return p;
  }
  function isOpen(name) { return !!(panels[name] && !panels[name].el.hidden); }

  function open(name, opener, opts) {
    var p = ensure(name), wasOpen = isOpen(name);
    if (narrowMQ.matches) ["booklet", "calc"].forEach(function (n) { if (n !== name && isOpen(n)) close(n, true); });
    if (!wasOpen) {
      var ae = document.activeElement;
      lastFocus[name] = opts && opts.swap ? (lastFocus[opts.swap] || null) : (ae && ae !== document.body && !(p.el.contains(ae)) ? ae : null);
    }
    rehost();
    p.el.hidden = false;
    place(name);
    if (name === "booklet") bookletOpened();
    else if (calcUI) calcUI.opened();
    syncDock();
    sheetPadding();
    if (!wasOpen || opener) {
      var target = name === "calc" && !coarseMQ.matches ? $(".calc-in", p.el) : $(".tool-head h2", p.el);
      if (target) target.focus({ preventScroll: true });
    }
  }
  function close(name, silent) {
    var p = panels[name];
    if (!p || p.el.hidden) return;
    var hadFocus = p.el.contains(document.activeElement);
    p.el.hidden = true;
    syncDock();
    sheetPadding();
    if (!silent && hadFocus) {
      var back = lastFocus[name];
      if (back && document.contains(back) && !back.closest("[hidden]")) back.focus({ preventScroll: true });
      else if (dock && !hostDialog()) $("button[data-tool=" + name + "]", dock).focus({ preventScroll: true });
    }
  }
  function toggle(name, opener) { if (isOpen(name)) close(name); else open(name, opener); }
  function syncDock() {
    $$("button[data-tool]", document).forEach(function (b) { b.setAttribute("aria-expanded", String(isOpen(b.getAttribute("data-tool")))); });
    document.documentElement.classList.toggle("tools-both", isOpen("booklet") && isOpen("calc"));
  }

  // Inside a modal dialog the rest of the page is inert: panels must live in the topmost one.
  function hostDialog() {
    var ds = $$("dialog[open]"), d;
    for (var i = ds.length - 1; i >= 0; i--) {
      d = ds[i];
      try { if (d.matches(":modal")) return d; } catch (e) { return d; }
    }
    return null;
  }
  function hostFor() { return hostDialog() || document.body; }
  function rehost() {
    var host = hostFor();
    Object.keys(panels).forEach(function (n) {
      var el = panels[n].el;
      if (el.parentNode !== host) {
        var had = el.contains(document.activeElement);
        host.appendChild(el);
        if (had) { var h = $(".tool-head h2", el); if (h) h.focus({ preventScroll: true }); }
      }
    });
    if (dock) dock.hidden = host !== document.body;
    syncDock();
    sheetPadding();
  }

  // Phones: the open sheet covers the bottom of the page, so pad the page by its height.
  var sheetRO = window.ResizeObserver ? new ResizeObserver(function () { sheetPadding(); }) : null;
  function sheetPadding() {
    var h = 0;
    if (narrowMQ.matches) Object.keys(panels).forEach(function (n) {
      if (isOpen(n) && panels[n].el.parentNode === document.body) h = Math.max(h, panels[n].el.offsetHeight);
    });
    document.documentElement.style.setProperty("--sheet-h", h + "px");
    document.documentElement.classList.toggle("has-sheet", h > 0);
  }

  // Wide screens: drag a window by its title bar; positions are remembered.
  function place(name) {
    var el = panels[name].el, pos = S.pos[name];
    if (narrowMQ.matches || !pos) { el.style.left = el.style.top = el.style.right = el.style.bottom = ""; el.classList.remove("is-placed"); return; }
    var w = el.offsetWidth, h = el.offsetHeight;
    var x = Math.max(0, Math.min(pos.x, window.innerWidth - Math.min(w, window.innerWidth))),
      y = Math.max(0, Math.min(pos.y, window.innerHeight - 48));
    el.classList.add("is-placed");
    el.style.left = x + "px"; el.style.top = y + "px"; el.style.right = "auto"; el.style.bottom = "auto";
    if (y + h > window.innerHeight) el.style.top = Math.max(0, window.innerHeight - h) + "px";
  }
  function bindDrag(el, name) {
    var head = $(".tool-head", el), drag = null;
    head.addEventListener("pointerdown", function (e) {
      if (narrowMQ.matches || e.button !== 0 || e.target.closest("button")) return;
      var r = el.getBoundingClientRect();
      drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
      head.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    head.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      S.pos[name] = { x: Math.round(e.clientX - drag.dx), y: Math.round(e.clientY - drag.dy) };
      place(name);
    });
    function end(e) { if (drag && e.pointerId === drag.id) { drag = null; save(); } }
    head.addEventListener("pointerup", end);
    head.addEventListener("pointercancel", end);
    head.addEventListener("dblclick", function (e) {
      if (narrowMQ.matches || e.target.closest("button")) return;
      delete S.pos[name]; save(); place(name);
    });
  }
  window.addEventListener("resize", function () {
    Object.keys(panels).forEach(function (n) { if (isOpen(n)) place(n); });
    sheetPadding();
  });
  narrowMQ.addEventListener && narrowMQ.addEventListener("change", function () {
    if (narrowMQ.matches && isOpen("booklet") && isOpen("calc")) close("booklet", true);
    Object.keys(panels).forEach(function (n) { if (isOpen(n)) place(n); });
    syncDock(); sheetPadding();
  });

  // ---------------------------------------------------------------- booklet
  var BK = null, ctx = null, ctxShownFor = null, followCtx = false;
  var THEME_SHORT = { A: "Motion", B: "Matter", C: "Waves", D: "Fields", E: "Nuclear" };
  var EXTRA_TABS = [["const", "Constants"], ["units", "Units"], ["maths", "Maths"], ["circuits", "Circuits"]];
  var SUB_BY_CODE = {};
  D.themes.forEach(function (T) { T.subs.forEach(function (U) { U.theme = T; SUB_BY_CODE[U.code] = U; }); });

  function buildBooklet(p) {
    $(".tool-sub", p.el).textContent = "Physics · " + D.edition.replace("First assessment ", "");
    var tabs = D.themes.map(function (T) { return [T.code, T.code + " " + THEME_SHORT[T.code], T.code + ". " + T.name]; })
      .concat(EXTRA_TABS.map(function (x) { return [x[0], x[1], x[1]]; }));
    p.body.innerHTML = "<div class=\"bk-bar\"><div class=\"bk-tabs\" role=\"tablist\" aria-label=\"Booklet sections\">" + tabs.map(function (t) {
      return "<button type=\"button\" role=\"tab\" id=\"bk-tab-" + t[0] + "\" data-tab=\"" + t[0] + "\" aria-controls=\"bk-panel\" aria-selected=\"false\" tabindex=\"-1\" title=\"" + esc(t[2]) + "\">" + esc(t[1]) + "</button>";
    }).join("") + "</div>" +
      "<div class=\"bk-tools\"><input type=\"search\" id=\"bk-search\" placeholder=\"Search: momentum, doppler, half-life…\" aria-label=\"Search the booklet\" autocomplete=\"off\">" +
      "<label class=\"bk-sl\"><input type=\"checkbox\" id=\"bk-sl\"" + (S.slOnly ? " checked" : "") + "> SL only</label></div></div>" +
      "<p class=\"bk-ctx\" hidden></p>" +
      "<div class=\"bk-panel\" id=\"bk-panel\" role=\"tabpanel\" tabindex=\"0\"></div>" +
      "<p class=\"bk-foot note\">Transcribed from the IB physics data booklet (first assessment 2025). Check your printed copy if anything looks off.</p>";
    BK = { p: p, tabsEl: $(".bk-tabs", p.body), panel: $("#bk-panel", p.body), search: $("#bk-search", p.body), ctxEl: $(".bk-ctx", p.body), q: "" };
    BK.tabsEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-tab]");
      if (!b) return;
      followCtx = false;
      BK.search.value = ""; BK.q = "";
      showTab(b.getAttribute("data-tab"), true);
    });
    BK.tabsEl.addEventListener("keydown", function (e) {
      var keys = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 };
      if (!(e.key in keys)) return;
      var bs = $$("[data-tab]", BK.tabsEl), i = bs.indexOf(document.activeElement);
      var n = Math.max(0, Math.min(bs.length - 1, (keys[e.key] === -99 ? 0 : keys[e.key] === 99 ? bs.length - 1 : i + keys[e.key])));
      e.preventDefault();
      bs[n].focus(); bs[n].click();
    });
    var t = null;
    BK.search.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () { BK.q = BK.search.value.trim(); render(); }, 120);
    });
    BK.search.addEventListener("keydown", function (e) { if (e.key === "Escape" && BK.search.value) { e.stopPropagation(); e.preventDefault(); BK.search.value = ""; BK.q = ""; render(); } });
    $("#bk-sl", p.body).addEventListener("change", function () { S.slOnly = this.checked; save(); render(); });
    BK.panel.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-calc]");
      if (b) { open("calc"); if (calcUI) calcUI.insertValue(b.getAttribute("data-calc")); return; }
      var j = e.target.closest("a[data-jump]");
      if (j) { e.preventDefault(); jumpTo(j.getAttribute("data-jump")); }
    });
    showTab(S.tab, false);
    applyTall();
  }
  function validTab(t) { return /^[A-E]$/.test(t) || EXTRA_TABS.some(function (x) { return x[0] === t; }); }
  function showTab(tab, user) {
    if (!validTab(tab)) tab = "A";
    S.tab = tab; save();
    $$("[data-tab]", BK.tabsEl).forEach(function (b) {
      var on = b.getAttribute("data-tab") === tab && !BK.q;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on || (BK.q && b.getAttribute("data-tab") === tab) ? 0 : -1;
    });
    render();
    if (user) { BK.panel.scrollTop = 0; BK.jump = null; }
    var cur = $("[data-tab=\"" + tab + "\"]", BK.tabsEl);
    if (cur && cur.scrollIntoView) {
      var tr = BK.tabsEl.getBoundingClientRect(), br = cur.getBoundingClientRect();
      if (br.left < tr.left || br.right > tr.right) BK.tabsEl.scrollLeft += br.left - tr.left - 24;
    }
  }
  function render() {
    var q = BK.q, html;
    if (q) html = searchHtml(q);
    else if (/^[A-E]$/.test(S.tab)) html = themeHtml(D.themes.filter(function (T) { return T.code === S.tab; })[0]);
    else if (S.tab === "const") html = constantsHtml();
    else if (S.tab === "units") html = unitsHtml();
    else if (S.tab === "maths") html = mathsHtml();
    else html = circuitsHtml();
    $$("[data-tab]", BK.tabsEl).forEach(function (b) { b.setAttribute("aria-selected", String(!q && b.getAttribute("data-tab") === S.tab)); });
    BK.panel.setAttribute("aria-labelledby", q ? "bk-search" : "bk-tab-" + S.tab);
    BK.panel.innerHTML = html;
    BK.panel.classList.toggle("sl-only", S.slOnly);
    typeset(BK.panel);
  }
  function eqList(list) {
    return "<ul class=\"bk-eqs\">" + list.map(function (e) {
      if (typeof e === "string") return "<li>" + tex(e) + "</li>";
      return "<li class=\"bk-group\"><span class=\"bk-gcap\">" + esc(e.group) + "</span><ul>" + e.eqs.map(function (x) { return "<li>" + tex(x) + "</li>"; }).join("") + "</ul></li>";
    }).join("") + "</ul>";
  }
  function subHtml(U, withTheme) {
    var hlOnly = !U.sl && !!U.hl;
    var isCtx = ctx && ctx.subs.indexOf(U.code) >= 0;
    var h = "<section class=\"bk-sub" + (hlOnly ? " hl-only" : "") + (isCtx ? " is-ctx" : "") + "\" id=\"bk-" + U.code.replace(".", "-") + "\">" +
      "<h4><span class=\"bk-code\">" + U.code + "</span> " + esc(U.name) + (withTheme ? " <span class=\"bk-thm\">" + esc(U.theme.name) + "</span>" : "") +
      (hlOnly ? " <span class=\"bk-tag hl\">HL</span>" : "") + (isCtx ? " <span class=\"bk-tag ctx\">This question</span>" : "") + "</h4>";
    if (U.none) h += "<p class=\"note\">No equations for this subtopic in the booklet.</p>";
    if (U.sl) h += eqList(U.sl);
    if (U.hl) h += "<div class=\"bk-hl\">" + (U.sl ? "<p class=\"bk-hlcap\"><span class=\"bk-tag hl\">HL</span> Additional higher level</p>" : "") + eqList(U.hl) + "</div>";
    return h + "</section>";
  }
  function themeHtml(T) {
    return "<h3 class=\"bk-theme\">" + T.code + ". " + esc(T.name) + "</h3>" +
      "<nav class=\"bk-jump\" aria-label=\"Subtopics\">" + T.subs.map(function (U) {
        return "<a href=\"#\" data-jump=\"bk-" + U.code.replace(".", "-") + "\"" + (!U.sl && U.hl ? " class=\"hl-only\"" : "") + ">" + U.code + "</a>";
      }).join("") + "</nav>" +
      T.subs.map(function (U) { return subHtml(U, false); }).join("");
  }
  function useBtn(calc, what) {
    return calc ? "<button type=\"button\" class=\"bk-use\" data-calc=\"" + esc(calc) + "\" title=\"Put " + esc(what) + " into the calculator\">Use</button>" : "";
  }
  function constRow(c) {
    return "<li class=\"bk-const\"><div class=\"bk-cname\">" + esc(c.name) + "</div><div class=\"bk-cval\">" +
      tex(c.sym + " = " + c.value + (c.unit ? "\\ \\mathrm{" + c.unit + "}" : "")) + "</div>" + useBtn(c.calc, c.name) + "</li>";
  }
  function constantsHtml() {
    return "<h3 class=\"bk-theme\">Fundamental constants</h3><ul class=\"bk-consts\">" + D.constants.map(constRow).join("") + "</ul>" +
      "<p class=\"note\">Use puts the value into the calculator.</p>";
  }
  function unitsHtml() {
    return "<h3 class=\"bk-theme\">Metric (SI) multipliers</h3><table class=\"bk-table\"><thead><tr><th scope=\"col\">Prefix</th><th scope=\"col\">Abbreviation</th><th scope=\"col\">Value</th></tr></thead><tbody>" +
      D.prefixes.map(function (x) { return "<tr><td>" + x[0] + "</td><td>" + tex(x[1] === "\\mu" ? "\\mu" : "\\mathrm{" + x[1] + "}") + "</td><td>" + tex("10^{" + x[2] + "}") + "</td></tr>"; }).join("") +
      "</tbody></table><h3 class=\"bk-theme\">Unit conversions</h3><ul class=\"bk-conv\">" +
      D.conversions.map(function (c) { return "<li>" + tex(c.tex) + useBtn(c.calc, c.name) + "</li>"; }).join("") + "</ul>";
  }
  function mathsHtml() {
    return "<h3 class=\"bk-theme\">Mathematical equations</h3><ul class=\"bk-maths\">" + D.maths.map(function (m) {
      return "<li><div class=\"bk-cname\">" + esc(m.name) + "</div>" + (m.figure ? vectorFigure() : "") + "<div>" + tex(m.tex) + (m.note ? " <span class=\"note\">where " + esc(m.note) + "</span>" : "") + "</div></li>";
    }).join("") + "</ul><h3 class=\"bk-theme\">Uncertainties</h3><table class=\"bk-table\"><tbody>" +
      D.uncertainties.map(function (u) { return "<tr><td>If " + tex(u[0]) + "</td><td>then " + tex(u[1]) + "</td></tr>"; }).join("") + "</tbody></table>";
  }
  function vectorFigure() {
    return "<svg class=\"bk-vec\" viewBox=\"0 0 200 120\" role=\"img\" aria-label=\"Vector A at angle theta to the horizontal, with horizontal component A H and vertical component A V\">" +
      "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M30 100L170 22\"/><path d=\"M30 100H170\" stroke-dasharray=\"4 3\"/><path d=\"M30 100V22\" stroke-dasharray=\"4 3\"/>" +
      "<path d=\"M62 100A32 32 0 0 0 58 84\"/></g><g fill=\"currentColor\"><path d=\"M170 22l-10 1 4 7z\"/><path d=\"M174 100l-9-4v8z\"/><path d=\"M30 18l-4 9h8z\"/></g>" +
      "<g font-size=\"13\" fill=\"currentColor\" font-style=\"italic\"><text x=\"174\" y=\"20\">A</text><text x=\"166\" y=\"116\">A<tspan font-size=\"9\" font-style=\"normal\" dy=\"3\">H</tspan></text>" +
      "<text x=\"8\" y=\"30\">A<tspan font-size=\"9\" font-style=\"normal\" dy=\"3\">V</tspan></text><text x=\"66\" y=\"95\">θ</text></g></svg>";
  }
  function circuitsHtml() {
    var sp = D.spectrum, x = function (l) { return 10 + (l + 16) * (380 / 24); };
    var bands = sp.map(function (b) {
      var x0 = x(b.from), x1 = x(b.to);
      return "<rect x=\"" + x0.toFixed(1) + "\" y=\"40\" width=\"" + (x1 - x0).toFixed(1) + "\" height=\"26\"" + (b.visible ? " fill=\"url(#bk-rainbow)\"" : "") + "/>";
    }).join("");
    var ticks = "";
    for (var e = -16; e <= 8; e += 2) ticks += "<path d=\"M" + x(e).toFixed(1) + " 34V40\"/><text x=\"" + x(e).toFixed(1) + "\" y=\"30\" text-anchor=\"middle\">10<tspan dy=\"-4\" font-size=\"7\">" + e + "</tspan></text>";
    var vx = (x(-6.4) + x(-6.15)) / 2;
    return "<h3 class=\"bk-theme\">Electrical circuit symbols</h3><ul class=\"bk-symbols\">" + D.symbols.map(function (s) {
      return "<li><svg viewBox=\"0 0 120 60\" aria-hidden=\"true\"><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\">" + s.svg + "</g></svg><span>" + esc(s.name) + "</span></li>";
    }).join("") + "</ul><h3 class=\"bk-theme\">Electromagnetic spectrum</h3>" +
      "<svg class=\"bk-spec\" viewBox=\"0 0 400 140\" role=\"img\" aria-label=\"Electromagnetic spectrum by wavelength from 10 to the minus 16 metres (gamma rays) to 10 to the 8 metres (radio waves); visible light is 400 to 700 nanometres\">" +
      "<g font-size=\"9\" fill=\"currentColor\">" + "<text x=\"390\" y=\"14\" text-anchor=\"end\">wavelength / m</text>" + "</g>" +
      "<g stroke=\"currentColor\" fill=\"none\" stroke-width=\"1\">" + bands + "</g>" +
      "<g stroke=\"currentColor\" font-size=\"9\" fill=\"currentColor\">" + ticks + "</g>" +
      "<g font-size=\"9\" fill=\"currentColor\" stroke=\"none\">" + sp.filter(function (b) { return !b.visible; }).map(function (b) {
        return "<text x=\"" + ((x(b.from) + x(b.to)) / 2).toFixed(1) + "\" y=\"57\" text-anchor=\"middle\">" + esc(b.name) + "</text>";
      }).join("") + "</g>" +
      "<path d=\"M" + vx.toFixed(1) + " 66L150 96M" + vx.toFixed(1) + " 66L250 96\" stroke=\"currentColor\" stroke-dasharray=\"3 2\" fill=\"none\"/>" +
      "<defs><linearGradient id=\"bk-rainbow\"><stop offset=\"0\" stop-color=\"#7a1fd6\"/><stop offset=\".2\" stop-color=\"#3248e8\"/><stop offset=\".4\" stop-color=\"#1aa6e0\"/><stop offset=\".55\" stop-color=\"#2fb84a\"/><stop offset=\".7\" stop-color=\"#f2d22e\"/><stop offset=\".85\" stop-color=\"#f28a1d\"/><stop offset=\"1\" stop-color=\"#e0261a\"/></linearGradient></defs>" +
      "<rect x=\"150\" y=\"96\" width=\"100\" height=\"12\" fill=\"url(#bk-rainbow)\"/>" +
      "<g font-size=\"9\" fill=\"currentColor\"><text x=\"150\" y=\"120\" text-anchor=\"middle\">400</text><text x=\"250\" y=\"120\" text-anchor=\"middle\">700</text><text x=\"200\" y=\"132\" text-anchor=\"middle\">wavelength / nm</text>" +
      "<text x=\"110\" y=\"14\" text-anchor=\"middle\">energy</text></g><path d=\"M160 10H60\" stroke=\"currentColor\" fill=\"none\"/><path d=\"M60 10l7-3v6z\" fill=\"currentColor\"/></svg>";
  }
  function plainTex(s) { return String(s).replace(/\\(text|mathrm)\{([^}]*)\}/g, " $2 ").replace(/\\[a-zA-Z]+/g, " ").replace(/[{}_^]/g, " ").toLowerCase(); }
  function searchHtml(q) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    var hit = function (hay) { hay = hay.toLowerCase(); return words.every(function (w) { return hay.indexOf(w) >= 0; }); };
    var subs = [];
    D.themes.forEach(function (T) {
      T.subs.forEach(function (U) {
        var eqs = (U.sl || []).concat(U.hl || []).map(function (e) { return typeof e === "string" ? e : e.group + " " + e.eqs.join(" "); }).join(" ");
        if (hit([U.code, U.name, U.kw || "", T.name, plainTex(eqs)].join(" "))) subs.push(U);
      });
    });
    var consts = D.constants.filter(function (c) { return hit(c.name + " " + (c.kw || "") + " " + plainTex(c.sym)); });
    var convs = D.conversions.filter(function (c) { return hit(plainTex(c.tex)); });
    var maths = D.maths.filter(function (m) { return hit(m.name + " " + plainTex(m.tex)); });
    var n = subs.length + consts.length + convs.length + maths.length;
    if (!n) return "<p class=\"bk-empty\">Nothing matches “" + esc(q) + "”. Try a quantity (momentum), a law (Snell) or a symbol (gamma).</p>";
    return "<h3 class=\"bk-theme\">" + n + " match" + (n === 1 ? "" : "es") + " for “" + esc(q) + "”</h3>" +
      subs.map(function (U) { return subHtml(U, true); }).join("") +
      (consts.length ? "<h4>Constants</h4><ul class=\"bk-consts\">" + consts.map(constRow).join("") + "</ul>" : "") +
      (convs.length ? "<h4>Unit conversions</h4><ul class=\"bk-conv\">" + convs.map(function (c) { return "<li>" + tex(c.tex) + useBtn(c.calc, c.name) + "</li>"; }).join("") + "</ul>" : "") +
      (maths.length ? "<h4>Mathematical equations</h4><ul class=\"bk-maths\">" + maths.map(function (m) { return "<li><div class=\"bk-cname\">" + esc(m.name) + "</div><div>" + tex(m.tex) + "</div></li>"; }).join("") + "</ul>" : "");
  }
  function jumpTo(id) {
    var el = document.getElementById(id);
    if (!el) return;
    BK.jump = id;
    BK.panel.scrollTop += el.getBoundingClientRect().top - BK.panel.getBoundingClientRect().top - 4;
  }

  // Which question is the reader on? (app.js knows; physics only)
  function readContext() {
    var c = window.QApp && window.QApp.context ? window.QApp.context() : null;
    if (!c || c.subject !== "physics") return null;
    var subs = c.subs.filter(function (s) { return SUB_BY_CODE[s]; });
    var themes = c.topics.filter(function (t) { return /^[A-E]$/.test(t); });
    subs.forEach(function (s) { var t = s.charAt(0); if (themes.indexOf(t) < 0) themes.push(t); });
    return { id: c.id, label: c.label, subs: subs, themes: themes };
  }
  function showContext() {
    if (!BK) return;
    var el = BK.ctxEl;
    if (!ctx || !ctx.subs.length && !ctx.themes.length) {
      el.hidden = !ctx;
      if (ctx) el.innerHTML = "<span class=\"note\">" + esc(ctx.label) + " has no booklet topic (experimental skills or legacy content).</span>";
      return;
    }
    el.hidden = false;
    var links = ctx.subs.length ? ctx.subs.map(function (s) {
      return "<button type=\"button\" class=\"linkish\" data-ctx=\"" + s + "\">" + s + " " + esc(SUB_BY_CODE[s].name) + "</button>";
    }) : ctx.themes.map(function (t) { return "<button type=\"button\" class=\"linkish\" data-ctx=\"" + t + "\">Theme " + t + "</button>"; });
    el.innerHTML = "<span class=\"note\">" + esc(ctx.label) + ":</span> " + links.join(", ");
    $$("button[data-ctx]", el).forEach(function (b) {
      b.addEventListener("click", function () {
        var code = b.getAttribute("data-ctx");
        BK.search.value = ""; BK.q = "";
        followCtx = true;
        showTab(code.charAt(0), true);
        if (code.length > 1) jumpTo("bk-" + code.replace(".", "-"));
      });
    });
  }
  function bookletOpened() { refreshContext(true); }
  function refreshContext(opening) {
    if (!BK) return;
    var c = readContext(), changed = (c && c.id) !== (ctx && ctx.id);
    ctx = c;
    showContext();
    if (ctx && ctx.themes.length && !BK.q && ((opening && ctx.id !== ctxShownFor) || (changed && followCtx))) {
      ctxShownFor = ctx.id;
      followCtx = true;
      showTab(ctx.themes[0], true);
      if (ctx.subs.length && ctx.subs[0].charAt(0) === ctx.themes[0]) jumpTo("bk-" + ctx.subs[0].replace(".", "-"));
    } else if (changed) render();
  }
  var scrollT = null;
  window.addEventListener("scroll", function () {
    if (!isOpen("booklet")) return;
    clearTimeout(scrollT);
    scrollT = setTimeout(function () { refreshContext(false); }, 300);
  }, { passive: true });

  // ---------------------------------------------------------------- calculator
  var calcUI = null;
  // key: [id, label, shiftLabel, insert | {act}, shiftInsert | {act}, class]
  var FKEYS = [
    ["shift", "SHIFT", null, { act: "shift" }, null, "k-shift"], ["func", "FUNC", null, { act: "menu", menu: "func" }, null, "k-menu"],
    ["left", "◀", null, { act: "left" }, null, "k-nav"], ["right", "▶", null, { act: "right" }, null, "k-nav"],
    ["const", "CONST", null, { act: "menu", menu: "const" }, null, "k-menu"], ["var", "VAR", "STO", { act: "menu", menu: "var" }, { act: "menu", menu: "sto" }, "k-menu"],
    ["inv", "x⁻¹", "x!", "⁻¹", "!"], ["sqrt", "√", "∛", "√(", "∛("], ["sq", "x²", "x³", "²", "³"], ["pow", "xʸ", "ˣ√", "^", "ˣ√("],
    ["log", "log", "10ˣ", "log(", "10^("], ["ln", "ln", "eˣ", "ln(", "e^("],
    ["sin", "sin", "sin⁻¹", "sin(", "sin⁻¹("], ["cos", "cos", "cos⁻¹", "cos(", "cos⁻¹("], ["tan", "tan", "tan⁻¹", "tan(", "tan⁻¹("],
    ["pi", "π", "e", "π", "e"], ["lp", "(", null, "("], ["rp", ")", null, ")"],
    ["eng", "ENG", "←ENG", { act: "eng", dir: -1 }, { act: "eng", dir: 1 }], ["sd", "S⇔D", null, { act: "sd" }],
    ["ncr", "nCr", "nPr", "nCr", "nPr"], ["abs", "Abs", "%", "Abs(", "%"], ["comma", ",", null, ","], ["neg", "(−)", null, "−"]
  ];
  var NKEYS = [
    ["7", "7", null, "7"], ["8", "8", null, "8"], ["9", "9", null, "9"], ["del", "DEL", "AC all", { act: "del" }, { act: "clearall" }, "k-del"], ["ac", "AC", null, { act: "ac" }, null, "k-ac"],
    ["4", "4", null, "4"], ["5", "5", null, "5"], ["6", "6", null, "6"], ["mul", "×", null, "×", null, "k-op"], ["div", "÷", null, "÷", null, "k-op"],
    ["1", "1", null, "1"], ["2", "2", null, "2"], ["3", "3", null, "3"], ["add", "+", null, "+", null, "k-op"], ["sub", "−", null, "−", null, "k-op"],
    ["0", "0", null, "0"], ["dot", ".", null, "."], ["exp", "×10ˣ", null, "ᴇ"], ["ans", "Ans", null, "Ans"], ["eq", "=", null, { act: "eq" }, null, "k-eq"]
  ];
  var FUNC_MENU = [
    ["Pol(", "Pol(x, y)", "Rectangular to polar: r and θ (stored in X and Y)"], ["Rec(", "Rec(r, θ)", "Polar to rectangular: x and y (stored in X and Y)"],
    ["∫(", "∫(f, a, b)", "Integral of f(X) from a to b"], ["d/dx(", "d/dx(f, x)", "Gradient of f(X) at x"], ["Σ(", "Σ(f, a, b)", "Sum of f(X) for X = a … b"],
    ["log(", "log(a, b)", "Log of b to base a"], ["nPr", "nPr", "Permutations"], ["!", "x!", "Factorial"],
    ["sinh(", "sinh", ""], ["cosh(", "cosh", ""], ["tanh(", "tanh", ""], ["sinh⁻¹(", "sinh⁻¹", ""], ["cosh⁻¹(", "cosh⁻¹", ""], ["tanh⁻¹(", "tanh⁻¹", ""],
    ["Int(", "Int", "Integer part"], ["Rnd(", "Rnd", "Round to 10 significant figures"], ["Ran#", "Ran#", "Random number 0–1"], ["°", "°", "Degrees (in rad mode)"]
  ];

  function buildCalc(p) {
    $(".tool-sub", p.el).textContent = "Scientific";
    p.body.innerHTML =
      "<div class=\"calc-modes\" role=\"tablist\" aria-label=\"Calculator mode\">" +
      [["calc", "Calculate"], ["solve", "Solve"], ["hist", "History"]].map(function (m, i) {
        return "<button type=\"button\" role=\"tab\" data-pane=\"" + m[0] + "\" id=\"calc-tab-" + m[0] + "\" aria-controls=\"calc-pane-" + m[0] + "\" aria-selected=\"" + (i === 0) + "\"" + (i ? " tabindex=\"-1\"" : "") + ">" + m[1] + "</button>";
      }).join("") + "</div>" +
      "<div class=\"calc-pane\" id=\"calc-pane-calc\" role=\"tabpanel\" aria-labelledby=\"calc-tab-calc\">" +
      "<div class=\"calc-screen\"><div class=\"calc-ind\"><span class=\"calc-shiftind\" hidden>SHIFT</span><span class=\"calc-stoind\" hidden>STO</span>" +
      "<button type=\"button\" class=\"calc-angle\" title=\"Angle unit: tap to switch\"></button><button type=\"button\" class=\"calc-fmtbtn\" title=\"Number format\"></button>" +
      "<span class=\"calc-mind\" hidden>M</span></div>" +
      "<input class=\"calc-in\" type=\"text\" aria-label=\"Expression\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\"" + (coarseMQ.matches ? " inputmode=\"none\"" : "") + ">" +
      "<div class=\"calc-pretty\" aria-hidden=\"true\"></div>" +
      "<output class=\"calc-out\" aria-live=\"polite\">0</output></div>" +
      "<div class=\"calc-keywrap\"><div class=\"calc-menu\" hidden></div>" +
      "<div class=\"calc-keys calc-fkeys\">" + FKEYS.map(keyHtml).join("") + "</div>" +
      "<div class=\"calc-keys calc-nkeys\">" + NKEYS.map(keyHtml).join("") + "</div></div></div>" +
      "<div class=\"calc-pane\" id=\"calc-pane-solve\" role=\"tabpanel\" aria-labelledby=\"calc-tab-solve\" hidden></div>" +
      "<div class=\"calc-pane\" id=\"calc-pane-hist\" role=\"tabpanel\" aria-labelledby=\"calc-tab-hist\" hidden></div>";
    calcUI = makeCalc(p);
  }
  function keyHtml(k) {
    return "<button type=\"button\" class=\"ck " + (k[5] || "") + (k[2] ? " has-shift" : "") + "\" data-key=\"" + k[0] + "\"" +
      " aria-label=\"" + esc(k[1] + (k[2] ? ", shift " + k[2] : "")) + "\">" +
      (k[2] ? "<span class=\"ck-s\" aria-hidden=\"true\">" + esc(k[2]) + "</span>" : "") + "<span class=\"ck-m\">" + esc(k[1]) + "</span></button>";
  }

  function makeCalc(p) {
    var root = p.body, input = $(".calc-in", root), out = $(".calc-out", root), pretty = $(".calc-pretty", root);
    var menu = $(".calc-menu", root), shiftInd = $(".calc-shiftind", root), stoInd = $(".calc-stoind", root);
    var angleBtn = $(".calc-angle", root), fmtBtn = $(".calc-fmtbtn", root), mInd = $(".calc-mind", root);
    var KEYMAP = {};
    FKEYS.concat(NKEYS).forEach(function (k) { KEYMAP[k[0]] = k; });
    var shift = false, evaluated = false, result = null, view = { exact: false, eng: null }, histPos = null, menuName = null;
    var lastErr = null;

    function opts() { return { angle: CS.angle, vars: CS.vars, ans: CS.ans }; }
    function setShift(on) { shift = on; root.classList.toggle("is-shift", on); shiftInd.hidden = !on; }
    function indicators() {
      angleBtn.textContent = CS.angle === "rad" ? "RAD" : "DEG";
      var f = CS.fmt;
      fmtBtn.textContent = f.kind === "fix" ? "Fix " + f.digits : f.kind === "sci" ? "Sci " + f.digits : "Norm";
      mInd.hidden = !CS.vars.M;
    }
    function caret(pos) { input.setSelectionRange(pos, pos); }
    function focusInput() { if (document.activeElement !== input) input.focus({ preventScroll: true }); }

    // ---- display
    function numHtml(v, mode) {
      var pr = C.parts(v, mode);
      return esc(pr.m) + (pr.e == null ? "" : "<span class=\"x10\">×10<sup>" + esc(String(pr.e).replace("-", "−")) + "</sup></span>");
    }
    function show() {
      if (lastErr) {
        out.innerHTML = "<span class=\"calc-err\">" + esc(lastErr.kind || "Error") + "</span><span class=\"calc-errmsg\">" + esc(lastErr.message && lastErr.message !== lastErr.kind ? lastErr.message : "") + "</span>";
        return;
      }
      if (result == null) { out.innerHTML = "0"; return; }
      if (C.isPair(result)) {
        out.innerHTML = result.names.map(function (n, i) { return "<span class=\"calc-pair\">" + n + " = " + numHtml(result.v[i], CS.fmt) + "</span>"; }).join("");
        return;
      }
      if (view.exact) {
        var ex = C.exactForm(result);
        if (ex) { out.innerHTML = "<span class=\"calc-exact\">" + esc(ex.text) + "</span>"; return; }
      }
      out.innerHTML = view.eng != null ? numHtml(result, { kind: "eng", engShift: view.eng }) : numHtml(result, CS.fmt);
    }
    var prettyT = null;
    function updatePretty() {
      clearTimeout(prettyT);
      prettyT = setTimeout(function () {
        var src = input.value.trim();
        if (!src) { pretty.innerHTML = ""; return; }
        var tree;
        try { tree = C.parse(src); } catch (e) { pretty.innerHTML = ""; return; }
        var t = C.toTex(tree);
        withKatex().then(function (k) {
          if (!k || input.value.trim() !== src) return;
          try { pretty.innerHTML = k.renderToString(t, { throwOnError: false }); } catch (e) { pretty.innerHTML = ""; }
        });
      }, 90);
    }

    // ---- editing
    var TOKENS = ["sin⁻¹(", "cos⁻¹(", "tan⁻¹(", "sinh⁻¹(", "cosh⁻¹(", "tanh⁻¹(", "sinh(", "cosh(", "tanh(", "sin(", "cos(", "tan(", "log(", "ln(",
      "√(", "∛(", "ˣ√(", "Abs(", "Pol(", "Rec(", "Int(", "Rnd(", "∫(", "d/dx(", "Σ(", "10^(", "e^(", "Ans", "nCr", "nPr", "Ran#", "⁻¹"];
    var CONTINUES = /^(\+|−|-|×|÷|\*|\/|\^|²|³|⁻¹|!|%|nCr|nPr|ˣ√\()/;
    function insert(text) {
      lastErr = null;
      if (evaluated) {
        evaluated = false;
        if (CONTINUES.test(text)) { input.value = "Ans"; caret(3); }
        else { input.value = ""; caret(0); }
      }
      var s = input.selectionStart == null ? input.value.length : input.selectionStart, e = input.selectionEnd == null ? s : input.selectionEnd;
      input.value = input.value.slice(0, s) + text + input.value.slice(e);
      caret(s + text.length);
      histPos = null;
      updatePretty();
    }
    function del() {
      lastErr = null;
      if (evaluated) { evaluated = false; caret(input.value.length); }
      var s = input.selectionStart, e = input.selectionEnd;
      if (s !== e) { input.value = input.value.slice(0, s) + input.value.slice(e); caret(s); updatePretty(); return; }
      if (!s) return;
      var before = input.value.slice(0, s), n = 1;
      for (var i = 0; i < TOKENS.length; i++) if (before.slice(-TOKENS[i].length) === TOKENS[i]) { n = TOKENS[i].length; break; }
      input.value = before.slice(0, -n) + input.value.slice(s);
      caret(s - n);
      updatePretty();
    }
    function moveCaret(dir) {
      evaluated = false;
      var s = dir < 0 ? input.selectionStart : input.selectionEnd;
      if (input.selectionStart !== input.selectionEnd) { caret(s); return; }
      var v = input.value, n = 1, i;
      if (dir < 0) { for (i = 0; i < TOKENS.length; i++) if (v.slice(0, s).slice(-TOKENS[i].length) === TOKENS[i]) { n = TOKENS[i].length; break; } }
      else { for (i = 0; i < TOKENS.length; i++) if (v.substr(s, TOKENS[i].length) === TOKENS[i]) { n = TOKENS[i].length; break; } }
      caret(Math.max(0, Math.min(v.length, s + dir * n)));
    }
    function evaluate() {
      var src = input.value.trim();
      if (!src) return;
      closeMenu();
      try {
        var r = C.calc(src, opts()).value;
        result = r; lastErr = null; view = { exact: false, eng: null };
        if (C.isPair(r)) { CS.vars.X = r.v[0]; CS.vars.Y = r.v[1]; CS.ans = r.v[0]; }
        else CS.ans = r;
        var last = CS.hist[CS.hist.length - 1];
        if (!last || last.expr !== src) CS.hist.push({ expr: src, v: C.isPair(r) ? r.v : r, names: C.isPair(r) ? r.names : null });
        if (CS.hist.length > 60) CS.hist.shift();
        evaluated = true; histPos = null;
        save();
      } catch (err) {
        lastErr = err instanceof C.CalcError ? err : { kind: "Error", message: String(err && err.message || err) };
        result = null; evaluated = false;
      }
      caret(input.value.length);
      indicators();
      show();
    }
    function recall(dir) {
      if (!CS.hist.length) return;
      if (histPos == null) histPos = CS.hist.length;
      histPos = Math.max(0, Math.min(CS.hist.length, histPos + dir));
      input.value = histPos === CS.hist.length ? "" : CS.hist[histPos].expr;
      evaluated = false; lastErr = null;
      caret(input.value.length);
      updatePretty();
    }

    // ---- keys
    function press(id) {
      var k = KEYMAP[id];
      if (!k) return;
      var useShift = shift && k[2];
      var action = useShift ? k[4] : k[3];
      if (id !== "shift") setShift(false);
      if (id === "neg" && evaluated) { evaluated = false; input.value = ""; caret(0); }
      if (typeof action === "string") { closeMenu(); insert(action); show(); return; }
      switch (action.act) {
        case "shift": setShift(!shift); return;
        case "menu": openMenu(action.menu); return;
        case "left": moveCaret(-1); return;
        case "right": moveCaret(1); return;
        case "del": del(); show(); return;
        case "ac": input.value = ""; result = null; lastErr = null; evaluated = false; closeMenu(); setSto(false); updatePretty(); show(); return;
        case "clearall":
          if (confirmAll()) { CS.vars = {}; CS.ans = 0; CS.hist = []; save(); input.value = ""; result = null; lastErr = null; indicators(); updatePretty(); show(); renderHist(); }
          return;
        case "eq": evaluate(); return;
        case "sd":
          if (result != null && !C.isPair(result)) { view.exact = !view.exact; view.eng = null; show(); }
          return;
        case "eng":
          if (result != null && !C.isPair(result)) { view.exact = false; view.eng = view.eng == null ? 0 : view.eng + action.dir; show(); }
          return;
      }
    }
    function confirmAll() { return window.confirm ? window.confirm("Clear Ans, all variables and the history?") : true; }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("button.ck");
      if (b) {
        press(b.getAttribute("data-key"));
        if (!coarseMQ.matches || document.activeElement === input) focusInput();
        return;
      }
      var m = e.target.closest(".calc-modes [data-pane]");
      if (m) { showPane(m.getAttribute("data-pane")); return; }
      if (e.target === angleBtn) { CS.angle = CS.angle === "deg" ? "rad" : "deg"; save(); indicators(); return; }
      if (e.target === fmtBtn) { openMenu("fmt"); return; }
    });
    // pointerdown on keys must not steal focus/caret from the input on desktop
    root.addEventListener("pointerdown", function (e) { if (e.target.closest("button.ck") && document.activeElement === input) e.preventDefault(); });
    input.addEventListener("beforeinput", function (e) {
      if (e.inputType === "insertText" && e.data) {
        e.preventDefault();
        var map = { "*": "×", "/": "÷", "-": "−" }, d = e.data;
        insert(map[d] || d); show();
      }
    });
    input.addEventListener("input", function () { evaluated = false; lastErr = null; updatePretty(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || (e.key === "=" && !e.ctrlKey)) { e.preventDefault(); evaluate(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); recall(-1); }
      else if (e.key === "ArrowDown") { e.preventDefault(); recall(1); }
      else if (e.key === "Backspace" && evaluated) { evaluated = false; }
    });

    // ---- menus (CONST, VAR / STO, FUNC, format)
    function setSto(on) { stoInd.hidden = !on; }
    function openMenu(name) {
      if (menuName === name) { closeMenu(); return; }
      menuName = name;
      setSto(name === "sto");
      var h = "<div class=\"calc-menuhead\"><strong>" + ({ const: "Constants", var: "Variables", sto: "Store Ans in…", func: "More functions", fmt: "Number format" })[name] +
        "</strong><button type=\"button\" data-menu-close>Back</button></div><div class=\"calc-menubody\">";
      if (name === "const") {
        h += "<p class=\"note\">From the data booklet.</p><div class=\"calc-list\">" + D.constants.concat(D.conversions.filter(function (c) { return c.calc; })).map(function (c, i) {
          return "<button type=\"button\" data-ins=\"" + esc(c.calc) + "\"><span class=\"cl-sym\">" + tex(c.sym, "bk-small") + "</span><span class=\"cl-name\">" + esc(c.name) + "</span><span class=\"cl-val\">" + esc(c.calc) + "</span></button>";
        }).join("") + "</div><p class=\"note\">Prefixes</p><div class=\"calc-chips\">" + D.prefixes.filter(function (x) { return Math.abs(x[2]) >= 3 && x[2] % 3 === 0; }).map(function (x) {
          return "<button type=\"button\" data-prefix=\"" + x[2] + "\" title=\"" + x[0] + " = 10^" + x[2] + "\">" + (x[1] === "\\mu" ? "μ" : x[1]) + "</button>";
        }).join("") + "</div>";
      } else if (name === "var" || name === "sto") {
        h += "<div class=\"calc-vars\">" + C.VARS.map(function (v) {
          var val = typeof CS.vars[v] === "number" ? CS.vars[v] : 0;
          return "<button type=\"button\" data-var=\"" + v + "\"><b>" + v + "</b><span>" + numHtml(val) + "</span></button>";
        }).join("") + "</div>" + (name === "var" ? "<div class=\"calc-chips\"><button type=\"button\" data-mem=\"1\">M+</button><button type=\"button\" data-mem=\"-1\">M−</button><button type=\"button\" data-clearvars>Clear variables</button></div>" +
          "<p class=\"note\">Tap to insert. SHIFT VAR (STO) stores Ans. M+ adds Ans to M.</p>" : "<p class=\"note\">Ans = " + numHtml(CS.ans) + "</p>");
      } else if (name === "func") {
        h += "<div class=\"calc-list calc-funcs\">" + FUNC_MENU.map(function (f) {
          return "<button type=\"button\" data-ins=\"" + esc(f[0]) + "\"><span class=\"cl-name\"><b>" + esc(f[1]) + "</b></span>" + (f[2] ? "<span class=\"cl-val\">" + esc(f[2]) + "</span>" : "") + "</button>";
        }).join("") + "</div><p class=\"note\">∫, d/dx and Σ use X as the variable, e.g. ∫(X², 0, 3).</p>";
      } else if (name === "fmt") {
        var f = CS.fmt;
        h += "<div class=\"calc-chips\"><button type=\"button\" data-fmt=\"norm\" aria-pressed=\"" + (f.kind === "norm") + "\">Norm</button></div>" +
          "<p class=\"note\">Fix: decimal places</p><div class=\"calc-chips\">" + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) {
            return "<button type=\"button\" data-fmt=\"fix\" data-d=\"" + n + "\" aria-pressed=\"" + (f.kind === "fix" && f.digits === n) + "\">" + n + "</button>";
          }).join("") + "</div><p class=\"note\">Sci: significant figures</p><div class=\"calc-chips\">" + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
            return "<button type=\"button\" data-fmt=\"sci\" data-d=\"" + n + "\" aria-pressed=\"" + (f.kind === "sci" && f.digits === n) + "\">" + n + "</button>";
          }).join("") + "</div><p class=\"note\">Sci 3 shows 3 significant figures, as most answers need.</p>";
      }
      menu.innerHTML = h + "</div>";
      menu.hidden = false;
      root.classList.add("menu-open");
      typeset(menu);
      var first = $(".calc-menubody button", menu);
      if (first && !coarseMQ.matches) first.focus({ preventScroll: true });
    }
    function closeMenu() {
      if (menu.hidden) return false;
      menu.hidden = true; menuName = null; setSto(false);
      root.classList.remove("menu-open");
      return true;
    }
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-menu-close")) { closeMenu(); focusInput(); return; }
      if (b.hasAttribute("data-ins")) { closeMenu(); insertValue(b.getAttribute("data-ins")); focusInput(); return; }
      if (b.hasAttribute("data-prefix")) {
        closeMenu();
        var v = input.value, s = input.selectionStart, prev = v.charAt(s - 1);
        insert((/[0-9.]/.test(prev) && !evaluated ? "" : "1") + "ᴇ" + String(b.getAttribute("data-prefix")).replace("-", "−"));
        show(); focusInput(); return;
      }
      if (b.hasAttribute("data-var")) {
        var name = b.getAttribute("data-var");
        if (menuName === "sto") {
          CS.vars[name] = CS.ans; save(); closeMenu(); indicators();
          out.innerHTML = "<span class=\"calc-note\">Ans → " + name + "</span> " + numHtml(CS.ans);
        } else { closeMenu(); insert(name); show(); }
        focusInput(); return;
      }
      if (b.hasAttribute("data-mem")) {
        CS.vars.M = (CS.vars.M || 0) + Number(b.getAttribute("data-mem")) * CS.ans; save(); indicators(); openMenu("var"); return;
      }
      if (b.hasAttribute("data-clearvars")) { CS.vars = {}; save(); indicators(); menuName = null; openMenu("var"); return; }
      if (b.hasAttribute("data-fmt")) {
        var kind = b.getAttribute("data-fmt");
        CS.fmt = kind === "norm" ? { kind: "norm" } : { kind: kind, digits: Number(b.getAttribute("data-d")) };
        save(); indicators(); view.eng = null; show(); closeMenu(); focusInput();
      }
    });
    // A value from the booklet or the CONST menu: multiply if it follows a number or bracket.
    function insertValue(text) {
      showPane("calc");
      var s = input.selectionStart == null ? input.value.length : input.selectionStart;
      var prev = evaluated ? "" : input.value.charAt(s - 1);
      var needs = /[0-9.)πeA-DXYM²³!%]/.test(prev);
      insert((needs ? "×" : "") + text);
      show();
      if (!coarseMQ.matches) focusInput();
    }

    // ---- panes: Solve and History
    var paneBuilt = {};
    function showPane(name) {
      $$(".calc-modes [data-pane]", root).forEach(function (b) {
        var on = b.getAttribute("data-pane") === name;
        b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
      });
      $$(".calc-pane", root).forEach(function (el) { el.hidden = el.id !== "calc-pane-" + name; });
      if (name === "solve" && !paneBuilt.solve) { buildSolve(); paneBuilt.solve = true; }
      if (name === "hist") renderHist();
      sheetPadding();
    }
    $(".calc-modes", root).addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      var bs = $$("[data-pane]", this), i = bs.indexOf(document.activeElement);
      var n = (i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length;
      e.preventDefault(); bs[n].focus(); bs[n].click();
    });
    function renderHist() {
      var el = $("#calc-pane-hist", root);
      if (!CS.hist.length) { el.innerHTML = "<p class=\"note calc-pad\">Calculations you do appear here. Tap one to edit it again.</p>"; return; }
      el.innerHTML = "<ol class=\"calc-hist\" reversed>" + CS.hist.slice().reverse().map(function (h, i) {
        var idx = CS.hist.length - 1 - i;
        var val = h.names ? h.names.map(function (n, j) { return n + " = " + numHtml(h.v[j], CS.fmt); }).join(", ") : numHtml(h.v, CS.fmt);
        return "<li><button type=\"button\" class=\"calc-hexpr\" data-h=\"" + idx + "\">" + esc(h.expr) + "</button><span class=\"calc-hval\">= " + val + "</span>" +
          (h.names ? "" : "<button type=\"button\" class=\"calc-huse\" data-hv=\"" + idx + "\" title=\"Insert this result\">Use</button>") + "</li>";
      }).join("") + "</ol><p class=\"calc-pad\"><button type=\"button\" data-hclear>Clear history</button></p>";
    }
    $("#calc-pane-hist", root).addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-hclear")) { CS.hist = []; save(); renderHist(); return; }
      var h = CS.hist[Number(b.getAttribute("data-h") || b.getAttribute("data-hv"))];
      if (!h) return;
      if (b.hasAttribute("data-h")) {
        showPane("calc"); input.value = h.expr; evaluated = false; lastErr = null; caret(h.expr.length); updatePretty(); focusInput(); evaluate();
      } else insertValue(C.formatPlain(h.v));
    });

    function buildSolve() {
      var el = $("#calc-pane-solve", root), sv = CS.solve || (CS.solve = { kind: "eq", eq: "", guess: "1", deg: 2, coef: {}, n: 2, sim: {} });
      el.innerHTML = "<div class=\"calc-pad\"><label class=\"calc-field\">Solve<select data-s=\"kind\">" +
        "<option value=\"eq\">An equation in X</option><option value=\"poly\">A polynomial (quadratic, cubic, quartic)</option><option value=\"sim\">Simultaneous equations</option></select></label>" +
        "<div class=\"calc-sform\"></div><div class=\"calc-chips calc-sym\" aria-label=\"Insert\">" +
        ["X", "=", "^", "²", "√(", "π", "ᴇ", "sin(", "cos(", "tan(", "(", ")"].map(function (s) { return "<button type=\"button\" data-sym=\"" + esc(s) + "\">" + esc(s === "ᴇ" ? "×10ˣ" : s) + "</button>"; }).join("") +
        "</div><button type=\"button\" class=\"calc-solve\">Solve</button><output class=\"calc-sout\" aria-live=\"polite\"></output></div>";
      var form = $(".calc-sform", el), outEl = $(".calc-sout", el), kindSel = $("[data-s=kind]", el), lastField = null;
      kindSel.value = sv.kind;
      function field(key, label, ph, val, cls) {
        return "<label class=\"calc-field " + (cls || "") + "\"><span>" + label + "</span><input type=\"text\" data-f=\"" + key + "\" value=\"" + esc(val || "") + "\" placeholder=\"" + esc(ph || "") + "\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\"></label>";
      }
      function drawForm() {
        outEl.innerHTML = "";
        if (sv.kind === "eq") {
          form.innerHTML = field("eq", "Equation (use X for the unknown)", "e.g. 2X² + 3 = 11", sv.eq) + field("guess", "Start looking near X =", "1", sv.guess, "short") +
            "<p class=\"note\">Like SOLVE on a Casio: finds the root nearest the start value and stores it in X.</p>";
        } else if (sv.kind === "poly") {
          var n = sv.deg, letters = "abcde".slice(0, n + 1).split("");
          form.innerHTML = "<label class=\"calc-field short\"><span>Degree</span><select data-s=\"deg\">" + [2, 3, 4].map(function (d) { return "<option" + (d === n ? " selected" : "") + ">" + d + "</option>"; }).join("") + "</select></label>" +
            "<p class=\"calc-polyform\">" + letters.map(function (L, i) { var pw = n - i; return L + (pw > 1 ? "X" + C.sup(pw) : pw === 1 ? "X" : ""); }).join(" + ") + " = 0</p>" +
            "<div class=\"calc-coefs\">" + letters.map(function (L) { return field("c" + L, L, "0", sv.coef[L], "short"); }).join("") + "</div>";
          $("[data-s=deg]", form).addEventListener("change", function () { sv.deg = Number(this.value); save(); drawForm(); });
        } else {
          var m = sv.n, vars = ["X", "Y", "Z"].slice(0, m), cl = "abcd".slice(0, m + 1).split("");
          form.innerHTML = "<label class=\"calc-field short\"><span>Unknowns</span><select data-s=\"n\"><option value=\"2\"" + (m === 2 ? " selected" : "") + ">2 (X, Y)</option><option value=\"3\"" + (m === 3 ? " selected" : "") + ">3 (X, Y, Z)</option></select></label>" +
            "<p class=\"calc-polyform\">" + cl.slice(0, m).map(function (L, i) { return L + "ᵢ" + vars[i]; }).join(" + ") + " = " + cl[m] + "ᵢ</p>" +
            "<div class=\"calc-simgrid\" style=\"--cols:" + (m + 1) + "\">" + [0, 1, 2].slice(0, m).map(function (r) {
              return cl.map(function (L, c) { var key = L + (r + 1); return field("s" + key, L + (r + 1), c === m ? "=" : vars[c], sv.sim[key], "short"); }).join("");
            }).join("") + "</div>";
          $("[data-s=n]", form).addEventListener("change", function () { sv.n = Number(this.value); save(); drawForm(); });
        }
        $$("input", form).forEach(function (inp) {
          inp.addEventListener("focus", function () { lastField = inp; });
          inp.addEventListener("input", function () { store(inp); });
          inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); solveNow(); } });
        });
        lastField = $("input", form);
      }
      function store(inp) {
        var k = inp.getAttribute("data-f");
        if (k === "eq") sv.eq = inp.value;
        else if (k === "guess") sv.guess = inp.value;
        else if (k.charAt(0) === "c") sv.coef[k.slice(1)] = inp.value;
        else if (k.charAt(0) === "s") sv.sim[k.slice(1)] = inp.value;
        save();
      }
      function val(text, what) {
        if (!String(text || "").trim()) return 0;
        try { var v = C.calc(text, opts()).value; if (C.isPair(v)) throw new Error(); return v; }
        catch (e) { throw new C.CalcError("Check " + what, (e && e.message) || "Not a number"); }
      }
      function solveNow() {
        try {
          if (sv.kind === "eq") {
            if (!sv.eq.trim()) throw new C.CalcError("Enter an equation", "for example X² − 2 = 0");
            var f = C.equation(sv.eq, opts());
            var g = val(sv.guess, "the start value");
            var r = C.solve(f, g);
            CS.vars.X = r.x; CS.ans = r.x; save(); indicators();
            outEl.innerHTML = "<span class=\"calc-pair\">X = " + numHtml(r.x, CS.fmt) + "</span><span class=\"note\">L − R = " + numHtml(r.residual) + " · stored in X and Ans</span>";
          } else if (sv.kind === "poly") {
            var coefs = "abcde".slice(0, sv.deg + 1).split("").map(function (L) { return val(sv.coef[L], L); });
            if (!coefs[0]) throw new C.CalcError("a cannot be 0", "The leading coefficient must not be zero");
            var roots = C.polyRoots(coefs);
            outEl.innerHTML = roots.map(function (z, i) {
              return "<span class=\"calc-pair\">X" + "₁₂₃₄".charAt(i) + " = " + (z.im ? numHtml(z.re, CS.fmt) + (z.im < 0 ? " − " : " + ") + numHtml(Math.abs(z.im), CS.fmt) + "<i>i</i>" : numHtml(z.re, CS.fmt)) + "</span>";
            }).join("") + (roots.some(function (z) { return z.im; }) ? "<span class=\"note\">Complex roots shown as a ± bi.</span>" : "");
          } else {
            var m = sv.n, cl = "abcd".slice(0, m + 1).split(""), A = [], b = [];
            for (var r0 = 1; r0 <= m; r0++) {
              A.push(cl.slice(0, m).map(function (L) { return val(sv.sim[L + r0], L + r0); }));
              b.push(val(sv.sim[cl[m] + r0], cl[m] + r0));
            }
            var xs = C.linearSolve(A, b);
            outEl.innerHTML = xs.map(function (x, i) { return "<span class=\"calc-pair\">" + "XYZ".charAt(i) + " = " + numHtml(x, CS.fmt) + "</span>"; }).join("");
          }
        } catch (err) {
          outEl.innerHTML = "<span class=\"calc-err\">" + esc(err.kind || "Error") + "</span><span class=\"calc-errmsg\">" + esc(err.message && err.message !== err.kind ? err.message : "") + "</span>";
        }
      }
      kindSel.addEventListener("change", function () { sv.kind = this.value; save(); drawForm(); });
      $(".calc-solve", el).addEventListener("click", solveNow);
      $(".calc-sym", el).addEventListener("pointerdown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
      $(".calc-sym", el).addEventListener("click", function (e) {
        var b = e.target.closest("[data-sym]");
        if (!b || !lastField) return;
        var t = b.getAttribute("data-sym"), s = lastField.selectionStart == null ? lastField.value.length : lastField.selectionStart, en = lastField.selectionEnd == null ? s : lastField.selectionEnd;
        lastField.value = lastField.value.slice(0, s) + t + lastField.value.slice(en);
        lastField.setSelectionRange(s + t.length, s + t.length);
        store(lastField);
        if (!coarseMQ.matches) lastField.focus();
      });
      drawForm();
    }

    indicators();
    show();
    return {
      opened: function () { indicators(); },
      closeMenu: closeMenu,
      insertValue: insertValue,
      press: press
    };
  }

  // ---------------------------------------------------------------- keyboard and start
  function typing(t) {
    if (!t || !t.closest) return false;
    if (t.closest("textarea, select, [contenteditable=\"true\"]")) return true;
    var inp = t.closest("input");
    return !!inp && !/^(checkbox|radio|button|submit|reset)$/.test(inp.type);
  }
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (e.key === "b" || e.key === "c") { e.preventDefault(); toggle(e.key === "b" ? "booklet" : "calc"); }
  });
  function start() {
    makeDock();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

  window.QTools = {
    open: open, close: close, toggle: toggle, isOpen: isOpen, rehost: rehost,
    // called by app.js after each route and by workpad.js when the split view opens or closes
    refresh: function () { if (isOpen("booklet")) refreshContext(false); rehost(); }
  };
})();
