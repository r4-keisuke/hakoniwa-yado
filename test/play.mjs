// ゲームをブラウザなしで動かす: jsdom に本物の画布をつなぎ、指の動きをまねる
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { JSDOM, VirtualConsole } from 'jsdom';

const page = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
const PEEK = `window.game={get S(){return S},get sel(){return sel},get guests(){return guests},get store(){return store},get GW(){return GW},get GD(){return GD},get weather(){return wxNow},view,frame,loadInn,pick(o){sel=o;pop='';refresh()},step,render,P,fits,dimOf,rectOf,handles,isRoom,KINDS,person,snap,changed:after};\n`;
export const wait = ms => new Promise(r => setTimeout(r, ms));

export function start({ w = 1180, h = 600, saved = null, other = {}, view = null } = {}) {
  const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(String(e.detail || e))); vc.on('error', e => errors.push(String(e)));
  if (!page.includes('\nboot();')) throw Error('boot() が見つからない');
  const { window: win } = new JSDOM(page.replace('\nboot();', () => '\nboot();\n' + PEEK), {
    runScripts: 'dangerously', url: 'https://example.test/sub/', virtualConsole: vc, beforeParse(win) {
      Object.assign(win, { innerWidth: w, innerHeight: h, devicePixelRatio: 2, TextEncoder, TextDecoder, Response, CompressionStream, DecompressionStream, Uint8Array, Blob, File, requestAnimationFrame() {} });
      if (view) win.visualViewport = view;
      for (const k in other) win.localStorage.setItem(k, other[k]);
      if (saved) win.localStorage.setItem('onsen-yado.v2', saved);
      const real = new WeakMap(), of = c => { if (!real.has(c)) { const r = createCanvas(+c.getAttribute('width') || 300, +c.getAttribute('height') || 150), g = r.getContext('2d'), draw = g.drawImage.bind(g); g.drawImage = (i, ...a) => draw(i instanceof win.HTMLCanvasElement ? of(i) : i, ...a); real.set(c, r); } return real.get(c); };
      const C = win.HTMLCanvasElement.prototype; for (const k of ['width', 'height']) Object.defineProperty(C, k, { get() { return of(this)[k]; }, set(v) { of(this)[k] = Math.round(v); } });
      C.getContext = function () { return of(this).getContext('2d'); }; C.toBlob = function (f) { f(new Blob([of(this).toBuffer('image/png')])); }; C.setPointerCapture = () => {};
      win.URL.createObjectURL = () => 'blob:x'; win.URL.revokeObjectURL = () => {};
      const D = win.HTMLDialogElement.prototype; D.showModal = function () { this.setAttribute('open', ''); }; D.close = function () { this.removeAttribute('open'); }; Object.defineProperty(D, 'open', { get() { return this.hasAttribute('open'); }, configurable: true });
      win.Element.prototype.getBoundingClientRect = function () { return this.id === 'top' ? { top: 0, bottom: 78 } : this.id === 'dock' ? { top: h - 124, bottom: h } : { top: 0, bottom: 0 }; };
    },
  });
  const $ = id => win.document.getElementById(id), game = win.game, cv = $('cv');
  const Pointer = win.PointerEvent || class extends win.MouseEvent { constructor(t, o) { super(t, o); this.pointerId = o.pointerId; } };
  const touch = (type, [x, y], pointerId = 1) => cv.dispatchEvent(new Pointer(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId, button: 0 }));
  return {
    win, $, game, errors, touch, at: (x, y, z = 0) => game.P(x, y, z),
    click(e) { const b = typeof e === 'string' ? win.document.querySelector(e) : e; if (!b) throw Error('ボタンがない: ' + e); b.click(); },
    card(name) { const b = [...$('cards').children].find(c => c.getAttribute('aria-label')?.includes(name)); if (!b) throw Error('品物がない: ' + name); b.click(); },
    tap(p) { touch('pointerdown', p); touch('pointerup', p); },
    drag(p, q, n = 8) { touch('pointerdown', p); for (let i = 1; i <= n; i++) touch('pointermove', [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]); touch('pointerup', q); },
    turn(w2, h2) { win.innerWidth = w2; win.innerHeight = h2; game.frame(1); },
    run(sec) { for (let i = 0; i < sec * 20; i++) game.step(.05); },
    saved: () => win.localStorage.getItem('onsen-yado.v2'),
  };
}
