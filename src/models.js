// はこにわ温泉宿: ドット絵のもとになる形
// 1マス = 16×16の小さな粒。粒を積んで形を作り、ななめ上から1粒ずつ点に写す。だから全部が本物のドット絵になる。
'use strict';
const Q = 16;
const hexc = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const pack = (r, g, b) => (255 << 24 | (b & 255) << 16 | (g & 255) << 8 | r & 255) >>> 0;
const INK = hexc('#3b2447'), COOL = hexc('#4a3f8c');
const ramps = new Map();
// 1つの色から、上・左・右・ふちの4色を作る
function ramp(hex) {
  let r = ramps.get(hex); if (r) return r; const c = hexc(hex), m = (t, k = COOL) => pack(...c.map((v, i) => Math.round(v + (k[i] - v) * t)));
  r = [m(0), m(.15), m(.34), m(.62, INK)]; ramps.set(hex, r); return r;
}
const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// ---- 庭を見る向き ----
// muki は 0〜3。S の中の物・ゆか・人は、いつも「今の向きから見た値」で持ち、セーブと「もどす」に書く時だけ、向き0の値にもどす(game.js の moto)。
// だから、かく・さわる・置くのしくみは、向きを知らなくてよい。1回まわすと、庭 W×D の点 (x, y) は (y, W - x) に来る
let muki = 0;
const turnXY = (x, y, n, w, d) => n === 0 ? [x, y] : n === 1 ? [y, w - x] : n === 2 ? [w - x, d - y] : [d - y, x];   // 点。マスや粒は、w と d から1を引いてわたす
const nagai = (w, d) => w > d || w === d && !(muki & 1);   // 横長か。正方形は、向き0の時の長い方をおぼえておく
const F = { water: 1, fall: 2, lit: 4, awa: 16, moya: 32, kuro: 64, seam: 128, dry: 128 };   // 8 は水たまり(game.js)

class Vox {
  constructor(w, d, r = 0, h = 64) {                // w,dは回す前のマス数
    this.w = w * Q; this.d = d * Q; this.r = r; this.h = h; this.pad = 6;
    [this.W, this.D] = r % 2 ? [this.d, this.w] : [this.w, this.d]; this.SX = this.W + 12; this.SY = this.D + 12;
    this.c = new Array(this.SX * this.SY * h); this.f = new Uint8Array(this.SX * this.SY * h);
  }
  raw(i, j, k, c, f = 0) { if (k < 0 || k >= this.h || !c || i < -6 || j < -6 || i >= this.W + 6 || j >= this.D + 6) return; const n = (k * this.SY + j + 6) * this.SX + i + 6; this.c[n] = c; this.f[n] = f; }   // 今の向きから見た場所に、そのまま置く
  at(i, j) { const { w, d, r } = this; return r === 0 ? [i, j] : r === 1 ? [j, w - 1 - i] : r === 2 ? [w - 1 - i, d - 1 - j] : [d - 1 - j, i]; }
  set(i, j, k, c, f = 0) { if (k < 0 || k >= this.h || !c) return; const [x, y] = this.at(i, j), X = x + 6, Y = y + 6; if (X < 0 || Y < 0 || X >= this.SX || Y >= this.SY) return; const n = (k * this.SY + Y) * this.SX + X; this.c[n] = c; this.f[n] = f; }
  box(i0, j0, k0, w, d, h, c, f) { const g = typeof c === 'function' ? c : null; for (let k = k0; k < k0 + h; k++) for (let j = j0; j < j0 + d; j++) for (let i = i0; i < i0 + w; i++) this.set(i, j, k, g ? g(i, j, k) : c, f); }
  ball(ci, cj, ck, r, c, rz = r, f) { const g = typeof c === 'function' ? c : null; for (let k = Math.max(0, Math.floor(ck - rz)); k <= ck + rz; k++) for (let j = Math.floor(cj - r); j <= cj + r; j++) for (let i = Math.floor(ci - r); i <= ci + r; i++) if (((i - ci) / r) ** 2 + ((j - cj) / r) ** 2 + ((k - ck) / rz) ** 2 <= 1) this.set(i, j, k, g ? g(i, j, k) : c, f); }
  cyl(ci, cj, k0, r, h, c, r2 = r, f) { const g = typeof c === 'function' ? c : null; for (let k = 0; k < h; k++) { const R = r + (r2 - r) * k / Math.max(1, h - 1); for (let j = Math.floor(cj - R); j <= cj + R; j++) for (let i = Math.floor(ci - R); i <= ci + R; i++) if ((i - ci) ** 2 + (j - cj) ** 2 <= R * R) this.set(i, j, k0 + k, g ? g(i, j, k0 + k) : c, f); } }
  clear(i0, j0, k0, w, d, h) { for (let k = k0; k < k0 + h; k++) for (let j = j0; j < j0 + d; j++) for (let i = i0; i < i0 + w; i++) { const [x, y] = this.at(i, j); this.c[(k * this.SY + y + 6) * this.SX + x + 6] = undefined; } }
  // 粒 → 点。dは奥行き(大きいほど手前)
  render() {
    const { SX, SY, h, c, f } = this, ox = SY + 1, oy = h, w = SX + SY + 2, H = ((SX + SY) >> 1) + h + 3;
    const col = new Uint32Array(w * H), dep = new Int16Array(w * H).fill(-999), flg = new Uint8Array(w * H), edge = new Uint32Array(w * H);
    const px = (x, y, d, C, e, fl) => { const n = y * w + x; if (d >= dep[n]) { dep[n] = d; col[n] = C; edge[n] = e; flg[n] = fl; } };
    for (let k = 0; k < h; k++) for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) {
      const n = (k * SY + j) * SX + i, C = c[n]; if (!C) continue;
      const up = k + 1 < h && c[n + SX * SY], lf = j + 1 < SY && c[n + SX], rt = i + 1 < SX && c[n + 1]; if (up && lf && rt) continue;
      const [a, b, q, e] = ramp(C), x = i - j + ox, y = ((i + j) >> 1) - k + oy, d = i + j + k, fl = f[n];
      if (!up) { px(x - 1, y, d, a, e, fl); px(x, y, d, a, e, fl); }
      px(x - 1, y + 1, d, lf ? (up ? q : a) : b, e, fl & ~1 | (up ? 0 : fl & 1)); px(x, y + 1, d, rt ? (up ? b : a) : q, e, fl & ~1 | (up ? 0 : fl & 1));
    }
    const out = col.slice();                         // ふちどり
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const n = y * w + x; if (!col[n] || flg[n] & 3) continue; const D = dep[n], far = m => !col[m] || D - dep[m] > 9; if ((x && far(n - 1)) || (x + 1 < w && far(n + 1)) || (y && far(n - w)) || (y + 1 < H && !col[n + w])) out[n] = edge[n]; }
    if (this.kao && this.r !== 2) { const { i, j, k, col: q, yoko } = this.kao, map = this.r === 0 ? this.kao.map : this.r === 1 ? yoko : yoko.map(l => [...l].reverse().join('')), x0 = Math.round(i - j) + ox - (map[0].length >> 1) - 1, y0 = Math.round((i + j) / 2 + 6 - k) + oy; map.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const n = (y0 + y) * w + x0 + x; if (q[r[x]] && col[n]) out[n] = pack(...hexc(q[r[x]])); } }); }   // 点でかいた顔。横からはよこ顔(yoko)、うしろからはなし
    return { w, h: H, ox, oy: oy + 6, dd: -12, col: out, dep, flg };
  }
}

// ---- 素材の模様 ----
const M = {
  hinoki: (i, j, k) => { const p = (i + 8) % 32 < 1; return p ? '#c98f4e' : hash(i >> 3, j, k) > .82 ? '#ecbd7a' : '#f5cf92'; },
  wood: (i, j, k) => j % 5 === 0 ? '#9c6236' : hash(i >> 2, j, k) > .8 ? '#c08147' : '#cd8f52',
  dark: (i, j, k) => hash(i, j >> 1, k >> 2) > .8 ? '#7a4a30' : '#8a5638',
  rock: s => { const c = ['#a3a6b3', '#bfbdb6', '#8a8ea2'][s % 3], a = lighter(c, .16), b = lighter(c, -.12); return (i, j, k) => { const n = hash(i >> 2, j >> 2, (k >> 1) + s); return n > .88 ? a : n < .1 ? b : c; }; },
  stone: (i, j, k) => (i + (j >> 3) % 2 * 5) % 10 === 0 || j % 8 === 0 ? '#8d8f9e' : hash(i >> 1, j >> 1, k) > .85 ? '#c6c6c8' : '#b5b6bc',
  tile: (i, j, k) => (i % 4 === 0 || (j + k) % 4 === 0) ? '#b9d3e6' : ((i >> 2) + ((j + k) >> 2)) % 2 ? '#ffffff' : '#74b7e8',
  granite: (i, j, k) => { const n = hash(i, j, k); return n > .9 ? '#8b86a0' : n < .1 ? '#4d4862' : '#645e78'; },
  moss: (i, j, k) => hash(i >> 1, j >> 1, k) > .6 ? '#7ec25a' : '#66ab4d',
  leaf: (a, b) => (i, j, k) => hash(i >> 1, j >> 1, k >> 1) > .62 ? b : a,
};
// お湯の種類。0〜5は色だけ、6はあわがのぼり、7は白いもやが動き、8はこいほど暗い。保存は c の番号なので、ならびは変えず、うしろに足す
const WATERS = ['#5fcdeb', '#bfeee4', '#8fdc9c', '#ffb48f', '#ffd95e', '#b9a4f0', '#3fbfe0', '#d9ebf8', '#4a2e24'], WNAME = ['とうめい', 'にごり湯', '緑の湯', '赤湯', 'ゆず湯', 'ラベンダー', 'たんさん湯', 'すいそ湯', '黒湯'], AWA = 6, MOYA = 7, KURO = 8;
// 黒湯は、ふちに近い浅い所ほど茶色くすけて見える。e はふちからの粒の数、h はお湯のはばの半分(小さい湯ぶねでも、まん中は黒くする)
const KUROS = ['#d99b4e', '#b87838', '#965b2e', '#774527', '#5e3826', '#4a2e24'], kuro = (e, i, j, h) => { const q = Math.min(5, Math.max(0, e / Math.min(2, h / 8) + (hash(i >> 1, j >> 1, 5) - .5) * .9 | 0)); return q === 5 && hash(i >> 2, j >> 1, 8) > .93 ? '#5c392b' : KUROS[q]; };
const falls = c => c === KURO ? ['#c98f52', '#a9692f', '#f3dcb4'] : ['#d6f6ff', '#a9e6fb', '#ffffff'];   // 落ちるお湯の色: 明るい、こい、しぶき
const wflag = c => F.water | (c === AWA ? F.awa : c === MOYA ? F.moya : c === KURO ? F.kuro : 0);
// あわともやの絵。画面の点(x,y)と時間から色を決めるので、お湯が何マスあっても重さは点の数だけ。hi は白、lo はかげの色
function liquid(c, fl, x, y, T, hi, lo, mix) {
  if (fl & F.moya) {                                // こまかい白いもやが、ゆっくり流れる
    const s = Math.sin(x * .1 + y * .23 + T * .55) + Math.sin(x * .063 - y * .31 - T * .42) + Math.sin((x + y * 2) * .047 + T * .3), g = ((x & 1) * 2 + (y & 1) * 3) % 4 * .16;
    return s > .55 + g ? mix(c, hi, .85) : s < -1.15 + g ? mix(c, lo, .3) : hash(x, y + Math.floor(T * 5)) > .982 ? mix(c, hi, .8) : c;
  }
  const v = y >> 2, u = Math.floor((x + (v & 1) * 3) / 6), h1 = hash(u, v, 9), p1 = T * (.8 + h1 * .5) + h1 * 9, e1 = Math.floor(p1);   // 小さいあわ
  if (hash(u, v, e1 & 63) > .45 && x + (v & 1) * 3 - u * 6 === 1 + (h1 * 4 | 0) && y - v * 4 === 3 - ((p1 - e1) * 4 | 0)) return mix(c, hi, .85);
  const cy = Math.floor(y / 7), sx = x + (cy & 1) * 6, cx = Math.floor(sx / 12), h = hash(cx, cy, 3), p = T * (.42 + h * .22) + h * 7, e = Math.floor(p), f = p - e, a = hash(cx, cy, e & 63); if (a > .8) return c;   // 大きいあわ
  const dx = sx - cx * 12 - 3 - Math.floor(a * 7), dy = y - cy * 7 - 5 + Math.floor(f * 4), d = dx * dx + dy * dy, r = f < .25 ? 1 : f < .9 ? 5 : 0;
  return d > r ? c : r === 5 && d < 2 ? mix(c, hi, dx < 0 || dy < 0 ? .75 : .3) : mix(c, hi, .92);
}
const RIMS = { hinoki: { name: 'ひのき', f: M.hinoki, t: 4, h: 7 }, rock: { name: '岩', f: null, t: 6, h: 5 }, tile: { name: 'タイル', f: M.tile, t: 4, h: 6 }, granite: { name: '黒い石', f: M.granite, t: 5, h: 6 }, stone: { name: '石だたみ', f: M.stone, t: 6, h: 4 } };
function lighter(hex, t) { const c = hexc(hex), k = t > 0 ? 255 : 40; t = Math.abs(t); return '#' + c.map(v => Math.round(v + (k - v) * t).toString(16).padStart(2, '0')).join(''); }

