// ---- 花 ----
// 花は、ゆかと同じ「1マス1文字」で S.floor にほぞんする(HANA の文字)。上にのった物をどかすと、また見える。
// 絵は、立てた板のような点のならび。地面からの高さの分だけ手前にあるとして重ねるので、人がうしろにかくれる。
// c 花の色、C こい色、l うすい色、g 葉、G こい葉、y まん中の黄色、b 茶色
const HANA = [
  { id: 'tulip', name: 'チューリップ', iro: [['A', '赤', '#f0503c', '#c22f3a', '#ff8a6a'], ['B', '黄色', '#ffd23f', '#e59a24', '#fff08a'], ['C', 'ピンク', '#ff8fb4', '#e0588c', '#ffc4d8'], ['D', '白', '#fffaf0', '#d8cfe0', '#ffffff']] },
  { id: 'nano', name: '菜の花', iro: [['E', '黄色', '#ffe23f', '#eab21c', '#fff7a0']] },
  { id: 'aji', name: 'あじさい', iro: [['F', '青', '#6fa4f0', '#4a72cc', '#b4d4ff'], ['G', 'むらさき', '#a884e8', '#7a56c0', '#d8c0ff'], ['H', 'ピンク', '#f49ac8', '#cc649c', '#ffd2e8']] },
  { id: 'hima', name: 'ひまわり', iro: [['I', '黄色', '#ffc928', '#e8921c', '#ffe76a']] },
  { id: 'cos', name: 'コスモス', iro: [['J', 'ピンク', '#ff9cc8', '#e066a0', '#ffd0e6'], ['K', '白', '#fff6fb', '#d6c4e0', '#ffffff'], ['L', '赤', '#d8386c', '#a02454', '#f27a9c']] },
];
// 庭ぜんたいでの位置で、葉のしげった地面をかく。花がすくなく見えないように、しばふより少しこい緑
for (const h of HANA) for (const q of h.iro) FLOORS[q[0]] = { name: h.name, yu: 0, hana: h, iro: q, f: (i, j) => { const n = hash(i >> 1, j, 31); return n > .86 ? '#8ccf5c' : n < .16 ? '#478f41' : n < .22 ? '#8a6a44' : hash(i >> 2, j >> 1, 32) > .5 ? '#6ab64e' : '#5fa948'; } };
const hanaOf = c => FLOORS[c]?.hana, kusa = c => c === 'g' || !!hanaOf(c);        // kusa は、道ではない所
const HART = {
  tulip: ['l.c.C', 'lccCC', 'lcccC', 'lcccC', '.cCC.', '..g..', 'G.g.g', 'Gg.gg', '.Gggg', '..Gg.', '..G..'],
  nano: ['..y.c..', '.cycyc.', 'ycCyccy', '.cyccCc', '..cgc..', '.y.g.c.', '..Ggg..', 'g..g..g', '.gGg.g.', '..Gggg.', '...G...'],
  hima: ['...c.c...', '.ccyccyc.', '.cybbbyc.', 'cybBbBbyc', '.cbbBbbc.', 'cybBbBbyc', '.cybbbyC.', '.CcyCcyC.', '...C.C...', '....g....', '....g..g.', '.g..g.gg.', '.gg.Ggg..', '..gGG....', '....G....', '....G....', '....G....'],
  cos: ['.cc.lc.', 'cclcccc', '.Ccycl.', 'cccCccc', '.Cc.cC.', '...g...', '.g.g...', '..gg.g.', '...gg..', '.g.g...', '..gG...', '...G...'],
};
// あじさいは、まるい花のかたまりが5つ。葉は下に広がる
const AJI = Array.from({ length: 15 }, (_, y) => Array.from({ length: 17 }, (_, x) => { const v = 14 - y, d = (a, b, r) => Math.hypot(x - a, (v - b) * 1.08) < r; for (const [a, b, r] of [[8.4, 5.4, 3.7], [3.4, 6.6, 3.5], [13.2, 6.8, 3.5], [5.6, 10.4, 3.4], [11.2, 10.6, 3.4]]) if (d(a, b, r)) { const e = hash(x >> 1, v >> 1, 33); return !d(a - .7, b + 1, r) ? 'C' : e > .62 ? 'l' : e < .2 ? 'C' : 'c'; } return v < 8 && ((x - 8) / 8.6) ** 2 + ((v - 3.4) / 4) ** 2 < 1 ? (hash(x, v, 34) > .45 ? 'g' : 'G') : '.'; }).join(''));
HART.aji = AJI;
const MEBAE = ['g.g', 'ggg', '.G.'];                // 出たばかりの芽
// 1マスの中の、花の立つ所 [i, j](0〜16)。後ろの列から前へ
const HSPOT = { tulip: [[4, 3], [13, 4], [10, 7], [3, 11], [9, 13]], nano: [[4, 2], [13, 3], [9, 6], [3, 9], [13, 11], [6, 13]], aji: [[8, 8]], hima: [[4, 4], [12, 6], [7, 12]], cos: [[4, 3], [13, 4], [10, 8], [3, 11], [9, 13]] };
const HGREEN = { g: '#5fb04a', G: '#3a7f3c', y: '#ffe14d', b: '#8a5230', B: '#5f3626' };
// 点のならび [横, 高さ, 色, いちばん上か, 色の名前]。dan 0 芽、1 葉だけ、2 咲いた花
const hanaPix = new Map(), pixOf = (c, dan) => {
  const key = c + dan; let l = hanaPix.get(key); if (l) return l; const { hana, iro } = FLOORS[c], a = dan ? HART[hana.id] : MEBAE, w = a[0].length >> 1, pal = { ...HGREEN, c: iro[2], C: iro[3], l: iro[4] }; l = [];
  if (hana.id === 'nano' || hana.id === 'hima') pal.y = iro[4];
  a.forEach((r, y) => { const v = a.length - 1 - y; for (let x = 0; x < r.length; x++) { const q = r[x]; if (q === '.' || dan === 1 && !'gG'.includes(q)) continue; l.push([x - w, v, C32(pal[q]), (a[y - 1]?.[x] || '.') === '.', pal[q]]); } }); hanaPix.set(key, l); return l;
};
// 1マス分の花を、点ごとに put へわたす。(p, q) は向き0の時のマスで、花のならびと小さなちがいを決める
function hanaMasu(c, x, y, muki, W, D, dan, put) {
  const [p, q] = turnXY(x, y, (4 - muki) % 4, W - 1, D - 1), l = HSPOT[hanaOf(c).id].map(([a, b], n) => [...turnXY(a + (hash(p, q, n) * 3 | 0) - 1, b + (hash(q, p, n) * 3 | 0) - 1, muki, 16, 16), n]).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  for (const [a, b, n] of l) { const i = x * 16 + a, j = y * 16 + b, flip = hash(p, q, n + 9) > .5, cut = dan && hanaOf(c).id !== 'aji' ? hash(p, q, n + 20) * 3 | 0 : 0; for (const [u, v, col, top] of pixOf(c, dan)) if (v >= cut) put(i - j + (flip ? -u : u), (i + j) / 2 - v + cut, i + j + v - cut, col, top); }
}
// ちょうちょ。2まいの羽を開いたり、とじたり
const CHOU = [['ll...ll', 'lllklll', '.llkll.', '.l.k.l.', 'll...ll'], ['..l.l..', '..lkl..', '..lkl..', '...k...', '..l.l..']], CHOUIRO = ['#ffffff', '#ffe25a', '#8fd0ff', '#ffb05a'];
