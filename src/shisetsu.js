// ---- 部屋の中の設備: 種類と広さだけを決めると、中の物は広さに合わせてならぶ ----
// 保存するのは { t: 'shi', k: 種類, x, y, w, d, r }。中のならび(plan)は、そのたびに shiPlan が同じ決まりで作る
// 手前(j大)が正面。おくの列に高い物、遠い方の横の列にも高い物、まん中に低い物の列。人の通る道と、いちばん手前の1列は、いつもあける
const SHIMIN = 2, SHIMAX = 10;
// 1マスの部品。向き r で回してから、設備の形の中に置く
function part1(v, x, y, r) {
  const at = (i, j) => r === 0 ? [i, j] : r === 1 ? [j, 15 - i] : r === 2 ? [15 - i, 15 - j] : [15 - j, i], s = Object.create(Vox.prototype);
  s.set = (i, j, k, c, f) => { const [a, b] = at(i, j); v.set(x * Q + a, y * Q + b, k, c, f); };
  s.clear = (i0, j0, k0, w, d, h) => { for (let j = j0; j < j0 + d; j++) for (let i = i0; i < i0 + w; i++) { const [a, b] = at(i, j); v.clear(x * Q + a, y * Q + b, k0, 1, 1, h); } };
  return s;
}
const WD = { a: '#c98a50', b: '#a86a40', c: '#8a5638', d: '#6d4230', e: '#4a2c28', l: '#e2b478' }, CLOTHS = ['#ffffff', '#ff7f9c', '#4fa3e6', '#8fd06a', '#ffd95e', '#b79cf0'], SHOES = ['#e8503a', '#3f7fd0', '#4a3a48', '#ffffff', '#ffb03a', '#8a5638', '#ff9cc4', '#4fae6d'];
const grain = (a, b) => (i, j, k) => hash(i >> 2, j >> 2, k >> 1) > .84 ? b : a, plank = grain('#cd8f52', '#c08147'), darkw = grain('#8a5638', '#7a4a30');
const plant1 = (v, i, j, k, h = 9) => { v.cyl(i, j, k, 2.6, 5, (a, b, c) => c === k + 4 ? '#5f8fc8' : '#4f7db8', 3.4); v.cyl(i, j, k + 5, .9, h - 3, '#7a4a30'); v.ball(i, j, k + 5 + h, 4.6, M.leaf('#3f9a52', '#6cc07c'), 4); v.ball(i + 3, j + 1, k + 2 + h, 3, M.leaf('#3f9a52', '#6cc07c'), 2.4); };
const stool1 = (v, i, j, c = '#e8503a') => { for (const [a, b] of [[0, 0], [5, 0], [0, 4], [5, 4]]) v.box(i + a, j + b, 0, 1, 1, 4, WD.d); v.box(i, j, 4, 6, 5, 1, WD.b); v.box(i, j, 5, 6, 5, 1, c); };
const PARTS = {
  // くつ箱: 小さな棚に、くつが2つずつ
  kutsu(v, n, low) { const h = low ? 13 : 25, R = low ? 2 : 4; v.box(0, 0, 0, 16, 11, h, plank); v.box(0, 0, h, 16, 11, 1, WD.l); for (let a = 0; a < 2; a++) for (let b = 0; b < R; b++) { const x = 1 + a * 8, k = 1 + b * 6, q = hash(n, a, b); v.clear(x, 4, k, 6, 7, 5); v.box(x, 3, k, 6, 1, 5, WD.e); if (q < .2) continue; const c = SHOES[q * 97 % 8 | 0]; for (const e of [0, 3]) { v.box(x + e, 6, k, 2, 4, 1, lighter(c, -.14)); v.box(x + e, 6, k + 1, 2, 2, 1, c); } } },
  kasa1(v) { v.box(3, 3, 0, 10, 10, 1, WD.d); for (const k of [6, 11]) for (let q = 3; q < 13; q++) { v.set(q, 3, k, WD.b); v.set(q, 12, k, WD.b); v.set(3, q, k, WD.b); v.set(12, q, k, WD.b); } for (const [i, j] of [[3, 3], [12, 3], [3, 12], [12, 12]]) v.box(i, j, 0, 1, 1, 12, WD.d); [[5, 5, '#e8503a'], [9, 6, '#4f6fc0'], [6, 10, '#4fae6d'], [10, 10, '#ffb03a']].forEach(([i, j, c]) => { v.cyl(i, j, 1, .8, 14, c, 1.6); v.box(i, j, 15, 1, 1, 4, WD.d); }); },
  // ロッカー: 番号ふだと、かぎのついた木の戸
  rokka(v, n, low) { const h = low ? 13 : 27, R = low ? 1 : 2, H = low ? 11 : 12; v.box(0, 0, 0, 16, 11, h, darkw); v.box(0, 0, h, 16, 11, 1, WD.b); for (let a = 0; a < 2; a++) for (let b = 0; b < R; b++) { const x = 1 + a * 8, k = 1 + b * 13, q = hash(n, a + 3, b); if (q > .86) { v.clear(x, 4, k, 6, 7, H); v.box(x, 3, k, 6, 1, H, WD.e); v.box(x, 5, k, 6, 5, 3, CLOTHS[q * 991 % 6 | 0]); v.box(x + 1, 5, k + 3, 4, 4, 1, '#ffffff'); continue; } v.box(x, 10, k, 6, 1, H, (i, j, e) => i === x || i === x + 5 || e === k || e === k + H - 1 ? '#d9a566' : '#f0cd92'); v.box(x + 1, 11, k + H - 4, 3, 1, 2, '#ffffff'); v.set(x + 2, 11, k + H - 3, '#4a5876'); v.box(x + 4, 11, k + 4, 1, 1, 2, '#ffd23f'); if (q > .3) { v.set(x + 4, 11, k + 3, '#e8503a'); v.set(x + 4, 11, k + 2, '#e8503a'); } } },
  isu(v) { for (const i of [1, 13]) v.box(i, 4, 0, 2, 7, 5, WD.d); v.box(0, 3, 5, 16, 9, 1, WD.b); v.box(0, 3, 6, 16, 9, 1, (i, j) => j === 3 || j === 11 ? '#d9b36a' : '#ecd08a'); },
  hakari(v) { v.box(3, 4, 0, 10, 9, 3, '#5a6c96'); v.box(4, 5, 3, 8, 7, 1, '#4a5876'); v.box(7, 3, 3, 2, 2, 15, '#d5dbe6'); for (let k = -5; k <= 5; k++) for (let i = -5; i <= 5; i++) { const e = i * i + k * k; if (e <= 27) { v.box(8 + i, 3, 22 + k, 1, 2, 1, '#7d95b8'); v.set(8 + i, 5, 22 + k, e > 17 ? '#7d95b8' : '#ffffff'); } } v.box(8, 6, 22, 1, 1, 3, '#e8503a'); v.set(8, 6, 22, '#3b2447'); },
  // ドライヤー: かがみと台、小さないす
  kagami(v, n, low) { const h = low ? 7 : 15; v.box(0, 1, 0, 16, 9, 8, darkw); v.box(0, 0, 8, 16, 11, 1, '#fff6e4'); v.box(0, 1, 9, 16, 1, h + 2, WD.b); v.box(1, 2, 10, 14, 1, h, (i, j, k) => (i + k) % 13 < 2 ? '#ffffff' : (i + k) % 13 < 3 ? '#e6f6fd' : '#b4def2'); if (!low) v.box(1, 1, 27, 14, 2, 1, '#fff0b8', F.lit); if (n % 2) { v.box(2, 5, 9, 2, 2, 4, '#8fd0f5'); v.box(5, 5, 9, 2, 2, 3, '#ff9cc4'); v.box(2, 5, 13, 1, 1, 1, '#ffffff'); } else { v.cyl(4.5, 6, 9, 2, 2, '#ffffff'); v.box(4, 6, 11, 1, 1, 2, '#58ad4c'); } v.box(11, 5, 9, 4, 3, 1, '#ff7fa0'); v.box(12, 7, 9, 1, 3, 1, '#d8506f'); v.box(13, 5, 10, 2, 3, 1, '#ff9cb8'); stool1(v, 5, 11, ['#ff8f6a', '#7fd0c0'][n % 2]); },
  sempu(v) { v.cyl(8, 8, 0, 5, 2, '#7a9ed0'); v.box(7, 7, 2, 2, 2, 14, '#d5dbe6'); for (let k = -7; k <= 7; k++) for (let i = -7; i <= 7; i++) { const e = Math.hypot(i, k); if (e <= 7.4) v.set(8 + i, 9, 21 + k, e > 6.2 ? '#4f7db8' : e < 1.6 ? '#ffd23f' : (Math.atan2(k, i) * 3 / Math.PI + 9) % 2 < 1 ? '#d9f0fa' : '#8fd0f0'); } v.box(7, 6, 20, 3, 3, 3, '#7a9ed0'); },
  // フロント: 台の向こうに宿の人。台の上は、場所ごとにちがう
  dai(v, n, low) { v.box(0, 5, 0, 16, 8, 11, (i, j, k) => j === 12 && (k === 2 || k === 8) ? WD.b : j === 12 && i % 8 === 0 ? WD.d : darkw(i, j, k)); v.box(0, 4, 11, 16, 11, 1, (i, j) => j === 14 ? WD.a : plank(i, j, 0)); const q = low ? n % 4 < 2 ? 0 : 2 : n % 4 < 2 ? 1 : 3; if (q === 0) { v.box(3, 7, 12, 8, 5, 1, '#ffffff'); v.box(6, 7, 12, 1, 5, 1, '#c9c2d8'); v.box(12, 8, 12, 1, 4, 1, '#3b2447'); } else if (q === 1) { v.cyl(8, 8, 12, 2, 5, '#5f8fc8', 1.6); v.ball(8, 8, 20, 3.6, (i, j, k) => hash(i, j, k) > .55 ? '#ff93bd' : hash(i, j, k) > .25 ? '#ffd95e' : '#58ad4c'); } else if (q === 2) { v.cyl(6, 9, 12, 2.6, 2, '#ffd23f', 1.4); v.set(6, 9, 14, '#c98a1f'); v.box(10, 7, 12, 4, 4, 2, '#e8503a'); v.box(11, 8, 14, 2, 2, 1, '#ffffff'); } else { v.box(5, 7, 12, 6, 5, 6, (i, j, k) => k === 12 || k === 17 ? WD.d : '#fff0b8', F.lit); } },
  ura(v, n, low, tk) { if (low) { v.box(0, 2, 0, 16, 9, 9, darkw); v.box(0, 2, 9, 16, 9, 1, WD.a); return; } v.box(0, 1, 0, 16, 7, 9, darkw); v.box(0, 0, 9, 16, 9, 1, WD.a); v.box(0, 0, 10, 16, 2, 20, (i, j, k) => k > 27 || k < 12 || i === 0 || i === 15 ? WD.c : '#f6e8c8'); const q = tk ? 1 : n % 4 === 0 ? 0 : 2; if (q === 0) for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { const x = 2 + a * 5, k = 14 + b * 7; v.set(x + 1, 2, k + 4, '#3b2447'); v.box(x, 2, k, 3, 1, 4, ['#e8503a', '#3f7fd0', '#ffb03a', '#4fae6d'][(a + b * 2 + n) % 4]); v.set(x + 1, 2, k + 1, '#ffffff'); } else if (q === 1) { for (let k = -5; k <= 5; k++) for (let i = -5; i <= 5; i++) { const e = i * i + k * k; if (e <= 28) v.set(8 + i, 2, 20 + k, e > 18 ? WD.d : '#ffffff'); } v.box(8, 3, 20, 1, 1, 4, '#3b2447'); v.box(8, 3, 20, 3, 1, 1, '#e8503a'); } else { for (const k of [13, 20]) v.box(1, 2, k, 14, 4, 1, WD.b); [[2, '#4f7db8'], [7, '#e8503a'], [11, '#4fae6d']].forEach(([i, c], e) => { v.cyl(i + 1, 4, 14, 1.6, 4, c, 1); v.box(i, 3, 21, 3, 2, 3 + e % 2, CLOTHS[(e + n) % 6]); }); } },
  matsu1(v) { for (const [i, j] of [[3, 3], [11, 3], [3, 11], [11, 11]]) v.box(i, j, 0, 2, 2, 7, WD.d); v.box(2, 2, 7, 12, 12, 1, WD.b); v.box(3, 4, 8, 10, 8, 3, '#4f7db8'); v.box(4, 5, 11, 8, 6, 1, '#66ab4d'); v.cyl(8, 8, 11, 1.3, 8, '#7a4a30'); v.ball(5, 8, 18, 4, M.leaf('#2f7d57', '#4fa868'), 2.6); v.ball(11, 7, 21, 4, M.leaf('#2f7d57', '#4fa868'), 2.6); v.ball(8, 8, 25, 3.6, M.leaf('#3f9a65', '#6cc07c'), 2.4); },
  endai(v) { for (const i of [2, 12]) v.box(i, 4, 0, 2, 8, 4, WD.d); v.box(0, 3, 4, 16, 10, 1, WD.b); v.box(0, 3, 5, 16, 10, 1, (i, j) => j > 3 && j < 12 ? '#d8412f' : '#f0683c'); },
};
// ゆか。(i, j) は設備の中の粒の位置、e は、はしからの遠さ
const SHIFLOOR = {
  uke: (i, j, e) => e < 1 ? '#8a2f2f' : e < 2 ? '#f0c04a' : (i + j) % 8 === 0 && (i - j + 800) % 8 === 0 ? '#e0634a' : '#c8433a',
  kutsu: (i, j, e) => (i + (j >> 3) % 2 * 8) % 16 === 0 || j % 8 === 0 ? '#9a9ba6' : hash(i >> 4, j >> 3, 9) > .5 ? '#bcbdc4' : '#b2b3bc',
  rokka: (i, j, e, who) => e < 2 ? ['#a8804a', '#3f6fc0', '#d8506f'][who || 0] : (i >> 1) % 3 === (j >> 1) % 3 ? '#d9b87a' : '#eccf96',
  kami: (i, j, e, who) => e < 2 ? ['#a86a40', '#3f6fc0', '#d8506f'][who || 0] : j % 8 === 0 ? '#c98f58' : hash(i >> 3, j, 4) > .85 ? '#e0ac70' : '#ebbd84',
};
// 設備の種類。side 横の列の部品、mid まん中の列の部品(順に使う)、sumi かどの物、f 向く方(0 正面、2 おく)、z 体の高さ、j 立つ所
// furo は、おふろ場の中にも置ける。pass は、来た時や帰る時によるだけの所。tana は着がえだなと同じはたらき
const SHI = {
  uke: { name: 'フロント', def: [5, 4], pass: 1, mood: 'note', say: ['おせわになります', 'こんにちは！', 'とまりに来たよ'], wait: 4 },
  kutsu: { name: 'くつ箱', def: [4, 2], pass: 1, oku: 'kutsu', side: 'kutsu', mid: ['kutsu'], sumi: 'kasa1', mood: 'note', say: ['くつをぬごう', 'どこに入れよう'], wait: 2.6 },
  rokka: { name: 'ロッカー', def: [4, 4], tana: 1, furo: 1, oku: 'rokka', side: 'rokka', mid: ['isu', 'rokka'], sumi: 'hakari', mood: 'shine', say: ['着がえよう', '何番にしようかな'], wait: 3.6 },
  kami: { name: 'ドライヤー', def: [4, 3], yu: 1, furo: 1, oku: 'kagami', side: 'kagami', mid: ['kagami'], sumi: 'sempu', mood: 'shine', say: ['ぶおーん', 'さらさら〜'], wait: 9 },
};
// 部品ごとの、使う人のいる所 [i, j, 高さ, 向き, しぐさ]
const USE = { kutsu: [8, 13, 0, 2, 'walk'], rokka: [8, 13, 0, 2, 'walk'], kagami: [8, 13, 6, 2, 'dry'], isu: [8, 8, 7, 0, 'sit'], endai: [8, 9, 6, 0, 'sit'] };
const plans = new Map(), dim0 = o => o.r % 2 ? [o.d, o.w] : [o.w, o.d];     // dim0: 回す前の、はばとおくゆき
function shiPlan(o) {
  const [w, d] = dim0(o), key = [o.k, w, d, o.r].join(); let P = plans.get(key); if (P) return P;
  const S0 = SHI[o.k], near = o.r > 1, mir = o.r === 1 || o.r === 2, X = x => mir ? w - 1 - x : x, sr = mir ? 3 : 1, pc = [], hito = [], seats = []; let n = 0;
  const put = (name, x, y, r = 0, low = false, ex) => { pc.push({ name, x: X(x), y, r, low, ex, n: n++ }); const u = USE[name]; if (!u) return; const [i, j, z, f, pose] = u, c = r === 0 ? [i, j] : r === 1 ? [j, 15 - i] : r === 2 ? [15 - i, 15 - j] : [15 - j, i], g = [[0, 1], [1, 0], [0, -1], [-1, 0]][r]; seats.push({ i: X(x) * Q + c[0], j: y * Q + c[1], z, f: (f + r) % 4, pose, x: X(x) + g[0], y: y + g[1] }); };
  if (o.k === 'uke') {                                // 台は横いっぱい。広いと、かべのたな、待つ所、はち植えがふえる
    const c = d > 2 ? 1 : 0; for (let x = 0; x < w; x++) { if (c) put('ura', x, 0, 0, near, x === w >> 1); const man = w < 4 ? x === w >> 1 : x % 3 === 1; put('dai', x, c, 0, man); if (man) hito.push({ i: X(x) * Q + 8, j: c * Q + 2, f: 0 }); if (w < 4 || x % 3 !== 2) seats.push({ i: X(x) * Q + 8, j: c * Q + 23, z: 0, f: 2, pose: 'walk', x: X(x), y: c + 1 }); }
    if (w > 3 && d > 4) { put('matsu1', 0, c + 2, sr); for (let y = c + 3; y < d - 1; y++) put('endai', 0, y, sr); for (let y = c + 4; y < d - 1; y += 3) for (let x = 2; x < w - 1; x++) put('endai', x, y); }
  } else {
    const side = w > 3 && d > 3; for (let x = side ? 1 : 0; x < w; x++) put(S0.oku, x, 0, 0, near); if (side) { put(S0.sumi, 0, 0, sr); for (let y = 1; y < d - 1; y++) put(S0.side, 0, y, sr); }
    for (let y = 3, q = 0; y < d - 1; y += 3, q++) for (let x = side ? 2 : 0; x < Math.max(1, w - 1); x++) put(S0.mid[q % S0.mid.length], x, y, 0, true);
  }
  const blk = new Set(pc.map(p => p.x + ',' + p.y)); P = { pc, hito, seats: seats.filter(s => s.x >= 0 && s.y >= 0 && s.x < w && s.y < d && !blk.has(s.x + ',' + s.y)), blk: pc.map(p => [p.x, p.y]) };
  if (plans.size > 200) plans.clear(); plans.set(key, P); return P;
}
// 回した後のマスと粒
const shiAt = (o, x, y, n = 1) => { const [w, d] = dim0(o), W = w * n - 1, D = d * n - 1; return o.r === 0 ? [x, y] : o.r === 1 ? [y, W - x] : o.r === 2 ? [W - x, D - y] : [D - y, x]; };
const shiBlk = o => shiPlan(o).blk.map(([x, y]) => { const q = shiAt(o, x, y); return [o.x + q[0], o.y + q[1]]; });
const shiSeats = o => shiPlan(o).seats.map(s => { const [i, j] = shiAt(o, s.i, s.j, Q), c = shiAt(o, s.x, s.y); return { i, j, z: s.z, f: (s.f + o.r) % 4, pose: s.pose, cell: [o.x + c[0], o.y + c[1]] }; });
const shiHito = o => shiPlan(o).hito.map(s => { const [i, j] = shiAt(o, s.i, s.j, Q); return { i, j, f: (s.f + o.r) % 4 }; });
function shiVox(o) {
  const [w, d] = dim0(o), v = new Vox(w, d, o.r, 40), W = w * Q, D = d * Q, P = shiPlan(o); v.box(0, 0, 0, W, D, 1, (i, j) => SHIFLOOR[o.k](i, j, Math.min(i, j, W - 1 - i, D - 1 - j), o.whose));
  for (const p of P.pc) PARTS[p.name](part1(v, p.x, p.y, p.r), p.n, p.low, p.ex); return v;
}