// ---- 湯ぶね: 大きさ・形・ふちを自由に ----
// rは湯口の向き(0 奥 → 右 → 手前 → 左)
function edgeDist(i, j, W, D, round) { const m = 1.5, R = round ? Math.min(W, D) / 2 - m : 2, x = Math.abs(i + .5 - W / 2) - (W / 2 - m - R), y = Math.abs(j + .5 - D / 2) - (D / 2 - m - R); return R - Math.hypot(Math.max(x, 0), Math.max(y, 0)) - Math.min(Math.max(x, y), 0); }
function bathVox(o) {
  const roofed = o.ya && !o.naka, [w0, d0] = muki & 1 ? [o.d, o.w] : [o.w, o.d], v = new Vox(w0, d0, muki, roofed ? 64 : 40), W = w0 * Q, D = d0 * Q, R = RIMS[o.rim], wl = Math.max(2, R.h - 2), wc = WATERS[o.c] || WATERS[0], wL = lighter(wc, .32), wD = lighter(wc, -.12), wf = wflag(o.c), calm = o.c >= AWA, fc = falls(o.c);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const e = edgeDist(i, j, W, D, o.round); if (e < 0) continue;
    if (e < R.t) { if (o.rim === 'rock') v.box(i, j, 0, 1, 1, 2, '#b8a88e'); else for (let k = 0; k < R.h; k++) v.set(i, j, k, k === R.h - 1 && e < 1 ? lighter(R.f(i, j, k), .25) : R.f(i, j, k)); }
    if (e >= (o.rim === 'rock' ? 3 : R.t)) { v.box(i, j, 0, 1, 1, wl - 1, wc); v.set(i, j, wl - 1, e < R.t + 1.4 ? '#ffffff' : o.c === KURO ? kuro(e - R.t - 1.4, i, j, Math.min(W, D) / 2 - R.t) : e < R.t + (calm ? 3 : 6) ? wL : calm ? wc : hash(i >> 2, j >> 1) > .9 ? wL : hash(i >> 2, j >> 1, 4) > .92 ? wD : wc, wf); }
  }
  if (o.rim === 'rock') {                            // ふちに岩をならべる
    let last = null, n = 0; const P = [], steps = 4 * (W + D); const cx = W / 2, cy = D / 2;
    for (let s = 0; s < steps; s++) { const a = s / steps * Math.PI * 2; let lo = 0, hi = Math.hypot(W, D); for (let t = 0; t < 14; t++) { const m = (lo + hi) / 2; edgeDist(cx + Math.cos(a) * m - .5, cy + Math.sin(a) * m - .5, W, D, o.round) > 4.2 ? lo = m : hi = m; } P.push([cx + Math.cos(a) * lo, cy + Math.sin(a) * lo]); }
    for (const p of P) { if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < last[2] * 1.45) continue; const r = 3.6 + hash(n, W, D) * 2.6; if (P.length && n && Math.hypot(p[0] - P[0][0], p[1] - P[0][1]) < 5) continue; const big = hash(n, 7, W + D) > .8; v.ball(p[0], p[1], r * .45, r + (big ? 1.2 : 0), M.rock(n), r * (big ? 1.5 : 1)); if (hash(n, 3) > .72) v.ball(p[0] + 1, p[1] - 2, r * 1.1, 2.2, M.moss, 1.5); last = [...p, r]; n++; }
  }
  // 湯口
  const s = (o.r + muki) % 4, mx = s % 2 ? (s === 1 ? W - 5 : 4) : W / 2 | 0, my = s % 2 ? D / 2 | 0 : (s === 0 ? 4 : D - 5), dx = [0, -1, 0, 1][s], dy = [1, 0, -1, 0][s], top = wl + 8;
  const wide = (k, a, b, c, f) => { for (let q = -a; q <= a; q++) v.set(mx + dx * b + (dy ? q : 0), my + dy * b + (dx ? q : 0), k, c, f); };
  if (o.rim === 'rock') { v.ball(mx - dx, my - dy, 5, 5.5, M.rock(1), 8); } else for (let k = 0; k < top - 1; k++) for (let b = -2; b < 2; b++) wide(k, 3, b, o.rim === 'hinoki' ? M.dark(b, k, k) : lighter('#8c8a9c', hash(b, k) * .2));
  for (let b = -1; b < 6; b++) { wide(top - 1, 2, b, '#8a5638'); wide(top, 1, b, fc[0], F.fall); }
  for (let k = wl; k <= top; k++) wide(k, 1, 6, k % 2 ? fc[2] : fc[0], F.fall); for (const [a, b] of [[-3, 6], [3, 6], [0, 8], [-2, 8], [2, 8]]) v.set(mx + (dy ? a : dx * b), my + (dx ? a : dy * b), wl - 1, '#ffffff', F.water);
  if (roofed) { for (let n = 0; n < v.c.length; n++) if (v.c[n]) v.f[n] |= F.dry; const u = Object.create(Vox.prototype); u.set = (i, j, k, c, f) => v.set(...turnXY(i, j, (4 - muki) % 4, o.w * Q - 1, o.d * Q - 1), k, c, f); roofVox(u, o.w * Q, o.d * Q); }   // 屋根は、どの向きから見ても、おくの方だけに板をふく
  return v;
}
// 湯ぶねの屋根: お湯や人にかぶらない、おくの方だけ板をふき、手前は太い木のわくだけにする。dry は、屋根の下のしるし(雨や雪がかからない)
// かわらと、わらぶきの屋根の1マス分
function fuku(set, kind, u, q, y, side, e) {
  if (kind === 2) { set(u, q, y, u % 4 === 0 ? '#5f769f' : u % 4 === 1 ? '#8298c2' : e === 5 ? '#6078a4' : '#6f86b0'); set(u, q, y - 1, side ? '#4f6488' : '#5d3c2d'); return; }
  for (let k = -2; k < 3; k++) set(u, q, y + k, k === -2 ? '#8a6a34' : hash(u >> 1, q >> 2, k + 9) > .7 ? '#dcb662' : (u + k) % 5 === 0 ? '#b9913f' : '#cda24e');
}
// kind は 1 木、2 かわら、3 わらぶき。oku があれば、そこより手前には板もけたもかけず、いちばん手前の柱は、すわった人にかぶるので、ひくく切る
function roofVox(v, W, D, kind = 1, top = 36, oku = 0) {
  const along = nagai(W, D), L = along ? W : D, P = along ? D : W, set = (u, q, k, c, f) => along ? v.set(u, q, k, c, f) : v.set(q, u, k, c, f), rise = 11, ridge = Math.min(P >> 1, 30), E = 5, full = P <= 36, end = oku || (full ? P + E - 1 : 37);
  const h = q => q <= ridge ? top + Math.round((q + E) / (ridge + E) * rise) : top + Math.round((P + E - q) / (P + E - ridge) * rise);
  for (const u of [1, L - 4]) for (const q of [1, P - 4]) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let k = 0; k < (oku && u > 1 && q > 1 ? 4 : h(q + b)); k++) set(u + a, q + b, k, k < 3 ? '#8d8f9e' : M.dark(u + a, q + b, k));
  for (let u = -E; u < L + E; u++) {
    const side = u < -E + 3 || u >= L + E - 3;
    for (let q = -E; q < P + E; q++) { const y = h(q), e = Math.abs(q - ridge) % 6; if (q <= end) { if (kind > 1) { fuku(set, kind, u, q, y, side, e); continue; } set(u, q, y, side ? '#6d4230' : e === 5 ? '#6b4634' : e === 0 ? '#ab7d5f' : hash(u >> 2, q / 6 | 0, 6) > .72 ? '#a07255' : '#91674c'); set(u, q, y - 1, '#5d3c2d'); } else if (side && !(oku && u > 0)) { set(u, q, y, '#8a5638'); set(u, q, y - 1, '#6d4230'); } }
    for (let b = -1; b < 2; b++) for (let k = 1; k < 3; k++) set(u, ridge + b, h(ridge) + k + (kind === 3 ? 2 : 0), kind === 2 ? k > 1 ? '#6f86b0' : '#4f6488' : kind === 3 ? u % 9 < 2 ? '#6d4230' : '#a8843f' : side ? '#4a2f24' : '#6d4230');
    if (!oku) for (let b = 0; b < 3; b++) for (const k of [0, 1]) set(u, P + E - 3 + b, h(P + E - 3 + b) - k, k ? '#6d4230' : '#8a5638');
  }
  const m = 8; for (let k = 21; k < 30; k++) for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (Math.abs(a) + Math.abs(b) < 4) set(m + a, P + 1 + b, k, k === 21 || k === 29 ? '#3b2447' : k % 3 === 0 ? '#eadba4' : '#fff0b8', k === 21 || k === 29 ? 0 : F.lit); for (let k = 30; k < 36; k++) set(m, P + 1, k, '#3b2447');
}

// ---- 内湯の部屋: 奥のかべは高く、手前は低くして中を見せる ----
const WALLS = ['木のかべ', 'タイルのかべ', '山の絵', '大きなまど']; const ROOMS = ['木の内湯', 'タイルの内湯', '山の絵の内湯', 'まどの内湯'];
const WH = 32;
function wallFn(style, L) {                          // u:かべにそった位置 k:高さ L:長さ
  if (style === 0) return (u, k) => k >= WH - 3 || k < 3 ? '#8a5638' : u % 8 === 0 ? '#b97a45' : k % 13 === 0 ? '#c4854c' : hash(u >> 3, k >> 2) > .8 ? '#d99e60' : '#e2aa6c';
  if (style === 1) return (u, k) => k >= WH - 3 ? '#8a5638' : k < 16 ? (u % 5 === 0 || k % 5 === 0 ? '#b9d3e6' : ((u / 5 | 0) + (k / 5 | 0)) % 4 === 0 ? '#74b7e8' : '#f6fbff') : k < 18 ? '#4b8fd0' : '#fff3da';
  if (style === 2) return (u, k) => {
    if (k >= WH - 3) return '#8a5638'; if (k < 6) return u % 5 === 0 || k === 5 ? '#b9d3e6' : '#f6fbff';
    const x = Math.abs(u - L * .5), top = 26 - x * .5, y2 = 17 - Math.abs(u - L * .5 - 34) * .34, y3 = 16 - Math.abs(u - L * .5 + 36) * .3;
    if (k < 10) return (u + k * 3) % 11 < 3 && k % 2 ? '#a8e0f6' : '#4a9fdc'; if (k < 11 + (u % 13 < 5 ? 1 : 0)) return '#57b26c';
    if (k <= top) return k > 20 - (u % 6 < 3 ? 2 : 0) ? '#ffffff' : u < L * .5 ? '#5f82d6' : '#4a68bc'; if (k <= y2 || k <= y3) return '#8fa8e6';
    if (Math.abs(u - L * .5 + 26) < 6 && k > 21 && k < 24 || Math.abs(u - L * .5 - 24) < 5 && k > 23 && k < 26) return '#ffffff'; return Math.hypot(u - L * .5 - 40, k - 23) < 3.4 ? '#ff7a5c' : '#a9e2f9';
  };
  return (u, k) => k >= WH - 3 || k < 8 ? (k === 7 ? '#a86a40' : '#8a5638') : u % 24 < 2 || k === 19 ? '#8a5638' : (u - k + 200) % 24 < 3 ? '#ffffff' : (u + k) % 2 ? null : '#c9effa';
}
const doorsOf = o => o.d2 ? [o.r, (o.r + o.d2) % 4] : [o.r];   // d2 は、おふろ場のもう1つの出口(入口から見て 1 右、2 おく、3 左)
const doorAt = (o, s) => { const L = s % 2 ? o.d : o.w, p = s === o.r ? o.p1 : o.p2; return Math.max(0, Math.min(L - 2, p ?? (ura(s) ? L - 1 >> 1 : L - 2 >> 1))); }, ura = s => s % 2 ? muki === 1 || muki === 2 : muki > 1;   // p1 と p2 は、入口と出口の、かべのはしからのマスの数。ないときは、まん中。ura は、その面の数え方が、向き0と逆になっているか
const doorCells = o => doorsOf(o).flatMap(s => sideCells(o, s));
function sideCells(o, s) { const a = doorAt(o, s); return [a, a + 1].map(t => s === 0 ? [o.x + t, o.y + o.d - 1, 0, 1] : s === 1 ? [o.x + o.w - 1, o.y + t, 1, 0] : s === 2 ? [o.x + t, o.y, 0, -1] : [o.x, o.y + t, -1, 0]); }
// のれんの字: 0 ゆ(みんなの湯)、1 男、2 女
const NORENJI = [['..#..#...', '..#..####', '.##.##..#', '.#.#.#..#', '.##..#..#', '.#...#..#', '.#.#.####', '..#..#...', '....##...'],
  ['.###########.', '.#....#....#.', '.#....#....#.', '.###########.', '.#....#....#.', '.#....#....#.', '.###########.', '......#......', '#############', '.....#.....#.', '...##.....##.', '###.....##...'],
  ['.....#.......', '.....#.......', '....#........', '#############', '...#.....#...', '...#.....#...', '..#.....#....', '..###..#.....', '.....##......', '...##..##....', '###......###.']];
// 手前の低いかべ。高い「部屋のかべ」の、板をはった下のほうと同じ高さと色にして、つなげても1つに見えるようにする
// 低いかべの上は、切り口。高いかべを、中が見えるようにここで切ってある。切ったのこり(LOW より上)は、game.js の compose が、うすくすかしてかく
const LOW = 11, kiri = (u, d) => d ? '#8a5638' : u % 4 === 0 ? '#ecc98f' : '#fff3da';
const itaCol = (u, k) => k === LOW - 1 ? '#a86a40' : k < 2 || k === LOW - 2 ? '#8a5638' : u % 4 === 0 ? '#b97a45' : '#d99e60';
// o.aw は、部屋のかべやとなりのおふろ場と、かべをいっしょに使っている所(game.js の awase が決める)。r は面ごとの、かかない所 [はじめ, おわり, 角までつづくか, 同じ, 曲げてつなぐか, 同じ]、kesu は、かかない戸
function kyoyu(o) {
  const r = o.aw?.r || [[], [], [], []], L = [o.w * Q, o.d * Q, o.w * Q, o.d * Q], KADO = [[[3, 3], [1, 3]], [[2, 3], [0, 3]], [[3, 2], [1, 2]], [[2, 2], [0, 2]]];
  return { r, nai: (s, u) => r[s].some(([a, b]) => (u >= a || u < 0 && a <= 0) && (u < b || u >= L[s] && b >= L[s])), nobi: (s, n) => { const [e, k] = KADO[s][n]; return r[e].some(q => q[k]) ? 5 : 0; }, doors: doorsOf(o).map(s => [s, doorAt(o, s) * Q]) };
}
function roomVox(o) {
  const v = new Vox(o.w, o.d, 0, 56), W = o.w * Q, D = o.d * Q, a = wallFn(o.wall, W), b = wallFn(o.wall, D), { r, nai, nobi, doors } = kyoyu(o), inDoor = (side, u) => nai(side, u) || doors.some(([s, d0]) => side === s && u >= d0 && u < d0 + 32);
  // nobi: 角でとなりの面が部屋のかべの時は、その線までのばす
  const n2 = nobi(2, 0), n2b = nobi(2, 1), n3 = nobi(3, 0), n3b = nobi(3, 1), n0 = nobi(0, 0), n0b = nobi(0, 1), n1 = nobi(1, 0), n1b = nobi(1, 1);
  for (let k = 0; k < WH; k++) for (let t = 1; t < 4; t++) { for (let i = -Math.max(3, n2); i < W + n2b; i++) if (!inDoor(2, i)) v.set(i, -t, k, t === 3 ? '#8a5638' : a(Math.max(0, Math.min(W - 1, i)), k)); for (let j = -n3; j < D + n3b; j++) if (!inDoor(3, j)) v.set(-t, j, k, t === 3 ? '#8a5638' : b(Math.max(0, Math.min(D - 1, D - 1 - j)), k)); }
  for (let k = 0; k < LOW; k++) for (let t = 0; t < 3; t++) { for (let i = -Math.max(3, n0); i < W + Math.max(3, n0b); i++) if (!inDoor(0, i)) v.set(i, D + t, k, k === LOW - 1 ? kiri(i + 16, t !== 1) : itaCol(i + 16, k)); for (let j = -Math.max(3, n1); j < D + n1b; j++) if (!inDoor(1, j)) v.set(W + t, j, k, k === LOW - 1 ? kiri(j + 16, t !== 1) : itaCol(j + 16, k)); }
  // とちゅうで部屋のかべからはなれる所は、短いかべでつなぐ
  r.forEach((l, s) => { for (const q of l) for (const n of [0, 1]) if (q[4 + n]) for (let u = 0; u < 3; u++) for (let t = 0; t < 6; t++) for (let k = 0; k < (s > 1 ? WH : LOW); k++) { const e = n ? q[1] + u : q[0] - 1 - u, c = s > 1 ? k >= WH - 3 ? '#8a5638' : '#f3e2bf' : k === LOW - 1 ? kiri(e + 16, u !== 1) : itaCol(t + 1, k); s === 0 ? v.set(e, D + t, k, c) : s === 1 ? v.set(W + t, e, k, c) : s === 2 ? v.set(e, -1 - t, k, c) : v.set(-1 - t, e, k, c); } });
  doors.forEach(([s, d0], n) => { if (o.aw?.kesu.includes(n)) return;                  // 入口ののれん。もう1つの出口は、字のない、しまののれん
  const put = (u, t, k, c) => s === 0 ? v.set(u, D + t, k, c) : s === 1 ? v.set(W + t, u, k, c) : s === 2 ? v.set(u, -1 - t, k, c) : v.set(-1 - t, u, k, c), col = ['#e8503a', '#2f6fc4', '#7a4fb0', '#2f9468'][o.c || 0];
  for (let k = 0; k < 40; k++) for (let t = 0; t < 3; t++) { for (const u of [d0 - 2, d0 - 1, d0 + 32, d0 + 33]) put(u, t, k, '#8a5638'); if (k > 36) for (let u = d0 - 4; u < d0 + 36; u++) put(u, t, k, '#6d4230'); }
  const YU = NORENJI[o.who || 0];
  for (let k = 24; k < 37; k++) for (let u = d0; u < d0 + 32; u++) { if ((o.who ? (u - d0) % 21 === 5 : (u - d0) % 11 === 10) && k < 31) continue; const x = u - d0 - (o.who ? 9 : 11), y = (o.who === 1 ? 36 : 35) - k, xx = s === 1 || s === 2 ? YU[0].length - 1 - x : x; put(u, 1, k, n ? k > 25 && k < 29 ? '#ffffff' : k === 24 ? lighter(col, -.2) : col : YU[y]?.[xx] === '#' ? '#ffffff' : k === 24 ? lighter(col, -.2) : col); }
  });
  return v;
}

