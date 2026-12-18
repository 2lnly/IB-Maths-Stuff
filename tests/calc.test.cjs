// node --test tests/calc.test.cjs
// The calculator engine behind the floating calculator (site/calc.js): parsing, Casio-style rules, formats and solvers.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../site/calc.js');

const val = (src, opts) => C.calc(src, opts).value;
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const err = (src, kind, opts) => assert.throws(() => val(src, opts), e => e instanceof C.CalcError && e.kind === kind);

test('precedence, implicit multiplication and Casio input forms', () => {
  assert.equal(val('2+3×4'), 14);
  assert.equal(val('2^3^2'), 512);
  assert.equal(val('−2²'), -4);
  assert.equal(val('2(3+4)'), 14);
  assert.equal(val('6÷2(1+2)'), 1);         // implied × binds tighter than ÷, as on a ClassWiz
  assert.equal(val('(1+2'), 3);              // a missing ) at the end is closed for you, as on the calculator
  assert.equal(val('5!'), 120);
  assert.equal(val('5nCr2'), 10);
  assert.equal(val('5nPr2'), 20);
  assert.equal(val('3ˣ√8'), 2);
  assert.equal(val('√(16)'), 4);
  assert.equal(val('Abs(−3)'), 3);
  near(val('2π'), 2 * Math.PI);
  near(val('6.63ᴇ−34×3ᴇ8÷500ᴇ−9'), 3.978e-19);
  near(val('4πᴇ−7'), 4 * Math.PI * 1e-7);
});

test('angle units, exact trig values and errors', () => {
  assert.equal(val('sin(30)'), 0.5);
  assert.equal(val('cos(90)'), 0);
  assert.equal(val('tan(45)'), 1);
  near(val('sin(π÷6)', { angle: 'rad' }), 0.5);
  near(val('sin⁻¹(0.5)'), 30);
  near(val('sin(100)', { angle: 'grad' }), 1);
  err('tan(90)', 'Math ERROR');
  err('1÷0', 'Math ERROR');
  err('√(−1)', 'Math ERROR');
  err('2××3', 'Syntax ERROR');
});

test('Ans and variables', () => {
  assert.equal(val('Ans×2', { ans: 21 }), 42);
  assert.equal(val('A+B', { vars: { A: 2, B: 5 } }), 7);
  assert.equal(val('2A', { vars: { A: 4 } }), 8);
});

test('Pol and Rec give pairs', () => {
  const p = val('Pol(3,4)');
  assert.ok(C.isPair(p));
});

test('display formats: Norm, Fix, Sci, ENG', () => {
  assert.equal(C.formatText(6.783185307179586), '6.783185307');
  assert.equal(C.formatText(3.978e-19), '3.978×10⁻¹⁹');
  assert.equal(C.formatText(1 / 3, { kind: 'fix', digits: 2 }), '0.33');
  assert.equal(C.formatText(12345, { kind: 'sci', digits: 3 }), '1.23×10⁴');
  assert.equal(C.formatText(0.00047, { kind: 'eng' }), '470×10⁻⁶');
});

test('S⇔D finds fractions, multiples of π and surds', () => {
  assert.equal(C.exactForm(0.75).text, '3⁄4');
  assert.equal(C.exactForm(Math.PI / 2).text, 'π⁄2');
  assert.equal(C.exactForm(Math.SQRT2 / 2).text, '√2⁄2');
  assert.equal(C.exactForm(5), null);
});

test('solvers: equation in X, polynomials and simultaneous equations', () => {
  near(C.solve(C.equation('X²=2'), 1).x, Math.SQRT2);
  near(C.solve(C.equation('cos(X)=X', { angle: 'rad' }), 0.5).x, 0.7390851332);
  assert.deepEqual(C.polyRoots([1, -3, 2]).map(r => r.re), [2, 1]);
  const z = C.polyRoots([1, 0, 1]);
  assert.deepEqual(z.map(r => [r.re, r.im]), [[0, 1], [0, -1]]);
  const cubic = C.polyRoots([1, -6, 11, -6]).map(r => r.re).sort();
  cubic.forEach((r, i) => near(r, i + 1));
  assert.deepEqual(C.linearSolve([[2, 1], [1, -1]], [5, 1]), [2, 1]);
  assert.throws(() => C.linearSolve([[1, 2], [2, 4]], [1, 2]), C.CalcError);
});

test('calculus helpers', () => {
  near(C.integrate(x => x * x, 0, 3), 9, 1e-8);
  near(C.derivative(x => Math.sin(x), 0), 1, 1e-7);
});
