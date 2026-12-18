/* Calculator engine (no DOM): parse and evaluate a scientific-calculator expression, format results,
 * and solve equations. Used by tools.js; also loadable in node for tests (module.exports).
 *
 * Input is linear, as on a Casio in Line mode. Precedence, lowest first:
 *   + −  ·  × ÷ nCr nPr  ·  prefix − +  ·  implicit multiplication (2π, 3sin(30), 2(1+X))  ·  ^ ˣ√  ·  postfix ! ² ³ ⁻¹ %
 * Implicit multiplication binds tighter than × and ÷ (1÷2π = 1/(2π)), and −2² = −4, as on a Casio.
 * Numbers take scientific notation with ᴇ (or e/E straight after the digits): 6.63ᴇ−34.
 * Variables A B C D X Y M; Ans; π, e. Missing closing brackets at the end are added.
 */
(function (root) {
  "use strict";

  var VARS = ["A", "B", "C", "D", "X", "Y", "M"];
  var MINUS = "−", TIMES = "×", DIVIDE = "÷";

  function CalcError(kind, msg) { this.kind = kind; this.message = msg || kind; }
  CalcError.prototype = Object.create(Error.prototype);
  function syntax(msg) { return new CalcError("Syntax ERROR", msg); }
  function math(msg) { return new CalcError("Math ERROR", msg); }

  // ------------------------------------------------------------------ tokens
  // Function names (with an opening bracket) and named values, longest first where prefixes overlap.
  var FUNCS = {
    "sin⁻¹": "asin", "cos⁻¹": "acos", "tan⁻¹": "atan", "sinh⁻¹": "asinh", "cosh⁻¹": "acosh", "tanh⁻¹": "atanh",
    asin: "asin", acos: "acos", atan: "atan", arcsin: "asin", arccos: "acos", arctan: "atan",
    asinh: "asinh", acosh: "acosh", atanh: "atanh",
    sinh: "sinh", cosh: "cosh", tanh: "tanh", sin: "sin", cos: "cos", tan: "tan",
    ln: "ln", log: "log", "log₁₀": "log", sqrt: "sqrt", "√": "sqrt", cbrt: "cbrt", "∛": "cbrt", abs: "abs", Abs: "abs",
    exp: "exp", Pol: "pol", Rec: "rec", Int: "int", Rnd: "round", "∫": "integral", "d/dx": "deriv", "Σ": "sum",
    "∑": "sum"
  };
  var FUNC_NAMES = Object.keys(FUNCS).sort(function (a, b) { return b.length - a.length; });
  var WORD_OPS = { nCr: "nCr", nPr: "nPr" };

  function isDigit(c) { return c >= "0" && c <= "9"; }

  function tokenize(src) {
    var s = String(src), out = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (c === " " || c === "\t" || c === "\n") { i++; continue; }
      // number: 12, 1.5, .5, 6.63ᴇ-34, 2e3
      if (isDigit(c) || (c === "." && isDigit(s[i + 1] || ""))) {
        var j = i, dot = false;
        while (j < s.length && (isDigit(s[j]) || (s[j] === "." && !dot))) { if (s[j] === ".") dot = true; j++; }
        if (s[j] === ".") throw syntax("Two decimal points in one number");
        var mant = s.slice(i, j), exp = "";
        var ec = s[j];
        if (ec === "ᴇ" || ec === "e" || ec === "E") {
          var k = j + 1, sign = "";
          if (s[k] === "+" || s[k] === "-" || s[k] === MINUS) { sign = s[k] === "+" ? "" : "-"; k++; }
          var d0 = k;
          while (k < s.length && isDigit(s[k])) k++;
          if (k > d0) { exp = "e" + sign + s.slice(d0, k); j = k; }
          else if (ec === "ᴇ") throw syntax("×10ˣ needs an exponent");
        }
        out.push({ t: "num", v: parseFloat(mant + exp), src: s.slice(i, j) });
        i = j;
        continue;
      }
      if (c === "ᴇ") {
        // ᴇ without a mantissa means 1ᴇn (as typing ×10ˣ first on a Casio)
        var k2 = i + 1, sg = "";
        if (s[k2] === "+" || s[k2] === "-" || s[k2] === MINUS) { sg = s[k2] === "+" ? "" : "-"; k2++; }
        var e0 = k2;
        while (k2 < s.length && isDigit(s[k2])) k2++;
        if (k2 === e0) throw syntax("×10ˣ needs an exponent");
        out.push({ t: "num", v: parseFloat("1e" + sg + s.slice(e0, k2)), src: s.slice(i, k2) });
        i = k2;
        continue;
      }
      var matched = null, m;
      for (m = 0; m < FUNC_NAMES.length; m++) {
        var name = FUNC_NAMES[m];
        if (s.substr(i, name.length) === name) { matched = name; break; }
      }
      if (matched) {
        // a function needs an opening bracket (√ and ∛ may also take a number or name directly)
        var after = i + matched.length;
        while (s[after] === " ") after++;
        if (s[after] === "(") { out.push({ t: "fn", v: FUNCS[matched], src: matched }); i = after + 1; out.push({ t: "(", implicitOpen: true }); continue; }
        if (matched === "√" || matched === "∛") { out.push({ t: "fn1", v: FUNCS[matched], src: matched }); i = after; continue; }
        if (/^[a-zA-Z]/.test(matched) && /[a-zA-Z]/.test(s[after] || "")) { /* part of a longer word, fall through */ }
        else throw syntax(matched + " needs a bracket, e.g. " + matched + "(30)");
      }
      if (s.substr(i, 3) === "Ans") { out.push({ t: "ans" }); i += 3; continue; }
      if (s.substr(i, 3) === "nCr" || s.substr(i, 3) === "nPr") { out.push({ t: "op", v: WORD_OPS[s.substr(i, 3)] }); i += 3; continue; }
      if (s.substr(i, 4) === "Ran#") { out.push({ t: "rand" }); i += 4; continue; }
      if (s.substr(i, 2) === "pi") { out.push({ t: "const", v: Math.PI, src: "π" }); i += 2; continue; }
      if (s.substr(i, 2) === "⁻¹") { out.push({ t: "post", v: "inv" }); i += 2; continue; }
      if (s.substr(i, 2) === "ˣ√") { out.push({ t: "op", v: "root" }); i += 2; continue; }
      if (c === "π") { out.push({ t: "const", v: Math.PI, src: "π" }); i++; continue; }
      if (c === "e") { out.push({ t: "const", v: Math.E, src: "e" }); i++; continue; }
      if (VARS.indexOf(c) >= 0 || c === "x" || c === "y") { out.push({ t: "var", v: c.toUpperCase() }); i++; continue; }
      if (c === "+") { out.push({ t: "op", v: "+" }); i++; continue; }
      if (c === "-" || c === MINUS || c === "–") { out.push({ t: "op", v: "-" }); i++; continue; }
      if (c === "*" || c === TIMES || c === "·") { out.push({ t: "op", v: "*" }); i++; continue; }
      if (c === "/" || c === DIVIDE || c === "∕") { out.push({ t: "op", v: "/" }); i++; continue; }
      if (c === "^") { out.push({ t: "op", v: "^" }); i++; continue; }
      if (c === "(" || c === ")" || c === ",") { out.push({ t: c }); i++; continue; }
      if (c === "!") { out.push({ t: "post", v: "fact" }); i++; continue; }
      if (c === "%") { out.push({ t: "post", v: "pct" }); i++; continue; }
      if (c === "²") { out.push({ t: "post", v: "sq" }); i++; continue; }
      if (c === "³") { out.push({ t: "post", v: "cube" }); i++; continue; }
      if (c === "°") { out.push({ t: "post", v: "deg" }); i++; continue; }
      if (c === "=") throw syntax("Use Solve for equations");
      throw syntax("Unexpected “" + c + "”");
    }
    return out;
  }

  // ------------------------------------------------------------------ parser -> AST
  function parse(src) {
    var toks = tokenize(src), pos = 0, depth = 0;
    if (!toks.length) throw syntax("Empty expression");
    function peek() { return toks[pos]; }
    function next() { return toks[pos++]; }
    function isOp(t, v) { return t && t.t === "op" && t.v === v; }
    function startsPrimary(t) {
      return t && (t.t === "num" || t.t === "const" || t.t === "var" || t.t === "ans" || t.t === "rand" ||
        t.t === "fn" || t.t === "fn1" || t.t === "(");
    }
    function expr() {
      var left = mul();
      while (isOp(peek(), "+") || isOp(peek(), "-")) {
        var op = next().v;
        left = { k: "bin", op: op, a: left, b: mul() };
      }
      return left;
    }
    function mul() {
      var left = unary();
      while (peek() && peek().t === "op" && (peek().v === "*" || peek().v === "/" || peek().v === "nCr" || peek().v === "nPr")) {
        var op = next().v;
        left = { k: "bin", op: op, a: left, b: unary() };
      }
      return left;
    }
    function unary() {
      if (isOp(peek(), "-")) { next(); return { k: "neg", a: unary() }; }
      if (isOp(peek(), "+")) { next(); return unary(); }
      return implicit();
    }
    function implicit() {
      var left = power();
      while (startsPrimary(peek())) {
        var prev = toks[pos - 1];
        if (prev && prev.t === "num" && peek().t === "num") throw syntax("Two numbers in a row");
        left = { k: "bin", op: "*", a: left, b: power(), implicit: true };
      }
      return left;
    }
    function expo() {
      // exponent / root operand: a signed power without implicit multiplication (2^3π = 2³·π)
      if (isOp(peek(), "-")) { next(); return { k: "neg", a: expo() }; }
      if (isOp(peek(), "+")) { next(); return expo(); }
      return power();
    }
    function power() {
      var base = postfix();
      if (isOp(peek(), "^")) { next(); return { k: "bin", op: "^", a: base, b: expo() }; }
      if (isOp(peek(), "root")) { next(); return { k: "bin", op: "root", a: base, b: expo() }; }
      return base;
    }
    function postfix() {
      var node = primary();
      while (peek() && peek().t === "post") node = { k: "post", op: next().v, a: node };
      return node;
    }
    function closeParen() {
      if (peek() && peek().t === ")") { next(); depth--; return; }
      if (!peek()) { depth--; return; }        // missing ")" at the end: closed automatically
      throw syntax("Missing )");
    }
    function primary() {
      var t = next();
      if (!t) throw syntax("Expression ends too early");
      switch (t.t) {
        case "num": return { k: "num", v: t.v, src: t.src };
        case "const": return { k: "const", v: t.v, src: t.src };
        case "var": return { k: "var", v: t.v };
        case "ans": return { k: "ans" };
        case "rand": return { k: "rand" };
        case "(":
          depth++;
          var inner = expr();
          closeParen();
          return { k: "group", a: inner };
        case "fn":
          next(); depth++;                      // the "(" pushed with the function name
          var args = [];
          if (peek() && peek().t === ")") throw syntax(t.src + "( needs a value");
          if (peek()) {
            args.push(expr());
            while (peek() && peek().t === ",") { next(); args.push(expr()); }
          }
          closeParen();
          if (!args.length) throw syntax(t.src + "( needs a value");
          return { k: "fn", f: t.v, args: args, src: t.src };
        case "fn1":
          return { k: "fn", f: t.v, args: [power()], src: t.src, bare: true };
        case ")": throw syntax("Unexpected )");
        case ",": throw syntax("Unexpected ,");
        case "op": throw syntax("Unexpected " + (t.v === "*" ? TIMES : t.v === "/" ? DIVIDE : t.v));
        case "post": throw syntax("Unexpected " + (t.v === "inv" ? "⁻¹" : t.v === "sq" ? "²" : t.v === "cube" ? "³" : t.v === "fact" ? "!" : "%"));
      }
      throw syntax("Unexpected input");
    }
    var tree = expr();
    if (pos < toks.length) {
      var t = toks[pos];
      throw syntax(t.t === ")" ? "Unexpected )" : t.t === "," ? "Commas only go inside functions" : "Unexpected input");
    }
    return tree;
  }

  // ------------------------------------------------------------------ evaluation
  function factorial(n) {
    if (n < 0 || n !== Math.floor(n)) throw math("x! needs a whole number ≥ 0");
    if (n > 170) throw math("Too large for x!");
    var r = 1;
    for (var i = 2; i <= n; i++) r *= i;
    return r;
  }
  function wholeArgs(n, r, name) {
    if (n !== Math.floor(n) || r !== Math.floor(r) || n < 0 || r < 0) throw math(name + " needs whole numbers ≥ 0");
    if (r > n) throw math(name + " needs n ≥ r");
  }
  function nCr(n, r) {
    wholeArgs(n, r, "nCr");
    r = Math.min(r, n - r);
    var v = 1;
    for (var i = 1; i <= r; i++) v = v * (n - r + i) / i;
    return Math.round(v) === v || v > 1e15 ? v : Math.round(v);
  }
  function nPr(n, r) {
    wholeArgs(n, r, "nPr");
    var v = 1;
    for (var i = 0; i < r; i++) v *= n - i;
    return v;
  }
  var DEG = Math.PI / 180;
  function toRad(x, angle) { return angle === "rad" ? x : angle === "grad" ? x * Math.PI / 200 : x * DEG; }
  function fromRad(x, angle) { return angle === "rad" ? x : angle === "grad" ? x * 200 / Math.PI : x / DEG; }
  // Exact values at multiples of 90° (sin 180° = 0, cos 90° = 0, tan 90° undefined), as a calculator shows them.
  function trig(f, x, angle) {
    var quarter = angle === "rad" ? null : angle === "grad" ? 100 : 90;
    if (quarter) {
      var q = x / quarter;
      if (Math.abs(q - Math.round(q)) < 1e-12 && Math.abs(x) < 1e15) {
        var n = ((Math.round(q) % 4) + 4) % 4;
        var s = [0, 1, 0, -1][n], c = [1, 0, -1, 0][n];
        if (f === "sin") return s;
        if (f === "cos") return c;
        if (c === 0) throw math("tan is undefined here");
        return s / c;
      }
    }
    var r = toRad(x, angle);
    if (f === "sin") return Math.sin(r);
    if (f === "cos") return Math.cos(r);
    if (Math.abs(Math.cos(r)) < 1e-15) throw math("tan is undefined here");
    return Math.tan(r);
  }
  function finite(v) {
    if (typeof v === "number" && !isFinite(v)) throw math(isNaN(v) ? "Not a real number" : "Result too large");
    return v;
  }
  function isPair(v) { return v && typeof v === "object" && v.pair; }
  function num(v) {
    if (isPair(v)) throw math("Use Pol( and Rec( on their own");
    return v;
  }

  // ctx: { angle: "deg"|"rad"|"grad", vars: {A..}, ans: number, rand: fn }
  function evaluate(node, ctx) {
    var depth = 0;
    function ev(n) {
      if (++depth > 400) throw math("Too complex");
      try { return finite(ev1(n)); } finally { depth--; }
    }
    function ev1(n) {
      switch (n.k) {
        case "num": case "const": return n.v;
        case "group": return ev(n.a);
        case "ans": return ctx.ans == null ? 0 : ctx.ans;
        case "rand": return Math.round((ctx.rand || Math.random)() * 1000) / 1000;
        case "var":
          if (ctx.bound && Object.prototype.hasOwnProperty.call(ctx.bound, n.v)) return ctx.bound[n.v];
          return ctx.vars && typeof ctx.vars[n.v] === "number" ? ctx.vars[n.v] : 0;
        case "neg": return -num(ev(n.a));
        case "post": {
          var a = num(ev(n.a));
          if (n.op === "fact") return factorial(a);
          if (n.op === "sq") return a * a;
          if (n.op === "cube") return a * a * a;
          if (n.op === "pct") return a / 100;
          if (n.op === "deg") return angleUnitFromDeg(a);
          if (n.op === "inv") { if (a === 0) throw math("Division by zero"); return 1 / a; }
          break;
        }
        case "bin": {
          var x = num(ev(n.a)), y = num(ev(n.b));
          switch (n.op) {
            case "+": return x + y;
            case "-": return x - y;
            case "*": return x * y;
            case "/": if (y === 0) throw math("Division by zero"); return x / y;
            case "nCr": return nCr(x, y);
            case "nPr": return nPr(x, y);
            case "^": return pow(x, y);
            case "root": return root(x, y);
          }
          break;
        }
        case "fn": return fn(n);
      }
      throw math("Cannot evaluate");
    }
    function angleUnitFromDeg(a) { return ctx.angle === "rad" ? a * DEG : ctx.angle === "grad" ? a * 200 / 180 : a; }
    function pow(x, y) {
      if (x === 0 && y < 0) throw math("Division by zero");
      if (x < 0 && y !== Math.floor(y)) {
        // odd roots of negative numbers: (−8)^(1/3) = −2
        var inv = 1 / y, ri = Math.round(inv);
        if (Math.abs(inv - ri) < 1e-12 && ri % 2 !== 0) return -Math.pow(-x, y);
        throw math("Not a real number");
      }
      return Math.pow(x, y);
    }
    function root(n, x) {
      if (n === 0) throw math("0th root");
      if (x < 0) {
        if (n === Math.floor(n) && Math.abs(n) % 2 === 1) return -Math.pow(-x, 1 / n);
        throw math("Not a real number");
      }
      return Math.pow(x, 1 / n);
    }
    function args(n, count) {
      if (n.args.length !== count) throw syntax(n.src + "( takes " + count + " value" + (count > 1 ? "s, separated by commas" : ""));
    }
    function withBound(name, value, node) {
      var saved = ctx.bound;
      var b = {}; for (var k in saved) b[k] = saved[k];
      b[name] = value;
      ctx.bound = b;
      try { return num(ev(node)); } finally { ctx.bound = saved; }
    }
    function fn(n) {
      var f = n.f;
      if (f === "integral") {
        if (n.args.length !== 3) throw syntax("∫( takes f(X), lower, upper, e.g. ∫(X², 0, 3)");
        var lo = num(ev(n.args[1])), hi = num(ev(n.args[2]));
        return integrate(function (t) { return withBound("X", t, n.args[0]); }, lo, hi);
      }
      if (f === "deriv") {
        if (n.args.length !== 2) throw syntax("d/dx( takes f(X), x-value, e.g. d/dx(X³, 2)");
        var at = num(ev(n.args[1]));
        return derivative(function (t) { return withBound("X", t, n.args[0]); }, at);
      }
      if (f === "sum") {
        if (n.args.length !== 3) throw syntax("Σ( takes f(X), first, last, e.g. Σ(X, 1, 10)");
        var a0 = num(ev(n.args[1])), a1 = num(ev(n.args[2]));
        if (a0 !== Math.floor(a0) || a1 !== Math.floor(a1)) throw math("Σ( needs whole-number limits");
        if (a1 - a0 > 1e6) throw math("Too many terms");
        var total = 0;
        for (var t = a0; t <= a1; t++) total += withBound("X", t, n.args[0]);
        return total;
      }
      if (f === "log") {
        if (n.args.length === 2) {   // log(a, b) = log base a of b, as Casio's logₐb
          var base = num(ev(n.args[0])), xv = num(ev(n.args[1]));
          if (base <= 0 || base === 1 || xv <= 0) throw math("log needs base > 0, base ≠ 1 and a value > 0");
          return Math.log(xv) / Math.log(base);
        }
        args(n, 1);
        var lv = num(ev(n.args[0]));
        if (lv <= 0) throw math("log needs a value > 0");
        var l10 = Math.log10(lv), rl = Math.round(l10);
        return Math.abs(l10 - rl) < 1e-14 ? rl : l10;
      }
      if (f === "pol" || f === "rec") {
        args(n, 2);
        var p = num(ev(n.args[0])), q = num(ev(n.args[1]));
        if (f === "pol") {
          if (p === 0 && q === 0) throw math("Pol(0, 0) has no angle");
          return { pair: true, names: ["r", "θ"], v: [Math.hypot(p, q), fromRad(Math.atan2(q, p), ctx.angle)] };
        }
        return { pair: true, names: ["x", "y"], v: [p * trig("cos", q, ctx.angle), p * trig("sin", q, ctx.angle)] };
      }
      if (f === "round") { args(n, 1); return Number(num(ev(n.args[0])).toPrecision(10)); }
      args(n, 1);
      var v = num(ev(n.args[0]));
      switch (f) {
        case "sin": case "cos": case "tan": return trig(f, v, ctx.angle);
        case "asin": if (v < -1 || v > 1) throw math("sin⁻¹ needs −1 ≤ x ≤ 1"); return fromRad(Math.asin(v), ctx.angle);
        case "acos": if (v < -1 || v > 1) throw math("cos⁻¹ needs −1 ≤ x ≤ 1"); return fromRad(Math.acos(v), ctx.angle);
        case "atan": return fromRad(Math.atan(v), ctx.angle);
        case "sinh": return Math.sinh(v);
        case "cosh": return Math.cosh(v);
        case "tanh": return Math.tanh(v);
        case "asinh": return Math.asinh(v);
        case "acosh": if (v < 1) throw math("cosh⁻¹ needs x ≥ 1"); return Math.acosh(v);
        case "atanh": if (v <= -1 || v >= 1) throw math("tanh⁻¹ needs −1 < x < 1"); return Math.atanh(v);
        case "ln": if (v <= 0) throw math("ln needs a value > 0"); return Math.log(v);
        case "sqrt": if (v < 0) throw math("√ of a negative number"); return Math.sqrt(v);
        case "cbrt": return Math.cbrt(v);
        case "abs": return Math.abs(v);
        case "exp": return Math.exp(v);
        case "int": return Math.trunc(v);
      }
      throw syntax("Unknown function");
    }
    var out = ev(node);
    if (typeof out === "number") out = tidy(out);
    else if (isPair(out)) out.v = out.v.map(tidy);
    return out;
  }
  // Remove floating-point dust (0.1+0.2 = 0.3, sin 30° = 0.5) by rounding to 15 significant digits.
  function tidy(v) {
    if (v === 0 || !isFinite(v)) return v === 0 ? 0 : v;
    var t = Number(v.toPrecision(15));
    return t === 0 ? 0 : t;
  }

  function integrate(f, a, b) {
    if (a === b) return 0;
    if (a > b) return -integrate(f, b, a);
    function simpson(fa, fm, fb, a0, b0) { return (b0 - a0) / 6 * (fa + 4 * fm + fb); }
    var calls = 0;
    function rec(a0, b0, fa, fm, fb, whole, eps, depth) {
      var m = (a0 + b0) / 2, lm = (a0 + m) / 2, rm = (m + b0) / 2;
      var flm = f(lm), frm = f(rm); calls += 2;
      if (calls > 200000) throw math("Integral does not converge");
      var left = simpson(fa, flm, fm, a0, m), right = simpson(fm, frm, fb, m, b0);
      if (depth <= 0 || Math.abs(left + right - whole) <= 15 * eps) return left + right + (left + right - whole) / 15;
      return rec(a0, m, fa, flm, fm, left, eps / 2, depth - 1) + rec(m, b0, fm, frm, fb, right, eps / 2, depth - 1);
    }
    // split into panels so narrow features are not missed
    var panels = 16, h = (b - a) / panels, total = 0;
    for (var i = 0; i < panels; i++) {
      var x0 = a + i * h, x1 = i === panels - 1 ? b : x0 + h, xm = (x0 + x1) / 2;
      var f0 = f(x0), fm = f(xm), f1 = f(x1);
      total += rec(x0, x1, f0, fm, f1, simpson(f0, fm, f1, x0, x1), 1e-12, 40);
    }
    return total;
  }
  function derivative(f, x) {
    // Richardson extrapolation of central differences
    var h = Math.max(1e-3, Math.abs(x) * 1e-3), D = [], i, j;
    for (i = 0; i < 6; i++) {
      D[i] = [(f(x + h) - f(x - h)) / (2 * h)];
      for (j = 1; j <= i; j++) D[i][j] = D[i][j - 1] + (D[i][j - 1] - D[i - 1][j - 1]) / (Math.pow(4, j) - 1);
      h /= 2;
    }
    return D[5][5];
  }

  // ------------------------------------------------------------------ formatting
  var SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", "+": "" };
  function sup(n) { return String(n).split("").map(function (c) { return SUP[c] != null ? SUP[c] : c; }).join(""); }
  function stripZeros(s) { return s.indexOf(".") >= 0 ? s.replace(/0+$/, "").replace(/\.$/, "") : s; }
  // Returns { m: mantissa string, e: exponent number or null } for a number.
  // mode: { kind: "norm" | "fix" | "sci" | "eng", digits, engShift }
  function parts(v, mode) {
    mode = mode || { kind: "norm" };
    if (v === 0) return { m: mode.kind === "fix" ? (0).toFixed(mode.digits) : "0", e: mode.kind === "sci" ? 0 : null };
    var neg = v < 0, a = Math.abs(v), m, e;
    if (mode.kind === "eng") {
      var p10 = Math.floor(Math.log10(a) + 1e-12);
      e = Math.floor(p10 / 3) * 3 + (mode.engShift || 0) * 3;
      m = stripZeros((a / Math.pow(10, e)).toPrecision(10));
      if (m.indexOf("e") >= 0) m = stripZeros(Number(m).toFixed(Math.max(0, 9 - Math.floor(Math.log10(a / Math.pow(10, e))))));
      return { m: (neg ? "−" : "") + m, e: e };
    }
    if (mode.kind === "sci") {
      var s = a.toExponential(Math.max(0, (mode.digits || 10) - 1)).split("e");
      return { m: (neg ? "−" : "") + s[0], e: Number(s[1]) };
    }
    if (mode.kind === "fix" && a < 1e10) {
      var f = a.toFixed(mode.digits);
      if (Number(f) !== 0 || a === 0) return { m: (neg ? "−" : "") + f, e: null };
      // too small to show with this many decimals: fall through to scientific
    }
    if (a >= 1e10 || a < 1e-3) {
      var t = a.toExponential(9).split("e");
      return { m: (neg ? "−" : "") + stripZeros(t[0]), e: Number(t[1]) };
    }
    m = stripZeros(Number(a.toPrecision(10)).toString());
    if (m.indexOf("e") >= 0) m = stripZeros(a.toFixed(12));
    return { m: (neg ? "−" : "") + m, e: null };
  }
  function formatText(v, mode) {
    var p = parts(v, mode);
    return p.e == null ? p.m : p.m + "×10" + sup(p.e);
  }
  // Plain ASCII, for copying and for putting a value back into an expression.
  function formatPlain(v) {
    if (!isFinite(v)) return String(v);
    var s = Number(v.toPrecision(12)).toString();
    return s.replace("e+", "ᴇ").replace("e-", "ᴇ−").replace("-", "−");
  }

  // S⇔D: a fraction, a multiple of π or a surd that equals v (within rounding), or null.
  function gcd(a, b) { while (b) { var t = b; b = a % b; a = t; } return Math.abs(a); }
  function fraction(v, maxDen) {
    maxDen = maxDen || 10000;
    if (!isFinite(v) || Math.abs(v) >= 1e10) return null;
    var neg = v < 0, x = Math.abs(v);
    var h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
    for (var i = 0; i < 40; i++) {
      var a = Math.floor(b);
      var h2 = a * h1 + h0, k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(x - h1 / k1) <= 1e-11 * Math.max(1, x)) return { n: neg ? -h1 : h1, d: k1 };
      if (b - a < 1e-15) break;
      b = 1 / (b - a);
    }
    return null;
  }
  function exactForm(v) {
    if (v === Math.floor(v)) return null;
    var f = fraction(v, 10000);
    if (f && f.d > 1) return { kind: "frac", n: f.n, d: f.d, text: fracText(f.n, f.d, "") };
    var fp = fraction(v / Math.PI, 1000);
    if (fp && fp.n !== 0) return { kind: "pi", n: fp.n, d: fp.d, text: fracText(fp.n, fp.d, "π") };
    for (var r = 2; r <= 99; r++) {
      if (!squareFree(r)) continue;
      var fs = fraction(v / Math.sqrt(r), 1000);
      if (fs && fs.n !== 0) return { kind: "surd", n: fs.n, d: fs.d, r: r, text: fracText(fs.n, fs.d, "√" + r) };
    }
    return null;
  }
  function squareFree(n) { for (var i = 2; i * i <= n; i++) if (n % (i * i) === 0) return false; return true; }
  function fracText(n, d, unit) {
    var sign = n < 0 ? "−" : "", an = Math.abs(n);
    var top = (an === 1 && unit ? "" : String(an)) + unit;
    return sign + top + (d === 1 ? "" : "⁄" + d);
  }

  // ------------------------------------------------------------------ AST -> LaTeX (to show how an expression was read)
  var FN_TEX = { asin: "\\sin^{-1}", acos: "\\cos^{-1}", atan: "\\tan^{-1}", sinh: "\\sinh", cosh: "\\cosh", tanh: "\\tanh",
    asinh: "\\sinh^{-1}", acosh: "\\cosh^{-1}", atanh: "\\tanh^{-1}", sin: "\\sin", cos: "\\cos", tan: "\\tan", ln: "\\ln",
    log: "\\log", abs: null, exp: "\\exp", int: "\\operatorname{Int}", round: "\\operatorname{Rnd}", pol: "\\operatorname{Pol}", rec: "\\operatorname{Rec}" };
  function texNum(src, v) {
    var s = String(src || v);
    var m = /^([0-9.]*)(?:[eEᴇ]([-+−]?)(\d+))?$/.exec(s.replace(/^ᴇ/, "1ᴇ"));
    if (m && m[3] != null) return (m[1] || "1") + "\\times10^{" + (m[2] && m[2] !== "+" ? "-" : "") + m[3] + "}";
    return s;
  }
  function toTex(n) {
    function wrap(x, cond) { return cond ? "\\left(" + x + "\\right)" : x; }
    function t(n) {
      switch (n.k) {
        case "num": return texNum(n.src, n.v);
        case "const": return n.src === "π" ? "\\pi" : "e";
        case "var": return n.v;
        case "ans": return "\\text{Ans}";
        case "rand": return "\\text{Ran\\#}";
        case "group": return "\\left(" + t(n.a) + "\\right)";
        case "neg": return "-" + wrap(t(n.a), n.a.k === "bin" && (n.a.op === "+" || n.a.op === "-"));
        case "post": {
          var inner = wrap(t(n.a), n.a.k === "bin" || n.a.k === "neg");
          return inner + ({ fact: "!", sq: "^{2}", cube: "^{3}", pct: "\\%", deg: "^{\\circ}", inv: "^{-1}" })[n.op];
        }
        case "bin": {
          var a = t(n.a), b = t(n.b);
          switch (n.op) {
            case "+": return a + "+" + b;
            case "-": return a + "-" + wrap(b, n.b.k === "bin" && (n.b.op === "+" || n.b.op === "-"));
            case "*":
              var pa = n.a.k === "bin" && (n.a.op === "+" || n.a.op === "-"), pb = n.b.k === "bin" && (n.b.op === "+" || n.b.op === "-");
              if (n.implicit) return wrap(a, pa) + (/^[0-9.]/.test(b) || /[0-9.]$/.test(a) && /^[0-9]/.test(b) ? "\\times " : "\\,") + wrap(b, pb);
              return wrap(a, pa) + "\\times " + wrap(b, pb || n.b.k === "neg");
            case "/": return "\\dfrac{" + a + "}{" + b + "}";
            case "nCr": return "{}^{" + a + "}C_{" + b + "}";
            case "nPr": return "{}^{" + a + "}P_{" + b + "}";
            case "^": return "{" + wrap(a, n.a.k !== "num" && n.a.k !== "const" && n.a.k !== "var" && n.a.k !== "group" && n.a.k !== "fn" && n.a.k !== "ans") + "}^{" + b + "}";
            case "root": return "\\sqrt[" + a + "]{" + b + "}";
          }
          break;
        }
        case "fn": {
          var as = n.args.map(t);
          if (n.f === "sqrt") return "\\sqrt{" + as[0] + "}";
          if (n.f === "cbrt") return "\\sqrt[3]{" + as[0] + "}";
          if (n.f === "abs") return "\\left|" + as[0] + "\\right|";
          if (n.f === "integral") return "\\int_{" + as[1] + "}^{" + as[2] + "}" + as[0] + "\\,dX";
          if (n.f === "deriv") return "\\left.\\frac{d}{dX}\\left(" + as[0] + "\\right)\\right|_{X=" + as[1] + "}";
          if (n.f === "sum") return "\\sum_{X=" + as[1] + "}^{" + as[2] + "}\\left(" + as[0] + "\\right)";
          if (n.f === "log" && as.length === 2) return "\\log_{" + as[0] + "}\\left(" + as[1] + "\\right)";
          return (FN_TEX[n.f] || "\\operatorname{" + n.f + "}") + "\\left(" + as.join(",\\,") + "\\right)";
        }
      }
      return "?";
    }
    return t(n);
  }

  // ------------------------------------------------------------------ solving
  // Solve f(X) = 0 near a guess. Returns { x, residual } or throws.
  function solve(f, guess) {
    guess = isFinite(guess) ? guess : 0;
    function safe(x) { try { var y = f(x); return isFinite(y) ? y : NaN; } catch (e) { return NaN; } }
    // Newton from the guess
    var x = guess;
    for (var i = 0; i < 60; i++) {
      var y = safe(x);
      if (isNaN(y)) break;
      if (Math.abs(y) < 1e-14) return { x: tidy(x), residual: y };
      var h = Math.max(1e-7, Math.abs(x) * 1e-7);
      var d = (safe(x + h) - safe(x - h)) / (2 * h);
      if (!isFinite(d) || d === 0) break;
      var nx = x - y / d;
      if (!isFinite(nx)) break;
      if (Math.abs(nx - x) <= 1e-13 * Math.max(1, Math.abs(nx))) {
        var ry = safe(nx);
        if (!isNaN(ry) && Math.abs(ry) < 1e-6 * Math.max(1, Math.abs(safe(guess)) || 1)) return { x: tidy(nx), residual: ry };
        break;
      }
      x = nx;
    }
    // scan outwards from the guess for a sign change, then bisect
    var spans = [1, 10, 100, 1e3, 1e4, 1e6, 1e9];
    for (var s = 0; s < spans.length; s++) {
      var R = spans[s], N = 400, best = null;
      var prevX = guess - R, prevY = safe(prevX);
      for (var k = 1; k <= N; k++) {
        var cx = guess - R + 2 * R * k / N, cy = safe(cx);
        if (!isNaN(prevY) && !isNaN(cy) && (prevY === 0 || prevY * cy < 0)) {
          var mid = Math.abs((prevX + cx) / 2 - guess);
          if (!best || mid < best.dist) best = { a: prevX, b: cx, fa: prevY, dist: mid };
        }
        prevX = cx; prevY = cy;
      }
      if (best) {
        var a = best.a, b = best.b, fa = best.fa;
        if (fa === 0) return { x: tidy(a), residual: 0 };
        for (var it = 0; it < 200; it++) {
          var m = (a + b) / 2, fm = safe(m);
          if (isNaN(fm)) break;
          if (fm === 0 || (b - a) / 2 < 1e-15 * Math.max(1, Math.abs(m))) { a = b = m; break; }
          if (fa * fm < 0) b = m; else { a = m; fa = fm; }
        }
        var root = (a + b) / 2, fr = safe(root);
        // a sign change across a pole is not a root
        if (!isNaN(fr) && Math.abs(fr) < 1e-6 * Math.max(1, Math.abs(safe(best.a)), Math.abs(safe(best.b)))) return { x: tidy(root), residual: fr };
      }
    }
    throw new CalcError("Can't Solve", "No solution found near this starting value");
  }

  // Polynomial roots (degree 1–4) by Durand–Kerner. coeffs: highest power first. Returns [{re, im}]
  function polyRoots(coeffs) {
    var c = coeffs.slice();
    while (c.length && c[0] === 0) c.shift();
    var n = c.length - 1;
    if (n < 1) throw math("Not an equation");
    var a0 = c[0];
    c = c.map(function (v) { return v / a0; });
    if (n === 1) return [{ re: tidy(-c[1]), im: 0 }];
    if (n === 2) {
      var B = c[1], C = c[2], disc = B * B - 4 * C;
      if (disc >= 0) {
        var sq = Math.sqrt(disc), r1 = (-B - (B < 0 ? -sq : sq)) / 2;   // stable form
        var r2 = r1 !== 0 ? C / r1 : -B - r1;
        return [{ re: tidy(Math.max(r1, r2)), im: 0 }, { re: tidy(Math.min(r1, r2)), im: 0 }];
      }
      var im = Math.sqrt(-disc) / 2;
      return [{ re: tidy(-B / 2), im: tidy(im) }, { re: tidy(-B / 2), im: tidy(-im) }];
    }
    function mul(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; }
    function sub(a, b) { return { re: a.re - b.re, im: a.im - b.im }; }
    function div(a, b) { var d = b.re * b.re + b.im * b.im; return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }; }
    function evalP(z) { var r = { re: 1, im: 0 }; for (var i = 1; i <= n; i++) r = { re: r.re * z.re - r.im * z.im + c[i], im: r.re * z.im + r.im * z.re }; return r; }
    var bound = 1 + Math.max.apply(null, c.slice(1).map(Math.abs));
    var roots = [];
    for (var i = 0; i < n; i++) {
      var ang = 2 * Math.PI * i / n + 0.4;
      roots.push({ re: bound * 0.5 * Math.cos(ang), im: bound * 0.5 * Math.sin(ang) });
    }
    for (var it = 0; it < 500; it++) {
      var change = 0;
      for (i = 0; i < n; i++) {
        var den = { re: 1, im: 0 };
        for (var j = 0; j < n; j++) if (j !== i) den = mul(den, sub(roots[i], roots[j]));
        var delta = div(evalP(roots[i]), den);
        roots[i] = sub(roots[i], delta);
        change = Math.max(change, Math.abs(delta.re) + Math.abs(delta.im));
      }
      if (change < 1e-15 * bound) break;
    }
    var out = roots.map(function (z) {
      var scale = Math.max(1, Math.abs(z.re));
      if (Math.abs(z.im) < 1e-9 * scale) z = { re: z.re, im: 0 };
      return { re: tidy(z.re), im: tidy(z.im) };
    });
    out.sort(function (p, q) { return (p.im !== 0) - (q.im !== 0) || q.re - p.re || q.im - p.im; });
    return out;
  }

  // Linear system A x = b by Gaussian elimination with partial pivoting.
  function linearSolve(A, b) {
    var n = b.length, M = A.map(function (row, i) { return row.slice().concat([b[i]]); });
    for (var col = 0; col < n; col++) {
      var piv = col;
      for (var r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      var scale = Math.max.apply(null, M.map(function (row) { return Math.abs(row[col]); })) || 1;
      if (Math.abs(M[piv][col]) < 1e-12 * scale) throw new CalcError("No unique solution", "The equations have no single solution");
      var tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
      for (r = 0; r < n; r++) {
        if (r === col) continue;
        var fct = M[r][col] / M[col][col];
        for (var k = col; k <= n; k++) M[r][k] -= fct * M[col][k];
      }
    }
    return M.map(function (row, i) { return tidy(row[n] / row[i]); });
  }

  // ------------------------------------------------------------------ convenience
  // Evaluate source text. opts: { angle, vars, ans, rand }
  function calc(src, opts) {
    var tree = parse(src);
    var ctx = { angle: (opts && opts.angle) || "deg", vars: (opts && opts.vars) || {}, ans: opts && opts.ans, rand: opts && opts.rand, bound: {} };
    return { tree: tree, value: evaluate(tree, ctx) };
  }
  // Build f(X) = left − right for an equation "left = right" (or "expr", meaning expr = 0).
  function equation(src, opts) {
    var sides = String(src).split("=");
    if (sides.length > 2) throw syntax("Only one = allowed");
    if (!sides[0].trim() || (sides.length === 2 && !sides[1].trim())) throw syntax("Both sides of = need something");
    var L = parse(sides[0]), R = sides.length === 2 ? parse(sides[1]) : { k: "num", v: 0 };
    return function (x) {
      var ctx = { angle: (opts && opts.angle) || "deg", vars: (opts && opts.vars) || {}, ans: opts && opts.ans, bound: { X: x } };
      var a = evaluate(L, ctx), b = evaluate(R, ctx);
      if (isPair(a) || isPair(b)) throw math("Pol/Rec cannot be solved");
      return a - b;
    };
  }

  var API = { tokenize: tokenize, parse: parse, evaluate: evaluate, calc: calc, equation: equation, solve: solve,
    polyRoots: polyRoots, linearSolve: linearSolve, integrate: integrate, derivative: derivative,
    parts: parts, formatText: formatText, formatPlain: formatPlain, exactForm: exactForm, fraction: fraction, toTex: toTex,
    isPair: isPair, CalcError: CalcError, VARS: VARS, sup: sup };
  root.QCalc = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