// ---- セット(ひとまとまりで置いて、まるごと回せる)と庭のもの。手前(j大)が正面 ----
const stool = (v, i, j) => { v.box(i, j, 0, 6, 1, 4, '#e0a860'); v.box(i, j + 4, 0, 6, 1, 4, '#e0a860'); v.box(i, j, 4, 6, 5, 1, '#f5cf92'); };
const bucket = (v, i, j, k = 0) => { v.cyl(i, j, k, 3, 5, (a, b, c) => c - k === 1 || c - k === 3 ? '#c98f4e' : '#f5cf92', 3.4); v.cyl(i, j, k + 4, 2.2, 1, '#8adff2'); };
const flower = (v, cols, s = 0) => (i, j, k) => { const n = hash(i, j, k + s); return n > .8 ? cols[2] : n > .45 ? cols[1] : cols[0]; };
const crown = (v, L, cols) => L.forEach(([i, j, k, r, z], n) => v.ball(i, j, k, r, flower(v, cols, n), z || r));
const trunk = (v, h, r = 1.8) => v.cyl(8, 8, 0, r, h, (i, j, k) => hash(i, k >> 1) > .7 ? '#6d4230' : '#8a5638', r * .8);
const lantern = (v, i, j, k = 0) => { v.box(i - 5, j - 5, k, 10, 10, 2, '#a3a5b0'); v.box(i - 2, j - 2, k + 2, 4, 4, 9, '#b5b6bc'); v.box(i - 4, j - 4, k + 11, 8, 8, 2, '#a3a5b0'); v.box(i - 3, j - 3, k + 13, 6, 6, 5, '#ffe58a', F.lit); for (const a of [-3, 2]) for (const b of [-3, 2]) v.box(i + a, j + b, k + 13, 1, 1, 5, '#8d8f9e'); for (let q = 0; q < 5; q++) v.box(i - 6 + q, j - 6 + q, k + 18 + q, 12 - 2 * q, 12 - 2 * q, 1, '#9597a6'); v.box(i - 1, j - 1, k + 23, 2, 2, 2, '#b5b6bc'); };
const pour = (v, i, j, k0, k1, w = 2, c = falls(0)) => { for (let k = k0; k < k1; k++) for (let a = 0; a < w; a++) v.set(i + a, j, k, (k + a) % 3 ? c[0] : c[2], F.fall); };
const pool = (v, i0, j0, w, d, k, c, edge = '#ffffff') => { for (let j = j0; j < j0 + d; j++) for (let i = i0; i < i0 + w; i++) v.set(i, j, k, i === i0 || j === j0 || i === i0 + w - 1 || j === j0 + d - 1 ? edge : WATERS.indexOf(c) === KURO ? kuro(Math.min(i - i0, j - j0, i0 + w - 1 - i, j0 + d - 1 - j) - 1, i, j, Math.min(w, d) / 2) : hash(i >> 2, j >> 1) > .88 && WATERS.indexOf(c) < AWA ? lighter(c, .32) : c, wflag(WATERS.indexOf(c))); };
const PINK = [['#f58ab4', '#ffb0cf', '#fff0f5'], ['#ef6a9e', '#ff93bd', '#ffd9e8'], ['#ffd3e2', '#fff0f5', '#ffffff']], RED = [['#d9402f', '#f0683c', '#ffa054'], ['#e88a1f', '#fbb23c', '#ffe07a'], ['#5fae4a', '#85c95c', '#c0e67e']], GREEN = [['#2f7d57', '#3f9a65', '#6cc07c'], ['#4f9a3e', '#6db84d', '#9ad867']];
const CLOTH = ['#e8503a', '#2f6fc4', '#7a4fb0', '#2f9468', '#f0922c'];
const TAI = ['......dddd........d.', '....ddaaaadd....dad.', '...daaaaaaaad..daaad', '..daaaagaagaad.daad.', '.daaaaaagaagaadaad..', 'dwxaaagaagaagaaaad..', 'dxxaaaagaagaagaaad..', 'daaaaagaagaagadaad..', '.dmaaaaagaagad.daad.', '..daaaaaaaaad..daaad', '...ddaadaadd....dad.', '.....dd.dd.......d..'], TAIRO = { d: '#8f5526', a: '#f2b860', g: '#d08c40', w: '#ffffff', x: '#33263f', m: '#8f5526' };
// 持ち帰りの店の屋根の、大きなかざり。売り物をえらぶボタンの絵にも使う
function kazari(v, c, a = 16, z = 37) {
  if (c === 0) { v.cyl(a, 9, z, 2, 8, (i, j, k) => (i + k) % 3 === 0 ? '#c98a3a' : '#f0b860', 4); for (const [k, r] of [[8, 5], [10, 4.4], [12, 3.4], [14, 2.2]]) v.cyl(a, 9, z + k, r, 2, (i, j, e) => e === z + k ? '#efe2cc' : '#fffdf5'); v.box(a, 9, z + 16, 1, 1, 2, '#fffdf5'); }
  else if (c === 1) for (const [q, h] of [[a - 4, 0], [a + 4, 0], [a, 5]]) v.ball(q, 9, z + 5 + h, 4, (x, j, k) => k > z + 6 + h && Math.abs(x - q) < 2 && j > 9 ? '#fff3da' : '#a8683c', 3.2);
  else if (c === 3) TAI.forEach((q, n) => { for (let x = 0; x < q.length; x++) { const e = TAIRO[q[x]]; if (e) v.box(a - 10 + x, 8, z + 12 - n, 1, 3, 1, (i, j) => j === 10 ? e : '#c98238'); } });   // たい焼き。前から見た絵を、あつみのある板にする
  else if (c === 4) {                                 // あま酒の湯のみ
    v.cyl(a, 9, z, 2.6, 1, '#b9c3d6'); v.cyl(a, 9, z + 1, 3.6, 11, (i, j, k) => (i - a) ** 2 + (j - 9) ** 2 < 10 && k > z + 9 ? 0 : k === z + 7 || k === z + 3 ? '#4f6fa6' : k > z + 3 && k < z + 7 && (i * 2 + j * 2 + k) % 5 === 0 ? '#7f9fd0' : '#f7f4ec', 4.4); v.cyl(a, 9, z + 10, 3.4, 1, (i, j) => hash(i, j, 4) > .8 ? '#efe2c4' : '#fffaf0');
  } else if (c === 5) {                               // フライドポテト。しまもようの紙の入れ物
    for (let n = 0; n < 7; n++) v.box(a - 6 + n * 2, n % 2 ? 7 : 10, z + 6, 2, 2, 6 + [2, 5, 3, 6, 4, 5, 1][n], (i, j, k) => k > z + 9 + [2, 5, 3, 6, 4, 5, 1][n] ? '#ffe48a' : (i + n) % 2 ? '#f0b83a' : '#ffcf4f');
    for (let k = 0; k < 9; k++) { const e = 4 + (k >> 2); v.box(a - e, 6, z + k, e * 2 + 1, 7, 1, (i, j) => (i - a + 20) % 4 < 2 ? '#ffffff' : '#4f9fc8'); }
  } else { v.cyl(a, 9, z + 1, 2, 2, '#bfe6f5', 3); v.cyl(a, 9, z + 3, 3, 4, '#d6f1fb', 5); v.ball(a, 9, z + 9, 5, (i, j, k) => k > z + 10 ? '#ff6f7a' : k > z + 8 && (i + j) % 3 ? '#ff9aa0' : '#ffffff'); }
}
const ITEMS = {
  arai: { cat: 'set', name: 'あらい場', w: 3, d: 1, spots: [[7, 12, 5], [23, 12, 5], [39, 12, 5]], use: 1, say: ['ごしごし', 'さっぱり！', 'シャンプー！'], make(v, c) {
      v.box(1, 1, 0, 46, 3, 22, (i, j, k) => k >= 20 ? '#8a5638' : i % 4 === 1 || k % 4 === 0 ? '#b9d3e6' : ((i >> 2) + (k >> 2)) % 3 ? '#ffffff' : ['#74b7e8', '#8fd6a0', '#ffb3a0'][c]);
      for (let n = 0; n < 3; n++) { const x = 1 + n * 16; v.box(x + 3, 4, 8, 9, 1, 11, '#c98a50'); v.box(x + 4, 4, 9, 7, 2, 9, (i, j, k) => i - x + k === 16 || i - x + k === 17 ? '#ffffff' : '#8fd8f0'); v.box(x + 2, 4, 6, 11, 3, 1, '#e3e6ee'); v.box(x + 7, 4, 7, 1, 3, 1, '#8d8f9e'); v.box(x + 3, 5, 7, 1, 1, 3, '#ff8fa8'); v.box(x + 11, 5, 7, 1, 1, 3, '#7ed08a'); stool(v, x + 3, 9); bucket(v, x + 12, 11); }
    }, cols: 3 },
  tsubo: { cat: 'set', name: 'つぼ湯', w: 4, d: 2, bath: 1, water: 1, spots: [[15, 15, 14], [47, 15, 14]], say: ['すっぽり！'], cols: WATERS.length, make(v, c) { for (const x of [16, 48]) { v.cyl(x - .5, 15.5, 0, 9, 6, (i, j, k) => hash(i >> 1, j >> 1, k) > .85 ? '#b05f3a' : '#c4704a', 14); v.cyl(x - .5, 15.5, 6, 14, 8, (i, j, k) => k === 10 ? '#8f4a30' : hash(i >> 1, j >> 1, k) > .85 ? '#c97a52' : '#d98a5e', 13); v.cyl(x - .5, 15.5, 14, 13.6, 2, '#eba77a'); v.clear(x - 11, 5, 13, 22, 22, 3); v.cyl(x - .5, 15.5, 13, 13.6, 3, (i, j) => Math.hypot(i - x + .5, j - 15.5) > 10.6 ? '#eba77a' : null); v.cyl(x - .5, 15.5, 13, 10.8, 1, (i, j) => Math.hypot(i - x + .5, j - 15.5) > 9.8 ? '#ffffff' : c === KURO ? kuro(9.8 - Math.hypot(i - x + .5, j - 15.5), i, j, 9) : c < AWA && hash(i >> 2, j >> 1) > .88 ? lighter(WATERS[c], .32) : WATERS[c], 10.8, c < AWA ? 0 : wflag(c)); } } },
  neyu: { cat: 'set', name: 'ねころび湯', w: 3, d: 2, bath: 1, water: 1, lie: 1, spots: [[8, 10, 3], [24, 10, 3], [40, 10, 3]], say: ['ねむくなってきた…', 'ぷか〜'], cols: WATERS.length, make(v, c) { v.box(1, 1, 0, 46, 30, 5, M.granite); v.clear(4, 4, 2, 40, 24, 3); v.box(4, 4, 0, 40, 24, 2, '#645e78'); pool(v, 4, 4, 40, 24, 2, WATERS[c]); for (const x of [8, 24, 40]) { v.box(x - 5, 4, 2, 10, 3, 4, M.hinoki); if (x < 40) v.box(x + 7, 4, 2, 2, 24, 2, M.granite); } } },
  utase: { cat: 'set', name: '打たせ湯', w: 3, d: 2, bath: 1, water: 1, spots: [[12, 13, 3], [35, 13, 3]], say: ['かたにきく〜', 'ドドドド…'], cols: WATERS.length, make(v, c) { v.box(1, 1, 0, 46, 30, 4, M.stone); v.clear(4, 6, 2, 40, 22, 3); v.box(4, 6, 0, 40, 22, 2, '#8d8f9e'); pool(v, 4, 6, 40, 22, 2, WATERS[c]); v.box(1, 1, 0, 46, 4, 34, (i, j, k) => k > 31 ? '#6d4230' : i % 8 === 1 ? '#a86a40' : '#c98a50'); v.box(3, 5, 29, 42, 3, 2, '#8a5638'); for (const x of [11, 34]) { v.box(x - 1, 5, 27, 4, 7, 2, '#a86a40'); pour(v, x, 12, 3, 28, 3, falls(c)); for (const [a, b] of [[-2, 12], [4, 12], [0, 14], [2, 14]]) v.set(x + a, b, 3, '#ffffff', F.fall); } } },
  // 水ぶろ: つめたい水。あたたかい湯ではないので bath はつけない(hiya)。おふろかサウナのあとにだけ入る。c は 0 木、1 石、2 タイル
  mizuburo: { cat: 'set', name: '水ぶろ', w: 3, d: 2, hiya: 1, water: 1, yu: 1, mood: 'flake', spots: [[10, 17, 3], [24, 19, 3], [38, 17, 3]], say: ['つめた〜い！', 'ひゃっ！', 'しゃきっとする！'], cols: 3, mat: 1, make(v, c) {
      const f = [M.hinoki, M.stone, M.tile][c], a = '#3f9fe0'; v.box(1, 3, 0, 46, 28, 6, f); v.clear(4, 6, 2, 40, 22, 4); v.box(4, 6, 0, 40, 22, 2, '#2f6fb0'); v.box(4, 6, 2, 40, 22, 1, (i, j) => i === 4 || j === 6 || i === 43 || j === 27 ? '#e6f8ff' : hash(i >> 2, j >> 1, 5) > .86 ? '#8fd0f5' : a, F.water);
      v.box(17, 1, 0, 14, 4, 13, (i, j, k) => k === 12 ? '#e2b478' : i % 7 === 3 ? '#8a5638' : '#a86a40'); v.box(22, 4, 10, 4, 5, 2, '#7ab35a'); pour(v, 23, 9, 3, 11, 2, ['#8fd0f5', '#c9ecff', '#ffffff']); for (const [i, j] of [[21, 9], [26, 9], [22, 11], [25, 11]]) v.set(i, j, 3, '#ffffff', F.fall);
      v.box(39, 1, 0, 2, 2, 9, '#6d4230'); v.box(34, 1, 9, 12, 1, 12, '#6d4230'); v.box(34, 2, 9, 12, 1, 12, (i, j, k) => i === 34 || i === 45 || k === 9 || k === 20 ? '#ffffff' : '#2f6fc4'); ['...##...', '...##...', '..####..', '..####..', '.######.', '.######.', '.######.', '..####..'].forEach((r, y) => [...r].forEach((q, x) => { if (q === '#') v.box(36 + x, 2, 18 - y, 1, 1, 1, x === 2 && y > 3 && y < 6 ? '#ffffff' : '#bfeaff'); }));
      v.cyl(6, 2.5, 6, 2, 4, (i, j, k) => k === 7 || k === 9 ? '#c98f4e' : '#f5cf92', 2.4); } },
  taki: { cat: 'set', name: '岩のたき湯', w: 4, d: 2, bath: 1, water: 1, spots: [[18, 23, 3], [45, 23, 3]], say: ['ザバーン！', 'すごい水！'], cols: WATERS.length, make(v, c) { v.box(3, 10, 0, 58, 19, 2, '#83879a'); pool(v, 4, 12, 56, 16, 2, WATERS[c]); [[9, 8, 8, 9, 13], [54, 8, 8, 9, 14], [20, 7, 11, 9, 16], [43, 7, 11, 9, 15], [32, 5, 12, 10, 18], [13, 5, 18, 6, 7], [50, 6, 19, 6, 7]].forEach((q, n) => v.ball(q[0], q[1], q[2], q[3], M.rock(n), q[4])); [[3, 18], [5, 27], [14, 30], [25, 30], [37, 30], [49, 30], [59, 26], [61, 17]].forEach(([i, j], n) => v.ball(i, j, 1, 3.6, M.rock(n + 2), 4)); for (let k = 3; k < 29; k++) { const j = k > 24 ? 12 : 14 + (k < 14 ? 2 : 0); for (let i = 27; i < 38; i++) { for (let q = 9; q <= j; q++) v.set(i, q, k, hash(i, k >> 2) > .55 ? falls(c)[0] : (i + (k >> 1)) % 4 ? falls(c)[1] : '#ffffff', F.fall); } } for (let i = 24; i < 41; i++) if (hash(i, 9) > .3) v.set(i, 17 + (i % 2), 3, '#ffffff', F.fall); v.ball(20, 7, 26, 5, M.moss, 3); v.ball(45, 8, 25, 5, M.moss, 3); } },
  ashi: { cat: 'set', name: '足湯', w: 3, d: 2, bath: 1, water: 1, sit: 1, yane: 1, spots: [[9, 9, 7], [24, 9, 7], [39, 9, 7]], say: ['足がぽかぽか', 'のんびり〜'], cols: WATERS.length, make(v, c) { v.box(1, 2, 0, 46, 10, 7, M.wood); v.box(1, 12, 0, 46, 18, 6, M.hinoki); v.clear(4, 12, 3, 40, 15, 4); v.box(4, 12, 0, 40, 15, 3, '#e0a860'); pool(v, 4, 12, 40, 15, 3, WATERS[c]); } },
  kake: { cat: 'set', name: 'かけ湯', w: 1, d: 1, n: 1, use: 1, water: 1, say: ['ざばーっ'], cols: 1, make(v) { v.cyl(7.5, 7, 0, 6, 9, M.rock(0), 7); v.cyl(7.5, 7, 8, 5, 1, '#5fcdeb', 5, F.water); v.box(7, 5, 10, 1, 9, 1, '#a86a40'); v.cyl(7, 5, 9, 2, 3, '#f5cf92'); } },
  dana: { cat: 'set', name: '着がえだな', w: 2, d: 1, n: 1, use: 1, say: ['着がえよう'], cols: 1, make(v) { v.box(1, 2, 0, 30, 10, 26, (i, j, k) => M.wood(i, k, j)); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const x = 3 + a * 9, k = 2 + b * 8; v.clear(x, 5, k, 8, 7, 6); v.box(x, 4, k, 8, 1, 6, '#4a2c28'); if ((a + b * 2) % 4 !== 3) { v.box(x + 1, 6, k, 6, 6, 2, '#ffd98f'); v.box(x + 1, 7, k + 2, 6, 5, 2, ['#ffffff', '#ff7f9c', '#4fa3e6', '#8fd06a'][(a * 2 + b) % 4]); } } } },
  kasa: { cat: 'set', name: 'かさの休み台', w: 3, d: 2, spots: [[10, 19, 8], [24, 19, 8]], sit: 1, say: ['ひと休み', 'お茶がおいしい'], cols: 5, make(v, c) { v.box(2, 12, 5, 30, 14, 2, M.wood); for (const i of [3, 29]) for (const j of [13, 23]) v.box(i, j, 0, 2, 2, 5, '#6d4230'); v.box(3, 13, 7, 28, 12, 1, '#e8503a'); v.cyl(39, 10, 0, 1.4, 40, '#6d4230'); for (let q = 0; q < 9; q++) { const R = 17 - q * 1.85; v.cyl(35, 13, 33 + q, R, 1, (i, j) => { const a = Math.atan2(j - 13, i - 35), z = Math.hypot(i - 35, j - 13); return z > 15.6 ? '#ffffff' : Math.floor((a + 7) / .5236) % 2 ? CLOTH[c] : lighter(CLOTH[c], .16); }); } v.box(34, 12, 42, 3, 3, 2, '#6d4230'); v.box(17, 15, 8, 4, 4, 1, '#6d4230'); v.box(18, 16, 9, 2, 2, 2, '#8fd6a0'); } },
  bench: { cat: 'set', name: 'ベンチ', w: 2, d: 1, spots: [[8, 8, 6], [23, 8, 6]], sit: 1, seat: 1, flat: 1, fair: 1, say: ['ちょっと休けい', 'ここ、いいね'], cols: 3, mat: 1, make(v, c) {   // せもたれのない、低いこしかけ。c は 0=木 1=石 2=竹
      if (c === 1) { const g = M.rock(1); for (const i of [5, 21]) v.box(i, 4, 0, 5, 8, 4, (a, b, k) => (a === i || a === i + 4) && (b < 5 || b > 10) ? 0 : M.rock(0)(a, b, k)); v.box(2, 3, 4, 28, 10, 2, (a, b, k) => (a < 4 || a > 27) && (b < 4 || b > 11) || a === 2 && b === 4 || a === 29 && b === 10 ? 0 : k === 5 && hash(a >> 2, b >> 1, 8) > .95 ? M.moss(a, b, k) : g(a, b, k)); v.ball(4, 12, 0, 1.8, M.moss); return; }
      const d = '#6d4230'; if (c === 2) {
        for (const i of [4, 26]) { for (const j of [4, 10]) v.cyl(i + .5, j + .5, 0, 1.2, 5, '#8fa04a'); v.box(i, 3, 3, 2, 10, 1, '#7a8a3c'); }
        for (let q = 0; q < 3; q++) v.box(3, 3 + q * 3, 4, 26, 3, 2, (i, j) => j === 5 + q * 3 ? '#8f8a48' : (i + q * 5) % 9 === 0 ? '#a39a4e' : '#c9ba6a'); for (const i of [6, 25]) v.box(i, 3, 5, 1, 9, 1, d); return;
      }
      for (const i of [4, 25]) { for (const j of [4, 10]) v.box(i, j, 0, 2, 2, 5, d); v.box(i, 4, 3, 2, 8, 1, d); } v.box(5, 7, 1, 21, 1, 1, d);
      v.box(3, 3, 5, 26, 10, 1, (i, j) => j === 6 || j === 9 ? '#75492f' : hash(i >> 3, j, 4) > .7 ? '#93613c' : '#a8724a');
    } },
  gyu: { cat: 'set', name: '牛にゅう台', w: 2, d: 1, n: 2, use: 1, pose: 'gyunyu', yu: 1, mood: 'heart', say: ['ぷはーっ！', 'つめたい！'], cols: 1, make(v) {
      const d = '#6d4230', Y = ['.kk.', '.ww.', 'wwww', 'wwww', 'wwww', 'wwww', 'wwww']; for (const i of [1, 29]) v.box(i, 2, 0, 2, 2, 33, d);
      v.box(1, 4, 1, 30, 9, 10, (i, j, k) => { const y = 9 - k, x = (i - 4) % 9, m = j === 12 && y >= 0 && y < 7 && x >= 0 && x < 4 && Y[y][x]; return m === 'w' ? '#fffdf5' : m === 'k' ? '#3f5f95' : k > 9 || k < 2 ? '#7a4a30' : (i + 1) % 9 === 0 ? '#8a5a3a' : '#b07a50'; });   // 前の板に、びんのしるし
      v.box(3, 5, 11, 26, 7, 1, (i, j) => hash(i >> 1, j >> 1) > .5 ? '#cfe6ea' : '#eef7f6');
      for (let a = 0; a < 5; a++) for (let b = 0; b < 2; b++) { const x = 5 + a * 5, y = 6 + b * 4, k = 12 + (b ? 0 : 1), c = ['#fffdf5', '#b98055', '#f0cf7a'][(a + b * 2) % 3]; v.cyl(x, y, k, 1.7, 5, c); v.cyl(x, y, k + 5, 1.1, 1, c); v.cyl(x, y, k + 6, 1.1, 1, ['#4a6fa5', '#7a4a30', '#c8643c'][(a + b * 2) % 3]); }
      for (let q = 0; q < 4; q++) v.box(-1, q * 2, 35 - q, 34, 2, 1, (i, j) => q === 3 && j === 7 ? '#5f3f30' : hash(i >> 2, q) > .6 ? '#93674a' : '#83593f'); v.box(-1, -1, 34, 34, 2, 2, '#5f3f30');   // 小さな板ぶきの屋根
    } },
  mizu: { cat: 'set', name: '水飲み台', w: 1, d: 1, n: 1, face: 1, use: 1, pose: 'mizu', yu: 1, water: 1, mood: 'shine', say: ['ごくごく', 'つめたい水だ！'], cols: 1, make(v) {   // タイルの台に、せとものの水うけ。細い水が、弓なりにいつも出ている
      v.box(4, 3, 0, 8, 8, 2, '#9fa3b2'); v.box(5, 4, 2, 6, 6, 11, (i, j, k) => k > 8 && k < 11 ? '#5a9fe0' : '#f6fafc'); for (const k of [4, 7, 12]) v.box(5, 4, k, 6, 6, 1, '#cfe0ea');
      v.cyl(7.5, 6.5, 13, 4, 4, '#e6eef3', 6.8); v.cyl(7.5, 6.5, 17, 7, 1, '#ffffff'); v.cyl(7.5, 6.5, 17, 5.2, 1, '#5fcdeb', 5.2, F.water);
      v.box(2, 6, 18, 1, 1, 6, '#c9973f'); v.box(2, 6, 23, 2, 1, 1, '#e8c878'); for (const [i, k] of [[4, 24], [5, 25], [6, 26], [7, 26], [8, 25], [9, 24], [10, 23], [10, 22], [11, 21], [11, 20], [11, 19], [11, 18]]) v.set(i, 6, k, '#d8f3ff', F.fall);
      v.box(4, 12, 0, 8, 3, 3, (i, j, k) => k === 2 ? '#d9a566' : '#a8724a');   // 子どもの、ふみ台
    } },
  jihan: { cat: 'set', name: '自はん機', w: 1, d: 1, n: 1, face: 1, use: 1, pose: 'nomu', osu: 1, yu: 1, mood: 'heart', say: ['どれにしよう？', 'ゴトン！'], cols: 3, lamp: [[8, 18, 46, .95]], make(v, c) {   // 木のわくにおさめた、飲み物のはこ。まどが、夜にほんのり光る
      const W = ['#8a5638', '#3f5f95', '#a8443a'][c], D = ['#6d4230', '#304a76', '#863430'][c], cans = ['#e8503a', '#58ad4c', '#f0922c', '#4f8fd0', '#ffd23f', '#b06ac0', '#f5f0e2', '#7a4a30'];
      v.box(1, 2, 0, 14, 10, 31, (i, j, k) => k < 2 ? '#4a3040' : (i === 1 || i === 14) && j % 3 === 2 ? D : W); v.box(0, 1, 31, 16, 13, 2, (i, j) => i % 3 === 0 ? '#4f6488' : '#6f86b0'); v.box(1, 2, 33, 14, 10, 1, '#5f769f');   // かわらの、ひさし
      for (let k = 14; k < 30; k++) for (let i = 2; i < 14; i++) { const y = (k - 14) % 8, x = (i - 2) % 3, n = ((i - 2) / 3 | 0) + (k > 21 ? 4 : 0), can = x < 2 && y > 1 && y < 7; v.set(i, 12, k, y === 0 ? D : y === 1 ? x < 2 ? '#e0402a' : '#fff3cf' : can ? y === 6 ? '#e6eaf0' : y === 4 ? '#fffdf5' : cans[n] : '#fff3cf', y === 0 ? 0 : F.lit); }
      v.box(11, 12, 9, 2, 1, 4, '#d8b35c'); v.set(11, 12, 11, '#3a2a3a'); v.box(3, 12, 10, 6, 1, 2, '#f7ecd2'); v.box(3, 12, 3, 10, 1, 5, (i, j, k) => k === 7 || k === 3 || i === 3 || i === 12 ? D : '#33263f');
    } },
  // トイレ: 屋根とかべのある小さな小屋。c は、入れる人(0 みんな、1 男、2 女)。中は、どの向きからも見えない。戸は2つ目からのコマ(0 あき、1 あけている、2 使っている)。t は、部屋の中に置いた時の、ひくい板の屋根
  toire: { cat: 'set', name: 'トイレ', w: 2, d: 2, n: 2, face: 2, koya: [15.5, 24], yu: 1, mood: 'shine', say: ['すっきり！'], cols: 3, lamp: [[16, 34, 44, .9]], make(v, c, t) {
      const d = '#6d4230', e = '#8a5638'; v.box(2, 2, 0, 28, 25, 2, M.stone); v.box(8, 26, 0, 16, 5, 1, M.stone);
      v.box(3, 3, 2, 26, 23, 30, (i, j, k) => (i < 5 || i > 26) && (j < 5 || j > 23) ? d : k === 11 || k === 31 ? e : k < 11 ? (i + j) % 4 === 0 ? '#93613c' : '#a8724a' : hash(i >> 1, k >> 1, j >> 1) > .92 ? '#f3e2bf' : '#fff6e4');
      for (const i of [2, 28]) v.box(i, 10, 19, 2, 9, 7, (x, j, k) => k === 19 || k === 25 || j === 10 || j === 18 ? d : (j & 1) ? e : '#ffe9a8'); v.box(11, 2, 19, 10, 2, 7, (i, j, k) => k === 19 || k === 25 || i === 11 || i === 20 ? d : (i & 1) ? e : '#ffe9a8');   // こうしのついた高いまど
      v.box(9, 25, 1, 14, 2, 20, (i, j, k) => i === 9 || i === 22 || k === 20 ? d : '#f7e8c8');
      if (t) v.box(1, 1, 32, 30, 27, 1, (i, j) => i === 1 || i === 30 || j === 1 || j === 27 ? d : i % 4 === 0 ? '#93613c' : '#b9804f');
      else { for (let q = 0; q < 8; q++) v.box(0, q * 2 - 1, 32 + q, 32, 32 - q * 4, 1, (i, j, k) => i % 4 === 0 ? '#5f769f' : i % 4 === 1 ? '#8298c2' : '#6f86b0'); v.box(-1, 13, 39, 34, 5, 3, (i, j, k) => k === 41 ? '#6f86b0' : '#4f6488'); }
      // 入れる人を表す絵
      const O = ['..mm..', '..mm..', '......', '.mmmm.', 'mmmmmm', 'm.mm.m', '..mm..', '..mm..'], N = ['..ff..', '..ff..', '......', '..ff..', '.ffff.', 'ffffff', '..ff..', '..ff..'], l = c === 1 ? [O] : c === 2 ? [N] : [O, N], w = l.length * 7 + 3, x0 = 16 - (w >> 1);
      v.box(x0, 26, 20, w, 2, 11, (i, j, k) => i === x0 || i === x0 + w - 1 || k === 20 || k === 30 ? d : '#ffffff'); l.forEach((m, q) => m.forEach((r, y) => { for (let x = 0; x < 6; x++) if (r[x] !== '.') v.set(x0 + 2 + q * 7 + x, 27, 29 - y, r[x] === 'm' ? '#2f6fc4' : '#e0453a'); }));
    }, move: { n: 3, rate: 0, make(v, c, f) {
      const d = '#6d4230', i0 = f === 1 ? 16 : 10; if (f === 1) v.box(10, 26, 2, 12, 1, 17, (i, j, k) => k > 15 ? '#4f6fa6' : i % 4 === 1 ? '#5f7fb8' : '#4f6fa6');   // あいている時も、のれんで中は見えない
      v.box(i0, 27, 1, f === 1 ? 7 : 12, 1, 18, (i, j, k) => i === i0 || i === i0 + (f === 1 ? 6 : 11) || k === 1 || k === 18 || k === 9 ? d : i % 3 === 0 ? '#b9804f' : '#d9a566'); if (f !== 1) v.box(18, 28, 10, 3, 1, 2, f ? '#e0453a' : '#4fae6d');
    } } },
  // 持ち帰りの店: 2マスの小さなまど口。c は売り物(0 ソフトクリーム、1 まんじゅう、2 かき氷、3 たい焼き、4 あま酒、5 フライドポテト)。t は、かべによせる側 [うしろ, 左, 右]
  mochi: { cat: 'set', name: '持ち帰りの店', w: 2, d: 1, n: 2, face: 2, osu: 1, yu: 1, mood: 'food', say: ['どれにしようかな', 'おいしそう！'], cols: 6, hito: [15, 4], lamp: [[16, 15, 50, 1]], make(v, c, t = [0, 0, 0]) {
      const d = '#6d4230', a = t[1] ? -5 : 0, b = t[2] ? 37 : 32, W = b - a, z = t[0] ? -5 : 0, N = ['#4f8fb8', '#a8443a', '#3f6fc0', '#d9772e', '#3f8f68', '#e0a52c'][c];
      v.box(a, z, 0, W, 2 - z, 35, (i, j, k) => i === a || i === b - 1 || k === 12 ? d : j === z && (i - 16) ** 2 + (k - 23) ** 2 < 26 ? ((i - 16) ** 2 + (k - 23) ** 2 < 8 ? '#ffffff' : N) : k < 12 ? (i % 4 === 0 ? '#93613c' : '#a8724a') : '#f6e8c8'); v.box(a, 2, 0, 2, 11, 12, '#93613c'); v.box(b - 2, 2, 0, 2, 11, 12, '#93613c');
      v.box(a, 8, 0, W, 6, 12, (i, j, k) => j < 13 ? '#93613c' : k < 2 || k > 10 || i === a || i === b - 1 ? d : (i - a) % 5 === 0 ? '#93613c' : '#b9804f'); v.box(a, 7, 12, W, 9, 1, (i, j) => j === 15 ? '#c98a50' : '#e2b478'); for (const i of [a, b - 2]) v.box(i, 12, 12, 2, 2, 23, d);
      for (const i of [5, 14, 22]) v.box(i, 2, 24, 6, 1, 7, (x, j, k) => k === 30 || k === 24 ? '#c9a56a' : (x + k * 2 + i) % 5 === 0 ? '#e8503a' : '#fffdf5');   // 品書き
      for (let i = a + 2; i < b - 2; i++) for (let k = 30; k < 35; k++) if ((i - a) % 9 !== 1 || k > 33) v.set(i, 13, k, k === 30 ? lighter(N, -.2) : k === 32 && (i - a) % 9 > 3 && (i - a) % 9 < 8 ? '#ffffff' : N);   // みじかいのれん
      for (let j = z; j < 17; j++) { const k = 39 - ((j - z) * 4 / (17 - z) | 0); v.box(a - 1, j, k - 1, W + 2, 1, 2, (i, y, e) => j === 16 ? '#4f6488' : (i + 80) % 4 === 0 ? '#5f769f' : (i + 80) % 4 === 1 ? '#8298c2' : '#6f86b0'); }
      kazari(v, c); if (c === 0) {
        v.box(3, 7, 13, 6, 5, 10, (i, j, k) => k > 20 ? '#ffffff' : j === 11 && k < 16 ? '#5a5468' : '#d8e2ec'); v.box(5, 12, 17, 2, 1, 2, '#8a93a8'); v.box(20, 8, 13, 9, 5, 2, '#a86a40'); for (const i of [21, 24, 27]) { v.cyl(i, 10, 14, .8, 4, '#f0b860', 1.6); }
      } else if (c === 1) {                           // せいろと、まんじゅう
        for (const e of [0, 1]) v.cyl(6, 9, 13 + e * 4, 4, 4, (i, j, k) => (k - 13) % 4 === 3 ? '#b98a4a' : (i + j) % 3 === 0 ? '#d0a058' : '#e6c080'); v.box(18, 8, 13, 11, 6, 1, '#a86a40'); for (const i of [20, 24, 27]) for (const j of [9, 12]) v.ball(i, j, 15, 1.5, '#a8683c');
      } else if (c === 3) {                           // 鉄の焼き台と、ならべた たい焼き
        v.box(3, 7, 13, 11, 6, 3, (i, j, k) => k < 15 ? '#4a5060' : (i - 3) % 6 === 5 || j === 7 || j === 12 ? '#5f6678' : '#383d4c'); for (const i of [4, 10]) v.box(i, 8, 16, 4, 4, 1, (x, j) => x === i + 3 && (j === 9 || j === 10) ? '#c4803a' : x === i && j === 9 ? '#4a2f3a' : '#e6a650'); v.box(17, 8, 13, 13, 6, 1, '#a86a40'); for (const i of [18, 22, 26]) { v.box(i, 9, 14, 3, 3, 4, (x, j, k) => (x + k) % 3 === 0 ? '#c4803a' : '#e6a650'); v.box(i, 9, 18, 1, 3, 1, '#a8642c'); v.box(i + 2, 9, 18, 1, 3, 1, '#a8642c'); }
      } else if (c === 4) {                           // 大きなかまと、湯のみ
        v.cyl(8, 9, 13, 4, 2, '#7a4a30'); v.cyl(8, 9, 15, 5, 5, (i, j, k) => k === 17 ? '#7c8298' : '#565d72'); v.cyl(8, 9, 20, 5.4, 1, '#8a90a4'); v.cyl(8, 9, 21, 4, 1, (i, j) => hash(i, j, 4) > .8 ? '#e9dcc0' : '#fffaf0'); v.box(18, 8, 13, 12, 6, 1, '#a86a40'); for (const [i, q] of [[20, '#f7f4ec'], [24, '#dfe8f7'], [28, '#f7f4ec']]) { v.cyl(i, 11, 14, 1.5, 4, (x, j, k) => k === 16 ? '#4f6fa6' : q); v.cyl(i, 11, 18, 1, 1, '#fffaf0'); }
      } else if (c === 5) {                           // 油のなべと、紙の入れ物
        v.box(3, 7, 13, 12, 6, 6, (i, j, k) => k === 18 ? '#eef2f7' : k === 15 ? '#aeb8ca' : '#ccd5e2'); v.box(4, 8, 18, 10, 4, 1, '#f2c04a'); v.box(18, 8, 13, 12, 6, 1, '#a86a40'); for (const i of [18, 22, 26]) { v.box(i, 10, 14, 3, 3, 4, x => x === i + 1 ? '#4f9fc8' : '#ffffff'); for (const [x, j, h] of [[0, 10, 3], [1, 11, 4], [2, 10, 2], [0, 12, 2], [2, 12, 3]]) v.box(i + x, j, 18, 1, 1, h, x % 2 ? '#ffe48a' : '#f5bf42'); }
      } else {                                        // かき氷のきかいと、シロップ
        v.box(3, 7, 13, 7, 6, 2, '#2f7f78'); v.box(4, 7, 15, 1, 5, 9, '#2f7f78'); v.box(4, 7, 22, 6, 5, 2, '#3f968e'); v.box(6, 8, 18, 4, 4, 4, '#d6f1fb'); v.cyl(8, 10, 15, 1.6, 1, '#ffffff'); [['#e8503a', 19], ['#58ad4c', 23], ['#ffcf33', 27]].forEach(([q, i]) => { v.cyl(i, 10, 13, 1.4, 5, q); v.box(i, 10, 18, 1, 1, 2, '#ffffff'); });
      }
    }, move: { n: 4, rate: 3, make(v, c, f) {
      if (c === 0) { v.box(6, 12, 15, 1, 1, 2 + (f & 1), '#fffdf5'); v.box(5 + (f >> 1), 13, 19, 1, 1, 3, '#e8503a'); }           // きかいから、クリームが出る
      else if (c === 1) v.cyl(6, 9, 21 + (f === 1 ? 1 : 0), 4, 1, '#c99a55');                                                      // ふたが、ことこと動く
      else if (c === 3) { if (f < 2) v.box(3, 7, 17, 5, 6, 1, '#5f6678'); else if (f === 2) v.box(3, 6, 17, 5, 1, 6, '#5f6678'); }   // 型のふたが、あいたりしまったり
      else if (c === 4) { const [i, j] = [[2, 0], [0, 2], [-2, 0], [0, -2]][f]; v.box(8 + i, 9 + j, 21, 1, 1, 7, '#b9804f'); v.box(8 + i, 9 + j, 28, 1, 1, 1, '#e2b478'); }   // おたまで、ゆっくりまぜる
      else if (c === 5) { for (let n = 0; n < 6; n++) v.box(5 + (n * 3 + f * 2) % 8, 8 + (n + f) % 4, 19, 1, 1, 1, n % 2 ? '#fff3c0' : '#ffe48a'); v.box(5, 9, 20 + (f === 2 ? 1 : 0), 5, 2, 1, '#8a93a8'); v.box(5, 9, 21 + (f === 2 ? 1 : 0), 5, 2, 1, i => i % 2 ? '#f5bf42' : '#ffe48a'); v.box(7, 11, 20 + (f === 2 ? 1 : 0), 1, 5, 1, '#3b3f50'); }   // あわと、あみ
      else { const [i, k] = [[0, 3], [3, 0], [0, -3], [-3, 0]][f]; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const e = x * x + y * y; if (e < 12 && (e > 6 || !x || !y)) v.set(8 + x, 13, 21 + y, '#4a5876'); } v.box(8 + i, 14, 21 + k, 1, 2, 1, '#e8503a'); }   // 手回しの輪
    } } },
  fan: { cat: 'set', name: 'せんぷうき', w: 1, d: 1, n: 1, face: 1, use: 1, pose: 'nobi', yu: 1, mood: 'shine', say: ['あ〜〜〜〜', 'すずしい〜'], cols: 1, make(v) {
      v.cyl(7.5, 7.5, 0, 5.4, 2, '#4f6b62'); v.cyl(7.5, 7.5, 2, 3.6, 1, '#5f7d72'); v.box(6, 11, 2, 4, 1, 1, '#d8b35c'); v.cyl(7.5, 6.5, 2, 1.4, 16, '#4f6b62'); v.box(5, 2, 20, 5, 5, 5, '#4f6b62');
      for (let k = 11; k < 34; k++) for (let i = -4; i < 20; i++) { const r = Math.hypot(i - 7.5, k - 22); if (r > 8.4 && r < 9.8) { v.set(i, 7, k, '#c9a55a'); v.set(i, 9, k, '#d8b978'); } }
    }, move: { n: 3, rate: 9, make(v, c, f) {
      for (let k = 12; k < 33; k++) for (let i = -2; i < 18; i++) { const x = i - 7.5, y = k - 22, r = Math.hypot(x, y); if (r > 8.2) continue; const a = ((Math.atan2(y, x) / 6.2832 * 3 + r * .05 - f / 3) % 1 + 1) % 1; v.set(i, 8, k, r < 2 ? '#d8b35c' : a < .55 ? '#6f9d92' : '#dcebdf'); }
      for (const [i, c] of [[2, '#d9604f'], [12, '#fff6e0']]) for (let q = 0; q < 6; q++) v.set(i, 10 + q, 17 + ((q + f) % 3 === 0 ? 1 : 0), c);
    } } },
  momi: { cat: 'set', name: 'もみもみいす', w: 1, d: 1, spots: [[8, 9, 9]], sit: 1, seat: 1, yu: 1, mood: 'note', say: ['ほぐれる〜', 'ウィンウィン'], cols: 3, make(v, c) {
      const f = ['#96493c', '#50658c', '#80573d'][c], a = lighter(f, .22), b = lighter(f, -.22), w = '#a8724a';
      v.box(1, 2, 0, 14, 11, 3, '#6d4230'); v.box(3, 5, 3, 10, 9, 6, a); v.box(2, 1, 3, 12, 4, 24, (i, j, k) => k % 6 === 0 ? b : f); v.box(4, 4, 8, 8, 2, 15, (i, j, k) => k % 5 === 0 ? f : a); v.box(4, 4, 23, 8, 2, 4, '#f3e6cb');
      for (const i of [0, 13]) { v.box(i, 4, 3, 3, 10, 9, (x, y, k) => k > 9 ? w : f); v.box(i, 4, 12, 3, 11, 1, w); } v.box(4, 13, 1, 8, 3, 6, f); v.box(5, 14, 6, 6, 2, 1, a); v.box(13, 11, 13, 2, 2, 3, '#fff6e0'); v.set(14, 12, 15, '#e8503a');
    } },
  pon: { cat: 'set', name: 'ピンポン台', w: 3, d: 2, spots: [[3, 16, 0], [44, 16, 0]], play: 1, yu: 1, fair: 1, mood: 'note', say: ['それっ！', 'まけないぞ！', 'スマッシュ！'], cols: 2, make(v, c) {
      const f = ['#4f8a68', '#4f7296'][c]; for (const i of [12, 34]) { for (const j of [7, 23]) v.box(i, j, 0, 2, 2, 9, '#7a4a30'); v.box(i, 9, 3, 2, 14, 1, '#7a4a30'); } v.box(12, 15, 3, 24, 1, 1, '#7a4a30'); v.box(10, 5, 8, 28, 22, 1, '#a8724a');
      v.box(10, 5, 9, 28, 22, 1, '#a8724a'); v.box(10, 5, 10, 28, 22, 1, (i, j) => i === 10 || i === 37 || j === 5 || j === 26 || j === 15 ? '#f7f1df' : f); v.box(23, 4, 11, 1, 24, 4, (i, j, k) => k === 14 ? '#f7f1df' : (j + k) % 2 ? '#6d7f9c' : '#4a5a7a');
    } },
  shishi: { cat: 'set', name: 'ししおどし', w: 2, d: 2, water: 1, n: 1, use: 1, say: ['カッコーン！'], cols: 1, make(v) { v.box(2, 2, 0, 28, 28, 1, M.moss); v.cyl(15, 18, 1, 8, 6, M.rock(1), 9); v.cyl(15, 18, 6, 6, 1, '#5fcdeb', 6, F.water); v.box(7, 6, 0, 2, 2, 20, '#6fae4e'); v.box(22, 6, 0, 2, 2, 20, '#6fae4e'); v.box(6, 6, 14, 19, 2, 1, '#4f8a3a'); for (let q = 0; q < 20; q++) v.box(14, 2 + q, 18 - (q >> 1), 3, 1, 3, q % 9 === 0 ? '#d3b04a' : '#9ccc5c'); pour(v, 15, 21, 7, 10, 1); v.ball(26, 24, 1, 4, M.rock(3)); v.ball(5, 25, 1, 3, M.rock(2)); v.ball(26, 12, 2, 4, M.leaf('#4f9a3e', '#7cc257')); } },
  toroniwa: { cat: 'set', name: '灯ろうの庭', w: 3, d: 2, see: 1, n: 1, say: ['すてきな庭だね'], cols: 1, lamp: [[13, 12]], make(v) { v.box(2, 2, 0, 44, 28, 1, (i, j) => (j + Math.round(Math.sin(i / 9) * 2)) % 4 === 0 ? '#d9d0b8' : '#f4eeda'); lantern(v, 13, 12); v.ball(35, 11, 9, 9, M.leaf('#3f9a65', '#6cc07c'), 5); v.cyl(35, 11, 0, 1.6, 9, '#8a5638'); v.ball(30, 16, 6, 6, M.leaf('#2f7d57', '#55ad70'), 3.5); v.ball(24, 23, 2, 5, M.rock(0)); v.ball(31, 26, 1, 3.4, M.rock(2)); v.ball(6, 24, 1, 4, M.moss, 3); } },
  koi: { cat: 'set', name: 'こいの池', w: 3, d: 2, water: 1, n: 2, see: 1, say: ['こいだ！', '大きいね〜'], cols: 1, make(v) {
      const R = (i, j) => Math.hypot((i - 23.5) / 22, (j - 15.5) / 14) + Math.sin(Math.atan2(j - 15.5, i - 23.5) * 3) * .05;
      v.box(0, 0, 0, 48, 32, 2, (i, j, k) => R(i, j) > 1.06 ? 0 : R(i, j) > .92 ? M.moss(i, j, k) : '#2f9a8c'); v.box(0, 0, 1, 48, 32, 1, (i, j) => R(i, j) < .92 ? (hash(i >> 2, j >> 1, 5) > .7 ? '#46b3a0' : '#3aa594') : 0, F.water);
      for (let q = 0; q < 17; q++) { const a = q / 17 * 6.283, s = 1 - Math.sin(a * 3) * .05, x = 23.5 + Math.cos(a) * 21.4 * s, y = 15.5 + Math.sin(a) * 13.4 * s; if (q === 3) continue; v.ball(x, y, 1, 2.4 + hash(q, 3) * 1.5, M.rock(q), 2.4 + hash(q, 4) * (y < 14 ? 3 : 1)); }
      for (const [x, y, r] of [[13, 10, 3.6], [18, 7, 2.6], [35, 21, 3.4]]) v.cyl(x, y, 2, r, 1, (i, j) => i > x && Math.abs(j - y) < 1 ? 0 : '#8fd06a');   // はすの葉と花
      v.ball(13, 10, 4, 2.4, (i, j, k) => k > 4 ? '#ffd3e4' : '#ff8fb8', 2); v.ball(38, 8, 3, 3.6, M.leaf('#4f9a3e', '#7cc257'), 4);
    } },
  tanu: { cat: 'set', name: 'たぬき', w: 1, d: 1, n: 1, see: 1, say: ['ぽんぽこ！', 'かわいい！'], cols: 1, make(v) {
      const b = '#c08a5a', d = '#8a5a3c', c = '#fff0d2', K = '#33263f', at = (f, s) => [7.5 + (f + s) * .707, 7.5 + (f - s) * .707], ball = (f, s, k, r, q, z) => v.ball(...at(f, s), k, r, q, z);   // f は手前、s は右
      // 顔は点の絵で上からかく。k 目、w 光、t 目のまわり、c 口もと、n 鼻、m 口、p ほっぺ
      v.kao = { i: 7.5, j: 7.5, k: 22, map: ['....ttt.........ttt....', '..tttttt.......tttttt..', '.tttkkkt.......tkkkttt.', '.tttwkktt..c..ttwkkttt.', '.tttkkktccccccctkkkttt.', '.tttkkktccnnncctkkkttt.', '..tppp.cccnnnccc.pppt..', '...ppp.cmccmccmc.ppp...', '.......ccmmcmmcc.......', '........ccccccc........'], yoko: ['............ttttt......', '...........ttttttt.....', '...........ttkkktt.....', '...........ttkkwttcc...', '...........ttkkktcccnn.', '............tkkkccccnn.', '...........ppp.cccccc..', '...........ppp.cmmmc...', '...............cccc....'], col: { t: '#94613f', k: K, w: '#ffffff', c, n: K, m: '#a0503c', p: '#ff9d96' } };
      v.cyl(7.5, 7.5, 0, 7.6, 2, M.rock(0)); ball(-1.6, -7.6, 7, 3.7, (i, j, k) => k > 9 || k > 4 && k < 7 ? '#6b4430' : '#d9a878', 5.4); for (const e of [-3.8, 3.8]) ball(4, e, 3, 2.6, d, 1.8);
      ball(0, 0, 8, 6, b, 6.4); ball(2.4, 0, 8, 4.9, c, 5.2); ball(1.6, -6, 10, 2, d, 2.8);
      for (const e of [-6.6, 6.6]) { ball(-1, e, 25.6, 2.7, d, 3); ball(.4, e, 25.4, 1.5, '#f2a99a', 1.7); }
      ball(0, 0, 20, 8, b, 6.4);
      v.cyl(...at(-3, 0), 25, 7, 1, '#dcae58'); v.cyl(...at(-3, 0), 26, 6, 4, (i, j, k) => (i + j + k * 2) % 6 === 0 ? '#dcae58' : '#f6d587', 1);
      const [ti, tj] = at(4.6, 6.4); v.cyl(ti, tj, 3, 2.7, 5, (i, j, k) => k === 5 ? '#4a6fb0' : '#fbf6ea', 2.3); v.cyl(ti, tj, 8, 1.2, 2, '#fbf6ea'); v.cyl(ti, tj, 10, 1.6, 1, '#c98f4e'); ball(3, 5, 9.6, 1.9, d, 2);   // かさと、とっくり
    } },
  kao: { cat: 'set', name: '顔出しパネル', w: 2, d: 1, spots: [[10, 5, 0], [23, 5, 0]], seat: 1, stand: 1, mood: 'heart', say: ['はい、チーズ！', 'にてる？'], cols: 1, make(v) {
      for (const i of [3, 27]) { v.box(i, 5, 0, 2, 8, 1, '#6d4230'); v.box(i, 8, 0, 2, 2, 14, '#6d4230'); }
      const A = [10, 18], B = [23, 18], D = (i, k, [x, y], a, b) => Math.hypot((i - x) / a, (k - y) / b);
      for (let k = 2; k < 38; k++) for (let i = 1; i < 32; i++) {
        const a = D(i, k, A, 1, 1), b = D(i, k, B, 1, 1), ear = Math.min(D(i, k, [3.4, 20], 2.6, 3), D(i, k, [16.6, 20], 2.6, 3)), lop = Math.min(D(i, k, [19.5, 30], 2.7, 7.6), D(i, k, [26.5, 30], 2.7, 7.6)), wave = 11 + Math.round(Math.sin(i / 2.4) * .9);
        if (D(i, k, A, 4.6, 4.4) < 1 || D(i, k, B, 4.6, 4.4) < 1) continue; let c = k > 33 || i < 2 || i > 30 || k < 4 ? 0 : k % 8 === 1 ? '#dcc188' : '#ecd6a2';
        if (lop < 1) c = lop < .32 ? '#ffb0c8' : '#ffffff'; if (a < 7.4) c = '#9a6240'; if (b < 7) c = '#ffffff'; if (ear < 1) c = ear < .5 ? '#ffc9a0' : '#9a6240'; if (k > 23 && k < 28 && Math.abs(i - 10) < 5 - (k > 26 ? 1 : 0)) c = k === 24 ? '#cfe0f0' : '#f4f9ff';
        if (k < wave) c = k === wave - 1 ? '#ffffff' : (i * 3 + k * 5) % 13 < 2 ? '#b9dfe0' : '#6fb3c2'; if (!c && k <= 33) c = '#7a4a30'; if (c) v.box(i, 10, k, 1, 1, 1, c);
      }
      for (let q = 0; q < 3; q++) v.box(0, 8 + q * 2, 40 - q, 33, 2, 1, q ? '#8a5f45' : '#6d4a35'); for (const i of [1, 30]) v.box(i, 9, 33, 2, 2, 6, '#7a4a30');
    } },
  rin: { cat: 'set', name: 'ふうりん', w: 2, d: 1, n: 1, pose: 'sora', mood: 'note', say: ['チリンチリン…', 'いい音だね'], cols: 1, make(v) {
      for (const i of [1, 29]) { v.box(i, 7, 0, 2, 2, 40, '#8a5638'); v.box(i, 4, 0, 2, 8, 2, '#6d4230'); } v.box(-1, 7, 37, 34, 2, 2, '#a86a40'); for (let q = 0; q < 4; q++) v.box(-2, 4 + q, 40 + q, 36, 9 - q * 2, 1, q === 3 ? '#4a6fae' : '#5f8acb');
    }, move: { n: 8, rate: 5, make(v, c, f) {
      for (let a = 0; a < 4; a++) { const x = 6.5 + a * 6.3, s = Math.sin(f / 8 * 6.283 + a * 1.4), p = ['#ff8fb0', '#7fd0f5', '#ffd95e', '#a6e08a'][a], e = s * .7; v.box(Math.round(x), 7, 34, 1, 1, 3, '#ffffff'); v.ball(x + e, 7.5, 31, 2.9, (i, j, k) => k < 29 ? 0 : k === 32 ? '#ffffff' : p, 3); v.box(Math.round(x + s), 7, 25, 1, 1, 4, '#b9a4c8'); v.box(Math.round(x + s * 1.8) - 1, 7, 17, 3, 1, 8, (i, j, k) => k === 17 || k === 24 ? p : '#ffffff'); }
    } } },
  kabe: { cat: 'kabe', name: 'かべ', w: 1, d: 1, cols: 7 },
  take2: { cat: 'set', name: '竹の目かくし', w: 3, d: 1, thin: 1, cols: 2, make(v, c) { for (let n = 0; n < 12; n++) v.cyl(n * 4 + 1.5, 7.5, 0, 1.7, 27 + (n % 3), (i, j, k) => (k + n * 3) % 10 === 0 ? ['#a88a34', '#4f8a3a'][c] : ['#dcc060', '#8cc456'][c]); for (const k of [6, 20]) v.box(0, 9, k, 48, 2, 2, '#6d4230'); } },
  mon: { cat: 'set', name: 'のれんの門', w: 2, d: 1, thin: 1, walk: 1, cols: 5, make(v, c) { for (const i of [0, 29]) v.box(i, 6, 0, 3, 3, 42, M.dark); v.box(-3, 5, 42, 38, 5, 3, '#6d4230'); const YU = ['..#..#...', '..#..####', '.##.##..#', '.#.#.#..#', '.##..#..#', '.#...#..#', '.#.#.####', '..#..#...', '....##...']; for (let k = 28; k < 42; k++) for (let i = 3; i < 29; i++) { if ((i === 11 || i === 20) && k < 35) continue; const x = v.r > 1 ? 20 - i : i - 11, y = 40 - k; v.set(i, 7, k, YU[y]?.[x] === '#' ? '#ffffff' : CLOTH[c]); } } },

  // 金びょうぶ: 武将の大宴会のほうび。kagi は、その会を開くまで、カードが出ない物。表にもうらにも、16人の家紋がならぶ
  byobu: { cat: 'kaza', name: '金びょうぶ', w: 4, d: 1, n: 1, see: 1, kagi: 'enkai', mood: 'shine', say: ['ぴかぴかだ！', '家のしるしが、いっぱい！', 'ごうかだなあ'], cols: 1, make(v) {
    const L = [...BUSHO].sort((a, b) => a.star - b.star), R = '#7a2f2a';   // 1まいのおびに家紋が4つ。おくと手前に、交ごに折れる
    for (let i = 0; i < 64; i++) { const p = i >> 4, a = i & 15, j = p & 1 ? 7 : 5; for (let k = 0; k < 25; k++) for (let e = !a || a === 15 ? -(j - 5) : 0; e < 2; e++) { let c = k > 20 || k < 5 ? '#f7c640' : '#ffdf6b'; if (!a || a === 15 || k < 2 || k > 22) c = R; else { const h = a > 7 ? 1 : 0, row = k > 12 ? 0 : 1, x = a - (h ? 9 : 2), y = (row ? 10 : 20) - k, m = L[p * 2 + h + (row ? 8 : 0)]; if (x >= 0 && x < 5 && y >= 0 && y < 5 && MON5[m.mon][y][v.r > 1 ? 4 - x : x] === 't') c = '#a3271a'; } v.set(i, j + e, k, c); } }
  } },
  sakura: { cat: 'niwa', name: 'さくら', w: 1, d: 1, see: 1, n: 1, say: ['きれい！'], cols: 3, petal: PINK, make(v, c) { trunk(v, 18, 2.2); crown(v, [[8, 8, 28, 9, 8], [3, 11, 22, 6], [13, 5, 23, 6], [12, 12, 21, 5.5], [8, 7, 36, 5.5]], PINK[c]); } },
  momiji: { cat: 'niwa', name: 'もみじ', w: 1, d: 1, see: 1, n: 1, say: ['まっ赤だね'], cols: 3, petal: RED, make(v, c) { trunk(v, 18, 2); crown(v, [[8, 8, 27, 8.5, 6], [2, 10, 22, 6, 4], [14, 6, 24, 6, 4], [11, 13, 20, 6, 4], [8, 7, 34, 6, 4.5]], RED[c]); } },
  matsu: { cat: 'niwa', name: '松', w: 1, d: 1, cols: 2, make(v, c) { trunk(v, 30, 2); crown(v, [[3, 12, 16, 6.5, 3], [13, 4, 23, 6.5, 3], [7, 9, 32, 8, 4]], GREEN[c]); } },
  take: { cat: 'niwa', name: '竹', w: 1, d: 1, cols: 1, make(v) { [[3, 4, 40], [9, 2, 48], [13, 8, 36], [6, 10, 44], [12, 13, 32], [2, 13, 35]].forEach(([i, j, h], n) => { v.cyl(i, j, 0, 1.2, h, (a, b, k) => (k + n * 2) % 8 === 0 ? '#4f8a3a' : '#8cc456'); for (let q = 0; q < 3; q++) v.ball(i + (q - 1) * 2, j + (q % 2) * 2, h - q * 5, 3, M.leaf('#6db84d', '#a4dc6c'), 1.6); }); } },
  shiba: { cat: 'niwa', name: 'つつじ', w: 1, d: 1, see: 1, n: 1, say: ['いいかおり'], cols: 3, make(v, c) { const p = ['#ff6fa0', '#ffffff', '#ffb03a'][c]; [[5, 5, 5], [11, 6, 5.5], [8, 11, 5.5]].forEach(([i, j, r], n) => v.ball(i, j, 3, r, (a, b, k) => k > 3 && hash(a >> 1, b >> 1, k >> 1) > .7 ? p : hash(a, b, k) > .6 ? '#6db84d' : '#4f9a3e', r)); } },
  iwa: { cat: 'niwa', name: '庭石', w: 1, d: 1, cols: 1, make(v) { v.ball(7, 7, 4, 6.5, M.rock(0), 8); v.ball(12, 12, 1, 3.4, M.rock(1)); v.ball(4, 12, 1, 3, M.moss, 2.4); } },
  // 湯やぐら: 地下の湯をくみ上げる木のやぐら。上から湯気が出る。soto は、庭にだけ置く物
  yagura: { cat: 'niwa', name: '湯やぐら', w: 1, d: 1, n: 3, soto: 1, see: 1, taka: 78, yuge: 66, mood: 'shine', say: ['湯気がもくもく！', '高いなあ', 'お湯がわいてる！'], cols: 1, lamp: [[8, 19, 40, .8]], make(v) {
      const a = '#8a5638', b = '#6d4230', c = '#a8724a'; v.box(0, 0, 0, 16, 16, 3, (i, j, k) => k === 2 ? (i + j) % 5 === 0 ? '#a7a8b2' : '#c1c2c8' : '#8d8f9e'); const s = k => 1 + Math.floor(k / 14);   // 上ほど細い
      for (let k = 3; k < 52; k++) { const e = s(k); for (const i of [e, 14 - e]) for (const j of [e, 14 - e]) v.box(i, j, k, 2, 2, 1, hash(i, j, k >> 2) > .75 ? c : a); }
      for (const k of [14, 27, 40]) { const e = s(k); for (const j of [e, 15 - e]) v.box(e, j, k, 16 - e * 2, 1, 2, b); for (const i of [e, 15 - e]) v.box(i, e, k, 1, 16 - e * 2, 2, b); }
      for (const k0 of [3, 16, 29]) for (let q = 0; q < 11; q++) { const k = k0 + q, e = s(k), n = 13 - e * 2, t = Math.round(q / 10 * n); for (const j of [e, 15 - e]) { v.set(e + 1 + t, j, k, c); v.set(14 - e - t, j, k, c); } for (const i of [e, 15 - e]) { v.set(i, e + 1 + t, k, c); v.set(i, 14 - e - t, k, c); } }   // すじかい
      v.box(7, 7, 3, 2, 2, 50, (i, j, k) => k % 9 === 0 ? '#7f9a4a' : '#a9bf66');                                                                   // 竹のくだ
      v.box(2, 2, 52, 12, 12, 1, b); v.box(2, 2, 53, 12, 12, 7, (i, j, k) => i > 2 && i < 13 && j > 2 && j < 13 ? 0 : k === 59 ? b : (i + j) % 4 === 0 ? b : c); for (const i of [2, 12]) for (const j of [2, 12]) v.box(i, j, 60, 2, 2, 6, b);
      for (let q = 0; q < 4; q++) for (let j = q - 1; j < 17 - q; j++) for (let i = -1; i < 17; i++) if (j < 4 + q || j > 11 - q) v.set(i, j, 66 + q, i % 4 === 0 ? b : '#91674c');                                                      // まん中のあいた屋根
      v.box(6, 15, 20, 4, 3, 1, b); v.box(6, 15, 14, 4, 3, 6, (i, j, k) => k === 14 ? b : '#fff0b8', F.lit);                                          // あんどん
    } },
  toro: { cat: 'niwa', name: '灯ろう', w: 1, d: 1, cols: 1, lamp: [[7, 7]], make(v) { lantern(v, 8, 8); } },
  cho: { cat: 'niwa', mawaru: 1, name: 'ちょうちん', w: 1, d: 1, cols: 3, lamp: [[11, 8]], make(v, c) { v.box(2, 7, 0, 2, 2, 40, '#6d4230'); v.box(2, 7, 38, 11, 2, 2, '#6d4230'); const p = ['#ff6a4a', '#fff0b8', '#ffa23a'][c]; v.box(10, 7, 35, 2, 2, 3, '#3b2447'); v.ball(10.5, 7.5, 28, 5, (i, j, k) => k % 3 === 0 ? lighter(p, -.12) : p, 7, F.lit); v.box(9, 6, 34, 4, 4, 1, '#3b2447'); v.box(9, 6, 20, 4, 4, 1, '#3b2447'); } },
};
// ---- 建物: 大きさ、階、屋根の色、入口の向きを自由に ----
// rは入口の向き(0 手前 1 右手前 2 右奥 3 左奥)。どのかべも同じ粒の積み方で作る
const HOUSES = {
  main: { name: '本館', def: [6, 4, 2], cap: 2, say: ['ひろ〜い！', '部屋はどこかな', 'おじゃまします'] },
  kyaku: { name: '客室', def: [4, 3, 1], cap: 2, say: ['すやすや…', 'ふとんがふかふか', 'ごろごろ〜'] },
  meshi: { name: '食事どころ', def: [5, 4, 1], cap: 2, say: ['おいしい！', 'おかわり！', 'もぐもぐ'] },
  miyage: { name: 'おみやげ屋', def: [4, 3, 1], cap: 2, say: ['どれにしよう？', 'これください！'] },
  sauna: { name: 'サウナ小屋', def: [3, 3, 1], cap: 2, say: ['あつ〜い！', 'ととのった〜'] },
};
const ROOFS = ['#5b7fb4', '#dc6340', '#4fa077', '#8f6cba', '#e2ad45', '#6a7086'], FH = 24;
const ICON = {
  main: ['..#..#..#..', '.#..#..#...', '..#..#..#..', '.#..#..#...', '#.........#', '##.......##', '.#########.', '...#####...'],
  meshi: ['..#.#.#..', '.#.#.#...', '.........', '#########', '#########', '.#######.', '..#####..', '...###...'],
  miyage: ['..###..', '.#...#.', '.#...#.', '#######', '#######', '#######', '#######', '#######'],
  sauna: ['...#...', '..##...', '..###.#', '.#####.', '#######', '##.#.##', '##...##', '.#...#.'],
  kyaku: ['..###...', '.##.....', '##......', '##......', '##.....#', '.##...##', '..#####.', '...###..'],
};
function houseVox(o) {
  const [w0, d9] = muki & 1 ? [o.d, o.w] : [o.w, o.d], W = w0 * Q, D = d9 * Q, s = (o.r + 4 - muki) % 4, st = o.st, top = FH * o.fl, half = Math.min(W, D) / 2, rise = Math.min(22, Math.round(half * .46)), v = new Vox(w0, d9, muki, top + rise + 12), I = 4, roof = ROOFS[o.roof], cloth = CLOTH[o.c], log = st === 'sauna';
  const roofL = lighter(roof, .16), roofD = lighter(roof, -.16);
  // 面: 0手前(+j) 1右(+i) 2奥 3左。uは面にそった位置、tは外への出っぱり
  const L = f => (f % 2 ? D : W) - I * 2, put = (f, u, t, k, c, fl) => f === 0 ? v.set(I + u, D - I - 1 + t, k, c, fl) : f === 1 ? v.set(W - I - 1 + t, D - I - 1 - u, k, c, fl) : f === 2 ? v.set(W - I - 1 - u, I - t, k, c, fl) : v.set(I - t, I + u, k, c, fl);
  const dw = Math.min(22, L(s) - 6), d0 = (L(s) - dw) >> 1;
  v.box(2, 2, 0, W - 4, D - 4, 2, M.stone);
  for (let f = 0; f < 4; f++) for (let u = 0; u < L(f); u++) for (let k = 2; k < top; k++) {
    const y = k % FH, fl = k / FH | 0, len = L(f), n = Math.max(1, Math.round(len / 18)), cw = len / n, x = u % cw, post = x < 2 || u >= len - 2; let c, lit = 0;
    if (f === s && fl === 0 && u >= d0 && u < d0 + dw && y < 19) { const e = u === d0 || u === d0 + dw - 1; c = e ? '#6d4230' : y < 3 ? '#a86a40' : '#ffd488'; lit = e || y < 3 ? 0 : F.lit; }
    else if (log) { c = y % 5 === 0 ? '#7a4a30' : u < 3 || u >= len - 3 ? (y % 5 < 3 ? '#e0a860' : '#c98a50') : hash(u >> 3, k) > .8 ? '#b9753f' : '#a8673a'; if (x > cw / 2 - 4 && x < cw / 2 + 4 && y > 9 && y < 17) { const e = x < cw / 2 - 3 || x > cw / 2 + 2.9 || y === 10 || y === 16; c = e ? '#6d4230' : '#ffc060'; lit = e ? 0 : F.lit; } }
    else if (y < 5) c = post ? '#6d4230' : fl === 0 ? (st === 'miyage' ? '#c98a50' : (u + (k >> 1)) % 6 < 1 ? '#8a5638' : '#a86a40') : '#a86a40';
    else if (y >= FH - 3) c = '#7a4a30'; else if (post) c = '#7a4a30';
    else if (x > 3 && x < cw - 2 && y > 7 && y < 19) { const e = x < 5 || x >= cw - 3 || y === 8 || y === 18; const g = Math.floor(x - 5) % 4 === 3 || (y - 8) % 4 === 0; c = e ? '#6d4230' : g ? '#c98a50' : '#fff3cf'; lit = e || g ? 0 : F.lit; }
    else c = hash(u >> 2, k >> 1, f) > .9 ? '#f3e2bf' : '#fff3da';
    put(f, u, 0, k, c, lit); put(f, u, -1, k, c);
  }
  // 2階との間のひさし
  for (let fl = 1; fl < o.fl; fl++) for (let e = 0; e < I + 1; e++) for (let i = e; i < W - e; i++) for (let j = e; j < D - e; j++) if (i < I + 1 || j < I + 1 || i >= W - I - 1 || j >= D - I - 1) v.set(i, j, fl * FH - 2 + (e >> 1), (i + j) % 4 === 0 ? roofD : e === 0 ? roofL : roof);
  // 屋根
  const hip = st === 'main' || st === 'miyage', alongI = W >= D, ridgeH = Math.round((half - .5) * rise / half);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const ei = Math.min(i, W - 1 - i), ej = Math.min(j, D - 1 - j), a = alongI ? ej : ei, b = alongI ? ei : ej, e = hip ? Math.min(a, b) : a, h = Math.round(e * rise / half), k = top + h, q = hip && b < a ? (alongI ? j : i) : (alongI ? i : j);
    const c = e < 1 || (!hip && b < 1) ? roofD : e % 5 === 4 ? roofD : q % 4 === 0 ? roofL : roof; v.box(i, j, k, 1, 1, 2, c); if (h) v.set(i, j, k - 1, roofD);
    if (!hip && (b === 4 || b === 5)) for (let z = top; z < k; z++) v.set(i, j, z, log ? (z % 5 ? '#a8673a' : '#7a4a30') : (z - top) > ridgeH - 5 && a > half - 4 ? '#7a4a30' : a % 12 === 0 ? '#7a4a30' : '#fff3da');
    if (h >= ridgeH && (hip ? b >= half - 1 : true) && a >= half - 1.5) v.box(i, j, k + 2, 1, 1, 2, '#6d4230');
  }
  // のれん
  const ic = ICON[st], iw = ic[0].length, x0 = d0 + ((dw - iw) >> 1);
  for (let k = 11; k < 22; k++) for (let u = d0; u < d0 + dw; u++) { if ((u - d0) % 7 === 6 && k < 14) continue; const r = ic[19 - k]; put(s, u, 1, k, k === 21 ? '#6d4230' : r?.[u - x0] === '#' ? '#ffffff' : k === 11 ? lighter(cloth, -.2) : cloth); }
  for (let u = d0 + 2; u < d0 + dw - 2; u++) for (let t = 1; t < 4; t++) put(s, u, t, 1, '#8d8f9e');
  // それぞれのかざり
  if (st === 'main' || st === 'meshi') for (const u of [d0 - 4, d0 + dw + 3]) { const c = st === 'main' ? '#fff0b8' : '#ff6a4a'; for (let k = 9; k < 18; k++) for (let a = -2; a <= 2; a++) for (let t = 1; t < 4; t++) if (Math.abs(a) < 2 || (k > 10 && k < 16)) put(s, u + a, t, k, k === 9 || k === 17 ? '#3b2447' : k % 3 === 0 ? lighter(c, -.12) : c, k === 9 || k === 17 ? 0 : F.lit); }
  if (st === 'miyage') { for (let u = -2; u < L(s) + 2; u++) for (let t = 1; t < 5; t++) { const z = 23 - (t >> 1); put(s, u, t, z, (u + 2 >> 2) % 2 ? '#ffffff' : cloth); if (t === 4) put(s, u, t, z - 1, (u + 2 >> 2) % 2 ? '#e8e2ee' : lighter(cloth, -.15)); } for (let u = 1; u < L(s) - 1; u++) if (u < d0 - 1 || u > d0 + dw) for (let t = 1; t < 5; t++) { for (let k = 0; k < 6; k++) put(s, u, t, k, k === 5 ? '#e0a860' : u % 6 === 0 ? '#8a5638' : '#c98a50'); if (u % 5 > 0) for (let k = 6; k < 9; k++) put(s, u, t, k, ['#e8503a', '#ffd95e', '#7ed08a', '#74b7e8', '#ff8fa8'][(u / 5 | 0) % 5]); } }
  if (log) { const ci = W >> 2, cj = D >> 2; v.box(ci, cj, top, 6, 6, rise + 8, (i, j, k) => k % 4 === 0 ? '#8f4a30' : '#c4704a'); v.box(ci - 1, cj - 1, top + rise + 7, 8, 8, 2, '#8d8f9e'); v.clear(ci + 1, cj + 1, top + rise + 6, 4, 4, 3); }
  return v;
}
const FLOORS = {                                      // (i,j)は庭ぜんたいでの粒の位置。前の半分は庭むき、後ろは部屋の中むき。yu:0 は、おふろ場ではえらべない。naka は、かべの外がわにはみ出してかかない
  g: { name: 'しばふ', yu: 0, f: (i, j) => { const n = hash(i >> 1, j >> 1); return n > .95 ? '#c9ee84' : n < .06 ? '#6db84d' : hash(i >> 4, j >> 4, 5) > .5 ? '#8fd163' : '#89cb5e'; } },
  o: { name: 'こけ', yu: 0, f: (i, j) => { const r = j >> 3, x = (i + r % 2 * 5) % 10, y = j % 8, e = Math.hypot(x - 4.5, (y - 3.5) * 1.2); return e > 4.6 ? '#2f6b3a' : y < 3 && x > 2 && x < 6 ? '#7cc05e' : hash(i, j, 7) > .8 ? '#5aa04c' : '#468a42'; } },
  s: { name: '石だたみ', f: (i, j) => { const r = j >> 3, x = (i + r % 2 * 8) % 16; return x === 0 || j % 8 === 0 ? '#a7a6ac' : hash((i + r % 2 * 8) >> 4, r) > .6 ? '#dcd9d2' : '#cfcdca'; } },
  j: { name: '玉じゃり', f: (i, j) => { const n = hash(i >> 1, j >> 1, 2); return n > .75 ? '#ffffff' : n < .22 ? '#c9c2b4' : '#ece6d8'; } },
  k: { name: '黒い石', f: (i, j) => i % 16 === 0 || j % 16 === 0 ? '#5a5470' : hash(i, j) > .92 ? '#a19bb5' : '#857f9b' },
  t: { name: 'タイル', f: (i, j) => i % 8 === 0 || j % 8 === 0 ? '#a9c6da' : ((i >> 3) + (j >> 3)) % 2 ? '#f4faff' : '#d2e9f6' },
  w: { name: '木の板', f: (i, j) => j % 8 === 0 ? '#a86a40' : (i + (j >> 3) * 11) % 32 === 0 ? '#b97a45' : hash(i >> 3, j) > .85 ? '#d99e60' : '#e2aa6c' },
  h: { name: '明るい木', naka: 1, f: (i, j) => j % 8 === 0 ? '#dcb478' : (i + (j >> 3) * 13) % 32 === 0 ? '#e2bd84' : hash(i >> 3, j, 4) > .82 ? '#efd29a' : '#f7dfae' },
  b: { name: '茶色い木', naka: 1, f: (i, j) => j % 8 === 0 ? '#6f4630' : (i + (j >> 3) * 11) % 32 === 0 ? '#7a4e35' : hash(i >> 3, j, 6) > .84 ? '#97634a' : '#a5704f' },
  m: { name: 'たたみ', naka: 1, f: (i, j) => j % 16 === 0 || j % 16 === 15 ? '#6f9a5c' : (i + (j >> 4) % 2 * 16) % 32 === 0 ? '#b6c37e' : (i + j * 2) % 5 === 0 ? '#e4eab4' : '#d6de9e' },
  r: { name: '赤じゅうたん', naka: 1, yu: 0, f: (i, j) => { const e = Math.abs(i % 16 - 8) + Math.abs(j % 16 - 8); return e < 2 ? '#ffd98a' : e === 8 ? '#e5735c' : hash(i, j, 8) > .8 ? '#c84a40' : '#d2554a'; } },
  a: { name: '青じゅうたん', naka: 1, yu: 0, f: (i, j) => { const e = Math.abs(i % 16 - 8) + Math.abs(j % 16 - 8); return e < 2 ? '#fff0c4' : e === 8 ? '#7fa6dc' : hash(i, j, 9) > .8 ? '#4f7cc0' : '#5b89cc'; } },
};
// ---- つなげて置くかべ: 1マスに1つ。となりとのつながり方 m で形が決まる ----
// m は右・左・手前・おくの順の4けた。0 何もない、1 ちがう物につく(はしの柱を立てる)、2 同じかべが続く
const KABE = [
  { name: '白いへい', col: '#fff3da', h: 21, t: 2.6, f: (u, k, d) => k < 4 ? M.stone(u, d * 3, k) : k === 4 || k > 18 ? '#8a5638' : k === 15 ? '#dcc9a4' : hash(u >> 1, k >> 1) > .9 ? '#f3e2bf' : '#fff6e4', cap: d => d < 5.6 ? 21 + Math.round((5.5 - d) * .7) : 0, roof: (u, d) => d < 1 ? '#4f6488' : u % 4 === 0 ? '#8fa6c8' : u % 4 === 1 ? '#5f7aa6' : '#6f8bb6', post: '#8a5638' },
  { name: '板のへい', col: '#a86a40', h: 21, t: 1.6, f: (u, k) => k < 2 || k === 16 || k === 17 ? '#6d4230' : u % 4 === 0 ? '#7d4c30' : hash(u >> 2, k >> 2, 3) > .75 ? '#b9774a' : '#a86a40', cap: d => d < 3.6 ? 22 : 0, roof: () => '#8a5638', post: '#6d4230' },
  { name: '石がき', col: '#a3a6b3', h: 11, t: 4.6, f: (u, k, d) => { const y = k / 4 | 0, x = (u + y * 5) % 16, a = [0, 6, 11][x < 6 ? 0 : x < 11 ? 1 : 2]; return x === a || k % 4 === 0 && k ? '#6f7386' : k === 10 && hash(u >> 1, d) > .55 ? '#7ec25a' : ['#a3a6b3', '#bfbdb6', '#8a8ea2', '#b1b0b4'][(a + y * 3) % 4]; } },
  { name: 'タイルのへい', col: '#74b7e8', h: 20, t: 2.6, f: (u, k) => k < 3 ? '#8fb4d2' : k > 17 ? '#4a8fc8' : u % 4 === 0 || (k - 3) % 4 === 0 ? '#c3d8e8' : k > 9 && k < 14 ? '#74b7e8' : '#ffffff', cap: d => d < 3.6 ? 20 : 0, roof: u => u % 4 === 0 ? '#c3d8e8' : '#ffffff' },
  { name: '竹の目かくし', col: '#dcc060', h: 29, t: 3.6, f: (u, k, d) => { const n = u >> 2, top = 26 + (n * 5 + 1) % 3; return (k === 6 || k === 7 || k === 20 || k === 21) && d > 2 && d < 3.6 ? '#6d4230' : k > top || d > 1.6 || u % 4 === 3 && d > .6 ? null : (k + n * 3) % 10 === 0 ? '#a88a34' : u % 4 === 1 ? '#e8cf74' : u % 4 === 3 ? '#b99b42' : '#dcc060'; } },
  // 部屋のかべと戸: ぐるりとかこむと、中が部屋になる。おくのかべ(hi)は高く、手前は中が見えるように低い
  { name: '部屋のかべ', col: '#f3e2bf', h: LOW, up: 32, t: 2.6, f: (u, k, d, h) => h === LOW ? k === LOW - 1 ? kiri(u, d > 2) : itaCol(u, k) : k < 2 || k === LOW - 2 || k === LOW - 1 || k > h - 3 ? '#8a5638' : k < LOW ? (u % 4 === 0 ? '#b97a45' : '#d99e60') : hash(u >> 1, k >> 1) > .92 ? '#f6e8c8' : '#fff6e4', post: '#8a5638' },
  { name: '部屋の戸', col: '#4f6488', h: 32, t: 2 },
];
const HEYA = 5, TO = 6, isHeya = o => o.t === 'kabe' && o.c >= HEYA;
// 戸ののれん(o.who): 0 なし、1 男、2 女、3 ゆ、4 字のない短い布(前からある戸)
const TOJI = { 3: NORENJI[0], 1: ['.#######.', '.#..#..#.', '.#######.', '.#..#..#.', '.#######.', '....#....', '#########', '...#....#', '.##...##.'], 2: ['....#......', '....#......', '###########', '...#...#...', '...#...#...', '..#...#....', '..###.#....', '.....###...', '...##..##..', '.##.......#'] }, TOIRO = { 1: '#2f6fc4', 2: '#e8503a', 3: '#7a4fb0' };
// ban は、はばの広い戸の中の何番めか(番め.はば.向き)。柱は両はしだけに立て、のれんは1まいの大きな布になる
const NOKIRE = [0, [7, 8], [9, 22], [8, 16, 31, 39]];
function doorVox(v, go, who = 0, ban = '', X = 0, iro = '') {   // 戸: 柱とかもいと、のれん。まん中を通りぬける
  const [I, N, T] = ban ? ban.split('.').map(Number) : [0, 1, !(go[0] || go[1]) && (go[2] || go[3])], y = !!T, W = N * Q, ji = TOJI[who], col = iro || TOIRO[who], nuno = iro || '#4f6fa6', x0 = N > 1 && ji ? (W >> 1) - (ji[0].length + 1 >> 1) : who === 2 ? 2 : 3, put = (u, p, k, c) => y ? v.set(p, u, k, c) : v.set(X * Q + u, p, k, c);
  const cloth = (u, k) => who === 4 ? k > 19 && (u % Q !== 7 || k > 26) ? k === 20 ? iro ? lighter(iro, -.2) : '#3d5078' : k === 24 && u > 2 && u < W - 3 ? '#dfe8f7' : nuno : null : ji ? k > 15 && (k > (N > 1 ? 23 : 18) || !NOKIRE[N].includes(u)) ? ji[27 - k]?.[(y ? W - 1 - u : u) - x0] === '#' ? '#ffffff' : k === 16 ? lighter(col, -.2) : col : null : k > 22 ? k === 23 || u % 3 === 1 ? '#8a5638' : '#fff3da' : null;
  for (let e = 0; e < Q; e++) for (let p = 5; p < 11; p++) { const u = I * Q + e; put(e, p, 0, '#a86a40'); if (p < 6 || p > 9) continue; for (let k = 1; k < 32; k++) if (u < 2 || u > W - 3) put(e, p, k, '#8a5638'); else if (k > 28) put(e, p, k, '#6d4230'); else if (p === 7 || p === 8) { const q = cloth(u, k); if (q) put(e, p, k, q); } }
}
// m は4つの向きのつながり。0 なし、1 ほかの物、2 同じかべ、3 同じかべで高さがちがう。tsugi は、おふろ場のかべの線まで、はんマスぶん曲げてつなぐ所
function kabeVox(c, cells, w = 1, dd = 1, hi = 0, tsugi = '', who = 0, ban = '', iro = '', nuri = '') {   // nuri: うらがおふろ場の、高いかべ。おふろ場にむいた面に、そのおふろ場のかべの絵をかく(種類.面.マス.長さ)
  const [ns, nf, nt, nl] = nuri ? nuri.split('.').map(Number) : [0, -1], nw = nuri && wallFn(ns, nl * Q); const K = KABE[c], KH = hi && K.up || K.h, v = new Vox(w, dd, 0, 40), C = 7.5;
  for (const [x, y, m] of cells) {
    const go = [...String(m).padStart(4, '0')].map(Number), n = go.filter(Boolean).length; if (c === TO) { doorVox(v, go, who, w > 1 ? `${x}.${w}.0` : ban, x, iro); continue; } const arm = go.map(q => q > 0); if (!n) arm[0] = arm[1] = true; else if (n === 1) arm[go.findIndex(Boolean) ^ 1] = true;     // はしのかべは、マスのはしまでのばす
    const low = go.map(q => q === 3 && hi), kado = low.map((q, e) => q && !(go[e ^ 2] === 2 && go[e ^ 3] === 2)), far = go.map((q, e) => q > 1 ? 6 : arm[e] && !q ? -1 : 0);
    for (let j = -6; j < 22; j++) for (let i = -6; i < 22; i++) {
      const di = Math.abs(i - C), dj = Math.abs(j - C); let d = Math.max(di, dj), al = di >= dj ? 0 : 1, sita = false, out = d < 8 ? 0 : 1; const base = d <= 5.6;
      if (!base) d = 99; for (let e = 0; e < 4; e++) { if (!arm[e]) continue; const s = e % 2 ? -1 : 1, a = e < 2 ? (i - C) * s : (j - C) * s, b = e < 2 ? dj : di; if (a > 0 && a <= 8 + far[e] && b < d && !(low[e] && a <= 3)) { d = b; al = e < 2 ? 0 : 1; sita = low[e]; } }
      if (d > 5.6 || out && cells.length > 1) continue; const u = ((al ? j : i) + 16) % 16, fl = out ? F.seam : 0; let end = false; for (let e = 0; e < 4; e++) if (arm[e] && (go[e] < 2 || kado[e])) { const s = e % 2 ? -1 : 1, a = e < 2 ? (i - C) * s : (j - C) * s; if (low[e] ? a > -4 && a <= 3 && !sita : a > 6 + far[e]) end = true; }
      if (d <= K.t + .4) for (let k = 0, H = sita ? K.h : KH; k < H; k++) v.set(x * Q + i, y * Q + j, k, K.post && (end || d === Math.max(di, dj) && di < 2 && dj < 2 && n > 0 && (arm[0] || arm[1]) && (arm[2] || arm[3])) && (H !== LOW || k < H - 1) ? K.post : nw && (nf === 2 ? j > C : i > C) ? nw(Math.max(0, Math.min(nl * Q - 1, nf === 2 ? nt * Q + i : nl * Q - 1 - nt * Q - j)), k) || '#c9effa' : K.f(u, k, d, H), fl);
      const top = K.cap?.(d); if (top) for (let k = K.h; k <= top; k++) v.set(x * Q + i, y * Q + j, k, K.roof(u, d), fl);
    }
  }
  const T = c === TO ? KABE[HEYA] : K, TH = c === TO ? 32 : KH; for (const g of tsugi ? tsugi.split('/') : []) { const [ax, m, a, b] = g.split('.').map(Number); for (let u = a; u <= b; u++) for (let p = -5; p < 6; p++) { const d = Math.abs(p + .5), put = (k, q) => ax ? v.set(m + p, u, k, q) : v.set(u, m + p, k, q); if (d <= T.t + .4) for (let k = 0; k < TH; k++) put(k, T.f(u + 16, k, d, TH)); const top = T.cap?.(d); if (top) for (let k = T.h; k <= top; k++) put(k, T.roof(u + 16, d)); } }
  return v;
}
const sized = o => o.t === 'bath' || o.t === 'room' || o.t === 'house' || o.t === 'shi';
const dimOf = o => sized(o) ? [o.w, o.d] : o.r % 2 ? [ITEMS[o.t].d, ITEMS[o.t].w] : [ITEMS[o.t].w, ITEMS[o.t].d];
// おふろ場と戸をいっしょに使う部屋のかべ(o.ake)は、戸としてかく。o.mise は、その時に見せるのれん
const mieru = o => o.ake ? TO : o.c;
const keyOf = o => o.t === 'house' ? ['h', muki, o.w, o.d, o.st, o.fl, o.roof, o.r, o.c].join() : o.t === 'bath' ? ['b', muki, o.w, o.d, o.rim, o.round, o.r, o.c, o.ya && !o.naka ? 1 : 0].join() : o.t === 'room' ? ['r', o.w, o.d, o.wall, o.r, o.c, o.who || 0, o.d2 || 0, ...doorsOf(o).map(s => doorAt(o, s)), o.aw?.key || ''].join() : o.t === 'kabe' ? ['k', mieru(o), o.m || 0, o.hi ? 1 : 0, o.tg || '', ...(mieru(o) === TO ? [o.mise?.who ?? o.who ?? 0, o.ban || '', o.mise?.iro || ''] : [o.nuri || ''])].join() : o.t === 'shi' ? ['s', muki, o.k, o.w, o.d, o.r, o.whose || 0, o.soi || 0].join() : [o.t, o.r, o.c, o.yose || '', ITEMS[o.t].yane && !o.naka && o.ya || ''].join();
// 切ってある所の、元のかべ(すかしてかく用)
function sukeVox(o) {
  if (o.t === 'shi') return shiSuke(o);
  if (isKabeO(o)) return kabeVox(o.c, [[0, 0, String(o.m).replace(/3/g, 2)]], 1, 1, 1, o.tg);
  const v = new Vox(o.w, o.d, 0, 56), W = o.w * Q, D = o.d * Q, f = KABE[HEYA].f, ds = doorsOf(o).map(s => [s, doorAt(o, s) * Q]), { nai } = kyoyu(o), at = (side, u) => nai(side, u) || ds.some(([s, d0]) => side === s && u >= d0 && u < d0 + 32);
  for (let k = LOW; k < WH; k++) for (let t = 0; t < 3; t++) { for (let i = -3; i < W + 3; i++) if (!at(0, i)) v.set(i, D + t, k, f(i + 16, k, 0, WH)); for (let j = -3; j < D; j++) if (!at(1, j)) v.set(W + t, j, k, f(j + 16, k, 0, WH)); } return v;
}
const isKabeO = o => o.t === 'kabe', sukeKey = o => 'S' + (o.t === 'shi' ? keyOf(o) : isKabeO(o) ? [o.c, o.m, o.tg || ''].join() : [o.w, o.d, ...doorsOf(o).map(s => s + '.' + doorAt(o, s)), o.aw?.key || ''].join());
function suke(o) { const k = sukeKey(o); let s = cache.get(k); if (s) return s; const v = sukeVox(o), A = v.SX, B = v.SX * v.SY; for (let n = o.t === 'shi' ? 0 : B * LOW; n < v.c.length; n++) if (v.c[n]) v.c[n] = v.c[n + B] || v.c[n + 1] && v.c[n + A] ? '#fff6e4' : '#6d4230'; s = v.render();   // 面はうすい色、上の手前のかどだけ線にする
  if (isKabeO(o)) s.flg.forEach((f, n) => { if (f & F.seam) s.col[n] = 0; }); cache.set(k, s); return s; }
