// Small DOM test double for event/state tests; it does not simulate browser layout.
const voidTags = new Set(['img', 'input', 'br', 'hr', 'meta', 'link']);
const decode = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
class Element {
  constructor(tag, document) {
    this.tagName = tag; this.ownerDocument = document; this.children = []; this.attrs = {}; this.listeners = {};
    this.style = {}; this.parentElement = null; this._text = ''; this._value = undefined; this.captures = new Set(); this.scale = 1;
    this.classList = {
      contains: c => this.className.split(/\s+/).includes(c),
      add: c => this.classList.toggle(c, true),
      remove: c => this.classList.toggle(c, false),
      toggle: (c, on) => {
        const classes = new Set(this.className.split(/\s+/).filter(Boolean));
        if (on === undefined) on = !classes.has(c);
        if (on) classes.add(c); else classes.delete(c);
        this.className = [...classes].join(' '); return on;
      },
    };
  }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  get hidden() { return this.hasAttribute('hidden'); }
  set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get open() { return this.hasAttribute('open'); }
  set open(v) { if (v) this.attrs.open = ''; else delete this.attrs.open; }
  get id() { return this.attrs.id || ''; }
  set id(v) { this.attrs.id = v; }
  get isConnected() { return this === this.ownerDocument || !!this.parentElement?.isConnected; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this.replaceChildren(); this._text = String(v); }
  get value() {
    if (this._value !== undefined) return this._value;
    if (this.tagName === 'select') return (this.querySelector('[selected]') || this.querySelector('option'))?.getAttribute('value') || '';
    return this.getAttribute('value') || '';
  }
  set value(v) { this._value = v; }
  set innerHTML(html) {
    this.replaceChildren();
    const stack = [this];
    for (const token of html.match(/<[^>]+>|[^<]+/g) || []) {
      if (token.startsWith('</')) { stack.pop(); continue; }
      if (token.startsWith('<')) {
        const m = /^<([\w-]+)/.exec(token); if (!m) continue;
        const el = new Element(m[1], this.ownerDocument);
        for (const a of token.slice(m[0].length, -1).matchAll(/([^\s=/>]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)) {
          el.setAttribute(a[1], decode(a[2] ?? a[3] ?? a[4] ?? ''));
        }
        stack.at(-1).appendChild(el);
        if (!voidTags.has(m[1])) stack.push(el);
      } else {
        const text = new Element('#text', this.ownerDocument); text._text = decode(token); stack.at(-1).appendChild(text);
      }
    }
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  hasAttribute(k) { return Object.hasOwn(this.attrs, k); }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(el) { el.remove(); el.parentElement = this; this.children.push(el); return el; }
  replaceChildren(...items) { for (const c of this.children) c.parentElement = null; this.children = []; this._text = ''; for (const el of items) this.appendChild(el); }
  remove() { if (this.parentElement) { const a = this.parentElement.children; a.splice(a.indexOf(this), 1); this.parentElement = null; } }
  before(el) { const p = this.parentElement; el.remove(); p.children.splice(p.children.indexOf(this), 0, el); el.parentElement = p; }
  replaceWith(el) { if (!this.parentElement) return; this.before(el); this.remove(); }
  matches(selector) {
    return selector.split(',').some(part => {
      const chain = part.trim().split(/\s+/); const leaf = chain.pop();
      if (leaf.startsWith('.')) { if (!this.classList.contains(leaf.slice(1))) return false; }
      else if (leaf.startsWith('#')) { if (this.id !== leaf.slice(1)) return false; }
      else {
        const m = /^([\w-]+)?(?:\[([^=\]]+)(?:=["']?([^\]"']+)["']?)?\])?$/.exec(leaf);
        if (!m || (m[1] && m[1] !== this.tagName) || (m[2] && !this.hasAttribute(m[2])) || (m[3] && this.getAttribute(m[2]) !== m[3])) return false;
      }
      return !chain.length || !!this.parentElement?.closest(chain.join(' '));
    });
  }
  querySelectorAll(selector) { return this.children.flatMap(c => [...(c.matches(selector) ? [c] : []), ...c.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector) || null; }
  contains(el) { return el === this || this.children.some(c => c.contains(el)); }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter(f => f !== fn); }
  emit(type, props = {}) {
    const event = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...props };
    for (let el = this; el; el = el.parentElement) for (const fn of el.listeners[type] || []) fn.call(el, event);
  }
  click() { if (!this.disabled) this.emit('click'); }
  focus() { this.ownerDocument.activeElement = this; }
  scrollIntoView() {}
  showModal() { this.open = true; }
  close() { this.open = false; queueMicrotask(() => this.emit('close')); }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) { this.captures.delete(id); }
  get viewBox() { const a = this.getAttribute('viewBox').split(' ').map(Number); return { baseVal: { width: a[2], height: a[3] } }; }
  getScreenCTM() { return { inverse: () => ({ scale: this.scale }) }; }
  createSVGPoint() { return { x: 0, y: 0, matrixTransform(m) { return { x: this.x / m.scale, y: this.y / m.scale }; } }; }
}
function makeDOM() {
  const document = new Element('#document'); document.ownerDocument = document;
  document.createElement = tag => new Element(tag, document);
  document.createElementNS = (_, tag) => new Element(tag, document);
  document.createComment = () => new Element('#comment', document);
  document.getElementById = id => document.querySelector('#' + id);
  document.documentElement = document.appendChild(document.createElement('html'));
  document.body = document.documentElement.appendChild(document.createElement('body'));
  document.activeElement = document.body; document.readyState = 'loading';
  const window = new Element('window', document); window.scrollTo = () => {};
  return { document, window };
}
module.exports = { makeDOM };
