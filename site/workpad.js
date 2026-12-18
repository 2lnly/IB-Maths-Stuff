/* Per-question scratch work. Vector strokes survive resizing; notes and drawings stay on this device. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg", active = new Set(), memory = new Map();
  function $(selector, root) { return root.querySelector(selector); }
  function cleanStrokes(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(function (stroke) {
      return Array.isArray(stroke) && stroke.length && stroke.every(function (point) {
        return Array.isArray(point) && point.length === 2 && point.every(function (n) { return typeof n === "number" && Number.isFinite(n); });
      });
    });
  }
  function readWork(id) {
    if (memory.has(id)) return memory.get(id);
    var data = {};
    try { data = JSON.parse(localStorage.getItem("qdb-work-" + id) || "{}"); } catch (e) { /* storage unavailable */ }
    if (!data || typeof data !== "object") data = {};
    var work = { notes: typeof data.notes === "string" ? data.notes : "", board: cleanStrokes(data.board), ink: cleanStrokes(data.ink) };
    memory.set(id, work);
    return work;
  }
  function pathData(points) {
    return points.map(function (p, i) { return (i ? "L" : "M") + p[0] + " " + p[1]; }).join(" ") +
      (points.length === 1 ? " l0.1 0" : "");
  }
  function newSvg(label, height) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 1000 " + height);
    svg.setAttribute("aria-label", label);
    svg.setAttribute("role", "img");
    svg.classList.add("work-svg");
    return svg;
  }
  function makePath(points) {
    var path = document.createElementNS(NS, "path");
    path.setAttribute("d", pathData(points));
    path.setAttribute("fill", "none"); path.setAttribute("stroke", "#2563eb");
    path.setAttribute("stroke-width", "2.5"); path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round"); path.setAttribute("vector-effect", "non-scaling-stroke");
    return path;
  }
  function attach(card, id, label) {
    var question = $("[data-work-question]", card), slot = $("[data-work-slot]", card);
    var launch = $("[data-work-open]", card), split = $("[data-work-split]", card);
    if (!question || !slot || !launch || !split) return;
    var work = null, panel = null, board = null, ink = null, notes = null, status = null;
    var mode = "board", inkDrawing = false, timer = null, dirty = false, drawing = null, dialog = null;
    var history = { board: [], ink: [] }, open = false, disposed = false, restoreDialog = null;
    function persist() {
      clearTimeout(timer); timer = null;
      if (!dirty || !work) return;
      try {
        localStorage.setItem("qdb-work-" + id, JSON.stringify(work));
        dirty = false; status.textContent = "Saved on this device";
      } catch (e) { status.textContent = "Could not save on this device. Keep this page open to retain your working."; }
    }
    function changed() {
      dirty = true; status.textContent = "Saving…";
      clearTimeout(timer); timer = setTimeout(persist, 300);
    }
    function render(svg, strokes) {
      svg.replaceChildren();
      strokes.forEach(function (points) { svg.appendChild(makePath(points)); });
    }
    function updateTools() {
      $("[data-undo]", panel).disabled = !history[mode === "ink" ? "ink" : "board"].length;
      $("[data-clear]", panel).disabled = !work[mode === "ink" ? "ink" : "board"].length;
    }
    function finishStroke() {
      if (!drawing) return;
      var current = drawing; drawing = null;
      if (current.svg.hasPointerCapture(current.pointer)) current.svg.releasePointerCapture(current.pointer);
      changed(); persist(); updateTools();
    }
    function bindDrawing(svg, kind) {
      function point(event) {
        var matrix = svg.getScreenCTM();
        if (!matrix) return null;
        var p = svg.createSVGPoint(); p.x = event.clientX; p.y = event.clientY;
        p = p.matrixTransform(matrix.inverse());
        var box = svg.viewBox.baseVal;
        return [Math.round(Math.max(0, Math.min(box.width, p.x)) * 10) / 10,
          Math.round(Math.max(0, Math.min(box.height, p.y)) * 10) / 10];
      }
      svg.addEventListener("pointerdown", function (event) {
        if (drawing || event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0) || (kind === "ink" && !inkDrawing)) return;
        var p = point(event); if (!p) return;
        event.preventDefault();
        history[kind].push(work[kind].slice());
        var stroke = [p], path = makePath(stroke);
        work[kind].push(stroke); svg.appendChild(path);
        drawing = { svg: svg, pointer: event.pointerId, stroke: stroke, path: path };
        svg.setPointerCapture(event.pointerId);
      });
      svg.addEventListener("pointermove", function (event) {
        if (!drawing || drawing.svg !== svg || drawing.pointer !== event.pointerId) return;
        event.preventDefault();
        var p = point(event); if (!p) return;
        var last = drawing.stroke[drawing.stroke.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 2) return;
        drawing.stroke.push(p); drawing.path.setAttribute("d", pathData(drawing.stroke));
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (name) {
        svg.addEventListener(name, function (event) {
          if (drawing && drawing.svg === svg && drawing.pointer === event.pointerId) finishStroke();
        });
      });
    }
    function setMode(next) {
      finishStroke(); mode = next;
      board.hidden = mode !== "board";
      $(".work-notes", panel).hidden = mode !== "notes";
      $(".work-drawtools", panel).hidden = mode === "notes";
      $("[data-ink-toggle]", panel).hidden = mode !== "ink";
      $(".work-hint", panel).textContent = mode === "ink" ? "Use Scroll to move through the question, then Draw to annotate it." :
        mode === "notes" ? "Type your working here. It stays with this question." : "Draw with your finger, mouse or stylus.";
      Array.from(panel.querySelectorAll("[data-work-mode]")).forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.getAttribute("data-work-mode") === mode));
      });
      inkDrawing = mode === "ink";
      updateInk(); updateTools();
    }
    function updateInk() {
      if (ink) ink.classList.toggle("is-drawing", open && mode === "ink" && inkDrawing);
      var button = $("[data-ink-toggle]", panel);
      button.textContent = inkDrawing ? "Scroll question" : "Draw on question";
      button.setAttribute("aria-pressed", String(inkDrawing));
    }
    function init() {
      if (panel) return;
      work = readWork(id);
      panel = document.createElement("section"); panel.className = "work-panel"; panel.setAttribute("aria-label", "Your working");
      panel.innerHTML = '<div class="work-tabs" role="group" aria-label="Workspace mode">' +
        '<button type="button" data-work-mode="board" aria-pressed="true">Drawing pad</button>' +
        '<button type="button" data-work-mode="notes" aria-pressed="false">Type notes</button>' +
        '<button type="button" data-work-mode="ink" aria-pressed="false">On question</button></div>' +
        '<p class="work-hint note"></p><div class="work-board"></div>' +
        '<label class="work-notes" hidden>Your working<textarea rows="5" placeholder="Type equations, steps or your answer…"></textarea></label>' +
        '<div class="work-drawtools"><button type="button" data-ink-toggle hidden>Scroll question</button>' +
        '<button type="button" data-undo>Undo</button><button type="button" data-clear>Clear drawing</button></div>' +
        '<p class="work-status note" role="status"></p>';
      slot.appendChild(panel);
      board = $(".work-board", panel);
      var boardSvg = newSvg("Drawing pad. Use Type notes for a text alternative.", 600);
      board.appendChild(boardSvg); render(boardSvg, work.board); bindDrawing(boardSvg, "board");
      notes = $("textarea", panel); notes.value = work.notes;
      notes.addEventListener("input", function () { work.notes = notes.value; changed(); });
      notes.addEventListener("blur", persist);
      status = $(".work-status", panel);
      status.textContent = "Working stays on this device";
      var image = $(".pageimg", question), imageBox = image && image.parentElement;
      if (imageBox) {
        imageBox.classList.add("work-image");
        ink = newSvg("Annotations on the question", 1000);
        ink.classList.add("work-ink");
        imageBox.appendChild(ink);
        function sizeInk() {
          var w = image.naturalWidth || Number(image.getAttribute("width"));
          var h = image.naturalHeight || Number(image.getAttribute("height"));
          if (w && h) ink.setAttribute("viewBox", "0 0 1000 " + (1000 * h / w));
        }
        sizeInk(); image.addEventListener("load", sizeInk);
        render(ink, work.ink); bindDrawing(ink, "ink");
      } else $("[data-work-mode=ink]", panel).hidden = true;
      panel.addEventListener("click", function (event) {
        var button = event.target.closest("button"); if (!button) return;
        if (button.hasAttribute("data-work-mode")) { setMode(button.getAttribute("data-work-mode")); return; }
        if (button.hasAttribute("data-ink-toggle")) { finishStroke(); inkDrawing = !inkDrawing; updateInk(); return; }
        var kind = mode === "ink" ? "ink" : "board";
        if (button.hasAttribute("data-undo") && history[kind].length) {
          finishStroke(); work[kind] = history[kind].pop();
        } else if (button.hasAttribute("data-clear") && work[kind].length) {
          finishStroke(); history[kind].push(work[kind]); work[kind] = [];
        } else return;
        render(kind === "ink" ? ink : boardSvg, work[kind]); changed(); persist(); updateTools();
      });
      setMode("board");
    }
    function setOpen(value) {
      init(); finishStroke(); open = value;
      slot.hidden = !open;
      card.classList.toggle("work-open", open);
      launch.textContent = open ? "Hide working" : "Draw / type";
      launch.setAttribute("aria-expanded", String(open));
      updateInk(); persist();
    }
    function openSplit() {
      setOpen(true);
      if (dialog) return;
      var questionMarker = document.createComment("question position"), panelMarker = document.createComment("working position");
      question.before(questionMarker); panel.before(panelMarker);
      dialog = document.createElement("dialog"); dialog.className = "work-dialog";
      dialog.setAttribute("aria-label", label + " — split workspace");
      dialog.setAttribute("data-qid", id);
      var tools = window.QTools ? '<span class="work-dialog-tools"><button type="button" data-tool="booklet" aria-expanded="false" aria-controls="tool-booklet">Booklet</button>' +
        '<button type="button" data-tool="calc" aria-expanded="false" aria-controls="tool-calc">Calc</button></span>' : '';
      dialog.innerHTML = '<div class="work-dialog-head"><strong></strong>' + tools + '<button type="button" data-close>Back to feed</button></div>' +
        '<div class="work-dialog-question"></div><div class="work-dialog-pad"></div>';
      $("strong", dialog).textContent = label;
      $(".work-dialog-question", dialog).appendChild(question);
      $(".work-dialog-pad", dialog).appendChild(panel);
      var current = dialog, previousOverflow = document.body.style.overflow;
      $("[data-close]", dialog).addEventListener("click", function () { current.close(); });
      Array.from(dialog.querySelectorAll("[data-tool]")).forEach(function (b) {
        b.addEventListener("click", function () { window.QTools.toggle(b.getAttribute("data-tool"), b); });
      });
      var restored = false, viewport = window.visualViewport;
      function fitViewport() {
        if (!viewport) return;
        current.style.height = viewport.height + "px";
        current.style.top = viewport.offsetTop + "px";
      }
      restoreDialog = function () {
        if (restored) return;
        restored = true;
        finishStroke(); persist();
        // Panels opened inside the dialog go back to the page before the dialog is removed.
        if (window.QTools) window.QTools.rehost();
        questionMarker.replaceWith(question); panelMarker.replaceWith(panel);
        document.body.style.overflow = previousOverflow;
        if (viewport) { viewport.removeEventListener("resize", fitViewport); viewport.removeEventListener("scroll", fitViewport); }
        current.remove(); dialog = null;
        if (!disposed && split.isConnected) split.focus({ preventScroll: true });
      };
      current.addEventListener("close", restoreDialog);
      document.body.appendChild(current);
      current.showModal(); document.body.style.overflow = "hidden";
      if (window.QTools) window.QTools.rehost();
      fitViewport();
      if (viewport) { viewport.addEventListener("resize", fitViewport); viewport.addEventListener("scroll", fitViewport); }
    }
    launch.addEventListener("click", function () { setOpen(!open); });
    split.addEventListener("click", openSplit);
    var controller = {
      flush: function () { finishStroke(); persist(); },
      dispose: function () {
        disposed = true; finishStroke(); persist();
        if (dialog) {
          // Restore synchronously: a route replaces the card immediately after disposal.
          dialog.close(); restoreDialog();
        }
        active.delete(controller);
      }
    };
    active.add(controller);
  }
  window.QWork = { attach: attach, disposeAll: function () { Array.from(active).forEach(function (c) { c.dispose(); }); } };
  window.addEventListener("pagehide", function () { active.forEach(function (c) { c.flush(); }); });
})();