const cache = new Map();
// 足湯の屋根。すわっている人の頭が見えるように、少し高い
function yaneVox(v, kind) { for (let n = 0; n < v.c.length; n++) if (v.c[n]) v.f[n] |= F.dry; roofVox({ set: (...a) => v.raw(...a) }, v.W, v.D, kind, 43, 24); }
// part: なし=ぜんぶ、-1=動かない所だけ、0から=動く所の何こま目
function sprite(o, part) {
  const k = keyOf(o) + (part === undefined ? '' : '/' + part); let s = cache.get(k); if (s) return s; let v;
  if (o.t === 'bath') v = bathVox(o); else if (o.t === 'room') v = roomVox(o); else if (o.t === 'house') v = houseVox(o); else if (o.t === 'shi') v = shiVox(o); else if (o.t === 'kabe') v = o.m === 'L' ? mieru(o) === TO ? kabeVox(TO, [...Array(+o.ban || 1).keys()].map(x => [x, 0, '1100']), +o.ban || 1, 1, 0, '', o.who) : kabeVox(o.c, [[0, 0, '2000'], [1, 0, '2200'], [2, 0, '0220'], [2, 1, '0002']], 3, 2, 1) : kabeVox(mieru(o), [[0, 0, o.m || 0]], 1, 1, o.hi, o.tg, o.mise?.who ?? o.who, o.ban, o.mise?.iro, mieru(o) === TO ? '' : o.nuri); else { const it = ITEMS[o.t]; const ya = it.yane && !o.naka && o.ya; v = new Vox(it.w, it.d, o.r, ya ? 66 : it.taka || (it.hito ? 60 : 56)); if (!(part >= 0)) it.make(v, o.c, o.yose); if (it.move && !(part < 0)) it.move.make(v, o.c, part || 0); if (ya) yaneVox(v, ya); }
  s = v.render(); if (o.t === 'kabe') s.flg.forEach((f, n) => { if (f & F.seam) s.col[n] = s.flg[n] = 0; }); if (cache.size > 400) cache.delete(cache.keys().next().value); cache.set(k, s); return s;
}
