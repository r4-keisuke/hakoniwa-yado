// ゲームをブラウザなしで動かす: jsdom に本物の画布をつなぎ、指の動きをまねる
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { JSDOM, VirtualConsole } from 'jsdom';

const page = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
const PEEK = `window.game={hajime,daiOpen,get daimei(){return daimei},enBasho,enU,enMieru,enL,joMei,IJIN,palOf,ijCome,ijPick,ijNow,isIj,isTk,get ij(){return ij},ijWaza,stepIj,get enkai(){return enkai},set enkai(v){enkai=v},enStart,stepEnkai,enNow,get S(){return S},joken,omoi,machi,atta,meiboKita,HON,get kita(){return kita},set kita(v){kita=v},packInns,addInns,hidden,tobiraNow,sprite,get sel(){return sel},get guests(){return guests},get store(){return store},get GW(){return GW},get GD(){return GD},get weather(){return wxNow},view,frame,loadInn,pick(o){tool=null;sel=o;pop='';refresh()},get tool(){return tool},get ghost(){return ghost()},okKari,step,render,P,fits,dimOf,rectOf,handles,isRoom,KINDS,ITEMS,person,snap,changed:after,whose,ins:()=>getNav().ins,HANA,hanaOf,hanaMie,flood,stepChou,get mebae(){return mebae},get chou(){return chou},get hanaBan(){return hanaBan},BUSHO,isBu,buChance,buPick,buCome,umaAt,buNow,newBu,get bu(){return bu},get clock(){return clock},nav:getNav,shiSeats,shiPlan,shiBlk,SHI,sits,get draft(){return draft},get away(){return away},dry,wetNow,get light(){return [nightT,eveT,asaT]},get hour(){return hour},set hour(v){hour=v},tokiNow,DAY,get band(){return band},get muki(){return muki},mawasu,packOf,cellF,ten:(x,y,k=0)=>{const n=(Math.floor((x+y)*8-k)+CY)*BW+Math.round((x-y)*16)+CX;return {o:cel[n]<0?S.objs.find(o=>o.id===ids[n]):null,c:day[n]}},undo,redo,restore,SUKE,get gazo(){return day.slice()},get nushi(){return ids.slice()},oshii};\n`;
// 試験に使う小さな宿。だれでも入れる内湯が1つと、外の湯が1つ
export function niwa() {
  const GW = 16, GD = 16;
  const f = Array(GW * GD).fill('g'), fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f[y * GW + x] = c; };
  fill(3, 8, 4, 15, 's'); fill(5, 10, 8, 10, 's'); fill(8, 1, 15, 8, 'j'); fill(9, 9, 9, 10, 's');
  return { name: 'ぽかぽかの宿', toki: 'hiru', floor: f.join(''), objs: [
    { t: 'room', x: 0, y: 0, w: 8, d: 8, r: 0, c: 1, wall: 2, f: 't' }, { t: 'bath', x: 2, y: 0, w: 5, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }, { t: 'arai', x: 0, y: 3, r: 1, c: 0 }, { t: 'kake', x: 7, y: 4, r: 0, c: 0 },
    { t: 'bath', x: 9, y: 3, w: 6, d: 5, r: 0, c: 0, rim: 'rock', round: 1 }, ...[9, 10, 11, 12, 13, 14].map(x => ({ t: 'kabe', x, y: 0, r: 0, c: 4 })), { t: 'sakura', x: 15, y: 2, r: 0, c: 0 }, { t: 'momiji', x: 15, y: 8, r: 0, c: 0 }, { t: 'toro', x: 8, y: 2, r: 0, c: 0 },
    { t: 'mon', x: 3, y: 13, r: 0, c: 1 }, { t: 'kasa', x: 6, y: 12, r: 0, c: 0 }, { t: 'house', st: 'kyaku', x: 11, y: 11, w: 4, d: 3, r: 0, fl: 1, roof: 2, c: 1 }, { t: 'matsu', x: 1, y: 11, r: 0, c: 0 }, { t: 'shiba', x: 9, y: 11, r: 0, c: 0 }, { t: 'cho', x: 1, y: 14, r: 0, c: 0 } ] };
}
export const wait = ms => new Promise(r => setTimeout(r, ms));

