// 遊びの部分
const $ = id => document.getElementById(id), LS = 'onsen-yado.v2';
let GW = 16, GD = 16;                              // 庭の大きさ(マス)
const GMIN = 8, GMAX = 36, RMAX = 24;   // 庭とおふろ場の、いちばん大きい広さ
const cv = $('cv'), ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, clock = 0; const view = { k: 2, x: 0, y: 0 };

// ---- 宿のデータ ----
let S = { name: 'ぽかぽかの宿', toki: 'auto', wx: 'sun', floor: 'g'.repeat(GW * GD), objs: [] }, nextId = 1, past = [], future = [];
let tool = null, sel = null, draft = null, coach = 0, garden = false, gdraft = null, watch = false, grid = true;
let told = false; const last = {}, inside = (x, y) => x >= 0 && y >= 0 && x < GW && y < GD, isRoom = o => o.t === 'room', isHouse = o => o.t === 'house', isShi = o => o.t === 'shi', bathy = o => o.t === 'bath' || !!ITEMS[o.t]?.bath, hitaru = o => bathy(o) || !!ITEMS[o.t]?.hiya, mushi = o => isShi(o) && !!SHI[o.k].furo && !SHI[o.k].tana && !!SHI[o.k].fuku || !!ITEMS[o.t]?.hiya;   // hitaru は、水ぶろもふくめて、体がつかる所。mushi は、おふろ場の中で、湯ぶねのあとに回る所
const rectOf = o => { const [w, d] = dimOf(o); return [o.x, o.y, o.x + w, o.y + d]; };
const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], within = (a, b) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];
function fits(o, list) {                            // ほかの物と重ならず、部屋のかべもまたがないか
  const a = rectOf(o); if (a[0] < 0 || a[1] < 0 || a[2] > GW || a[3] > GD) return false;
  for (const p of list) { if (p === o || p.id === o.id) continue; const b = rectOf(p); if (!overlap(a, b)) continue; if (isRoom(o) === isRoom(p)) return false; if (isHouse(o) || isHouse(p) || !(isRoom(o) ? within(b, a) : within(a, b))) return false; }
  return true;
}
const contents = r => S.objs.filter(o => !isRoom(o) && within(rectOf(o), rectOf(r)));
const isKabe = o => o.t === 'kabe', isTo = o => isKabe(o) && o.c === TO;
// はばの広い戸は、1マスずつの戸に同じ番号 h をつけて、ならべた物。えらぶ、動かす、のれんをかえる、消すは、1つの戸としてまとめてする
function tobira(o) {
  if (!isTo(o) || !o.h) return [o]; const at = (x, y) => S.objs.find(q => isTo(q) && q.h === o.h && q.x === x && q.y === y);
  for (const [dx, dy] of [[1, 0], [0, 1]]) { const l = [o]; for (const s of [-1, 1]) for (let n = 1, q; (q = at(o.x + dx * s * n, o.y + dy * s * n)); n++) if (s < 0) l.unshift(q); else l.push(q); if (l.length > 1) return l; } return [o];
}
// 番号をつけ直す。とちゅうがかべになって、はなれた戸は、べつの戸になる
function kata() { const l = [], seen = new Set(); for (const o of S.objs) if (isTo(o) && o.h && !seen.has(o)) { const t = tobira(o); t.forEach(q => seen.add(q)); l.push(t); } let n = 0; for (const t of l) { const h = t.length > 1 && t.length < 4 ? ++n : 0; for (const q of t) if (h) q.h = h; else delete q.h; } }
// おふろ場といっしょに動く物。選んだ時に中にあった物だけで、出したり動かしたりして、たまたま上にかさなった物は入れない。
// 外からつづいている同じかべは、中を通っていても、おふろ場の物ではない
let mine = null;
function belongs(r) {
  const inn = contents(r), walls = new Map(S.objs.filter(isKabe).map(o => [o.x + ',' + o.y, o])), own = new Set(inn), seen = new Set();
  for (const o of inn) if (isKabe(o) && !seen.has(o)) { const l = [o], line = []; seen.add(o); let out = false; while (l.length) { const q = l.pop(); line.push(q); if (!own.has(q)) { out = true; continue; } for (const [dx, dy] of DIR) { const e = walls.get(q.x + dx + ',' + (q.y + dy)); if (e && !seen.has(e) && Math.min(e.c, HEYA) === Math.min(q.c, HEYA)) { seen.add(e); l.push(e); } } } if (out) for (const q of line) own.delete(q); }
  return own;
}
const carried = r => { if (!r.id) return []; if (mine?.o !== r) mine = { o: r, set: belongs(r) }; return S.objs.filter(o => mine.set.has(o) && within(rectOf(o), rectOf(r))); };
// 今より新しく、よそのかべの上にかぶさるか
const covers = (q, now, own) => S.objs.some(o => isKabe(o) && !own.includes(o) && within(rectOf(o), rectOf(q)) && !within(rectOf(o), rectOf(now)));
const packObj = o => isShi(o) ? { t: o.t, k: o.k, x: o.x, y: o.y, w: o.w, d: o.d, r: o.r } : isHouse(o) ? { t: o.t, x: o.x, y: o.y, w: o.w, d: o.d, r: o.r, c: o.c, st: o.st, fl: o.fl, roof: o.roof } : o.t === 'bath' ? { t: o.t, x: o.x, y: o.y, w: o.w, d: o.d, r: o.r, c: o.c, rim: o.rim, round: o.round, ...(o.ya ? { ya: 1 } : {}) } : o.t === 'room' ? { t: o.t, x: o.x, y: o.y, w: o.w, d: o.d, r: o.r, c: o.c, wall: o.wall, f: o.f, ...(o.who ? { who: o.who } : {}), ...(o.d2 ? { d2: o.d2 } : {}), ...(o.p1 >= 0 ? { p1: o.p1 } : {}), ...(o.d2 && o.p2 >= 0 ? { p2: o.p2 } : {}) } : { t: o.t, x: o.x, y: o.y, r: o.r, c: o.c, ...(ITEMS[o.t]?.yane && o.ya ? { ya: o.ya } : {}), ...(isTo(o) && o.who !== 4 ? { who: o.who || 0 } : {}), ...(isTo(o) && o.h ? { h: o.h } : {}) };
// 物を、90度ずつ n 回まわす。w と d は、まわす前の庭の広さ。湯ぶねの r は数える向きが逆で、部屋の戸の所(p1、p2)は、横のかべだけ数え方が逆になる
function turned(o, n, w, d) {
  for (let q = 0; q < n; q++) {
    const [a, b] = dimOf(o), e = { ...o, x: o.y, y: w - o.x - a }; if (sized(o)) { e.w = b; e.d = a; } if (o.kz) e.kz = [o.kz[1], o.kz[0]];
    if (isRoom(o)) for (const [k, f] of [['p1', o.r], ['p2', (o.r + (o.d2 || 0)) % 4]]) if (o[k] !== undefined && f % 2 === 0) e[k] = a - 2 - o[k];
    if (!isKabe(o)) e.r = (o.r + (o.t === 'bath' ? 3 : 1)) % 4; o = e; [w, d] = [d, w];
  }
  return o;
}
const turnFloor = (f, n, w, d) => { for (let q = 0; q < n; q++) { const g = new Array(w * d); for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) g[(w - 1 - x) * d + y] = f[y * w + x]; f = g.join(''); [w, d] = [d, w]; } return f; };
// 向き0にもどした値。セーブと「もどす」には、これだけを書く
const size0 = () => muki & 1 ? [GD, GW] : [GW, GD], packOf = o => { if (!muki) return packObj(o); const q = turned(o, 4 - muki, GW, GD); for (const k of ['p1', 'p2']) if (q[k] < 0) q[k] = 0; return packObj(q); }, floor0 = () => muki ? turnFloor(S.floor, 4 - muki, GW, GD) : S.floor;
function clean(a, GW = size0()[0], GD = size0()[1]) {     // 読みこんだ値をたしかめる
  const n = (v, lo, hi, d) => Number.isInteger(v) && v >= lo && v <= hi ? v : d; if (!a || typeof a !== 'object') return null; const o = { id: nextId++, t: a.t, x: n(a.x, 0, GW, 99), y: n(a.y, 0, GD, 99), r: n(a.r, 0, 3, 0) };
  if (a.t === 'bath') return Object.assign(o, { w: n(a.w, 2, 12, 3), d: n(a.d, 2, 12, 3), c: n(a.c, 0, WATERS.length - 1, 0), rim: Object.hasOwn(RIMS, a.rim) ? a.rim : 'hinoki', round: a.round ? 1 : 0 }, a.ya ? { ya: 1 } : {});
  if (a.t === 'room') return Object.assign(o, { w: n(a.w, 4, RMAX, 6), d: n(a.d, 4, RMAX, 6), c: n(a.c, 0, 3, 0), wall: n(a.wall, 0, 3, 0), f: Object.hasOwn(FLOORS, a.f) ? a.f : 't' }, n(a.who, 1, 2, 0) ? { who: a.who } : {}, n(a.d2, 1, 3, 0) ? { d2: a.d2 } : {}, ...['p1', 'p2'].map(k => n(a[k], 0, GMAX - 2, -1) < 0 ? {} : { [k]: a[k] }));
  if (a.t === 'shi') return Object.hasOwn(SHI, a.k) ? Object.assign(o, { k: a.k, w: n(a.w, SHIMIN, SHIMAX, 3), d: n(a.d, SHIMIN, SHIMAX, 3) }) : null;
  if (a.t === 'house') return Object.assign(o, { w: n(a.w, 2, 8, 4), d: n(a.d, 2, 8, 3), c: n(a.c, 0, 4, 0), st: Object.hasOwn(HOUSES, a.st) ? a.st : 'kyaku', fl: n(a.fl, 1, 2, 1), roof: n(a.roof, 0, 5, 0) });
  return typeof a.t === 'string' && Object.hasOwn(ITEMS, a.t) ? Object.assign(o, { c: n(a.c, 0, ITEMS[a.t].cols - 1, 0) }, ITEMS[a.t].yane && n(a.ya, 1, 3, 0) ? { ya: a.ya } : {}, isTo(a) ? { who: n(a.who, 0, 3, 4), ...(n(a.h, 1, GMAX * GMAX, 0) ? { h: a.h } : {}) } : {}) : null;
}
// 天気: S.wx は選んだ天気(auto はおまかせ)、wxNow は今の空。雪と水たまりは少しずつふえて、少しずつ消える
const WXS = [['sun', '晴れ', 'sun'], ['cloud', 'くもり', 'cloud'], ['rain', '小雨', 'rain'], ['thunder', 'かみなり', 'bolt'], ['snow', '雪', 'flake'], ['blizz', 'ふぶき', 'blizz'], ['auto', 'おまかせ', 'dice']];
let wxNow = 'sun', autoWx = 'sun', autoT = 0, snowT = 0, snowL = 0, wetT = 0, wetL = 0, boltT = 9, bolt = null;
const snowy = () => wxNow === 'snow' || wxNow === 'blizz', rainy = () => wxNow === 'rain' || wxNow === 'thunder', storm = () => wxNow === 'thunder' || wxNow === 'blizz';
const NEXT = { sun: ['cloud', 'cloud', 'rain'], cloud: ['sun', 'sun', 'rain', 'snow'], rain: ['cloud', 'sun', 'thunder'], thunder: ['rain', 'cloud'], snow: ['cloud', 'sun', 'blizz'], blizz: ['snow'] };
function setWx(now) {
  const w = daimei ? 'sun' : S.wx === 'auto' ? autoWx : S.wx; if (w !== wxNow) { wxNow = w; dirty = true; boltT = 5; bolt = null; if (storm()) for (const g of guests) { if (g.at) { if (!dry(g.at)) g.wait = Math.min(g.wait, g.t + Math.random() * 2.5); } else if (!g.bye && g.goal && !dry(g.goal) && inside(Math.floor(g.x), Math.floor(g.y))) { g.goal = null; g.path.length = Math.min(1, g.path.length); } if (Math.random() < .5) mood(g, w === 'thunder' ? 'bolt' : 'flake'); } }
  if (now) { snowT = snowy() ? 1 : 0; wetT = rainy() ? 1 : 0; } const a = Math.round(snowT * 3), b = Math.round(wetT); if (a !== snowL || b !== wetL) { snowL = a; wetL = b; dirty = true; }
}
function stepWx(dt) {
  if (S.wx === 'auto' && !daimei && (autoT -= dt) < 0) { autoWx = pick(NEXT[autoWx]); autoT = (autoWx === 'sun' ? 90 : storm() ? 30 : 45) + Math.random() * 35; setWx(); refresh(); }
  snowT = Math.max(0, Math.min(1, snowT + (snowy() ? dt / 5 : -dt / 3))); wetT = Math.max(0, Math.min(1, wetT + (rainy() ? dt / 3 : -dt / 5))); setWx();
  if (wxNow === 'thunder' && (boltT -= dt) < 0) { boltT = 13 + Math.random() * 12; bolt = { t: clock, x: .12 + Math.random() * .76, s: Math.random() * 99 | 0 }; beep('don'); }   // 遠くの空に、たまに細く光るだけ。画面はぴかっとさせない
}
// 時間: S.toki はえらんだ時間(auto はおまかせ)。おまかせでは、ゲームの中の1日が DAY 秒でひとまわりする。本物の時計とは関係なく、保存もしない
const TOKI = [['asa', '朝', 'asa'], ['hiru', '昼', 'day'], ['yuu', '夕方', 'yuu'], ['yoru', '夜', 'nite'], ['auto', 'おまかせ', 'dice']], DAY = 330, SOLO = { asa: [0, 0, 1], hiru: [0, 0, 0], yuu: [0, 1, 0], yoru: [1, 0, 0] }, BEGIN = { asa: 8, hiru: 90, yuu: 218, yoru: 268 };
let hour = BEGIN.hiru, lightN = [0, 0, 0], nightT = 0, eveT = 0, asaT = 0, lightKey = 0;   // 夜、夕やけ、朝やけの強さ
const tokiOf = d => TOKI.some(q => q[0] === d.toki) ? d.toki : 'auto', soft = (a, b) => { const x = Math.max(0, Math.min(1, (hour - a) / (b - a))); return x * x * (3 - 2 * x); };
const sunNow = () => daimei ? SOLO.hiru : S.toki !== 'auto' ? SOLO[S.toki] : [soft(240, 265) - soft(303, 328), soft(190, 215) - soft(235, 262), 1 - soft(30, 50) + soft(305, 330)];
const tokiNow = () => S.toki !== 'auto' ? S.toki : hour < 42 || hour >= 317 ? 'asa' : hour < 202 ? 'hiru' : hour < 253 ? 'yuu' : 'yoru';
function stepSun(dt) {                              // 指で動かしている間は、時間を止める
  if (S.toki === 'auto' && !ptr.size && !daimei) { const was = tokiNow(); hour = (hour + dt) % DAY; if (tokiNow() !== was) tokiMark(); }
  const to = sunNow(); for (let i = 0; i < 3; i++) lightN[i] += Math.max(-dt * 1.8, Math.min(dt * 1.8, to[i] - lightN[i])); setSun();
}
function setSun() { const w = { sun: 1, cloud: .5, snow: .4 }[wxNow] || .25, q = v => Math.round(v * 40) / 40; nightT = q(lightN[0]); eveT = q(lightN[1] * w); asaT = q(lightN[2] * w); lightKey = nightT * 1e4 + eveT * 100 + asaT; }
function loadInn(d) {
  d = d || {}; let l = d.objs; if (typeof l === 'string') try { l = JSON.parse(l); } catch { l = []; }
  muki = 0; const gs = v => Number.isInteger(v) && v >= GMIN && v <= GMAX ? v : 16; setDims(gs(d.gw), gs(d.gd));
  S = { name: typeof d.name === 'string' && d.name ? d.name.slice(0, 14) : 'ぽかぽかの宿', toki: tokiOf(d), wx: WXS.some(q => q[0] === d.wx) ? d.wx : 'sun', floor: typeof d.floor === 'string' && d.floor.length === GW * GD ? [...d.floor].map(c => Object.hasOwn(FLOORS, c) ? c : 'g').join('') : 'g'.repeat(GW * GD), objs: [] };
  const all = (Array.isArray(l) ? l : []).map(a => clean(a)).filter(Boolean); for (const o of [...all.filter(isRoom), ...all.filter(o => !isRoom(o))]) if (fits(o, S.objs)) S.objs.push(o); kata();
  past = []; future = []; tool = sel = draft = null; guests = []; bu = newBu(); ij = newIj(); enkai = null; enMatsu = 0; mebae = new Map(); chou = []; chouT = 8; nav = null; dirty = true; if (S.wx === 'auto') { autoWx = 'sun'; autoT = 75; } lightN = [...sunNow()]; setWx(true); setSun(); oshiiT = 0; hintT = -99; oshiiK = packKey(oshii()); refresh();
}
const snap = () => JSON.stringify([floor0(), S.objs.map(packOf), ...size0()]);
function restore(j) { const [f, l, w, h] = JSON.parse(j), old = S.objs, was = new Map(old.map(o => [JSON.stringify(packOf(o)), o])), [w0, h0] = size0(), resized = w !== w0 || h !== h0; if (resized) enkai = null, setDims(...(muki & 1 ? [h, w] : [w, h])); S.floor = turnFloor(f, muki, w, h); S.objs = l.map(a => { const o = was.get(JSON.stringify(a)); if (o && !resized) return o; const q = turned(clean(a, w, h), muki, w, h); return o ? Object.assign(o, { x: q.x, y: q.y }) : q; }); sel = draft = null; after(); if (resized) fit(); }
function after() { kata(); dirty = true; nav = null; oshiiSoon(); evict(); refresh(); touch(); }
function change(fn) { const b = snap(); fn(); if (snap() === b) return false; past.push(b); if (past.length > 80) past.shift(); future = []; after(); return true; }
const undo = () => { if (kari()) return yame(); if (past.length) { future.push(snap()); restore(past.pop()); beep('tick'); } }, redo = () => { if (kari()) return yame(); if (future.length) { past.push(snap()); restore(future.pop()); beep('tick'); } };
// はじめて開いた時と「見本から」の宿: 男湯と女湯があり、外の湯をかべで分けてある
function sample() {
  const w = 21, d = 14, f = Array(w * d).fill('g'), fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f[y * w + x] = c; }, k = (x0, y0, x1, y1, c) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push({ t: 'kabe', x, y, r: 0, c }); return l; }, b = (x, y, w, d, rim, round, c, ya) => ({ t: 'bath', x, y, w, d, r: 0, c, rim, round, ...(ya ? { ya } : {}) }), i = (t, x, y, r = 0, c = 0) => ({ t, x, y, r, c });
  fill(6, 0, 14, 6, 'j'); fill(0, 8, 20, 8, 's'); fill(9, 9, 10, 13, 's'); fill(6, 11, 8, 11, 's');
  return { name: 'ぽかぽかの宿', gw: w, gd: d, wx: 'auto', floor: f.join(''), objs: [
    { t: 'room', x: 0, y: 0, w: 6, d: 7, r: 0, c: 1, wall: 2, f: 't', who: 1, d2: 1, p1: 2, p2: 4 }, b(2, 0, 4, 3, 'hinoki', 0, 0), i('arai', 0, 0, 1), i('dana', 0, 4, 1),
    { t: 'room', x: 15, y: 0, w: 6, d: 7, r: 0, c: 0, wall: 1, f: 't', who: 2, d2: 3, p1: 2, p2: 4 }, b(17, 2, 4, 3, 'tile', 0, 0), i('dana', 18, 0), i('arai', 15, 0, 1),
    b(7, 1, 3, 4, 'rock', 1, 0), b(11, 1, 3, 4, 'rock', 0, 0, 1), ...k(6, 0, 9, 0, 4), ...k(11, 0, 14, 0, 4), ...k(10, 0, 10, 6, 0), ...k(6, 7, 14, 7, 0), i('toro', 8, 6), i('sakura', 11, 6),
    { t: 'house', st: 'main', x: 1, y: 10, w: 5, d: 3, r: 1, fl: 1, roof: 0, c: 0 }, i('mon', 9, 12, 0, 1), i('gyu', 13, 10), i('kasa', 16, 10), i('momiji', 7, 13), i('matsu', 20, 12), i('shiba', 12, 13), i('cho', 8, 9)] };
}
// ---- お客さん: 湯ぶねの広さと、置いた物の数で増える ----
let guests = [], spawnT = 1; const pick = a => a[Math.random() * a.length | 0], rnd = (a, b) => a + Math.random() * (b - a);
const HAPPY = ['いい湯だな〜', 'ごくらくごくらく', 'ぽっかぽか〜', 'きもちいい！'], HELLO = ['こんにちは！', 'いいおふろだね！', 'また来るね！'];
const objAt = (x, y, room) => S.objs.find(o => isRoom(o) === !!room && (r => x >= r[0] && x < r[2] && y >= r[1] && y < r[3])(rectOf(o)));
// 歩ける所の地図。物が変わったときだけ作り直す
let nav = null;
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// 部屋のかべと戸でぐるりとかこまれた所を、1つずつ番号をつけて返す。保存はしないで、そのたびに調べる。
// 外から8方向に広がって、とどかない所のうち、部屋のかべにふれている所が部屋。建物やおふろ場は、かべのかわりになる。
// かべとおふろ場が角だけでふれている所は、joints がつなげてかくので、すき間にしない
const AROUND = [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [x, y])).filter(q => q[0] || q[1]);
function indoors() {
  const n = GW * GD, ins = new Int32Array(n), bar = new Uint8Array(n); if (!S.objs.some(isHeya)) return ins;
  for (const o of S.objs) if (isHeya(o) || isHouse(o) || isRoom(o)) { const [a, b, c, d] = rectOf(o); for (let y = b; y < d; y++) for (let x = a; x < c; x++) bar[y * GW + x] = isHeya(o) ? 2 : bar[y * GW + x] || (isRoom(o) ? 3 : 1); }
  const spread = (l, id) => { let touch = false; const got = []; while (l.length) { const c = l.pop(), cx = c % GW, cy = c / GW | 0; got.push(c); for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const x = cx + dx, y = cy + dy, e = y * GW + x; if (!inside(x, y)) continue; if (bar[e] === 2) touch = true; if (bar[e] || ins[e] || dx && dy && bar[cy * GW + x] + bar[y * GW + cx] === 5) continue; ins[e] = id; l.push(e); } } return [touch, got]; };
  const edge = []; for (let e = 0; e < n; e++) { const x = e % GW, y = e / GW | 0; if (!bar[e] && (!x || !y || x === GW - 1 || y === GD - 1)) { ins[e] = -1; edge.push(e); } } spread(edge, -1);
  let id = 0; const [w0, d0] = size0(); for (let q = 0; q < n; q++) { const [x, y] = turnXY(q % w0, q / w0 | 0, muki, w0 - 1, d0 - 1), e = y * GW + x; if (bar[e] || ins[e]) continue; ins[e] = ++id; const [touch, got] = spread([e], id); if (!touch) for (const c of got) ins[c] = -1; }   // 番号は、向きがかわっても同じになるように、向き0の順につける
  for (const o of S.objs) if (isHouse(o)) { const [a, b, c, d] = rectOf(o); let v = 0; for (let y = b - 1; y <= d && v >= 0; y++) for (let x = a - 1; x <= c; x++) if (inside(x, y)) { const q = ins[y * GW + x]; if (q < 0) { v = -1; break; } v = v || q; } if (v > 0) for (let y = b; y < d; y++) for (let x = a; x < c; x++) ins[y * GW + x] = v; }   // まわりがぜんぶ部屋なら、その建物も部屋の中
  for (let e = 0; e < n; e++) if (ins[e] < 0) ins[e] = 0; return ins;
}
// ---- かべと戸を、いっしょに使う ----
// 部屋を作るかべ(部屋のかべと、おふろ場のかべ)は、となりどうしにくっつけると、かべは1まい、戸は1つになる。部屋のかべがある所は、部屋のかべを使う。
// ほぞんはしないで、物が変わるたびに決める。はなすと、それぞれのかべと戸にもどる
// おふろ場: o.aw は、かかないかべと戸。o.de は、通りぬけられる所 { x, y, s, fr, X, Y } (おふろ場の中のマス、面、表の入口か、戸の先のマス)。o.yw は、男湯か女湯か
// 部屋のかべ: o.ue は、いっしょに使うおふろ場(面ごと)。o.ake は、おふろ場の戸がここにあるしるし。o.mise は、見せるのれん。o.dare は、通れる人(0 はだれでも)。o.nuri は、かべの絵
const SOTO4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], tonari = (r, s, t) => s === 0 ? [r.x + t, r.y + r.d] : s === 1 ? [r.x + r.w, r.y + t] : s === 2 ? [r.x + t, r.y - 1] : [r.x - 1, r.y + t];
function awase() {
  const key = (x, y) => y * GW + x, kb = new Map(), occ = new Set(), rm = new Map(), rooms = S.objs.filter(isRoom), len = (r, s) => s % 2 ? r.d : r.w, along = s => s % 2 ? [0, 1] : [1, 0];
  for (const o of S.objs) { const [a, b, c, d] = rectOf(o); if (isHeya(o)) { kb.set(key(a, b), o); o.ake = 0; o.mise = null; o.dare = o.who === 1 || o.who === 2 ? o.who : 0; o.nuri = ''; o.ue = null; } if (isShi(o)) { for (const q of shiBlk(o)) occ.add(key(...q)); continue; } if (!isRoom(o) && (ITEMS[o.t]?.walk || isTo(o))) continue; for (let y = b; y < d; y++) for (let x = a; x < c; x++) if (isRoom(o)) rm.set(key(x, y), o); else occ.add(key(x, y)); }
  for (const r of rooms) { r.aw = { r: [[], [], [], []], kesu: [], key: '' }; r.de = []; r.yw = r.who || 0; }
  const heya = (x, y) => inside(x, y) && !rm.has(key(x, y)) && kb.get(key(x, y)) || null, futa = new Map();   // futa: 部屋のかべ1まいを、両がわのおふろ場で使う時は、先のおふろ場の戸にする
  if (kb.size) for (const r of rooms) {
    const { aw, de } = r, ds = doorsOf(r), put = (s, t, o) => { const [x, y] = tonari(r, s, t), [dx, dy] = SOTO4[s]; de.push({ x: x - dx, y: y - dy, s, fr: r.d2 && ds[1] !== s ? 1 : 0, X: o ? x + dx : x, Y: o ? y + dy : y }); };
    // 面にそって立つかべだけを使う。面につき当たって終わるかべは、ふくめない
    const C = [0, 1, 2, 3].map(s => Array.from({ length: len(r, s) }, (_, t) => { const [x, y] = tonari(r, s, t), o = heya(x, y), [a, b] = along(s); return o && (heya(x + a, y + b) || heya(x - a, y - b)) ? o : null; })); if (!C.flat().some(Boolean)) { for (const q of ds) for (const n of [0, 1]) put(q, doorAt(r, q) + n); continue; }
    const mei = i => ({ oya: r, who: i ? 4 : r.yw || 3, iro: NOREN[r.c || 0] }), ake = [];
    const own = ds.map((s, i) => {
      const l = C[s], a = doorAt(r, s), q = { s, i, a, on: !!l[a] && !!l[a + 1] }, m = len(r, s) - 1, [ex, ey] = along(s), [dx, dy] = SOTO4[s]; if (q.on && !l.some(o => o && isTo(o))) {   // 部屋の戸があれば、そちらを使う。なければ、おふろ場の戸の所のかべが戸になる。角や物の前の時は、いちばん近い所
        const ok = (t, mono) => { const o = l[t]; if (!o || futa.has(o)) return false; const x = o.x + dx, y = o.y + dy; return !!heya(o.x + ex, o.y + ey) && !!heya(o.x - ex, o.y - ey) && !heya(x, y) && inside(x, y) && !rm.has(key(x, y)) && !(mono && occ.has(key(x, y))); };
        const t = Array.from({ length: m * 2 }, (_, n) => a + (n + 1 >> 1) * (n % 2 === (ura(s) ? 0 : 1) ? 1 : -1)), w = [1, 0].map(mono => t.find(t => t >= 0 && t < m && ok(t, mono) && ok(t + 1, mono))).find(t => t !== undefined); if (w === undefined) q.on = false; else ake.push([q, w]);
      }
      if (!q.on) l[a] = l[a + 1] = null; return q;   // 戸が半分だけかべにかかる所と、戸にできない所は、いっしょにしない
    });
    for (const q of own) if (q.on) aw.kesu.push(q.i); else { put(q.s, q.a); put(q.s, q.a + 1); }
    const aki = []; C.forEach((l, s) => l.forEach((o, t) => { if (!o) return; (o.ue = o.ue || {})[s] = r; if (isTo(o)) { aki.push({ s, o }); put(s, t, 1); } }));
    const sei = new Set(aki.map(q => q.o.dare)); if (!r.who && own.every(q => q.on) && !ake.length && sei.size === 1) r.yw = [...sei][0];
    for (const { s, o } of aki) for (const q of tobira(o)) { if (futa.has(q) && futa.get(q) !== r) { if (r.who) q.dare = q.dare && q.dare !== r.who ? 0 : r.who; continue; } futa.set(q, r); if (r.who) q.dare = r.who; if (!(r.d2 && ds[1] === s) && (r.who || !q.dare)) q.mise = mei(0); }
    C.forEach((l, s) => { for (let t = 0; t < l.length; t++) { const naka = o => o && isTo(o) && !o.h && o.mise?.oya === r; let n = 0; while (naka(l[t + n])) n++; if (n > 1 && n < 4) for (let i = 0; i < n; i++) l[t + i].mise.ban = [i, n, s % 2].join('.'); t += n; } });   // 1マスの戸がならんでいる時は、1まいののれんにする
    for (const [q, t] of ake) for (const n of [0, 1]) { const o = C[q.s][t + n]; futa.set(o, r); o.ake = 1; o.mise = { ...mei(q.i), ban: `${n}.2.${q.s % 2}` }; o.dare = q.i ? 0 : r.yw; put(q.s, t + n, 1); }
    C.forEach((l, s) => { const L = l.length, [a, b] = along(s); for (let t = 0; t < L; t++) { if (!l[t]) continue; let e = t; while (e + 1 < L && l[e + 1]) e++; const p = l[t], q = l[e], f = !!heya(p.x - a, p.y - b) || isTo(p), g = !!heya(q.x + a, q.y + b) || isTo(q); aw.r[s].push([t * Q + (f ? 0 : 5), e * Q + (g ? Q : 11), t === 0 && f, e === L - 1 && g, t > 0 && f, e < L - 1 && g]); t = e; } });
  } else for (const r of rooms) for (const [x, y, dx, dy] of doorCells(r)) { const s = SOTO4.findIndex(q => q[0] === dx && q[1] === dy); r.de.push({ x, y, s, fr: r.d2 && doorsOf(r)[1] !== s ? 1 : 0, X: x + dx, Y: y + dy }); }
  // おふろ場どうし: おくのおふろ場の、手前の低いかべをかかず、となりの高いかべだけにする。戸は、どちらかにあれば、そこで行き来できる
  for (const r of rooms) for (const s of [0, 1]) {
    const L = len(r, s), n = Array.from({ length: L }, (_, t) => { const q = tonari(r, s, t); return inside(...q) && rm.get(key(...q)) || null; });
    for (let t = 0; t < L; t++) if (n[t]) { let e = t; while (n[e + 1] === n[t]) e++; r.aw.r[s].push([t * Q, (e + 1) * Q]); t = e; }
    for (const q of new Set(n.filter(Boolean))) {
      if (r.yw && q.yw && r.yw !== q.yw) continue;   // 男湯と女湯は、行き来できない
      const off = s ? r.y - q.y : r.x - q.x, mine = doorsOf(r).flatMap((e, i) => e === s && !r.aw.kesu.includes(i) ? [doorAt(r, s)] : []), his = doorsOf(q).flatMap((e, i) => e === s + 2 && !q.aw.kesu.includes(i) ? [{ i, a: doorAt(q, s + 2) - off }] : []), both = a => n[a] === q && n[a + 1] === q;
      const add = (o, s, a) => { for (const t of [a, a + 1]) { const [X, Y] = tonari(o, s, t), [dx, dy] = SOTO4[s]; if (!o.de.some(e => e.x === X - dx && e.y === Y - dy && e.s === s)) o.de.push({ x: X - dx, y: Y - dy, s, fr: o.d2 && doorsOf(o)[1] !== s ? 1 : 0, X, Y }); } };
      for (const a of mine) if (both(a)) { add(q, s + 2, a + off); q.aw.r[s + 2].push([(a + off) * Q, (a + off + 2) * Q]); for (const h of his) if (h.a === a) q.aw.kesu.push(h.i); }
      for (const h of his) if (both(h.a)) add(r, s, h.a);
    }
  }
  for (const { aw } of rooms) if (aw.kesu.length || aw.r.some(l => l.length)) aw.key = aw.r.map(l => l.map(q => q.map(Number).join('.')).join('_')).join('/') + '/' + aw.kesu;
}
// 戸をいっしょに使っている間は、男湯・女湯も、どちらで変えても同じにする
function soroe(o) { getNav(); if (isRoom(o)) { for (const q of S.objs) if (isTo(q) && q.who > 0 && q.who < 4 && (q.mise ? q.mise.oya === o : Object.values(q.ue || {}).includes(o))) q.who = o.who || 3; } else if (isTo(o) && o.mise) { const r = o.mise.oya; r.who = o.who % 3; if (r.who) r.c = 2 - r.who; } }
// おふろ場を部屋のかべにくっつけた時、どの戸も部屋につながっていなければ、入口を部屋の方へ向ける。mae は、前から部屋についていたおふろ場(人が決めた向きのままにする)
const heyaDa = (x, y) => inside(x, y) && getNav().ins[y * GW + x] > 0, menseki = r => [0, 1, 2, 3].map(s => S.objs.filter(o => o.ue?.[s] === r && heyaDa(o.x + SOTO4[s][0], o.y + SOTO4[s][1])).length);
const tsuki = () => { getNav(); return S.objs.filter(r => isRoom(r) && menseki(r).some(Boolean)).map(r => r.id); };
function mukau(l, mae) {
  nav = null; getNav(); for (const r of l) {
    if (!isRoom(r) || mae.includes(r.id) || r.de.some(q => heyaDa(q.X, q.Y))) continue; const n = menseki(r), s = n.indexOf(Math.max(...n)), ds = doorsOf(r); if (n[s] < 2) continue;
    const e = ds[1] === s ? ds[0] : ds[1]; delete r.p1; delete r.p2; r.r = s; if (r.d2) r.d2 = (e - s + 4) % 4;
  } nav = null;
}
const mieTo = o => isKabe(o) && mieru(o) === TO;   // 戸に見えて、通れる所
function getNav() {
  if (nav) return nav; awase(); const n = GW * GD, blk = new Uint8Array(n), rm = new Int32Array(n), door = new Uint8Array(n), front = new Uint8Array(n), caps = new Map(), kabe = new Uint8Array(n), to = new Uint8Array(n); for (const o of S.objs) if (mieTo(o) && o.dare) to[o.y * GW + o.x] = o.dare; nav = { ins: indoors(), kabe, to, wake: to.some(q => q), blk, rm, door, front, caps, want: 0, gate: null };
  const ins = nav.ins, has = (o, l) => l.some(([dx, dy]) => inside(o.x + dx, o.y + dy) && ins[(o.y + dy) * GW + o.x + dx] > 0);
  for (const o of S.objs) if (isHeya(o)) { const back = has(o, [[-1, 0], [0, -1], [-1, -1]]); const u = o.ue, ob = u && (u[0] || u[1]), of = u && (u[2] || u[3]); o.in = back || !!u || has(o, [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 1]]); o.hi = o.in && !back && !ob && !mieTo(o) && (!!of || !(!has(o, [[1, 0], [0, 1], [1, 1]]) && [[-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => objAt(o.x + dx, o.y + dy, 1)))); if (o.hi && of) { const s = u[2] ? 2 : 3, r = u[s]; o.nuri = [r.wall, s, s === 2 ? o.x - r.x : o.y - r.y, s === 2 ? r.w : r.d].join('.'); } }   // 部屋がおくがわにあるかべは、低くして中を見せる。角だけで部屋にふれ、うしろがおふろ場のかべも低くする
  // おふろ場とつながったかべの間に、1、2マスだけ高くのこる所は、まわりと同じに低くする
  const masu = new Map(S.objs.filter(isHeya).map(o => [o.y * GW + o.x, o])), mita = new Set(); for (const o of masu.values()) { if (!o.hi || mita.has(o)) continue; const l = [o]; let ue = false; mita.add(o); for (const p of l) { ue ||= !!p.ue; for (const [dx, dy] of DIR) { const q = inside(p.x + dx, p.y + dy) && masu.get((p.y + dy) * GW + p.x + dx); if (!q) continue; ue ||= !!q.ue; if (q.hi && !mita.has(q)) { mita.add(q); l.push(q); } } } if (ue && l.length < 3) for (const p of l) { p.hi = false; p.nuri = ''; } }
  for (const o of S.objs) { const [a, b, c, d] = rectOf(o), room = isRoom(o); if (!room && (ITEMS[o.t]?.walk || mieTo(o))) continue; if (isShi(o)) { for (const [x, y] of shiBlk(o)) blk[y * GW + x] = 1; continue; } for (let y = b; y < d; y++) for (let x = a; x < c; x++) if (room) rm[y * GW + x] = o.id; else { blk[y * GW + x] = 1; if (isKabe(o)) kabe[y * GW + x] = (o.hi ? KABE[o.c].up : KABE[o.c].h) + 5; } if (room) for (const { x, y, s, fr } of o.de) { const m = 1 << [2, 0, 3, 1][s]; door[y * GW + x] |= m; if (fr) front[y * GW + x] |= m; } }   // front は、出口が2つある部屋の表の入口。タオルすがたの人は通らない
  const [w0, d0] = size0(), way = s => { const len = s ? d0 : w0, l = [...Array(len).keys()].map(t => turnXY(...(s ? [w0 - 1, t] : [t, d0 - 1]), muki, w0 - 1, d0 - 1)), at = (a, b, road) => { const f = (s + muki) % 4, u = [l[a], l[b - 1]].map(c => c[f % 2]); return { s: f, a: Math.min(...u), b: Math.max(...u) + 1, road }; }, free = ([x, y]) => !blk[y * GW + x], road = c => free(c) && !kusa(S.floor[c[1] * GW + c[0]]) && !rm[c[1] * GW + c[0]]; let best = [0, 0], run = 0; l.forEach((c, t) => { run = road(c) ? run + 1 : 0; if (run > best[1] - best[0]) best = [t + 1 - run, t + 1]; }); if (best[1]) return at(best[0], Math.min(best[1], best[0] + 3), true); const m = len >> 2, t = [m, m + 1, m - 1, ...l.keys()].find(t => l[t] && free(l[t])); return t === undefined ? null : at(t, t + 1); };   // 門は、向き0の時の手前の2つの辺のどちらか。s は、今の向きでの辺(0 左手前、1 右手前、2 右おく、3 左おく)
  const g0 = way(0), g1 = way(1); nav.gate = g0?.road ? g0 : g1?.road ? g1 : g0 || g1;
  let core = 0, extra = 0, in1 = 0; for (const o of S.objs) { const c = capOf(o); if (!c) continue; caps.set(o, c); if (ITEMS[o.t]?.koya) continue; if (isHouse(o) || o.ya || roomIn(o.x, o.y)) in1 += bathy(o) || isHouse(o) ? c * .5 : c * .25; if (bathy(o) || isHouse(o)) core += c; else extra += c; }
  nav.want = core + extra ? Math.min(36, Math.round(n / 11), Math.max(1, Math.round(core * .5 + extra * .25))) : 0; nav.wantIn = Math.min(nav.want, Math.ceil(in1));
  // お客さんの道順に使う物: 本館、部屋ごとの着がえだな・洗い場・湯ぶね、外の湯ぶね
  nav.mi = []; hanaBan = hanaMie(); for (const [x, y] of hanaBan) for (const [dx, dy] of DIR) { const a = x - dx, b = y - dy, e = b * GW + a; if (inside(a, b) && !blk[e] && !rm[e] && !(ins[e] > 0) && !hanaOf(S.floor[e])) nav.mi.push([a, b, dx, dy]); }   // 花をながめる所と、向き
  nav.hiya = S.objs.filter(o => ITEMS[o.t]?.hiya); nav.mains = S.objs.filter(o => isHouse(o) && o.st === 'main'); nav.rooms = new Map(); nav.out = []; nav.tana = [];
  // 部屋のかべの中の着がえだなやロッカーは、同じ部屋から入れる、いちばん近いおふろ場のものになる。湯ぶねもある部屋なら、その部屋だけで1つのおふろ場
  nav.tie = new Map(); const area = o => rm[o.y * GW + o.x] ? 0 : ins[o.y * GW + o.x], tubs = new Set(S.objs.filter(o => bathy(o) && !ITEMS[o.t]?.sit).map(area)), tanas = new Set(S.objs.filter(isTana).map(area)); for (const q of tubs) if (q > 0 && tanas.has(q)) nav.rooms.set(-q, { id: -q, dana: [], wash: [], tub: [], mushi: [], two: false, who: 0 });
  const tie = o => { const q = area(o), [a, b, c, d] = rectOf(o); let m = 1e9, R = null; if (q > 0) for (const e of S.objs) if (isRoom(e)) for (const { X, Y } of e.de) if (inside(X, Y) && ins[Y * GW + X] === q) { const l = Math.abs(X + .5 - (a + c) / 2) + Math.abs(Y + .5 - (b + d) / 2); if (l < m) { m = l; R = nav.rooms.get(e.id); } } if (R) { R.dana.push(o); nav.tie.set(o, R); R.soto = true; } };
  for (const o of S.objs) if (isRoom(o)) nav.rooms.set(o.id, { id: o.id, dana: [], wash: [], tub: [], mushi: [], two: !!o.d2, who: o.yw || 0 });
  for (const o of S.objs) { if (isRoom(o) || isHouse(o)) continue; const R = nav.rooms.get(rm[o.y * GW + o.x]) || nav.rooms.get(-ins[o.y * GW + o.x]), tub = bathy(o) && !ITEMS[o.t]?.sit; if (isTana(o)) nav.tana.push(o); if (!R) { if (tub) nav.out.push(o); else if (isTana(o)) tie(o); } else if (isTana(o)) { R.dana.push(o); nav.tie.set(o, R); } else if (WASH.has(o.t)) R.wash.push(o); else if (tub) R.tub.push(o); else if (mushi(o)) R.mushi.push(o); }
  for (const o of S.objs) if (isShi(o)) o.whose = nav.tie.get(o)?.who || 0; nav.pass = k => S.objs.filter(o => isShi(o) && o.k === k); nav.staff = S.objs.filter(isShi).flatMap(o => shiHito(o).map((q, i) => ({ kind: STAFF, v: (o.id + i) % KINDS[STAFF].cols.length, x: o.x + q.i / Q, y: o.y + q.j / Q, ox: 0, oy: 0, st: 'walk', path: [], step: 0, k: 0, look: o.id * 7 + i * 3, of: o, za: q.p, ...faceOf(q.f) })));
  for (const o of S.objs) if (ITEMS[o.t]?.hito) { const { w, d, hito: [i, j] } = ITEMS[o.t], [a, b] = o.r === 0 ? [i, j] : o.r === 1 ? [j, w * Q - 1 - i] : o.r === 2 ? [w * Q - 1 - i, d * Q - 1 - j] : [d * Q - 1 - j, i]; nav.staff.push({ kind: STAFF, v: o.id % KINDS[STAFF].cols.length, x: o.x + a / Q, y: o.y + b / Q, ox: 0, oy: 0, st: 'walk', path: [], step: 0, k: 0, look: o.id * 7, of: o, ...faceOf(o.r) }); }
  const bs = [...nav.rooms.values()].filter(R => R.tub.length); nav.only = !nav.out.length && bs.length && bs.every(R => R.who && R.who === bs[0].who) ? bs[0].who : 0;   // 男湯か女湯の、かたほうしかない宿
  if (nav.wake && nav.gate) {                                                          // 男女の戸がある宿: 戸の先が、かたほうの人しか入れない所か調べる
    const { a, s } = nav.gate, [m, w] = [1, 2].map(q => flood(...gateCell(s, a), false, false, q)), who = new Map(); for (let e = 0; e < n; e++) if (ins[e] > 0) who.set(ins[e], (who.get(ins[e]) || 0) | (m.cost[e] >= 0 ? 1 : 0) | (w.cost[e] >= 0 ? 2 : 0));
    for (const R of nav.rooms.values()) if (R.id < 0 && who.get(-R.id) < 3) R.who = who.get(-R.id); for (const o of S.objs) if (isShi(o)) o.whose = o.whose || (who.get(area(o)) || 0) % 3;
    const can = f => S.objs.some(o => bathy(o) && !ITEMS[o.t]?.sit && f.to(nearCells(o, true))), x = can(m), y = can(w); nav.only = x === y ? 0 : x ? 1 : 2;
  }
  return nav;
}
const gateCell = (s, t) => [[t, GD - 1], [GW - 1, t], [t, 0], [0, t]][s];
const open = (x, y) => inside(x, y) && !getNav().blk[y * GW + x];
const FUMI = 9;                                      // 花の上を歩く遠さ。ほかに道があれば、花をよけて通る
function flood(x, y, ura, over, who) {                     // who の人は、もうかたほうの湯の部屋に入らず、もうかたほうの戸を通らない                              // いる場所から行ける所を、近い順に一度で調べる(草の上は少し遠く数える)
  const { blk, rm, door, front, kabe, rooms } = getNav(), no = who ? id => { const w = rooms.get(id)?.who; return !!w && w !== who; } : () => false, { to } = getNav(), cost = new Int16Array(GW * GD).fill(-1), from = new Int16Array(GW * GD).fill(-1), q = [[y * GW + x, -1]], l = Array.from({ length: FUMI + 1 }, () => []); let d = 0, left = 1; cost[0] = -1; l[0] = q;
  for (; left; d++) { const cur = l[d % (FUMI + 1)]; l[d % (FUMI + 1)] = []; left -= cur.length; for (const [c, f] of cur) { if (cost[c] >= 0) continue; cost[c] = d; from[c] = f; const cx = c % GW, cy = c / GW | 0; for (let k = 0; k < 4; k++) { const nx = cx + DIR[k][0], ny = cy + DIR[k][1]; if (!inside(nx, ny)) continue; const n = ny * GW + nx; if (cost[n] >= 0 || blk[n] && !(over && kabe[n])) continue; if (rm[c] !== rm[n] && !((!rm[c] || door[c] >> k & 1) && (!rm[n] || door[n] >> (k ^ 1) & 1)) || ura && rm[c] !== rm[n] && (front[c] >> k & 1 || front[n] >> (k ^ 1) & 1) || rm[c] !== rm[n] && no(rm[n]) || who && to[n] && to[n] !== who) continue; const e = S.floor[n]; l[(d + (e === 'g' ? 2 : hanaOf(e) ? FUMI : 1)) % (FUMI + 1)].push([n, c]); left++; } } }
  return { cost, to(cells) { let b = -1; for (const [x, y] of cells) { if (!inside(x, y)) continue; const n = y * GW + x; if (cost[n] >= 0 && (b < 0 || cost[n] < cost[b])) b = n; } if (b < 0) return null; const p = []; for (let k = b; k >= 0; k = from[k]) p.unshift([k % GW, k / GW | 0]); return p.slice(1); } };
}
const isTana = o => o.t === 'dana' || isShi(o) && !!SHI[o.k].tana, kt = o => isShi(o) ? o.k : o.t, tieOf = o => { const N = getNav(), e = o.y * GW + o.x; return N.tie.get(o) || N.rooms.get(N.rm[e]) || N.rooms.get(-N.ins[e]); };
const faceOf = f => ({ up: f > 1, dir: f % 3 ? (f === 2 ? 1 : f === 1 ? 1 : -1) : f ? -1 : -1 });   // 向き: 0 左手前、1 右手前、2 右おく、3 左おく
function spots(o) {                                 // 人が入れる場所 [粒i, 粒j, 高さ]
  if (isShi(o)) return shiSeats(o).map(q => [q.i, q.j, q.z]);
  if (o.t === 'bath') { const t = RIMS[o.rim].t, l = [], [w, d] = muki & 1 ? [o.d, o.w] : [o.w, o.d]; for (let y = 0; y < d * 2 - 1; y++) for (let x = 0; x < w * 2 - 1; x++) { const i = x * 8 + 8, j = y * 8 + 8; if (edgeDist(i, j, w * Q, d * Q, o.round) > t + 4 && (x + y * 2) % 3 === 0) l.push([...turnXY(i, j, muki, w * Q, d * Q), Math.max(2, RIMS[o.rim].h - 2)]); } return l.length ? l : [[o.w * 8, o.d * 8, 4]]; }
  const it = ITEMS[o.t]; if (!it?.spots) return null; const w = it.w * Q, d = it.d * Q; return it.spots.map(([i, j, k]) => [...(o.r === 0 ? [i, j] : o.r === 1 ? [j, w - 1 - i] : o.r === 2 ? [w - 1 - i, d - 1 - j] : [d - 1 - j, i]), k]);
}
const capOf = o => isRoom(o) ? 0 : isShi(o) ? Math.min(SHI[o.k].cap || 8, shiPlan(o).seats.length) : isHouse(o) ? Math.max(1, Math.min(8, Math.round(o.w * o.d * o.fl / 6))) : o.t === 'bath' ? Math.max(1, Math.min(10, Math.round(o.w * o.d / 5), Math.floor(spots(o).length * .7))) : ITEMS[o.t].spots?.length || ITEMS[o.t].n || 0;
// 気分のしるし。ふきだしは、たまに2つまで
const mood = (g, k) => { g.mood = k; g.moodT = clock + 2.4; }, talking = () => guests.filter(q => q.sayT > clock).length, busyHands = () => garden || !!sel || !!tool || !!draft || ptr.size > 0;
const say = (g, t, force) => { if (busyHands() && !force || talking() >= 2) return false; g.say = t; g.sayT = clock + 2.6; g.moodT = 0; return true; };
const feel = o => bathy(o) && WMOOD[o.c] && Math.random() < .7 ? WMOOD[o.c] : isHouse(o) ? { sauna: 'sweat', kyaku: 'sleep', meshi: 'food', main: 'note', miyage: 'shine' }[o.st] : isShi(o) ? SHI[o.k].mood : o.t === 'neyu' ? 'sleep' : bathy(o) ? pick(['heart', 'note', 'heart']) : o.t === 'kasa' ? 'food' : o.t === 'pon' ? 'tama' : ITEMS[o.t]?.mood || (ITEMS[o.t]?.see || ITEMS[o.t]?.lamp ? 'shine' : 'note'), WMOOD = { [AWA]: 'awa', [MOYA]: 'moya' }, WSAY = { [AWA]: ['しゅわしゅわ！', 'あわがいっぱい！'], [MOYA]: ['ふわふわ〜', 'まっ白〜'], [KURO]: ['まっ黒だ！', 'こい色だね〜'] };
// さわったときだけ話す。自分からは、ふきだしを出さない(小さな絵で気分を見せる)
const wordsOf = g => { if (isTk(g)) return tokOf(g).say; const o = g.at, it = o && ITEMS[o.t]; return !o || g.st !== 'stay' ? HELLO : isHouse(o) ? HOUSES[o.st].say : isShi(o) ? SHI[o.k].say : bathy(o) && !it?.sit ? [...HAPPY, ...(it?.say || []), ...(WSAY[o.c] || [])] : it?.say || HAPPY; };
const doorSteps = o => doorCells(o).map(q => [q[0] + q[2], q[1] + q[3]]);
function nearCells(o, all) { if (isHouse(o)) return doorSteps(o); const [a, b, c, d] = rectOf(o), rm = getNav().rm, id = rm[o.y * GW + o.x], l = []; for (let x = a; x < c; x++) l.push([x, b - 1], [x, d]); for (let y = b; y < d; y++) l.push([a - 1, y], [c, y]); if (isShi(o)) return shiSeats(o).map(q => q.cell); const it = ITEMS[o.t], front = ([x, y]) => [y === d, x === c, y < b, x < a][o.r], ok = l.filter(([x, y]) => inside(x, y) && rm[y * GW + x] === id && (all || !guests.some(q => q.dest === y * GW + x))); if (it?.stand) return ok.filter(q => !front(q)); const f = it?.face ? ok.filter(front) : []; return f.length || it?.face === 2 ? f : ok; }
const dry = o => isHouse(o) || !!o.ya || !!ITEMS[o.t]?.koya || o.t === 'kasa' && wxNow !== 'blizz' || roomIn(o.x, o.y);
const YUAGARI = [...Object.keys(ITEMS).filter(t => ITEMS[t].yu), ...Object.keys(SHI).filter(k => SHI[k].yu)];   // おふろのあとに行きたくなる物
// 道順: 本館でゆかたに着がえる → 着がえだな → 洗う → 内湯 → もう1つの出口から外の湯 → 着がえて遊ぶ → 本館で元の服 → 帰る。ない物、こんでいる物、行けない物は、とばす
// g.tw はタオルすがた(着がえた部屋の番号)、g.yu はゆかた、g.leg はタオルで回る順番、g.atsui はサウナのあと(1 出た、3 水ぶろへ、2 水ぶろを出た)、g.tao はその間だけのタオルすがた、g.task は着いた所ですること
function dress(g) { const k = g.task; g.task = ''; if (k === 'yu') g.yu = true; else if (k === 'nugu') g.tw = g.room, g.leg = 0; else if (k === 'kiru') { g.tw = 0; g.yu = g.toured = true; } else if (k === 'moto') g.tw = 0, g.yu = false; else if (k === 'fuku') g.tao = false; else if (k === 'toto' && !say(g, 'ととのった〜')) mood(g, 'shine'); }
const kigae = (g, k) => { g.task = k; return act(g, 'kigae', 2); };       // 着がえる所がないとき、その場で
function plan(g) {
  if (!open(Math.floor(g.x), Math.floor(g.y))) { g.gone = true; return; } const N = getNav(), caps = N.caps; const who = whose(g); let f = flood(Math.floor(g.x), Math.floor(g.y), !!g.tw && !g.soto, false, who); g.dest = -1; g.goal = null; g.task = '';
  if (g.tabe) {                                      // 買った物は、食べ終わるまで、近くをぶらぶら歩く。それまで、おふろや部屋の物には向かわない
    if (storm() || g.rush) g.tabe = null; else { const x = Math.floor(g.x), y = Math.floor(g.y), p = f.to(Array.from({ length: 6 }, () => [x + (Math.random() * 11 | 0) - 5, y + (Math.random() * 11 | 0) - 5]).filter(q => Math.abs(q[0] - x) + Math.abs(q[1] - y) > 2 && !(N.rm[q[1] * GW + q[0]] > 0))); g.path = (p || []).slice(0, 7); g.wait = rnd(.5, 1.4); return; }
  }
  const use = new Map(); for (const q of guests) { const o = q.at || q.goal; if (q !== g && o) use.set(o, (use.get(o) || 0) + 1); }
  const room = o => enkai?.oid !== o.id && (use.get(o) || 0) < caps.get(o) + (o.t === 'dana' ? 2 : 0), mine = o => { const w = isTana(o) && N.tie.get(o)?.who; return !(w && who && w !== who); }, fine = o => dry(o) || !storm() && !(ITEMS[o.t]?.fair && (rainy() || snowy())) && (wxNow !== 'rain' || !ITEMS[o.t]?.see && Math.random() < .5);
  const go = (o, k = '') => {
    if (SHI[o.k]?.te && (g.kid || KINDS[g.kind].kid)) return false;                       // アカスリとマッサージは、大人だけ
    if (isShi(o)) { const l = shiSeats(o), used = guests.filter(q => q !== g && (q.at === o || q.goal === o)).map(q => q.at === o ? q.spot : q.seat), i = [...l.keys()].filter(i => !used.includes(i) && !(k && l[i].pose === 'sit')).sort(() => Math.random() - .5).find(i => f.to([l[i].cell])); if (i === undefined) return false; Object.assign(g, { goal: o, seat: i, path: f.to([l[i].cell]), task: k, dest: -1 }); return true; }
    const p = f.to(nearCells(o)); if (!p) return false; g.goal = o; g.path = p; g.task = k; const e = p[p.length - 1] || [Math.floor(g.x), Math.floor(g.y)]; g.dest = isHouse(o) || ITEMS[o.t]?.koya || ITEMS[o.t]?.spots || o.t === 'bath' ? -1 : e[1] * GW + e[0]; return true; };
  const any = (l, k) => l.length > 0 && [...l].sort(() => Math.random() - .5).some(o => room(o) && mine(o) && fine(o) && go(o, k)), nugu = R => { g.room = R.id; if (!any(R.dana, 'nugu')) return false; g.soto = R.soto && !N.rm[g.goal.y * GW + g.goal.x]; return true; };
  if (g.atsui || g.tao) {                            // サウナのあと: 水ぶろ → すわって休む → 服を着る。水ぶろがないときや、行けないときは、うちわであおぐだけ
    const a = g.atsui; g.atsui = 0; if (a === 1 && !g.rush) { if (any(N.hiya)) { g.atsui = 3; g.tao = !g.tw; return; } if (!g.tw && !wetNow(g) && !(storm() && !roomIn(g.x, g.y))) return act(g, 'uchiwa', 3.6); }
    else if (a === 2 && !g.rush && !(storm() && !roomIn(g.x, g.y))) { if (any(S.objs.filter(o => (o.t === 'bench' || o.t === 'kasa' || o.k === 'yasumi') && nearCells(o).some(([x, y]) => inside(x, y) && f.cost[y * GW + x] >= 0 && f.cost[y * GW + x] < 14)), 'toto')) return; g.task = 'toto'; return act(g, 'sora', 4); }
    if (g.tao) return kigae(g, 'fuku');
  }
  if (g.tw) {
    const R = N.rooms.get(g.tw); while (R && !g.rush && g.leg < 4) if (any([R.wash, R.tub, Math.random() < .8 ? R.mushi : [], R.two ? N.out : []][g.leg++])) return;
    if (R && any(R.dana, 'kiru')) return; f = flood(Math.floor(g.x), Math.floor(g.y), false, false, who); if (R && any(R.dana, 'kiru')) return; if (R?.dana.length && !g.rush && (g.hold = (g.hold || 0) + 1) < 5) return act(g, 'matsu', 1.8); return kigae(g, 'kiru');
  }
  if (who && N.wake && !f.to([g.home])) {                                            // のれんをかえたあとなどで、もうかたほうの戸の中にいる人は、まず外へ出る
    const q = flood(Math.floor(g.x), Math.floor(g.y), false, false); if (q.to([g.home])) { const ok = flood(...g.home, false, false, who).cost, l = []; ok.forEach((c, i) => { if (c >= 0) l.push([i % GW, i / GW | 0]); }); const p = q.to(l); if (p?.length) { g.path = p; return; } }
  }
  if (g.left > 0 && !g.kutsu) { g.kutsu = 1; if (any(N.pass('kutsu'))) { g.kutsu = 2; return; } }   // 来たら、くつをぬいで、フロントへ
  if (g.left > 0 && !g.uke) { g.uke = true; if (any(N.pass('uke'))) return; }
  if (!g.came) { g.came = true; if (g.left > 0 && (any(N.mains, 'yu') || isBu(g) && N.mains.some(o => go(o, 'yu')))) return; }
  if (isBu(g) && g.left > 0 && !g.roten) { g.roten = true; if (any(N.out.filter(o => !roomIn(o.x, o.y)))) return; }   // 武将は、まず外の湯へ
  if (!roomIn(g.x, g.y) && !g.looked && g.left > 0 && (wxNow === 'snow' || nightT > .6 && wxNow === 'sun') && Math.random() < .4) { g.looked = true; mood(g, wxNow === 'snow' ? 'flake' : 'shine'); return act(g, 'sora', 3.4); }
  if (isIj(g) && g.left > 0 && !g.rush && ijWaza(g, f)) return;
  if (g.left > 0 && !g.rush && toire(g, f, who, room, any)) return;
  if (g.left > 0 && N.mi.length && !storm() && (g.mita || 0) < 2 && Math.random() < (wetNow(g) ? .12 : .34)) {   // 花を見に行く
    const q = pick(N.mi), p = guests.some(e => e !== g && e.dest === q[1] * GW + q[0]) ? null : f.to([q]); if (p) { g.mita = (g.mita || 0) + 1; g.path = p; g.dest = q[1] * GW + q[0]; return hanami(g, [q[2], q[3]], rnd(3, 5.5)); }
  }
  if (g.left-- > 0) {
    if (g.bathed && !g.kawaki) { g.kawaki = true; if (Math.random() < .85 && any(N.pass('kami'))) return; }
    const R0 = g.prev && tieOf(g.prev); if (R0?.two && !g.outb && !isHouse(g.prev) && (bathy(g.prev) || WASH.has(g.prev.t)) && Math.random() < .85 && (WASH.has(g.prev.t) && !R0.dana.length && any(R0.tub) || any(N.out))) return;   // 着がえだなのない部屋でも、外の湯へつづけて行く
    const shelf = o => { const R = tieOf(o); return R && R.dana.length && (R.tub.includes(o) || (R.wash.includes(o) || R.mushi.includes(o)) && R.tub.length) ? R : null; }, late = [];   // 着がえだなに寄ってから入る物
    const pre = g.bathed ? (g.fun = (g.fun || 0) + 1) < 4 && Math.random() < .6 ? YUAGARI : [] : !g.yu && !g.tried && Math.random() < .5 ? ['dana', 'rokka'] : !g.washed && Math.random() < .8 ? ['arai', 'kake'] : [], first = pre.length ? o => pre.includes(kt(o)) : () => false; g.tried = true;
    const kind = g.bathed ? o => !bathy(o) || Math.random() < .5 : o => bathy(o) || Math.random() < .25, l = [...caps.keys()].filter(fine).filter(o => o !== g.prev && !(g.katta && ITEMS[o.t]?.hito) && !ITEMS[o.t]?.koya && room(o) && !(isShi(o) && (SHI[o.k].pass || o.k === 'kami' && (!g.bathed || g.sara))) && !(ITEMS[o.t]?.hiya && !g.bathed) && !(isTana(o) && N.tie.get(o)?.tub.length) && !(g.toured && shelf(o))).sort(() => Math.random() - .5); l.sort((a, b) => (b.t === 'pon' && use.get(b) === 1) - (a.t === 'pon' && use.get(a) === 1)); if (wxNow === 'snow' && Math.random() < .6) l.sort((a, b) => (bathy(b) && !dry(b)) - (bathy(a) && !dry(a)));
    for (const o of [...l.filter(first), ...l.filter(kind), ...l]) {
      if (!f.to(nearCells(o))) continue; if (first(o)) g.left++; const R = tieOf(o);
      if (shelf(o) && f.to(R.dana.flatMap(o => nearCells(o, true)))) { if (nugu(R)) return; if (!late.includes(o)) late.push(o); continue; }                  // たながこんでいたら、ほかの所を先にする
      if (!R && !g.bathed && !g.washed && N.out.includes(o) && Math.random() < .8) { let busy = false; for (const Q2 of N.rooms.values()) { if (!Q2.two || g.toured || who && Q2.who && Q2.who !== who || Q2.dana.length && !f.to(Q2.dana.flatMap(o => nearCells(o, true)))) continue; if (Q2.dana.length && Q2.tub.length ? nugu(Q2) : any(Q2.wash) || any(Q2.tub)) return; busy = busy || Q2.dana.length > 0; } if (busy) { late.push(o); continue; } }   // 外の湯の前に、中で洗う
      if (go(o, isTana(o) && !g.yu ? 'yu' : '')) return;
    }
    if (late.length) { g.late = (g.late || 0) + 1; g.left++; if (g.late > 6) g.toured = true; return act(g, pick(['nobi', 'uchiwa', 'matsu']), 2.4); }
    if (l.length) mood(g, 'ask'); else if (storm()) g.left = 0;
  }
  if (g.yu) {                                                                      // 遊ぶ物がないときは、ゆかたで少し歩く。帰る前に、元の服にもどる
    const x = Math.floor(g.x), y = Math.floor(g.y); if (!storm() && !g.bathed && !g.walked && S.objs.length) { g.walked = true; const near = Array.from({ length: 9 }, () => [x + (Math.random() * 13 | 0) - 6, y + (Math.random() * 13 | 0) - 6]).filter(q => Math.abs(q[0] - x) + Math.abs(q[1] - y) > 3 && !(N.rm[q[1] * GW + q[0]] > 0)), p = near.length && f.to(near); if (p) { g.path = p; return act(g, pick(['nobi', 'uchiwa', 'sora']), 3.6); } }
    if (!g.back) { g.back = true; if (any(N.mains, 'moto') || isBu(g) && N.mains.some(o => go(o, 'moto')) || any(N.tana, 'moto')) return; } return kigae(g, 'moto');
  }
  if (g.kutsu === 2) { g.kutsu = 3; if (any(N.pass('kutsu'))) return; }                 // 帰る時は、くつをはく
  const gate = N.gate; let p = f.to([g.home]); if (!p && gate) { g.side = gate.s; g.home = gateCell(gate.s, gate.a); p = f.to([g.home]); }
  if (!p) { p = flood(Math.floor(g.x), Math.floor(g.y), false, true).to([g.home]); g.over = !!p; }   // かべでかこまれて帰れない人は、かべをのりこえる
  g.path = p ? [...p, ...outside(g.home, g.side).reverse()] : []; g.bye = true;
}
// トイレ: 1回の来店で、行くのは1回まで。こんでいたら、戸の前にならんで待つ。長く待ったら、あきらめる。列に立てる所がなければ、ほかの所へ行って、あとでまた来る
function toire(g, f, who, room, any) {
  if (g.wc === 2 || g.tw) return false; const end = v => { g.wc = 2; g.wcO = null; return v; }; if (!g.wc) { if (Math.random() > .3) return false; g.wc = 1; g.nara = clock; }
  const l = S.objs.filter(o => ITEMS[o.t]?.koya && (!who || !o.c || o.c === who) && f.to(nearCells(o, true))); if (!l.length) return end(false); const saki = o => guests.filter(q => q !== g && q.wcO === o && q.nara < g.nara).length, ima = o => guests.filter(q => q !== g && (q.at === o || q.goal === o)).length;
  if (any(l.filter(o => ima(o) + saki(o) < getNav().caps.get(o)))) return end(true); if (clock - g.nara > 32 || storm()) return end(false);
  const o = g.wcO && l.includes(g.wcO) ? g.wcO : l.sort((a, b) => ima(a) + saki(a) - ima(b) - saki(b))[0], [a, b, c, d] = rectOf(o), [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][o.r], n = saki(o) + 1, x = (dx > 0 ? c - 1 : a) + dx * n, y = (dy > 0 ? d - 1 : b) + dy * n, rm = getNav().rm, id = rm[o.y * GW + o.x]; g.wcO = o;
  const at = [[x + dx, y + dy], [x, y]].filter(q => inside(...q) && rm[q[1] * GW + q[0]] === id && f.cost[q[1] * GW + q[0]] >= 0)[0]; if (!at) return false; g.path = f.to([at]) || []; act(g, 'matsu', 1.5); return true;
}
function evict() {
  for (const g of guests) {
    g.act = null; g.over = false; if (g.at && !S.objs.includes(g.at)) { g.at = null; g.st = 'walk'; }
    if (g.goal && !S.objs.includes(g.goal)) g.goal = null;
    if (!g.at && !inside(Math.floor(g.x), Math.floor(g.y))) continue;                    // 外の道にいる人は、そのまま歩く
    if (!g.at) { g.path = []; g.goal = null; g.dest = -1; g.bye = false; if (!open(Math.floor(g.x), Math.floor(g.y))) { let m = 1e9, p = null; for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) if (open(x, y)) { const d = (x + .5 - g.x) ** 2 + (y + .5 - g.y) ** 2; if (d < m) { m = d; p = [x, y]; } } if (p) { g.x = p[0] + .5; g.y = p[1] + .5; } else g.gone = true; } }
  }
  guests = guests.filter(g => !g.gone);
}
const WASH = new Set(['arai', 'kake']), ACTMOOD = { gyunyu: 'heart', uchiwa: 'sweat', nobi: 'note' };
// しぐさ: 使った物に合わせて、少し歩いてからする。now は歩いている途中でもすぐする
const act = (g, k, d, now = false) => { g.act = { k, t: 0, d, now }; }, has = f => S.objs.some(f);
function relax(g, o) {
  if (g.atsui) return;
  if (o.st === 'miyage' && isHouse(o) || o.k === 'baiten') g.bag = true; if (g.tw || storm() && !roomIn(g.x, g.y) || wetNow(g) || !open(Math.floor(g.x), Math.floor(g.y))) return; const r = Math.random();
  const k = bathy(o) && !ITEMS[o.t]?.sit ? (r < .4 && has(q => isTana(q) || q.t === 'gyu') ? 'gyunyu' : r < .75 ? 'uchiwa' : r < .9 ? 'nobi' : '') : isHouse(o) ? { sauna: r < .85 ? 'uchiwa' : '', kyaku: r < .7 ? 'nobi' : '', main: r < .4 ? 'nobi' : '' }[o.st] : ''; if (!k) return;
  const x = Math.floor(g.x), y = Math.floor(g.y), near = Array.from({ length: 5 }, () => [x + (Math.random() * 5 | 0) - 2, y + (Math.random() * 5 | 0) - 2]).filter(q => (q[0] !== x || q[1] !== y) && !guests.some(e => e !== g && Math.floor(e.x) === q[0] && Math.floor(e.y) === q[1])); g.path = (near.length && flood(x, y, false, false, whose(g)).to(near) || []).slice(0, 4); act(g, k, k === 'gyunyu' ? 5 : 3.6);
}
function stepGuest(g, dt) {
  if (g.at) {
    g.t += dt; const k = Math.min(1, g.t / .6);
    if (g.st === 'in') { g.x = g.fx + (g.tx - g.fx) * k; g.y = g.fy + (g.ty - g.fy) * k; g.k = k; if (k === 1) { g.st = 'stay'; g.t = 0; g.wait = bathy(g.at) ? rnd(14, 24) : { arai: 10, kake: 6.4, dana: 3.6, pon: 16, momi: 11, mizuburo: rnd(6, 9), mochi: 3.6, toire: rnd(5, 8) }[g.at.t] || SHI[g.at.k]?.wait || rnd(5, 9); g.next = ITEMS[g.at.t]?.koya ? 99 : rnd(.5, 3); g.shot = !!(isShi(g.at) ? SHI[g.at.k] : ITEMS[g.at.t])?.see && Math.random() < (KINDS[g.kind].id === 'kamera' ? 1 : .45); } }
    else if (g.st === 'stay') { if ((storm() || ITEMS[g.at.t]?.fair && (rainy() || snowy())) && !dry(g.at)) g.wait = Math.min(g.wait, g.t + 2.5); if (g.task && (isHouse(g.at) || g.t > 1.8)) dress(g); if (g.t > 2.2 && !g.katta && ITEMS[g.at.t]?.hito) { g.katta = true; g.tabe = { k: g.at.c, t: 0, d: rnd(13, 19) }; } if (g.t > g.next) { g.next = g.t + rnd(6, 11); mood(g, wxNow === 'snow' && bathy(g.at) && !dry(g.at) ? pick(['heart', 'flake', 'note']) : feel(g.at)); } if (g.t > g.wait) { g.st = 'out'; g.t = 0; } }
    else { g.x = g.tx + (g.fx - g.tx) * k; g.y = g.ty + (g.fy - g.ty) * k; g.k = 1 - k; if (k === 1) { if (bathy(g.at)) { g.bathed = true; if (!roomIn(g.at.x, g.at.y)) g.outb = true; } if (g.at.k === 'kami') g.sara = true; if (isHouse(g.at) ? g.at.st === 'sauna' : SHI[g.at.k]?.atsui) g.atsui = 1; else if (ITEMS[g.at.t]?.hiya && g.atsui === 3) g.atsui = 2; if (ITEMS[g.at.t]?.koya) mood(g, 'shine'); if (WASH.has(g.at.t)) { g.washed = true; mood(g, 'shine'); } const o = g.at; g.prev = o; g.at = g.goal = null; g.dest = -1; g.st = 'walk'; g.wait = .3; g.shot = false; relax(g, o); } }
    return;
  }
  if (g.tabe && (g.tabe.t += dt) > g.tabe.d) { g.tabe = null; mood(g, 'heart'); }
  if (g.act?.now) { if ((g.act.t += dt) > g.act.d) g.act = g.act.tsugi || null; return; }
  if (isBu(g) && noriori(g)) return;
  if (g.bye && g.path.length === FAR && !g.waved) { g.waved = true; if (!storm() && Math.random() < .7) return act(g, 'teofuru', 1.8, true); }
  if (g.path.length) { const [tx, ty] = g.path[0], dx = tx + .5 + g.ox - g.x, dy = ty + .5 + g.oy - g.y, l = Math.hypot(dx, dy), v = dt * 1.25 * g.sp; if (l <= v) { g.x = tx + .5 + g.ox; g.y = ty + .5 + g.oy; g.path.shift(); } else { g.x += dx / l * v; g.y += dy / l * v; } g.step += dt * 5 * g.sp; if (Math.abs(dx - dy) > .02) g.dir = dx > dy ? 1 : -1; g.up = dx + dy < -.02; return; }
  g.step = 0;
  if ((g.act?.k === 'kigae' || g.task === 'toto') && g.act?.t > .9 && g.task) dress(g);
  if (g.act) { if (!g.act.t && g.act.ij) ijHajime(g); if (!g.act.t && g.act.mk) { muku(g, ...g.act.mk); mood(g, 'hana'); } if (!g.act.t && ACTMOOD[g.act.k]) mood(g, ACTMOOD[g.act.k]); if ((g.act.t += dt) > g.act.d) g.act = null; return; }
  if (g.goal && ITEMS[g.goal.t]?.fair && (rainy() || snowy()) && !dry(g.goal)) g.goal = null;   // 歩いている間に、雨がふってきた
  if (g.goal) { const o = g.goal, sp = spots(o), used = guests.filter(q => q !== g && q.at === o).map(q => q.spot); Object.assign(g, { at: o, st: 'in', t: 0, k: 0, fx: g.x, fy: g.y, tx: g.x, ty: g.y, z: 0 }); if (isShi(o)) { const q = shiSeats(o)[g.seat]; if (!q || used.includes(g.seat)) { g.at = g.goal = null; g.st = 'walk'; return; } g.spot = g.seat; g.tx = o.x + q.i / Q; g.ty = o.y + q.j / Q; g.z = q.z; Object.assign(g, faceOf(q.f)); } else if (sp) { const free = [...sp.keys()].filter(i => !used.includes(i) && !guests.some(q => q !== g && q.at === o && Math.hypot(q.tx - o.x - sp[i][0] / Q, q.ty - o.y - sp[i][1] / Q) < .8)); if (!free.length) { g.at = g.goal = null; g.st = 'walk'; return; } g.spot = pick(free); const q = sp[g.spot]; g.tx = o.x + q[0] / Q; g.ty = o.y + q[1] / Q; g.z = q[2]; if (o.t === 'arai') { g.up = o.r < 2; g.dir = o.r === 1 || o.r === 2 ? -1 : 1; } else if (ITEMS[o.t]?.play) { const q = (o.r + (g.spot ? 2 : 0)) % 4; g.up = q > 0 && q < 3; g.dir = q === 0 || q === 1 ? 1 : -1; } else if (ITEMS[o.t]?.flat) { g.up = false; g.dir = o.r % 2 ? 1 : -1; } else if (ITEMS[o.t]?.seat) { g.up = o.r > 1; g.dir = o.r % 3 ? 1 : -1; } } else if (isHouse(o)) { const q = doorCells(o).find(q => q[0] + q[2] === Math.floor(g.x) && q[1] + q[3] === Math.floor(g.y)) || doorCells(o)[0]; g.tx = q[0] + .5; g.ty = q[1] + .5; g.dir = q[2] - q[3] < 0 ? 1 : -1; g.up = q[2] + q[3] > 0; } else if (ITEMS[o.t]?.koya) { const [i, j] = ITEMS[o.t].koya, m = [[i, j], [j, 31 - i], [31 - i, 31 - j], [31 - j, i]][o.r]; g.tx = o.x + m[0] / Q; g.ty = o.y + m[1] / Q; Object.assign(g, faceOf((o.r + 2) % 4)); } else { const r = rectOf(o), cx = (r[0] + r[2]) / 2 - g.x, cy = (r[1] + r[3]) / 2 - g.y; g.dir = cx > cy ? 1 : -1; g.up = cx + cy < 0; } return; }
  if (g.bye) { g.gone = true; return; } if ((g.wait -= dt) <= 0) plan(g);
}
// 今いる人と、なるべくちがう人が来る。ゆかたの人だけは3人分の数で数える
function newcomer() { const many = KINDS.map(() => 0); for (const g of guests) many[g.kind] += KINDS[g.kind].id === 'yukata' ? .34 : 1; const only = Math.random() < .85 ? getNav().only : 0, may = (i, v) => !only || [0, only].includes(whose({ kind: i, v })), can = KINDS.map((K, i) => i < STAFF && K.cols.some((_, v) => may(i, v))), least = Math.min(...many.filter((_, i) => can[i])) + .5, kind = pick(KINDS.map((_, i) => i).filter(i => can[i] && many[i] <= least)), K = KINDS[kind], cols = K.cols.map((_, i) => i).filter(v => may(kind, v)), free = cols.filter(v => !guests.some(g => g.kind === kind && g.v === v)), kid = !!K.kid || !!K.kidToo && Math.random() < .28; return { kind, v: pick(free.length ? free : cols), kid, sp: (K.kidToo && kid ? 1.4 : K.sp) * rnd(.92, 1.08) }; }
const FAR = 4, SOTO = [[0, 1], [1, 0], [0, -1], [-1, 0]], outside = ([x, y], s) => Array.from({ length: FAR }, (_, i) => [x + SOTO[s][0] * (FAR - i), y + SOTO[s][1] * (FAR - i)]);   // 庭の外の道
function step(dt) {
  stepOshii();
  stepWx(dt); clock += dt; stepSun(dt);
  const want = storm() ? getNav().wantIn : getNav().want; spawnT -= dt;
  if (spawnT < 0) {
    const lack = want - guests.filter(g => !isTk(g)).length; spawnT = lack > 6 ? rnd(.6, 1.6) : rnd(2, 5);
    if (lack < -1) { const q = guests.find(q => q.left > 0 && !isTk(q)); if (q) { q.left = 0; q.rush = true; } }                 // 物がへったら、近くの人から帰る
    const gate = getNav().gate; if (lack > 0 && gate) { const t = gate.a + (Math.random() * (gate.b - gate.a) | 0), e = gateCell(gate.s, t), out = outside(e, gate.s), who = newcomer(); guests.push({ x: out[0][0] + .5, y: out[0][1] + .5, ox: rnd(-.24, .24), oy: rnd(-.24, .24), home: e, side: gate.s, dest: -1, ...who, st: 'walk', path: [...out.slice(1), e], wait: rnd(.1, .6), step: 0, dir: 1, up: true, look: Math.random() * 97, left: 2 + (Math.random() * 3 | 0) }); }
  }
  for (const g of guests) stepGuest(g, dt); guests = guests.filter(g => !g.gone); if (!daimei) { stepAtta(); stepBu(dt); stepIj(dt); stepEnkai(dt); } stepHana(dt);
}

// ---- 戦国武将がたまに来る ----
// 露天風呂があって、お客さんが15人からになると、たまに1人だけ馬で来る。めずらしい武将(★の多い人)は、お客さんが多いほど来やすい。何も保存しない
// bu: t 次に来るまでの秒、no 何人目か、mae 最近来た人、matsu ★ごとの来なかった回数、hp 馬が待つ所までの道のり(0 入口の前、1 待つ所)、kita 知らせを出している時こく
const newBu = () => ({ t: rnd(35, 70), no: 0, mae: [], matsu: [0, 0, 0], hp: 1, kita: 0 }), BNEED = [15, 22, 30];
let bu = newBu(), pan = null;
const buNow = () => guests.find(isBu), roten = () => getNav().out.some(o => !roomIn(o.x, o.y));
// 来る人をえらぶ。いちばん下の★は15人から、上の★は22人、30人から。来なかった回数の分だけ、少しずつ来やすくなる
function buChance(n, m = bu.matsu) {
  const low = Math.min(...BUSHO.map(b => b.star)), p = [0, 0, 0]; let rest = 1;
  for (const k of [3, 2]) if (k > low && n >= BNEED[k - 1] && BUSHO.some(b => b.star === k)) { const q = Math.min(rest, (k === 3 ? .05 + (n - 30) * .014 : .2 + (n - 22) * .02) * (1 + m[k - 1] * (k === 3 ? .25 : .15))); p[k - 1] = q; rest -= q; }
  p[low - 1] += rest; return p;
}
// 条件が合って、まだ会っていない人は8倍、もう会った人は2倍、えらばれやすい
const omoi = b => joken(b).ok ? kaisuu(b.id) ? 2 : 8 : 1, omoPick = l => { const w = l.map(omoi); let u = Math.random() * w.reduce((a, b) => a + b, 0); return l.find((b, i) => (u -= w[i]) < 0) || l[l.length - 1]; };
// 条件が合っていて、まだ会っていない人がいる間は、待つ時間が半分になる
const machi = n => BUSHO.some(b => !kaisuu(b.id) && n >= BNEED[b.star - 1] && joken(b).ok);
function buPick(n) {
  const p = buChance(n); let u = Math.random(), k = 0; while (k < 2 && (u -= p[k]) >= 0) k++; if (!p[k]) k = p.findIndex(v => v > 0);
  p.forEach((v, i) => { bu.matsu[i] = i === k ? 0 : bu.matsu[i] + (v > 0 ? 1 : 0); }); const l = BUSHO.filter(b => b.star === k + 1), f = l.filter(b => !bu.mae.slice(-(l.length >> 1)).includes(b.id)), b = omoPick(f.length ? f : l); bu.mae = [...bu.mae, b.id].slice(-12); return b;
}
function buCome(b) {
  const gate = getNav().gate; if (!gate) return false; const e = gateCell(gate.s, gate.a + (gate.b - gate.a >> 1)), o = outside(e, gate.s); bu.no++; bu.hp = 0; bu.kita = clock + 9; bu.dare = null; meiboKita(b.id);
  guests.push({ x: o[0][0] + .5, y: o[0][1] + .5, ox: 0, oy: 0, home: e, side: gate.s, dest: -1, kind: BU0 + BUSHO.indexOf(b), v: 0, kid: false, sp: .8, st: 'walk', path: [...o.slice(1), e], wait: .3, step: 0, dir: 1, up: true, look: Math.random() * 97, left: 3, uma: 1, hanasu: rnd(5, 8) }); showKita(b); beep('kita'); return true;
}
// 頭の上の小さな家紋。だれなのか、遠くからでも分かる
function monMark(c, q, top) { const b = tokOf(q), m = MON5[b.mon], p = P(q.x, q.y, top), z = Math.max(2, Math.round(view.k)), x = Math.round(p[0] - 4.5 * z), y = Math.round(p[1] - 10 * z); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const e = Math.max(Math.abs(i - 4), Math.abs(j - 4)), k = (i === 0 || i === 8) && (j === 0 || j === 8); if (k) continue; c.fillStyle = e === 4 ? '#3b2447' : m[j - 2]?.[i - 2] === 't' ? '#ffffff' : b.yu[0]; c.fillRect(x + i * z, y + j * z, z, z); } c.fillStyle = '#3b2447'; c.fillRect(x + 3 * z, y + 9 * z, 3 * z, z); c.fillRect(x + 4 * z, y + 10 * z, z, z); }
const buSay = (g, t) => { g.say = t; g.sayT = clock + 2.8; g.moodT = 0; };
// 馬の乗りおり。入口の前で名のってから、おりる。帰りは、よんだ馬に乗って行く
function noriori(g) {
  const n = g.path.length;
  if (g.uma === 1 && n === 1) { if (!g.nanori) { g.nanori = true; g.up = false; act(g, 'uma', 3.6, true); buSay(g, KINDS[g.kind].bu.say[0]); return true; } g.uma = 0; g.sp = KINDS[g.kind].sp; bu.hp = 0; }
  if (g.bye && !g.uma) { if (n <= FAR) bu.yobu = true; if (n === FAR - 1) { if (bu.hp > 0) return true; g.uma = 2; g.sp = 1; act(g, 'uma', .7, true); return true; } } else bu.yobu = false;
  return false;
}
// 待っている馬。場所は、いつも今の門から決める(向きをまわしても、門が動いても、ついて行く)
function umaAt() {
  const g = buNow(); if (!g || g.uma) return []; const s = g.side, [dx, dy] = SOTO[s], gate = getNav().gate, at = gate?.s === s, a = [g.home[0] + .5 + dx, g.home[1] + .5 + dy], b = s % 2 ? [a[0] + dx * .8, (at ? gate.b : g.home[1] + 1) + 1.2] : [(at ? gate.a : g.home[0]) - 1.2, a[1] + dy * .8], p = bu.hp, go = p > 0 && p < 1, to = bu.yobu ? 1 : -1;
  return [{ uma: true, kind: g.kind, x: a[0] + (b[0] - a[0]) * p, y: a[1] + (b[1] - a[1]) * p, go, dir: (s % 2 ? -1 : 1) * (go ? to : 1) }];
}
// 近くの人は、おどろいて、武将の方を見る。馬の時は遠くからでも、ゆかたの時は、すれちがう時に
function odoroku(b) {
  const key = bu.no * 2 + (b.uma ? 0 : 1), far = b.nanori && b.uma ? 9 : b.uma ? 4 : 2.6; if (hidden(b) || b.bye && b.uma) return; const in0 = roomIn(b.x, b.y);
  for (const q of guests) {
    const l = Math.hypot(q.x - b.x, q.y - b.y); if (q === b || q.odo === key || hidden(q) || l > far || !!roomIn(q.x, q.y) !== !!in0) continue; if (!q.odoT) { q.odoT = clock + l * .1 + Math.random() * .3; continue; } if (q.odoT > clock) continue;
    q.odoT = 0; q.odo = key; mood(q, 'odoroki'); const u = b.x - q.x, v = b.y - q.y; if (q.at) { q.jump = clock + .7; continue; } if (q.act?.now) continue; q.dir = u > v ? 1 : -1; q.up = u + v < -.02;
    act(q, 'bikkuri', rnd(1.3, 2), true); q.act.mi = true; const k = KINDS[q.kind].id === 'kamera' ? 'shashin' : Math.random() < .4 ? 'teofuru' : ''; if (k && !storm()) q.act.tsugi = { k, t: 0, d: k === 'shashin' ? 2.6 : 1.8, now: true, mi: k === 'shashin' };
  }
}
function stepBu(dt) {
  const b = buNow(), n = guests.filter(g => !isTk(g)).length; if (bu.kita && (bu.kita < clock || !b && !ijNow() && !enkai)) bu.kita = 0; const h = !bu.kita || garden; if ($('kita').hidden !== h) $('kita').hidden = h;
  if (pan) { const q = pan.g, f = free(); if ((pan.t += dt) > 1.2 || ptr.size || !pan.ima && !guests.includes(q)) pan = null; else { const p = P(q.x, q.y, 14), e = Math.min(1, dt * 7); view.x += (W / 2 - p[0]) * e; view.y += ((watch ? H / 2 : (f[0] + f[1]) / 2) - p[1]) * e; moved = true; clampView(); } }
  if (!b) { if (enkai || enMatsu || n < BNEED[0] || storm() || !roten()) return; if (!(clock < bu.miru)) { bu.miru = clock + 1; bu.haya = machi(n); } if ((bu.t -= bu.haya ? dt * 2 : dt) < 0 && !bu.kita) { bu.t = rnd(180, 330); bu.miru = 0; buCome(buPick(n)); } return; }
  if (!b.uma) bu.hp = Math.max(0, Math.min(1, bu.hp + (bu.yobu ? -dt : dt) * .7));
  if (!b.uma && !b.act?.now && !hidden(b) && (b.hanasu -= dt) < 0) { const l = KINDS[b.kind].bu.say.slice(1).filter(t => t !== b.say); buSay(b, pick(l)); b.hanasu = rnd(8, 13); }
  odoroku(b);
}
// 知らせ: 家紋、名前、★。おすと、その人の所へ画面が動く
function showKita(b) { const e = $('kita'); monPic(e.querySelector('canvas'), b.mon, '#fff', b.yu[0]); e.querySelector('ruby').innerHTML = `${b.na}<rt>${b.yomi}</rt>`; e.querySelector('i').textContent = '★'.repeat(b.star || 0); e.querySelector('s').textContent = ' が来た！'; e.setAttribute('aria-label', `${b.yomi} が来た。見に行く`); e.hidden = garden; }
$('kita').onclick = () => { hajime(); const g = guests.includes(bu.dare) ? bu.dare : buNow() || ijNow(); beep('hi'); bu.kita = 0; $('kita').hidden = true; if (enkai) { enMiru(); return; } if (g) { if (view.k < 1.6) zoom(2); pan = { g, t: 0 }; if (!g.uma) mood(g, 'shine'); } };

// ---- 庭ぜんたいを1まいの小さなドット絵に ----
const CY = 96, small = document.createElement('canvas'), sg = small.getContext('2d');
let CX, BW, BH, img, out, day, ngt, dep, flg, ids, cel, lvl, glow, base, lit, sukC, sukD, litKey = -1, baseT = -1, dirtied = true;
function setDims(w, d) {                            // 庭の大きさに合わせて絵の大きさも作り直す
  nav = null; GW = w; GD = d; CX = d * Q + 72; const bw = (w + d) * Q + 144, bh = (w + d) * Q / 2 + 168; if (bw === BW && bh === BH && img) return; BW = bw; BH = bh; small.width = BW; small.height = BH; const n = BW * BH;
  img = sg.createImageData(BW, BH); out = new Uint32Array(img.data.buffer); day = new Uint32Array(n); ngt = new Uint32Array(n); dep = new Int16Array(n); flg = new Uint8Array(n); ids = new Int32Array(n); cel = new Int16Array(n); lvl = new Uint8Array(n); glow = new Float32Array(n); base = new Uint32Array(n); sukC = new Uint32Array(n); sukD = new Int16Array(n); lit = new Uint32Array(n); dirtied = true;
}
setDims(16, 16);
let dirty = true, wet = [];
const mixC = (a, b, t) => pack((a & 255) + ((b & 255) - (a & 255)) * t, (a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * t, (a >> 16 & 255) + ((b >> 16 & 255) - (a >> 16 & 255)) * t);
// 夜の色: 黒い線は黒いまま、明るい色ほど青くする(全体に白を足すと、もやに見える)
const dusk = c => { const r = c & 255, g = c >> 8 & 255, b = c >> 16 & 255, l = r * .3 + g * .59 + b * .11; return pack(r * .46 + l * .05, g * .54 + l * .09, Math.min(255, b * .56 + l * .4)); };
const warm = c => { const r = c & 255, g = c >> 8 & 255, b = c >> 16 & 255, l = r * .3 + g * .59 + b * .11; const e = Math.max(0, Math.min(1, (g - Math.max(r, b)) / 50)); return pack(Math.min(255, r * (.8 + e * .15) + l * (.3 + e * .16) + 10), g * (.73 - e * .16) + l * .08, b * .55); }, cosy = c => mixC(c, C32('#ffcf70'), .07);
const LV = 6, shade = (c, v) => v >= 9 ? cosy(c) : v > 0 ? mixC(dusk(c), warm(c), v / LV) : dusk(c);   // 明かりの強さ: 0 月明かりだけ、1〜6 明かりの近く、9 内湯の中
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + .5) / 16;
const memo = new Map(), C32 = h => { let c = memo.get(h); if (c === undefined) { c = pack(...hexc(h)); memo.set(h, c); } return c; };
const INK32 = C32('#3b2447'), WHITE = C32('#ffffff');
function stamp(s, x, y, fn) { const X0 = (x - y) * Q + CX - s.ox, Y0 = (x + y) * Q / 2 + CY - s.oy, D = (x + y) * Q + s.dd; for (let b = 0; b < s.h; b++) { const Y = Y0 + b; if (Y < 0 || Y >= BH) continue; for (let a = 0; a < s.w; a++) { const n = b * s.w + a; if (!s.col[n]) continue; const X = X0 + a; if (X < 0 || X >= BW) continue; fn(Y * BW + X, s.col[n], s.dep[n] + D, s.flg[n]); } } }
// かべのつながりを、今あるものから決める。保存はしないので、置く、消す、もどすのたびに正しい形になる
function joints() {
  const { ins } = getNav(), at = new Map(), rm = new Int32Array(GW * GD), door = new Set(); for (const o of S.objs) { const [a, b, c, d] = rectOf(o); for (let y = b; y < d; y++) for (let x = a; x < c; x++) if (isRoom(o)) rm[y * GW + x] = o.id; else at.set(y * GW + x, o); if (isRoom(o)) for (const { x, y, s } of o.de) { const X = x + SOTO4[s][0], Y = y + SOTO4[s][1]; door.add([x, y, X, Y].join()).add([X, Y, x, y].join()); } }
  for (const o of S.objs) if (o.ya) o.naka = !!rm[o.y * GW + o.x] || ins[o.y * GW + o.x] > 0;                    // おふろ場の中では、屋根をかかない
  for (const o of S.objs) if (isKabe(o)) o.m = DIR.map(([dx, dy]) => { const x = o.x + dx, y = o.y + dy; if (!inside(x, y)) return 0; const q = at.get(y * GW + x); if (rm[y * GW + x] !== rm[o.y * GW + o.x]) return door.has([o.x, o.y, x, y].join()) || isHeya(o) && [1, -1].every(s => { const e = inside(o.x + dy * s, o.y + dx * s) && at.get((o.y + dx * s) * GW + o.x + dy * s); return e && isKabe(e); }) ? 0 : 1; if (!q) return 0; return isKabe(q) ? mieru(q) === mieru(o) ? !q.hi === !o.hi ? 2 : 3 : 1 : isHouse(q) || ITEMS[q.t]?.thin && q.r % 2 === (dy ? 1 : 0) ? 1 : 0; }).join('');
  // おふろ場の高いかべは、マスのさかい目にある。となりのかべはマスのまん中なので、角では曲げてつなぐ(線は m の番号、長さは u のはし)
  const rooms = S.objs.filter(isRoom); for (const o of S.objs) if (isKabe(o)) { const l = [], m = [...o.m], arm = i => { if (m[i] === '0') m[i] = '1'; }, free = (a, b) => m[a] === '0' && m[b] === '0'; const tall = !isHeya(o) || o.hi || mieTo(o); for (const r of rooms) { const [a, b, c, d] = rectOf(r); if (tall && o.x === c && o.y === b) l.push('1.3.-3.4'); else if (tall && o.y === d && o.x === a) l.push('0.3.-3.4'); else if (o.x === c && o.y === b - 1 && free(1, 2)) { arm(1); l.push('1.3.5.15'); } else if (o.y === d && o.x === a - 1 && free(0, 3)) { arm(3); l.push('0.3.5.15'); } else if (o.x === a - 1 && o.y === b - 1 && free(0, 2)) { arm(0); l.push('1.13.5.15'); } else if (o.x === c && o.y === d && free(1, 3)) { arm(1); l.push('1.3.0.10'); } } o.tg = l.join('/'); o.m = m.join(''); }
  for (const o of S.objs) if (isShi(o)) o.soi = soi(o); else if (ITEMS[o.t]?.hito) o.yose = yoseOf(o); else if (ITEMS[o.t]?.koya) o.yose = rm[o.y * GW + o.x] || ins[o.y * GW + o.x] > 0 ? 1 : 0; else if (o.mise?.ban) o.ban = o.mise.ban; else if (isTo(o)) { const l = tobira(o); o.ban = l.length > 1 ? [l.indexOf(o), l.length, l[1].y - l[0].y].join('.') : ''; }
}
// 設備のまわりの4つの辺で、かべにそっている所(半マスごと)。かべが折れていて、線がとどかない半分は、ふくめない
function soi(o) {
  const [a, b, c, d] = rectOf(o), kabe = (x, y) => S.objs.find(q => isKabe(q) && q.x === x && q.y === y), todoku = (m, k) => { const n = [...m].filter(v => v !== '0').length; return m[k] !== '0' || n === 1 && m[k ^ 1] !== '0' || !n && k < 2; };   // はしのかべは、マスのはしまでのびている
  return DIR.map(([dx, dy]) => { let s = ''; for (let t = dx ? b : a; t < (dx ? d : c); t++) { const q = kabe(dx ? dx > 0 ? c : a - 1 : t, dy ? dy > 0 ? d : b - 1 : t); for (const k of dx ? [3, 2] : [1, 0]) s += q?.m && todoku(q.m, k) ? 1 : 0; } return s; }).join('/');
}
// 店を、かべによせる側 [うしろ, 左, 右]
const yoseOf = o => { const l = soi(o).split('/').map(s => +!s.includes('0')); return [[3, 1, 2, 0], [1, 2, 0, 3], [0, 3, 1, 2]].map(q => l[q[o.r]]); };
const SUKE = [.17, .47];   // すかす強さ: かべの面、線
// 見えている花のマス: 部屋の中と、物の下の花は、かかない
let hanaBan = [];
function hanaMie() {
  if (![...S.floor].some(hanaOf)) return []; const f = new Uint8Array(GW * GD), ins = getNav().ins; for (const o of S.objs) { const [a, b, c, d] = rectOf(o); for (let y = b; y < d; y++) for (let x = a; x < c; x++) f[y * GW + x] = 1; }
  const l = []; for (let e = 0; e < f.length; e++) if (hanaOf(S.floor[e]) && !f[e] && !(ins[e] > 0)) l.push([e % GW, e / GW | 0]); return l;
}
const hanaPaint = put => { hanaBan = hanaMie(); kakiT = clock; for (const [e, t] of mebae) if (clock - t > SODATSU[2]) mebae.delete(e); for (const [x, y] of hanaBan) if (!mebae.has(y * GW + x)) hanaMasu(S.floor[y * GW + x], x, y, muki, GW, GD, 2, (X, Y, D, c, t) => put(X + CX, Y + CY, D, c, t)); };
// 植えたばかりの花: 芽 → 葉 → 花。育っている間だけ、毎コマかく。ほぞんはしないので、開き直すと咲いている
let mebae = new Map(), kakiT = 0, chou = [], chouT = 8; const SODATSU = [.7, 1.6, 2.6], YORUHANA = .32;
function sodatsu(D0) {
  if (!mebae.size) return; let done = false; for (const [e, t] of mebae) { if (!hanaOf(S.floor[e])) { mebae.delete(e); continue; } const a = clock - t, x = e % GW, y = e / GW | 0; if (a > SODATSU[2]) done = true; const k = a < SODATSU[0] ? 0 : a < SODATSU[1] ? 1 : 2, up = k === 2 ? Math.max(0, Math.round((.25 - Math.abs(a - SODATSU[1] - .2)) * 8)) : 0;
    hanaMasu(S.floor[e], x, y, muki, GW, GD, k, (X, Y, D, c) => { X += CX; Y = (Y + CY - (D > (x + y) * Q + 6 ? up : 0)) | 0; if (X < 0 || X >= BW || Y < 0 || Y >= BH) return; const n = Y * BW + X; if (D >= dep[n]) { D0(n, D); out[n] = nowC(c, nightT > 0 ? mixC(shade(c, lvl[n]), c, YORUHANA) : c, false); } }); }
  if (done && clock - kakiT > .3) dirty = true;
}
// ちょうちょ: 花がさいていると、晴れかくもりの昼に、たまに飛んでくる。花から花へうつって、帰っていく
function stepChou(dt) {
  const ok = hanaBan.length && nightT < .3 && (wxNow === 'sun' || wxNow === 'cloud'); if ((chouT -= dt) < 0) { chouT = rnd(9, 26); if (ok && chou.length < Math.min(4, 1 + (hanaBan.length >> 3))) { const [x, y] = pick(hanaBan), s = Math.random() < .5; chou.push({ x: s ? -1.5 : Math.random() * GW, y: s ? Math.random() * GD : -1.5, z: 26, to: [x + .5, y + .5], n: 3 + (Math.random() * 4 | 0), t: 0, iro: Math.random() * CHOUIRO.length | 0, ph: Math.random() * 9 }); } }
  for (const c of chou) {
    if (c.t > 0 && ok) { c.t -= dt; continue; } const dx = c.to[0] - c.x, dy = c.to[1] - c.y, l = Math.hypot(dx, dy), v = dt * 1.5; c.z += ((l < .7 && c.n > 0 ? 11 : 22) - c.z) * Math.min(1, dt * 2.4);
    if (l > v) { c.x += dx / l * v; c.y += dy / l * v; if (ok || c.n <= 0) continue; } if (c.n <= 0) { c.gone = true; continue; }
    if (--c.n > 0 && ok) { c.t = rnd(1.4, 3.4); const [x, y] = pick(hanaBan); c.to = [x + .3 + Math.random() * .4, y + .3 + Math.random() * .4]; } else { c.n = 0; c.to = Math.random() < .5 ? [-2.5, c.y - 2] : [c.x - 2, -2.5]; }
  }
  chou = chou.filter(c => !c.gone);
}
function drawChou(tone) {
  for (const c of chou) { const yasu = c.t > 0, w = yasu ? 0 : Math.sin(clock * 3 + c.ph) * 2.4, a = CHOU[(yasu ? Math.floor(clock * 1.4 + c.ph) : Math.floor(clock * 9 + c.ph)) & 1], X = Math.round((c.x - c.y) * Q + CX), Y = Math.floor((c.x + c.y) * Q / 2 + CY - c.z + w), D = (c.x + c.y) * Q + c.z + 14;
    a.forEach((r, v) => { for (let u = 0; u < r.length; u++) if (r[u] !== '.') { const x = X + u - 3, y = Y + v; if (x < 0 || y < 0 || x >= BW || y >= BH) continue; const n = y * BW + x; if (D >= dep[n]) out[n] = nowC(C32(r[u] === 'k' ? '#4a3a44' : CHOUIRO[c.iro]), C32('#c8d4ff'), false); } }); }
}
// 花を見る: 花のとなりで立ち止まって、そちらを向く
const muku = (g, dx, dy) => { g.dir = dx > dy ? 1 : -1; g.up = dx + dy < 0; }, hanami = (g, m, d, now) => { act(g, KINDS[g.kind].id === 'kamera' && Math.random() < .6 ? 'shashin' : 'hanami', d, now); g.act.mi = true; g.act.mk = m; if (now) { muku(g, ...m); mood(g, 'hana'); } };
let hanaT = 0;
function stepHana(dt) {
  stepChou(dt); if ((hanaT -= dt) > 0 || !getNav().mi.length) return; hanaT = .4;
  for (const g of guests) { if (g.act || g.at || g.uma || g.tw || g.bye || !g.path.length || (g.hanaT || 0) > clock || storm()) continue; const x = Math.floor(g.x), y = Math.floor(g.y); if (!inside(x, y) || hanaOf(S.floor[y * GW + x])) continue; const l = getNav().mi.filter(q => q[0] === x && q[1] === y); if (!l.length) continue; if (Math.random() < .3) { const q = pick(l); hanami(g, [q[2], q[3]], rnd(1.8, 3), true); g.hanaT = clock + rnd(20, 40); } else g.hanaT = clock + 5; }
}
function compose() {
  joints(); const ins = getNav().ins, bld = o => isRoom(o) || o.in, wallAt = new Uint8Array(GW * GD); for (const o of S.objs) if (o.in && isHeya(o)) wallAt[o.y * GW + o.x] = 1;
  const mid = new Set(S.objs.filter(o => o.in && isHeya(o) && AROUND.every(([dx, dy]) => inside(o.x + dx, o.y + dy) && (ins[(o.y + dy) * GW + o.x + dx] > 0 || getNav().rm[(o.y + dy) * GW + o.x + dx] || wallAt[(o.y + dy) * GW + o.x + dx]))));   // 部屋と部屋の間のかべ。雪がつもらない
  dirty = false; dirtied = true; day.fill(0); dep.fill(-999); flg.fill(0); ids.fill(0); cel.fill(-1);
  const plot = (i, j, k, c, ce) => { const x = i - j + CX, y = ((i + j) >> 1) - k + CY; for (const X of [x - 1, x]) { const n = y * BW + X; day[n] = c; dep[n] = i + j + k - 2; if (ce !== undefined) cel[n] = ce; } };
  const gate = getNav().gate, step3 = ramp('#d3cec4'), way = (i, j, s) => gate && gate.s === s && (s % 2 ? j : i) >= gate.a * Q && (s % 2 ? j : i) < gate.b * Q;   // 入口は木のわくを切って石の段にする
  const wood = ramp('#d99a5c'), M0 = 6, I1 = GW * Q, J1 = GD * Q;
  for (let i = -M0; i < I1 + M0; i++) for (let j = -M0; j < J1 + M0; j++) if (i < 0 || j < 0 || i >= I1 || j >= J1) plot(i, j, 0, j >= J1 && way(i, j, 0) || i >= I1 && way(i, j, 1) || j < 0 && way(i, j, 2) || i < 0 && way(i, j, 3) ? step3[(gate.s % 2 ? j : i) % 16 === 0 ? 2 : 0] : i === -1 || j === -1 || i === I1 && j <= J1 && j >= -1 || j === J1 && i <= I1 ? wood[3] : hash(i >> 3, j >> 3, 1) > .8 ? C32('#e6ae72') : wood[0]);
  for (let q = 0; q < 16; q++) for (const [s, L] of [[0, I1], [1, J1]]) for (let t = -M0; t < L + M0; t++) { const [i, j] = s ? [I1 + M0 - 1, t] : [t, J1 + M0 - 1], n = (((i + j) >> 1) + CY + 1 + q) * BW + i - j + CX - (s ? 0 : 1); day[n] = way(i, j, s) ? step3[q % 5 === 4 ? 3 : q % 5 === 0 ? 0 : 1] : q === 15 ? wood[3] : q === 7 ? wood[2] : wood[s ? 2 : 1]; }
  const rooms = S.objs.filter(isRoom), shadow = S.objs.filter(o => ITEMS[o.t] && (ITEMS[o.t].cat === 'niwa' || o.t === 'kasa')).map(o => { const [w, d] = dimOf(o); return [(o.x + w / 2) * Q + 2, (o.y + d / 2) * Q + 1, o.t === 'kasa' ? 17 : 8]; });
  const lamp = [], at = (x, y, R, s = 1) => lamp.push([(x - y) * Q + CX, (x + y) * Q / 2 + CY, R, s]);
  for (const o of S.objs) for (const q of ITEMS[o.t]?.lamp || []) { const it = ITEMS[o.t], w = it.w * Q, d = it.d * Q, [i, j] = o.r === 0 ? q : o.r === 1 ? [q[1], w - q[0]] : o.r === 2 ? [w - q[0], d - q[1]] : [d - q[1], q[0]]; at(o.x + i / Q, o.y + j / Q, q[2] || 84, q[3] || 1.25); }
  for (const o of S.objs) if (isShi(o) && sotoda(o)) { for (const [x, y] of [[0, 0], [o.w, 0], [0, o.d], [o.w, o.d]]) at(o.x + x, o.y + y, 46, 1); at(o.x + o.w / 2, o.y + o.d / 2, 20 + 6 * Math.max(o.w, o.d), .7); }
  for (const o of S.objs) if (o.ya && !o.naka) { const [w, d] = dimOf(o), l = nagai(w, d); at(o.x + (l ? w * .4 : w * .8), o.y + (l ? d * .8 : d * .4), 44 + 9 * Math.max(w, d), 1.1); }
  for (const o of S.objs) if (isHouse(o) || isRoom(o)) { for (const [x, y] of isRoom(o) ? o.de.map(q => [q.X, q.Y]) : doorSteps(o)) at(x + .5, y + .5, isRoom(o) ? 58 : 66, 1.1); const [a, b, c, d] = rectOf(o), z = isRoom(o) ? .8 : .7; for (let x = a + 1; x < c; x += 2) at(x, d + .2, 34, z); for (let y = b + 1; y < d; y += 2) at(c + .2, y, 34, z); }
  for (const o of S.objs) if (o.in && isHeya(o) && !o.hi) { const [a, b] = [[1, 0], [0, 1]].map(([dx, dy]) => inside(o.x + dx, o.y + dy) && !ins[(o.y + dy) * GW + o.x + dx] && !wallAt[(o.y + dy) * GW + o.x + dx]); if ((a || b) && (mieTo(o) ? !o.ban || +o.ban[0] === o.ban[2] >> 1 : (o.x + o.y) % 2 === 0)) at(o.x + (a ? 1.4 : .5), o.y + (b ? 1.4 : .5), mieTo(o) ? 56 : 48, mieTo(o) ? .9 : .42); }
  glow.fill(0); for (const [a, b, R, s] of lamp) for (let y = Math.max(0, Math.ceil(b - R / 1.7)); y < Math.min(BH, b + R / 1.7); y++) for (let x = Math.max(0, Math.ceil(a - R)); x < Math.min(BW, a + R); x++) { const e = (y - b) * 1.7, q = (1 - Math.sqrt((x - a) * (x - a) + e * e) / R) * s; if (q > glow[y * BW + x]) glow[y * BW + x] = q; }
  const roomAt = new Int32Array(GW * GD); for (const r of rooms) for (let y = r.y; y < r.y + r.d; y++) for (let x = r.x; x < r.x + r.w; x++) roomAt[y * GW + x] = r.id; for (let e = 0; e < roomAt.length; e++) if (ins[e] > 0 && !roomAt[e] && !wallAt[e]) roomAt[e] = -ins[e]; const byId = new Map(S.objs.map(o => [o.id, o]));
  const gawa = new Map(S.objs.filter(o => o.ue).map(o => [o.y * GW + o.x, o.ue]));   // おふろ場といっしょに使うかべの、おふろ場がわの半分は、おふろ場のゆか
  const dark = new Uint8Array(I1 * J1); for (const [a, b, R] of shadow) for (let j = Math.max(0, b - R | 0); j < Math.min(J1, b + R + 1); j++) for (let i = Math.max(0, a - R | 0); i < Math.min(I1, a + R + 1); i++) if ((i - a) ** 2 + (j - b) ** 2 < R * R) dark[j * I1 + i] = 1;
  for (let j = 0; j < J1; j++) for (let i = 0; i < I1; i++) {
    let ce = (j >> 4) * GW + (i >> 4), soto = ''; if (wallAt[ce]) { const x = i >> 4, y = j >> 4, sx = i & 8 ? 1 : -1, sy = j & 8 ? 1 : -1, l = [[x + sx, y], [x, y + sy], [x + sx, y + sy]].filter(q => inside(...q)).map(([a, b]) => b * GW + a), n = l.find(e => roomAt[e] < 0), yu = l.find(e => { if (!(roomAt[e] > 0)) return false; const X = e % GW - x, Y = (e / GW | 0) - y; return X && Y ? gawa.has(e - Y * GW) && gawa.has(e - X) : gawa.get(ce)?.[X ? X < 0 ? 1 : 3 : Y < 0 ? 0 : 2]; }); if (yu >= 0) ce = yu; else if (n >= 0) ce = n; else if (FLOORS[S.floor[ce]].naka) { const e = l.find(e => !wallAt[e]); soto = e >= 0 ? S.floor[e] : 'g'; if (FLOORS[soto].naka) soto = 'g'; } }   // かべのマスは、部屋にむいた半分だけが部屋のゆか
    const r = roomAt[ce], fl = r > 0 ? byId.get(r).f : soto || S.floor[ce]; let c = C32(FLOORS[r < 0 && kusa(fl) ? 'w' : fl].f(muki === 0 ? i : muki === 1 ? J1 - 1 - j : muki === 2 ? I1 - 1 - i : j, muki === 0 ? j : muki === 1 ? i : muki === 2 ? J1 - 1 - j : I1 - 1 - i));   // 部屋の中のしばふは、木の板にする
    if (dark[j * I1 + i]) c = mixC(c, INK32, .22);
    if (grid && !watch && !daimei && (i % Q === 0 || j % Q === 0)) c = mixC(c, INK32, .3); plot(i, j, 0, c, ce);
  }
  const yuki = C32('#f6faff'); hanaPaint((X, Y, D, c, top) => { const n = (Y | 0) * BW + X; if (X < 0 || X >= BW || Y < 0 || Y >= BH || D < dep[n]) return; day[n] = top && snowL && hash(X >> 1, Y | 0, 79) * 3 < snowL + .3 ? yuki : c; dep[n] = D; flg[n] = 0; ids[n] = -1; cel[n] = -1; });
  for (const o of S.objs) { const lean = wxNow === 'blizz' && (ITEMS[o.t]?.cat === 'niwa' && !/iwa|toro/.test(o.t)) && !roomAt[o.y * GW + o.x], y0 = (o.x + o.y + 1) * Q / 2 + CY; stamp(sprite(o, ITEMS[o.t]?.move ? -1 : undefined), o.x, o.y, (n, c, d, f) => { if (lean) n -= Math.max(0, y0 - (n / BW | 0)) / 5 | 0; if (d >= dep[n]) { day[n] = c; dep[n] = d; flg[n] = isShi(o) && !sotoda(o) ? f | F.dry : f; ids[n] = o.id; cel[n] = -1; } }); if (ITEMS[o.t]?.move) stamp(sprite(o, 0), o.x, o.y, (n, c, d) => { if (day[n] && d >= dep[n]) ids[n] = o.id; }); }
  // 中が見えるように切ってあるかべ。takasa は、その点が地面から何粒の高さか
  const kitta = o => isRoom(o) || isHeya(o) && !mieTo(o), takasa = (n, d) => Math.ceil((d - 2 * ((n / BW | 0) - CY)) / 3);
  if (snowL || wetL || wxNow !== 'sun') {
    const cool = C32('#8fa3c4'), gr = { sun: 0, cloud: .07, rain: .1, thunder: .15, snow: .05, blizz: .08 }[wxNow], SN = C32('#f6faff'), SS = C32('#dfeaf8');
    if (wetL) for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) { const [p, q] = turnXY(x, y, (4 - muki) % 4, GW - 1, GD - 1); if (hash(p, q, 91) <= .84 || roomAt[y * GW + x] || hanaOf(S.floor[y * GW + x])) continue; const a = 5 + hash(p, q, 92) * 4, X = (x - y) * Q + CX + (hash(p, q, 93) - .5) * 8 | 0, Y = (x + y + 1) * Q / 2 + CY | 0; for (let v = -4; v <= 4; v++) for (let u = -a | 0; u <= a; u++) { const e = u * u / a / a + v * v / 9 * (1 + a / 18), n = (Y + v) * BW + X + u; if (e < 1 && cel[n] >= 0 && !roomAt[cel[n]]) { day[n] = e > .7 ? mixC(day[n], C32('#5f86ad'), .45) : v < -1 && u < 0 && u > -3 ? C32('#e6f3fb') : C32('#9cc3de'); flg[n] |= 8; } } }
    for (let n = 0; n < day.length - BW; n++) { let c = day[n]; if (!c || flg[n] & 7 || flg[n] & F.dry) continue; const o = byId.get(ids[n]); if (cel[n] >= 0 ? roomAt[cel[n]] : o && !isRoom(o) && (roomAt[o.y * GW + o.x] || mid.has(o))) continue; if (o && cel[n] < 0 && kitta(o) && takasa(n, dep[n]) <= LOW + 1 || o && ITEMS[o.t]?.hito && Math.abs(takasa(n, dep[n]) - 37) > 3) continue;   // 切り口には、雪がつもらない。持ち帰りの店は、屋根にだけつもる
      if (gr && !(o && bld(o))) c = mixC(c, cool, gr); const e = dep[n + BW] - dep[n], up = dep[n] - dep[n - BW], thick = o && ids[n - BW] === ids[n] && up > 0 && up < 5, x = n % BW, y = n / BW | 0;
      if (snowL && (e > 0 && e < 5 || thick) && hash(x >> 1, y >> 1, 77) * 3 < snowL + .02) { const h = hash(x >> 2, y >> 1, 78); c = mixC(c, h > .82 || thick && !(e > 0 && e < 5) ? SS : SN, cel[n] >= 0 ? .74 : o ? .93 : .85); }
      day[n] = c; }
  }
  for (const cut of [S.objs.filter(o => isShi(o) && shiPlan(o).pc.some(p => p.kiru)), S.objs.filter(o => kitta(o) && (isRoom(o) || !o.hi || o.m.includes('3')))]) if (cut.length) {   // 元の高さまでの物とかべを、うすくすかしてかく
    sukC.fill(0); sukD.fill(-999); for (const o of cut) stamp(suke(o), o.x, o.y, (n, c, d) => { if (d > dep[n] && d > sukD[n] && (isShi(o) || takasa(n, d) >= LOW)) { sukC[n] = c; sukD[n] = d; } });
    for (let n = 0; n < day.length; n++) if (sukC[n] && day[n]) { const c = sukC[n]; day[n] = mixC(day[n], c, SUKE[(c & 255) + (c >> 8 & 255) < 330 ? 1 : 0]); }
  }
  wet = []; for (let n = 0; n < day.length; n++) {
    const c = day[n]; lvl[n] = 0; if (!c) { ngt[n] = 0; continue; } if (flg[n] & 3) wet.push(n);
    if (flg[n] & 4) { lvl[n] = LV; ngt[n] = mixC(c, C32('#ffd76a'), .4); continue; } const o = byId.get(ids[n]);
    if (cel[n] >= 0 ? roomAt[cel[n]] : o && (bld(o) || roomAt[o.y * GW + o.x])) { lvl[n] = 9; ngt[n] = cosy(c); continue; }
    const v = glow[n] > 0 ? Math.min(LV, Math.floor(glow[n] * LV + bay(n % BW, n / BW | 0) * .9)) : 0; lvl[n] = v; ngt[n] = flg[n] & F.kuro ? shade(c, Math.max(v, 3)) : shade(flg[n] & 1 ? mixC(c, C32('#9fc4ff'), .3) : c, v); if (ids[n] === -1) ngt[n] = mixC(ngt[n], c, YORUHANA);   // 夜でも、花の色が分かるように
  }
}
// 昼の色 d と夜の色 c から、今の時間の色を作る。夕やけはだいだい、朝やけはうす桃をかさねる。部屋の中 inn は、空の色がうすくうつる
const glowOn = (c, e, a) => { const m = e + a; return m <= 0 ? c : pack(Math.min(255, (c & 255) * (1 + e * .03 - a * .02) + e * 10 + a * 12), Math.min(255, (c >> 8 & 255) * (1 - e * .13 - a * .04) + a * 7), Math.min(255, (c >> 16 & 255) * (1 - e * .33 - a * .07) + e * 10 + a * 4)); };
const nowC = (d, c, inn) => { const m = nightT <= 0 ? d : nightT >= 1 ? c : mixC(d, c, nightT), z = inn ? .4 : 1; return eveT || asaT ? glowOn(m, eveT * z, asaT * z) : m; };
// 画面に見えている所(小さな絵の中のます目)。毎コマの絵は、ここだけを作る。広い庭でも重くならない
let sight = [0, 0, 1, 1], baseY = [0, 0], litY = [0, 0];
function look(all) { const c = (v, m) => Math.max(0, Math.min(m, v)); sight = all ? [0, 0, BW, BH] : [c(Math.floor(-view.x / view.k) - 2, BW - 1), c(Math.floor(-view.y / view.k) - 2, BH - 1), 0, 0]; if (!all) { sight[2] = c(Math.ceil((W - view.x) / view.k) + 2, BW); sight[3] = c(Math.ceil((H - view.y) / view.k) + 2, BH); if (sight[2] <= sight[0]) sight[2] = sight[0] + 1; if (sight[3] <= sight[1]) sight[3] = sight[1] + 1; } }
const wide = ([, a, , b], m) => [Math.max(0, a - m), Math.min(BH, b + m)], holds = (r, [, a, , b]) => r[0] <= a && r[1] >= b;   // 少し広めに作っておき、庭を動かすたびに作り直さないようにする
function relight() {                                // 庭の色。時間の色がかわった時と、まだ作っていない所が見えた時だけ作る
  if (!eveT && !asaT && (nightT <= 0 || nightT >= 1)) return nightT <= 0 ? day : ngt;
  if (litKey !== lightKey || dirtied || !holds(litY, sight)) { litY = wide(sight, 60); for (let n = litY[0] * BW, e = litY[1] * BW; n < e; n++) { const d = day[n]; lit[n] = d ? nowC(d, ngt[n], lvl[n] === 9) : 0; } } return lit;
}
const wetNow = g => (rainy() || snowy()) && !roomIn(g.x, g.y) && !(g.at && (isHouse(g.at) || (g.at.t === 'kasa' || g.at.ya) && g.k > .5));
const heyaIn = (x, y) => { x = Math.floor(x); y = Math.floor(y); return inside(x, y) && getNav().ins[y * GW + x] > 0; };
const roomIn = (x, y) => heyaIn(x, y) || S.objs.some(o => isRoom(o) && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.d);
const hidden = g => g.at && (isHouse(g.at) || ITEMS[g.at.t]?.koya) && g.k > .45;
// 小屋(トイレ)の戸: 0 あき、1 出入りしている、2 使っている
const tobiraNow = o => { let f = 0; for (const g of guests) if (g.at === o) { if (g.st !== 'stay') return 1; f = 2; } return f; };
const blit = (s, X, Y, D, a, flip, low = 0) => { const { n, dx, dy, c } = s; for (let q = 0; q < n; q++) { if (low && dy[q] < low) continue; const x = X + (flip ? -1 - dx[q] : dx[q]), y = Y - dy[q] + low; if (x < 0 || y < 0 || x >= BW || y >= BH) continue; const m = y * BW + x; if (D + dy[q] + 7 < dep[m]) continue; out[m] = a[c[q]]; } };
const climb = g => { const x = Math.floor(g.x), y = Math.floor(g.y), h = inside(x, y) && getNav().kabe[y * GW + x]; if (!h) return 0; const a = g.path[0] || [x, y], d = Math.abs(a[0] - x) + Math.abs(a[1] - y) ? Math.max(Math.abs(g.x - x - .5), Math.abs(g.y - y - .5)) : Math.max(Math.abs(g.x - x - .5 - g.ox), Math.abs(g.y - y - .5 - g.oy)); return Math.round(h * Math.min(1, Math.max(0, (.5 - d) * 5))); };
// 馬。乗っている時は、上に武将をかく
function drawUma(g, X, Y, D, v, flip, f) {
  const p = umaPal(KINDS[g.kind].bu).map(C32), a = nightT <= 0 && !eveT && !asaT ? p : p.map(q => nowC(q, shade(q, v), v === 9)); blit(UMA[f], X, Y, D, a, flip);
}
function waitUma(g) { const i = g.x * Q, j = g.y * Q, X = Math.round(i - j) + CX, Y = Math.floor((i + j) / 2) + CY + 16, foot = Math.max(0, Math.min(BH - 1, Y - 16)) * BW + Math.max(0, Math.min(BW - 1, X)); drawUma(g, X, Y, i + j, Math.max(2, lvl[foot] % 9), g.dir < 0, g.go ? 1 + (Math.floor(clock * 5) & 1) : 0); }
function drawGuest(g) {
  if (hidden(g)) return;
  const i = g.x * Q, j = g.y * Q, X = Math.round(i - j) + CX, k = g.at ? g.k : 0, z = Math.round((g.z || 0) * k), drop = Math.max(0, Math.min(1, (Math.max(g.x - GW, g.y - GD, -g.x, -g.y) + .1) / .8)) * 16, up1 = g.over ? climb(g) : g.fase === 3 && g.taka || 0, Y = Math.floor((i + j) / 2) + CY - z - up1 + Math.round(drop), o = g.at, it = o && ITEMS[o.t], on = o && k > .6, bathing = on && hitaru(o) && !it?.sit, fuku = on && isShi(o) ? SHI[o.k].fuku : '', D = i + j + z + up1;
  const foot = Math.max(0, Math.min(BH - 1, Math.floor((i + j) / 2) + CY)) * BW + Math.max(0, Math.min(BW - 1, X)), v = drop > 8 ? 2 : roomIn(g.x, g.y) ? 9 : bathing && o.c === KURO ? Math.max(3, lvl[foot] % 9) : lvl[foot] % 9, mode = on && WASH.has(o.t) || g.tw || g.tao || fuku === 'wash' ? 'wash' : g.yu || fuku ? 'yu' : 'own', a0 = palOf(g, mode, -1), b0 = nightT > 0 ? palOf(g, mode, v) : a0, a = nightT <= 0 && !eveT && !asaT ? a0 : a0.map((q, i) => nowC(q, b0[i], v === 9)), flip = g.dir < 0, ph = g.look;
  const hop = g.jump > clock ? Math.round(Math.abs(Math.sin((g.jump - clock) * 9)) * 5) : on && o.t === 'shishi' && g.st === 'stay' && g.t % 2.4 < .3 ? 2 : 0, show = (pose, f, up, dx = 0, dy = 0, dd = 0, ex = '') => blit(person(g, mode, pose, f, up, ex), X + dx, Y + dy - hop, D + dd, a, flip);
  if (g.uma) { drawUma(g, X, Y, D, v, flip, g.path.length && !g.act ? 1 + (Math.floor(g.step) & 1) : 0); return show('uma', 0, g.up, flip ? 3 : -3, -7); }
  if (bathing) {                                    // ときどき、口までしずんで、ぶくぶく
    const q = (clock + ph * 2.7) % 19, low = g.st === 'stay' && q < 3.2 && !it?.lie ? Math.round(Math.min(1, q, 3.2 - q) * 3) : 0, up = hop || low ? 0 : Math.sin(clock * 1.5 + ph) > .2 ? 1 : 0;
    blit(person(g, mode, 'bath'), X, Y - hop - up, D, a, flip, low); const white = n => nowC(WHITE, shade(WHITE, Math.max(3, lvl[n])), lvl[n] === 9); if (!hop) for (const e of [-7, -6, -5, 4, 5, 6]) { const n = (Y + 1) * BW + X + e; if (flg[n] & 1) out[n] = WHITE; }
    if (low > 1) for (let e = 0; e < 5; e++) { const p = (clock * 1.6 + e * .37) % 1; dot(X + (flip ? -2 : 1) + Math.round((e - 2) * 1.6), Y - Math.round(p * 5), white, 1); }
    if (KINDS[g.kind].id === 'futa') { const w = X + (flip ? -12 : 11), y = Y + (Math.sin(clock * 1.3 + ph) > 0 ? 0 : 1); if (flg[Y * BW + w] & 1) DUCK.forEach((r, m) => { for (let e = 0; e < r.length; e++) if (r[e] !== '.') { const n = (y - 5 + m) * BW + w + (flip ? 2 - e : e - 3); out[n] = a[INKS.indexOf(r[e])]; } }); }
    inWater(o, X, Y - hop, ph); return;
  }
  if (on && o.t === 'arai') { const x = g.st === 'stay' && g.t < 6 ? Math.floor(clock * 5 + ph) % 2 : 0; return g.up ? show('wash', 0, true, x) : show('washsit', 0, false, x, 4, 4); }
  if (on && it?.play) { const p = (beat(o) + (g.spot ? .5 : 0)) % 1, hit = players(o).length > 1 ? p < .1 || p > .93 : p * 2 % 1 < .16 || p * 2 % 1 > .9; return show('pon', g.st === 'stay' && hit ? 1 : 0, false, 0, 0, 0, g.bathed && g.yu ? 't' : ''); }
  if (on && it?.stand) return show('walk', 0, g.up, g.up ? 0 : o.r ? 5 : -5, (g.kid || KINDS[g.kind].kid ? -3 : 0) - (g.up ? 0 : 2), g.up ? 0 : -8);
  if (on && isShi(o)) { const p = shiSeats(o)[g.spot]?.pose; if (p === 'sit') return show('sit', 0, g.up, 0, 4, g.up ? -14 : 4, g.bathed && g.yu ? 't' : ''); const T = Math.floor(clock * 3 + ph * 7), stay = g.st === 'stay'; if (p === 'ne' || p === 'nete') return show(p, 0, g.up, 0, 0, g.up ? -14 : p === 'ne' ? 40 : 16); if (p === 'fuse') return show('fuse', 0, g.up, 0, stay && Math.floor(clock * 3 + ph) % 2 ? 1 : 0, g.up ? 30 : 14); if (p === 'neyomu') return show('neyomu', Math.floor(clock * 1.6 + ph) % 2, g.up, 0, 0, g.up ? 30 : 14); if (p === 'yomus') return show('yomus', ph & 1, g.up, 0, 4, g.up ? -14 : 4); if (p === 'yomu') return show('yomu', ph & 1, g.up); if (p === 'tabe') return show('tabe', stay ? T % 5 < 2 ? 1 : 0 : 0, g.up, 0, 4, 4); if (p === 'kohi' || p === 'macha') return show(p, stay ? T % 6 < 2 ? 1 : 0 : 0, g.up, 0, 4, 4); if (p === 'asobu') return show('asobu', stay ? T % 4 === 1 ? 1 : 0 : 0, g.up); if (p === 'utsu') return show('utsu', 0, g.up, 0, stay && T % 9 === 0 ? 1 : 0); if (p === 'dry') return show('dry', Math.floor(clock * 4 + ph) % 2, g.up, 0, 4, 2); return show('walk', 0, g.up); }
  if (g.za) return show('macha', (clock + ph) % 7 < 1.6 ? 1 : 0, g.up, 0, 1, 4);   // 茶室の先生
  const own = (g.tabe ? `P${g.tabe.k}${Math.min(2, g.tabe.t / g.tabe.d * 3 | 0)}${g.tabe.t % 2.6 > 1.8 ? 1 : 0}` : '') + (g.bag && !on ? 'b' : '') + (g.bathed && g.yu ? 't' : '');
  if (on && it?.sit) { const back = !!it.seat && g.up, tea = o.t === 'kasa' && !g.up; if (o.t === 'momi' && g.st === 'stay') return show('sit', 0, back, Math.floor(clock * 9 + ph) % 2, 4 - (Math.floor(clock * 2.2 + ph) % 2), back ? -14 : 4, g.bathed && g.yu ? 't' : ''); return show('sit', tea && (clock + ph) % 5 < 1.5 ? 1 : 0, back, 0, 4, back ? -14 : 4, own + (tea ? 'o' : '')); }
  if (g.act && (g.act.now || !g.path.length)) { const c = g.act; return show(c.k, Math.floor(c.t * (SLOW[c.k] || 3)) % 2, (!!g.of || !!c.mi) && g.up, 0, c.k === 'nobi' && c.t * 3 % 2 >= 1 ? -1 : 0, 0, own); }
  if (g.st === 'stay' && it?.osu && g.t < 2.2) return show('osu', g.t > .7 ? Math.floor(g.t * 2.5) % 2 : 0, o.r < 2);   // えらんで、おす
  if (g.st === 'stay' && it?.pose && g.t > .3) return show(it.pose, Math.floor(g.t * (SLOW[it.pose] || 3)) % 2, false, 0, 0, 0, own);
  if (g.st === 'stay' && g.shot && g.t > .6 && g.t < 4) return show('shashin', 0, g.up, 0, 0, 0, own);
  const f = g.path.length ? 1 + (Math.floor(g.step) % 2) : 0, run = KINDS[g.kind].kid || g.kid; show('walk', f, g.up, KINDS[g.kind].id === 'ookii' && f === 2 ? 1 : 0, run && f === 1 ? -1 : 0, 0, own); if (wetNow(g) && !(o && WASH.has(o.t)) && !(isBu(g) && mode === 'own')) umbrella(X - (wxNow === 'blizz' ? 2 : 0), Y - hop - hatH(g) + 1, KINDS[g.kind].cols[g.v], v, D);
}
const SLOW = { hanami: .7, bikkuri: 5, gyunyu: .8, mizu: .9, nomu: .8, sora: .5, uchiwa: 5, nobi: 1.4 }, DUCK = ['.ooo..', 'oyyyo.', 'oyxyrr', 'oyyyo.', 'yyyyyo', '.oooo.'];
// 入っている人のまわり: たんさん湯は体に小さなあわがつき、すいそ湯は白いもやにつつまれる
const lively = o => o.c === AWA || o.c === MOYA;
function inWater(o, X, Y, s) {
  if (o.c === AWA) for (let q = 0; q < 9; q++) { const p = clock * (.35 + hash(q, s) * .25) + hash(q, s, 2), f = p - Math.floor(p), x = X + Math.round((q % 2 ? 1 : -1) * (3 + hash(q, s, 3) * 5)), y = Y + 2 - Math.round(f * 6); dot(x, y, n => nowC(WHITE, shade(WHITE, Math.max(3, lvl[n])), lvl[n] === 9), 1); if (q % 3 === 0) dot(x + 1, y, n => nowC(WHITE, shade(WHITE, Math.max(3, lvl[n])), lvl[n] === 9), 1); }
  if (o.c === MOYA) for (let y = -2; y < 3; y++) for (let x = -8; x < 8; x++) if (Math.sin(x * .7 + clock * .9 + s) + Math.sin(y * 1.3 - clock * .6) > .35 - y * .3 && (flg[(Y + y) * BW + X + x] & 1)) dot(X + x, Y + y, n => nowC(WHITE, shade(WHITE, Math.max(2, lvl[n])), lvl[n] === 9), .5);
}
function umbrella(X, Y, L, v, D) { const c = q => nowC(C32(q), shade(C32(q), Math.max(v, 2)), v === 9), W2 = [3, 5, 7, 8, 8], put = (x, y, q) => { const n = y * BW + x; if (x >= 0 && x < BW && y >= 0 && y < BH && D + 24 >= dep[n] && out[n]) out[n] = c(q); }, col = snowL > 1 ? '#f4f9ff' : L[1], b = L[0]; W2.forEach((w, y) => { for (let x = -w; x < w; x++) put(X + x, Y + y - 2, x === -w || x === w - 1 || !y ? '#33263f' : y < 2 && snowL > 1 ? '#f4f9ff' : (x + 9) % 6 < 3 ? L[1] : b); }); for (let y = 3; y < 9; y++) put(X + 5, Y + y, '#4a2f3a'); }
const dot = (x, y, c, t) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= BW || y >= BH) return; const n = y * BW + x; if (typeof c === 'function') c = c(n); if (out[n]) out[n] = t >= 1 ? c : mixC(out[n], c, t); else if (t > .5) out[n] = c; };
// 使っているときの、あわ・水しぶき・きらめき
const spotOf = (o, i, j, k) => { const [w, d] = [ITEMS[o.t].w * Q, ITEMS[o.t].d * Q], [a, b] = o.r === 0 ? [i, j] : o.r === 1 ? [j, w - 1 - i] : o.r === 2 ? [w - 1 - i, d - 1 - j] : [d - 1 - j, i], u = o.x * Q + a, v = o.y * Q + b; return [Math.round(u - v) + CX, Math.floor((u + v) / 2) + CY - k, u + v + k]; };
function effects(g) {
  const o = g.at, own = !o && g.act?.k === 'kigae' && !g.path.length; if (!own && (!o || g.st !== 'stay')) return; const t = own ? g.act.t + .3 : g.t, X = Math.round((g.x - g.y) * Q) + CX, D = (g.x + g.y) * Q + 14, Y = Math.floor((g.x + g.y) * Q / 2) + CY - (g.z || 0), bright = (n, c) => nowC(c, nightT > 0 ? shade(c, Math.max(4, lvl[n])) : c, lvl[n] === 9);
  const fx = (x, y, c, deep) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= BW || y >= BH) return; const n = y * BW + x; if (out[n] && (deep ?? D + 40) >= dep[n]) out[n] = bright(n, C32(c)); };   // ずっと手前にある屋根やかべの上には、かかない
  const disc = (x, y, R, c, deep) => { for (let b = -Math.ceil(R); b <= R; b++) for (let a = -Math.ceil(R); a <= R; a++) if (a * a + b * b <= R * R) fx(x + a, y + b, c, deep); };
  const ring = (cx, cy, R) => { for (let a = 0; a < 40; a++) { const x = Math.round(cx + Math.cos(a * .157) * R), y = Math.round(cy + Math.sin(a * .157) * R / 2), n = y * BW + x; if (x >= 0 && x < BW && flg[n] & 1) fx(x, y, '#ffffff'); } };
  const star = (x, y, q) => { if (q < 0) return; const R = q < .3 || q > .7 ? 1 : 3; for (let a = -R; a <= R; a++) { fx(x + a, y, a ? '#ffe14d' : '#ffffff'); fx(x, y + a, a ? '#ffe14d' : '#ffffff'); } };
  const fall = (x0, x1, y0, y1) => { for (let x = x0; x <= x1; x += 1) { const e = (x - x0) % 3; if (e === 2) continue; for (let y = y0; y <= y1; y++) { const q = (y - Math.floor(clock * 45) + (x - x0 - e) * 5 + 9000) % 11; if (q < 8) fx(X + x, y, e ? '#4fb4e6' : q < 3 ? '#ffffff' : '#a9e6fb'); } } };
  const splash = (cx, cy, s) => { for (let q = 0; q < 12; q++) { const p = (clock * 2.2 + hash(q, g.look)) % 1, e = (q % 2 ? 1 : -1) * (3 + hash(q, 3) * 8) * p * s, y = cy - Math.sin(p * Math.PI) * (4 + hash(q, 5) * 6); fx(cx + e, y, q % 3 ? '#a9e6fb' : '#ffffff'); fx(cx + e + 1, y, '#5fc4ee'); } };
  const pail = (x, y, tip) => { for (let b = 0; b < 5; b++) for (let a = 0; a < 7; a++) fx(x + a - 3 + (tip ? b >> 1 : 0), y + b, a === 0 || a === 6 || b === 4 ? '#7a4a2c' : b === 0 ? '#8adff2' : b === 2 ? '#c98f4e' : '#f5cf92'); };
  const smoke = () => { const s = Math.sin(Math.max(0, Math.min(1, (t - (own ? .4 : 1.1)) / 1.4)) * Math.PI), A = [[-4, -4], [4, -5], [0, -10], [-3, -14], [4, -13], [0, -2]]; if (s > .05) { for (const [a, b] of A) disc(X + a, Y + b, 5.4 * s + 1, '#9fb6d6'); for (const [a, b] of A) disc(X + a, Y + b, 5.4 * s, '#ffffff'); } if (t > (own ? 1.7 : 2.4)) { star(X - 8, Y - 14, t - (own ? 1.7 : 2.4)); star(X + 8, Y - 6, t - (own ? 1.9 : 2.8)); } };
  if (own) return smoke();
  if (o.t === 'arai') {                             // あわあわ → ざばーっ → ぴかぴか
    const s = t < 6 ? Math.min(1, t / 1.6) : Math.max(0, 1 - (t - 6) / 1.3), T = Y - 14, A = [[-4, 1, 3], [0, -1, 3.4], [3, 1, 3], [-1, 3, 2.4], [-5, 10, 2.4], [4, 11, 2.6], [-1, 13, 2.2]].map(([a, b, R], q) => [X + a, T + b + (t > 6 ? (t - 6) * 9 : 0), R * s + (Math.sin(clock * 6 + q) > 0 ? .3 : 0)]);
    if (s > .1) { for (const [x, y, R] of A) disc(x, y, R + 1, '#4a97c9', D + 8); for (const [x, y, R] of A) disc(x, y, R, '#ffffff', D + 8); for (const [x, y, R] of A) if (R > 2) fx(x + 1, y + 1, '#c4e4f6', D + 8); }
    if (t > 1 && t < 7.6) for (let q = 0; q < 6; q++) { const p = (clock * .42 + q / 6 + hash(g.look, q) * .1) % 1, x = X + Math.round(Math.sin(p * 7 + q * 2) * 4 + (q - 2.5) * 2.6), y = T + 2 - Math.round(p * 24), big = q % 3 !== 1; for (const [a, b] of big ? [[-1, -2], [0, -2], [1, -2], [-2, -1], [-2, 0], [-2, 1], [2, -1], [2, 0], [2, 1], [-1, 2], [0, 2], [1, 2]] : [[0, -1], [-1, 0], [1, 0], [0, 1]]) fx(x + a, y + b, '#4fa9dd'); fx(x - 1, y - 1, '#ffffff'); if (big) fx(x, y - 1, '#ffffff'); }
    if (t > 6 && t < 7.8) { fall(-5, 4, T - 8, Y + 2); pail(X, T - 13, true); splash(X, Y + 3, 1.3); }
    if (t > 7.8) for (const [a, b, q] of [[-8, 2, 0], [7, -3, .35], [2, -8, .7], [-6, -6, 1.1]]) star(X + a, T + b, t - 7.8 - q);
  } else if (o.t === 'kake') {                      // おけでくんで、かたから2回かける
    const [bx, by] = spotOf(o, 7, 7, 9), c = t % 3.2, T = Y - 21, sx = X + (bx > X ? 5 : -5), q = c < .5 ? 0 : c < 1.2 ? (c - .5) / .7 : c < 2.3 ? 1 : Math.max(0, 1 - (c - 2.3) / .6), wet = Math.min(1, Math.max(0, t - 1.4));
    if (wet) for (let b = -3; b <= 3; b++) for (let a = -8; a <= 8; a++) if (a * a / 64 + b * b / 9 < wet && Math.abs(a) > 3) { const n = (Y + b + 1) * BW + X + a; if (dep[n] <= D - 6 && cel[n] >= 0) fx(X + a, Y + b + 1, hash(a, b) > .8 ? '#e6faff' : '#86cdee'); }
    for (const e of [0, .45]) { const z = (c + 3.2 - .3 - e) % 3.2; if (z < 1.1) ring(bx, by, 1 + z * 5); }
    if (c > 1.2 && c < 2.3) { fall(sx > X ? -1 : -5, sx > X ? 5 : 1, T - 1, Y); splash(X, Y + 1, 1.4); }
    pail(Math.round(bx + (sx - bx) * q), Math.round(by - 4 + (T - 7 - by + 4) * q - Math.sin(q * Math.PI) * 5), c > 1.2 && c < 2.3);
    if (t > 1.6) for (let e = 0; e < 3; e++) { const p = (clock * .5 + e / 3) % 1; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b < 6 && bay(X + a + e * 5, Y + b) < Math.sin(p * Math.PI) * .6) fx(X + a + (e - 1) * 7, Y - 6 - p * 20 + b, '#ffffff'); }
  } else if (o.k === 'kami') {                      // 温かい風と、さらさらのかみ
    const s = g.up ? 1 : -1; for (let q = 0; q < 5; q++) { const p = (clock * 1.6 + q / 5) % 1, x = X + (g.dir * s > 0 ? 7 : -7) - (g.dir * s > 0 ? 1 : -1) * p * 13, y = Y - 15 - q % 3 * 3 + Math.sin(p * 9 + q) * 1.2; for (let e = 0; e < 3; e++) fx(x + e, y, q % 2 ? '#ffffff' : '#ffd0a0'); } if (t > 6.5) for (const [a, b, q] of [[-8, -14, 0], [7, -18, .35], [0, -24, .7]]) star(X + a, Y + b, t - 6.5 - q);
  } else if (o.k === 'aka') {                       // せなかのあわと、つるつるの光
    const e = shiSeats(o)[g.spot], [u, w] = e?.pose === 'fuse' ? SOTO[e.f].map(v => v * -11) : [0, 0], cx = X + u - w, cy = Y + (u + w) / 2 - 1; if (t < 9) for (let q = 0; q < 6; q++) { const p = (clock * .7 + q / 6 + hash(g.look, q)) % 1, x = cx + Math.round((hash(q, g.look, 2) - .5) * 14), y = cy + Math.round((hash(q, g.look, 3) - .5) * 5 - p * 4); disc(x, y, 1.6 * Math.sin(p * Math.PI) + .4, '#ffffff'); if (q % 3 === 0) fx(x, y - 1, '#bfe9f7'); } else for (const [a, b, q] of [[-6, -4, 0], [6, -6, .5], [0, 2, 1]]) star(cx + a, cy + b, (t - 9 - q) % 2.4);
  } else if (o.k === 'shokuji') {                   // ごはんのゆげ
    if (!g.up) for (let q = 0; q < 4; q++) { const p = (clock * .5 + q / 4) % 1; if (p < .8) fx(X + (g.dir > 0 ? 3 : -3) + Math.sin(p * 7 + q) * 1.5, Y - 9 - p * 11, '#ffffff'); }
  } else if (o.k === 'geemu') {                     // しゃてきのコルクと、当たりの星
    const c = (t + hash(g.look) * 3) % 3; if (shiSeats(o)[g.spot]?.pose === 'utsu') { if (c < .35) for (const e of [0, 1]) fx(X + g.dir * (9 + c * 60) + e, Y - 15 - c * 30, '#c98a50'); } else if (c > 2.2) star(X - 8, Y - 24, c - 2.2);
  } else if (isTana(o)) {                      // もくもくの中で、ゆかたに着がえる
    smoke();
  } else if (o.t === 'shishi') {                    // カッコーンと鳴って、水がはねる
    const [x, y] = spotOf(o, 15, 21, 10), [wx, wy] = spotOf(o, 15, 18, 6), c = t % 2.4; for (const e of [0, .4]) if (c > e && c < e + 1.1) ring(wx, wy, 1 + (c - e) * 5); if (c < .6) for (const [a, b] of [[-6, -3], [6, -3], [0, -8], [-5, -7], [5, -7]]) for (let q = 0; q < 3; q++) { const m = 1 + q * .28 + c * .5; fx(x + a * m, y + b * m, '#ffe14d'); fx(x + a * m + 1, y + b * m, '#e88a1f'); }
  } else if (o.t === 'kasa') { const [x, y] = spotOf(o, 19, 17, 12); for (let q = 0; q < 6; q++) { const p = (clock * .5 + q / 6) % 1; fx(x + Math.sin(p * 7) * 2, y - p * 12, '#ffffff'); fx(x + Math.sin(p * 7) * 2 + 1, y - p * 12, '#ffffff'); }
  } else if (o.t === 'utase') splash(X, Y - 9, 1);
}
// 池のこい: だ円をゆっくり回る。葉や石の下では見えない
const CARP = [['#ffffff', '#f2643c', '#f2643c', '#ffffff', '#f2643c', '#ffffff', '#ffffff'], ['#ffb52e', '#ffb52e', '#ffd76a', '#ffb52e', '#ffb52e', '#ffd76a', '#ffd76a'], ['#f2643c', '#f2643c', '#ff8a5a', '#f2643c', '#f2643c', '#ff8a5a', '#ff8a5a']];
function carp(o, tone) {
  for (let q = 0; q < 4; q++) { const t = clock * (.32 + hash(q, o.id) * .14) * (q % 2 ? -1 : 1) + q * 1.7, l = CARP[q % 3]; for (let e = 6; e >= 0; e--) { const a = t - e * .085 * (q % 2 ? -1 : 1), w = e > 2 ? Math.sin(clock * 5 + q - e * .9) * .7 : 0, r = 1 + Math.sin(t * .7 + q) * .14, [x, y] = spotOf(o, 23.5 + Math.cos(a) * (13 - q % 2 * 5) * r + w, 15.5 + Math.sin(a) * (7.4 - q % 2 * 3) * r + w, 1); for (let u = 0; u < (e > 4 ? 1 : 2); u++) for (let v = 0; v < (e === 1 || e === 2 ? 2 : 1); v++) { const n = (y + v) * BW + x + u; if (flg[n] & 1 && ids[n] === o.id) out[n] = tone(n, C32(l[e])); } } }
}
// ピンポンの玉。2人なら打ち合い、1人なら自分の前ではずませる
const RALLY = 1.7;
const beat = o => (clock / RALLY + hash(o.id)) % 1, players = o => guests.filter(g => g.at === o && g.st === 'stay');
function rally(o, tone) {
  const l = players(o); if (!l.length) return; const p = beat(o); let i, k; if (l.length > 1) { const f = p < .5 ? p * 2 : 2 - p * 2, e = p * 2 % 1; i = 9 + f * 30; k = e < .62 ? 14 + Math.sin(e / .62 * Math.PI * .9 + .3) * 7 - e * 2 : 11 + Math.sin((e - .62) / .38 * Math.PI * .8) * 6; } else { i = l[0].spot ? 36 : 11; k = 11 + Math.abs(Math.sin(p * Math.PI * 2)) * 11; }
  const [x, y] = spotOf(o, i, 16, k), [sx, sy] = spotOf(o, i, 16, 11); for (const e of [0, 1]) dot(sx + e, sy, n => mixC(out[n], INK32, .35), 1); for (const [a, b] of [[0, -1], [1, -1], [-1, 0], [2, 0], [-1, 1], [2, 1], [0, 2], [1, 2]]) dot(x + a, y + b, n => tone(n, INK32), 1); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dot(x + a, y + b, n => tone(n, C32(b ? '#ffe3b0' : '#ffffff')), 1);
}
const SIN = Float32Array.from({ length: 1024 }, (_, i) => Math.sin(i * Math.PI / 512));   // 水面のゆれ。点の数だけ計算するので、表にしておく
function paintFrame(all) {
  look(all); if (dirty && !(mode === 'paint' && tool?.hana && clock - kakiT < .25)) compose();   // 花をなぞって植えている間は、庭のかき直しをまとめる
  const T = Math.floor(clock * 6) / 6, puffA = nowC(WHITE, C32('#ffeccb')), puffB = nowC(WHITE, C32('#b9c8ff')), puff = n => lvl[n] > 0 ? puffA : puffB, tone = (n, c) => nowC(c, nightT > 0 ? shade(c, lvl[n]) : c, lvl[n] === 9), thin = .62 - nightT * .12, hiA = nowC(WHITE, WHITE), hiB = nowC(WHITE, C32('#e6ecff')), wave = 1.62 - nightT * .26;
  if (dirtied || baseT !== T || litKey !== lightKey || !holds(baseY, sight)) {  // 水面は1秒に6回だけ描き直し、間のコマは写しを使う
    const from = relight(); baseY = wide(sight, 40); litKey = lightKey; const n0 = baseY[0] * BW, n1 = baseY[1] * BW; out.set(from.subarray(n0, n1), n0);
    for (const n of wet) { if (n < n0) continue; if (n >= n1) break; const x = n % BW, y = n / BW | 0; if (flg[n] & 2) { if ((y - Math.floor(T * 14) + (x * 5 & 7) + 800) % 7 < 2) out[n] = mixC(out[n], WHITE, .8); continue; } if (flg[n] & 48) { const hi = lvl[n] > 3 ? hiA : hiB; out[n] = liquid(out[n], flg[n], x, y, T, hi, C32('#6fa9d8'), mixC); continue; } const s = SIN[(x * .27 + y * .8 + T * 1.5) * 162.97 & 1023] + SIN[(x * .19 - y * .66 - T * 1.2) * 162.97 & 1023]; if (s > (lvl[n] === 9 ? 1.62 : wave)) out[n] = mixC(out[n], lvl[n] < 3 ? hiB : hiA, .62); else if (s < -1.8) out[n] = mixC(out[n], C32(flg[n] & F.kuro ? '#c98f52' : '#2a7fc0'), .16); }
    if (rainy()) { const N = Math.min(60, (wet.length >> 8) + 14); for (let q = 0; q < N; q++) { const p = T * 1.6 + hash(q, 41), e = Math.floor(p), f = p - e; let n = q % 3 && wet.length ? wet[hash(q, e, 42) * wet.length | 0] : hash(q, e, 43) * out.length | 0; if (lvl[n] === 9 || !(flg[n] & 9) || flg[n] & F.dry) continue; const X = n % BW, Y = n / BW | 0, r = 1 + f * 4; for (let a = 0; a < 20; a++) { const m = Math.round(Y + Math.sin(a * .314) * r / 2) * BW + Math.round(X + Math.cos(a * .314) * r); if (flg[m] & 9 && lvl[m] !== 9) out[m] = hiB; } } }
    base.set(out.subarray(n0, n1), n0); baseT = T; dirtied = false;
  } else out.set(base.subarray(sight[1] * BW, sight[3] * BW), sight[1] * BW);
  const seen = o => { const [w, d] = dimOf(o), X = (o.x - o.y) * Q + CX, Y = (o.x + o.y) * Q / 2 + CY; return X + w * Q > sight[0] - 20 && X - d * Q < sight[2] + 20 && Y + (w + d) * Q / 2 > sight[1] - 20 && Y < sight[3] + 90; };
  enShiki(); const back = [];                                  // 物の動く所。人との前後が合うように、奥行きも少しの間だけ書きかえる
  for (const o of S.objs) { const m = ITEMS[o.t]?.move; if (o === sel && draft || !seen(o)) continue; if (o.t === 'koi') carp(o, tone); if (m) stamp(sprite(o, ITEMS[o.t].koya ? tobiraNow(o) : Math.floor(clock * m.rate * (o.t === 'rin' && wxNow === 'blizz' ? 2 : 1) + hash(o.id) * m.n) % m.n), o.x, o.y, (n, c, d) => { if (out[n] && d >= dep[n]) { back.push(n, dep[n]); dep[n] = d; out[n] = tone(n, c); } }); }
  sodatsu((n, D) => { back.push(n, dep[n]); dep[n] = D; });
  for (const g of [...guests, ...getNav().staff, ...umaAt(), ...enL(), ...enU()].sort((a, b) => a.x + a.y - b.x - b.y)) {
    if (g.uma === true) { waitUma(g); continue; }
    if (SHI[g.of?.k]?.te) g.act = guests.some(q => q.at === g.of && q.st === 'stay' && Math.hypot(q.x - g.x, q.y - g.y) < 1.6) ? { k: 'momu', t: clock + g.look, d: 9e9, now: true } : null;
    else if (g.of) g.act = guests.some(q => q.at === g.of && Math.hypot(q.x - g.x, q.y - g.y) < 2.2) ? { k: 'teofuru', t: clock, d: 9, now: true } : null; drawGuest(g); effects(g); }
  for (const o of S.objs) if (o.t === 'pon' && !(o === sel && draft)) rally(o, tone);
  drawChou(tone); for (let q = back.length - 2; q >= 0; q -= 2) dep[back[q]] = back[q + 1];
  for (const o of S.objs) {                         // 湯気と花びら
    if (o === sel && draft || !seen(o)) continue; const it = ITEMS[o.t], [w, d] = dimOf(o);
    const under = o.ya && !o.naka ? n => ids[n] === o.id && !(flg[n] & F.dry) : () => false;   // 湯気は、屋根や柱の前には出ない
    if (bathy(o) && !it?.sit || sotoda(o) && isShi(o)) { const cold = (snowy() || rainy()) && !roomIn(o.x, o.y), n = Math.min(cold ? 16 : 9, (2 + (w * d >> 2)) * (cold ? 2 : 1)) >> (lively(o) && !cold ? 1 : 0); for (let q = 0; q < n; q++) { const p = (T * .2 + hash(q, o.id)) % 1, u = o.x * Q + (.22 + .56 * hash(q, 2, o.id)) * w * Q, v = o.y * Q + (.22 + .56 * hash(q, 3, o.id)) * d * Q, X = u - v + CX + Math.sin(p * 6 + q) * 3, Y = (u + v) / 2 + CY - 6 - p * (cold ? 38 : 26), R = 2 + p * (cold ? 7 : 5); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y * 1.4 <= R * R) { const a = Math.sin(p * Math.PI) * .85; if (bay(X + x | 0, Y + y | 0) < a && !under((Y + y | 0) * BW + (X + x | 0))) dot(X + x, Y + y, puff, thin); } } }
    if (bathy(o) && lively(o)) for (let q = 0, N = Math.min(18, 3 + w * d); q < N; q++) {   // 水面の上: はねるあわと、低くただようもや
      const p = clock * (o.c === AWA ? .8 + hash(q, o.id, 7) * .5 : .13) + hash(q, o.id), e = Math.floor(p) & 63, f = p - Math.floor(p), u = o.x * Q + (.12 + .76 * hash(q, e, o.id)) * w * Q, v = o.y * Q + (.12 + .76 * hash(q, e + 64, o.id)) * d * Q, X = Math.round(u - v) + CX, Y = Math.round((u + v) / 2) + CY - 3; if (!(flg[Y * BW + X] & 48)) continue;
      if (o.c === AWA) { const y = Y - Math.round(Math.sin(f * Math.PI) * 6); dot(X, y, puff, 1); dot(X + 1, y, puff, 1); dot(X, y + 1, n => tone(n, C32('#2f9cc8')), 1); dot(X + 1, y + 1, n => tone(n, C32('#2f9cc8')), 1); }
      else if (q % 2) { const R = 3 + f * 5, x0 = X + Math.sin(p * 2 + q) * 5 + f * 6, y0 = Y - 1 - f * 5; for (let y = -R >> 1; y <= R / 2; y++) for (let x = -R | 0; x <= R; x++) if (x * x + y * y * 4 <= R * R && bay(x0 + x | 0, y0 + y | 0) < Math.sin(f * Math.PI) * .7) dot(x0 + x, y0 + y, puff, thin); }
    }
    if (o.t === 'yagura') { const cold = snowy() || rainy(), N = cold ? 13 : 8; for (let q = 0; q < N; q++) { const p = (T * .16 + q / N + hash(o.id)) % 1, X = (o.x - o.y) * Q + CX + Math.sin(p * 5 + q * 2) * (2 + p * 5) + p * 6, Y = (o.x + o.y + 1) * Q / 2 + CY - it.yuge - p * (cold ? 46 : 34), R = 2 + p * (cold ? 9 : 6); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y * 1.3 <= R * R && bay(X + x | 0, Y + y | 0) < Math.sin(Math.min(1, p * 1.15) * Math.PI) * .85) dot(X + x, Y + y, puff, thin); } }
    if (o.st === 'sauna') for (let q = 0; q < 4; q++) { const p = (T * .22 + q / 4) % 1, [w0, d0] = muki & 1 ? [d, w] : [w, d], [a, b] = turnXY(w0 * 4 + 3, d0 * 4 + 3, muki, w0 * Q, d0 * Q), u = o.x * Q + a, v = o.y * Q + b, X = u - v + CX + Math.sin(p * 5 + q) * 3, Y = (u + v) / 2 + CY - FH * o.fl - 26 - p * 24, R = 2 + p * 4; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y * 1.4 <= R * R && bay(X + x | 0, Y + y | 0) < Math.sin(p * Math.PI) * .8) dot(X + x, Y + y, puff, thin); }
    const yu = isShi(o) ? SHI[o.k].yuge ? shiPlan(o).pc.filter(p => SHI[o.k].yuge[p.name] && p.n % SHI[o.k].yuge[p.name][3] === 0).map(p => { const [i, j, k] = SHI[o.k].yuge[p.name], [a, b] = shiAt(o, p.x * Q + i, p.y * Q + j, Q); return [o.x * Q + a, o.y * Q + b, k]; }) : [] : it?.hito && [1, 3, 4].includes(o.c) ? [o.r % 2 ? [8, 16] : [16, 8]].map(([a, b]) => [o.x * Q + a, o.y * Q + b, 48]) : [];   // かま、コーヒー、せいろ、たい焼き、あま酒の、小さな湯気
    for (const [u, v, k] of yu) for (let q = 0; q < 3; q++) { const p = (T * .3 + q / 3 + hash(o.id, q)) % 1, X = u - v + CX + Math.sin(p * 5 + q) * 2, Y = (u + v) / 2 + CY - k - p * 14, R = 1 + p * 2; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const n = (Y + y | 0) * BW + (X + x | 0); if (x * x + y * y * 1.4 <= R * R && dep[n] <= u + v + k + 14 && bay(X + x | 0, Y + y | 0) < Math.sin(p * Math.PI) * .75) dot(X + x, Y + y, puff, thin); } }
    if (it?.petal) for (let q = 0; q < 3; q++) { const p = (T * .1 + q / 3 + hash(o.id)) % 1, X = (o.x - o.y) * Q + CX + Math.sin(p * 7 + q * 2) * 8 + p * 10 - 3, Y = (o.x + o.y + 1) * Q / 2 + CY - 26 * (1 - p); const c = n => tone(n, C32(it.petal[o.c][1])); dot(X, Y, c, 1); dot(X + 1, Y, c, 1); }
  }
  enHana(); const mark = (o, c, t) => { const [w, d] = dimOf(o); for (let j = o.y * Q; j < (o.y + d) * Q; j++) for (let i = o.x * Q; i < (o.x + w) * Q; i++) { if (i < 0 || j < 0 || i >= GW * Q || j >= GD * Q) continue; const n = (((i + j) >> 1) + CY) * BW + i - j + CX; for (const m of [n - 1, n]) out[m] = mixC(out[m], c, t); } };
  const G = ghost(); if (G) for (const o of tomo(G)) if (isRoom(o)) o.aw = null; else if (isHeya(o)) o.ake = 0, o.mise = null, o.nuri = ''; if (G && isShi(G.o)) G.o.soi = soi(G.o); else if (G && ITEMS[G.o.t]?.hito) G.o.yose = yoseOf(G.o); else if (G && ITEMS[G.o.t]?.koya) G.o.yose = roomIn(G.o.x, G.o.y) ? 1 : 0; const thinG = G && !G.o.id ? .78 : 1; if (G) { const draft = G, inside9 = isRoom(draft.o) || !isHouse(draft.o) && roomIn(draft.o.x, draft.o.y); if (draft.o.t !== 'room' || !draft.ok) for (const o of tomo(draft)) mark(o, C32(draft.ok ? thinG < 1 ? '#fff6a8' : '#8dff7a' : '#ff4a3a'), .55); for (const o of tomo(draft)) stamp(sprite(o), o.x, o.y, (n, c, d, f) => { const q = nowC(c, f & 4 ? mixC(c, C32('#ffd76a'), .4) : shade(c, inside9 ? 9 : 0), inside9); const e = draft.ok ? q : mixC(q, C32('#ff4a3a'), .45); out[n] = thinG < 1 ? mixC(out[n], e, thinG) : e; }); }
  sg.putImageData(img, 0, 0, sight[0], sight[1], sight[2] - sight[0], sight[3] - sight[1]);
}
// 画面に大きく写す
const P = (x, y, k = 0) => [view.x + ((x - y) * Q + CX) * view.k, view.y + ((x + y) * Q / 2 - k + CY) * view.k];
// 庭の外: 山あいの温泉の村。空と山は画面に、地面と木は庭にくっつけて描く。昼夜・天気・大きさが変わったときだけ描き直す
// 昼と夜の絵を1まいずつ持ち、間の時間は2まいをかさねる。空には、朝やけと夕やけの絵もある
const skies = {}, lands = new Map(); let making = null;
const scene = k => ({ n: k === 'yoru', k, wx: wxNow, snow: snowL > 1 });
const tint = (sc, haze = 0) => h => { let c = typeof h === 'number' ? h : C32(h); if (haze) c = mixC(c, C32(sc.snow ? '#eef4fb' : sc.wx === 'sun' ? '#dcebd2' : '#cfdcdc'), sc.n ? haze * .3 : haze); if (sc.k === 'yuu') c = mixC(c, C32('#f08a8a'), .22); if (sc.k === 'asa') c = mixC(c, C32('#ffd2c4'), .2); if (sc.wx === 'thunder') c = mixC(c, C32('#8194b5'), .16); return sc.n ? mixC(dusk(c), C32('#1a2350'), .3) : c; };
const css = c => `rgb(${c & 255},${c >> 8 & 255},${c >> 16 & 255})`;
// 遠い山と近い山 [まん中の所, 高さ, ななめのきつさ]。見る向きごとに、ちがう山なみ
const YAMA = [[[[.1, .27, .62], [.3, .16, .5], [.62, .18, .5], [.86, .3, .6], [1.02, .2, .5]], [[-.02, .17, .4], [.2, .12, .36], [.45, .09, .3], [.74, .12, .36], [.98, .17, .4]]],
  [[[-.02, .24, .55], [.17, .33, .62], [.42, .2, .5], [.7, .17, .45], [.95, .23, .55]], [[.06, .12, .36], [.3, .15, .38], [.6, .1, .3], [.86, .15, .4]]],
  [[[.06, .18, .5], [.32, .22, .5], [.66, .2, .48], [.84, .27, .58], [1.05, .22, .5]], [[-.04, .14, .36], [.14, .16, .4], [.5, .08, .28], [.78, .16, .4], [1.02, .13, .36]]],
  [[[0, .3, .6], [.24, .2, .5], [.5, .15, .42], [.74, .22, .52], [.93, .32, .62]], [[.1, .15, .4], [.36, .11, .34], [.66, .13, .36], [.9, .13, .38], [1.06, .16, .4]]]];
function backdrop(kind) {
  const k = 2, w = Math.ceil(W / k), h = Math.ceil(H / k), sc = scene(kind), key = [w, h, muki, sc.wx, sc.snow].join(), at = kind + muki; if (skies[at]?.key === key) return skies[at].c; const sky = skies[at]?.c || document.createElement('canvas'); skies[at] = { key, c: sky }; sky.width = w; sky.height = h; const g = sky.getContext('2d'), n = sc.n, T = tint(sc), clear = sc.wx === 'sun', warmA = clear && { yuu: ['#a9a4e6', '#dfaed8', '#ffbdb0', '#ffdfae'], asa: ['#8fc4ee', '#bcd6f0', '#f7d3d3', '#ffe6c8'] }[kind], A = warmA ? warmA : n ? clear ? ['#22306f', '#2b3f88', '#3956a3', '#4c72bd'] : ['#2e3d6e', '#374980', '#445a93', '#556ea6'] : { sun: ['#6cc8f2', '#8ad6f6', '#abe4f8', '#cdf1f6'], cloud: ['#a3bccd', '#b6cbd8', '#c9d9e2', '#dce7ea'], rain: ['#8fa9bf', '#a2b9cb', '#b6c9d6', '#cbd9e0'], thunder: ['#74879f', '#8697ae', '#9babbe', '#b2c0cc'], snow: ['#b3c5d8', '#c3d2e2', '#d4e0ec', '#e6eef5'], blizz: ['#97a5b6', '#a6b3c1', '#b7c2ce', '#cbd3dc'] }[sc.wx], base = h * .46;
  A.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, Math.floor(base * .24 * i), w, h); }); for (let i = 1; i < 4; i++) { g.fillStyle = A[i]; for (let x = 0; x < w; x += 4) g.fillRect(x, Math.floor(base * .24 * i) - 2, 2, 2); }
  if (n && clear) {
    for (let i = 0; i < 200; i++) { const x = hash(i) * w | 0, y = hash(i, 1) * base | 0; g.fillStyle = i % 5 ? '#9fb2f2' : '#fff6cf'; g.fillRect(x, y, 1 + (i % 3 === 0), 1 + (i % 3 === 0)); if (i % 17 === 0) { g.fillStyle = '#fff6cf'; g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5); } }
    const mx = w * [.3, .66, .16, .8][muki] | 0, my = Math.max(24, h * .13 | 0), disc = (R, c) => { g.fillStyle = c; for (let y = -R; y <= R; y++) { const q = Math.sqrt(R * R - y * y) | 0; g.fillRect(mx - q, my + y, q * 2 + 1, 1); } }; disc(23, '#33468f'); disc(19, '#4b62ae'); disc(14, '#fff3c4'); g.fillStyle = '#ecd99a'; for (const [x, y, a, b] of [[-6, -4, 5, 4], [4, 2, 4, 3], [-3, 6, 4, 2], [3, -7, 2, 2]]) g.fillRect(mx + x, my + y, a, b);
  }
  if (warmA) { const X = w * ((kind === 'yuu' ? .5 : .46) + [0, -.16, .2, .08][muki]) | 0, Y = base * .86 | 0; for (const [R, c] of [[26, kind === 'yuu' ? '#ffb07a' : '#ffeccb'], [18, kind === 'yuu' ? '#ffe08a' : '#fffbe6']]) { g.fillStyle = c; for (let y = -R; y <= R; y++) { const q = Math.sqrt(R * R - y * y) | 0; g.fillRect(X - q, Y + y, q * 2 + 1, 1); } } }
  const CL = warmA ? kind === 'yuu' ? ['#d98fae', '#ffc4b0'] : ['#f6cfd0', '#fff3ea'] : clear ? n ? ['#3f58a4', '#5270bd'] : ['#d6eefb', '#ffffff'] : n ? ['#46588c', '#5b70a8'] : { cloud: ['#c3d0da', '#eef3f6'], rain: ['#9fb0c0', '#cdd8e0'], thunder: ['#77869c', '#a3b0c2'], snow: ['#c8d5e3', '#f3f7fb'], blizz: ['#8f9db0', '#bac5d1'] }[sc.wx], cloud = (x, y, z) => { for (const [c, dy] of [[CL[0], 3], [CL[1], 0]]) { g.fillStyle = c; for (const [a, b, r] of [[0, 0, 7], [11, -5, 10], [24, -2, 9], [35, 1, 6]]) for (let q = -r; q <= 3; q++) { const e = Math.sqrt(r * r - Math.min(q, 0) ** 2) * 1.5 | 0; g.fillRect(x + (a - e) * z | 0, y + (b + q + dy) * z | 0, e * 2 * z | 0, Math.ceil(z)); } } };
  const cx = x => ((x + muki * .27) % 1.06) * w; cloud(cx(.15), h * .13, 1); cloud(cx(.7), h * .16, 1.3); cloud(cx(.9), h * .27, .9); if (!n) cloud(cx(.34), h * .08, .8); if (!clear) for (let i = 0; i < 9; i++) cloud(w * (i / 8.5 - .06 + hash(i, 61) * .05), h * (.03 + hash(i, 62) * .13), 1.5 + hash(i, 63) * .9);
  // 遠い山。山の形は、とがった所を何枚か重ねる
  const ridge = (l, y0, col, hi, snow) => { for (let x = 0; x < w; x++) { let t = 1e9, s = 0; for (const [px, ph, sl] of l) { const v = y0 - ph * h + Math.abs(x - px * w) * sl + (hash(x >> 2, px * 99 | 0) * 3 | 0); if (v < t) { t = v; s = x < px * w ? 1 : 0; if (snow) s |= v < y0 - ph * h + (sc.snow ? 70 : 9) + hash(x >> 1, 4) * (sc.snow ? 40 : 6) ? 2 : 0; } } t |= 0; if (t > y0) t = y0 | 0; g.fillStyle = s & 1 ? hi : col; g.fillRect(x, t, 1, h - t); if (s & 2) { g.fillStyle = css(T(s & 1 || !sc.snow ? '#ffffff' : '#dbe6f2')); g.fillRect(x, t, 1, sc.snow ? 60 : Math.max(2, 10 - (t - (y0 - .3 * h)) * .4)); } } };
  ridge(YAMA[muki][0], base, css(T('#9dbfdd')), css(T('#b3d0e8')), true);
  ridge(YAMA[muki][1], base + h * .02, css(T('#8bbdb0')), css(T('#9ccabb')));
  // 近い森。木のてっぺんがならぶ
  const wood = (y0, amp, s, a, b) => { if (sc.snow) { a = '#b9cfd6'; b = '#c9dbe2'; } for (let x = -4; x < w + 4; x += 5) { const y = y0 - Math.sin(x / 47 + s) * amp - Math.sin(x / 19 + s * 3) * amp * .4 | 0, q = 8 + hash(x, s) * 7 | 0; g.fillStyle = css(T(hash(x, s, 2) > .5 ? a : b)); for (let t = 0; t < q; t++) g.fillRect(x - (t >> 1), y - q + t, (t >> 1) * 2 + 2, 1); g.fillRect(x - 4, y, 9, h); } };
  wood(base + h * .035, h * .014, 1, '#7fb78e', '#8cc299');
  // 村: 小さな屋根と湯けむり。夜は窓に明かり
  const town = (cx, cy, l) => { for (const [x, y, z, c] of l) { const X = cx + x | 0, Y = cy + y | 0; g.fillStyle = css(T('#f3e6cb')); g.fillRect(X, Y, z, 6); g.fillStyle = css(T(sc.snow ? '#f2f7fd' : c)); for (let q = 0; q < 5; q++) g.fillRect(X - 3 + q, Y - 1 - q, z + 6 - q * 2, 1); g.fillStyle = n ? '#ffd76a' : css(T('#8f7a68')); for (let q = 2; q < z - 2; q += 4) g.fillRect(X + q, Y + 2, 2, 2); } for (const [x, y] of l.slice(0, 3)) for (let q = 0; q < 9; q++) { g.fillStyle = n ? 'rgba(200,212,255,.35)' : 'rgba(255,255,255,.75)'; const e = 2 + q / 3; g.fillRect(cx + x + 6 + Math.sin(q * .9 + x) * 3 | 0, cy + y - 9 - q * 3 | 0, e * 2 | 0, e | 0); } };
  const V = [[0, 0, 15, '#6f86b0'], [22, 4, 12, '#c98a6a'], [41, -2, 17, '#6f9a86'], [10, 11, 13, '#8a7fae'], [33, 12, 14, '#6f86b0'], [54, 9, 12, '#c98a6a']];
  const town1 = x => town(x, base - h * .015, V), town2 = x => town(x, base - h * .02, V.map(([x, y, z, c], i) => [70 - x, y, z, V[(i + 2) % 6][3]])); if (muki === 0) { town1(Math.max(6, w * .035)); town2(w * .94 - 50); } else if (muki === 1) town1(w * .9 - 60); else if (muki === 3) town2(Math.max(8, w * .05));   // 村は、見る向きで、見える所がちがう
  wood(base + h * .095, h * .01, 4, '#6fae7c', '#7cb987'); for (let y = base + h * .13, q = 5; y < h + 14; y += 13, q++) wood(y, 2, q, '#77b684', '#83bf8f');
  return sky;
}
const WILD = {
  sugi: v => { v.cyl(8, 8, 0, 1.8, 9, '#7d5a44'); [[8, 7.5, 15], [17, 6.3, 14], [26, 5, 13], [35, 3.6, 13]].forEach(([k, R, t], q) => v.cyl(7.5, 7.5, k, R, t, (i, j, z) => hash(i >> 1, j >> 1, z >> 1) > .62 ? '#7cbc84' : '#5fa56f', .8)); },
  maru: v => { v.cyl(8, 8, 0, 1.6, 12, '#8a6248'); [[8, 8, 20, 8], [4, 11, 16, 5], [12, 6, 17, 5.5], [8, 8, 27, 5]].forEach(([i, j, k, R], n) => v.ball(i, j, k, R, (a, b, c) => hash(a >> 1, b >> 1, c >> 1) > .55 ? '#93cf7e' : '#7abd6c')); },
  yabu: v => { [[5, 6, 4], [11, 7, 4.6], [8, 11, 4]].forEach(([i, j, R]) => v.ball(i, j, 2, R, (a, b, c) => hash(a >> 1, b >> 1, c) > .6 ? '#9bd483' : '#7fbf70')); },
  ishi: v => { v.ball(8, 8, 1, 5, M.rock(0), 4); v.ball(12, 11, 0, 3, M.rock(1)); },
  toro: v => lantern(v, 8, 8),
};
const stream = j => Math.sin(j / 3.1) * .9 + Math.sin(j / 1.3) * .25;
// 地面と木の絵は大きいので、少しずつ作れるようにしておく。夜の分は、昼のうちに作って待つ
// 庭の外の絵は、見る向きごとにちがう。今の向きと、次にまわした時の向き(next)の分を、先に作っておく
const facing = next => { const g = getNav().gate; return !next ? { m: muki, w: GW, d: GD, cx: CX, gate: g } : { m: (muki + 1) % 4, w: GD, d: GW, cx: GW * Q + 72, gate: g && { s: (g.s + 1) % 4, a: g.s % 2 ? g.a : GW - g.b, b: g.s % 2 ? g.b : GW - g.a, road: g.road } }; };
const landKeyOf = (kind, v) => { const sc = scene('hiru'); return [kind, W, H, v.m, v.w, v.d, sc.wx === 'thunder', sc.wx === 'sun', sc.wx === 'blizz', sc.snow, JSON.stringify(v.gate)].join(); };
function scenery(kind) { const v = facing(), key = landKeyOf(kind, v); if (lands.has(key)) return lands.get(key); const j = making?.key === key ? making : { it: drawLand(kind, key, v) }; if (j === making) making = null; while (!j.it.next().done); return lands.get(key); }
function landSoon(ms) { if (ptr.size) return; const now = nightT > 0 ? 'yoru' : 'hiru', l = [...(S.toki === 'auto' ? [[now === 'hiru' ? 'yoru' : 'hiru', facing()]] : []), [now, facing(1)]].map(([k, v]) => [k, landKeyOf(k, v), v]).find(q => !lands.has(q[1])); if (!l) return; if (making?.key !== l[1]) making = { key: l[1], it: drawLand(...l) }; const t = performance.now(); while (performance.now() - t < ms) if (making.it.next().done) { making = null; return; } }
function* drawLand(kind, key, { m: muki, w: GW, d: GD, cx: CX, gate }) {   // 作っているとちゅうで向きがかわってもよいように、向きと広さは、もらった値だけを使う
  const sc = scene(kind), land = document.createElement('canvas');
  const cx = CX + (GW - GD) * Q / 2, cy = CY + (GW + GD) * Q / 4, r = (GW + GD) * 7.2, z = 2 * kMin(), ex = Math.min(1400, Math.ceil(W / z + r + 24)), up = Math.min(900, Math.ceil(H / z + r * .6 + 60)), dn = Math.min(1000, Math.ceil(H / z + r * .75 + 24)), w = ex * 2, h = up + dn, LX = Math.round(cx - ex), LY = Math.round(cy - up); land.width = w; land.height = h;
  const g = land.getContext('2d'), im = g.createImageData(w, h), px = new Uint32Array(im.data.buffer), T = tint(sc, .3), B = gate?.s > 1 ? 5 : 3, m = -B * Q, I1 = GW * Q, J1 = GD * Q, G = (sc.snow ? ['#ecf3fb', '#f4f9fe', '#d9e6f3', '#ffffff'] : ['#a9d584', '#b4dc8f', '#9ccb79', '#c6e6a4']).map(T), P2 = (sc.snow ? ['#e2e0dc', '#f3f4f5', '#cfccc8'] : ['#ddd2ba', '#e9e0cb', '#c4b799']).map(T), WA = ['#8fd3ea', '#a8e0f2', '#dff6fc'].map(sc.n ? h => mixC(T(h), C32('#4f86e0'), .4) : T), BK = ['#b3aca0', '#cfc8ba'].map(T), D = T(sc.snow ? '#bccfe4' : '#8db86f'), cap = s => { if (!sc.snow) return s.col; const c = new Uint32Array(s.col), m = C32('#f2f8ff'); for (let i = s.w; i < c.length - s.w; i++) { const e = s.dep[i + s.w] - s.dep[i], up = s.dep[i] - s.dep[i - s.w], a = e > 0 && e < 5; if (c[i] && (a || s.col[i - s.w] && up > 0 && up < 5) && !(s.flg[i] & 7)) c[i] = mixC(c[i], a ? m : C32('#dbe8f6'), .9); } return c; }, lampAt = [];
  if (gate) for (const q of [2.2, 6.2, 10.2]) if (gate.s < 2 || q < B) lampAt.push([[gate.b + 1.1, GD + q], [GW + q, gate.a - 1.1], [gate.b + 1.1, 1 - q], [1 - q, gate.a - 1.1]][gate.s]);
  const glowL = lampAt.map(([x, y]) => [x * Q, y * Q]), hot = C32('#ffc46a'), rs = (1 + muki) % 4, [w0, d0] = muki & 1 ? [GD, GW] : [GW, GD], river = 7.5, inRiver = (a, b) => rs === 1 ? a - GW - river - stream(b) : rs === 0 ? b - GD - river - stream(a) : 99;   // 川は、向き0の右手前がわ。うしろにまわった時は、山のかげで見えない
  for (let Y = 0; Y < h; Y++) { if (Y % 16 === 0) yield; const s = (Y + LY - CY - 16) * 2; if (s < 2 * m) continue; for (let X = 0; X < w; X++) {
    const t = X + LX - CX, i = (s + t) >> 1, j = (s - t) >> 1; if (i < m || j < m) continue; if (i >= 0 && j >= 0 && i < I1 && j < J1) continue;
    const a = i / Q, b = j / Q, n1 = hash(i >> 1, j >> 1, 3); let onWay = false, c = n1 > .965 ? G[3] : n1 < .05 ? G[2] : hash(i >> 5, j >> 5, 9) > .5 ? G[0] : G[1];
    const ar = Math.abs(inRiver(a, b)); if (ar < 1.5) c = ar > 1.18 ? BK[hash(i >> 2, j >> 2) > .5 ? 1 : 0] : hash(i >> 1, j >> 3, 5) > .9 ? WA[2] : hash(i >> 2, j >> 2, 6) > .6 ? WA[1] : WA[0];
    if (gate) { const f = gate.s, u = f % 2 ? b : a, v = [b - GD, a - GW, -b, -a][f], e = (hash((f % 2 ? i : j) >> 2, 7) - .5) * .28; if (v >= 0 && u > gate.a - .15 + e && u < gate.b + .15 + e) { onWay = true; const bridge = ar < 1.7; c = bridge ? (((f % 2 ? i : j) >> 2) % 2 ? C32('#c99a66') : C32('#b98855')) : n1 > .9 ? P2[1] : n1 < .1 ? P2[2] : P2[0]; if (bridge) c = T(c); else if (v < .75) c = v % .38 < .08 ? BK[0] : BK[1]; } }
    if (i < I1 + 14 && j < J1 + 14 && (i >= I1 && j > 4 || j >= J1 && i > 4)) c = mixC(c, onWay ? BK[0] : D, onWay ? .35 : .75);                // 庭の台の影
    if (i - m < 5 || j - m < 5) c = G[2];
    if (sc.n) for (const [p, q] of glowL) { const d = 1 - Math.hypot(i - p, j - q) / 46; if (d > 0) c = mixC(c, hot, Math.floor(d * 5 + bay(X, Y)) / 5 * .55); }
    px[Y * w + X] = c;
  } }
  yield; g.putImageData(im, 0, 0); yield;
  // 木と石。庭より後ろにだけ重なるように、手前は庭からはなして置く
  const bake = {}; for (const k in WILD) { const v = new Vox(1, 1, 0, 56); WILD[k](v); const s = v.render(), c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const q = c.getContext('2d'), d = q.createImageData(s.w, s.h), o = new Uint32Array(d.data.buffer), f = k === 'toro' ? tint(sc, .1) : T; const sc1 = cap(s); for (let i = 0; i < s.col.length; i++) if (s.col[i]) o[i] = sc.n && s.flg[i] & 4 ? C32('#ffd76a') : f(sc1[i]); q.putImageData(d, 0, 0); bake[k] = [c, s]; yield; }
  // 近所の宿
  const R0 = w0 + river, homes = [[R0 + 3.4, 1, 'main', 5, 4, 2, 0], [R0 + 5, 8.5, 'miyage', 4, 3, 1, 4], [R0 + 3.6, 15, 'kyaku', 4, 3, 2, 2], [R0 + 11, 3, 'meshi', 4, 3, 1, 1]]; if (gate) { const a0 = !(gate.s % 2 ? muki === 1 || muki === 2 : muki > 1) ? gate.a : (gate.s % 2 ? GD : GW) - gate.b, b0 = a0 + gate.b - gate.a; homes.push(...(gate.s + 4 - muki) % 4 ? [[2, d0 + 8, 'kyaku', 4, 3, 1, 3], [9, d0 + 9, 'meshi', 5, 4, 2, 1]] : [[b0 + 3.2, d0 + 7.5, 'miyage', 4, 3, 1, 4], [b0 + 2.6, d0 + 13, 'main', 5, 4, 2, 0], [a0 - 7, d0 + 5, 'kyaku', 4, 3, 1, 2]]); }
  homes.forEach((h, n) => { h[7] = n % 3 === 1 ? 1 : 0; }); homes.push([-12, 2, 'miyage', 4, 3, 1, 3, 3], [-13.5, 9, 'kyaku', 4, 3, 2, 2, 3], [-19, 4, 'main', 5, 4, 2, 0, 3], [3, -11, 'meshi', 4, 3, 1, 4, 2], [10, -12.5, 'main', 5, 4, 2, 0, 2], [5, -18, 'kyaku', 4, 3, 1, 1, 2]);   // 向き0の時の所で決めて、今の向きへまわす。うしろのがけの向こうになる家は、かかない
  for (const [n, h] of homes.entries()) { const o = turned({ t: 'house', x: h[0], y: h[1], w: h[3], d: h[4], r: h[7] }, muki, w0, d0); Object.assign(h, [o.x, o.y, h[2], o.w, o.d, h[5], h[6], o.r]); if (h[0] < 0 || h[1] < 0) h[0] = -99; }
  for (const [n, [x, , st, W1, D1, fl, roof, r]] of homes.entries()) { if (x < -90) continue; yield; const s = houseVox({ t: 'house', w: W1, d: D1, st, fl, roof, r, c: n % 5 }).render(), c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const q = c.getContext('2d'), d = q.createImageData(s.w, s.h), o = new Uint32Array(d.data.buffer); const sc1 = cap(s); for (let i = 0; i < s.col.length; i++) if (s.col[i]) o[i] = sc.n && s.flg[i] & 4 ? C32('#ffd76a') : T(sc1[i]); q.putImageData(d, 0, 0); bake['h' + n] = [c, s]; }
  const inHome = (a, b) => homes.some(([x, y, , w1, d1]) => a > x - 1.6 && a < x + w1 + .6 && b > y - 1.6 && b < y + d1 + .6);
  const l = lampAt.map(([x, y]) => [x - .5, y - .5, 'toro']).concat(homes.map(([x, y], n) => [x, y, 'h' + n]).filter(q => q[0] > -90)), far = Math.ceil(Math.max(ex * 2, dn * 2) / Q) + 4;
  for (let y = -B; y < far; y++) for (let x = -B; x < far; x++) {
    const [e, f] = turnXY(x, y, (4 - muki) % 4, GW - 1, GD - 1), a = x + hash(e, f, 21) * .6, b = y + hash(e, f, 22) * .6, q = hash(e, f, 23), back = x < -1 || y < -1, dist = Math.max(a - GW, b - GD); if (x >= -1 && y >= -1 && x <= GW && y <= GD) continue;
    const X = (a - b) * Q + CX - LX, Y = (a + b) * Q / 2 + CY + 16 - LY; if (X < -30 || X > w + 30 || Y < -10 || Y > h + 60) continue; if (Math.abs(inRiver(a + .5, b + .5)) < 2.2 || inHome(a, b)) continue; if (gate) { const u = gate.s % 2 ? b : a; if (u > gate.a - 2.4 && u < gate.b + 1.6 && [b > GD - 1, a > GW - 1, b < 0, a < 0][gate.s]) continue; }
    if (back && (x === -B || y === -B || q < .2)) { if (q < (Math.max(a, b) > Math.max(GW, GD) - 2 ? .3 : .66)) l.push([a, b, q < .2 || q > .42 ? 'sugi' : q < .34 ? 'maru' : 'yabu']); continue; }
    if (back ? q < .1 : dist > 4.5 && q < Math.min(.34, .06 + (dist - 4.5) * .025)) { const z = hash(e, f, 24); l.push([a, b, z < .4 ? 'sugi' : z < .7 ? 'maru' : z < .9 ? 'yabu' : 'ishi']); } else if (!back && dist > 1.4 && q > .955) l.push([a, b, q > .985 ? 'ishi' : 'yabu']);
  }
  yield; const front = q => q[0] + q[1] + (q[2][0] === 'h' ? (homes[q[2][1]][3] + homes[q[2][1]][4]) / 2 : .5); l.sort((p, q) => front(p) - front(q)); let done = 0; for (const [x, y, k] of l) { if (++done % 40 === 0) yield; const [c, s] = bake[k], X = Math.round((x - y) * Q) + CX - LX, Y = Math.round((x + y) * Q / 2) + CY + 16 - LY; if (sc.wx === 'blizz' && (k === 'sugi' || k === 'maru')) { g.setTransform(1, 0, .2, 1, X, Y); g.drawImage(c, -s.ox, -s.oy); g.setTransform(1, 0, 0, 1, 0, 0); } else g.drawImage(c, X - s.ox, Y - s.oy); }
  lands.set(key, { c: land, LX, LY }); const keep = [...['hiru', 'yoru'].map(k => landKeyOf(k, facing())), landKeyOf(nightT > 0 ? 'yoru' : 'hiru', facing(1)), key]; for (const [k, l] of lands) if (!keep.includes(k)) { l.c.width = l.c.height = 0; lands.delete(k); }
}
// 雨と雪は画面にうすくちらすだけ。内湯の上にはふらせない
function falling(g, w, h, ox, oy, k) {
  if (!rainy() && !snowy()) return; const z = Math.max(2, Math.round(k)), of = (d, c) => css(mixC(C32(d), C32(c), nightT)), cA = of('#ffffff', '#c9d8ff'), cB = of('#7fb0da', '#7f98d6'), cC = of(wxNow === 'blizz' ? '#86a3c4' : '#9fbcdc', '#b9cbff'), dryAt = (x, y) => { const a = (x - ox) / k | 0, b = (y - oy) / k | 0; return a >= 0 && b >= 0 && a < BW && b < BH && (lvl[b * BW + a] === 9 || flg[b * BW + a] & F.dry); }, put = (x, y, a, b, c) => { if (!dryAt(x, y) && !dryAt(x + a, y + b)) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), a, b); } }, N = Math.min({ rain: 150, thunder: 260, snow: 170, blizz: 420 }[wxNow], w * h / (wxNow === 'blizz' ? 1500 : 2600) | 0), big = wxNow === 'thunder', T = clock;
  for (let q = 0; q < N; q++) { const a = hash(q, 51), b = hash(q, 52), c = hash(q, 53);
    if (rainy()) { const v = (big ? 900 : 620) * (.85 + c * .3), y = (b * h + T * v) % (h + 60) - 40, x = (a * (w + 200) - (y + 40) * (big ? .22 : .1) + 90) % (w + 60), l = (big ? 4 : 3) + (q % 2); for (let e = 0; e < l; e++) put(x - e * -(big ? 1 : .5) * z * .9, y - e * z * 2, z, z * 2, e === 0 ? cA : cB); }
    else { const f = wxNow === 'blizz', v = (f ? 230 : 55) * (.7 + c * .6), y = (b * h + T * v) % (h + 20) - 10, x = ((a * w + (f ? -T * 560 * (.7 + c * .5) : Math.sin(T * 1.2 + q) * 16)) % w + w) % w, r = q % 4 ? z : z * 2, col = q % 2 ? '#ffffff' : cC; if (f && q % 5 < 2) for (let e = 0; e < 4 + q % 3; e++) put(x + e * z * 3, y - e * z, z * 3, z, col); else put(x, y, r, r, col); } }
}
// 遠くのいなずま: 山の向こうで細く1回だけ光って、すうっと消える
function farBolt(g) {
  if (!bolt) return; const t = clock - bolt.t; if (t > .8) { bolt = null; return; } g.globalAlpha = Math.min(1, t / .12) * (1 - t / .8) * .85; g.fillStyle = '#fff3b8'; let x = W * bolt.x; const y0 = H * .1, y1 = H * .3; for (let y = y0, q = 0; y < y1; y += 6, q++) { const e = (hash(q, bolt.s) - .5) * 16; g.fillRect(Math.round(Math.min(x, x + e)), Math.round(y), Math.abs(e) + 3, 3); x += e; g.fillRect(Math.round(x), Math.round(y), 3, 6); } g.globalAlpha = 1;
}
// 重ねる絵と、そのこさ。朝やけと夕やけは、空だけ別の絵で、地面には色をかける
const skyNow = () => [...(nightT < 1 ? [['hiru', 1]] : []), ...(eveT ? [['yuu', eveT]] : []), ...(asaT ? [['asa', asaT]] : []), ...(nightT > 0 ? [['yoru', nightT]] : [])];
function drawSky(g, x, y, z) { for (const [k, a] of skyNow()) { const c = backdrop(k); g.globalAlpha = a; g.drawImage(c, x, y, c.width * z, c.height * z); } g.globalAlpha = 1; }
function drawBack(g, ox, oy, k) {
  for (const [q, a] of [...(nightT < 1 ? [['hiru', 1]] : []), ...(nightT > 0 ? [['yoru', nightT]] : [])]) { const { c, LX, LY } = scenery(q); g.globalAlpha = a; g.drawImage(c, ox + LX * k, oy + LY * k, c.width * k, c.height * k); } g.globalAlpha = 1;
  if (eveT || asaT) { const m = glowOn(WHITE, eveT, asaT); g.globalCompositeOperation = 'multiply'; g.fillStyle = css(m); g.fillRect(-60, -60, 9999, 9999); g.globalCompositeOperation = 'source-over'; }
}
const corners = (a, b, c, d, pick = 15) => [[a, b, 0, -1], [c, b, 1, 0], [c, d, 0, 1], [a, d, -1, 0]].filter((_, i) => pick >> i & 1).map(([x, y, u, v]) => { const p = P(x, y); return { x, y, v, p: [p[0] + u * 19, p[1] + v * 19] }; });
const handles = () => { if (draft || gdraft) return []; if (garden) return corners(0, 0, GW, GD, 14); return sel && sized(sel) ? [...corners(...rectOf(sel)), ...knobs(sel)] : []; };
// 部屋の入口と出口をかべにそって動かす、青い取っ手。のれんの上に出す
const knobs = o => isRoom(o) ? doorsOf(o).flatMap((s, i) => { const k = o.aw?.kesu.includes(i) && o.de.find(q => q.s === s && S.objs.some(a => a.ake && a.x === q.x + SOTO4[s][0] && a.y === q.y + SOTO4[s][1])); if (o.aw?.kesu.includes(i) && !k && !kari()) return []; const t = (k && mode !== 'door' ? k[s % 2 ? 'y' : 'x'] - (s % 2 ? o.y : o.x) : doorAt(o, s)) + 1, x = s % 2 ? s === 1 ? o.x + o.w : o.x : o.x + t, y = s % 2 ? o.y + t : s === 0 ? o.y + o.d : o.y; return { door: i ? 'p2' : 'p1', s, x, y, p: P(x, y, 50) }; }) : [];
function badge(n, x, y) { const g = ctx, t = String(n); g.font = '20px "DotGothic16", monospace'; const w = 16 + t.length * 11, h = 28; x = Math.round(Math.max(2, Math.min(W - w - 2, x - w / 2))); y = Math.round(y - h / 2); g.fillStyle = '#3b2447'; g.fillRect(x, y - 3, w, h + 6); g.fillRect(x - 3, y, w + 6, h); g.fillStyle = '#ffe14d'; g.fillRect(x, y, w, h); g.fillStyle = '#3b2447'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 2, y + h / 2 + 1); g.fillText(t, x + w / 2 + .6, y + h / 2 + 1); }
// マス数は、かならず囲みの外側に書く(置き場をかくさない)
function sizes([a, b, c, d], r) { const u = P((a + c) / 2, r === 2 ? d : b), v = P(r === 3 ? c : a, (b + d) / 2); badge(c - a, u[0] + (r === 2 ? -24 : 24), u[1] + (r === 2 ? 26 : -24)); badge(d - b, v[0] + (r === 3 ? 24 : -24), v[1] + (r === 3 ? 26 : -24)); }
function label(t, x, y, bg = '#fff', fg = '#3b2447', fs = 18) { const g = ctx; g.font = fs + 'px "DotGothic16", monospace'; const w = Math.ceil(g.measureText(t).width) + fs + 2, h = fs + 12 - (18 - fs); x = Math.max(4, Math.min(W - w - 4, Math.round(x - w / 2))); y = Math.round(y); g.fillStyle = '#3b2447'; g.fillRect(x, y - 3, w, h + 6); g.fillRect(x - 3, y, w + 6, h); g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 2, y + h / 2 + 1); g.fillText(t, x + w / 2 + .6, y + h / 2 + 1); }
const MC = { o: '#33263f', r: '#ff5a6e', w: '#ffffff', b: '#5cc4f5', y: '#ffe14d', n: '#dcaeff', k: '#33563f' };
const MOOD = {
  hana: ['...ooo...', '..orrro..', '.oorrroo.', 'orrryrrro', 'orryyyrro', '.oorrroo.', '.orroorro', '.orro.oro', '..oo...o.'],
  odoroki: ['..oooooo..', '..orrrro..', '..orrrro..', '..orrrro..', '..orrrro..', '...orro...', '...orro...', '...oooo...', '..orrrro..', '..orrrro..', '..oooooo..'],
  awa: ['.....ooo.', '.ooo.owwo', 'owwwoowwo', 'owwbwoooo', 'owbbwo.oo', '.ooooowwo', '....ooooo'], moya: ['...ooo...', '..owwwoo.', '.owwwwwwo', 'owwwbbwwo', 'owwbwwbwo', '.ooooooo.', '..b..b...', '...b..b..'],
  tama: ['.oooo....o.', 'orrrro..oy.', 'orrrro.....', 'orrrro.oo..', '.orrrowwwo.', '..ooo.owwo.', '..nn...oo..', '..nn.......'],
  bolt: ['....oooo.', '...oyyyo.', '..oyyyo..', '.oyyyoo..', 'oyyyyyyo.', '.ooyyyo..', '..oyyo...', '.oyyo....', '.ooo.....'], flake: ['...obo...', '.o.obo.o.', 'obooboobo', '.obbbbbo.', 'bbbbwbbbb', '.obbbbbo.', 'obooboobo', '.o.obo.o.', '...obo...'],
  heart: ['.ooo.ooo.', 'orrrorrro', 'orwrrrrro', 'orrrrrrro', '.orrrrro.', '..orrro..', '...oro...', '....o....'], note: ['....oooo.', '....onnno', '....onoon', '....ono.o', '.oooono..', 'onnnnno..', 'onnnno...', '.oooo....'],
  sweat: ['...o...', '..obo..', '..obo..', '.obbbo.', 'obwbbbo', 'obwbbbo', '.obbbo.', '..ooo..'], sleep: ['oooooooo', 'oyyyyyyo', 'ooooyyoo', '..oyyo..', '.oyyo...', 'oyyooooo', 'oyyyyyyo', 'oooooooo'],
  shine: ['....o....', '...oyo...', '...oyo...', '.ooyyyoo.', 'oyyywyyyo', '.ooyyyoo.', '...oyo...', '...oyo...', '....o....'], ask: ['.ooooo.', 'obbbbbo', 'obooobo', '.o.obbo', '..obbo.', '..oboo.', '...o...', '..obo..', '...o...'],
  food: ['...ooo...', '..owwwo..', '.owwwwwo.', '.owwwwwo.', 'owwkkkwwo', 'owwkkkwwo', '.ooooooo.'],
};
// 指の動きのお手本: ことばのかわりに、なぞり方を見せる
const HAND = ['....oo......', '...owwo.....', '...owwo.....', '...owwo.....', '...owwooo...', '...owwowwoo.', '.ooowwowwowo', 'owwowwwwwwwo', 'owwwwwwwwwwo', '.owwwwwwwwwo', '..owwwwwwwwo', '..owwwwwwwo.', '...owwwwwwo.', '...oooooooo.'];
const handAt = (g, x, y, z = 4) => HAND.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { g.fillStyle = r[i] === 'o' ? '#3b2447' : '#ffffff'; g.fillRect(Math.round(x) + (i - 5) * z, Math.round(y) + j * z, z, z); } });
function demoFloor(g) {
  if (!coachFloor || !tool || tool.k === 'oku' || ptr.size || watch) return; const t = clock - coachFloor; if (t > 5.6) { coachFloor = 0; return; } const f = free(), [a, b] = cell(W / 2, (f[0] + f[1]) / 2), p = Math.min(1, t % 2.8 / 1.6) * 3;
  for (let q = 0; q <= Math.min(3, p); q++) { const l = [[a - 2 + q, b], [a - 1 + q, b], [a - 1 + q, b + 1], [a - 2 + q, b + 1]].map(q => P(...q)); g.beginPath(); l.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = 'rgba(255,225,77,.75)'; g.fill(); g.strokeStyle = '#3b2447'; g.lineWidth = 2; g.stroke(); } const e = P(a - 1.5 + p, b + .5); handAt(g, e[0], e[1]);
}
// カードをえらんだあと: 置ける所を光らせて、庭をおす手を見せる
function demoOku(g) {
  if (!coachFloor && !shiOku() || tool?.k !== 'oku' || sel || ptr.size || watch || !okCells || okCells.length !== GW * GD) return; const t = clock - coachFloor; if (t > 7 && !shiOku()) { coachFloor = 0; return; }
  const f = free(), M = [W / 2, (f[0] + f[1]) / 2]; let m = 1e9, e = null; g.beginPath(); okCells.forEach((v, i) => { if (!v) return; const x = i % GW, y = i / GW | 0; [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].forEach((q, n) => { const p = P(...q); n ? g.lineTo(...p) : g.moveTo(...p); }); g.closePath(); const c = P(x + .5, y + .5), l = Math.hypot(c[0] - M[0], c[1] - M[1]); if (l < m) { m = l; e = c; } });
  g.fillStyle = `rgba(255,244,130,${(.3 + Math.sin(t * 4) * .14) * (shiOku() ? 1 : Math.min(1, (7 - t) * 2))})`; g.fill(); if (t > 7 || !e || e[0] < 0 || e[0] > W || e[1] < f[0] || e[1] > f[1]) return; const u = t % 1.5; if (u > .55 && u < 1.1) ring(g, e[0], e[1], 1, 14 + (u - .55) * 40, 4); handAt(g, e[0], e[1] + (u < .5 ? 22 * (1 - u * 2) : u > 1 ? (u - 1) * 44 : 0));
}
function demo(g) {                                 // 角を引っぱると大きさが変わることを、はじめの1回だけ見せる
  if (!coach || !sel || !sized(sel) || draft || ptr.size || watch) return; const t = clock - coach; if (t > 7) { coach = 0; return; }
  const p = Math.min(1, t % 2.4 / 1.4), h = handles().find(q => q.x === sel.x + sel.w && q.y === sel.y + sel.d); if (!h) return; const e = P(h.x + p * 1.6, h.y + p * 1.6), hx = e[0], hy = e[1] + 14, z = 4;
  handAt(g, hx, hy, z);
}
function render() {
  paintFrame(); landSoon(3); const g = ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false; const vx = Math.round(view.x * dpr) / dpr, vy = Math.round(view.y * dpr) / dpr; drawSky(g, 0, 0, 2); farBolt(g); g.imageSmoothingEnabled = ph && view.k < .6; drawBack(g, vx, vy, view.k); g.drawImage(small, vx, vy, BW * view.k, BH * view.k); g.imageSmoothingEnabled = false; falling(g, W, H, vx, vy, view.k);
  const G = ghost(), o = G?.o || sel;
  if (o) {
    const l = G ? tomo(G) : tobira(o), [a, b] = rectOf(l[0]), [, , c, d] = rectOf(l[l.length - 1]), poly = [[a, b], [c, b], [c, d], [a, d]].map(q => P(...q)); for (const [col, w] of [['#3b2447', 7], [G && !G.ok ? '#ff5a45' : '#ffe14d', 3]]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.stroke(); }
    if (ITEMS[o.t]?.cat === 'set' || isRoom(o) || isHouse(o) || isShi(o)) { const at = isRoom(o) ? doorAt(o, o.r) + 1 : 0, mx = at && !(o.r % 2) ? a + at : (a + c) / 2, my = at && o.r % 2 ? b + at : (b + d) / 2, [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][o.r], hx = (c - a) / 2, hy = (d - b) / 2, q = (f, s) => P(mx + dx * (hx + f) + dy * s, my + dy * (hy + f) + dx * s); g.beginPath(); [[.95, 0], [.3, .6], [.3, -.6]].forEach((v, i) => i ? g.lineTo(...q(...v)) : g.moveTo(...q(...v))); g.closePath(); g.fillStyle = '#ff7a2f'; g.strokeStyle = '#3b2447'; g.lineWidth = 3; g.fill(); g.stroke(); }
    if (sized(o)) sizes([a, b, c, d], o.t === 'bath' ? 0 : o.r);
  }
  if (garden) { const [w, d] = gdraft || [GW, GD], poly = [[0, 0], [w, 0], [w, d], [0, d]].map(q => P(...q)); for (const [col, lw] of [['#3b2447', 7], ['#ffe14d', 3]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.stroke(); } sizes([0, 0, w, d], 0); }
  demo(g); demoFloor(g); demoOku(g);
  for (const h of handles()) { const [x, y] = h.p.map(Math.round); g.fillStyle = '#3b2447'; g.fillRect(x - 18, y - 16, 36, 32); g.fillRect(x - 16, y - 18, 32, 36); g.fillStyle = h.door ? '#2f6fc4' : '#ff7a2f'; g.fillRect(x - 15, y - 15, 30, 30); g.fillStyle = '#fff'; if (h.door) { const e = h.s % 2 ? -1 : 1; for (let q = -5; q <= 5; q++) g.fillRect(x + q * 2 - 1, y + e * q - 1, 2, 3); for (const m of [-1, 1]) for (let q = 0; q < 4; q++) { g.fillRect(x + m * (11 - q * 2) - 1, y + m * e * 6 - 1, 2, 2); g.fillRect(x + m * 11 - 1, y + m * e * (6 - q * 2) - 1, 2, 2); } continue; } for (let q = 0; q < 4; q++) for (const e of [-1, 1]) h.v ? g.fillRect(x - q * 2 - 1, y + e * (11 - q * 2) - 1, q * 4 + 2, 2) : g.fillRect(x + e * (11 - q * 2) - 1, y - q * 2 - 1, 2, q * 4 + 2); h.v ? g.fillRect(x - 1, y - 5, 2, 10) : g.fillRect(x - 5, y - 1, 10, 2); }
  if (bad) { const t = clock - bad.t; if (t > 1.1) bad = null; else { const c = icon('cross'), [x, y] = P(bad.x, bad.y, 8), z = (t < .12 ? 2 + t * 25 : 5 - Math.min(1, (t - .12) * 6)) | 0, e = t < .5 ? Math.round(Math.sin(t * 38) * 4) : 0; g.drawImage(c, Math.round(x - c.width * z / 2) + e, Math.round(y - c.height * z / 2), c.width * z, c.height * z); } }
  const minna = enkai ? [...guests, ...enL()] : guests; if (!draft) for (const q of minna) { const top = hidden(q) ? 30 : (q.at ? q.z || 0 : 0) + (q.at && hitaru(q.at) && !ITEMS[q.at.t]?.sit ? 14 : hatH(q) + 3 - (q.at && ITEMS[q.at.t]?.sit ? 5 : 0)); if (q.moodT > clock) { const p = P(q.x, q.y, top), t = 2.4 - (q.moodT - clock), z = Math.max(2, Math.round(view.k * 1.2)), m = MOOD[q.mood], w = m[0].length; m.forEach((r, j) => { for (let i = 0; i < w; i++) { const c = MC[r[i]]; if (c) { g.fillStyle = c; g.fillRect(Math.round(p[0] - w * z / 2) + i * z, Math.round(p[1] - (m.length + 2) * z - Math.min(1, t / .25) * 4 - Math.round(Math.sin(t * 3)) * 2) + j * z, z, z); } } }); } else if (isTk(q) && q.fase !== 3 && !hidden(q) && !(q.sayT > clock)) monMark(g, q, top); }
  for (const q of minna) if (q.sayT > clock && (isTk(q) ? !(garden || sel || draft || ptr.size) : !busyHands())) { const own = !q.yu && !q.tw && !q.tao, p = P(q.x, q.y, hidden(q) ? 26 : isTk(q) && !q.at ? person(q, own ? 'own' : 'yu', own && q.uma ? 'uma' : 'walk', 0, false).H + (q.uma ? 7 : isIj(q) ? 6 : 0) : (q.at ? q.z || 0 : 0) + (q.at && hitaru(q.at) ? 14 : 24)); label(q.say, p[0], p[1] - (isTk(q) ? 20 : 34), '#fff', '#3b2447', isTk(q) ? view.k < 1 ? 12 : 15 : 18); }
  if (G && !G.ok && !away) { const [a, b, c, d] = rectOf(G.o), p = P((a + c) / 2, (b + d) / 2, isHouse(G.o) ? 60 : 34); label(why(G.o), p[0], Math.max(free()[0] + 6, p[1] - 40), '#ffe9e4', '#a3271a'); }
  oshiiMark(g); sparkle(g); awayCard(g); holdMark(g); lens(g);
}

// ---- 見る向きを、90度まわす ----
// 物もゆかも人も、いっしょにまわす。まわした後も、画面のまん中に見えていた所が、まん中に来る
function mawasu() {
  if (ptr.size || draft) return false; const w = GW, d = GD, f = free(), M = [W / 2, watch ? H / 2 : (f[0] + f[1]) / 2], c = cellF(...M), at = ([x, y]) => [y, w - x], cel = ([x, y]) => [y, w - 1 - x];
  S.floor = turnFloor(S.floor, 1, w, d); for (const o of S.objs) Object.assign(o, turned(o, 1, w, d)); if (kari()) sel = turned(sel, 1, w, d); if (gdraft) gdraft = null;
  for (const g of guests) {
    for (const [a, b] of [['x', 'y'], ['fx', 'fy'], ['tx', 'ty']]) if (g[a] !== undefined) [g[a], g[b]] = at([g[a], g[b]]); [g.ox, g.oy] = [g.oy, -g.ox]; if (g.act?.mk) g.act.mk = [g.act.mk[1], -g.act.mk[0]];
    g.path = g.path.map(cel); g.home = cel(g.home); g.side = (g.side + 1) % 4; if (g.dest >= 0) { const [x, y] = cel([g.dest % w, g.dest / w | 0]); g.dest = y * d + x; } Object.assign(g, faceOf(((g.up ? g.dir > 0 ? 2 : 3 : g.dir > 0 ? 1 : 0) + 1) % 4));
  }
  mebae.clear(); for (const c of chou) { [c.x, c.y] = at([c.x, c.y]); c.to = at(c.to); }
  enMawasu(at, cel); if (bad) [bad.x, bad.y] = at([bad.x, bad.y]); if (glad) for (const q of [...glad.l, ...glad.all]) [q[0], q[1]] = at(q); away = null;
  muki = (muki + 1) % 4; setDims(d, w); nav = null; dirty = true; if (tsuzuki()) tool.like = turned(tool.like, 1, w, d); if (tool?.k === 'oku') okCells = tool.like ? cellsOf(tool.like) : cellsFor(tool.q);
  if (moved) { const p = P(...at(c)); view.x += M[0] - p[0]; view.y += M[1] - p[1]; clampView(); } else fit(); refresh(); return true;
}

// ---- 見る位置 ----
const free = () => watch ? [0, H] : [$('top').getBoundingClientRect().bottom || 0, ($('dock').getBoundingClientRect().top || H) - 10];
// スマホ(小さい画面)かどうか。iPad では、いつも false。yoko はスマホの横向き、shut は下の品物の段をたたんでいるか
let ph = false, yoko = false, shut = true, drag = false, pad = [6, 6];
const kMin = () => ph ? .5 : 1, snapK = k => Math.max(kMin(), Math.min(5, Math.round(k * 2) / 2)), evenK = k => ph && k < .58 ? .5 : Math.max(kMin(), Math.round(k * dpr) / dpr);
function fitPhone() {                                // 庭はひし形なので、横向きでは上のかどのボタンの間まで使う
  const f = free(), t = yoko && garden ? 44 : watch || yoko ? 4 : f[0], b = (watch ? H - 8 : garden ? f[1] - 26 : H - 56 - (parseFloat(getComputedStyle($('dock')).paddingBottom) || 0)), aw = (GW + GD) * Q + 24, ah = (GW + GD) * Q / 2, k = Math.min((W + (garden ? -96 : 4)) / aw, (b - t + (yoko ? 14 : 30)) / (ah + 16));
  view.k = Math.max(.5, Math.floor(k * dpr + .15) / dpr); view.x = W / 2 - (CX + (GW - GD) * Q / 2) * view.k; view.y = t + (b - t - (ah + 54) * view.k) / 2 - (CY - 30) * view.k; moved = false;
}
function fit() {
  if (daimei) return daiFit(); if (ph) return fitPhone(); const f = free(), t = f[0], b = f[1] - (garden ? 34 : 0), aw = (GW + GD) * Q + 24, ah = (GW + GD) * Q / 2, k = Math.min((W + (garden ? -150 : 6)) / aw, (b - t + (W < H || garden ? 6 : 42)) / (ah + 16)); view.k = Math.max(1, Math.floor(k * dpr + .15) / dpr); view.x = W / 2 - (CX + (GW - GD) * Q / 2) * view.k;
  view.y = watch || W < H || (ah + 90) * view.k < b - t ? t + (b - t - (ah + 54) * view.k) / 2 - (CY - 30) * view.k : Math.max(b - (CY + ah + 23) * view.k, t + (b - t - (ah + 12) * view.k) / 2 - (CY - 6) * view.k); moved = false;
}
function clampView() { const [a, b] = cellF(W / 2, H / 2), x = Math.max(-1.5, Math.min(GW + 1.5, a)), y = Math.max(-1.5, Math.min(GD + 1.5, b)), p = P(a, b), q = P(x, y); view.x += p[0] - q[0]; view.y += p[1] - q[1]; }   // 画面のまん中から庭がはなれすぎないように
function zoom(k, x = W / 2, y = H * .42) { k = Math.max(kMin(), Math.min(5, k)); view.x = x - (x - view.x) * k / view.k; view.y = y - (y - view.y) * k / view.k; view.k = k; moved = true; clampView(); }
let moved = false;
function phone() {
  const was = ph + '' + yoko, c = document.body.classList; yoko = H <= 480 && W > H; ph = yoko || W <= 500; c.toggle('ph', ph); c.toggle('yoko', yoko); if (ph) { const q = getComputedStyle($('strip')); pad = [q.paddingLeft, q.paddingRight].map(v => (parseFloat(v) || 4) + 2); } if (was !== ph + '' + yoko) refresh();
}
function resize() { const w = innerWidth, h = innerHeight; if (w === W && h === H || W && pageBig()) return; const turn = !W || (w > h) !== (W > H), was = ph; W = w; H = h; phone(); dpr = Math.min(ph ? 3 : 2, Math.max(1, Math.round(devicePixelRatio || 1))); cv.width = W * dpr; cv.height = H * dpr; if (turn || !moved || ph !== was) fit(); else clampView(); layCards(); }
const cellF = (px, py) => { const a = ((px - view.x) / view.k - CX) / Q, b = ((py - view.y) / view.k - CY) / Q * 2; return [(a + b) / 2, (b - a) / 2]; }, cell = (px, py) => cellF(px, py).map(Math.floor);
function hitObj(px, py) { const x = Math.floor((px - view.x) / view.k), y = Math.floor((py - view.y) / view.k); if (dirty) compose(); for (const [a, b] of [[0, 0], [-2, 0], [2, 0], [0, 2], [0, -2]]) { const id = ids[(y + b) * BW + x + a]; if (x + a >= 0 && x + a < BW && id) { const o = S.objs.find(q => q.id === id); if (o) return o; } } const [cx, cy] = cell(px, py); return objAt(cx, cy) || objAt(cx, cy, 1) || null; }
const hitOne = (...p) => { const o = hitObj(...p); return o && o !== sel && sel && tobira(o).includes(sel) ? sel : o; };
const hitGuest = (px, py) => guests.find(g => { if (hidden(g)) return false; const [x, y] = P(g.x, g.y, g.at ? g.z || 0 : 0), h = g.at && hitaru(g.at) ? 13 : 21; return Math.abs(px - x) < 9 * view.k && py < y + 4 * view.k && py > y - h * view.k; });

// ---- 置く・大きさを決める・動かす・回す ----
// 設備は、部屋のかべの中にだけ置ける(ロッカーとドライヤーは、おふろ場の中にも置ける)。もう置いてある物は、あとでかべを消しても、そのまま残る
const sotoda = o => isShi(o) ? SHI[o.k].soto : ITEMS[o.t]?.soto;   // 庭にだけ置く物(湯畑、湯やぐら)
const naka = o => { if (sotoda(o)) { const { rm, ins } = getNav(), [a, b, c, d] = rectOf(o); for (let y = b; y < d; y++) for (let x = a; x < c; x++) if (!inside(x, y) || rm[y * GW + x] || ins[y * GW + x] > 0) return false; return true; } if (!isShi(o)) return true; const N = getNav(), [a, b, c, d] = rectOf(o), k = N.rm[b * GW + a] || -N.ins[b * GW + a]; if (!k || k > 0 && !SHI[o.k].furo) return false; for (let y = b; y < d; y++) for (let x = a; x < c; x++) if (!inside(x, y) || (N.rm[y * GW + x] || -N.ins[y * GW + x]) !== k) return false; return true; }, mae = o => { if (!ITEMS[o.t]?.hito && !ITEMS[o.t]?.koya) return true; const { blk, rm } = getNav(), [a, b, c, d] = rectOf(o), l = o.r % 2 ? [b, b + 1].map(y => [o.r === 1 ? c : a - 1, y]) : [a, a + 1].map(x => [x, o.r ? b - 1 : d]); return l.some(([x, y]) => inside(x, y) && rm[y * GW + x] === rm[b * GW + a] && (!blk[y * GW + x] || S.objs.some(q => q.id === o.id && within([x, y, x + 1, y + 1], rectOf(q))))); }, sits = (o, l) => fits(o, l) && naka(o) && mae(o);   // mae: 店は、前に人の立つ所がいる
const setDraft = (o, extra) => { draft = { o, ok: sits(o, S.objs.filter(q => q !== extra?.skip)), ...extra }; };
const MIN = { bath: 2, room: 4, house: 2, shi: SHIMIN }, MAX = { bath: 12, room: RMAX, house: 8, shi: SHIMAX };
function span(a, b, t, N) { const lo = MIN[t], hi = Math.min(N, MAX[t]); let x = Math.min(a, b), n = Math.abs(a - b) + 1; if (n < lo) { if (b < a) x = a - lo + 1; n = lo; } if (n > hi) { if (b < a) x = a - hi + 1; n = hi; } if (x < 0) x = 0; if (x + n > N) x = N - n; return [x, n]; }
function fresh(q) { const l = last[q.k + (q.ya ? 'ya' : (q.c || '') + (q.rim || q.st || q.t || ''))] || {}; return q.k === 'house' ? { id: 0, t: 'house', r: l.r || 0, c: l.c ?? { main: 0, kyaku: 1, meshi: 1, miyage: 0, sauna: 4 }[q.st], st: q.st, fl: l.fl || HOUSES[q.st].def[2], roof: l.roof ?? { main: 0, kyaku: 2, meshi: 1, miyage: 4, sauna: 5 }[q.st] } : q.k === 'bath' ? { id: 0, t: 'bath', r: 0, c: q.c || l.c || 0, rim: l.rim || q.rim, round: l.round ?? (q.rim === 'rock' && !q.ya || q.c ? 1 : 0), ...(q.ya ? { ya: 1 } : {}) } : q.k === 'shi' ? { id: 0, t: 'shi', k: q.s, r: 0 } : q.k === 'room' ? { id: 0, t: 'room', r: 0, c: l.c || 0, wall: q.wall, f: l.f || ['t', 't', 't', 's'][q.wall] } : { id: 0, t: q.t, r: l.r || 0, c: l.c || 0, ...(l.ya && ITEMS[q.t].yane ? { ya: l.ya } : {}) }; }
function centred(o, px, py) { const [cx, cy] = cellF(px, py), [w, d] = dimOf(o); return { ...o, x: Math.max(0, Math.min(GW - w, Math.round(cx - w / 2))), y: Math.max(0, Math.min(GD - d, Math.round(cy - d / 2))) }; }
// 設備を置く所のよしあし。せなかが、かべについている所がよく、戸の前をふさぐ所はよくない
function cramped(o) { const { blk, rm } = getNav(), P = shiPlan(o), [w] = dim0(o); let n = 0, e = rm[o.y * GW + o.x] ? 14 : 0; for (let x = 0; x < w; x++) { const [a, b] = shiAt(o, x, 0), [c, d] = shiAt(o, x, 1), X = o.x + 2 * a - c, Y = o.y + 2 * b - d, i = o.y * GW + o.x; if (!inside(X, Y) || blk[Y * GW + X] || rm[Y * GW + X] !== rm[i]) n++; } const own = new Set(P.blk.map(([x, y]) => shiAt(o, x, y)).map(([x, y]) => o.x + x + ',' + (o.y + y))); for (const q of S.objs) { if (mieTo(q) && DIR.some(([x, y]) => own.has(q.x + x + ',' + (q.y + y)))) e += 9; if (isRoom(q)) for (const { x, y, X, Y } of q.de) if (own.has(X + ',' + Y) || own.has(x + ',' + y)) e += 9; } return e + (1 - n / w) * 5; }
function nearest(o, ok = q => sits(q, S.objs)) { const [w, d] = dimOf(o); let m = 1e9, b = o; for (let y = 0; y <= GD - d; y++) for (let x = 0; x <= GW - w; x++) { const q = { ...o, x, y }, e = Math.hypot(x - o.x, y - o.y) + (isShi(o) && ok(q) ? cramped(q) : 0); if (e < m && ok(q)) { m = e; b = q; } } return b; }
let bad = null; const nope = (x, y) => { bad = { x, y, t: clock }; beep('no'); }, hint = id => { const e = $(id); e.classList.remove('hint'); void e.offsetWidth; e.classList.add('hint'); };
const noRoom = o => { o = o || sel; if (isShi(o) && !sotoda(o) && !naka(o)) return outdoors(o.k, o); const [w, d] = dimOf(o); nope(o.x + w / 2, o.y + d / 2); };   // 置けない所には、赤い×を出す
// 置き方: カードをえらぶ(tool)→ 庭をおした所に、かりの物(sel で id が 0)がすけて出る → 合わせて「置く」。
// かりの物は S.objs に入れないので、人の道にも、数にも、セーブにも、もどすにも入らない
const kari = () => !!sel && !sel.id, okKari = q => sits(q, S.objs) && !(isRoom(q) && S.objs.some(o => isKabe(o) && within(rectOf(o), rectOf(q))));
const why = q => { const hit = S.objs.find(o => !fits(q, [o])); return hit && isKabe(hit) || !hit && isRoom(q) ? 'かべがあります' : hit ? 'ほかの物があります' : isShi(q) && !naka(q) ? '部屋の中に置けます' : !mae(q) ? '前をあけよう' : 'ここには置けません'; };
const tomo = ({ o, inn, skip }) => isKabe(o) && inn ? [o, ...inn.map(q => ({ ...q, x: q.x + o.x - skip.x, y: q.y + o.y - skip.y }))].sort((a, b) => a.x + a.y - b.x - b.y) : [o];   // いっしょに動く、同じ戸のほかのマス
const ghost = () => draft || (kari() ? { o: sel, ok: okKari(sel) } : null);
const near = (o, R) => { const [w, d] = dimOf(o); let m = 1e9, b = null; for (let y = Math.max(0, Math.ceil(o.y - R)); y <= Math.min(GD - d, o.y + R); y++) for (let x = Math.max(0, Math.ceil(o.x - R)); x <= Math.min(GW - w, o.x + R); x++) { const q = { ...o, x, y }, l = Math.hypot(x - o.x, y - o.y); if (l > R || l >= m || !okKari(q)) continue; const e = l + (isShi(q) ? cramped(q) * .25 : 0); if (e < m) { m = e; b = q; } } return b; };
const defOf = q => ({ bath: [4, 3], room: [6, 5], house: HOUSES[q.st]?.def, shi: SHI[q.s]?.def })[q.k];
// かりの物を、おした所(px, py)に合わせる。少しだけずらすか、小さくすれば入る時は、そうする。kz は、ほんとうはこの大きさにしたい、という広さ
function fitAt(o, px, py) { const z = o.kz; let first = null; for (let k = 0; k < (z ? 4 : 1); k++) { const m = MIN[o.t], c = centred(z ? { ...o, w: Math.max(m, z[0] - k), d: Math.max(m, z[1] - k) } : o, px, py), b = near(c, isShi(c) ? 2.3 : 1.5); if (b) return b; first = first || c; } return first; }
function spawn(q, px, py) { const z = defOf(q); sel = fitAt({ ...fresh(q), id: 0, ...(z ? { kz: z } : {}) }, px, py); pop = ''; away = null; if (sized(sel) && !told) { told = true; coach = clock; } }
// 置ける所のマス。ひとつもなければ、わけを見せる
let okCells = null;
function cellsFor(q) { const m = MIN[q.k]; return cellsOf({ ...fresh(q), ...(m ? { w: m, d: m } : {}) }); }
function cellsOf(o) { const [w, d] = dimOf(o), l = new Uint8Array(GW * GD); let n = 0; for (let y = 0; y <= GD - d; y++) for (let x = 0; x <= GW - w; x++) if (okKari({ ...o, x, y })) { n++; for (let j = 0; j < d; j++) l.fill(1, (y + j) * GW + x, (y + j) * GW + x + w); } return n ? l : null; }
function ready(q) { sel = draft = null; garden = false; okCells = cellsFor(q); if (okCells) { away = null; tool = { k: 'oku', q }; coachFloor = clock; return true; } tool = null; if (q.k === 'shi' && !SHI[q.s].soto) outdoors(q.s); else { toast('置く場所がありません。庭を広げよう'); hint('gsize2'); beep('no'); } return false; }
// 「置く」は1つだけ。カードをえらんだのは終わりにして、置いた物をえらんだままにするので、すぐに色や形をかえられる。
// 「つづけて置く」(go)は、それから先、庭をおすたびに、同じ色、広さ、向きの物をすぐ置く。「やめる」で終わる
function oku(go) { if (!kari()) return; if (!okKari(sel)) return noRoom(sel); const q = { ...sel, id: nextId++ }, muki1 = q.mu; delete q.kz; delete q.mu; away = null; pop = ''; sel = null; remember(q); change(() => { S.objs.push(q); mukau([q], muki1 ? [q.id] : []); }); if (go === true) { tool = { k: 'oku', like: { ...q, id: 0 } }; okCells = cellsOf(tool.like); coachFloor = clock; } else { tool = null; sel = q; } beep('pon'); refresh(); }
const tsuzuki = () => tool?.like, shiOku = () => tool?.k === 'oku' && (tool.like ? isShi(tool.like) && !sotoda(tool.like) : tool.q.k === 'shi' && !SHI[tool.q.s].soto);   // 設備をえらんでいる間は、置ける部屋の中だけを、ずっと明るくしておく
function mata(px, py) { const [x, y] = cell(px, py), c = centred(tool.like, px, py), q = inside(x, y) && !objAt(x, y, 0) && near(c, isShi(c) ? 2.3 : 1.5); if (!q) { okCells = cellsOf(tool.like); coachFloor = clock; if (inside(x, y)) nope(x + .5, y + .5); return; } change(() => { const o = { ...q, id: nextId++ }; S.objs.push(o); mukau([o], []); }); if (isShi(q)) okCells = cellsOf(tool.like); beep('pon'); }
function yame() { sel = draft = tool = null; pop = ''; beep('no'); refresh(); }
const more = () => { if (!sel) return; const [w] = dimOf(sel), o = { ...sel, id: 0, x: Math.min(GW - w, sel.x + w) }; delete o.h; delete o.ban; if (sized(o)) o.kz = [o.w, o.d]; tool = null; sel = nearest(o, okKari); pop = ''; beep('hi'); show(sel); refresh(); };
function show(o) { if (ph && view.k < 1) { const [w, d] = dimOf(o); zoom(1, ...P(o.x + w / 2, o.y + d / 2)); } const [t, b] = free(), [w, d] = dimOf(o), p = P(o.x + w / 2, o.y + d / 2), x = Math.max(80, Math.min(W - 90, p[0])), y = Math.max(t + 50, Math.min(b - 50, p[1])); if (x !== p[0] || y !== p[1]) { view.x += x - p[0]; view.y += y - p[1]; moved = true; } }
const WCARD = { [AWA]: 'tile', [MOYA]: 'granite', [KURO]: 'hinoki' };   // お湯の種類から選ぶカードの、はじめのふち
const remember = o => { if (!isShi(o)) last[isHouse(o) ? 'house' + o.st : o.t === 'bath' ? 'bath' + (o.ya ? 'ya' : o.c >= AWA ? o.c + WCARD[o.c] : o.rim) : o.t === 'room' ? 'room' : 'item' + o.t] = { rim: o.rim, r: ITEMS[o.t]?.cat === 'niwa' && !ITEMS[o.t].mawaru ? 0 : o.r, c: o.c, round: o.round, f: o.f, fl: o.fl, roof: o.roof, ya: o.ya }; };
function edit(fn, soft, who) { const o = sel, q = { ...o }; fn(q); if (!kari() && !fits(q, S.objs)) { if (!soft) noRoom(); return false; } change(() => { Object.assign(o, q); if (who) soroe(o); }); sel = o; remember(o); refresh(); return true; }
// 戸のはばをかえる。広げる分は、となりの部屋のかべが戸になり、せまくした分は、かべにもどる
function haba(n) {
  if (dirty) compose(); const o = sel, l = tobira(o), w = l.length, t = w > 1 ? l[1].y > l[0].y : o.m[0] + o.m[1] === '00' && o.m[2] + o.m[3] !== '00', { blk, rm } = getNav(), at = (x, y) => S.objs.find(q => isHeya(q) && q.x === x && q.y === y); if (n === w) return;
  if (n < w) { const a = w - n >> 1, keep = l.slice(a, a + n); change(() => { for (const q of l) if (!keep.includes(q)) { q.c = HEYA; delete q.who; delete q.h; } }); sel = keep.includes(o) ? o : keep[0]; return refresh(); }
  const cell = i => t ? [l[0].x, l[0].y + i] : [l[0].x + i, l[0].y], ng = i => { const [x, y] = cell(i), q = at(x, y); if (!q) return 'かべが足りません'; if (isTo(q)) return 'となりに戸があります'; const side = [-1, 1].map(s => t ? [x + s, y] : [x, y + s]).filter(q => inside(...q)); return side.some(q => at(...q)) ? 'かべの角があります' : side.some(([x, y]) => blk[y * GW + x] || rm[y * GW + x]) ? '前に物があります' : ''; };
  let bad = null; for (const a of [...Array(n - w + 1).keys()].sort((a, b) => Math.abs(2 * a - n + w) - Math.abs(2 * b - n + w))) {
    const add = [...Array(n).keys()].map(i => i - a).filter(i => i < 0 || i >= w), i = add.find(ng); if (i !== undefined) { bad ??= i; continue; }
    const h = 1 + Math.max(0, ...S.objs.map(q => q.h || 0)); change(() => { for (const q of [...l, ...add.map(i => at(...cell(i)))]) Object.assign(q, { c: TO, who: o.who, h }); }); sel = o; return refresh();
  }
  const [x, y] = cell(bad); nope(x + .5, y + .5); toast(ng(bad) + '。広げられません'); refresh();
}
function rotated(o, cw) { const q = { ...o }, [w, d] = dimOf(o); if (isShi(o)) { q.w = d; q.d = w; } if (o.t === 'bath') { q.r = (o.r + (cw ? 1 : 3)) % 4; q.w = o.d; q.d = o.w; } else { q.r = (o.r + (cw ? 3 : 1)) % 4; if (isRoom(o)) q.p1 = q.p2 = undefined; } if (!isRoom(o) && !isHouse(o)) { const [w2, d2] = dimOf(q); q.x = Math.max(0, Math.min(GW - w2, o.x + Math.floor((w - w2) / 2))); q.y = Math.max(0, Math.min(GD - d2, o.y + Math.floor((d - d2) / 2))); } return q; }
function turn(cw) {
  if (!sel) return; const o = sel;
  let q = rotated(o, cw); if (kari()) { q.mu = 1; if (q.kz) q.kz = [q.w, q.d]; const [w, d] = dimOf(q); q.x = Math.max(0, Math.min(GW - w, q.x)); q.y = Math.max(0, Math.min(GD - d, q.y)); sel = okKari(q) ? q : near(q, 1.5) || q; remember(sel); beep('tick'); return refresh(); } if (isShi(o) && !sotoda(o) && !naka(o) && !naka(q)) return outdoors(o.k); if (!sits(q, S.objs)) { let m = 4.5, b = null; const [w, d] = dimOf(q); for (let y = Math.max(0, q.y - 3); y <= Math.min(GD - d, q.y + 3); y++) for (let x = Math.max(0, q.x - 3); x <= Math.min(GW - w, q.x + 3); x++) { const e = Math.hypot(x - q.x, y - q.y), z = { ...q, x, y }; if (e < m && sits(z, S.objs)) { m = e; b = z; } } if (!b) return noRoom(o); q = b; }
  change(() => Object.assign(o, q)); sel = o; remember(o); beep('tick'); refresh();
}
// ---- かべ: なぞった所に続けて置く。指が少しゆれてもまっすぐで、横へ1マスまがると、そこが角になる ----
function lay(p) {
  const s = start, f = cellF(...p), c = [0, 1].map(i => Math.max(0, Math.min((i ? GD : GW) - 1, Math.floor(f[i])))), k = tool.c; let cells = s.cells;
  if (k < 0) { if (inside(...f.map(Math.floor))) s.cells.set(c.join(), c); }
  else {
    const P0 = s.turns, a = P0[P0.length - 1], off = [f[0] - a.x - .5, f[1] - a.y - .5]; if (a.ax === undefined && Math.max(Math.abs(off[0]), Math.abs(off[1])) > .5) a.ax = Math.abs(off[0]) >= Math.abs(off[1]) ? 0 : 1;
    if (a.ax !== undefined) { const len = c[a.ax] - (a.ax ? a.y : a.x), side = off[1 - a.ax]; if (Math.abs(side) > 1) { if (!len) { if (P0.length > 1) P0.pop(); else a.ax = 1 - a.ax; } else P0.push({ x: a.ax ? a.x : c[0], y: a.ax ? c[1] : a.y, ax: 1 - a.ax }); } else if (!len && P0.length > 1 && Math.abs(side) > .5) P0.pop(); }
    cells = new Map(); const b = P0[P0.length - 1], end = b.ax === undefined ? { x: b.x, y: b.y } : { x: b.ax ? b.x : c[0], y: b.ax ? c[1] : b.y }; [...P0, end].reduce((q, e) => { const n = Math.max(Math.abs(e.x - q.x), Math.abs(e.y - q.y)); for (let i = 0; i <= n; i++) { const x = q.x + Math.sign(e.x - q.x) * i, y = q.y + Math.sign(e.y - q.y) * i; cells.set(x + ',' + y, [x, y]); } return e; });
  }
  const key = [...cells.keys()].join(' '); if (key === s.key) return; s.key = key; const busy = new Set(); for (const o of s.objs) if (!isRoom(o) && !isKabe(o)) { const [x0, y0, x1, y1] = rectOf(o); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) busy.add(x + ',' + y); }
  const same = new Set(); S.objs = s.objs.filter(o => { const n = o.x + ',' + o.y; if (!isKabe(o) || !cells.has(n)) return true; if (o.c === k) same.add(n); return o.c === k; }); if (k >= 0) for (const [n, [x, y]] of cells) if (same.has(n)) continue; else if (busy.has(n)) { if (!s.warned) { s.warned = 1; nope(x + .5, y + .5); } } else S.objs.push({ id: nextId++, t: 'kabe', x, y, r: 0, c: k }); dirty = true; beep('tick');
}
// かべがつながって部屋ができたら、中がきらきら光る。戸がなければ、つけるように言う
let glad = null;
// あと少しで部屋になる所をさがす。返すのは [{ cells: あいているマスか、部屋のかべではないマス, kabe: かべの種類ちがいか }]。
// 部屋にならないわけは3つ: かべが1〜3マスあいている、庭のはしをかべのかわりにしている、部屋のかべではないかべがまざっている。
// 庭のしきりにまちがえないように、まわりの6わり以上が部屋のかべの所だけにする
function oshii() {
  const N = getNav(); if (N.oshii) return N.oshii; const n = GW * GD, bar = new Uint8Array(n), out = N.oshii = []; if (!S.objs.some(isHeya)) return out;
  for (const o of S.objs) { const v = isHeya(o) ? 2 : isKabe(o) ? 4 : isRoom(o) ? 3 : isHouse(o) ? 1 : 0; if (!v) continue; const [a, b, c, d] = rectOf(o); for (let y = b; y < d; y++) for (let x = a; x < c; x++) if (v !== 3 || !bar[y * GW + x]) bar[y * GW + x] = v; }
  const done = new Uint8Array(n), edge = e => { const x = e % GW, y = e / GW | 0; return !x || !y || x === GW - 1 || y === GD - 1; }, around = e => AROUND.map(([dx, dy]) => [e % GW + dx, (e / GW | 0) + dy]).filter(q => inside(...q)).map(([x, y]) => y * GW + x);
  // s から広がれる所。ut は、しきりとみなすマス。soto なら、庭のはしに着いたらやめる
  const spread = (s, mi, soto) => { const seen = new Uint8Array(n), l = [s], got = []; seen[s] = 1; while (l.length) { const c = l.pop(), cx = c % GW, cy = c / GW | 0; if (soto && edge(c)) return null; got.push(c); for (const [dx, dy] of AROUND) { const x = cx + dx, y = cy + dy, e = y * GW + x; if (!inside(x, y) || seen[e] || bar[e] || mi.has(e) || dx && dy && Math.min(bar[cy * GW + x], bar[y * GW + cx]) === 2 && Math.max(bar[cy * GW + x], bar[y * GW + cx]) === 3) continue; seen[e] = 1; l.push(e); } } return got; };
  const good = (got, mi) => { if (got.length < 4 || got.some(e => N.ins[e] > 0 || done[e])) return false; const w = new Set(got.flatMap(around)); let h = 0, k = 0; for (const e of w) { if (bar[e] === 2) h++; if (bar[e] === 4 || mi.has(e) && !bar[e]) k++; } return h > 3 && h >= (h + k) * .6; };
  const add = (got, cells, kabe) => { for (const e of got) done[e] = 1; out.push({ cells: cells.map(e => [e % GW, e / GW | 0]), kabe }); }, none = new Set();
  // 種類のちがうかべ
  const mita = new Uint8Array(n); for (let e = 0; e < n; e++) if (!bar[e] && !mita[e]) { const got = spread(e, none, true); for (const q of got || []) mita[q] = 1; if (!got) continue; if (good(got, none)) { const c = [...new Set(got.flatMap(around))].filter(q => bar[q] === 4); if (c.length) add(got, c, true); } }
  // 1〜3マスのすき間と、角のぬけ
  const segs = []; for (const [dx, dy] of [[1, 0], [0, 1]]) for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) { if (!bar[y * GW + x]) continue; for (let t = 1, l = []; t <= 4; t++) { const a = x + dx * t, b = y + dy * t, e = b * GW + a; if (!inside(a, b)) break; if (bar[e]) { if (l.length && (bar[e] === 2 || bar[y * GW + x] === 2)) segs.push(l); break; } l.push(e); } }
  for (let y = 0; y < GD - 1; y++) for (let x = 0; x < GW - 1; x++) { const q = [y * GW + x, y * GW + x + 1, (y + 1) * GW + x, (y + 1) * GW + x + 1]; for (const [a, b, c, d] of [[0, 3, 1, 2], [1, 2, 0, 3]]) if (bar[q[a]] === 2 && bar[q[b]] === 2 && !bar[q[c]] && !bar[q[d]]) segs.push([q[c]], [q[d]]); }
  let best = []; for (const l of segs) { const mi = new Set(l), seen = new Set(); for (const s of new Set(l.flatMap(around))) { if (bar[s] || mi.has(s) || seen.has(s)) continue; const got = spread(s, mi, true); if (!got) continue; got.forEach(e => seen.add(e)); if (good(got, mi)) best.push([l, got]); } }
  best.sort((a, b) => a[0].length - b[0].length || b[1].length - a[1].length); for (const [l, got] of best) if (!got.some(e => done[e])) add(got, l, false);
  // 庭のはし。お客さんが出入りする所につながっている外は、部屋にする所ではない
  const [ax, ay] = N.gate ? gateCell(N.gate.s, N.gate.a) : [-1, 0], deiri = ay * GW + ax; mita.fill(0); for (let e = 0; e < n; e++) if (!bar[e] && !mita[e]) { const got = spread(e, none, false); for (const q of got) mita[q] = 1; const c = got.filter(edge), w = new Set(got.flatMap(around)); if (c.length && !(deiri >= 0 && got.includes(deiri)) && got.length <= n * .5 && !got.some(q => N.ins[q] > 0 || done[q]) && got.length > 3 && [...w].filter(q => bar[q] === 2).length >= Math.max(4, c.length)) add(got, c, false); }
  return out;
}
// 部屋になりそうでならない所を、光らせて教える。かべを引いている間は出さず、手を止めて少したってから。かべか部屋の段を開いている間は、ずっと出しておく
let oshiiT = 0, oshiiK = '';
function oshiiSoon() { oshiiT = clock + 1.6; }
function stepOshii() {
  if (watch || garden || ptr.size) { if (oshiiT) oshiiT = Math.max(oshiiT, clock + 1); return; } if (!oshiiT || clock < oshiiT) return; oshiiT = 0; const l = oshii(), k = packKey(l); if (k && k !== oshiiK) { toast(l[0].kabe ? '光っているかべを、部屋のかべにかえよう' : 'あいている所をふさぐと、部屋になるよ'); hintT = clock; } oshiiK = k;
}
let hintT = -99; const packKey = l => l.map(q => q.cells.map(c => turnXY(...c, (4 - muki) % 4, GW - 1, GD - 1).join()).sort().join(' ')).sort().join('/');
function oshiiMark(g) {
  if (watch || garden || ptr.size || sel || draft || oshiiT || !(clock - hintT < 8 || ['kabe', 'naka'].includes(cat) && !$('cards').hidden) || !oshii().length) return; const z = Math.max(2, Math.round(view.k * 1.5)), a = .5 + Math.sin(clock * 3.2) * .22;
  for (const { cells } of oshii()) { g.beginPath(); for (const [x, y] of cells) { [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].forEach((q, i) => { const p = P(...q); i ? g.lineTo(...p) : g.moveTo(...p); }); g.closePath(); } g.fillStyle = `rgba(255,140,40,${a})`; g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = z; g.stroke();
    const l = cells.length > 6 ? [cells[cells.length >> 1]] : [cells[cells.length >> 1]]; for (const [x, y] of l) { const [X, Y] = P(x + .5, y + .5, 6), t = Math.round(Math.abs(Math.sin(clock * 3.2)) * 3) * z; YA.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { g.fillStyle = r[i] === 'o' ? '#3b2447' : '#ff8c28'; g.fillRect(Math.round(X) + (i - 4) * z, Math.round(Y) + (j - 13) * z - t, z, z); } }); } }
}
const YA = ['..ooooo..', '..orrro..', '..orrro..', '..orrro..', '..orrro..', 'ooorrrooo', 'orrrrrrro', '.orrrrro.', '..orrro..', '...oro...', '....o....'];
function made(was) {
  const ins = getNav().ins, l = [], ids = new Set(), wall = new Map(S.objs.filter(isHeya).map(o => [o.y * GW + o.x, o])); for (let e = 0; e < ins.length; e++) if (ins[e] > 0 && !(was[e] > 0) && !wall.has(e)) { l.push([e % GW + .5, (e / GW | 0) + .5]); ids.add(ins[e]); } if (!l.length) return;
  const cx = l.reduce((a, q) => a + q[0], 0) / l.length, cy = l.reduce((a, q) => a + q[1], 0) / l.length; glad = { t: clock, all: l.map(q => [...q]), l: l.filter((q, i) => l.length < 60 || hash(i, 5) < 60 / l.length).map(([x, y]) => [x, y, Math.hypot(x - cx, y - cy) * .07]) }; beep('hi');
  const to = [...wall.values()].some(o => o.c === TO && DIR.some(([dx, dy]) => inside(o.x + dx, o.y + dy) && ids.has(ins[(o.y + dy) * GW + o.x + dx]))); toast(to ? '部屋ができた！' : '部屋ができた！ 戸もつけよう');
}
function sparkle(g) {
  if (!glad) return; const T = clock - glad.t; if (T > 2) { glad = null; return; } const z = Math.max(1, Math.round(view.k));
  if (T < 1.6) { g.beginPath(); for (const [x, y] of glad.all) [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].forEach(([a, b], i) => { const p = P(x + a, y + b); i ? g.lineTo(...p) : g.moveTo(...p); }); g.fillStyle = `rgba(255,250,205,${Math.min(1, T * 5) * .85 * Math.min(1, (1.6 - T) / 1.1)})`; g.fill(); }   // できた部屋のゆかだけが、1回明るく光る
  for (const [x, y, d] of glad.l) { const t = (T - d) / .8; if (t <= 0 || t >= 1) continue; const [a, b] = P(x, y, 4 + t * 12), s = Math.max(1, Math.round(Math.sin(t * Math.PI) * 3)); for (const [c, e] of [['#ff9d2f', 1], ['#fff7c8', 0]]) { g.fillStyle = c; for (const [w, h] of [[s * 2 + 1, 1], [1, s * 2 + 1]]) g.fillRect(Math.round(a - (w * z) / 2) - e * z / 2, Math.round(b - (h * z) / 2) - e * z / 2, w * z + e * z, h * z + e * z); } }
}
// 部屋の外には置けないことを、2まいの絵で見せる: 庭の上は×、部屋のかべの中は○
let away = null; const awayPics = new Map();
function outdoors(k, o) {
  let l = awayPics.get(k); if (!l) { const was = sel; l = [0, 1].map(on => { const c = document.createElement('canvas'), objs = [{ t: 'shi', k, x: 3, y: 2, w: 4, d: 3, r: 0 }]; c.width = 280; c.height = 180; if (on) for (let y = 1; y < 7; y++) for (let x = 2; x < 8; x++) if (x === 2 || x === 7 || y === 1 || y === 6) objs.push({ t: 'kabe', x, y, r: 0, c: x === 4 && y === 6 ? TO : HEYA }); innPic(c, { name: 'x', gw: 9, gd: 8, floor: 'g'.repeat(72), objs }); return c; }); awayPics.set(k, l); sel = was; refresh(); }
  const [w, d] = o ? dimOf(o) : [0, 0], f = free(); away = { t: clock, l, p: o ? P(o.x + w / 2, o.y + d / 2, 30) : [W / 2, (f[0] + f[1]) / 2 + 60] }; beep('no'); const b = $('tabs').querySelector('[data-cat="kabe"]'); if (b) { b.classList.remove('hint'); void b.offsetWidth; b.classList.add('hint'); }
}
function awayCard(g) {
  if (!away) return; const t = clock - away.t; if (t > 4.5 || ptr.size && t > .5) { away = null; return; } const z = ph ? .5 : .72, w = 280 * z, h = 180 * z, W0 = w * 2 + 36, H0 = h + 24, f = free(), x = Math.round(Math.max(8, Math.min(W - W0 - 8, away.p[0] - W0 / 2))), y = Math.round(Math.max(f[0] + 6, Math.min(f[1] - H0 - 6, away.p[1] - H0)));
  g.fillStyle = '#3b2447'; g.fillRect(x - 3, y, W0 + 6, H0); g.fillRect(x, y - 3, W0, H0 + 6); g.fillStyle = '#ffffff'; g.fillRect(x, y, W0, H0); g.imageSmoothingEnabled = true;
  away.l.forEach((c, i) => { const a = x + 12 + i * (w + 12); g.drawImage(c, a, y + 12, w, h); const m = icon(i ? 'saved' : 'cross'), s = (ph ? 2 : 3) + i, u = i && t % 1 < .5 ? 3 : 0; g.imageSmoothingEnabled = false; g.drawImage(m, a + w - m.width * s - 2, y + h - m.height * s + 10 - u, m.width * s, m.height * s); g.imageSmoothingEnabled = true; }); g.imageSmoothingEnabled = false;
}
// ---- 庭の大きさ ----
const need = () => S.objs.reduce(([w, d], o) => { const r = rectOf(o); return [Math.max(w, r[2]), Math.max(d, r[3])]; }, [GMIN, GMIN]);
function setGarden(w, d) {
  const [mw, md] = need(), a = Math.max(mw, Math.min(GMAX, w)), b = Math.max(md, Math.min(GMAX, d)); if (w < mw && mw > GMIN || d < md && md > GMIN) nope(Math.max(mw, w), Math.max(md, d));
  if (a === GW && b === GD) return refresh(); enkai = null; change(() => { const f = S.floor, ow = GW, od = GD; setDims(a, b); S.floor = Array.from({ length: a * b }, (_, i) => { const x = i % a, y = i / a | 0; return x < ow && y < od ? f[y * ow + x] : 'g'; }).join(''); }); beep('pon'); fit();
}
const ptr = new Map(); let mode = null, start = null, stroke = null;
// 花は、何もない外の地面にだけ植える。tool.f が2文字よりも長い時は、色をまぜる。「-」は、花をぬく
function paint(px, py) { const [x, y] = cell(px, py); if (!inside(x, y)) return; const i = y * GW + x, now = S.floor[i]; if (tool.hana) { if (tool.f === '-' ? !hanaOf(now) : tool.f.includes(now)) return; if (tool.f !== '-' && (objAt(x, y, 0) || objAt(x, y, 1) || getNav().ins[i] > 0)) { if (!start.warned) { start.warned = 1; nope(x + .5, y + .5); } return; } S.floor = S.floor.slice(0, i) + (tool.f === '-' ? 'g' : pick([...tool.f])) + S.floor.slice(i + 1); if (tool.f === '-') mebae.delete(i); else mebae.set(i, clock); dirty = true; beep('tick'); return; } const r = objAt(x, y, 1); if (r) { if (!start.warned) { start.warned = 1; nope(x + .5, y + .5); } return; } if (S.floor[i] !== tool.f) { S.floor = S.floor.slice(0, i) + tool.f + S.floor.slice(i + 1); dirty = true; beep('tick'); } }
// 部屋の中をちょんとおすと、その部屋のゆかがぜんぶ変わる。かべのマスは、おした所に近い部屋のゆか。なぞった時は、なぞったマスだけ
function paintAll(px, py) { const f = cellF(px, py), x = Math.floor(f[0]), y = Math.floor(f[1]); if (!inside(x, y)) return; const ins = getNav().ins, sx = f[0] - x < .5 ? -1 : 1, sy = f[1] - y < .5 ? -1 : 1, id = objAt(x, y, 1) ? 0 : [[0, 0], ...(objAt(x, y, 0)?.t === 'kabe' ? [[sx, 0], [0, sy], [sx, sy]] : [])].map(([a, b]) => inside(x + a, y + b) ? ins[(y + b) * GW + x + a] : 0).find(v => v > 0); if (id > 0) { S.floor = [...S.floor].map((c, i) => ins[i] === id ? tool.f : c).join(''); dirty = true; } }
function down(e) {
  if (e.button > 0) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 2) { if (stroke) { if (mode === 'door') sel[start.door[0]] = start.door[3]; else if (mode === 'kabe') S.objs = start.objs; else S.floor = JSON.parse(stroke)[0]; stroke = null; dirty = true; } draft = null; gdraft = null; mode = 'pinch'; return; } if (ptr.size > 2) return;
  const p = [e.clientX, e.clientY], c = cell(...p); start = { p, c, far: false }; mode = 'pan'; coach = coachFloor = 0; $('wxpop').hidden = $('tokipop').hidden = true; if (watch) return;
  const h = handles().map(h => ({ h, d: Math.hypot(h.p[0] - p[0], h.p[1] - p[1]) })).sort((a, b) => a.d - b.d)[0];
  if (h && h.d < 34 && garden) { mode = 'gsize'; start.g = [h.h.x === GW, h.h.y === GD]; return; }
  if (garden) return; if (h && h.d < 34 && h.h.door) { mode = 'door'; stroke = snap(); start.door = [h.h.door, h.h.s, cellF(...p)[h.h.s % 2 ? 1 : 0] - doorAt(sel, h.h.s), sel[h.h.door]]; return; } if (h && h.d < 34) { const [a, b, x1, y1] = rectOf(sel); mode = 'size'; start.fix = [h.h.x === a ? x1 - 1 : a, h.h.y === b ? y1 - 1 : b]; start.side = [h.h.x === a, h.h.y === b]; return; }
  if (tool?.k === 'kabe') { if (!inside(...c)) return; mode = 'kabe'; stroke = snap(); Object.assign(start, { mae: tsuki(), was: getNav().ins, objs: S.objs, cells: new Map(), turns: [{ x: c[0], y: c[1] }] }); lay(p); }
  else if (tool?.k === 'floor') { mode = 'paint'; stroke = snap(); paint(...p); }
  else if (kari()) { if (onGhost(p)) grab(); }
  else { start.hit = hitOne(...p); start.wait = !!start.hit && start.hit !== sel && !tsuzuki(); if (sel) { const [w, d] = dimOf(sel), q = P(sel.x + w / 2, sel.y + d / 2, 6); if (start.hit === sel || Math.hypot(q[0] - p[0], q[1] - p[1]) < 34) grab(); } }
}
// 置いてある物は、HOLD 秒おし続けると選べる。軽くさわっただけや、なぞった時は選ばず、庭の方が動く
const HOLD = .5; let tip = null;
const onGhost = p => { const [a, b, c, d] = rectOf(sel), q = P((a + c) / 2, (b + d) / 2, 6); return Math.hypot(q[0] - p[0], q[1] - p[1]) < 34 || [0, 8, 16, 24].some(z => { const [x, y] = cellF(p[0], p[1] + z * view.k); return x >= a && x < c && y >= b && y < d; }); };
const waiting = () => !!start?.wait && ptr.size === 1 && !start.far && (mode === 'pan' || mode === 'move');
function holding(now) {
  if (!waiting()) return; start.t0 ??= now; start.held = (now - start.t0) / 1000; if (start.held < HOLD) return;
  sel = start.hit; tool = null; pop = ''; start.wait = false; start.took = true; tip = null; start.p = [...ptr.values()][0]; grab(); beep('hi'); refresh();
}
// おしている間、指のまわりに輪がたまっていく。軽くさわった時は、同じ輪で「長くおす」と教える
function ring(g, x, y, p, r = 40, z = 6) { const n = 20; for (const [e, on] of [[2, 0], [0, 1]]) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * Math.PI * 2, w = z + e * 2; g.fillStyle = !on ? '#3b2447' : i < p * n ? '#ff7a2f' : '#fff'; g.fillRect(Math.round(x + Math.cos(a) * r - w / 2), Math.round(y + Math.sin(a) * r - w / 2), w, w); } }
function holdMark(g) {
  if (waiting() && start.held > .08) return ring(g, ...start.p, (start.held - .08) / (HOLD - .08));
  if (!tip) return; const t = clock - tip.t; if (t > 1.5 || ptr.size) { tip = null; return; } const [x, y] = tip.p; ring(g, x, y, t / .8, 26, 5); label('長くおす', x, y - 74 < 60 ? y + 44 : y - 74);
}
function grab() { const f = cellF(...start.p); mode = 'move'; start.off = [f[0] - sel.x, f[1] - sel.y]; }
function sizing(p) { const f = cellF(...p).map((v, i) => Math.max(0, Math.min(i ? GD : GW, Math.round(v)))), t = sel.t, ax = start.side[0] ? Math.min(f[0], start.fix[0]) : Math.max(f[0] - 1, start.fix[0]), ay = start.side[1] ? Math.min(f[1], start.fix[1]) : Math.max(f[1] - 1, start.fix[1]); let [x, w] = span(start.fix[0], ax, t, GW), [y, d] = span(start.fix[1], ay, t, GD); if (start.side[0]) x = start.fix[0] - w + 1; if (start.side[1]) y = start.fix[1] - d + 1; const q = { ...sel, x, y, w, d }; if (kari()) { draft = { o: q, skip: sel, ok: okKari(q) }; return; } setDraft(q, { skip: sel }); if (isRoom(sel) && covers(q, sel, carried(sel))) draft.ok = false; }
function move(e) {
  const a = ptr.get(e.pointerId), p = [e.clientX, e.clientY]; if (!a) return;
  if (mode === 'pinch') { const [i, j] = [...ptr.keys()], o = ptr.get(e.pointerId === i ? j : i); if (o && (e.pointerId === i || e.pointerId === j)) { const d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]); view.x += (p[0] - a[0]) / 2; view.y += (p[1] - a[1]) / 2; if (d0 > 5) zoom(view.k * d1 / d0, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2); } ptr.set(e.pointerId, p); return; }
  ptr.set(e.pointerId, p); if (!start.far && Math.hypot(p[0] - start.p[0], p[1] - start.p[1]) > (start.wait ? 12 : 9)) start.far = true; if (!start.far && mode !== 'paint' && mode !== 'kabe') return;
  if (mode === 'pan') { view.x += p[0] - a[0]; view.y += p[1] - a[1]; moved = true; clampView(); }
  else if (mode === 'paint') { const n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 6); for (let i = 1; i <= n; i++) paint(a[0] + (p[0] - a[0]) * i / n, a[1] + (p[1] - a[1]) * i / n); }
  else if (mode === 'kabe') { const n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 6); for (let i = 1; i <= n; i++) lay([a[0] + (p[0] - a[0]) * i / n, a[1] + (p[1] - a[1]) * i / n]); }
  else if (mode === 'gsize') { const f = cellF(...p).map(Math.round), [mw, md] = need(); gdraft = [start.g[0] ? Math.max(mw, Math.min(GMAX, f[0])) : GW, start.g[1] ? Math.max(md, Math.min(GMAX, f[1])) : GD]; }
  else if (mode === 'door') { const [k, s, off] = start.door, t = Math.max(0, Math.min((s % 2 ? sel.d : sel.w) - 2, Math.round(cellF(...p)[s % 2 ? 1 : 0] - off))); if (t !== doorAt(sel, s)) { sel[k] = t; nav = null; dirty = true; beep('tick'); } }
  else if (mode === 'size') sizing(p);
  else if (mode === 'move') { const f = cellF(...p), [w, d] = dimOf(sel), x = Math.max(0, Math.min(GW - w, Math.round(f[0] - start.off[0]))), y = Math.max(0, Math.min(GD - d, Math.round(f[1] - start.off[1]))), q = { ...sel, x, y }; if (kari()) draft = { o: q, skip: sel, ok: okKari(q) }; else if (isRoom(sel)) { const inn = carried(sel), rest = S.objs.filter(o => o !== sel && !inn.includes(o)); draft = { o: q, skip: sel, inn, ok: fits(q, rest) && !covers(q, sel, inn) && inn.every(o => fits({ ...o, x: o.x + x - sel.x, y: o.y + y - sel.y }, rest)) }; } else { const inn = tobira(sel).filter(o => o !== sel), out = inn.length ? S.objs.filter(o => o !== sel && !inn.includes(o)) : 0; if (out) { for (const [k, g] of [['x', GW], ['y', GD]]) { const l = inn.map(o => o[k] - sel[k]); q[k] = Math.max(-Math.min(0, ...l), Math.min(g - 1 - Math.max(0, ...l), q[k])); } draft = { o: q, skip: sel, inn }; draft.ok = tomo(draft).every(o => fits(o, out)); } else setDraft(q, { skip: sel }); } }
}
function up(e) {
  if (!ptr.delete(e.pointerId)) return; if (mode === 'pinch') { if (!ptr.size) { mode = null; const c = P(GW / 2, GD / 2); zoom(evenK(view.k), ...c); } return; } if (ptr.size) return;
  const m = mode, s = start, p = [e.clientX, e.clientY], q = draft; mode = null;
  if (m === 'gsize') { const z = gdraft; gdraft = null; if (z && e.type !== 'pointercancel') setGarden(...z); return; }
  if (m === 'paint' && !s.far && !tool?.hana && e.type !== 'pointercancel') paintAll(...s.p); if (m === 'paint' || m === 'door' || m === 'kabe') { const b = stroke; stroke = null; if (b && b !== snap()) { if (m === 'kabe') mukau(S.objs, start.mae); past.push(b); future = []; after(); if (m === 'kabe') made(start.was); } if (m === 'kabe' && !s.far && tool?.c === TO && e.type !== 'pointercancel') { const o = objAt(...s.c, 0); if (o && isTo(o)) { sel = o; tool = null; pop = ''; refresh(); show(o); } } return; }   // 戸を1つだけ置いた時は、そのまま のれんと はばを選べる
  if (e.type === 'pointercancel') { draft = null; return; }
  if (m === 'size') { draft = null; if (!s.far || !q) return; if (!q.ok && !kari()) return noRoom(q.o); const o = sel, mae = tsuki(); change(() => { if (isRoom(o)) doorsOf(o).forEach((s, i) => { const k = i ? 'p2' : 'p1'; if (o[k] >= 0) o[k] = Math.max(0, Math.min((s % 2 ? q.o.d : q.o.w) - 2, o[k] + (s % 2 ? o.y - q.o.y : o.x - q.o.x))); }); Object.assign(o, { x: q.o.x, y: q.o.y, w: q.o.w, d: q.o.d }); if (o.kz) o.kz = [o.w, o.d]; if (!kari()) mukau([o], mae); }); sel = o; beep('pon'); return refresh(); }
  if (m === 'move' && s.far) { draft = null; if (!q) return; if (s.pull && p[1] > $('dock').getBoundingClientRect().top) { sel = null; coachFloor = clock; return refresh(); } if (!q.ok && !kari()) return noRoom(q.o); const o = sel, dx = q.o.x - o.x, dy = q.o.y - o.y, mae = tsuki(); change(() => { for (const c of q.inn || []) { c.x += dx; c.y += dy; } o.x = q.o.x; o.y = q.o.y; if (!kari()) mukau([o], mae); }); sel = o; beep('pon'); return refresh(); }
  if (!s.far && kari()) { if (m !== 'move') { sel = fitAt(sel, ...s.p); beep('tick'); refresh(); } return; }
  if (!s.far && !s.took && tool?.k === 'oku') { if (tsuzuki()) return mata(...s.p); if (inside(...s.c)) { spawn(tool.q, ...s.p); beep('hi'); show(sel); } else coachFloor = clock; return refresh(); }
  if (!s.far && s.took) { refresh(); if (ph && sel) show(sel); return; }
  if (!s.far) { const g = !sel && !tool && hitGuest(...s.p); if (g) { if (g.kid || g.at) g.jump = clock + .7; else act(g, 'teofuru', 1.5, true); if (!say(g, pick(wordsOf(g)), true)) mood(g, 'heart'); return beep('hi'); } if (!watch && !tool && !garden) { pop = ''; if (ph && !sel && !s.hit) shut = true; if (s.hit !== sel) { if (sel) beep('tick'); if (s.hit) tip = { p: s.p, t: clock }; sel = null; } refresh(); if (ph && sel) show(sel); } }
}
// スマホで物を動かす間: 画面のはしまで来たら、庭の方を動かす。下の欄は、指をはなすまでかくす
function phoneDrag(dt) {
  const on = ptr.size === 1 && !!start?.far && (mode === 'gsize' || mode === 'door' || !!draft && (mode === 'move' || mode === 'size')); if (on !== drag) { drag = on; document.body.classList.toggle('drag', on); if (!on && sel) show(sel); }
  if (!on || mode === 'gsize') return; const [id, p] = [...ptr][0], m = yoko ? 50 : 30, x = p[0] < m ? 1 : p[0] > W - m ? -1 : 0, y = p[1] < (yoko ? 30 : 74) ? 1 : p[1] > H - 44 ? -1 : 0;
  if (x || y) { view.x += x * 200 * dt; view.y += y * 200 * dt; moved = true; clampView(); move({ pointerId: id, clientX: p[0], clientY: p[1] }); }
}
// 指の下にかくれる所を、反対がわの上のすみに大きく写す
function lens(g) {
  if (!ph || ptr.size !== 1 || !start?.far || !['move', 'size', 'gsize', 'paint', 'door', 'kabe'].includes(mode)) return; const f = [...ptr.values()][0], o = mode === 'move' && draft?.o, e = o && dimOf(o), p = o ? P(o.x + e[0] / 2, o.y + e[1] / 2, 8) : f, n = yoko ? 108 : 124, s = n / 1.25, x = Math.round(f[0] > W / 2 ? pad[0] + 2 : W - n - pad[1] - 2), y = 64;
  g.fillStyle = '#33263f'; g.fillRect(x - 5, y - 5, n + 10, n + 10); g.fillStyle = '#fff'; g.fillRect(x - 3, y - 3, n + 6, n + 6); g.fillStyle = '#a5cf7a'; g.fillRect(x, y, n, n); const a = Math.max(0, p[0] - s / 2), b = Math.max(0, p[1] - s / 2), c = Math.max(a + 1, Math.min(W, p[0] + s / 2)), d = Math.max(b + 1, Math.min(H, p[1] + s / 2)), z = n / s;
  g.drawImage(cv, a * dpr, b * dpr, (c - a) * dpr, (d - b) * dpr, x + (a - p[0] + s / 2) * z, y + (b - p[1] + s / 2) * z, (c - a) * z, (d - b) * z);
}
cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} down(e); });
for (const [k, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) cv.addEventListener(k, f);
let wheel = 0; cv.addEventListener('wheel', e => { e.preventDefault(); wheel += e.deltaY; if (Math.abs(wheel) > 40) { zoom(view.k + (wheel < 0 ? .5 : -.5), e.clientX, e.clientY); wheel = 0; } }, { passive: false });
// ページごとの拡大を止める。庭の拡大は pointer のほうで動くので、ここで止めても変わらない。
// もしページが大きくなっていたら、じゃまをせず、どこでも指をとじればもどせるようにする(庭もふくめて)
const pageBig = () => (window.visualViewport?.scale || 1) > 1.01, holdPage = e => { if (e.cancelable && !pageBig() && (!e.touches || e.touches.length > 1)) e.preventDefault(); };
cv.addEventListener('contextmenu', e => e.preventDefault());
for (const k of ['gesturestart', 'gesturechange', 'touchmove']) document.addEventListener(k, holdPage, { passive: false, capture: true });
const markBig = () => document.documentElement.classList.toggle('zoomed', pageBig()); window.visualViewport?.addEventListener('resize', markBig); markBig();

// ---- 絵のボタン ----
const ICP = { b: '#3f7fd0', l: '#a9e0f7', p: '#ff7a2f', y: '#ffcf33', w: '#ffffff', d: '#4b5876', e: '#2f3a55', r: '#e0402a', g: '#58ad4c', h: '#8fd06a', H: '#8fd06a', s: '#b9c0d0', t: '#8b94aa', n: '#a8693f', c: '#fff3d6', k: '#33263f', x: '#33263f' };
// 色つきの絵を、まわりにこい線をつけてかく。X は変えられる色
function icon(name, X = '#e8503a', z = 2) {
  const R = ICONS[name].split('/'), w = R[0].length + 2, h = R.length + 2, c = document.createElement('canvas'), g = c.getContext('2d'), at = (x, y) => R[y - 1]?.[x - 1] || '.'; c.width = w; c.height = h; c.className = 'ic'; c.style.width = w * z + 'px'; c.style.height = h * z + 'px';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = at(x, y); if (q !== '.') g.fillStyle = q === 'X' ? X : ICP[q]; else if (['check'].includes(name) || [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => at(x + a, y + b) === '.')) continue; else g.fillStyle = '#33263f'; g.fillRect(x, y, 1, 1); }
  return c;
}
const icons = root => { for (const e of root.querySelectorAll('[data-ic]')) e.replaceWith(icon(e.dataset.ic, e.dataset.x, +e.dataset.z || 2)); }; ICONS.saved = '..........gg/.........ggg/........ggg./gg.....ggg../ggg...ggg.../.ggg.ggg..../..ggggg...../...ggg....../....g.......'; ICONS.redo = ICONS.undo.split('/').map(r => [...r].reverse().join('')).join('/'); icons(document);

// ---- ボタン ----
// 下の欄: 上の段が種類のタブ、下の段が品物。置いた物を選ぶと、上の段が名前と大きさ、下の段が変えられる所になる
const BATHS = Object.keys(ITEMS).filter(t => ITEMS[t].bath), CATS = [['bath', '湯ぶね'], ['room', 'おふろ場'], ['house', '建物'], ['kabe', 'かべ'], ['naka', '部屋'], ['set', '休む・遊ぶ'], ['kaza', 'かざり'], ['niwa', '庭'], ['floor', 'ゆか']]; let cat = 'bath', pop = '';
function toCanvas(s) { const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const g = c.getContext('2d'), d = g.createImageData(s.w, s.h); const a = new Uint32Array(d.data.buffer); a.set(s.col); if (s.flg) for (let n = 0; n < a.length; n++) if (s.flg[n] & 48 && s.flg[n] & 1) a[n] = liquid(a[n], s.flg[n], n % s.w, n / s.w | 0, 2.3, WHITE, C32('#6fa9d8'), mixC); g.putImageData(d, 0, 0); return c; }
const uriE = c => { const v = new Vox(1, 1, 0, 20); kazari(v, c, 8, 0); return v.render(); };   // 売り物の絵
function thumb(c, o, who, dx = 0, most = 9) { const g = c.getContext('2d'), s = o.col ? o : who ? withGuest(o, who) : sprite(o); let x0 = 9e9, y0 = 9e9, x1 = 0, y1 = 0; for (let n = 0; n < s.col.length; n++) if (s.col[n]) { const x = n % s.w, y = n / s.w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const w = x1 - x0 + 1, h = y1 - y0 + 1, f = Math.min(c.width / w, c.height / h), k = Math.min(most, f < 1 ? f : Math.floor(f * 2) / 2); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = k < 1; g.drawImage(toCanvas(s), x0, y0, w, h, ((c.width - w * k) >> 1) + dx, (c.height - h * k) >> 1, w * k, h * k); return k; }
function tex(c, fn) { const g = c.getContext('2d'), k = 4; for (let y = 0; y < c.height / k; y++) for (let x = 0; x < c.width / k; x++) { const v = fn(x, y); g.fillStyle = v || '#c9effa'; g.fillRect(x * k, y * k, k, k); } }
// 何に使う物かが分かるように、品物の絵にはお客さんや、しるしをかき足す
const WITH = { arai: [23, 13, 8, 'wash', 1], tsubo: [15, 15, 14, 'bath', 0], neyu: [24, 14, 4, 'bath', 3], mizuburo: [12, 18, 3, 'bath', 6], utase: [23, 13, 3, 'bath', 2], ashi: [24, 9, 7, 'sit', 0], bench: [22, 9, 6, 'sit', 7], momi: [8, 9, 9, 'sit', 5], kasa: [16, 19, 8, 'sit', 3] };
function withGuest(o, [i, j, z, how, n]) {
  const s = sprite(o), rows = how === 'bath' ? ART.bath : how === 'wash' ? [...ART.back.slice(0, 15), '..okkkkkko..'] : [...ART.front.slice(0, 15), ...ART.sit], L = LOOK[n], P = { o: '#3b2447', h: L[2], s: '#ffd9b5', e: '#4a2f3a', q: '#ff9d8f', m: '#d8604f', k: how === 'wash' ? '#fffaf0' : L[0], w: '#ffffff', b: how === 'wash' ? '#bfe3f5' : L[1], g: '#9c6236', t: '#ffffff', r: '#e8503a' };
  const col = s.col.slice(), X = i - j + s.ox - 6, Y = ((i + j) >> 1) + s.oy - 6 - z - rows.length + (how === 'sit' ? 4 : 0);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const n = (Y + y) * s.w + X + x; if (r[x] !== '.' && Y + y >= 0 && Y + y < s.h && X + x >= 0 && X + x < s.w) col[n] = C32(P[r[x]]); } }); return { ...s, col, flg: s.flg.map((f, n) => col[n] === s.col[n] ? f : 0) };
}
const SIGN = { main: 'yu', kyaku: 'futon', meshi: 'bowl', miyage: 'gift', sauna: 'steam' };
function sign(c, name) { const g = c.getContext('2d'), a = icon(name), k = 4, w = a.width * k, h = a.height * k; g.imageSmoothingEnabled = false; g.drawImage(a, c.width - w - 2, c.height - h - 2, w, h); }
// おふろ場は、かべを正面から見た絵にする
function wallPic(c, wall) { const g = c.getContext('2d'), k = 2, w = c.width / k, f = wallFn(wall, w), wood = wall === 0 || wall === 3; for (let y = 0; y < 46; y++) for (let x = 0; x < w; x++) { let v; if (y < 32) v = f(x, 31 - y) || '#c9effa'; else v = y === 32 ? '#6d4230' : wood ? (x + (y >> 2) * 9) % 18 === 0 ? '#c98a50' : '#e6b87c' : (x % 9 === 0 || y % 5 === 0) ? '#b9d3e6' : '#eaf4fb'; const e = x >= 24 && x < w - 24 && y >= 31 && y < 44; if (e) v = x < 27 || x >= w - 27 || y < 33 || y >= 40 ? (y >= 40 ? '#c98a50' : '#f0c98c') : (x + y * 3) % 17 < 4 && y % 3 === 0 ? '#ffffff' : '#5fcdeb'; g.fillStyle = v; g.fillRect(x * k, y * k, k, k); } }
function cardPic(c, q) { if (q.hana) hanaPic(c, q); else if (q.k === 'floor') tex(c, FLOORS[q.f].f); else if (q.c === -1) { const a = icon('trash'), z = 4; c.getContext('2d').imageSmoothingEnabled = false; c.getContext('2d').drawImage(a, (c.width - a.width * z) >> 1, (c.height - a.height * z) >> 1, a.width * z, a.height * z); } else if (q.k === 'room') wallPic(c, q.wall); else if (q.k === 'house') { thumb(c, q.o, null, -32); sign(c, SIGN[q.st]); } else thumb(c, q.o, WITH[q.t]); }
// どの品物を、どのタブにならべるか。置いた物の種類(cat)や、保存の形とは関係がない
const SHELF = { room: ['dana', 'arai', 'kake'], set: ['mochi', 'toire', 'kasa', 'bench', 'momi', 'fan', 'gyu', 'mizu', 'jihan', 'pon'], kaza: ['byobu', 'toro', 'cho', 'rin', 'tanu', 'kao'], niwa: ['yagura', 'sakura', 'momiji', 'matsu', 'take', 'shiba', 'iwa', 'koi', 'shishi', 'toroniwa'], kabe: ['mon', 'take2'] };
const groupOf = t => ITEMS[t].hiya ? 'bath' : Object.keys(SHELF).find(k => SHELF[k].includes(t)) || ITEMS[t].cat, hiraku = t => !ITEMS[t].kagi || !!kaisuu(ITEMS[t].kagi);
// 部屋のタブのならび順。水ぶろは庭にも置けるが、サウナのとなりにも出す(湯ぶねのタブにもある)
const NAKA = ['uke', 'kutsu', 'rokka', 'kami', 'sauna', 'ganban', 'aka', 'momu', ...Object.keys(SHI).filter(k => !['uke', 'kutsu', 'rokka', 'kami', 'sauna', 'ganban', 'aka', 'momu'].includes(k) && !SHI[k].soto)];
const shiCard = k => ({ k: 'shi', s: k, name: SHI[k].name, o: { t: 'shi', k, w: (SHI[k].mini || [3])[0], d: (SHI[k].mini || [0, 2])[1], r: 0 } });
const itemCard = t => ({ k: 'item', t, name: ITEMS[t].name, o: { t, r: 0, c: 0 } });
// 花のカード。色が2つよりも多い花は、おすと、同じ段が色えらびに変わる
let hanaIro = null; const hanaCard = h => ({ k: 'floor', hana: h, f: h.iro.map(q => q[0]).join(''), name: h.name }), NUKU = { k: 'floor', hana: 1, f: '-', name: '花をぬく' };
function hanaPic(c, q) {
  const g = c.getContext('2d'), z = 4, w = c.width / z, h = c.height / z, nuku = q.f === '-', l = nuku ? ['C'] : [...q.f], id = FLOORS[l[0]].hana.id, n = id === 'aji' ? 2 : id === 'hima' ? 3 : 5, put = (x, y, col) => { g.fillStyle = col; g.fillRect(x * z, y * z, z, z); };
  for (let x = 0; x < w; x++) for (let y = h - 5 | 0; y < h; y++) put(x, y, FLOORS.A.f(x, y)); if (nuku) { for (const e of [0, 1]) for (const [u, v, , , col] of pixOf('C', 2)) put(13 + e * 12 + u, h - 4 - v - e * 5, col); g.imageSmoothingEnabled = false; const a = icon('cross'); g.drawImage(a, c.width - a.width * 3 - 4, 6, a.width * 3, a.height * 3); return; }
  for (let e = 0; e < n; e++) for (const [u, v, , , col] of pixOf(l[(e * (l.length === 3 ? 2 : 3) + (l.length === 3 ? 0 : 1)) % l.length], 2)) put(Math.round((e + .5) * (w - 4) / n + 2) + u, h - 2 - v - (e % 2) * 2 | 0, col);
}
const cardsOf = () => cat === 'house' ? Object.keys(HOUSES).map((st, i) => ({ k: 'house', st, name: HOUSES[st].name, o: { t: 'house', w: 3, d: 2, r: 0, c: [0, 1, 1, 0, 4][i], st, fl: 1, roof: [0, 2, 1, 4, 5][i] } })) : cat === 'bath' ? [...Object.keys(RIMS).map(k => ({ k: 'bath', rim: k, name: RIMS[k].name, o: { t: 'bath', w: 3, d: 2, r: 0, c: 0, rim: k, round: k === 'rock' ? 1 : 0 } })), { k: 'bath', ya: 1, rim: 'rock', name: '屋根つきの湯', o: { t: 'bath', w: 3, d: 2, r: 0, c: 0, rim: 'rock', round: 0, ya: 1 } }, ...[AWA, MOYA, KURO].map(c => ({ k: 'bath', c, rim: WCARD[c], name: WNAME[c], o: { t: 'bath', w: 3, d: 2, r: 0, c, rim: WCARD[c], round: 1 } })), ...BATHS.map(itemCard), itemCard('mizuburo')] : cat === 'room' ? [...ROOMS.map((name, wall) => ({ k: 'room', wall, name, o: { t: 'room', w: 5, d: 4, r: 0, c: wall, wall, f: 't' } })), ...SHELF.room.map(itemCard)] : cat === 'floor' ? Object.keys(FLOORS).filter(f => !hanaOf(f)).map(f => ({ k: 'floor', f, name: FLOORS[f].name })) : cat === 'naka' ? NAKA.flatMap(k => k === 'sauna' ? [shiCard(k), itemCard('mizuburo')] : shiCard(k)) : cat === 'kabe' ? [...KABE.map((q, c) => ({ k: 'kabe', c, name: q.name, o: { t: 'kabe', c, m: 'L' } })), itemCard('mon'), { k: 'kabe', c: -1, name: 'かべを消す' }] : cat === 'niwa' && hanaIro ? [{ k: 'hback', name: 'もどる' }, { ...hanaCard(hanaIro), name: 'まぜる' }, ...hanaIro.iro.map(q => ({ k: 'floor', hana: 1, f: q[0], name: q[1] })), NUKU] : [...(cat === 'niwa' ? [...Object.keys(SHI).filter(k => SHI[k].soto).map(shiCard), ...HANA.map(hanaCard), NUKU] : []), ...SHELF[cat].filter(hiraku).map(itemCard)];
let shownCards = [], told2 = {}, coachFloor = 0;
const btn = (attr, art, label, cls = '', show = label) => `<button class="b ${cls}" aria-label="${label}" ${attr}>${art}<span>${show}</span></button>`, CV = (w = 184, h = 92, cls = '') => `<canvas width="${w}" height="${h}" class="${cls}"></canvas>`, ic = (n, x) => `<i data-ic="${n}"${x ? ` data-x="${x}"` : ''}></i>`;
const TABPIC = { bath: { t: 'bath', w: 3, d: 2, r: 0, c: 0, rim: 'rock', round: 1 }, room: { t: 'room', w: 4, d: 4, r: 0, c: 1, wall: 1, f: 't' }, house: { t: 'house', w: 3, d: 2, r: 0, c: 0, st: 'main', fl: 1, roof: 0 }, kabe: { t: 'kabe', c: 0, m: 'L' }, naka: { t: 'shi', k: 'uke', w: 3, d: 2, r: 0 }, set: { t: 'kasa', r: 0, c: 0 }, kaza: { t: 'tanu', r: 0, c: 0 }, niwa: { t: 'sakura', r: 0, c: 0 } };
const catOf = o => isShi(o) ? sotoda(o) ? 'niwa' : 'naka' : isHouse(o) ? 'house' : isRoom(o) ? 'room' : bathy(o) ? 'bath' : groupOf(o.t);
// タブのはばは、名前の長さに合わせて分ける
const tabs = () => { $('tabs').innerHTML = CATS.map(([k, n]) => `<button data-cat="${k}" aria-label="${n}" style="--n:${n.length}">${k === 'floor' ? ic('floor') : '<canvas width="116" height="72"></canvas>'}<span>${n}</span></button>`).join(''); icons($('tabs')); for (const b of $('tabs').children) if (TABPIC[b.dataset.cat]) thumb(b.children[0], TABPIC[b.dataset.cat]); openCat(cat); };
function openCat(k, iro = null) {
  hanaIro = iro; tool = sel = draft = null; garden = false; cat = k; shownCards = cardsOf();
  $('cards').innerHTML = shownCards.map((q, i) => btn(`data-i="${i}" aria-pressed="false"`, CV(), q.name)).join('');
  [...$('cards').children].forEach((b, i) => { if (shownCards[i].k === 'hback') { const a = icon('back'), e = b.querySelector('canvas'), z = 4, g = e.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(a, (e.width - a.width * z) >> 1, (e.height - a.height * z) >> 1, a.width * z, a.height * z); return; } cardPic(b.querySelector('canvas'), shownCards[i]); }); $('cards').scrollLeft = 0; layCards(); refresh();
}
// 品物の欄: ぜんぶ入るなら入る幅に、入らないなら、はしの1まいが半分だけ見える幅にして、右に続くしるしを出す
function layCards() { const l = $('cards'), n = l.children.length, a = W - 16 - (ph ? pad[0] + pad[1] - 12 : 0); if (!n) return; const all = Math.floor(a / n) - 8, m = Math.max(1, Math.round(a / 112 - .55)); l.style.setProperty('--cw', (all >= 88 ? Math.min(104, all) : Math.floor(a / (m + .55)) - 8) + 'px'); moreCards(); }
const moreCards = () => { const l = $('cards'); $('dock').classList.toggle('more', !l.hidden && l.scrollWidth - l.clientWidth - l.scrollLeft > 12); }; $('cards').addEventListener('scroll', moreCards, { passive: true });
function choose(q) { if (q.k === 'hback') return openCat('niwa'); if (q.hana?.iro?.length > 1 && !hanaIro) { openCat('niwa', q.hana); return choose(shownCards[1]); } if (q.k === 'floor' || q.k === 'kabe') { tool = tool && tool.f === q.f && tool.c === q.c ? null : { k: q.k, f: q.f, c: q.c, ...(q.hana ? { hana: 1 } : {}) }; sel = draft = null; if (tool && !told2[q.k]) { told2[q.k] = true; coachFloor = clock; } return refresh(); } if (tool?.q === q) tool = null; else ready(q); refresh(); }
// 置いた物で変えられる所。押すと選べるものを全部ならべる
const NOREN = CLOTH.slice(0, 4), CNAME = ['赤', '青', 'むらさき', '緑', 'オレンジ'], COLS = { mizuburo: [['#e6b87c', '#b5b6bc', '#74b7e8'], ['木', '石', 'タイル']], mochi: [['#fff6e4', '#a8683c', '#9fdcf2', '#e6a650', '#f7f4ec', '#ffcf4f'], ['ソフトクリーム', 'まんじゅう', 'かき氷', 'たい焼き', 'あま酒', 'フライドポテト']], momi: [['#96493c', '#50658c', '#80573d'], ['赤', '青', '茶色']], jihan: [['#8a5638', '#3f5f95', '#a8443a'], ['茶色', '青', '赤']], pon: [['#4f8a68', '#4f7296'], ['緑', '青']], bench: [['#a8724a', '#bfbdb6', '#c9ba6a'], ['木', '石', '竹']], arai: [['#74b7e8', '#8fd6a0', '#ffb3a0'], ['水色', '緑', 'ピンク']], take2: [['#dcc060', '#8cc456'], ['黄色', '緑']], matsu: [['#3f9a65', '#6db84d'], ['深い緑', '明るい緑']], shiba: [['#ff6fa0', '#ffffff', '#ffb03a'], ['ピンク', '白', 'オレンジ']], cho: [['#ff6a4a', '#fff0b8', '#ffa23a'], ['赤', '白', 'オレンジ']], sakura: [['#ffb0cf', '#ff93bd', '#fff0f5'], ['ピンク', 'こいピンク', '白']], momiji: [['#f0683c', '#fbb23c', '#85c95c'], ['赤', '黄色', '緑']] };
function parts(o) {
  const col = (k, n, [l, names]) => ({ k, n, opts: l.map((c, i) => ({ v: i, n: names[i], c })) }), T = (v, n, f) => ({ v, n, f }), it = ITEMS[o.t], noren = l => col('c', 'のれん', [l, CNAME]);
  if (isHouse(o)) return [{ k: 'fl', n: '階', opts: [{ v: 1, n: '1階だて', pic: 'fl1' }, { v: 2, n: '2階だて', pic: 'fl2' }] }, col('roof', '屋根', [ROOFS, ['青', '赤', '緑', 'むらさき', '黄色', '黒']]), noren(CLOTH)];
  if (o.t === 'bath') return [{ k: 'round', n: '形', opts: [{ v: 0, n: '四角', pic: 'square' }, { v: 1, n: '丸', pic: 'circle' }] }, { k: 'rim', n: 'ふち', opts: Object.keys(RIMS).map(k => T(k, RIMS[k].name, (x, y) => (RIMS[k].f || M.rock(x >> 3))(x, y, k === 'tile' ? 0 : 3))) }, col('c', 'お湯', [WATERS, WNAME]), ...(roomIn(o.x, o.y) ? [] : [{ k: 'ya', n: '屋根', opts: [{ v: 0, n: 'なし' }, { v: 1, n: 'あり' }] }])];
  if (isRoom(o)) return [{ k: 'wall', n: 'かべ', opts: WALLS.map((n, i) => { const f = wallFn(i, 24); return T(i, n, (x, y) => f(x, 33 - y)); }) }, { k: 'f', n: 'ゆか', opts: Object.keys(FLOORS).filter(k => FLOORS[k].yu !== 0).map(k => T(k, FLOORS[k].name, FLOORS[k].f)) }, noren(NOREN), { k: 'who', n: '男・女', opts: [{ v: 0, n: 'ゆ' }, { v: 1, n: '男' }, { v: 2, n: '女' }] }, { k: 'd2', n: '出口', opts: [[0, 'なし'], [3, '左'], [2, 'おく'], [1, '右']].map(([v, n]) => ({ v, n })) }];
  if (isShi(o)) return []; if (it?.koya) return [{ k: 'c', n: '男・女', opts: [{ v: 0, n: 'みんな' }, { v: 1, n: '男' }, { v: 2, n: '女' }] }];
  if (isTo(o)) getNav(); if (isKabe(o)) return [{ k: 'c', n: '種類', opts: KABE.map((q, i) => ({ v: i, n: q.name, c: q.col })) }, ...(isTo(o) ? [{ k: 'who', n: 'のれん', opts: [[0, 'なし'], [3, 'ゆ'], [1, '男'], [2, '女'], [4, '字なし']].filter(q => !o.mise || q[0] % 4).map(([v, n]) => ({ v, n })) }, ...(o.id ? [{ k: 'haba', n: 'はば', opts: [1, 2, 3].map(v => ({ v, n: v + 'マス' })) }] : [])] : [])];
  return it.cols > 1 ? [...(it.yane && !roomIn(o.x, o.y) ? [{ k: 'ya', n: '屋根', opts: ['なし', '木', 'かわら', 'わらぶき'].map((n, v) => ({ v, n, c: ['', '#a4775a', '#6f86b0', '#cda24e'][v] })) }] : []), col('c', it.bath ? 'お湯' : it.hito ? '売り物' : it.mat ? '材料' : '色', it.bath ? [WATERS, WNAME] : COLS[o.t] || [CLOTH, CNAME])] : [];
}
const acts = n => ph ? n * 48 + 66 : W > 760 ? n * 66 + 100 : n * 49 + 60;
// 字の入ったのれんの絵
// 戸ののれんの絵。なしは、柱だけ
const toPic = (c, who) => { norenPic(c, who === 3 ? 0 : who, who ? TOIRO[who] || '#4f6fa6' : '#fff3da'); if (who && who < 4) return; const g = c.getContext('2d'), z = 4, X = (c.width - 23 * z) >> 1, Y = (c.height - 17 * z) >> 1; g.fillStyle = who ? '#4f6fa6' : '#e2aa6c'; g.fillRect(X + z, Y + 2 * z, 21 * z, 14 * z); g.fillStyle = who ? '#dfe8f7' : '#fff3da'; g.fillRect(X + (who ? 3 : 4) * z, Y + (who ? 6 : 5) * z, (who ? 17 : 15) * z, (who ? 2 : 11) * z); };
function norenPic(c, who, col) { const g = c.getContext('2d'), z = 4, X = (c.width - 23 * z) >> 1, Y = (c.height - 17 * z) >> 1, R = NORENJI[who] || [], x0 = who ? 5 : 7, y0 = 4 + ((12 - R.length) >> 1), box = (q, x, y, w, h) => { g.fillStyle = q; g.fillRect(X + x * z, Y + y * z, w * z, h * z); }; box('#33263f', 0, 0, 23, 17); box('#8a5638', 0, 0, 23, 2); box(col, 1, 2, 21, 14); box('#33263f', 3, 10, 1, 6); box('#33263f', 19, 10, 1, 6); R.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') box('#ffffff', x0 + x, y0 + y - 1, 1, 1); }); }
const partPic = (o, q, cur) => q.k === 'who' ? CV(136, 88, 'pv') : q.k === 'd2' ? ic('deguchi', NOREN[o.c]) : q.k === 'fl' ? ic(cur.pic) : q.k === 'roof' || q.k === 'ya' ? ic('roof', cur.c || '#a4775a') : q.n === 'のれん' ? ic('noren', cur.c) : q.n === 'お湯' ? ic('drop', cur.c) : cur.c && q.n !== '売り物' ? ic('brush', cur.c) : q.k === 'round' || q.k === 'haba' || q.n === '売り物' || q.n === '男・女' && q.k === 'c' ? CV(136, 88, 'pv') : CV(116, 80, 'tx');
// 絵に使う小さめの写し。大きい物も、同じ色と形のまま絵の中におさめる
const small1 = o => isShi(o) ? { ...o, r: 0, w: (SHI[o.k].mini || [3])[0], d: (SHI[o.k].mini || [0, 2])[1] } : o.t === 'bath' ? { ...o, w: 3, d: 2 } : isRoom(o) ? { ...o, w: 5, d: 4, p1: undefined, p2: undefined, aw: null } : isHouse(o) ? { ...o, w: 3, d: 2 } : isKabe(o) ? { ...o, m: 'L', ban: o.haba || tobira(o).length, ake: 0, mise: null, nuri: '' } : o;
const KIND = o => isShi(o) ? [sotoda(o) ? '庭' : '部屋', SHI[o.k].name] : isHouse(o) ? ['建物', HOUSES[o.st].name] : isRoom(o) ? ['おふろ場', ['内湯', '男湯', '女湯'][o.who || 0]] : o.t === 'bath' ? ['湯ぶね', o.ya && !roomIn(o.x, o.y) ? '屋根つきの湯' : o.c >= AWA ? WNAME[o.c] : RIMS[o.rim].name + 'の湯ぶね'] : [ITEMS[o.t].bath ? '湯ぶね' : CATS.find(q => q[0] === groupOf(o.t))[1], ITEMS[o.t].name];
let wxShown = '';
let tokiShown = '';
function tokiMark() { const now = TOKI.find(q => q[0] === tokiNow()), k = S.toki + now[0]; if (k === tokiShown) return; tokiShown = k; for (const id of ['night', 'night2']) { const e = $(id); e.textContent = ''; const n = document.createElement('span'); n.textContent = now[1]; e.append(icon(now[2]), n); if (S.toki === 'auto') { const d = icon('dice', '', 1); d.classList.add('mk'); e.append(d); } e.setAttribute('aria-label', '時間: ' + (S.toki === 'auto' ? 'おまかせ、' : '') + now[1]); } for (const b of $('tokipop').children) b.setAttribute('aria-pressed', b.dataset.toki === S.toki); }
function wxMark() { const k = S.wx + wxNow, now = WXS.find(q => q[0] === wxNow); if (k === wxShown) return; wxShown = k; for (const id of ['wx', 'wx2']) { const e = $(id); e.textContent = ''; const n = document.createElement('span'); n.textContent = '天気'; e.append(icon(now[2]), n); if (S.wx === 'auto') { const d = icon('dice', '', 1); d.classList.add('mk'); e.append(d); } e.setAttribute('aria-label', '天気: ' + (S.wx === 'auto' ? 'おまかせ、' : '') + now[1]); } for (const b of $('wxpop').children) b.setAttribute('aria-pressed', b.dataset.wx === S.wx); }
function refresh() {
  $('name').textContent = S.name; $('undo').disabled = !past.length || kari(); $('redo').disabled = !future.length || kari(); tokiMark(); $('grid').setAttribute('aria-pressed', grid); wxMark();
  document.body.classList.toggle('watch', watch); $('gw').textContent = GW; $('gd').textContent = GD; if (!sel) pop = '';
  const o = sel; if (o && isRoom(o)) carried(o); else mine = null; const go = tsuzuki(), ue = !!o || garden || !!go; $('panel').hidden = !o && !go; $('gpanel').hidden = !garden; $('cards').hidden = ue || ph && shut; $('dock').classList.toggle('fold', ph && shut && !ue); $('dock').classList.toggle('one', yoko && ue); $('tabs').hidden = ue; $('gsize2').hidden = ue; $('info').hidden = !ue; moreCards();
  [...$('tabs').children].forEach(b => b.setAttribute('aria-selected', b.dataset.cat === cat && !(ph && shut))); [...$('cards').children].forEach((b, i) => b.setAttribute('aria-pressed', !!tool && tool.k === 'oku' ? tool.q === shownCards[i] : !!tool && tool.k === shownCards[i].k && tool.f === shownCards[i].f && tool.c === shownCards[i].c));
  if (garden) { $('info').innerHTML = ic('size') + `<b>${GW}×${GD}</b>`; icons($('info')); }
  if (go) { $('info').innerHTML = `<canvas width="124" height="80" style="width:62px;height:40px"></canvas><b>${KIND(go)[1]}</b>`; $('panel').innerHTML = `<div class="opts"><div class="tsuzu">${ic('tsuzu')}<b>つづけて置く</b>${CV(136, 88)}</div></div><div class="acts" style="width:${acts(0)}px">${btn('data-act="yame"', ic('cross'), 'やめる', 'owaru')}</div>`; icons($('panel')); $('panel').classList.remove('bare'); for (const c of [$('info').children[0], $('panel').querySelector('.tsuzu>canvas:last-child')]) thumb(c, small1(go)); }
  if (!o) return;
  const it = ITEMS[o.t], still = it?.cat === 'niwa' && !it.mawaru || isKabe(o), ps = parts(o), name = isKabe(o) ? KABE[o.c].name : KIND(o)[1], val = q => q.k === 'haba' ? tobira(o).length : q.k === 'who' && o.mise ? o.mise.who : o[q.k] ?? 0, cur = ps.map(q => q.opts.find(x => x.v === val(q)));
  $('info').innerHTML = `<canvas width="124" height="80" style="width:62px;height:40px"></canvas><b>${name}</b>`; thumb($('info').children[0], small1(o));
  const p = ps.find(q => q.k === pop), K = kari(), ok = K ? btn('data-act="oku"', ic('check'), '置く', 'red oku' + (okKari(o) ? '' : ' dim')) : btn('data-act="done"', ic('check'), '決定', 'red'); if (!p) pop = '';
  // 左が変えられる所、右はいつも同じならびの、回す・ふやす・消す・決定。色などを選ぶ間も同じ段の中で入れかえる
  $('panel').innerHTML = p ? btn('data-act="back"', ic('back'), 'もどる', 'nav') + `<div class="opts">${p.opts.map((q, i) => btn(`data-v="${i}" aria-pressed="${q.v === val(p)}"`, CV(), q.n, q.n?.length > 6 ? 'op tsume' : 'op')).join('')}</div><div class="acts" style="width:${acts(0)}px">${ok}</div>` : `<div class="opts">${ps.map((q, i) => btn(`data-part="${q.k}"`, partPic(o, q, cur[i]), q.n)).join('')}</div><div class="acts" style="width:${acts(K ? 2 + !still : 1 + !still + !!it)}px">${(still ? '' : (isRoom(o) || isHouse(o) ? btn('data-act="turn"', ic('turn'), '入口の向き', '', '向き') : btn('data-act="turn"', ic('turn'), '回す'))) + (K ? btn('data-act="yame"', ic('cross'), 'やめる') + btn('data-act="tsuzu"', ic('tsuzu'), 'つづけて置く', okKari(o) ? '' : 'dim', 'つづけて') : (it ? btn('data-act="more"', ic('dup'), 'コピー') : '') + btn('data-act="del"', ic('trash'), '消す')) + ok}</div>`; icons($('panel')); $('panel').classList.toggle('bare', !p && !ps.length);
  if (p?.k === 'who') p.opts.forEach((q, i) => { const c = $('panel').querySelector(`[data-v="${i}"] canvas`); if (isTo(o)) toPic(c, q.v); else norenPic(c, q.v, NOREN[q.v ? 2 - q.v : o.c]); }); else if (p) { let k = 9; if (p.k === 'haba') k = thumb($('panel').querySelector('[data-v="2"] canvas'), small1({ ...o, haba: 3 })); p.opts.forEach((q, i) => thumb($('panel').querySelector(`[data-v="${i}"] canvas`), it?.hito ? uriE(q.v) : small1({ ...o, [p.k]: q.v }), 0, 0, k)); } else cur.forEach((q, i) => { const c = $('panel').querySelector(`[data-part="${ps[i].k}"] canvas`); if (q.f) { tex(c, q.f); if (ps[i].k === 'rim') { const g = c.getContext('2d'); g.fillStyle = '#33263f'; g.fillRect(24, 18, 68, 44); g.fillStyle = WATERS[o.c]; g.fillRect(28, 22, 60, 36); g.fillStyle = '#fff'; g.fillRect(36, 30, 20, 4); } } else if (ps[i].k === 'who') { c.style.width = '68px'; c.style.height = '44px'; if (isTo(o)) toPic(c, o.mise?.who ?? o.who ?? 0); else norenPic(c, o.who || 0, NOREN[o.c]); } else if (ps[i].k === 'round') { c.style.width = '68px'; c.style.height = '44px'; thumb(c, { ...small1(o), w: 2, d: 2 }); } else if (ps[i].k === 'haba' || it?.koya) { c.style.width = '68px'; c.style.height = '44px'; thumb(c, small1(o)); } else if (ps[i].n === '売り物') { c.style.width = '68px'; c.style.height = '44px'; thumb(c, uriE(o.c)); } });
}
$('tabs').onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { beep('tick'); shut = ph && !shut && b.dataset.cat === cat; openCat(b.dataset.cat); } };
$('panel').onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (tsuzuki()) return yame(); if (!sel) return; coach = 0; if (d.part) { beep('tick'); pop = d.part; return refresh(); } if (d.v) { const p = parts(sel).find(q => q.k === pop); if (!p) return refresh(); beep('tick'); const x = $('panel').querySelector('.opts').scrollLeft, l = tobira(sel); if (p.k === 'haba') haba(p.opts[+d.v].v); else if (l.length > 1) { change(() => { for (const q of l) { q[p.k] = p.opts[+d.v].v; if (!isTo(q)) delete q.h; } if (p.k === 'who') soroe(sel); }); refresh(); } else edit(o => { o[p.k] = p.opts[+d.v].v; if (p.k === 'd2') o.p2 = undefined; if (p.k === 'who' && isRoom(o) && o.who) o.c = 2 - o.who; }, false, p.k === 'who'); $('panel').querySelector('.opts').scrollLeft = x; return; } pop = ''; ({ back: () => { beep('tick'); refresh(); }, turn: () => turn(true), more, oku, tsuzu: () => oku(true), yame, del: remove, done: () => { sel = null; beep('pon'); refresh(); } })[d.act](); if (sel && $('panel').querySelector('.opts')) refresh(); };   // 「置く」がことわられた時も、開いていた色などの一らんは とじる
// カードを上へ引っぱると、そのまま庭へ持っていける。横は、カードの列を動かす
let pull = null;
$('cards').addEventListener('pointerdown', e => { const b = e.target.closest('[data-i]'), q = b && shownCards[+b.dataset.i]; pull = b && e.button <= 0 && !ptr.size && q.k !== 'floor' && q.k !== 'kabe' ? { id: e.pointerId, b, q, x: e.clientX, y: e.clientY, on: false, lift: e.pointerType === 'mouse' ? 10 : 46 } : null; });
$('cards').addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return; const p = [e.clientX, e.clientY]; if (pull.on) return move(e); const dx = p[0] - pull.x, dy = p[1] - pull.y; if (dy > -16 || Math.abs(dx) > -dy && p[1] > $('dock').getBoundingClientRect().top) return;
  if (!ready(pull.q)) { pull.on = true; return refresh(); } try { pull.b.setPointerCapture(e.pointerId); } catch {} pull.on = true; ptr.set(e.pointerId, p); spawn(pull.q, p[0], p[1] - pull.lift); const [w, d] = dimOf(sel), l = pull.lift / view.k / Q; mode = 'move'; start = { p, c: cell(...p), far: true, pull: true, off: [l + w / 2, l + d / 2] }; beep('hi'); move(e);
});
for (const k of ['pointerup', 'pointercancel']) $('cards').addEventListener(k, e => { if (pull?.on && e.pointerId === pull.id) up(e); if (k === 'pointercancel') { if (pull?.on && kari()) { sel = draft = null; refresh(); } pull = null; } });
$('cards').onclick = e => { const b = e.target.closest('[data-i]'); if (pull?.on) { pull = null; return; } if (b) { choose(shownCards[+b.dataset.i]); beep('tick'); } };
const remove = () => { if (!sel) return; if (kari()) return yame(); const l = tobira(sel); sel = null; change(() => { for (const o of l) S.objs.splice(S.objs.indexOf(o), 1); }); beep('no'); hint('undo'); refresh(); };
$('undo').onclick = undo; $('redo').onclick = redo;
const popOpen = (id, other) => () => { const e = $(id); e.hidden = !e.hidden; $(other).hidden = true; beep('tick'); }; $('wx').onclick = $('wx2').onclick = popOpen('wxpop', 'tokipop'); $('night').onclick = $('night2').onclick = popOpen('tokipop', 'wxpop');
$('tokipop').innerHTML = TOKI.map(([k, n, p]) => `<button class="b" data-toki="${k}"><i>${ic(p)}</i><span>${n}</span></button>`).join(''); icons($('tokipop'));
$('tokipop').onclick = e => { const k = e.target.closest('[data-toki]')?.dataset.toki; if (!k) return; if (k === 'auto' && S.toki !== 'auto') hour = BEGIN[S.toki]; S.toki = k; $('tokipop').hidden = true; beep('pon'); refresh(); touch(); };
$('wxpop').innerHTML = WXS.map(([k, n, p]) => `<button class="b" data-wx="${k}"><i>${ic(p)}</i><span>${n}</span></button>`).join(''); icons($('wxpop'));
$('wxpop').onclick = e => { const k = e.target.closest('[data-wx]')?.dataset.wx; if (!k) return; S.wx = k; if (k === 'auto') autoWx = wxNow, autoT = 8; $('wxpop').hidden = true; setWx(); beep('pon'); refresh(); touch(); };
$('grid').onclick = () => { grid = !grid; dirty = true; refresh(); };
const openGarden = () => { $('menu').close(); tool = sel = draft = null; garden = true; refresh(); fit(); };
$('gsize2').onclick = openGarden; $('gdone').onclick = () => { garden = false; refresh(); fit(); };
$('gpanel').addEventListener('click', e => { const d = e.target.closest('[data-g]')?.dataset; if (!d) return; setGarden(GW + (d.g === 'w' ? +d.v : 0), GD + (d.g === 'd' ? +d.v : 0)); });
$('more').onclick = () => $('menu').showModal(); for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { $('menu').close(); $(b.dataset.go).click(); };
$('watch').onclick = () => { garden = false; watch = true; tool = sel = draft = null; dirty = true; refresh(); fit(); }; $('make').onclick = () => { watch = false; dirty = true; refresh(); fit(); };
$('zin').onclick = () => zoom(snapK(view.k + .5)); $('zout').onclick = () => zoom(snapK(view.k - .5)); for (const id of ['muki', 'muki2']) $(id).onclick = () => { if (mawasu()) beep('tick'); };
addEventListener('keydown', e => { if (daimei || e.target.matches?.('input') || document.querySelector('dialog[open]')) return; const z = e.ctrlKey || e.metaKey; if (z && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (e.key === 'r') turn(true); else if (e.key === 'Enter' && kari() && !e.target.closest?.('button')) oku(); else if (e.key === 'Delete' || e.key === 'Backspace') remove(); else if (e.key === 'Escape') { tool = sel = draft = null; garden = false; refresh(); } });
let toastT; function toast(s) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 3400); }

// ---- 音(さいしょは消してある) ----
let audio = null, sound = false;
function beep(k) {
  if (!sound || !audio) return; const T = audio.currentTime, tone1 = (f, f2, d, type = 'sine', v = .16, at = 0) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f, T + at); o.frequency.exponentialRampToValueAtTime(f2, T + at + d); g.gain.setValueAtTime(v, T + at); g.gain.exponentialRampToValueAtTime(.001, T + at + d); o.connect(g).connect(audio.destination); o.start(T + at); o.stop(T + at + d); };
  ({ pon: () => { tone1(420, 780, .13); tone1(780, 1040, .16, 'sine', .1, .08); }, tick: () => tone1(900, 700, .05, 'triangle', .08), no: () => tone1(300, 180, .16, 'triangle', .1), hi: () => { tone1(660, 880, .1); tone1(990, 1180, .14, 'sine', .1, .1); }, don: () => tone1(150, 60, .35, 'sine', .4), kita: () => { tone1(150, 70, .3, 'sine', .3); tone1(150, 70, .3, 'sine', .3, .28); tone1(330, 440, .5, 'triangle', .07, .6); } })[k]();
}
// 音楽は、はじめから鳴る。画面をはじめてさわった時に始まり、ほかのアプリに行くと止まる。切ったことは、宿とは別におぼえておく
let music = true, volume = null; try { music = localStorage.getItem(LS + '.oto') !== '0'; } catch {}
function wake() {                                   // 音の出る時かどうかを見て、始めたり止めたりする
  if (!(music || sound) || document.hidden) { if (audio?.state === 'running') audio.suspend().catch(() => {}); return; }
  try { if (!audio) { try { navigator.audioSession.type = 'ambient'; } catch {} audio = new (window.AudioContext || window.webkitAudioContext)(); volume = audio.createGain(); volume.gain.value = music ? VOL : 0; volume.connect(audio.destination); } if (audio.state !== 'running') audio.resume()?.catch?.(() => {}); } catch { audio = null; }
}
function playOn() {                                 // 1秒ほど先の分まで、音を予約しておく
  if (!music || audio?.state !== 'running') return; const now = audio.currentTime; if (!band) band = makeBand(audio, volume); if (band.next < now) band.next = now + .12; moodOf(band, nightT, now); while (band.next < now + 1.2) { playBar(band, band.bar++, band.next, nightT); band.next += BEAT * 4; }
}
setInterval(playOn, 200); for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, wake, true); for (const [e, k] of [[document, 'visibilitychange'], [window, 'pageshow']]) e.addEventListener(k, () => { if (audio) wake(); });
const musicMark = () => { $('bgm').setAttribute('aria-pressed', music); $('daiOto').setAttribute('aria-pressed', music); for (const e of [$('bgm'), $('daiOto'), document.querySelector('[data-go="bgm"]')]) e.querySelector('canvas').replaceWith(icon(music ? 'uta' : 'utano')); }; musicMark();
$('bgm').onclick = () => { music = !music; try { localStorage.setItem(LS + '.oto', music ? '1' : '0'); } catch {} musicMark(); if (music) wake(); if (volume) { const t = audio.currentTime; volume.gain.cancelScheduledValues(t); volume.gain.setTargetAtTime(music ? VOL : 0, t, music ? .8 : .12); } if (!music) setTimeout(wake, 700); };
$('sound').onclick = () => { sound = !sound; wake(); if (!audio) sound = false; $('sound').setAttribute('aria-pressed', sound); $('sound').querySelector('canvas').replaceWith(icon(sound ? 'sound' : 'mute')); beep('hi'); if (!sound) setTimeout(wake, 700); };

// ---- 保存 ----
// この機器の控え(すぐ)と、ページの保存場所(少し後)の両方に残す
let store = { cur: null, inns: {}, del: {} }, db = null, dbState = 'wait', synced = false, busy = false, pushT, canLocal = true; const sent = {};
const newId = () => 'i' + Date.now().toString(36) + (Math.random() * 1296 | 0).toString(36);
const saveLocal = () => { try { localStorage.setItem(LS, JSON.stringify(store)); canLocal = true; } catch { canLocal = false; } };
const body = d => ({ name: d.name, night: tokiOf(d) === 'yoru' ? 1 : 0, ...(tokiOf(d) === 'auto' ? {} : { toki: d.toki }), wx: d.wx || 'sun', floor: d.floor, objs: d.objs, t: d.t, gw: d.gw || 16, gd: d.gd || 16 });
function touch() { const d = store.inns[store.cur] || (store.inns[store.cur] = {}); const [gw, gd] = size0(); Object.assign(d, { gw, gd, name: S.name, night: S.toki === 'yoru' ? 1 : 0, wx: S.wx, floor: floor0(), objs: JSON.stringify(S.objs.map(packOf)), t: Date.now(), dirty: true }); if (S.toki === 'auto') delete d.toki; else d.toki = S.toki; saveLocal(); status(); clearTimeout(pushT); pushT = setTimeout(push, 900); }
async function push() {
  if (!db || !synced || busy) return; busy = true; let ok = true;
  for (const id of Object.keys(store.del)) try { await db.doc('yado/' + id).delete(); delete store.del[id]; } catch { ok = false; }
  for (const [id, d] of Object.entries(store.inns)) if (d.dirty) { const b = body(d); (sent[id] = sent[id] || new Set()).add(b.t); try { await db.doc('yado/' + id).set(b); d.base = b.t; if (d.t === b.t) d.dirty = false; dbState = 'ok'; } catch (e) { ok = false; dbState = e && (e.code === 'invalid_argument' || e.code === 'revoked') ? 'off' : 'fail'; } }
  busy = false; saveLocal(); status(); clearTimeout(pushT);
  if (dbState !== 'off' && (!ok || Object.values(store.inns).some(d => d.dirty))) pushT = setTimeout(push, ok ? 300 : 8000);
}
function onRemote(q) {
  if (q.metadata.fromCache) return; const seen = new Set(); let reload = false;
  for (const doc of q.docs) {
    const id = doc.id, r = doc.data(), l = store.inns[id]; seen.add(id); if (store.del[id] || !r) continue;
    if (l) l.seen = 1;
    if (!l) store.inns[id] = { ...body(r), base: r.t, dirty: false, seen: 1 };
    else if (r.t === l.t) { l.base = r.t; if (!doc.metadata.hasPendingWrites) l.dirty = false; }
    else if (r.t === l.base || sent[id]?.has(r.t)) l.base = r.t;
    else { if (l.dirty) { const nid = newId(); store.inns[nid] = { ...l, name: (l.name.slice(0, 11) + '(2)'), base: undefined, seen: 0 }; if (store.cur === id) { store.cur = nid; S.name = store.inns[nid].name; refresh(); toast('ほかの機械の宿と分けて残しました'); } } else if (store.cur === id) reload = true; store.inns[id] = { ...body(r), base: r.t, dirty: false, seen: 1 }; }
  }
  for (const [id, l] of Object.entries(store.inns)) if (l.seen && !seen.has(id) && !l.dirty && !busy) { delete store.inns[id]; if (store.cur === id) store.cur = null; }
  if (!store.inns[store.cur]) { const best = Object.entries(store.inns).sort((a, b) => b[1].t - a[1].t)[0]; if (best) { store.cur = best[0]; reload = true; } else if (!store.cur) { store.cur = newId(); loadInn(sample()); } }
  synced = true; dbState = 'ok'; if (reload) { loadInn(store.inns[store.cur]); dirty = true; } saveLocal(); status(); push(); if ($('inns').open) listInns();
}
let stateNow = '';
function status() {
  const d = store.inns[store.cur], own = d && d.dirty; let s;
  if (db && synced && dbState === 'ok') s = own ? 'セーブ中…' : d ? 'セーブしました' : '自動セーブ'; else if (!canLocal) s = '今はセーブできません'; else if (dbState === 'wait') s = d ? 'セーブしました' : '自動セーブ'; else s = 'この機械にセーブ';
  if (stateNow === s) return; stateNow = s; const e = $('state'), wrong = s === '今はセーブできません'; e.className = wrong ? 'bad' : ''; e.setAttribute('aria-label', s); e.textContent = wrong ? s : s === 'セーブ中…' ? '･･･' : ''; if (!e.textContent) { const c = icon('saved', '', 1); e.append(c); }
}
const card = (t, x) => { const b = document.createElement('button'); b.innerHTML = t; if (x) b.className = x; return b; };
let oldInns = [];                                   // 前の版の宿。元のデータには手をつけず、写しを開く
const OLD = { sakura: 'sakura', momiji: 'momiji', matsu: 'matsu', take: 'take', kaki: 'take', toro: 'toro', iwa1: 'iwa', hana: 'shiba', chochin: 'cho', mon: 'mon', ike: 'shishi', tsubo: 'kake' };
function convertOld(d) {
  let l = []; try { l = JSON.parse(d.objs); } catch {} const objs = [];
  for (const a of Array.isArray(l) ? l : []) { if (!Array.isArray(a)) continue; const [t, x, y, r, c] = a, H = { honkan: ['main', 4, 3, 2], room: ['kyaku', 2, 2, 1], shokuji: ['meshi', 3, 2, 1], baiten: ['miyage', 2, 1, 1] }[t], B = { iwa: ['rock', 3, 1], hinoki: ['hinoki', 2, 0] }[t];
    if (H) { const [w, e] = r % 2 ? [H[2], H[1]] : [H[1], H[2]]; objs.push({ t: 'house', st: H[0], x, y, w: Math.max(2, w), d: Math.max(2, e), r, fl: H[3], roof: t === 'baiten' ? 4 : t === 'shokuji' ? [1, 0, 2, 4, 3, 5][c] : c, c: t === 'honkan' ? 0 : 1 }); }
    else if (B) objs.push({ t: 'bath', rim: B[0], round: B[2], x, y, w: B[1], d: B[1], r, c }); else if (Object.hasOwn(OLD, t)) objs.push({ t: OLD[t], x, y, r, c: c < ITEMS[OLD[t]].cols ? c : 0 }); }
  return { name: d.name, floor: typeof d.floor === 'string' ? d.floor.replace(/r/g, 'w') : '', objs };
}
// 宿の小さな絵。中身を一度だけ読みこんでかき、すぐ今の宿にもどす
function innPic(c, d) {
  const was = muki, dai = daimei, keep = { S, GW, GD, past, future, guests, lightN, grid, baseT, bad, wxNow, snowT, wetT, bu, ij, enkai, mebae, chou }, g = c.getContext('2d'); let ok = true;
  try { grid = daimei = false; loadInn({ ...d, wx: 'sun', toki: d.toki || 'hiru' }); paintFrame(true); const w = (GW + GD) * Q + 8, h = (GW + GD) * Q / 2 + 60, x = CX - GD * Q - 4, y = CY - 48, k = Math.min(c.width / w, c.height / h); g.fillStyle = { yoru: '#2b3f88', yuu: '#ffc98a', asa: '#ffe6c8' }[S.toki] || '#cdeef8'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true; g.drawImage(small, x, y, w, h, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k); } catch { ok = false; }
  muki = was; daimei = dai; setDims(keep.GW, keep.GD); ({ S, past, future, guests, lightN, grid, bad, wxNow, snowT, wetT, bu, ij, enkai, mebae, chou } = keep); setWx(); setSun(); nav = null; dirty = true; return ok;
}
const pickBtn = (d, f) => { const b = card('', 'pick'), c = document.createElement('canvas'); c.width = 288; c.height = 168; innPic(c, d); b.append(c); b.setAttribute('aria-label', String(d.name || '').slice(0, 14) + 'を開く'); b.onclick = f; return b; };
function listInns() {
  const box = $('innList'); box.textContent = '';
  if (!store.inns[store.cur]) store.inns[store.cur] = { ...body({ gw: size0()[0], gd: size0()[1], name: S.name, toki: S.toki, wx: S.wx, floor: floor0(), objs: JSON.stringify(S.objs.map(packOf)), t: Date.now() }), dirty: true };
  for (const [id, d] of Object.entries(store.inns).sort((a, b) => b[1].t - a[1].t)) {
    const row = document.createElement('li'), n = document.createElement('b'), w = document.createElement('small'); n.textContent = String(d.name || '').slice(0, 14); const t = new Date(+d.t || 0); w.textContent = `${t.getMonth() + 1}/${t.getDate()} ${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`;
    const say1 = document.createElement('div'); say1.append(n, w); row.append(say1);
    if (id === store.cur) { row.className = 'now'; row.prepend(pickBtn(d, () => { $('inns').close(); hajime(); })); } else { row.prepend(pickBtn(d, () => go(id))); const x = card('', 'b'); x.setAttribute('aria-label', '消す'); x.append(icon('trash')); let sure = false; x.onclick = () => { if (!sure) { sure = true; x.textContent = '本当に消す？'; x.className = 'main'; return; } delete store.inns[id]; store.del[id] = 1; saveLocal(); push(); listInns(); }; row.append(x); }
    box.append(row);
  }
  for (const [id, d] of oldInns) { if (store.inns['v1-' + id]) continue; const row = document.createElement('li'), t = document.createElement('div'), n = document.createElement('b'), w = document.createElement('small'), a = pickBtn(convertOld(d), () => { const k = 'v1-' + id; store.cur = k; loadInn(convertOld(d)); touch(); go(k); }); n.textContent = String(d.name || '').slice(0, 14); w.textContent = '前に作った宿'; t.append(n, w); row.append(a, t); box.append(row); }
  refresh();
}
function go(id, data) { if (!id) { id = newId(); store.cur = id; loadInn(data); touch(); } else { store.cur = id; loadInn(store.inns[id]); saveLocal(); status(); } dirty = true; moved = false; $('inns').close(); hajime(); refresh(); fit(); }
$('house').onclick = () => { $('menu').close(); listInns(); $('inns').showModal(); };
$('newEmpty').onclick = () => go(null, { name: '新しい宿', wx: 'auto' }); $('newSample').onclick = () => go(null, { ...sample(), name: '見本の宿' });
$('name').onclick = () => { $('nameIn').value = S.name; $('rename').showModal(); $('nameIn').select(); };
$('nameForm').onsubmit = e => { e.preventDefault(); const v = $('nameIn').value.trim().slice(0, 14); if (v) { S.name = v; refresh(); touch(); } $('rename').close(); };
$('help').onclick = () => { $('menu').close(); $('guide').showModal(); };
// 遊び方は、動く絵で見せる
const mini = new Map(), miniOf = o => { const k = JSON.stringify(o); if (!mini.has(k)) mini.set(k, [toCanvas(sprite(o)), sprite(o)]); return mini.get(k); };
function guideFrame(T) {
  const ease = (t, a, b) => { const p = Math.max(0, Math.min(1, (t - a) / (b - a))); return p * p * (3 - 2 * p); }, B = (w, d, c = 0) => ({ t: 'bath', w, d, r: 0, c, rim: 'hinoki', round: 0 }), tree = { t: 'sakura', r: 0, c: 0 };
  $('guide').querySelectorAll('canvas').forEach((c, n) => {
    const g = c.getContext('2d'); if (!g || c.width !== 208) return; const t = T % 3.4, at = (x, y) => [104 + (x - y) * 16, 30 + (x + y) * 8], dia = (x, y, w, d, col) => { const l = [at(x, y), at(x + w, y), at(x + w, y + d), at(x, y + d)]; g.beginPath(); l.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); if (col) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = '#ffe14d'; g.lineWidth = 2; g.stroke(); } };
    const put = (o, x, y) => { const [m, s] = miniOf(o), [X, Y] = at(x, y); g.drawImage(m, Math.round(X) - s.ox, Math.round(Y) - s.oy); }, knob = (x, y) => { g.fillStyle = '#3b2447'; g.fillRect(x - 6, y - 6, 12, 12); g.fillStyle = '#ff7a2f'; g.fillRect(x - 4, y - 4, 8, 8); };
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = '#cdeef8'; g.fillRect(0, 0, 208, 132); if (n === 5) { const k = 1 + ease(t, .7, 2) * .8; g.setTransform(k, 0, 0, k, 104 - 104 * k, 66 - 66 * k); }
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) dia(x, y, 1.02, 1.02, (x + y) % 2 ? '#8fd06a' : '#84c75f');
    if (n === 0) { const a = ease(t, .2, .6), b = ease(t, .9, 1.3), c0 = ease(t, 1.9, 2.3), [bx, by] = at(2.5, 2.2), done = t > 2.45; if (t > 1.4) { g.globalAlpha = done ? 1 : .55; put(B(3, 2), 1, 1); g.globalAlpha = 1; if (!done) dia(1, 1, 3, 2); } g.fillStyle = '#fbf6e9'; g.fillRect(0, 100, 208, 32); g.fillStyle = '#33263f'; g.fillRect(0, 98, 208, 2); if (t < 1.4) { [0, 1, 2].forEach(i => { g.fillStyle = i === 1 && t > .7 ? '#ffe37a' : '#fff'; g.fillRect(50 + i * 38, 103, 34, 25); }); const [m] = miniOf(B(3, 2)); g.drawImage(m, 90, 107, 30, m.height * 30 / m.width); g.fillStyle = '#ff93bd'; g.fillRect(60, 107, 14, 12); g.fillStyle = '#5b7fb4'; g.fillRect(136, 108, 16, 8); } else { g.fillStyle = done ? '#a92c1f' : '#d9402f'; g.fillRect(148, 103, 44, 25); g.fillStyle = '#fff'; g.font = '16px "DotGothic16", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('置く', 170, 116); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; } const x = 108 + (bx - 108) * b + (172 - bx) * c0, y = 150 - 34 * a + (by - 116) * b + (118 - by) * c0; handAt(g, x, y, 2); }
    if (n === 1) { const p = ease(t, 1.6, 2.6), x = .5 + 3 * p, y = 2.5 - 1.5 * p; if (t > 1.4) dia(Math.round(x), Math.round(y), 1, 1); put(tree, x, y); const e = at(x + .5, y + .5); if (t > .6 && t < 1.4) ring(g, e[0], e[1] - 6, (t - .6) / .7, 18, 3); handAt(g, e[0], e[1] - 6 + 24 * (1 - ease(t, .2, .6)), 2); }
    if (n === 2) { const p = Math.round(ease(t, .8, 2) * 2), w = 2 + p, d = 2 + Math.min(1, p), q = ease(t, .8, 2) * 2; put(B(w, d), .5, .5); dia(.5, .5, w, d); const e = at(2.5 + q, 2.5 + q / 2); knob(...at(.5 + w, .5 + d)); handAt(g, e[0], e[1] + 2 + 20 * (1 - ease(t, .3, .7)), 2); }
    if (n === 3) { const i = t < 1.7 ? 0 : t < 2.3 ? 4 : t < 2.9 ? 3 : 2, e = at(2.5, 2); put(B(3, 2, i), 1, 1); if (t < 1) { ring(g, ...e, (t - .3) / .6, 18, 3); return handAt(g, ...e, 2); } dia(1, 1, 3, 2); [0, 4, 3, 2].forEach((q, j) => { g.fillStyle = '#33263f'; g.fillRect(49 + j * 28, 103, 24, 24); g.fillStyle = WATERS[q]; g.fillRect(51 + j * 28, 105, 20, 20); }); const j = [0, 4, 3, 2].indexOf(i); handAt(g, 61 + j * 28, 116, 2); }
    if (n === 4) { const p = ease(t, .5, 2.4) * 5; for (let x = 0; x < Math.min(5, p); x++) dia(x, 2, 1, 1, x % 2 ? '#d9d4c9' : '#cbc5b8'); const e = at(Math.min(4.6, p), 2.5); handAt(g, e[0], e[1], 2); }
    if (n === 5) { put(B(3, 2), 1, 1); put(tree, 0, 3); g.setTransform(1, 0, 0, 1, 0, 0); const q = 14 + 34 * ease(t, .7, 2); handAt(g, 104 - q, 66 + q * .5, 2); handAt(g, 104 + q, 66 - q * .5, 2); }
  });
}
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('.close')) d.close(); });

// ---- 写真 ----
let photoBlob = null, downloads = null;
function photo() {
  const c = document.createElement('canvas'), k = BW > 700 ? 2 : 3, w = BW * k, h = BH * k, m = 30, keep = [grid, sel, draft]; c.width = w + m * 2; c.height = h + 150; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; grid = false; sel = draft = null; dirty = true; paintFrame(true); const sky = backdrop('hiru');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); const z = Math.max(w / sky.width, h / sky.height); g.save(); g.beginPath(); g.rect(m, m, w, h); g.clip(); drawSky(g, m + (w - sky.width * z) / 2, m, z); drawBack(g, m, m, k); g.drawImage(small, m, m, w, h); g.translate(m, m); falling(g, w, h, 0, 0, k); g.restore(); [grid, sel, draft] = keep; dirty = true;
  g.fillStyle = '#3b2447'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '64px "DotGothic16", monospace'; g.fillText(S.name, c.width / 2, h + m + 62, w - 100);
  c.toBlob(b => { photoBlob = b; const u = $('shot').src; if (u.startsWith('blob:')) URL.revokeObjectURL(u); $('shot').src = URL.createObjectURL(b); $('shot').alt = S.name + 'の写真'; $('photo').showModal(); }, 'image/png');
}
$('camera').onclick = $('camera2').onclick = () => { beep('hi'); photo(); };
const canShare = () => { try { return !!navigator.canShare?.({ files: [new File([new Blob(['a'])], 'a.png', { type: 'image/png' })] }); } catch { return false; } };
$('savePhoto').hidden = !canShare();
$('savePhoto').onclick = () => { if (photoBlob) navigator.share({ files: [new File([photoBlob], `${S.name}の写真.png`, { type: 'image/png' })] }).catch(() => {}); };

// ---- 宿のひっこし: 全部の宿を文字のコードにして、別の機器やアプリへうつす。ファイルにすれば、もしものときの控えになる ----
const b64 = u => { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); }, unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const through = async (u, k) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(k)).arrayBuffer());
async function packInns() {
  const l = Object.values(store.inns).map(body); for (const [id, d] of oldInns) if (!store.inns['v1-' + id]) { const c = convertOld(d); l.push({ ...body(c), objs: JSON.stringify(c.objs) }); }
  if (l[0] && Object.keys(kita).length) l[0] = { ...l[0], kita }; const u = new TextEncoder().encode(JSON.stringify(l)); try { return 'YADO1:' + b64(await through(u, new CompressionStream('deflate-raw'))); } catch { return 'YADO0:' + b64(u); }
}
async function unpackInns(t) {
  const m = /YADO([01]):([A-Za-z0-9+/=]+)/.exec(String(t).replace(/\s+/g, '')); if (!m || m[2].length > 4e6) throw 0; let u = unb64(m[2]); if (m[1] === '1') u = await through(u, new DecompressionStream('deflate-raw'));
  const l = JSON.parse(new TextDecoder().decode(u)); if (!Array.isArray(l) || !l.length) throw 0; for (const d of l) if (d?.kita) addKita(d.kita); const size = v => Number.isInteger(v) && v >= GMIN && v <= GMAX ? v : 16;
  return l.slice(0, 60).filter(d => d && typeof d.floor === 'string' && typeof d.objs === 'string' && d.floor.length <= GMAX * GMAX && d.objs.length < 2e5).map(d => ({ name: String(d.name || 'ぽかぽかの宿').slice(0, 14), night: d.night ? 1 : 0, ...(tokiOf(d) === 'auto' ? {} : { toki: d.toki }), wx: WXS.some(q => q[0] === d.wx) ? d.wx : 'sun', floor: d.floor, objs: d.objs, t: +d.t || Date.now(), gw: size(d.gw), gd: size(d.gd) }));
}
let moveCode = ''; const moveSay = t => { $('moveMsg').textContent = t; };
$('move').onclick = () => { $('menu').close(); moveSay(''); $('code').value = ''; moveCode = ''; $('moveCopy').disabled = $('fileOut').disabled = true; touch(); packInns().then(c => { moveCode = c; $('moveCopy').disabled = $('fileOut').disabled = false; }); $('moveBox').showModal(); };
$('moveCopy').onclick = () => { const e = $('code'), n = Object.keys(store.inns).length; e.value = moveCode; e.focus(); e.select(); const good = () => { moveSay(`${n}つの宿のコードをコピーしました。新しい方で、この画面にはりつけよう`); beep('hi'); }, bad = () => { let ok = false; try { ok = document.execCommand('copy'); } catch {} ok ? good() : moveSay('下のコードを長くおして、全部コピーしよう'); }; try { navigator.clipboard.writeText(moveCode).then(good, bad); } catch { bad(); } };
// 読みこみは足すだけ。今ある宿は、けさないし、上書きもしない。こわれたデータは、何も変えずにことわる
const addInns = t => unpackInns(t).then(l => {
  if (!l.length) throw 0; const key = d => [d.name, d.floor, d.objs].join('|'), have = new Set(Object.values(store.inns).map(key)), add = l.filter(d => !have.has(key(d))); let first = '';
  add.forEach((d, i) => { const id = newId() + i; first = first || id; store.inns[id] = { ...d, dirty: true }; }); saveLocal(); push(); if (first) { go(first); $('moveBox').close(); toast(`${add.length}つの宿を読みこみました`); beep('hi'); } else moveSay('この宿は、もう全部あります');
}).catch(() => { moveSay('読めませんでした。今ある宿は、そのままです'); beep('no'); });
$('moveIn').onclick = () => addInns($('code').value);
const saveFile = () => new File([moveCode], `${DAI.name}-${new Date().toISOString().slice(0, 10)}.txt`, { type: 'text/plain' });
$('fileOut').onclick = () => {
  const f = saveFile(), good = () => { moveSay('ファイルにほぞんしました'); beep('hi'); }, no = e => { if (e?.name !== 'AbortError' && e?.code !== 'declined') moveSay('ほぞんできません。コードをコピーして、メモにはりつけよう'); };
  if (downloads) return downloads.save({ filename: f.name, data: f }).then(good, no); let can = false; try { can = !!navigator.canShare?.({ files: [f] }); } catch {} if (can) return navigator.share({ files: [f] }).then(good, no);
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); good();
};
$('fileIn').onclick = () => $('file').click(); $('file').onchange = () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; if (f.size > 4e6) return moveSay('読めませんでした。今ある宿は、そのままです'); f.text().then(addInns, () => moveSay('読めませんでした。今ある宿は、そのままです')); };

// ---- はじめる ----
let prev = 0;
function frame(now) { const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now; resize(); if (ph) phoneDrag(dt); holding(now); step(dt); if (daimei) ugoku(); render(); if ($('guide').open) guideFrame(now / 1000); requestAnimationFrame(frame); }
function boot(data) {
  try { const j = JSON.parse(localStorage.getItem(LS)); if (j && j.inns) store = { cur: j.cur, inns: j.inns, del: j.del || {} }; } catch { canLocal = false; }
  bookInit(); if (!Object.keys(store.inns).length && data?.inns) store = data;
  if (store.inns[store.cur]) loadInn(store.inns[store.cur]); else { store.cur = newId(); loadInn(sample()); }
  try { localStorage.setItem(LS + '.t', '1'); } catch { canLocal = false; }
  tabs(); status(); daiInit(); resize(); daiOpen(); for (let i = 0; i < 300; i++) step(.05); requestAnimationFrame(frame);
  try { document.fonts.load('16px "DotGothic16"', 'いい湯だなマス').then(() => { if (!moved && !sel && !draft) fit(); }, () => {}); } catch {}
  dbState = 'off'; status(); navigator.storage?.persist?.().catch(() => {});
  addEventListener('pagehide', () => { clearTimeout(pushT); push(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(pushT); push(); } });
}
boot();
// 新しい版が届いたら、アプリを裏に回したときに入れかえる。宿はそのつど保存しているので、なくならない
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, had = !!sw.controller; let reg = null, fresh = false; sw.register('./sw.js').then(r => { reg = r; }, () => {});
  sw.addEventListener('controllerchange', () => { if (!had) return; if (document.hidden) location.reload(); else fresh = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (fresh) location.reload(); } else reg?.update().catch(() => {}); });
}