export function start({ w = 1180, h = 600, saved = null, other = {}, view = null, first = false, ears = null, dai = false } = {}) {   // first: はじめて開いた人の宿のまま
  let plain = null; const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(String(e.detail || e))); vc.on('error', e => errors.push(String(e)));
  if (!page.includes('\nboot();')) throw Error('boot() が見つからない');
  const { window: win } = new JSDOM((first ? page : page.replaceAll('loadInn(sample())', () => `loadInn(${JSON.stringify(niwa())})`)).replace('\nboot();', () => '\nboot();\n' + PEEK), {
    runScripts: 'dangerously', url: 'https://example.test/sub/', virtualConsole: vc, beforeParse(win) {
      Object.assign(win, { innerWidth: w, innerHeight: h, devicePixelRatio: 2, TextEncoder, TextDecoder, Response, CompressionStream, DecompressionStream, Uint8Array, Blob, File, requestAnimationFrame() {}, ...(ears ? { AudioContext: ears } : {}) });
      if (view) win.visualViewport = view;
      for (const k in other) win.localStorage.setItem(k, other[k]);
      if (saved) win.localStorage.setItem('onsen-yado.v2', saved);
      const real = new WeakMap(), of = c => { if (!real.has(c)) { const r = createCanvas(+c.getAttribute('width') || 300, +c.getAttribute('height') || 150), g = r.getContext('2d'), draw = g.drawImage.bind(g); g.drawImage = (i, ...a) => draw(i instanceof win.HTMLCanvasElement ? of(i) : i, ...a); real.set(c, r); } return real.get(c); };
      const C = win.HTMLCanvasElement.prototype; for (const k of ['width', 'height']) Object.defineProperty(C, k, { get() { return of(this)[k]; }, set(v) { of(this)[k] = Math.round(v); } });
      C.getContext = function () { return of(this).getContext('2d'); }; C.toBlob = function (f) { f(new Blob([of(this).toBuffer('image/png')])); }; C.setPointerCapture = () => {};
      win.URL.createObjectURL = () => 'blob:x'; win.URL.revokeObjectURL = () => {};
      const D = win.HTMLDialogElement.prototype; D.showModal = function () { this.setAttribute('open', ''); }; D.close = function () { this.removeAttribute('open'); }; Object.defineProperty(D, 'open', { get() { return this.hasAttribute('open'); }, configurable: true });
      win.Element.prototype.getBoundingClientRect = function () { return this.id === 'top' ? { top: 0, bottom: 78 } : this.id === 'dock' ? { top: h - 124, bottom: h } : { top: 0, bottom: 0 }; }; plain = new Set(Object.getOwnPropertyNames(win));
    },
  });
  const $ = id => win.document.getElementById(id), game = win.game, cv = $('cv'); if (!dai) game.hajime();
  const Pointer = win.PointerEvent || class extends win.MouseEvent { constructor(t, o) { super(t, o); this.pointerId = o.pointerId; } };
  const touch = (type, [x, y], pointerId = 1) => cv.dispatchEvent(new Pointer(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId, button: 0 }));
  return {
    win, $, game, errors, touch, at: (x, y, z = 0) => game.P(x, y, z),
    click(e) { const b = typeof e === 'string' ? win.document.querySelector(e) : e; if (!b) throw Error('ボタンがない: ' + e); b.click(); },
    toki(k) { win.document.querySelector('#night').click(); win.document.querySelector(`[data-toki="${k}"]`).click(); },   // 時間をえらぶ
    choose(name) { const b = [...$('cards').children].find(c => c.getAttribute('aria-label')?.includes(name)); if (!b) throw Error('品物がない: ' + name); b.click(); return b; },   // カードをえらぶだけ
    card(name) {                                      // カードをえらんで、まん中に近い置ける所に置いて、それをえらぶ
      this.choose(name); if (game.tool?.k !== 'oku') return; const [a, b] = [game.GW / 2, game.GD / 2], l = Array.from({ length: game.GW * game.GD }, (_, i) => [i % game.GW + .5, (i / game.GW | 0) + .5]).sort((p, q) => Math.hypot(p[0] - a, p[1] - b) - Math.hypot(q[0] - a, q[1] - b));
      for (const c of l) { this.tap(this.at(...c)); if (game.sel && game.ghost.ok) break; } this.click('[data-act="oku"]'); game.pick(game.S.objs.at(-1));
    },
    tap(p) { touch('pointerdown', p); touch('pointerup', p); },
    hold(p, sec = .6) { touch('pointerdown', p); this.wait(sec); touch('pointerup', p); },   // 長くおす
    wait(sec) { for (let i = 0; i <= sec * 20; i++) game.frame(this.now = (this.now || 1000) + 50); },
    drag(p, q, n = 8) { touch('pointerdown', p); for (let i = 1; i <= n; i++) touch('pointermove', [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]); touch('pointerup', q); },
    turn(w2, h2) { win.innerWidth = w2; win.innerHeight = h2; game.frame(1); },
    run(sec) { for (let i = 0; i < sec * 20; i++) game.step(.05); },
    leaks: () => Object.getOwnPropertyNames(win).filter(k => !plain.has(k) && k !== 'game' && !win.document.getElementById(k)),   // 名前を決めずに使った変数。本物のブラウザでは、そこで止まる
    saved: () => win.localStorage.getItem('onsen-yado.v2'),
  };
}
